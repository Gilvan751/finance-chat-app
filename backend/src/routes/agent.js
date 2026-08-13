/**
 * Rota do Agente Financeiro.
 *
 * GET /api/v1/agent/tips — retorna até 3 dicas personalizadas
 *
 * Requisitos cobertos:
 * - R5.1: buscar transações dos últimos 30 dias
 * - R5.6: retornar dicas relevantes ou mensagem de ausência
 * - R5.7: sem chamadas a serviços externos
 */

const express = require('express');
const { createAuthMiddleware } = require('../auth/authMiddleware');
const { analyze } = require('../../../shared/agent/index');

/**
 * @param {sqlite3.Database} db
 * @param {string} jwtSecret
 * @returns {express.Router}
 */
function createAgentRouter(db, jwtSecret) {
  const router = express.Router();
  const auth = createAuthMiddleware(db, jwtSecret);

  router.use(auth);

  // GET /api/v1/agent/tips
  router.get('/tips', async (req, res) => {
    try {
      const hoje = new Date();
      const trintaDiasAtras = new Date(hoje);
      trintaDiasAtras.setDate(trintaDiasAtras.getDate() - 30);
      const dataInicio30 = trintaDiasAtras.toISOString().split('T')[0];

      // Mês anterior para comparação de crescimento
      const mesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
      const mesAnteriorFim = new Date(hoje.getFullYear(), hoje.getMonth(), 0);
      const mesAnteriorInicio = mesAnterior.toISOString().split('T')[0];
      const mesAnteriorFimStr = mesAnteriorFim.toISOString().split('T')[0];

      // Buscar transações dos últimos 30 dias
      const transacoes30dias = await new Promise((resolve, reject) => {
        db.all(
          `SELECT t.id, t.tipo, t.valor, t.descricao, t.data, c.nome as categoria_nome
           FROM transactions t
           JOIN categories c ON c.id = t.category_id
           WHERE t.user_id = ? AND t.data >= ?
           ORDER BY t.data ASC`,
          [req.userId, dataInicio30],
          (err, rows) => {
            if (err) return reject(err);
            resolve(rows);
          }
        );
      });

      // Buscar transações do mês anterior para comparação
      const transacoesMesAnterior = await new Promise((resolve, reject) => {
        db.all(
          `SELECT t.id, t.tipo, t.valor, t.descricao, t.data, c.nome as categoria_nome
           FROM transactions t
           JOIN categories c ON c.id = t.category_id
           WHERE t.user_id = ? AND t.data >= ? AND t.data <= ?
           ORDER BY t.data ASC`,
          [req.userId, mesAnteriorInicio, mesAnteriorFimStr],
          (err, rows) => {
            if (err) return reject(err);
            resolve(rows);
          }
        );
      });

      // Invocar o agente (módulo compartilhado — R5.7: sem chamadas externas)
      const dicas = analyze(transacoes30dias, transacoesMesAnterior);

      return res.json({ tips: dicas });
    } catch (err) {
      console.error('Erro em GET /agent/tips:', err.message);
      return res.status(500).json({ error: 'Erro ao gerar dicas.' });
    }
  });

  return router;
}

module.exports = { createAgentRouter };
