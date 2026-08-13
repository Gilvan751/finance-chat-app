/**
 * Testes de integração das rotas de categorias.
 *
 * Requisitos cobertos:
 * - R3.1: 9 categorias do sistema sempre presentes
 * - R3.3: criação de categorias personalizadas
 */

const request = require('supertest');
const express = require('express');
const { describe, it, expect, beforeEach, afterEach } = require('@jest/globals');

const { createInMemoryDatabase } = require('./src/db/setup');
const { applyMigrations, seedCategories } = require('./src/db/migrations');
const { createAuthRouter } = require('./src/routes/auth');
const { createCategoriesRouter } = require('./src/routes/categories');

const JWT_SECRET = 'test-secret-cat';

async function createTestApp(db) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', createAuthRouter(db, JWT_SECRET));
  app.use('/api/v1/categories', createCategoriesRouter(db, JWT_SECRET));
  return app;
}

async function registerAndLogin(app, email = 'cat@example.com') {
  await request(app).post('/api/v1/auth/register').send({ email, password: 'Senha123' });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'Senha123' });
  return res.body.token;
}

describe('Categories Routes — integração', () => {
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

  // ─── GET /categories ─────────────────────────────────────────────────────────

  describe('GET /api/v1/categories', () => {
    it('deve retornar as 9 categorias do sistema (Requisito 3.1)', async () => {
      const res = await request(app)
        .get('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('categories');

      const systemCats = res.body.categories.filter(c => c.is_system === 1);
      expect(systemCats.length).toBe(9);

      const names = systemCats.map(c => c.nome);
      expect(names).toContain('Alimentação');
      expect(names).toContain('Transporte');
      expect(names).toContain('Moradia');
      expect(names).toContain('Saúde');
      expect(names).toContain('Lazer');
      expect(names).toContain('Educação');
      expect(names).toContain('Vestuário');
      expect(names).toContain('Salário');
      expect(names).toContain('Outros');
    });

    it('deve retornar 401 sem token', async () => {
      const res = await request(app).get('/api/v1/categories');
      expect(res.status).toBe(401);
    });

    it('não deve expor categorias de outros usuários', async () => {
      // Criar segundo usuário com categoria personalizada
      const token2 = await registerAndLogin(app, 'outro@example.com');
      await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${token2}`)
        .send({ nome: 'Categoria Privada' });

      // Primeiro usuário não deve ver essa categoria
      const res = await request(app)
        .get('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`);

      const names = res.body.categories.map(c => c.nome);
      expect(names).not.toContain('Categoria Privada');
    });
  });

  // ─── POST /categories ─────────────────────────────────────────────────────────

  describe('POST /api/v1/categories', () => {
    it('deve criar categoria personalizada e retornar 201', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ nome: 'Investimentos' });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('nome', 'Investimentos');
      expect(res.body.is_system).toBe(0);
    });

    it('deve aparecer na listagem após criação', async () => {
      await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ nome: 'Freelance' });

      const res = await request(app)
        .get('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`);

      const names = res.body.categories.map(c => c.nome);
      expect(names).toContain('Freelance');
    });

    it('deve retornar 400 para nome vazio', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ nome: '' });
      expect(res.status).toBe(400);
    });

    it('deve retornar 400 para nome ausente', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({});
      expect(res.status).toBe(400);
    });

    it('deve retornar 400 para nome com mais de 50 caracteres', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ nome: 'A'.repeat(51) });
      expect(res.status).toBe(400);
    });

    it('deve retornar 409 para nome duplicado (case-insensitive)', async () => {
      await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ nome: 'Pets' });

      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ nome: 'pets' }); // mesmo nome em minúscula

      expect(res.status).toBe(409);
    });

    it('deve retornar 409 ao tentar duplicar uma categoria do sistema', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ nome: 'Alimentação' });
      expect(res.status).toBe(409);
    });

    it('deve retornar 401 sem token', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .send({ nome: 'Sem Auth' });
      expect(res.status).toBe(401);
    });
  });
});
