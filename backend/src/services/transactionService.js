/**
 * Transaction Service — lógica de negócio para transações.
 *
 * Após criar uma receita, aciona o goalService para atualizar
 * o progresso das metas ativas (Requisito 4.3).
 */

const {
  createTransaction,
  updateTransaction,
  findById,
  findByUser,
  getLatestByUser,
} = require('../models/transaction');

/**
 * Cria uma transação e, se for receita, atualiza metas ativas.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {{ tipo, valor, descricao, category_id, data }} fields
 * @param {Function} [onReceita] - Callback chamado após criar receita: (db, userId, valor) => Promise
 * @returns {Promise<{ id, timestamp_utc, created_at, goalsUpdated? }>}
 */
async function create(db, userId, fields, onReceita) {
  const result = await createTransaction(db, userId, fields);

  // Acionar atualização de metas se for receita (Requisito 4.3)
  let goalsUpdated = null;
  if (fields.tipo === 'receita' && typeof onReceita === 'function') {
    try {
      goalsUpdated = await onReceita(db, userId, fields.valor);
    } catch (err) {
      // Não falhar a transação por erro nas metas
      console.warn('Aviso: erro ao atualizar metas:', err.message);
    }
  }

  return { ...result, goalsUpdated };
}

/**
 * Atualiza uma transação (usada na edição via chat — Requisito 2.7).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {number} id
 * @param {Partial<{ tipo, valor, descricao, category_id, data }>} fields
 * @returns {Promise<void>}
 */
async function update(db, userId, id, fields) {
  return updateTransaction(db, userId, id, fields);
}

module.exports = {
  create,
  update,
  findById,
  findByUser,
  getLatestByUser,
};
