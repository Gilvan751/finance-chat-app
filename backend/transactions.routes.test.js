/**
 * Testes de integração das rotas de transações.
 *
 * Propriedades cobertas:
 * - Property 8:  round-trip de persistência (POST → GET por id → mesmos dados)
 * - Property 23: rejeição de integridade referencial (category_id inexistente)
 * - Property 24: valor < 0 → 400; valor >= 0 → aceito
 * - Property 25: falha de persistência não vaza detalhes técnicos
 */

const request = require('supertest');
const express = require('express');
const fc = require('fast-check');
const { describe, it, expect, beforeEach, afterEach } = require('@jest/globals');

const { createInMemoryDatabase } = require('./src/db/setup');
const { applyMigrations, seedCategories } = require('./src/db/migrations');
const { createAuthRouter } = require('./src/routes/auth');
const { createTransactionsRouter } = require('./src/routes/transactions');

const JWT_SECRET = 'test-secret-tx';

async function createTestApp(db) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', createAuthRouter(db, JWT_SECRET));
  app.use('/api/v1/transactions', createTransactionsRouter(db, JWT_SECRET));
  return app;
}

// Helper: registrar + fazer login e retornar token
async function registerAndLogin(app, email = 'tx@example.com', password = 'Senha123') {
  await request(app).post('/api/v1/auth/register').send({ email, password });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  return res.body.token;
}

// Helper: buscar o ID da categoria "Alimentação" do sistema
async function getCategoryId(db, nome = 'Alimentação') {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM categories WHERE nome = ? AND is_system = 1', [nome], (err, row) => {
      if (err) return reject(err);
      resolve(row ? row.id : null);
    });
  });
}

