# Implementation Plan: Finance Chat App

## Overview

Implementação completa do Finance Chat App — aplicativo multiplataforma de finanças pessoais com interface conversacional em português. As tarefas seguem a ordem de dependências: infraestrutura → backend core → módulos compartilhados NLP/Agente → relatórios → frontend web → frontend mobile → testes.

## Tasks

- [x] 1. Scaffolding do monorepo e infraestrutura base
  - Criar estrutura de pastas raiz: `backend/`, `shared/`, `frontend/web/`, `frontend/mobile/`
  - Inicializar `package.json` raiz com npm workspaces apontando para os subpacotes
  - Criar `.gitignore` cobrindo `node_modules/`, `*.db`, `.env`, `dist/`
  - Criar `README.md` com instruções de instalação e execução
  - Inicializar `backend/package.json` com dependências: `express`, `better-sqlite3`, `bcrypt`, `jsonwebtoken`, `dotenv`
  - Instalar devDependencies do backend: `jest`, `fast-check`, `supertest`, `nodemon`
  - Inicializar `shared/package.json` como módulo JS puro sem dependências de plataforma
  - Configurar scripts npm em todos os pacotes: `start`, `dev`, `test`
  - _Requirements: R7.1, R7.2, R8.2_

- [x] 2. Setup do banco de dados SQLite com schema e seed
  - Criar `backend/src/db/setup.js` inicializando SQLite via `better-sqlite3`
  - Habilitar `PRAGMA journal_mode = WAL` e `PRAGMA foreign_keys = ON`
  - Implementar `backend/src/db/migrations.js` criando as 6 tabelas: `users`, `revoked_tokens`, `categories`, `classification_history`, `transactions`, `financial_goals`
  - Adicionar constraints `CHECK`, `UNIQUE` e `REFERENCES ... ON DELETE CASCADE` conforme schema
  - Criar índices de performance: `idx_transactions_user_date`, `idx_transactions_user_cat`, `idx_goals_user_status`, `idx_clf_history_user_desc`
  - Implementar seed que insere as 9 categorias do sistema: Alimentação, Transporte, Moradia, Saúde, Lazer, Educação, Vestuário, Salário, Outros
  - _Requirements: R3.1, R8.1, R8.3_

- [x] 3. Auth_Service — registro, login e logout com JWT
  - Implementar `backend/src/models/user.js` com funções: `createUser`, `findByEmail`, `findById`
  - Implementar `backend/src/models/revokedToken.js` com funções: `revokeToken(jti)`, `isRevoked(jti)`
  - Criar `backend/src/auth/authService.js` com método `register(email, password)`: validar email, verificar regras de senha (8+ chars, maiúscula, minúscula, dígito), hash bcrypt cost=10, salvar usuário
  - Implementar `login(email, password)`: buscar por email, comparar hash, gerar JWT com campo `jti` único e expiração 24h
  - Implementar `logout(token)`: extrair `jti` do payload, inserir em `revoked_tokens`
  - Implementar `verifyToken(token)`: verificar assinatura JWT, checar expiração, checar revogação na tabela `revoked_tokens`
  - _Requirements: R1.1, R1.2, R1.3, R1.5, R1.7_

- [x] 4. Middleware de autenticação e rotas de auth
  - Criar `backend/src/auth/authMiddleware.js`: extrair Bearer token, chamar `verifyToken`, retornar 401 para token ausente/expirado/revogado/mal-formado, injetar `req.userId`
  - Criar `backend/src/routes/auth.js` com `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`
  - Validar campos obrigatórios e retornar 400 com mensagem genérica no login (sem indicar qual campo falhou)
  - Criar `backend/src/index.js` com servidor Express registrando as rotas de auth
  - _Requirements: R1.2, R1.3, R1.4, R1.7_

- [x] 5. NLP_Engine — normalização, extração de valor e detecção de intenção
  - Criar `shared/nlp/normalizer.js` com `normalize(text)`: minúsculas, remoção de acentos unicode, remoção de stopwords PT-BR; garantir idempotência (`normalize(normalize(s)) === normalize(s)`)
  - Criar `shared/nlp/valueExtractor.js` com regex para `R$\s*(\d+(?:[.,]\d{1,2})?)`, `(\d+(?:[.,]\d{1,2})?)\s*reais`, e mapa de números por extenso (zero a cem); retornar valor em centavos (integer)
  - Criar `shared/nlp/intentDetector.js` com regex para intenções: `registro`, `edicao` (`não[,\s]+foram`), `consulta_meta` (`como estão.*metas`), `consulta_relatorio` (`mostre|resumo|relatório`), `dica` (`dicas?\s+de\s+economia`); detectar tipo `despesa` (`gastei|paguei|comprei`) e `receita` (`recebi|ganhei|salário`)
  - Criar `shared/nlp/index.js` com `parse(message)` orquestrando: normalizar → detectar intenção → extrair valor → extrair tipo → extrair descrição → delegar ao classificador; respeitar limite de 500 chars; retornar `{ success: false, erro: 'VALUE_NOT_FOUND' }` quando valor não encontrado
  - _Requirements: R2.1, R2.2, R2.6, R2.7, R2.8, R3.6, R4.1_

