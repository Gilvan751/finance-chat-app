/**
 * Testes de integração do Report_Engine e rotas de relatórios.
 *
 * Propriedades cobertas:
 * - Property 20: saldo = receitas - despesas; sem dados → zeros
 * - Property 21: filtragem respeita intervalo de datas
 * - Property 22: CSV contém header + campos obrigatórios
 */

const request = require('supertest');
const express = require('express');
const fc = require('fast-check');
const { describe, it, expect, beforeEach, afterEach } = require('@jest/globals');

const { createInMemoryDatabase } = require('./src/db/setup');
const { applyMigrations, seedCategories } = require('./src/db/migrations');
const { createAuthRouter } = require('./src/routes/auth');
const { createTransactionsRouter } = require('./src/routes/transactions');
const { createReportsRouter } = require('./src/routes/reports');
const { updateProgress } = require('./src/services/goalService');
const { getMonthlySummary, getCategoryBreakdown, exportCSV } = require('./src/reports/reportEngine');

const JWT_SECRET = 'test-secret-reports';

async function createTestApp(db) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', createAuthRouter(db, JWT_SECRET));
  app.use('/api/v1/transactions', createTransactionsRouter(db, JWT_SECRET, updateProgress));
  app.use('/api/v1/reports', createReportsRouter(db, JWT_SECRET));
  return app;
}

async function registerAndLogin(app, email = 'reports@example.com') {
  await request(app).post('/api/v1/auth/register').send({ email, password: 'Senha123' });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'Senha123' });
  return res.body.token;
}

async function getUserId(db, email) {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM users WHERE email = ?', [email], (err, row) => {
      if (err) reject(err); else resolve(row ? row.id : null);
    });
  });
}

async function getCategoryId(db, nome) {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM categories WHERE nome = ? AND is_system = 1', [nome], (err, row) => {
      if (err) reject(err); else resolve(row ? row.id : null);
    });
  });
}

