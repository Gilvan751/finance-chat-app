/**
 * Auth_Service — registro, login, logout e verificação de token JWT.
 *
 * Requisitos cobertos:
 * - R1.1: bcrypt cost >= 10
 * - R1.2: token JWT com expiração de 24h
 * - R1.3: mensagem de erro genérica sem indicar campo incorreto
 * - R1.5: logout revoga token na lista de tokens revogados
 * - R1.7: senha mínimo 8 chars, 1 maiúscula, 1 minúscula, 1 dígito
 */

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const { createUser, findByEmail, findById } = require('../models/user');
const { revokeToken, isRevoked } = require('../models/revokedToken');

const BCRYPT_COST = 10;
const JWT_EXPIRATION = '24h';

/**
 * Valida as regras de senha:
 * - mínimo 8 caracteres
 * - ao menos 1 letra maiúscula
 * - ao menos 1 letra minúscula
 * - ao menos 1 dígito numérico
 *
 * @param {string} password
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validatePassword(password) {
  const errors = [];

  if (!password || password.length < 8) {
    errors.push('A senha deve ter no mínimo 8 caracteres.');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('A senha deve conter ao menos uma letra maiúscula.');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('A senha deve conter ao menos uma letra minúscula.');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('A senha deve conter ao menos um dígito numérico.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Valida o formato do e-mail.
 *
 * @param {string} email
 * @returns {boolean}
 */
function validateEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Registra um novo usuário.
 *
 * @param {sqlite3.Database} db
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ userId: number }>}
 * @throws {Error} com code 'VALIDATION_ERROR' ou 'EMAIL_ALREADY_EXISTS'
 */
async function register(db, email, password) {
  // Validar e-mail
  if (!validateEmail(email)) {
    const err = new Error('E-mail inválido.');
    err.code = 'VALIDATION_ERROR';
    err.field = 'email';
    throw err;
  }

  // Validar senha (Requisito 1.7)
  const { valid, errors } = validatePassword(password);
  if (!valid) {
    const err = new Error(errors.join(' '));
    err.code = 'VALIDATION_ERROR';
    err.field = 'password';
    throw err;
  }

  // Verificar e-mail já cadastrado
  const existing = await findByEmail(db, email);
  if (existing) {
    const err = new Error('E-mail já cadastrado.');
    err.code = 'EMAIL_ALREADY_EXISTS';
    throw err;
  }

  // Hash da senha com bcrypt cost=10 (Requisito 1.1)
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  const userId = await createUser(db, email, passwordHash);
  return { userId };
}

/**
 * Realiza login e retorna um token JWT.
 * Retorna mensagem de erro genérica para não revelar qual campo está incorreto (Requisito 1.3).
 *
 * @param {sqlite3.Database} db
 * @param {string} email
 * @param {string} password
 * @param {string} jwtSecret
 * @returns {Promise<{ token: string, expiresAt: Date }>}
 * @throws {Error} com code 'INVALID_CREDENTIALS'
 */
async function login(db, email, password, jwtSecret) {
  const GENERIC_ERROR = 'Credenciais inválidas.';

  // Buscar usuário — mesmo que não encontre, não revela o motivo
  const user = await findByEmail(db, email);
  if (!user) {
    const err = new Error(GENERIC_ERROR);
    err.code = 'INVALID_CREDENTIALS';
    throw err;
  }

  // Comparar senha com hash (Requisito 1.1)
  const passwordMatch = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatch) {
    const err = new Error(GENERIC_ERROR);
    err.code = 'INVALID_CREDENTIALS';
    throw err;
  }

  // Gerar JTI único para permitir revogação (Requisito 1.5)
  const jti = crypto.randomUUID();

  // Assinar token JWT com expiração de 24h (Requisito 1.2)
  const token = jwt.sign(
    { userId: user.id, email: user.email, jti },
    jwtSecret,
    { expiresIn: JWT_EXPIRATION }
  );

  // Calcular data de expiração
  const decoded = jwt.decode(token);
  const expiresAt = new Date(decoded.exp * 1000);

  return { token, expiresAt };
}

/**
 * Realiza logout invalidando o token na lista de revogação.
 *
 * @param {sqlite3.Database} db
 * @param {string} token - Token JWT atual
 * @param {string} jwtSecret
 * @returns {Promise<void>}
 * @throws {Error} com code 'INVALID_TOKEN'
 */
async function logout(db, token, jwtSecret) {
  let decoded;
  try {
    decoded = jwt.verify(token, jwtSecret);
  } catch {
    const err = new Error('Token inválido.');
    err.code = 'INVALID_TOKEN';
    throw err;
  }

  await revokeToken(db, decoded.jti);
}

/**
 * Verifica e decodifica um token JWT.
 * Checa assinatura, expiração e revogação (Requisito 1.4, 1.5).
 *
 * @param {sqlite3.Database} db
 * @param {string} token
 * @param {string} jwtSecret
 * @returns {Promise<{ userId: number, email: string, jti: string }>}
 * @throws {Error} com code 'INVALID_TOKEN' ou 'TOKEN_REVOKED'
 */
async function verifyToken(db, token, jwtSecret) {
  // Verificar assinatura e expiração
  let decoded;
  try {
    decoded = jwt.verify(token, jwtSecret);
  } catch (err) {
    const error = new Error('Token inválido ou expirado.');
    error.code = 'INVALID_TOKEN';
    throw error;
  }

  // Verificar revogação (Requisito 1.5)
  const revoked = await isRevoked(db, decoded.jti);
  if (revoked) {
    const err = new Error('Token revogado.');
    err.code = 'TOKEN_REVOKED';
    throw err;
  }

  return { userId: decoded.userId, email: decoded.email, jti: decoded.jti };
}

module.exports = {
  register,
  login,
  logout,
  verifyToken,
  validatePassword,
  validateEmail,
};
