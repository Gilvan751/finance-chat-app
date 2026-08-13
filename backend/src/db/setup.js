/**
 * Inicialização do banco de dados SQLite via sqlite3 (async).
 * Habilita WAL para performance de leitura e foreign keys para integridade referencial.
 */

const sqlite3 = require('sqlite3').verbose();

let db = null;

/**
 * Retorna a instância do banco de dados.
 * Cria o arquivo e os diretórios necessários se não existirem.
 *
 * @param {string} [dbPath] - Caminho do arquivo SQLite. Usa DB_PATH do .env ou padrão.
 * @returns {Promise<sqlite3.Database>} Instância do banco de dados.
 */
async function getDatabase(dbPath) {
  if (db) return db;

  const resolvedPath =
    dbPath ||
    process.env.DB_PATH ||
    require('path').join(__dirname, '..', '..', 'data', 'finance.db');

  const fs = require('fs');
  const dir = require('path').dirname(resolvedPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new sqlite3.Database(resolvedPath, (err) => {
    if (err) throw err;
  });

  // WAL: melhor performance de leitura simultânea
  db.run('PRAGMA journal_mode = WAL', (err) => {
    if (err) console.warn('Erro ao habilitar WAL:', err.message);
  });

  // Foreign keys: integridade referencial
  db.run('PRAGMA foreign_keys = ON', (err) => {
    if (err) console.warn('Erro ao habilitar foreign keys:', err.message);
  });

  return db;
}

/**
 * Fecha a conexão com o banco de dados.
 */
async function closeDatabase() {
  if (db) {
    await new Promise((resolve, reject) => {
      db.close((err) => {
        if (err) reject(err);
        else resolve();
        db = null;
      });
    });
  }
}

/**
 * Cria uma instância de banco em memória para testes de integração.
 * Aplica as mesmas configurações do banco principal.
 *
 * @returns {Promise<sqlite3.Database>} Instância SQLite em memória.
 */
async function createInMemoryDatabase() {
  const memDb = new sqlite3.Database(':memory:', (err) => {
    if (err) throw err;
  });

  await new Promise((resolve, reject) => {
    memDb.run('PRAGMA journal_mode = WAL', (err) => {
      if (err) return reject(err);
      memDb.run('PRAGMA foreign_keys = ON', (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  });

  return memDb;
}

module.exports = { getDatabase, closeDatabase, createInMemoryDatabase };
