/**
 * Servidor Express principal do Finance Chat App.
 * Inicializa banco de dados, aplica migrations e registra rotas.
 */

require('dotenv').config();

const express = require('express');
const { getDatabase } = require('./db/setup');
const { applyMigrations, seedCategories } = require('./db/migrations');
const { createAuthRouter } = require('./routes/auth');
const { createTransactionsRouter } = require('./routes/transactions');
const { createCategoriesRouter } = require('./routes/categories');
const { createGoalsRouter } = require('./routes/goals');
const { createAgentRouter } = require('./routes/agent');
const { createReportsRouter } = require('./routes/reports');
const { updateProgress } = require('./services/goalService');

const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error('ERRO: JWT_SECRET não definido. Configure o arquivo .env');
  process.exit(1);
}

async function startServer() {
  // Inicializar banco de dados
  const db = await getDatabase();

  // Aplicar migrations (idempotente — usa CREATE TABLE IF NOT EXISTS)
  await applyMigrations(db);

  // Seed de categorias do sistema se ainda não existirem
  const count = await new Promise((resolve, reject) => {
    db.get('SELECT COUNT(*) as c FROM categories WHERE is_system = 1', (err, row) => {
      if (err) return reject(err);
      resolve(row.c);
    });
  });

  if (count === 0) {
    await seedCategories(db, null, true);
    console.log('Categorias do sistema inseridas.');
  }

  // Configurar Express
  const app = express();

  // Parsear JSON
  app.use(express.json());

  // CORS básico para desenvolvimento
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
  });

  // Rotas
  app.use('/api/v1/auth', createAuthRouter(db, JWT_SECRET));
  app.use('/api/v1/transactions', createTransactionsRouter(db, JWT_SECRET, updateProgress));
  app.use('/api/v1/categories', createCategoriesRouter(db, JWT_SECRET));
  app.use('/api/v1/goals', createGoalsRouter(db, JWT_SECRET));
  app.use('/api/v1/agent', createAgentRouter(db, JWT_SECRET));
  app.use('/api/v1/reports', createReportsRouter(db, JWT_SECRET));

  // Health check
  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  // 404
  app.use((req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

  // Error handler global
  app.use((err, req, res, next) => {
    console.error('Erro não tratado:', err.message);
    res.status(500).json({ error: 'Erro interno do servidor.' });
  });

  const server = app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Porta ${PORT} já está em uso. Execute: fuser -k ${PORT}/tcp`);
    } else {
      console.error('Erro no servidor:', err.message);
    }
    process.exit(1);
  });

  return app;
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor:', err.message);
  process.exit(1);
});
