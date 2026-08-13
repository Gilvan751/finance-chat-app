#!/usr/bin/env node

/**
 * Script de linha de comando para aplicar migrations manualmente.
 * Uso: node run-migrations.js
 */

require('dotenv').config({ path: '.env' });

const { runMigrationsAndSeed } = require('./src/db/migrations');

async function main() {
  try {
    await runMigrationsAndSeed();
    console.log('✅ Migrations e seeds concluídas com sucesso.');
  } catch (error) {
    console.error('❌ Erro:', error.message);
    process.exit(1);
  }
}

main();
