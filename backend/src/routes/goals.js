/**
 * Rotas de Metas Financeiras.
 *
 * GET    /api/v1/goals           — listar metas (chama checkExpired antes)
 * POST   /api/v1/goals           — criar meta
 * GET    /api/v1/goals/:id       — detalhe de meta
 * PATCH  /api/v1/goals/:id/status — atualizar status manualmente
 *
 * Requisitos cobertos:
 * - R4.1, R4.2, R4.3, R4.4, R4.5, R4.6, R4.7
 */

const express = require('express');
const { createAuthMiddleware } = require('../auth/authMiddleware');
const {
  create,
  checkExpired,
  findAllByUser,
  findGoalById,
  updateGoal,
} = require('../services/goalService');

/**
 * @param {sqlite3.Database} db
 * @param {string} jwtSecret
 * @returns {express.Router}
 */
function createGoalsRouter(db, jwtSecret) {
  const router = express.Router();
  const auth = createAuthMiddleware(db, jwtSecret);

  router.use(auth);

  // GET /api/v1/goals
  router.get('/', async (req, res) => {
    try {
      // Verificar e marcar metas expiradas antes de retornar (Requisito 4.5)
      await checkExpired(db, req.userId);

      const { status } = req.query;
      const goals = await findAllByUser(db, req.userId, status);

      // Calcular percentual de cada meta
      const withProgress = goals.map(g => ({
        ...g,
        percentual: g.valor_alvo > 0
          ? Math.min(100, Math.round((g.valor_acumulado / g.valor_alvo) * 100))
          : 0,
      }));

      return res.json({ goals: withProgress });
    } catch (err) {
      console.error('Erro em GET /goals:', err.message);
      return res.status(500).json({ error: 'Erro ao buscar metas.' });
    }
  });

  // POST /api/v1/goals
  router.post('/', async (req, res) => {
    const { descricao, valor_alvo, prazo } = req.body;

    if (!descricao || valor_alvo === undefined || !prazo) {
      return res.status(400).json({ error: 'Campos obrigatórios: descricao, valor_alvo, prazo.' });
    }

    try {
      const result = await create(db, req.userId, {
        descricao,
        valor_alvo: Number(valor_alvo),
        prazo,
      });
      return res.status(201).json({ id: result.id });
    } catch (err) {
      if (err.code === 'VALIDATION_ERROR') {
        return res.status(400).json({ error: err.message, errors: err.errors });
      }
      // Limite de 10 metas (Requisito 4.7 — Property 15)
      if (err.code === 'GOALS_LIMIT_EXCEEDED') {
        return res.status(409).json({ error: err.message });
      }
      console.error('Erro em POST /goals:', err.message);
      return res.status(500).json({ error: 'Erro ao criar meta.' });
    }
  });

  // GET /api/v1/goals/:id
  router.get('/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID inválido.' });

    try {
      const goal = await findGoalById(db, req.userId, id);
      if (!goal) return res.status(404).json({ error: 'Meta não encontrada.' });

      return res.json({
        ...goal,
        percentual: goal.valor_alvo > 0
          ? Math.min(100, Math.round((goal.valor_acumulado / goal.valor_alvo) * 100))
          : 0,
      });
    } catch (err) {
      console.error('Erro em GET /goals/:id:', err.message);
      return res.status(500).json({ error: 'Erro ao buscar meta.' });
    }
  });

  // PATCH /api/v1/goals/:id/status
  router.patch('/:id/status', async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;

    if (!id) return res.status(400).json({ error: 'ID inválido.' });

    const VALID_STATUSES = ['ativa', 'concluida', 'expirada'];
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `status deve ser: ${VALID_STATUSES.join(', ')}.` });
    }

    try {
      const goal = await findGoalById(db, req.userId, id);
      if (!goal) return res.status(404).json({ error: 'Meta não encontrada.' });

      await updateGoal(db, req.userId, id, { status });
      return res.json({ ok: true });
    } catch (err) {
      console.error('Erro em PATCH /goals/:id/status:', err.message);
      return res.status(500).json({ error: 'Erro ao atualizar status.' });
    }
  });

  return router;
}

module.exports = { createGoalsRouter };