- [x] 6. Transaction_Classifier — dicionário de categorias e aprendizado
  - Criar `shared/nlp/categoryDict.js` com `CATEGORY_DICT` contendo as 9 categorias obrigatórias e pelo menos 5 tokens PT-BR por categoria (exceto Outros)
  - Criar `shared/nlp/classifier.js` com `classify(descricao, userHistory)`: normalizar → buscar em `userHistory` pela categoria mais frequente → varrer `CATEGORY_DICT` token a token → fallback `"Outros"`
  - Implementar `buildHistory(classificationRows)`: transformar linhas do banco em mapa para uso no `classify`
  - _Requirements: R3.1, R3.2, R3.5, R3.6_

- [x] 7. Backend — serviço e rotas de transações
  - Criar `backend/src/models/transaction.js` com: `createTransaction`, `updateTransaction`, `deleteTransaction`, `findById`, `findByUser` (filtros: data, categoria, tipo, paginação), `getLatestByUser`
  - Todas as operações de escrita em transações SQLite atômicas (`db.transaction()`)
  - Validar no model: `valor >= 0`, `tipo` em `['despesa','receita']`, `data` formato ISO 8601
  - Criar `backend/src/services/transactionService.js` com `create` e `update`; após criar receita, chamar `goalService.updateProgress`
  - Criar `backend/src/routes/transactions.js` com `GET`, `POST`, `PUT /:id`, `DELETE /:id`; retornar 500 com mensagem genérica em falha de persistência (sem stacktrace)
  - Adicionar `POST /:id/reclassify` para atualizar categoria e incrementar `classification_history` via `INSERT OR REPLACE`
  - Registrar rotas e aplicar `authMiddleware` em todas
  - _Requirements: R2.5, R2.7, R3.4, R3.5, R8.1, R8.2, R8.4, R8.5_

- [x] 8. Backend — rotas de categorias
  - Criar `backend/src/routes/categories.js` com `GET /categories` retornando categorias do sistema + categorias personalizadas do usuário autenticado
  - Implementar `POST /categories` para criar categoria personalizada vinculada ao `userId`
  - Aplicar `authMiddleware` e registrar rotas
  - _Requirements: R3.1, R3.3_

- [x] 9. Backend — serviço e rotas de metas financeiras
  - Criar `backend/src/models/goal.js` com: `createGoal`, `findActiveByUser`, `updateGoal`, `countActiveByUser`; verificar e marcar metas expiradas no `findActiveByUser`
  - Criar `backend/src/services/goalService.js` com `create` (verificar limite 10 metas, retornar 409 se atingido), `updateProgress(userId, receivedValue)` (somar valor, checar 100% e marcar concluída), `checkExpired(userId)`
  - Criar `backend/src/routes/goals.js` com `GET /goals`, `POST /goals`, `GET /goals/:id`, `PATCH /goals/:id/status`; `GET /goals` chama `checkExpired` antes de responder
  - Aplicar `authMiddleware` e registrar rotas
  - _Requirements: R4.1, R4.2, R4.3, R4.4, R4.5, R4.6, R4.7_

- [x] 10. Financial_Agent — regras pré-definidas e endpoint
  - Criar `shared/agent/rules.js` com as 4 regras: `ruleAlertaOrcamento` (gastos >= 90% receitas, incluindo ambos=0), `ruleDicaAlimentacao` (5+ transações Alimentação em 7 dias com média > R$30), `ruleCrescimentoCategoria` (crescimento > 20% vs mês anterior), `rulePoucosDados` (total < 5 transações)
  - Criar `shared/agent/index.js` com `analyze(transactions30dias, transacoesMesAnterior)`: avaliar regras em ordem, parar exatamente ao atingir 3 dicas, sempre retornar array (nunca null/undefined), templates de mensagem em português
  - Criar `backend/src/routes/agent.js` com `GET /api/v1/agent/tips`: buscar dados do usuário, invocar `analyze()`, retornar array de até 3 dicas
  - Aplicar `authMiddleware` e registrar rotas
  - _Requirements: R5.1, R5.2, R5.3, R5.4, R5.5, R5.6, R5.7, R5.8_

