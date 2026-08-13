/**
 * Goal Service — lógica de negócio para metas financeiras.
 *
 * Requisitos cobertos:
 * - R4.1: criar meta via chat
 * - R4.3: atualizar progresso ao receber receita
 * - R4.4: marcar como concluída ao atingir 100%
 * - R4.5: marcar como expirada quando prazo vence
 * - R4.7: limite de 10 metas ativas simultâneas
 */

const {
  createGoal,
  findActiveByUser,
  findAllByUser,
  findGoalById,
  updateGoal,
  countActiveByUser,
  markExpired,
} = require('../models/goal');

const MAX_ACTIVE_GOALS = 10;

/**
 * Valida os campos de uma meta antes de criar.
 *
 * @param {{ descricao, valor_alvo, prazo }} fields
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateGoalFields({ descricao, valor_alvo, prazo }) {
  const errors = [];
  const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

  if (!descricao || typeof descricao !== 'string' || descricao.trim().length === 0) {
    errors.push('descricao é obrigatória.');
  }
  if (typeof valor_alvo !== 'number' || valor_alvo <= 0) {
    errors.push('valor_alvo deve ser um número maior que zero.');
  }
  if (!prazo || !ISO_DATE.test(prazo) || isNaN(new Date(prazo).getTime())) {
    errors.push('prazo deve ser uma data válida no formato YYYY-MM-DD.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Cria uma nova meta financeira.
 * Verifica o limite de 10 metas ativas (Requisito 4.7).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {{ descricao, valor_alvo, prazo }} fields
 * @returns {Promise<{ id: number }>}
 */
async function create(db, userId, fields) {
  const validation = validateGoalFields(fields);
  if (!validation.valid) {
    const err = new Error(validation.errors.join(' '));
    err.code = 'VALIDATION_ERROR';
    err.errors = validation.errors;
    throw err;
  }

  // Verificar limite de 10 metas ativas (Requisito 4.7 — Property 15)
  const activeCount = await countActiveByUser(db, userId);
  if (activeCount >= MAX_ACTIVE_GOALS) {
    const err = new Error(`Limite de ${MAX_ACTIVE_GOALS} metas ativas atingido.`);
    err.code = 'GOALS_LIMIT_EXCEEDED';
    throw err;
  }

  const id = await createGoal(db, userId, fields);
  return { id };
}

/**
 * Atualiza o progresso de todas as metas ativas ao receber uma receita.
 * Marca como concluída quando valor_acumulado >= valor_alvo (Requisito 4.3, 4.4).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {number} valorCentavos - Valor da receita em centavos
 * @returns {Promise<Array<{ id, percentual, status }>>} Metas atualizadas
 */
async function updateProgress(db, userId, valorCentavos) {
  const activeGoals = await findActiveByUser(db, userId);
  if (activeGoals.length === 0) return [];

  const updates = [];

  for (const goal of activeGoals) {
    const novoAcumulado = goal.valor_acumulado + valorCentavos;
    const percentual = Math.min(100, Math.round((novoAcumulado / goal.valor_alvo) * 100));
    const novoStatus = novoAcumulado >= goal.valor_alvo ? 'concluida' : 'ativa';

    await updateGoal(db, userId, goal.id, {
      valor_acumulado: novoAcumulado,
      status: novoStatus,
    });

    updates.push({ id: goal.id, percentual, status: novoStatus, descricao: goal.descricao });
  }

  return updates;
}

/**
 * Verifica e marca metas expiradas (Requisito 4.5).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @returns {Promise<void>}
 */
async function checkExpired(db, userId) {
  return markExpired(db, userId);
}

module.exports = {
  create,
  updateProgress,
  checkExpired,
  findActiveByUser,
  findAllByUser,
  findGoalById,
  updateGoal,
  validateGoalFields,
};
