/**
 * Model de Transações.
 * Todas as escritas são atômicas (Requisito 8.2).
 * Validação de campos antes de gravar (Requisito 8.5).
 */

const VALID_TIPOS = ['despesa', 'receita'];
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Valida os campos de uma transação antes de persistir.
 *
 * @param {{ tipo, valor, descricao, category_id, data }} fields
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateTransactionFields({ tipo, valor, descricao, category_id, data }) {
  const errors = [];

  if (!VALID_TIPOS.includes(tipo)) {
    errors.push(`tipo deve ser 'despesa' ou 'receita'.`);
  }
  // valor >= 0 (zero é válido — Requisito 8.5)
  if (typeof valor !== 'number' || valor < 0) {
    errors.push('valor deve ser um número inteiro >= 0.');
  }
  if (!descricao || typeof descricao !== 'string' || descricao.trim().length === 0) {
    errors.push('descricao é obrigatória.');
  }
  if (!category_id || typeof category_id !== 'number') {
    errors.push('category_id é obrigatório.');
  }
  if (!data || !ISO_DATE_REGEX.test(data)) {
    errors.push('data deve estar no formato YYYY-MM-DD.');
  } else {
    const d = new Date(data);
    if (isNaN(d.getTime())) errors.push('data inválida.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Cria uma nova transação (operação atômica — Requisito 8.2).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {{ tipo, valor, descricao, category_id, data }} fields
 * @returns {Promise<{ id: number, timestamp_utc: string }>}
 */
async function createTransaction(db, userId, fields) {
  const { tipo, valor, descricao, category_id, data } = fields;

  const validation = validateTransactionFields({ tipo, valor, descricao, category_id, data });
  if (!validation.valid) {
    const err = new Error(validation.errors.join(' '));
    err.code = 'VALIDATION_ERROR';
    err.errors = validation.errors;
    throw err;
  }

  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION', (err) => {
        if (err) return reject(err);

        db.run(
          `INSERT INTO transactions (user_id, tipo, valor, descricao, category_id, data)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [userId, tipo, valor, descricao.trim(), category_id, data],
          function (err) {
            if (err) {
              return db.run('ROLLBACK', () => reject(err));
            }
            const id = this.lastID;
            db.run('COMMIT', (err) => {
              if (err) return reject(err);
              // Buscar timestamp gerado pelo banco
              db.get(
                'SELECT timestamp_utc, created_at FROM transactions WHERE id = ?',
                [id],
                (err, row) => {
                  if (err) return reject(err);
                  resolve({ id, timestamp_utc: row.timestamp_utc, created_at: row.created_at });
                }
              );
            });
          }
        );
      });
    });
  });
}

/**
 * Atualiza uma transação existente (Requisito 2.7 — edição via chat).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {number} id
 * @param {Partial<{ tipo, valor, descricao, category_id, data }>} fields
 * @returns {Promise<void>}
 */
async function updateTransaction(db, userId, id, fields) {
  // Verificar que a transação existe e pertence ao usuário
  const existing = await findById(db, userId, id);
  if (!existing) {
    const err = new Error('Transação não encontrada.');
    err.code = 'NOT_FOUND';
    throw err;
  }

  // Mesclar campos existentes com os novos para validação
  const merged = {
    tipo: fields.tipo ?? existing.tipo,
    valor: fields.valor ?? existing.valor,
    descricao: fields.descricao ?? existing.descricao,
    category_id: fields.category_id ?? existing.category_id,
    data: fields.data ?? existing.data,
  };

  const validation = validateTransactionFields(merged);
  if (!validation.valid) {
    const err = new Error(validation.errors.join(' '));
    err.code = 'VALIDATION_ERROR';
    err.errors = validation.errors;
    throw err;
  }

  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION', (err) => {
        if (err) return reject(err);

        db.run(
          `UPDATE transactions
           SET tipo = ?, valor = ?, descricao = ?, category_id = ?, data = ?,
               updated_at = datetime('now')
           WHERE id = ? AND user_id = ?`,
          [merged.tipo, merged.valor, merged.descricao.trim(), merged.category_id, merged.data, id, userId],
          function (err) {
            if (err) {
              return db.run('ROLLBACK', () => reject(err));
            }
            db.run('COMMIT', (err) => {
              if (err) return reject(err);
              resolve();
            });
          }
        );
      });
    });
  });
}

/**
 * Remove uma transação.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {number} id
 * @returns {Promise<void>}
 */
async function deleteTransaction(db, userId, id) {
  const existing = await findById(db, userId, id);
  if (!existing) {
    const err = new Error('Transação não encontrada.');
    err.code = 'NOT_FOUND';
    throw err;
  }

  return new Promise((resolve, reject) => {
    db.run(
      'DELETE FROM transactions WHERE id = ? AND user_id = ?',
      [id, userId],
      (err) => {
        if (err) return reject(err);
        resolve();
      }
    );
  });
}

/**
 * Busca uma transação pelo ID, verificando propriedade do usuário.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {number} id
 * @returns {Promise<Object|null>}
 */
async function findById(db, userId, id) {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT t.*, c.nome as categoria_nome
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.id = ? AND t.user_id = ?`,
      [id, userId],
      (err, row) => {
        if (err) return reject(err);
        resolve(row || null);
      }
    );
  });
}

/**
 * Lista as transações de um usuário com filtros opcionais.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {{ inicio?, fim?, category_id?, tipo?, page?, limit? }} filters
 * @returns {Promise<{ transactions: Object[], total: number }>}
 */
async function findByUser(db, userId, filters = {}) {
  const {
    inicio,
    fim,
    category_id,
    tipo,
    page = 1,
    limit = 20,
  } = filters;

  const conditions = ['t.user_id = ?'];
  const params = [userId];

  if (inicio) { conditions.push('t.data >= ?'); params.push(inicio); }
  if (fim)    { conditions.push('t.data <= ?'); params.push(fim); }
  if (category_id) { conditions.push('t.category_id = ?'); params.push(category_id); }
  if (tipo)   { conditions.push('t.tipo = ?'); params.push(tipo); }

  const where = conditions.join(' AND ');
  const offset = (page - 1) * limit;

  const [rows, countRow] = await Promise.all([
    new Promise((resolve, reject) => {
      db.all(
        `SELECT t.*, c.nome as categoria_nome
         FROM transactions t
         JOIN categories c ON c.id = t.category_id
         WHERE ${where}
         ORDER BY t.data DESC, t.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset],
        (err, rows) => {
          if (err) return reject(err);
          resolve(rows);
        }
      );
    }),
    new Promise((resolve, reject) => {
      db.get(
        `SELECT COUNT(*) as total FROM transactions t WHERE ${where}`,
        params,
        (err, row) => {
          if (err) return reject(err);
          resolve(row);
        }
      );
    }),
  ]);

  return { transactions: rows, total: countRow.total };
}

/**
 * Busca a transação mais recente de um usuário (para edição via chat — Requisito 2.7).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @returns {Promise<Object|null>}
 */
async function getLatestByUser(db, userId) {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT t.*, c.nome as categoria_nome
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = ?
       ORDER BY t.created_at DESC
       LIMIT 1`,
      [userId],
      (err, row) => {
        if (err) return reject(err);
        resolve(row || null);
      }
    );
  });
}

module.exports = {
  createTransaction,
  updateTransaction,
  deleteTransaction,
  findById,
  findByUser,
  getLatestByUser,
  validateTransactionFields,
};
