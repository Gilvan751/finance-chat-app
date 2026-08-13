/**
 * Tarefa 18 — Smoke tests de configuração.
 *
 * Verifica:
 * - bcrypt cost >= 10 (Req. 1.1)
 * - 9 categorias do sistema presentes no banco (Req. 3.1)
 * - ausência de chamadas HTTP externas no Financial_Agent (Req. 5.7)
 * - ausência de chamadas HTTP externas no Report_Engine (Req. 6.7)
 * - módulos shared/nlp e shared/agent importam sem dependências de plataforma (Req. 7.1, 7.2)
 */

const { describe, it, expect, beforeAll, afterAll } = require('@jest/globals');
const fs = require('fs');
const path = require('path');

describe('Smoke: bcrypt cost >= 10 (Req. 1.1)', () => {
  it('authService usa bcrypt com fator de custo >= 10', () => {
    const authServicePath = path.join(__dirname, 'src/auth/authService.js');
    const content = fs.readFileSync(authServicePath, 'utf8');

    // Verificar que BCRYPT_COST está definido como >= 10
    const match = content.match(/BCRYPT_COST\s*=\s*(\d+)/);
    expect(match).not.toBeNull();
    const cost = parseInt(match[1]);
    expect(cost).toBeGreaterThanOrEqual(10);
  });

  it('bcrypt.hash é chamado com o custo correto', () => {
    const authServicePath = path.join(__dirname, 'src/auth/authService.js');
    const content = fs.readFileSync(authServicePath, 'utf8');
    // Verificar que usa BCRYPT_COST como segundo argumento
    expect(content).toMatch(/bcrypt\.hash\(password,\s*BCRYPT_COST\)/);
  });
});

describe('Smoke: 9 categorias do sistema (Req. 3.1)', () => {
  const { createInMemoryDatabase } = require('./src/db/setup');
  const { applyMigrations, seedCategories } = require('./src/db/migrations');

  let db;

  beforeAll(async () => {
    db = await createInMemoryDatabase();
    await applyMigrations(db);
    await seedCategories(db, null, true);
  });

  afterAll(async () => {
    await new Promise(resolve => db.close(resolve));
  });

  const REQUIRED_CATEGORIES = [
    'Alimentação', 'Transporte', 'Moradia', 'Saúde',
    'Lazer', 'Educação', 'Vestuário', 'Salário', 'Outros',
  ];

  it('banco contém exatamente as 9 categorias do sistema', async () => {
    const rows = await new Promise((resolve, reject) => {
      db.all('SELECT nome FROM categories WHERE is_system = 1', (err, rows) => {
        if (err) reject(err); else resolve(rows);
      });
    });

    const nomes = rows.map(r => r.nome);
    expect(nomes.length).toBe(9);
    for (const cat of REQUIRED_CATEGORIES) {
      expect(nomes).toContain(cat);
    }
  });

  it('categoryDict.js do shared contém as 9 categorias obrigatórias', () => {
    const { getCategoryNames } = require('../shared/nlp/categoryDict');
    const nomes = getCategoryNames();
    for (const cat of REQUIRED_CATEGORIES) {
      expect(nomes).toContain(cat);
    }
  });
});

describe('Smoke: ausência de chamadas HTTP externas (Req. 5.7, 6.7)', () => {
  it('shared/agent/index.js não contém chamadas fetch/http/axios', () => {
    const agentPath = path.join(__dirname, '../shared/agent/index.js');
    const content = fs.readFileSync(agentPath, 'utf8');

    expect(content).not.toMatch(/\bfetch\s*\(/);
    expect(content).not.toMatch(/require\(['"]http['"]\)/);
    expect(content).not.toMatch(/require\(['"]https['"]\)/);
    expect(content).not.toMatch(/require\(['"]axios['"]\)/);
    expect(content).not.toMatch(/new XMLHttpRequest/);
  });

  it('shared/agent/rules.js não contém chamadas fetch/http/axios', () => {
    const rulesPath = path.join(__dirname, '../shared/agent/rules.js');
    const content = fs.readFileSync(rulesPath, 'utf8');

    expect(content).not.toMatch(/\bfetch\s*\(/);
    expect(content).not.toMatch(/require\(['"]http['"]\)/);
    expect(content).not.toMatch(/require\(['"]axios['"]\)/);
  });

  it('src/reports/reportEngine.js não contém chamadas fetch/http/axios', () => {
    const reportPath = path.join(__dirname, 'src/reports/reportEngine.js');
    const content = fs.readFileSync(reportPath, 'utf8');

    expect(content).not.toMatch(/\bfetch\s*\(/);
    expect(content).not.toMatch(/require\(['"]http['"]\)/);
    expect(content).not.toMatch(/require\(['"]https['"]\)/);
    expect(content).not.toMatch(/require\(['"]axios['"]\)/);
  });
});

describe('Smoke: módulos shared importam sem dependências de plataforma (Req. 7.1, 7.2)', () => {
  it('shared/nlp/index.js importa sem erros e exporta parse()', () => {
    const { parse } = require('../shared/nlp/index');
    expect(typeof parse).toBe('function');
  });

  it('shared/agent/index.js importa sem erros e exporta analyze()', () => {
    const { analyze } = require('../shared/agent/index');
    expect(typeof analyze).toBe('function');
  });

  it('shared/nlp/classifier.js importa sem erros', () => {
    const { classify, buildHistory } = require('../shared/nlp/classifier');
    expect(typeof classify).toBe('function');
    expect(typeof buildHistory).toBe('function');
  });

  it('shared/nlp/normalizer.js importa sem erros e normalize() é idempotente', () => {
    const { normalize } = require('../shared/nlp/normalizer');
    const test = 'Almoço no Restaurante';
    expect(normalize(normalize(test))).toBe(normalize(test));
  });

  it('módulos shared não requerem react, react-native, express ou sqlite3', () => {
    const sharedFiles = [
      '../shared/nlp/index.js',
      '../shared/nlp/normalizer.js',
      '../shared/nlp/valueExtractor.js',
      '../shared/nlp/intentDetector.js',
      '../shared/nlp/classifier.js',
      '../shared/nlp/categoryDict.js',
      '../shared/agent/index.js',
      '../shared/agent/rules.js',
    ];

    const forbiddenDeps = ['react', 'react-native', 'express', 'sqlite3', 'better-sqlite3'];

    for (const filePath of sharedFiles) {
      const fullPath = path.join(__dirname, filePath);
      const content = fs.readFileSync(fullPath, 'utf8');
      for (const dep of forbiddenDeps) {
        expect(content).not.toMatch(new RegExp(`require\\(['"]${dep}['"]\\)`));
      }
    }
  });
});
