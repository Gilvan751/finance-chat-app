/**
 * Model de Metas Financeiras.
 *
 * Requisitos cobertos:
 * - R4.2: campos obrigatórios da Financial_Goal
 * - R4.5: marcar metas expiradas automaticamente no findActiveByUser
 * - R8.3: timestamps de criação e modificação
 */

/**
 * Cria uma nova meta financeira.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {{ descricao: string, valor_alvo: number, prazo: string }} fields
 * @returns {Promise<number>} ID da meta criada
 */
async function createGoal(db, userId, { descricao, valor_alvo, prazo }) {
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO financial_goals (user_id, descricao, valor_alvo, prazo)
       VALUES (?, ?, ?, ?)`,
      [userId, descricao.trim(), valor_alvo, prazo],
      function (err) {
        if (err) return reject(err);
        resolve(this.lastID);
      }
    );
  });
}

/**
 * Busca todas as metas ativas do usuário.
 * Marca automaticamente as metas com prazo vencido como 'expirada' (Requisito 4.5).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @returns {Promise<Object[]>}
 */
async function findActiveByUser(db, userId) {
  // Marcar metas expiradas antes de retornar
  await markExpired(db, userId);

  return new Promise((resolve, reject) => {
    db.all(
      `SELECT * FROM financial_goals
       WHERE user_id = ? AND status = 'ativa'
       ORDER BY created_at ASC`,
      [userId],
      (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      }
    );
  });
}

/**
 * Busca todas as metas de um usuário com filtro de status opcional.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {string} [status] - 'ativa' | 'concluida' | 'expirada'
 * @returns {Promise<Object[]>}
 */
async function findAllByUser(db, userId, status) {
  await markExpired(db, userId);

  const conditions = ['user_id = ?'];
  const params = [userId];

  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }

  return new Promise((resolve, reject) => {
    db.all(
      `SELECT * FROM financial_goals
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at ASC`,
      params,
      (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      }
    );
  });
}

/**
 * Busca uma meta pelo ID verificando propriedade do usuário.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {number} id
 * @returns {Promise<Object|null>}
 */
async function findGoalById(db, userId, id) {
  return new Promise((resolve, reject) => {
    db.get(
      'SELECT * FROM financial_goals WHERE id = ? AND user_id = ?',
      [id, userId],
      (err, row) => {
        if (err) return reject(err);
        resolve(row || null);
      }
    );
  });
}

/**
 * Atualiza campos de uma meta.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {number} id
 * @param {Partial<{ valor_acumulado, status, descricao, prazo }>} fields
 * @returns {Promise<void>}
 */
async function updateGoal(db, userId, id, fields) {
  const sets = [];
  const params = [];

  if (fields.valor_acumulado !== undefined) { sets.push('valor_acumulado = ?'); params.push(fields.valor_acumulado); }
  if (fields.status !== undefined)          { sets.push('status = ?');          params.push(fields.status); }
  if (fields.descricao !== undefined)       { sets.push('descricao = ?');       params.push(fields.descricao); }
  if (fields.prazo !== undefined)           { sets.push('prazo = ?');           params.push(fields.prazo); }

  if (sets.length === 0) return;

  sets.push("updated_at = datetime('now')");
  params.push(id, userId);

  return new Promise((resolve, reject) => {
    db.run(
      `UPDATE financial_goals SET ${sets.join(', ')} WHERE id = ? AND user_id = ?`,
      params,
      (err) => {
        if (err) return reject(err);
        resolve();
      }
    );
  });
}

/**
 * Conta quantas metas ativas o usuário possui.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @returns {Promise<number>}
 */
async function countActiveByUser(db, userId) {
  return new Promise((resolve, reject) => {
    db.get(
      "SELECT COUNT(*) as c FROM financial_goals WHERE user_id = ? AND status = 'ativa'",
      [userId],
      (err, row) => {
        if (err) return reject(err);
        resolve(row.c);
      }
    );
  });
}

/**
 * Marca como 'expirada' toda meta ativa cujo prazo já passou (Requisito 4.5).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @returns {Promise<void>}
 */
async function markExpired(db, userId) {
  const today = new Date().toISOString().split('T')[0];
  return new Promise((resolve, reject) => {
    db.run(
      `UPDATE financial_goals
       SET status = 'expirada', updated_at = datetime('now')
       WHERE user_id = ? AND status = 'ativa' AND prazo < ?`,
      [userId, today],
      (err) => {
        if (err) return reject(err);
        resolve();
      }
    );
  });
}

module.exports = {
  createGoal,
  findActiveByUser,
  findAllByUser,
  findGoalById,
  updateGoal,
  countActiveByUser,
  markExpired,
};