- [x] 11. Report_Engine — cálculos e exportação CSV
  - Criar `backend/src/reports/reportEngine.js` com: `getMonthlySummary(userId, mes)` (somar receitas/despesas, calcular saldo; retornar zeros se sem transações), `getBalanceEvolution(userId, meses)` (array de N meses), `getCategoryBreakdown(userId, inicio, fim)` (agrupar por categoria com percentual), `exportCSV(userId, inicio, fim)` (string CSV com header + linhas: data, descrição, categoria, tipo, valor)
  - Filtrar transações por `inicio <= data <= fim` em todas as funções de período
  - Criar `backend/src/routes/reports.js` com `GET /reports/summary`, `GET /reports/by-category`, `GET /reports/balance-evolution`, `GET /reports/export.csv` (Content-Type: text/csv, Content-Disposition: attachment)
  - Aplicar `authMiddleware` e registrar rotas
  - _Requirements: R6.1, R6.2, R6.4, R6.5, R6.6, R6.7_

- [x] 12. Frontend Web — setup e autenticação
  - Criar `frontend/web/` com Vite + React + Tailwind CSS + Recharts
  - Configurar proxy de desenvolvimento para o backend local
  - Importar módulos de `shared/` via workspace
  - Criar componente `LoginForm`: campos email e senha com validação inline imediata ao esvaziar campo (onChange), mensagens para ambos os campos quando ambos estiverem vazios
  - Criar componente `RegisterForm`: validação de senha em tempo real (8+ chars, maiúscula, minúscula, dígito)
  - Implementar chamadas à API de auth, armazenamento do token no `localStorage` e redirecionamento para login em respostas 401
  - _Requirements: R1.6, R1.7, R7.1_

- [x] 13. Frontend Web — Chat_Interface
  - Criar componente `ChatInterface` com lista de mensagens (`ScrollView`) e campo de entrada
  - Integrar `NLP_Engine.parse()` no submit: exibir bolha de confirmação quando `success === true`
  - Bolha de confirmação mostra valor formatado (R$), categoria inferida e tipo (despesa/receita) com botões "Confirmar" e "Corrigir categoria"
  - Ao clicar "Corrigir categoria": exibir lista de categorias disponíveis para seleção; após seleção chamar `POST /transactions/:id/reclassify`
  - Exibir mensagem de erro amigável e pedido de reformulação quando `success === false`
  - Renderizar dicas do Financial_Agent como bolhas do assistente ao receber resposta de `/agent/tips`
  - Tratar intenção de consulta de metas e relatórios redirecionando para os painéis correspondentes
  - _Requirements: R2.4, R2.6, R3.3, R4.6, R5.6_

- [x] 14. Frontend Web — Relatórios e responsividade
  - Criar componente `ReportPanel` com gráfico de pizza (Recharts `PieChart`) para distribuição por categoria e gráfico de linha (`LineChart`) para evolução de saldo
  - Botão de exportação CSV disparando download via `GET /reports/export.csv`
  - Exibir mensagem "Sem dados para o período" quando retorno zerado
  - Aplicar breakpoints Tailwind para layouts de 320px a 1920px
  - Adicionar banner de aviso sobreponível (mas não bloqueante) para viewports > 1920px
  - _Requirements: R6.2, R6.3, R6.5, R6.6, R7.3_

- [x] 15. Frontend Mobile — setup, autenticação e Chat_Interface
  - Criar `frontend/mobile/` com `expo init` (template blank TypeScript)
  - Importar módulos de `shared/` via referência de workspace; configurar `app.json`
  - Criar tela `LoginScreen` com `TextInput` email/senha, validação inline ao perder foco (onBlur); armazenar token JWT em `expo-secure-store`
  - Criar tela `ChatScreen` com `FlatList` para mensagens, `TextInput` no rodapé dentro de `KeyboardAvoidingView`
  - Componente de confirmação de transação com `TouchableOpacity` de área mínima 44×44 pontos
  - Integrar `NLP_Engine.parse()` idêntico ao web (mesmo módulo compartilhado)
  - Criar tela `ReportsScreen` com gráficos e botão de exportação via `Share` API do Expo
  - _Requirements: R7.1, R7.2, R7.4_

