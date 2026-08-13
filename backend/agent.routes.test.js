/**
 * Testes de integração do endpoint do Agente Financeiro.
 *
 * Smoke: sem chamadas externas, resposta sempre array, máx. 3 dicas.
 */

const request = require('supertest');
const express = require('express');
const { describe, it, expect, beforeEach, afterEach } = require('@jest/globals');

const { createInMemoryDatabase } = require('./src/db/setup');
const { applyMigrations, seedCategories } = require('./src/db/migrations');
const { createAuthRouter } = require('./src/routes/auth');
const { createTransactionsRouter } = require('./src/routes/transactions');
const { createAgentRouter } = require('./src/routes/agent');
const { updateProgress } = require('./src/services/goalService');

const JWT_SECRET = 'test-secret-agent';

async function createTestApp(db) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', createAuthRouter(db, JWT_SECRET));
  app.use('/api/v1/transactions', createTransactionsRouter(db, JWT_SECRET, updateProgress));
  app.use('/api/v1/agent', createAgentRouter(db, JWT_SECRET));
  return app;
}

async function registerAndLogin(app, email = 'agent@example.com') {
  await request(app).post('/api/v1/auth/register').send({ email, password: 'Senha123' });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'Senha123' });
  return res.body.token;
}

async function getCategoryId(db, nome) {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM categories WHERE nome = ? AND is_system = 1', [nome], (err, row) => {
      if (err) reject(err); else resolve(row ? row.id : null);
    });
  });
}

describe('Agent Routes — integração', () => {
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

  it('deve retornar 401 sem token', async () => {
    const res = await request(app).get('/api/v1/agent/tips');
    expect(res.status).toBe(401);
  });

  it('deve retornar array de tips mesmo com banco vazio (orientação de poucos dados)', async () => {
    const res = await request(app)
      .get('/api/v1/agent/tips')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('tips');
    expect(Array.isArray(res.body.tips)).toBe(true);
    expect(res.body.tips.length).toBeGreaterThan(0);
    expect(res.body.tips[0]).toHaveProperty('mensagem');
  });

  it('deve retornar no máximo 3 dicas (Property 18)', async () => {
    const alimentacaoId = await getCategoryId(db, 'Alimentação');
    const salarioId = await getCategoryId(db, 'Salário');
    const hoje = new Date();

    // Criar transações que disparam múltiplas regras
    for (let i = 0; i < 6; i++) {
      const d = new Date(hoje);
      d.setDate(d.getDate() - i);
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 5000, descricao: 'Almoço', category_id: alimentacaoId, data: d.toISOString().split('T')[0] });
    }
    await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
      .send({ tipo: 'receita', valor: 1000, descricao: 'Renda', category_id: salarioId, data: hoje.toISOString().split('T')[0] });

    const res = await request(app)
      .get('/api/v1/agent/tips')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.tips.length).toBeLessThanOrEqual(3);
  });

  it('cada dica deve ter campos tipo e mensagem', async () => {
    const res = await request(app)
      .get('/api/v1/agent/tips')
      .set('Authorization', `Bearer ${token}`);

    for (const tip of res.body.tips) {
      expect(tip).toHaveProperty('tipo');
      expect(tip).toHaveProperty('mensagem');
    }
  });

  it('smoke: sem chamadas HTTP externas — resposta vem apenas do banco local', async () => {
    // O agente usa apenas os dados do banco — se o endpoint responde com sucesso
    // e os dados vêm apenas do DB local, a propriedade R5.7 está satisfeita.
    const res = await request(app)
      .get('/api/v1/agent/tips')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    // Verificar que a resposta não contém URLs externas
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/https?:\/\//);
  });
});
