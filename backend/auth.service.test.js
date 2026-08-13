/**
 * Testes do Auth_Service — unitários + Property-Based Testing (fast-check).
 *
 * Propriedades cobertas:
 * - Property 2: mensagem de erro de login não revela campo incorreto
 * - Property 3: logout invalida token (round-trip)
 * - Property 4: rejeição de senhas inválidas
 */

const fc = require('fast-check');
const { describe, it, expect, beforeEach, afterEach } = require('@jest/globals');
const { createInMemoryDatabase } = require('./src/db/setup');
const { applyMigrations, seedCategories } = require('./src/db/migrations');
const {
  register,
  login,
  logout,
  verifyToken,
  validatePassword,
  validateEmail,
} = require('./src/auth/authService');

const JWT_SECRET = 'test-secret-key-for-tests-only';

describe('Auth_Service', () => {
  let db;

  beforeEach(async () => {
    db = await createInMemoryDatabase();
    await applyMigrations(db);
    await seedCategories(db, null, true);
  });

  afterEach(async () => {
    await new Promise((resolve) => db.close(resolve));
    db = null;
  });

  // ─── validatePassword ───────────────────────────────────────────────────────

  describe('validatePassword', () => {
    it('deve aceitar senha válida com 8+ chars, maiúscula, minúscula e dígito', () => {
      expect(validatePassword('Senha123').valid).toBe(true);
      expect(validatePassword('MinhaSenh@1').valid).toBe(true);
    });

    it('deve rejeitar senha sem maiúscula', () => {
      const result = validatePassword('senha123');
      expect(result.valid).toBe(false);
    });

    it('deve rejeitar senha sem minúscula', () => {
      const result = validatePassword('SENHA123');
      expect(result.valid).toBe(false);
    });

    it('deve rejeitar senha sem dígito', () => {
      const result = validatePassword('SenhaABC');
      expect(result.valid).toBe(false);
    });

    it('deve rejeitar senha com menos de 8 caracteres', () => {
      const result = validatePassword('Ab1');
      expect(result.valid).toBe(false);
    });

    it('deve rejeitar string vazia', () => {
      const result = validatePassword('');
      expect(result.valid).toBe(false);
    });

    // Feature: finance-chat-app, Property 4: Validação de senha — rejeição de senhas inválidas
    it('[PBT] Property 4: deve rejeitar qualquer senha que viole ao menos uma regra', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            // Sem maiúscula
            fc.stringMatching(/^[a-z0-9]{8,20}$/),
            // Sem minúscula
            fc.stringMatching(/^[A-Z0-9]{8,20}$/),
            // Sem dígito
            fc.stringMatching(/^[A-Za-z]{8,20}$/),
            // Muito curta
            fc.stringMatching(/^[A-Za-z0-9]{1,7}$/)
          ),
          (invalidPassword) => {
            const result = validatePassword(invalidPassword);
            return result.valid === false;
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // ─── register ────────────────────────────────────────────────────────────────

  describe('register', () => {
    it('deve criar usuário com e-mail e senha válidos', async () => {
      const result = await register(db, 'joao@example.com', 'Senha123');
      expect(result).toHaveProperty('userId');
      expect(typeof result.userId).toBe('number');
    });

    it('deve rejeitar e-mail duplicado', async () => {
      await register(db, 'joao@example.com', 'Senha123');

      await expect(register(db, 'joao@example.com', 'Outra123')).rejects.toMatchObject({
        code: 'EMAIL_ALREADY_EXISTS',
      });
    });

    it('deve rejeitar e-mail inválido', async () => {
      await expect(register(db, 'naoemail', 'Senha123')).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
    });

    it('deve rejeitar senha inválida', async () => {
      await expect(register(db, 'joao@example.com', 'fraca')).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
    });
  });

  // ─── login ───────────────────────────────────────────────────────────────────

  describe('login', () => {
    beforeEach(async () => {
      await register(db, 'maria@example.com', 'Senha123');
    });

    it('deve retornar token JWT ao fazer login com credenciais válidas', async () => {
      const result = await login(db, 'maria@example.com', 'Senha123', JWT_SECRET);
      expect(result).toHaveProperty('token');
      expect(result).toHaveProperty('expiresAt');
      expect(result.expiresAt).toBeInstanceOf(Date);
    });

    it('deve rejeitar login com senha incorreta', async () => {
      await expect(login(db, 'maria@example.com', 'Errada123', JWT_SECRET)).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });
    });

    it('deve rejeitar login com e-mail não cadastrado', async () => {
      await expect(login(db, 'naoexiste@example.com', 'Senha123', JWT_SECRET)).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });
    });

    // Feature: finance-chat-app, Property 2: mensagem de erro de login não revela campo incorreto
    it('[PBT] Property 2: mensagem de erro não revela qual campo falhou', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            email: fc.oneof(
              fc.constant('naoexiste@example.com'),
              fc.constant('maria@example.com')
            ),
            password: fc.oneof(
              fc.constant('SenhaErrada1'),
              fc.constant('Senha123')
            ),
          }),
          async ({ email, password }) => {
            // Só testar casos que realmente falham
            const isValidCombo = email === 'maria@example.com' && password === 'Senha123';
            if (isValidCombo) return true;

            try {
              await login(db, email, password, JWT_SECRET);
              return false; // não deveria chegar aqui
            } catch (err) {
              const msg = err.message.toLowerCase();
              // A mensagem não deve indicar especificamente qual campo falhou
              return !msg.includes('email') && !msg.includes('senha') && !msg.includes('password');
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // ─── logout e verifyToken ────────────────────────────────────────────────────

  describe('logout / verifyToken', () => {
    it('deve verificar token válido e retornar payload', async () => {
      await register(db, 'pedro@example.com', 'Senha123');
      const { token } = await login(db, 'pedro@example.com', 'Senha123', JWT_SECRET);

      const payload = await verifyToken(db, token, JWT_SECRET);
      expect(payload).toHaveProperty('userId');
      expect(payload).toHaveProperty('email', 'pedro@example.com');
    });

    it('deve rejeitar token mal-formado', async () => {
      await expect(verifyToken(db, 'token.invalido.xxx', JWT_SECRET)).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
      });
    });

    it('deve rejeitar token após logout', async () => {
      await register(db, 'ana@example.com', 'Senha123');
      const { token } = await login(db, 'ana@example.com', 'Senha123', JWT_SECRET);

      // Token válido antes do logout
      await expect(verifyToken(db, token, JWT_SECRET)).resolves.toHaveProperty('userId');

      // Realizar logout
      await logout(db, token, JWT_SECRET);

      // Token deve ser rejeitado após logout (Requisito 1.5)
      await expect(verifyToken(db, token, JWT_SECRET)).rejects.toMatchObject({
        code: 'TOKEN_REVOKED',
      });
    });

    // Feature: finance-chat-app, Property 3: Logout invalida token (round-trip)
    it('[PBT] Property 3: token válido → logout → mesmo token → TOKEN_REVOKED', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            email: fc.emailAddress(),
            password: fc.constant('Valida1A'),
          }),
          async ({ email, password }) => {
            // Usar e-mail único para cada iteração
            const uniqueEmail = `${Date.now()}-${Math.random()}@test.com`;

            await register(db, uniqueEmail, password);
            const { token } = await login(db, uniqueEmail, password, JWT_SECRET);

            // Token deve ser válido antes do logout
            const before = await verifyToken(db, token, JWT_SECRET).catch(() => null);
            if (!before) return false;

            // Logout
            await logout(db, token, JWT_SECRET);

            // Token deve ser rejeitado após logout
            try {
              await verifyToken(db, token, JWT_SECRET);
              return false; // não deveria chegar aqui
            } catch (err) {
              return err.code === 'TOKEN_REVOKED';
            }
          }
        ),
        { numRuns: 20 } // reduzido para não criar muitos usuários no banco
      );
    });

    it('deve rejeitar token com assinatura incorreta', async () => {
      await register(db, 'carlos@example.com', 'Senha123');
      const { token } = await login(db, 'carlos@example.com', 'Senha123', JWT_SECRET);

      await expect(verifyToken(db, token, 'outra-chave-secreta')).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
      });
    });
  });

  // ─── bcrypt cost ─────────────────────────────────────────────────────────────

  describe('bcrypt cost (smoke)', () => {
    it('deve armazenar senha com hash bcrypt válido (smoke)', async () => {
      const bcrypt = require('bcrypt');
      const { userId } = await register(db, 'smoke@example.com', 'Senha123');

      const user = await new Promise((resolve, reject) => {
        db.get('SELECT password_hash FROM users WHERE id = ?', [userId], (err, row) => {
          if (err) return reject(err);
          resolve(row);
        });
      });

      // Verificar que o hash é válido e corresponde à senha original
      const match = await bcrypt.compare('Senha123', user.password_hash);
      expect(match).toBe(true);

      // Verificar que é um hash bcrypt (começa com $2b$10$)
      expect(user.password_hash).toMatch(/^\$2b\$10\$/);
    });
  });
});
