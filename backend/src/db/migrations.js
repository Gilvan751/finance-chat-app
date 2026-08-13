/**
 * Migrations do banco de dados SQLite.
 * Executa todos os comandos DDL para criar as tabelas, constraints e índices.
 */

const { getDatabase, closeDatabase, createInMemoryDatabase } = require('./setup');

/**
 * Aplica todas as migrations criando as tabelas e índices.
 * Deve ser chamado ao iniciar a aplicação em ambiente de produção/development.
 *
 * @param {sqlite3.Database} db - Instância do banco de dados (de getDatabase).
 */
async function applyMigrations(db) {
  const schema = `
    -- Usuários
    CREATE TABLE IF NOT EXISTS users (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      email       TEXT    NOT NULL UNIQUE,
      password_hash TEXT  NOT NULL,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    -- Tokens revogados (logout explícito)
    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti         TEXT PRIMARY KEY,
      revoked_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Categorias padrão + aprendizados do usuário
    CREATE TABLE IF NOT EXISTS categories (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
      nome        TEXT    NOT NULL,
      is_system   INTEGER NOT NULL DEFAULT 0
    );

    -- Histórico de aprendizado do classificador
    CREATE TABLE IF NOT EXISTS classification_history (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      desc_normalizada TEXT   NOT NULL,
      category_id     INTEGER NOT NULL REFERENCES categories(id),
      frequencia      INTEGER NOT NULL DEFAULT 1,
      UNIQUE(user_id, desc_normalizada, category_id)
    );

    -- Transações financeiras
    CREATE TABLE IF NOT EXISTS transactions (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tipo        TEXT    NOT NULL CHECK(tipo IN ('despesa','receita')),
      valor       INTEGER NOT NULL CHECK(valor >= 0),
      descricao   TEXT    NOT NULL,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      data        TEXT    NOT NULL,
      timestamp_utc TEXT  NOT NULL DEFAULT (datetime('now')),
      created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    -- Metas financeiras
    CREATE TABLE IF NOT EXISTS financial_goals (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      descricao       TEXT    NOT NULL,
      valor_alvo      INTEGER NOT NULL CHECK(valor_alvo > 0),
      valor_acumulado INTEGER NOT NULL DEFAULT 0 CHECK(valor_acumulado >= 0),
      prazo           TEXT    NOT NULL,
      status          TEXT    NOT NULL DEFAULT 'ativa'
                                CHECK(status IN ('ativa','concluida','expirada')),
      created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    -- Índices de performance
    CREATE INDEX IF NOT EXISTS idx_transactions_user_date
      ON transactions(user_id, data);

    CREATE INDEX IF NOT EXISTS idx_transactions_user_cat
      ON transactions(user_id, category_id);

    CREATE INDEX IF NOT EXISTS idx_goals_user_status
      ON financial_goals(user_id, status);

    CREATE INDEX IF NOT EXISTS idx_clf_history_user_desc
      ON classification_history(user_id, desc_normalizada);
  `;

  await new Promise((resolve, reject) => {
    db.exec(schema, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

/**
 * Apaga todas as tabelas e dados (usado em testes para reset).
 *
 * @param {sqlite3.Database} db - Instância do banco de dados.
 */
async function dropAllTables(db) {
  await new Promise((resolve, reject) => {
    db.exec(`
      DROP TABLE IF EXISTS financial_goals;
      DROP TABLE IF EXISTS transactions;
      DROP TABLE IF EXISTS classification_history;
      DROP TABLE IF EXISTS categories;
      DROP TABLE IF EXISTS revoked_tokens;
      DROP TABLE IF EXISTS users;
    `, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

/**
 * Popula o banco de dados com as 9 categorias padrão do sistema.
 * Usa transaction atômica para garantir que todas sejam inseridas ou nenhuma.
 *
 * @param {sqlite3.Database} db - Instância do banco de dados.
 * @param {number} [userId] - ID do usuário para categorias personalizadas (opcional).
 * @param {boolean} [isSystem=true] - Se true, marca como categoria do sistema.
 */
async function seedCategories(db, userId, isSystem = true) {
  const categories = [
    'Alimentação',
    'Transporte',
    'Moradia',
    'Saúde',
    'Lazer',
    'Educação',
    'Vestuário',
    'Salário',
    'Outros',
  ];

  // Iniciar transação
  await new Promise((resolve, reject) => {
    db.run('BEGIN TRANSACTION', (err) => {
      if (err) return reject(err);
      resolve();
    });
  });

  try {
    for (const nome of categories) {
      await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO categories (user_id, nome, is_system) VALUES (?, ?, ?)',
          [userId, nome, isSystem ? 1 : 0],
          (err) => {
            if (err) return reject(err);
            resolve();
          }
        );
      });
    }

    // Commit
    await new Promise((resolve, reject) => {
      db.run('COMMIT', (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  } catch (error) {
    // Rollback em caso de erro
    await new Promise((resolve, reject) => {
      db.run('ROLLBACK', (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
    throw error;
  }
}

/**
 * Executa migrations + seed de categorias.
 * Usado ao iniciar a aplicação em ambiente normal.
 *
 * @param {string} [dbPath] - Caminho do banco (opcional).
 * @returns {Promise<void>}
 */
async function runMigrationsAndSeed(dbPath) {
  const db = await getDatabase(dbPath);

  try {
    await applyMigrations(db);
    await seedCategories(db, null, true); // categorias do sistema
    console.log('Migrations aplicadas e categorias seeds inseridas com sucesso.');
  } catch (error) {
    console.error('Erro ao aplicar migrations:', error.message);
    throw error;
  } finally {
    await closeDatabase();
  }
}

module.exports = {
  applyMigrations,
  dropAllTables,
  seedCategories,
  runMigrationsAndSeed,
};
