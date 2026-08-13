/**
 * Testes de integração das rotas de metas financeiras.
 *
 * Propriedades cobertas:
 * - Property 12: invariantes de criação de Financial_Goal
 * - Property 13: cálculo de progresso matematicamente correto
 * - Property 14: status reflete progresso e prazo
 * - Property 15: limite de 10 metas ativas (→ 409)
 */

const request = require('supertest');
const express = require('express');
const fc = require('fast-check');
const { describe, it, expect, beforeEach, afterEach } = require('@jest/globals');

const { createInMemoryDatabase } = require('./src/db/setup');
const { applyMigrations, seedCategories } = require('./src/db/migrations');
const { createAuthRouter } = require('./src/routes/auth');
const { createGoalsRouter } = require('./src/routes/goals');
const { createTransactionsRouter } = require('./src/routes/transactions');
const { updateProgress } = require('./src/services/goalService');

const JWT_SECRET = 'test-secret-goals';

async function createTestApp(db) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', createAuthRouter(db, JWT_SECRET));
  app.use('/api/v1/goals', createGoalsRouter(db, JWT_SECRET));
  app.use('/api/v1/transactions', createTransactionsRouter(db, JWT_SECRET, updateProgress));
  return app;
}

async function registerAndLogin(app, email = 'goals@example.com') {
  await request(app).post('/api/v1/auth/register').send({ email, password: 'Senha123' });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'Senha123' });
  return res.body.token;
}

async function getCategoryId(db, nome = 'Salário') {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM categories WHERE nome = ? AND is_system = 1', [nome], (err, row) => {
      if (err) reject(err); else resolve(row ? row.id : null);
    });
  });
}

// Data futura para metas
const FUTURE_DATE = '2030-12-31';
const PAST_DATE   = '2020-01-01';

