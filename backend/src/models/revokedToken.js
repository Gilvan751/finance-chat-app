/**
 * Model de Tokens Revogados.
 * Garante que tokens de logout explícito não sejam reutilizados (Requisito 1.5).
 */

/**
 * Revoga um token pelo seu JTI (JWT ID).
 *
 * @param {sqlite3.Database} db
 * @param {string} jti - ID único do token JWT
 * @returns {Promise<void>}
 */
async function revokeToken(db, jti) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO revoked_tokens (jti) VALUES (?)',
      [jti],
      (err) => {
        if (err) return reject(err);
        resolve();
      }
    );
  });
}

/**
 * Verifica se um token está revogado.
 *
 * @param {sqlite3.Database} db
 * @param {string} jti - ID único do token JWT
 * @returns {Promise<boolean>} true se revogado
 */
async function isRevoked(db, jti) {
  return new Promise((resolve, reject) => {
    db.get(
      'SELECT jti FROM revoked_tokens WHERE jti = ?',
      [jti],
      (err, row) => {
        if (err) return reject(err);
        resolve(!!row);
      }
    );
  });
}

module.exports = { revokeToken, isRevoked };
