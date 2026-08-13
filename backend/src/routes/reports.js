/**
 * Rotas de Relatórios.
 *
 * GET /api/v1/reports/summary           — resumo mensal
 * GET /api/v1/reports/by-category       — gastos por categoria
 * GET /api/v1/reports/balance-evolution — evolução de saldo (6 meses)
 * GET /api/v1/reports/export.csv        — exportar CSV
 *
 * Requisitos cobertos:
 * - R6.1, R6.2, R6.4, R6.5, R6.6, R6.7
 */

const express = require('express');
const { createAuthMiddleware } = require('../auth/authMiddleware');
const {
  getMonthlySummary,
  getBalanceEvolution,
  getCategoryBreakdown,
  exportCSV,
} = require('../reports/reportEngine');

/**
 * @param {sqlite3.Database} db
 * @param {string} jwtSecret
 * @returns {express.Router}
 */
function createReportsRouter(db, jwtSecret) {
  const router = express.Router();
  const auth = createAuthMiddleware(db, jwtSecret);

  router.use(auth);

  // GET /api/v1/reports/summary?mes=YYYY-MM
  router.get('/summary', async (req, res) => {
    const mes = req.query.mes || new Date().toISOString().slice(0, 7);

    if (!/^\d{4}-\d{2}$/.test(mes)) {
      return res.status(400).json({ error: 'Parâmetro mes deve estar no formato YYYY-MM.' });
    }

    try {
      const summary = await getMonthlySummary(db, req.userId, mes);
      return res.json(summary);
    } catch (err) {
      console.error('Erro em GET /reports/summary:', err.message);
      return res.status(500).json({ error: 'Erro ao gerar resumo.' });
    }
  });

  // GET /api/v1/reports/by-category?inicio=YYYY-MM-DD&fim=YYYY-MM-DD
  router.get('/by-category', async (req, res) => {
    const hoje = new Date();
    const inicio = req.query.inicio || `${hoje.toISOString().slice(0, 7)}-01`;
    const fimDefault = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).toISOString().split('T')[0];
    const fim = req.query.fim || fimDefault;

    try {
      const breakdown = await getCategoryBreakdown(db, req.userId, inicio, fim);
      return res.json({ breakdown });
    } catch (err) {
      console.error('Erro em GET /reports/by-category:', err.message);
      return res.status(500).json({ error: 'Erro ao gerar relatório por categoria.' });
    }
  });

  // GET /api/v1/reports/balance-evolution?meses=6
  router.get('/balance-evolution', async (req, res) => {
    const meses = Math.min(Math.max(Number(req.query.meses) || 6, 1), 24);

    try {
      const evolution = await getBalanceEvolution(db, req.userId, meses);
      return res.json({ evolution });
    } catch (err) {
      console.error('Erro em GET /reports/balance-evolution:', err.message);
      return res.status(500).json({ error: 'Erro ao gerar evolução de saldo.' });
    }
  });

  // GET /api/v1/reports/export.csv?inicio=YYYY-MM-DD&fim=YYYY-MM-DD
  router.get('/export.csv', async (req, res) => {
    const hoje = new Date();
    const inicio = req.query.inicio || `${hoje.toISOString().slice(0, 7)}-01`;
    const fimDefault = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).toISOString().split('T')[0];
    const fim = req.query.fim || fimDefault;

    try {
      const csv = await exportCSV(db, req.userId, inicio, fim);

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="financas-${inicio}-${fim}.csv"`);
      return res.send(csv);
    } catch (err) {
      console.error('Erro em GET /reports/export.csv:', err.message);
      return res.status(500).json({ error: 'Erro ao exportar CSV.' });
    }
  });

  return router;
}

module.exports = { createReportsRouter };