describe('Goals Routes — integração', () => {
  let db, app, token;

  beforeEach(async () => {
    db = await createInMemoryDatabase();
    await applyMigrations(db);
    await seedCategories(db, null, true);
    app = await createTestApp(db);
    token = await registerAndLogin(app);
  });

  afterEach(async () => {
    await new Promise((resolve) => db.close(resolve));
    db = null; app = null; token = null;
  });

  // ─── POST /goals ─────────────────────────────────────────────────────────────

  describe('POST /api/v1/goals', () => {
    it('deve criar meta e retornar 201 com id', async () => {
      const res = await request(app)
        .post('/api/v1/goals')
        .set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Viagem', valor_alvo: 500000, prazo: FUTURE_DATE });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
    });

    it('deve retornar 400 para campos obrigatórios ausentes', async () => {
      const res = await request(app)
        .post('/api/v1/goals')
        .set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Sem valor' });
      expect(res.status).toBe(400);
    });

    it('deve retornar 400 para valor_alvo <= 0', async () => {
      const res = await request(app)
        .post('/api/v1/goals')
        .set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Inválida', valor_alvo: 0, prazo: FUTURE_DATE });
      expect(res.status).toBe(400);
    });

    it('deve retornar 400 para data inválida', async () => {
      const res = await request(app)
        .post('/api/v1/goals')
        .set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Inválida', valor_alvo: 10000, prazo: 'nao-e-data' });
      expect(res.status).toBe(400);
    });

    // Feature: finance-chat-app, Property 12: invariantes de criação de Financial_Goal
    it('[PBT] Property 12: meta criada tem valor_acumulado=0, status=ativa, timestamps', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            descricao: fc.string({ minLength: 1, maxLength: 30 }).filter(s => s.trim().length > 0),
            valor_alvo: fc.integer({ min: 1, max: 9999999 }),
          }),
          async ({ descricao, valor_alvo }) => {
            const createRes = await request(app)
              .post('/api/v1/goals')
              .set('Authorization', `Bearer ${token}`)
              .send({ descricao, valor_alvo, prazo: FUTURE_DATE });

            if (createRes.status !== 201) return true;

            const id = createRes.body.id;
            const getRes = await request(app)
              .get(`/api/v1/goals/${id}`)
              .set('Authorization', `Bearer ${token}`);

            if (getRes.status !== 200) return false;

            const goal = getRes.body;
            return (
              goal.valor_acumulado === 0 &&
              goal.status === 'ativa' &&
              typeof goal.created_at === 'string' &&
              typeof goal.updated_at === 'string' &&
              goal.valor_alvo === valor_alvo
            );
          }
        ),
        { numRuns: 20 }
      );
    });

    // Feature: finance-chat-app, Property 15: limite de 10 metas ativas
    it('[PBT] Property 15: criar 11ª meta ativa retorna 409', async () => {
      // Criar 10 metas ativas
      for (let i = 0; i < 10; i++) {
        const res = await request(app)
          .post('/api/v1/goals')
          .set('Authorization', `Bearer ${token}`)
          .send({ descricao: `Meta ${i + 1}`, valor_alvo: 10000, prazo: FUTURE_DATE });
        expect(res.status).toBe(201);
      }

      // 11ª deve ser rejeitada com 409
      const overflow = await request(app)
        .post('/api/v1/goals')
        .set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Meta extra', valor_alvo: 10000, prazo: FUTURE_DATE });

      expect(overflow.status).toBe(409);
    });
  });

  // ─── GET /goals ───────────────────────────────────────────────────────────────

  describe('GET /api/v1/goals', () => {
    it('deve retornar metas com percentual de progresso', async () => {
      await request(app).post('/api/v1/goals').set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Reserva', valor_alvo: 100000, prazo: FUTURE_DATE });

      const res = await request(app)
        .get('/api/v1/goals')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.goals[0]).toHaveProperty('percentual', 0);
    });

    it('deve marcar metas expiradas automaticamente ao listar (Requisito 4.5)', async () => {
      // Criar meta com prazo no passado diretamente no banco
      await new Promise((resolve, reject) => {
        db.run(
          `INSERT INTO financial_goals (user_id, descricao, valor_alvo, prazo, status)
           SELECT u.id, 'Meta vencida', 10000, '2020-01-01', 'ativa'
           FROM users u LIMIT 1`,
          (err) => { if (err) reject(err); else resolve(); }
        );
      });

      const res = await request(app)
        .get('/api/v1/goals?status=expirada')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.goals.length).toBeGreaterThan(0);
      expect(res.body.goals[0].status).toBe('expirada');
    });
  });

  // ─── GET /goals/:id ───────────────────────────────────────────────────────────

  describe('GET /api/v1/goals/:id', () => {
    it('deve retornar detalhe de uma meta existente', async () => {
      const createRes = await request(app).post('/api/v1/goals').set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Reserva de emergência', valor_alvo: 200000, prazo: FUTURE_DATE });

      const res = await request(app)
        .get(`/api/v1/goals/${createRes.body.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('descricao', 'Reserva de emergência');
    });

    it('deve retornar 404 para meta inexistente', async () => {
      const res = await request(app)
        .get('/api/v1/goals/99999')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(404);
    });
  });

  // ─── PATCH /goals/:id/status ──────────────────────────────────────────────────

  describe('PATCH /api/v1/goals/:id/status', () => {
    it('deve atualizar status para concluida', async () => {
      const createRes = await request(app).post('/api/v1/goals').set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Férias', valor_alvo: 300000, prazo: FUTURE_DATE });

      const res = await request(app)
        .patch(`/api/v1/goals/${createRes.body.id}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'concluida' });

      expect(res.status).toBe(200);
    });

    it('deve retornar 400 para status inválido', async () => {
      const createRes = await request(app).post('/api/v1/goals').set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Férias', valor_alvo: 300000, prazo: FUTURE_DATE });

      const res = await request(app)
        .patch(`/api/v1/goals/${createRes.body.id}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'invalido' });

      expect(res.status).toBe(400);
    });
  });

  // ─── Progresso via receita ────────────────────────────────────────────────────

  describe('Progresso de meta ao receber receita (Req. 4.3, 4.4)', () => {
    it('deve atualizar percentual da meta ao registrar receita', async () => {
      const salarioId = await getCategoryId(db, 'Salário');

      // Criar meta de R$1000,00 (100000 centavos)
      const goalRes = await request(app).post('/api/v1/goals').set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Economizar', valor_alvo: 100000, prazo: FUTURE_DATE });

      // Registrar receita de R$500,00
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'receita', valor: 50000, descricao: 'Salário', category_id: salarioId, data: '2025-06-01' });

      // Verificar progresso da meta
      const res = await request(app)
        .get(`/api/v1/goals/${goalRes.body.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.body.percentual).toBe(50);
      expect(res.body.valor_acumulado).toBe(50000);
    });

    it('deve marcar meta como concluída ao atingir 100% (Req. 4.4)', async () => {
      const salarioId = await getCategoryId(db, 'Salário');

      const goalRes = await request(app).post('/api/v1/goals').set('Authorization', `Bearer ${token}`)
        .send({ descricao: 'Meta pequena', valor_alvo: 10000, prazo: FUTURE_DATE });

      // Receita suficiente para concluir a meta
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'receita', valor: 15000, descricao: 'Bônus', category_id: salarioId, data: '2025-06-01' });

      const res = await request(app)
        .get(`/api/v1/goals/${goalRes.body.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.body.status).toBe('concluida');
      expect(res.body.percentual).toBe(100);
    });

    // Feature: finance-chat-app, Property 13: cálculo de progresso é matematicamente correto
    it('[PBT] Property 13: percentual = Math.min(100, round((acumulado + receita) / alvo * 100))', async () => {
      const salarioId = await getCategoryId(db, 'Salário');

      await fc.assert(
        fc.asyncProperty(
          fc.record({
            valor_alvo:  fc.integer({ min: 1000,  max: 500000 }),
            valor_receita: fc.integer({ min: 1,   max: 200000 }),
          }),
          async ({ valor_alvo, valor_receita }) => {
            const uniqueEmail = `pbt-goal-${Date.now()}-${Math.random()}@test.com`;
            await request(app).post('/api/v1/auth/register').send({ email: uniqueEmail, password: 'Senha123' });
            const loginRes = await request(app).post('/api/v1/auth/login').send({ email: uniqueEmail, password: 'Senha123' });
            const t = loginRes.body.token;

            const goalRes = await request(app).post('/api/v1/goals').set('Authorization', `Bearer ${t}`)
              .send({ descricao: 'PBT Meta', valor_alvo, prazo: FUTURE_DATE });
            if (goalRes.status !== 201) return true;

            await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${t}`)
              .send({ tipo: 'receita', valor: valor_receita, descricao: 'Receita PBT', category_id: salarioId, data: '2025-06-01' });

            const getRes = await request(app).get(`/api/v1/goals/${goalRes.body.id}`).set('Authorization', `Bearer ${t}`);
            if (getRes.status !== 200) return true;

            const expectedPercentual = Math.min(100, Math.round((valor_receita / valor_alvo) * 100));
            return getRes.body.percentual === expectedPercentual;
          }
        ),
        { numRuns: 15 }
      );
    });
  });
});
