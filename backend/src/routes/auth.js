/**
 * Rotas de autenticação.
 *
 * POST /api/v1/auth/register  — criar conta
 * POST /api/v1/auth/login     — login
 * POST /api/v1/auth/logout    — logout (revoga token)
 */

const express = require('express');
const { register, login, logout } = require('../auth/authService');
const { createAuthMiddleware } = require('../auth/authMiddleware');

/**
 * Cria o router de autenticação com dependências injetadas.
 *
 * @param {sqlite3.Database} db
 * @param {string} jwtSecret
 * @returns {express.Router}
 */
function createAuthRouter(db, jwtSecret) {
  const router = express.Router();
  const authMiddleware = createAuthMiddleware(db, jwtSecret);

  // POST /api/v1/auth/register
  router.post('/register', async (req, res) => {
    const { email, password } = req.body;

    // Validação de campos obrigatórios
    if (!email || !password) {
      return res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });
    }

    try {
      const result = await register(db, email, password);
      return res.status(201).json({ userId: result.userId });
    } catch (err) {
      if (err.code === 'VALIDATION_ERROR') {
        return res.status(400).json({ error: err.message });
      }
      if (err.code === 'EMAIL_ALREADY_EXISTS') {
        return res.status(409).json({ error: 'E-mail já cadastrado.' });
      }
      console.error('Erro em /register:', err.message);
      return res.status(500).json({ error: 'Erro interno do servidor.' });
    }
  });

  // POST /api/v1/auth/login
  router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    // Validação de campos obrigatórios — mensagem genérica (Requisito 1.3)
    if (!email || !password) {
      return res.status(400).json({ error: 'Credenciais inválidas.' });
    }

    try {
      const result = await login(db, email, password, jwtSecret);
      return res.status(200).json({
        token: result.token,
        expiresAt: result.expiresAt,
      });
    } catch (err) {
      if (err.code === 'INVALID_CREDENTIALS') {
        return res.status(401).json({ error: 'Credenciais inválidas.' });
      }
      console.error('Erro em /login:', err.message);
      return res.status(500).json({ error: 'Erro interno do servidor.' });
    }
  });

  // POST /api/v1/auth/logout  (requer autenticação)
  router.post('/logout', authMiddleware, async (req, res) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader.slice(7);

    try {
      await logout(db, token, jwtSecret);
      return res.status(200).json({});
    } catch (err) {
      console.error('Erro em /logout:', err.message);
      return res.status(500).json({ error: 'Erro interno do servidor.' });
    }
  });

  return router;
}

module.exports = { createAuthRouter };