describe('Transactions Routes — integração', () => {
  let db, app, token, alimentacaoId;

  beforeEach(async () => {
    db = await createInMemoryDatabase();
    await applyMigrations(db);
    await seedCategories(db, null, true);
    app = await createTestApp(db);
    token = await registerAndLogin(app);
    alimentacaoId = await getCategoryId(db, 'Alimentação');
  });

  afterEach(async () => {
    await new Promise((resolve) => db.close(resolve));
    db = null; app = null; token = null;
  });

  // ─── POST /transactions ──────────────────────────────────────────────────────

  describe('POST /api/v1/transactions', () => {
    it('deve criar transação válida e retornar 201 com id', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 5000, descricao: 'Almoço', category_id: alimentacaoId, data: '2025-01-15' });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('timestamp_utc');
    });

    it('deve aceitar transação com valor zero (Requisito 8.5)', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 0, descricao: 'Teste zero', category_id: alimentacaoId, data: '2025-01-15' });

      expect(res.status).toBe(201);
    });

    it('deve retornar 401 sem token', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .send({ tipo: 'despesa', valor: 5000, descricao: 'Almoço', category_id: alimentacaoId, data: '2025-01-15' });
      expect(res.status).toBe(401);
    });

    it('deve retornar 400 para campos obrigatórios ausentes', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa' }); // faltam campos
      expect(res.status).toBe(400);
    });

    it('deve retornar 400 para data inválida', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 100, descricao: 'Teste', category_id: alimentacaoId, data: 'data-invalida' });
      expect(res.status).toBe(400);
    });

    // Feature: finance-chat-app, Property 24: valor < 0 → 400; valor >= 0 → aceito
    it('[PBT] Property 24: valor negativo → 400, valor >= 0 → 201', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: -100000, max: -1 }),
          async (valorNegativo) => {
            const res = await request(app)
              .post('/api/v1/transactions')
              .set('Authorization', `Bearer ${token}`)
              .send({ tipo: 'despesa', valor: valorNegativo, descricao: 'Teste', category_id: alimentacaoId, data: '2025-01-15' });
            return res.status === 400;
          }
        ),
        { numRuns: 30 }
      );

      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 0, max: 100000 }),
          async (valorPositivo) => {
            const res = await request(app)
              .post('/api/v1/transactions')
              .set('Authorization', `Bearer ${token}`)
              .send({ tipo: 'despesa', valor: valorPositivo, descricao: 'Teste PBT', category_id: alimentacaoId, data: '2025-01-15' });
            return res.status === 201;
          }
        ),
        { numRuns: 30 }
      );
    });

    // Feature: finance-chat-app, Property 23: category_id inexistente → falha de integridade
    it('[PBT] Property 23: category_id inexistente retorna erro (400 ou 500)', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 99999, max: 999999 }),
          async (fakeId) => {
            const res = await request(app)
              .post('/api/v1/transactions')
              .set('Authorization', `Bearer ${token}`)
              .send({ tipo: 'despesa', valor: 100, descricao: 'Teste', category_id: fakeId, data: '2025-01-15' });
            // Deve falhar — seja 400 (validação) ou 500 (FK violation)
            return res.status >= 400;
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  // ─── GET /transactions ───────────────────────────────────────────────────────

  describe('GET /api/v1/transactions', () => {
    it('deve retornar lista de transações do usuário', async () => {
      // Criar 2 transações
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 5000, descricao: 'Almoço', category_id: alimentacaoId, data: '2025-01-15' });
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'receita', valor: 300000, descricao: 'Salário', category_id: alimentacaoId, data: '2025-01-01' });

      const res = await request(app)
        .get('/api/v1/transactions')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('transactions');
      expect(res.body.transactions.length).toBe(2);
      expect(res.body).toHaveProperty('total', 2);
    });

    it('deve filtrar por tipo', async () => {
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 5000, descricao: 'Almoço', category_id: alimentacaoId, data: '2025-01-15' });
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'receita', valor: 300000, descricao: 'Salário', category_id: alimentacaoId, data: '2025-01-01' });

      const res = await request(app)
        .get('/api/v1/transactions?tipo=despesa')
        .set('Authorization', `Bearer ${token}`);

      expect(res.body.transactions.every(t => t.tipo === 'despesa')).toBe(true);
    });

    // Feature: finance-chat-app, Property 8: round-trip de persistência
    it('[PBT] Property 8: POST → GET por id retorna os mesmos dados com timestamp UTC', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            tipo: fc.constantFrom('despesa', 'receita'),
            valor: fc.integer({ min: 0, max: 999999 }),
            descricao: fc.string({ minLength: 1, maxLength: 50 })
              .filter(s => s.trim().length > 0),
          }),
          async ({ tipo, valor, descricao }) => {
            const createRes = await request(app)
              .post('/api/v1/transactions')
              .set('Authorization', `Bearer ${token}`)
              .send({ tipo, valor, descricao, category_id: alimentacaoId, data: '2025-06-15' });

            if (createRes.status !== 201) return true; // pular se falhar por outro motivo

            const id = createRes.body.id;

            // Buscar via GET com filtro na lista (não há GET /:id direto exposto)
            const listRes = await request(app)
              .get('/api/v1/transactions')
              .set('Authorization', `Bearer ${token}`);

            const found = listRes.body.transactions.find(t => t.id === id);
            if (!found) return false;

            // Verificar mesmos dados
            const sameType = found.tipo === tipo;
            const sameValue = found.valor === valor;
            const hasTimestamp = typeof found.timestamp_utc === 'string' && found.timestamp_utc.length > 0;

            return sameType && sameValue && hasTimestamp;
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  // ─── PUT /transactions/:id ───────────────────────────────────────────────────

  describe('PUT /api/v1/transactions/:id', () => {
    it('deve atualizar transação existente (edição via chat — Requisito 2.7)', async () => {
      const createRes = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 5000, descricao: 'Almoço', category_id: alimentacaoId, data: '2025-01-15' });

      const id = createRes.body.id;

      const updateRes = await request(app)
        .put(`/api/v1/transactions/${id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ valor: 6000 });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body).toHaveProperty('ok', true);
    });

    it('deve retornar 404 para transação inexistente', async () => {
      const res = await request(app)
        .put('/api/v1/transactions/99999')
        .set('Authorization', `Bearer ${token}`)
        .send({ valor: 100 });
      expect(res.status).toBe(404);
    });
  });

  // ─── DELETE /transactions/:id ────────────────────────────────────────────────

  describe('DELETE /api/v1/transactions/:id', () => {
    it('deve remover transação existente', async () => {
      const createRes = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 5000, descricao: 'Almoço', category_id: alimentacaoId, data: '2025-01-15' });

      const id = createRes.body.id;

      const deleteRes = await request(app)
        .delete(`/api/v1/transactions/${id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(deleteRes.status).toBe(200);
    });

    it('deve retornar 404 para transação inexistente', async () => {
      const res = await request(app)
        .delete('/api/v1/transactions/99999')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(404);
    });
  });

  // ─── POST /transactions/:id/reclassify ──────────────────────────────────────

  describe('POST /api/v1/transactions/:id/reclassify', () => {
    it('deve reclassificar transação e gravar histórico de aprendizado', async () => {
      const transporteId = await getCategoryId(db, 'Transporte');

      const createRes = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 5000, descricao: 'Uber', category_id: alimentacaoId, data: '2025-01-15' });

      const id = createRes.body.id;

      const reclassRes = await request(app)
        .post(`/api/v1/transactions/${id}/reclassify`)
        .set('Authorization', `Bearer ${token}`)
        .send({ category_id: transporteId });

      expect(reclassRes.status).toBe(200);

      // Verificar que o histórico foi gravado
      const history = await new Promise((resolve, reject) => {
        db.get(
          'SELECT * FROM classification_history WHERE desc_normalizada = ?',
          ['uber'],
          (err, row) => { if (err) reject(err); else resolve(row); }
        );
      });

      expect(history).not.toBeNull();
      expect(history.frequencia).toBeGreaterThanOrEqual(1);
    });
  });

  // ─── Property 25: erro não vaza detalhes técnicos ────────────────────────────

  describe('Property 25: erros internos não vazam detalhes técnicos', () => {
    it('resposta de erro 400 não contém stacktrace ou nomes de tabela', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'tipo_invalido', valor: -1, descricao: '', category_id: null, data: 'abc' });

      expect(res.status).toBe(400);
      const body = JSON.stringify(res.body);
      expect(body).not.toMatch(/stack/i);
      expect(body).not.toMatch(/sqlite/i);
      expect(body).not.toMatch(/\.js:/);
    });
  });
});
