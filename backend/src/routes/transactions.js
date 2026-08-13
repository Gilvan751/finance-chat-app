/**
 * Rotas de Transações.
 *
 * GET    /api/v1/transactions          — listar com filtros
 * POST   /api/v1/transactions          — criar transação
 * PUT    /api/v1/transactions/:id      — atualizar transação
 * DELETE /api/v1/transactions/:id      — remover transação
 * POST   /api/v1/transactions/:id/reclassify — corrigir categoria + aprender
 */

const express = require('express');
const { create, update, findById, findByUser, getLatestByUser } = require('../services/transactionService');
const { deleteTransaction } = require('../models/transaction');
const { createAuthMiddleware } = require('../auth/authMiddleware');

/**
 * Cria o router de transações com dependências injetadas.
 *
 * @param {sqlite3.Database} db
 * @param {string} jwtSecret
 * @param {Function} [onReceita] - Callback para atualizar metas após receita
 * @returns {express.Router}
 */
function createTransactionsRouter(db, jwtSecret, onReceita) {
  const router = express.Router();
  const auth = createAuthMiddleware(db, jwtSecret);

  // Todas as rotas requerem autenticação
  router.use(auth);

  // GET /api/v1/transactions
  router.get('/', async (req, res) => {
    try {
      const { inicio, fim, category_id, tipo, page, limit } = req.query;
      const result = await findByUser(db, req.userId, {
        inicio,
        fim,
        category_id: category_id ? Number(category_id) : undefined,
        tipo,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 20,
      });
      return res.json(result);
    } catch (err) {
      console.error('Erro em GET /transactions:', err.message);
      return res.status(500).json({ error: 'Erro ao buscar transações.' });
    }
  });

  // POST /api/v1/transactions
  router.post('/', async (req, res) => {
    const { tipo, valor, descricao, category_id, data } = req.body;

    if (!tipo || valor === undefined || !descricao || !category_id || !data) {
      return res.status(400).json({ error: 'Campos obrigatórios: tipo, valor, descricao, category_id, data.' });
    }

    try {
      const result = await create(
        db,
        req.userId,
        {
          tipo,
          valor: Number(valor),
          descricao,
          category_id: Number(category_id),
          data,
        },
        onReceita
      );
      return res.status(201).json(result);
    } catch (err) {
      if (err.code === 'VALIDATION_ERROR') {
        return res.status(400).json({ error: err.message, errors: err.errors });
      }
      console.error('Erro em POST /transactions:', err.message);
      return res.status(500).json({ error: 'Erro ao salvar transação.' });
    }
  });

  // PUT /api/v1/transactions/:id
  router.put('/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID inválido.' });

    try {
      await update(db, req.userId, id, {
        tipo: req.body.tipo,
        valor: req.body.valor !== undefined ? Number(req.body.valor) : undefined,
        descricao: req.body.descricao,
        category_id: req.body.category_id ? Number(req.body.category_id) : undefined,
        data: req.body.data,
      });
      return res.json({ ok: true });
    } catch (err) {
      if (err.code === 'NOT_FOUND') return res.status(404).json({ error: err.message });
      if (err.code === 'VALIDATION_ERROR') return res.status(400).json({ error: err.message, errors: err.errors });
      console.error('Erro em PUT /transactions/:id:', err.message);
      return res.status(500).json({ error: 'Erro ao atualizar transação.' });
    }
  });

  // DELETE /api/v1/transactions/:id
  router.delete('/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID inválido.' });

    try {
      await deleteTransaction(db, req.userId, id);
      return res.json({ ok: true });
    } catch (err) {
      if (err.code === 'NOT_FOUND') return res.status(404).json({ error: err.message });
      console.error('Erro em DELETE /transactions/:id:', err.message);
      return res.status(500).json({ error: 'Erro ao remover transação.' });
    }
  });

  // POST /api/v1/transactions/:id/reclassify — corrigir categoria e aprender (Requisito 3.4)
  router.post('/:id/reclassify', async (req, res) => {
    const id = Number(req.params.id);
    const { category_id } = req.body;

    if (!id || !category_id) {
      return res.status(400).json({ error: 'id e category_id são obrigatórios.' });
    }

    try {
      // Buscar transação atual
      const tx = await findById(db, req.userId, id);
      if (!tx) return res.status(404).json({ error: 'Transação não encontrada.' });

      // Normalizar descrição para o histórico
      const { normalize } = require('../../../shared/nlp/normalizer');
      const descNorm = normalize(tx.descricao);

      // Atualizar a categoria da transação
      await update(db, req.userId, id, { category_id: Number(category_id) });

      // Inserir/atualizar histórico de aprendizado com INSERT OR REPLACE + frequência
      await new Promise((resolve, reject) => {
        db.run(
          `INSERT INTO classification_history (user_id, desc_normalizada, category_id, frequencia)
           VALUES (?, ?, ?, 1)
           ON CONFLICT(user_id, desc_normalizada, category_id)
           DO UPDATE SET frequencia = frequencia + 1`,
          [req.userId, descNorm, Number(category_id)],
          (err) => {
            if (err) return reject(err);
            resolve();
          }
        );
      });

      return res.json({ ok: true });
    } catch (err) {
      console.error('Erro em POST /transactions/:id/reclassify:', err.message);
      return res.status(500).json({ error: 'Erro ao reclassificar transação.' });
    }
  });

  return router;
}

module.exports = { createTransactionsRouter };
