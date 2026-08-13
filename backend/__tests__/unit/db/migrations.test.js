/**
 * Testes para migrations e schema do banco de dados.
 */

const { describe, it, expect, beforeAll, afterAll } = require('@jest/globals');
const { getDatabase, closeDatabase, createInMemoryDatabase } = require('../../../src/db/setup');
const { applyMigrations, dropAllTables, seedCategories } = require('../../../src/db/migrations');

describe('Database Migrations', () => {
  let db;

  beforeAll(async () => {
    db = await createInMemoryDatabase();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it('deve aplicar migrations e criar todas as tabelas', async () => {
    await expect(applyMigrations(db)).resolves.not.toThrow();
  });

  it('deve criar índices de performance após as migrations', async () => {
    await applyMigrations(db);

    // Verificar se os índices existem
    const indices = await new Promise((resolve, reject) => {
      db.all("SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_%';", (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });

    expect(indices.length).toBeGreaterThan(0);
    expect(indices.some(i => i.name === 'idx_transactions_user_date')).toBe(true);
    expect(indices.some(i => i.name === 'idx_goals_user_status')).toBe(true);
  });

  it('deve aplicar foreign keys e constraints CHECK', async () => {
    await applyMigrations(db);

    // Criar um usuário e categoria primeiro
    await new Promise((resolve, reject) => {
      db.run('INSERT INTO users (email, password_hash) VALUES (?, ?)', ['test@example.com', '$2b$10$hash'], (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    const userId = await new Promise((resolve, reject) => {
      db.get('SELECT id FROM users WHERE email = ?', ['test@example.com'], (err, row) => {
        if (err) return reject(err);
        resolve(row.id);
      });
    });

    await new Promise((resolve, reject) => {
      db.run('INSERT INTO categories (user_id, nome, is_system) VALUES (?, ?, ?)', [userId, 'Teste', 0], (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    const categoryId = await new Promise((resolve, reject) => {
      db.get('SELECT id FROM categories WHERE nome = ?', ['Teste'], (err, row) => {
        if (err) return reject(err);
        resolve(row.id);
      });
    });

    // Tenta inserir transação com tipo inválido (deve falhar)
    await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO transactions (user_id, tipo, valor, descricao, category_id, data) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, 'invalido', 100, 'test', categoryId, '2025-01-01'],
        (err) => {
          if (err && err.message.includes('CHECK constraint')) {
            expect(err.message).toMatch(/CHECK constraint/);
            resolve();
          } else if (err) {
            reject(new Error(`Unexpected error: ${err.message}`));
          } else {
            reject(new Error('Expected CHECK constraint error but got none'));
          }
        }
      );
    });
  }, 10000);

  it('deve permitir seed de categorias do sistema', async () => {
    await applyMigrations(db);

    await expect(seedCategories(db, null, true)).resolves.not.toThrow();

    const categories = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM categories WHERE is_system = 1', (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });

    expect(categories.length).toBe(9);

    const nomes = categories.map(c => c.nome);
    expect(nomes).toContain('Alimentação');
    expect(nomes).toContain('Transporte');
    expect(nomes).toContain('Moradia');
    expect(nomes).toContain('Saúde');
    expect(nomes).toContain('Lazer');
    expect(nomes).toContain('Educação');
    expect(nomes).toContain('Vestuário');
    expect(nomes).toContain('Salário');
    expect(nomes).toContain('Outros');
  });

  it('deve permitir dropAllTables para limpeza em testes', async () => {
    await applyMigrations(db);
    await seedCategories(db, null, true);

    const countBefore = await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as c FROM categories', (err, row) => {
        if (err) return reject(err);
        resolve(row.c);
      });
    });

    expect(countBefore).toBeGreaterThan(0);

    await dropAllTables(db);
    await applyMigrations(db);
    await seedCategories(db, null, true);

    const countAfter = await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as c FROM categories', (err, row) => {
        if (err) return reject(err);
        resolve(row.c);
      });
    });

    expect(countAfter).toBe(9);
  }, 10000);

  it('deve manter integridade referencial ao deletar usuário', async () => {
    await applyMigrations(db);
    await seedCategories(db, null, true);

    const insertUser = db.prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)');
    await new Promise((resolve, reject) => {
      insertUser.run('test@example.com', '$2b$10$placeholderHash', (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    const userId = await new Promise((resolve, reject) => {
      db.get('SELECT id FROM users WHERE email = ?', ['test@example.com'], (err, row) => {
        if (err) return reject(err);
        resolve(row.id);
      });
    });

    const insertCategory = db.prepare('INSERT INTO categories (user_id, nome, is_system) VALUES (?, ?, ?)');
    await new Promise((resolve, reject) => {
      insertCategory.run(userId, 'Categoria Teste', 0, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    const categoryId = await new Promise((resolve, reject) => {
      db.get('SELECT id FROM categories WHERE nome = ?', ['Categoria Teste'], (err, row) => {
        if (err) return reject(err);
        resolve(row.id);
      });
    });

    const insertTransaction = db.prepare(`
      INSERT INTO transactions (user_id, tipo, valor, descricao, category_id, data)
      VALUES (?, 'despesa', 100, 'Teste', ?, '2025-01-01')
    `);
    await new Promise((resolve, reject) => {
      insertTransaction.run(userId, categoryId, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    await new Promise((resolve, reject) => {
      db.run('DELETE FROM users WHERE id = ?', [userId], (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    const catCount = await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as c FROM categories WHERE id = ?', [categoryId], (err, row) => {
        if (err) return reject(err);
        resolve(row.c);
      });
    });

    const txCount = await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as c FROM transactions WHERE user_id = ?', [userId], (err, row) => {
        if (err) return reject(err);
        resolve(row.c);
      });
    });

    expect(catCount).toBe(0);
    expect(txCount).toBe(0);
  });
});
