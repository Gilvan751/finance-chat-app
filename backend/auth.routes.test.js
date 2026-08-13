/**
 * Testes de integração das rotas de autenticação.
 * Usa SQLite em memória e supertest para simular requisições HTTP.
 *
 * Propriedades cobertas:
 * - Property 1: rejeição universal de tokens inválidos (401)
 * - Property 2: mensagem de erro de login não revela campo incorreto
 * - Property 3: logout invalida token (round-trip)
 * - Property 4: rejeição de senhas inválidas (400)
 */

const request = require('supertest');
const express = require('express');
const fc = require('fast-check');
const { describe, it, expect, beforeEach, afterEach } = require('@jest/globals');

const { createInMemoryDatabase } = require('./src/db/setup');
const { applyMigrations, seedCategories } = require('./src/db/migrations');
const { createAuthRouter } = require('./src/routes/auth');
const { createAuthMiddleware } = require('./src/auth/authMiddleware');

const JWT_SECRET = 'test-secret-integration';

// Cria app Express de teste com as rotas de auth
async function createTestApp(db) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', createAuthRouter(db, JWT_SECRET));

  // Rota protegida de teste para validar o middleware
  const authMiddleware = createAuthMiddleware(db, JWT_SECRET);
  app.get('/api/v1/protected', authMiddleware, (req, res) => {
    res.json({ userId: req.userId, email: req.userEmail });
  });

  return app;
}

