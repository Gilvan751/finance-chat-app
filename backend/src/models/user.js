/**
 * Model de Usuários.
 * Funções de acesso ao banco para a tabela users.
 */

/**
 * Cria um novo usuário no banco.
 *
 * @param {sqlite3.Database} db
 * @param {string} email
 * @param {string} passwordHash - Hash bcrypt da senha
 * @returns {Promise<number>} ID do usuário criado
 */
async function createUser(db, email, passwordHash) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO users (email, password_hash) VALUES (?, ?)',
      [email, passwordHash],
      function (err) {
        if (err) return reject(err);
        resolve(this.lastID);
      }
    );
  });
}

/**
 * Busca um usuário pelo e-mail.
 *
 * @param {sqlite3.Database} db
 * @param {string} email
 * @returns {Promise<Object|null>} Usuário ou null
 */
async function findByEmail(db, email) {
  return new Promise((resolve, reject) => {
    db.get(
      'SELECT id, email, password_hash, created_at FROM users WHERE email = ?',
      [email],
      (err, row) => {
        if (err) return reject(err);
        resolve(row || null);
      }
    );
  });
}

/**
 * Busca um usuário pelo ID.
 *
 * @param {sqlite3.Database} db
 * @param {number} id
 * @returns {Promise<Object|null>} Usuário ou null
 */
async function findById(db, id) {
  return new Promise((resolve, reject) => {
    db.get(
      'SELECT id, email, created_at FROM users WHERE id = ?',
      [id],
      (err, row) => {
        if (err) return reject(err);
        resolve(row || null);
      }
    );
  });
}

module.exports = { createUser, findByEmail, findById };
