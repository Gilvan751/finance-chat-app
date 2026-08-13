/**
 * Rotas de Categorias.
 *
 * GET  /api/v1/categories  — listar categorias do sistema + personalizadas do usuário
 * POST /api/v1/categories  — criar categoria personalizada
 *
 * Requisitos cobertos:
 * - R3.1: expor as 9 categorias do sistema
 * - R3.3: permitir seleção manual de categoria pelo usuário
 */

const express = require('express');
const { createAuthMiddleware } = require('../auth/authMiddleware');

/**
 * Cria o router de categorias com dependências injetadas.
 *
 * @param {sqlite3.Database} db
 * @param {string} jwtSecret
 * @returns {express.Router}
 */
function createCategoriesRouter(db, jwtSecret) {
  const router = express.Router();
  const auth = createAuthMiddleware(db, jwtSecret);

  // Todas as rotas requerem autenticação
  router.use(auth);

  // GET /api/v1/categories
  // Retorna categorias do sistema + categorias personalizadas do usuário autenticado
  router.get('/', async (req, res) => {
    try {
      const categories = await new Promise((resolve, reject) => {
        db.all(
          `SELECT id, nome, is_system, user_id
           FROM categories
           WHERE is_system = 1 OR user_id = ?
           ORDER BY is_system DESC, nome ASC`,
          [req.userId],
          (err, rows) => {
            if (err) return reject(err);
            resolve(rows);
          }
        );
      });
      return res.json({ categories });
    } catch (err) {
      console.error('Erro em GET /categories:', err.message);
      return res.status(500).json({ error: 'Erro ao buscar categorias.' });
    }
  });

  // POST /api/v1/categories
  // Cria categoria personalizada vinculada ao userId autenticado
  router.post('/', async (req, res) => {
    const { nome } = req.body;

    if (!nome || typeof nome !== 'string' || nome.trim().length === 0) {
      return res.status(400).json({ error: 'O campo nome é obrigatório.' });
    }

    if (nome.trim().length > 50) {
      return res.status(400).json({ error: 'O nome da categoria deve ter no máximo 50 caracteres.' });
    }

    try {
      // Verificar se já existe categoria com esse nome para o usuário
      const existing = await new Promise((resolve, reject) => {
        db.get(
          `SELECT id FROM categories
           WHERE (is_system = 1 OR user_id = ?) AND LOWER(nome) = LOWER(?)`,
          [req.userId, nome.trim()],
          (err, row) => {
            if (err) return reject(err);
            resolve(row || null);
          }
        );
      });

      if (existing) {
        return res.status(409).json({ error: 'Já existe uma categoria com esse nome.' });
      }

      const id = await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO categories (user_id, nome, is_system) VALUES (?, ?, 0)',
          [req.userId, nome.trim()],
          function (err) {
            if (err) return reject(err);
            resolve(this.lastID);
          }
        );
      });

      return res.status(201).json({ id, nome: nome.trim(), is_system: 0 });
    } catch (err) {
      console.error('Erro em POST /categories:', err.message);
      return res.status(500).json({ error: 'Erro ao criar categoria.' });
    }
  });

  return router;
}

module.exports = { createCategoriesRouter };