describe('Auth Routes — integração', () => {
  let db;
  let app;

  beforeEach(async () => {
    db = await createInMemoryDatabase();
    await applyMigrations(db);
    await seedCategories(db, null, true);
    app = await createTestApp(db);
  });

  afterEach(async () => {
    await new Promise((resolve) => db.close(resolve));
    db = null;
    app = null;
  });

  // ─── POST /register ─────────────────────────────────────────────────────────

  describe('POST /api/v1/auth/register', () => {
    it('deve criar usuário e retornar userId (201)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'novo@example.com', password: 'Senha123' });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('userId');
    });

    it('deve retornar 409 para e-mail duplicado', async () => {
      await request(app).post('/api/v1/auth/register').send({ email: 'dup@example.com', password: 'Senha123' });
      const res = await request(app).post('/api/v1/auth/register').send({ email: 'dup@example.com', password: 'Senha123' });

      expect(res.status).toBe(409);
    });

    it('deve retornar 400 para senha fraca', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'fraco@example.com', password: 'fraca' });

      expect(res.status).toBe(400);
    });

    it('deve retornar 400 para campos ausentes', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'semsenha@example.com' });

      expect(res.status).toBe(400);
    });

    // Feature: finance-chat-app, Property 4: Validação de senha — rejeição de senhas inválidas
    it('[PBT] Property 4: senhas inválidas sempre retornam 400', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.stringMatching(/^[a-z0-9]{8,20}$/), // sem maiúscula
            fc.stringMatching(/^[A-Z0-9]{8,20}$/), // sem minúscula
            fc.stringMatching(/^[A-Za-z]{8,20}$/), // sem dígito
            fc.stringMatching(/^.{1,7}$/)           // muito curta
          ),
          async (invalidPassword) => {
            const uniqueEmail = `pbt-${Date.now()}-${Math.random()}@test.com`;
            const res = await request(app)
              .post('/api/v1/auth/register')
              .send({ email: uniqueEmail, password: invalidPassword });

            return res.status === 400;
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  // ─── POST /login ─────────────────────────────────────────────────────────────

  describe('POST /api/v1/auth/login', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'user@example.com', password: 'Senha123' });
    });

    it('deve retornar token JWT ao fazer login com credenciais válidas', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'user@example.com', password: 'Senha123' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body).toHaveProperty('expiresAt');
    });

    it('deve retornar 401 para senha incorreta', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'user@example.com', password: 'Errada123' });

      expect(res.status).toBe(401);
    });

    it('deve retornar 401 para e-mail não cadastrado', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'naoexiste@example.com', password: 'Senha123' });

      expect(res.status).toBe(401);
    });

    // Feature: finance-chat-app, Property 2: mensagem de erro não revela campo incorreto
    it('[PBT] Property 2: resposta de erro não revela qual campo falhou', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.record({
              email: fc.constant('naoexiste@example.com'),
              password: fc.constant('Senha123'),
            }),
            fc.record({
              email: fc.constant('user@example.com'),
              password: fc.constant('SenhaErrada1'),
            }),
          ),
          async ({ email, password }) => {
            const res = await request(app)
              .post('/api/v1/auth/login')
              .send({ email, password });

            if (res.status !== 401) return true; // só testar respostas de erro

            const body = JSON.stringify(res.body).toLowerCase();
            return !body.includes('"email"') && !body.includes('"senha"') && !body.includes('"password"');
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  // ─── POST /logout ─────────────────────────────────────────────────────────────

  describe('POST /api/v1/auth/logout', () => {
    it('deve revogar token e retornar 200', async () => {
      await request(app).post('/api/v1/auth/register').send({ email: 'logout@example.com', password: 'Senha123' });
      const loginRes = await request(app).post('/api/v1/auth/login').send({ email: 'logout@example.com', password: 'Senha123' });
      const { token } = loginRes.body;

      const logoutRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      expect(logoutRes.status).toBe(200);
    });

    it('deve retornar 401 se tentar fazer logout sem token', async () => {
      const res = await request(app).post('/api/v1/auth/logout');
      expect(res.status).toBe(401);
    });
  });

  // ─── Middleware — Property 1 ────────────────────────────────────────────────

  describe('authMiddleware — Property 1: rejeição universal de tokens inválidos', () => {
    it('deve retornar 401 para token ausente', async () => {
      const res = await request(app).get('/api/v1/protected');
      expect(res.status).toBe(401);
    });

    it('deve retornar 401 para token mal-formado', async () => {
      const res = await request(app)
        .get('/api/v1/protected')
        .set('Authorization', 'Bearer token.invalido.xxx');

      expect(res.status).toBe(401);
    });

    it('deve retornar 401 para token assinado com chave errada', async () => {
      const jwt = require('jsonwebtoken');
      const fakeToken = jwt.sign({ userId: 1, email: 'a@b.com', jti: 'fake' }, 'chave-errada', { expiresIn: '1h' });

      const res = await request(app)
        .get('/api/v1/protected')
        .set('Authorization', `Bearer ${fakeToken}`);

      expect(res.status).toBe(401);
    });

    it('deve retornar 401 após logout (token revogado)', async () => {
      await request(app).post('/api/v1/auth/register').send({ email: 'rev@example.com', password: 'Senha123' });
      const loginRes = await request(app).post('/api/v1/auth/login').send({ email: 'rev@example.com', password: 'Senha123' });
      const { token } = loginRes.body;

      // Verificar que token é válido antes do logout
      const before = await request(app).get('/api/v1/protected').set('Authorization', `Bearer ${token}`);
      expect(before.status).toBe(200);

      // Logout
      await request(app).post('/api/v1/auth/logout').set('Authorization', `Bearer ${token}`);

      // Token deve ser rejeitado após logout (Property 3 + Property 1)
      const after = await request(app).get('/api/v1/protected').set('Authorization', `Bearer ${token}`);
      expect(after.status).toBe(401);
    });

    it('deve permitir acesso com token válido e retornar userId', async () => {
      await request(app).post('/api/v1/auth/register').send({ email: 'valido@example.com', password: 'Senha123' });
      const loginRes = await request(app).post('/api/v1/auth/login').send({ email: 'valido@example.com', password: 'Senha123' });
      const { token } = loginRes.body;

      const res = await request(app).get('/api/v1/protected').set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('userId');
      expect(res.body).toHaveProperty('email', 'valido@example.com');
    });

    // Feature: finance-chat-app, Property 1: rejeição universal de tokens inválidos
    it('[PBT] Property 1: qualquer token inválido recebe 401', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant(''),
            fc.constant('Bearer'),
            fc.constant('Bearer '),
            fc.string({ minLength: 5, maxLength: 100 }),
            fc.constant('token.invalido.xxx'),
          ),
          async (badToken) => {
            const res = await request(app)
              .get('/api/v1/protected')
              .set('Authorization', badToken);

            return res.status === 401;
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