- [x] 16. Testes PBT — NLP_Engine e Transaction_Classifier (fast-check)
  - Property 5: equivalência de formatos monetários ("R$ X,00", "X reais", "R$X", "X,00 reais" produzem mesmo valor)
  - Property 6: strings sem valor monetário reconhecível retornam `{ success: false }`
  - Property 9: descrições sem tokens do dicionário retornam categoria `"Outros"`
  - Property 10: aprendizado — categoria com maior frequência vence em `classify`
  - Property 11: normalização é idempotente (`normalize(normalize(s)) === normalize(s)`)
  - Mínimo 100 iterações por propriedade (`numRuns: 100`); incluir tag de rastreabilidade em cada teste
  - _Requirements: R2.2, R2.6, R3.2, R3.5, R3.6_

- [x] 17. Testes PBT — Financial_Agent e Report_Engine (fast-check)
  - Property 16: alerta de orçamento quando gastos >= 90% receitas (incluindo ambos = 0)
  - Property 17: dica de Alimentação para 5+ transações em 7 dias com média > R$30
  - Property 18: `analyze()` retorna no máximo 3 itens
  - Property 19: `analyze()` nunca retorna null ou undefined
  - Property 20: invariante matemático dos relatórios (saldo = receitas − despesas; sem dados → zeros)
  - Property 21: filtragem de relatório respeita intervalo `inicio <= data <= fim`
  - Property 22: CSV exportado contém header + N linhas com os 5 campos obrigatórios
  - _Requirements: R5.2, R5.3, R5.5, R5.8, R6.1, R6.4, R6.5, R6.6_

- [x] 18. Testes PBT — Auth_Service e integração de API (fast-check + supertest)
  - Property 1: qualquer endpoint autenticado retorna 401 para token ausente/expirado/revogado/mal-formado
  - Property 2: resposta de erro de login não contém "email", "senha" ou "password" indicando campo específico
  - Property 3: logout invalida token (round-trip: token válido → logout → mesmo token → 401)
  - Property 4: senhas inválidas (< 8 chars, sem maiúscula, sem minúscula, sem dígito) retornam 400
  - Property 8: round-trip de persistência de transação (POST → GET por id → mesmos dados com timestamp UTC)
  - Property 12: invariantes de criação de Financial_Goal (id único, valor_acumulado=0, status=ativa)
  - Property 13: cálculo de progresso (`Math.min(100, Math.round((A + R) / T * 100))`)
  - Property 14: status de meta reflete progresso >= 100% (concluida) e prazo vencido (expirada)
  - Property 15: tentativa de criar 11ª meta ativa retorna HTTP 409
  - Property 23: inserção com `category_id` inexistente falha com erro de integridade referencial
  - Property 24: `valor < 0` → 400; `valor >= 0` → aceito e persistido
  - Property 25: falha de persistência simulada retorna 500 sem stacktrace ou detalhes técnicos
  - Smoke: bcrypt cost >= 10, 9 categorias do sistema presentes, ausência de chamadas HTTP externas no agente e relatórios
  - _Requirements: R1.1, R1.3, R1.4, R1.5, R1.7, R2.5, R3.1, R4.3, R4.4, R4.5, R4.7, R5.7, R6.7, R8.1, R8.2, R8.4, R8.5_

## Task Dependency Graph

```json
{
  "waves": [
    { "wave": 1, "tasks": [1] },
    { "wave": 2, "tasks": [2] },
    { "wave": 3, "tasks": [3, 5] },
    { "wave": 4, "tasks": [4, 6] },
    { "wave": 5, "tasks": [7, 8, 9, 10, 11] },
    { "wave": 6, "tasks": [12, 15] },
    { "wave": 7, "tasks": [13] },
    { "wave": 8, "tasks": [14, 16, 17, 18] }
  ]
}
```

## Notes

- Todos os valores monetários são armazenados como `INTEGER` em centavos para evitar imprecisão de ponto flutuante. Converter na camada de apresentação.
- O módulo `shared/` não deve importar nenhuma dependência de plataforma (React, React Native, Node.js built-ins). Apenas JavaScript puro — isso garante reutilização em web e mobile sem duplicação.
- Usar SQLite em modo `:memory:` nos testes de integração para isolamento e velocidade.
- As propriedades PBT devem incluir a tag de rastreabilidade no comentário do teste: `// Feature: finance-chat-app, Property N: descrição`
- O `Financial_Agent` e o `Report_Engine` nunca devem fazer chamadas HTTP externas. Verificar isso via análise estática no smoke test da Task 18.
- Metas com `status = 'concluida'` ou `'expirada'` não contam para o limite de 10 metas ativas (Task 9).
