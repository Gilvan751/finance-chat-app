/**
 * Middleware de autenticação JWT.
 *
 * Extrai o Bearer token do header Authorization, verifica assinatura,
 * expiração e revogação. Retorna 401 em qualquer falha (Requisito 1.4).
 * Injeta req.userId e req.userEmail para uso nos controllers.
 */

const { verifyToken } = require('./authService');

/**
 * Cria o middleware de autenticação com as dependências injetadas.
 *
 * @param {sqlite3.Database} db - Instância do banco de dados
 * @param {string} jwtSecret - Chave secreta JWT
 * @returns {Function} Middleware Express
 */
function createAuthMiddleware(db, jwtSecret) {
  return async function authMiddleware(req, res, next) {
    const authHeader = req.headers['authorization'];

    // Token ausente
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Autenticação necessária.' });
    }

    const token = authHeader.slice(7); // remove "Bearer "

    try {
      const payload = await verifyToken(db, token, jwtSecret);
      req.userId = payload.userId;
      req.userEmail = payload.email;
      next();
    } catch (err) {
      // 401 para qualquer falha: token inválido, expirado ou revogado
      return res.status(401).json({ error: 'Autenticação necessária.' });
    }
  };
}

module.exports = { createAuthMiddleware };