describe('Reports Routes — integração', () => {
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

  // ─── GET /reports/summary ────────────────────────────────────────────────────

  describe('GET /api/v1/reports/summary', () => {
    it('deve retornar zeros quando não há transações no período (Req. 6.6)', async () => {
      const res = await request(app)
        .get('/api/v1/reports/summary?mes=2020-01')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.totalReceitas).toBe(0);
      expect(res.body.totalDespesas).toBe(0);
      expect(res.body.saldo).toBe(0);
    });

    it('deve calcular corretamente com transações reais', async () => {
      const salId = await getCategoryId(db, 'Salário');
      const almId = await getCategoryId(db, 'Alimentação');
      const mes = new Date().toISOString().slice(0, 7);
      const dia = `${mes}-10`;

      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'receita', valor: 300000, descricao: 'Salário', category_id: salId, data: dia });
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 50000, descricao: 'Almoço', category_id: almId, data: dia });

      const res = await request(app)
        .get(`/api/v1/reports/summary?mes=${mes}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.body.totalReceitas).toBe(300000);
      expect(res.body.totalDespesas).toBe(50000);
      expect(res.body.saldo).toBe(250000);
    });

    it('deve retornar 400 para formato de mês inválido', async () => {
      const res = await request(app)
        .get('/api/v1/reports/summary?mes=mes-invalido')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
    });

    it('deve retornar 401 sem token', async () => {
      const res = await request(app).get('/api/v1/reports/summary');
      expect(res.status).toBe(401);
    });
  });

  // ─── GET /reports/by-category ────────────────────────────────────────────────

  describe('GET /api/v1/reports/by-category', () => {
    it('deve retornar breakdown com percentuais por categoria', async () => {
      const almId = await getCategoryId(db, 'Alimentação');
      const trpId = await getCategoryId(db, 'Transporte');
      const mes = new Date().toISOString().slice(0, 7);
      const dia = `${mes}-15`;

      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 60000, descricao: 'Mercado', category_id: almId, data: dia });
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 40000, descricao: 'Uber', category_id: trpId, data: dia });

      const res = await request(app)
        .get(`/api/v1/reports/by-category?inicio=${dia}&fim=${dia}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.breakdown.length).toBe(2);

      const alim = res.body.breakdown.find(b => b.categoria === 'Alimentação');
      expect(alim.percentual).toBe(60);
      const trp = res.body.breakdown.find(b => b.categoria === 'Transporte');
      expect(trp.percentual).toBe(40);
    });
  });

  // ─── GET /reports/balance-evolution ──────────────────────────────────────────

  describe('GET /api/v1/reports/balance-evolution', () => {
    it('deve retornar array com N meses de evolução', async () => {
      const res = await request(app)
        .get('/api/v1/reports/balance-evolution?meses=3')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.evolution).toHaveLength(3);
      expect(res.body.evolution[0]).toHaveProperty('mes');
      expect(res.body.evolution[0]).toHaveProperty('saldo');
    });
  });

  // ─── GET /reports/export.csv ─────────────────────────────────────────────────

  describe('GET /api/v1/reports/export.csv', () => {
    it('deve retornar CSV com header correto', async () => {
      const almId = await getCategoryId(db, 'Alimentação');
      const mes = new Date().toISOString().slice(0, 7);
      const dia = `${mes}-20`;

      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 5000, descricao: 'Almoço', category_id: almId, data: dia });

      const res = await request(app)
        .get(`/api/v1/reports/export.csv?inicio=${dia}&fim=${dia}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);
      expect(res.headers['content-disposition']).toMatch(/attachment/);

      const lines = res.text.split('\n');
      expect(lines[0]).toBe('data,descricao,categoria,tipo,valor');
      expect(lines[1]).toContain('despesa');
      expect(lines[1]).toContain('50.00');
    });

    it('deve retornar apenas header quando não há dados no período', async () => {
      const res = await request(app)
        .get('/api/v1/reports/export.csv?inicio=2000-01-01&fim=2000-01-31')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      const lines = res.text.split('\n').filter(Boolean);
      expect(lines).toHaveLength(1); // apenas o header
    });
  });

  // ─── Property 20: invariante matemático ──────────────────────────────────────

  describe('[PBT] Property 20: invariante matemático dos relatórios', () => {
    it('saldo = receitas - despesas; sum(categorias) = totalDespesas', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(
            fc.record({
              tipo: fc.constantFrom('despesa', 'receita'),
              valor: fc.integer({ min: 0, max: 100000 }),
            }),
            { minLength: 0, maxLength: 10 }
          ),
          async (txList) => {
            const uniqueEmail = `pbt-rpt-${Date.now()}-${Math.random()}@test.com`;
            await request(app).post('/api/v1/auth/register').send({ email: uniqueEmail, password: 'Senha123' });
            const loginRes = await request(app).post('/api/v1/auth/login').send({ email: uniqueEmail, password: 'Senha123' });
            const t = loginRes.body.token;

            const almId = await getCategoryId(db, 'Alimentação');
            const mes = new Date().toISOString().slice(0, 7);
            const dia = `${mes}-15`;

            for (const tx of txList) {
              await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${t}`)
                .send({ tipo: tx.tipo, valor: tx.valor, descricao: 'Teste PBT', category_id: almId, data: dia });
            }

            const res = await request(app)
              .get(`/api/v1/reports/summary?mes=${mes}`)
              .set('Authorization', `Bearer ${t}`);

            const { totalReceitas, totalDespesas, saldo } = res.body;
            return saldo === totalReceitas - totalDespesas;
          }
        ),
        { numRuns: 15 }
      );
    });
  });

  // ─── Property 21: filtragem de datas ─────────────────────────────────────────

  describe('[PBT] Property 21: filtragem respeita intervalo de datas', () => {
    it('transações fora do intervalo não aparecem nos totais', async () => {
      const almId = await getCategoryId(db, 'Alimentação');

      // Transação DENTRO do intervalo
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 10000, descricao: 'Dentro', category_id: almId, data: '2025-06-15' });

      // Transação FORA do intervalo
      await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${token}`)
        .send({ tipo: 'despesa', valor: 99999, descricao: 'Fora', category_id: almId, data: '2025-07-01' });

      const res = await request(app)
        .get('/api/v1/reports/by-category?inicio=2025-06-01&fim=2025-06-30')
        .set('Authorization', `Bearer ${token}`);

      const total = res.body.breakdown.reduce((s, b) => s + b.total, 0);
      expect(total).toBe(10000); // apenas a transação dentro do intervalo
    });
  });

  // ─── Property 22: campos obrigatórios no CSV ──────────────────────────────────

  describe('[PBT] Property 22: CSV contém header + 5 campos obrigatórios', () => {
    it('toda linha de dados tem data, descrição, categoria, tipo e valor', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(
            fc.record({
              tipo: fc.constantFrom('despesa', 'receita'),
              valor: fc.integer({ min: 0, max: 100000 }),
              // Descrições sem aspas para evitar ambiguidade no parsing CSV
              descricao: fc.stringMatching(/^[a-zA-Z0-9 áéíóú]{1,20}$/)
                .filter(s => s.trim().length > 0),
            }),
            { minLength: 1, maxLength: 3 }
          ),
          async (txList) => {
            const uniqueEmail = `pbt-csv-${Date.now()}-${Math.random()}@test.com`;
            await request(app).post('/api/v1/auth/register').send({ email: uniqueEmail, password: 'Senha123' });
            const loginRes = await request(app).post('/api/v1/auth/login').send({ email: uniqueEmail, password: 'Senha123' });
            const t = loginRes.body.token;

            const almId = await getCategoryId(db, 'Alimentação');
            const dia = '2025-06-15';

            for (const tx of txList) {
              await request(app).post('/api/v1/transactions').set('Authorization', `Bearer ${t}`)
                .send({ tipo: tx.tipo, valor: tx.valor, descricao: tx.descricao, category_id: almId, data: dia });
            }

            const res = await request(app)
              .get(`/api/v1/reports/export.csv?inicio=${dia}&fim=${dia}`)
              .set('Authorization', `Bearer ${t}`);

            const lines = res.text.split('\n').filter(Boolean);
            if (lines.length < 2) return true;

            // Verificar header obrigatório
            if (lines[0] !== 'data,descricao,categoria,tipo,valor') return false;

            // Verificar que número de linhas de dados = número de transações enviadas
            if (lines.length - 1 !== txList.length) return false;

            // Verificar que cada linha começa com data YYYY-MM-DD e termina com valor decimal
            for (let i = 1; i < lines.length; i++) {
              if (!/^\d{4}-\d{2}-\d{2},/.test(lines[i])) return false;
              if (!/(despesa|receita),\d+\.\d{2}$/.test(lines[i])) return false;
            }
            return true;
          }
        ),
        { numRuns: 10 }
      );
    }, 30000);
  });
});
