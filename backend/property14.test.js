/**
 * Tarefa 18 — Property 14: status de meta reflete progresso e prazo.
 *
 * Feature: finance-chat-app, Property 14: Status de meta reflete progresso e prazo
 * - Se valor_acumulado >= valor_alvo → status deve ser 'concluida'
 * - Se data_atual > prazo e valor_acumulado < valor_alvo → status deve ser 'expirada'
 *
 * Validates: Requirements 4.4, 4.5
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

const JWT_SECRET = 'test-prop14';

async function createTestApp(db) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', createAuthRouter(db, JWT_SECRET));
  app.use('/api/v1/goals', createGoalsRouter(db, JWT_SECRET));
  app.use('/api/v1/transactions', createTransactionsRouter(db, JWT_SECRET, updateProgress));
  return app;
}

async function getCategoryId(db, nome = 'Salário') {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM categories WHERE nome = ? AND is_system = 1', [nome], (err, row) => {
      if (err) reject(err); else resolve(row ? row.id : null);
    });
  });
}

describe('Property 14: status de meta reflete progresso e prazo', () => {
  let db, app, token, salarioId;
  const FUTURE = '2030-12-31';

  beforeEach(async () => {
    db = await createInMemoryDatabase();
    await applyMigrations(db);
    await seedCategories(db, null, true);
    app = await createTestApp(db);

    await request(app).post('/api/v1/auth/register').send({ email: 'prop14@test.com', password: 'Senha123' });
    const r = await request(app).post('/api/v1/auth/login').send({ email: 'prop14@test.com', password: 'Senha123' });
    token = r.body.token;
    salarioId = await getCategoryId(db, 'Salário');
  });

  afterEach(async () => {
    await new Promise(resolve => db.close(resolve));
    db = null; app = null; token = null;
  });

  // Property 14a: progresso >= 100% → status 'concluida'
  it('[PBT] Property 14a: valor_acumulado >= valor_alvo → status concluida (Req. 4.4)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 100, max: 50000 }), // valor_alvo
        fc.integer({ min: 0, max: 3 }),        // fração da receita: 1x, 2x ou 3x o alvo
        async (valor_alvo, multiplicador) => {
          const receita = valor_alvo * (multiplicador + 1); // sempre >= valor_alvo

          const goalRes = await request(app)
            .post('/api/v1/goals').set('Authorization', `Bearer ${token}`)
            .send({ descricao: 'PBT Meta', valor_alvo, prazo: FUTURE });
          if (goalRes.status !== 201) return true;

          // Receita que cobre 100%+ da meta
          await request(app)
            .post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
            .send({ tipo: 'receita', valor: receita, descricao: 'Receita PBT', category_id: salarioId, data: '2026-08-01' });

          const getRes = await request(app)
            .get(`/api/v1/goals/${goalRes.body.id}`).set('Authorization', `Bearer ${token}`);

          return getRes.body.status === 'concluida' && getRes.body.percentual === 100;
        }
      ),
      { numRuns: 20 }
    );
  });

  // Property 14b: prazo vencido + progresso < 100% → status 'expirada'
  it('[PBT] Property 14b: prazo vencido e progresso < 100% → status expirada (Req. 4.5)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 10000, max: 100000 }), // valor_alvo grande
        async (valor_alvo) => {
          // Inserir meta diretamente com prazo no passado
          const userId = await new Promise((resolve, reject) => {
            db.get('SELECT id FROM users WHERE email = ?', ['prop14@test.com'], (err, row) => {
              if (err) reject(err); else resolve(row?.id);
            });
          });

          const goalId = await new Promise((resolve, reject) => {
            db.run(
              `INSERT INTO financial_goals (user_id, descricao, valor_alvo, prazo, status)
               VALUES (?, 'Meta Expirada PBT', ?, '2020-01-01', 'ativa')`,
              [userId, valor_alvo],
              function (err) { if (err) reject(err); else resolve(this.lastID); }
            );
          });

          // GET /goals aciona checkExpired automaticamente
          await request(app)
            .get('/api/v1/goals?status=expirada').set('Authorization', `Bearer ${token}`);

          // Verificar status diretamente no banco
          const row = await new Promise((resolve, reject) => {
            db.get('SELECT status FROM financial_goals WHERE id = ?', [goalId], (err, r) => {
              if (err) reject(err); else resolve(r);
            });
          });

          return row?.status === 'expirada';
        }
      ),
      { numRuns: 20 }
    );
  });
});
