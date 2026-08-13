# Technical Design Document

## Finance Chat App

---

## Overview

O Finance Chat App é uma aplicação multiplataforma (Web e Mobile) para gestão de finanças pessoais com interface conversacional em português. O sistema permite que o usuário registre transações, defina metas e consulte relatórios por mensagens de chat em linguagem natural, sem dependência de APIs externas de IA — toda a inteligência reside em módulos JavaScript offline compartilhados.

### Pilares de design

| Pilar | Decisão |
|---|---|
| **Offline-first** | SQLite local no backend; sem chamadas a serviços externos |
| **Código compartilhado** | `NLP_Engine` e `Financial_Agent` vivem em `shared/` e são importados por web e mobile |
| **API unificada** | Um único conjunto de endpoints REST atende web e mobile |
| **Autenticação stateless** | JWT com lista de revogação em SQLite para suportar logout explícito |

---

## Architecture

### Diagrama de componentes

```mermaid
graph TB
    subgraph "Cliente Web (React + Tailwind)"
        WUI[Chat_Interface Web]
        WAPI[API Client]
    end

    subgraph "Cliente Mobile (React Native + Expo)"
        MUI[Chat_Interface Mobile]
        MAPI[API Client]
    end

    subgraph "shared/ (módulos JS)"
        NLP[NLP_Engine\nregex + dicionário PT-BR]
        AGENT[Financial_Agent\nregras pré-definidas]
    end

    subgraph "Backend (Node.js + Express)"
        ROUTER[Routes Layer]
        AUTH[Auth_Service\nJWT + bcrypt]
        TXSVC[Transaction Service]
        GOALSVC[Goal Service]
        RPTENG[Report_Engine]
        AGENTSVC[Agent Service]
        DB[SQLite via better-sqlite3]
    end

    WUI -->|importa| NLP
    WUI -->|importa| AGENT
    MUI -->|importa| NLP
    MUI -->|importa| AGENT

    WAPI -->|HTTP REST| ROUTER
    MAPI -->|HTTP REST| ROUTER

    ROUTER --> AUTH
    ROUTER --> TXSVC
    ROUTER --> GOALSVC
    ROUTER --> RPTENG
    ROUTER --> AGENTSVC

    TXSVC --> DB
    GOALSVC --> DB
    RPTENG --> DB
    AGENTSVC --> DB
    AUTH --> DB
```

### Fluxo de mensagem típico

```mermaid
sequenceDiagram
    participant U as Usuário
    participant UI as Chat_Interface
    participant NLP as NLP_Engine (local)
    participant API as API_Server
    participant DB as SQLite

    U->>UI: "gastei 45 reais no almoço"
    UI->>NLP: parse(message)
    NLP-->>UI: {valor: 45, tipo: despesa, desc: "almoço", categoria: "Alimentação"}
    UI->>U: Confirmação: "R$ 45,00 em Alimentação – confirmar?"
    U->>UI: Confirma
    UI->>API: POST /transactions {valor, tipo, categoria, desc}
    API->>DB: INSERT transaction (atômica)
    DB-->>API: ok
    API-->>UI: {id, timestamp}
    UI->>U: "Transação registrada ✓"
```

---

## Components and Interfaces

### 1. NLP_Engine (`shared/nlp/index.js`)

Responsável por interpretar mensagens de texto em português e extrair entidades financeiras.

```typescript
interface ParseResult {
  success: boolean;
  valor?: number;           // centavos (integer)
  tipo?: 'despesa' | 'receita';
  descricao?: string;
  categoria?: string;       // categoria inferida pelo dicionário
  intencao?: 'registro' | 'edicao' | 'consulta_meta' | 'consulta_relatorio' | 'dica';
  erro?: string;
}

interface NLPEngine {
  parse(message: string): ParseResult;
}
```

**Regex patterns principais:**

| Padrão | Exemplo de entrada |
|---|---|
| `R\$\s*(\d+(?:[.,]\d{1,2})?)` | "R$ 50,00", "R$50" |
| `(\d+(?:[.,]\d{1,2})?)\s*reais` | "50 reais", "50,50 reais" |
| `(zero\|um\|dois\|…\|cem)\s*reais` | "cinquenta reais" |
| `não[,\s]+foram\s+R?\$?` | intenção de edição |
| `quero economizar\s+…\s+até` | criação de meta |
| `como estão (minhas )?metas` | consulta de meta |
| `mostre\|resumo\|relatório` | consulta de relatório |
| `dicas?\s+de\s+economia` | solicitação de dicas |

**Fluxo de parsing:**
1. Normalizar texto (minúsculas, remover acentos para comparação interna)
2. Detectar intenção via regex de intenção
3. Extrair valor monetário
4. Extrair tipo (despesa/receita) via palavras-chave (`gastei`, `paguei`, `comprei` → despesa; `recebi`, `ganhei`, `salário` → receita)
5. Extrair descrição (tokens restantes após remoção do valor)
6. Delegar à `Transaction_Classifier` para inferir categoria

### 2. Transaction_Classifier (`shared/nlp/classifier.js`)

```typescript
interface ClassifierEntry {
  descNormalizada: string;
  categoria: string;
  frequencia: number;
}

interface TransactionClassifier {
  classify(descricao: string): string;
  learn(descNormalizada: string, categoria: string): void;
}
```

**Dicionário de categorias (mínimo exigido pelo requisito 3.1):**

```javascript
const CATEGORY_DICT = {
  Alimentação:  ['almoço', 'jantar', 'café', 'lanche', 'mercado', 'supermercado',
                 'padaria', 'restaurante', 'pizza', 'hamburguer', 'ifood'],
  Transporte:   ['uber', 'táxi', 'ônibus', 'metrô', 'gasolina', 'combustível',
                 'estacionamento', 'pedágio', '99', 'passagem'],
  Moradia:      ['aluguel', 'condomínio', 'iptu', 'luz', 'água', 'gás', 'internet',
                 'financiamento', 'reforma'],
  Saúde:        ['farmácia', 'remédio', 'médico', 'consulta', 'plano de saúde',
                 'dentista', 'hospital', 'exame'],
  Lazer:        ['cinema', 'show', 'teatro', 'streaming', 'netflix', 'spotify',
                 'jogo', 'viagem', 'hotel', 'bar'],
  Educação:     ['faculdade', 'escola', 'curso', 'livro', 'material', 'mensalidade',
                 'plataforma', 'udemy', 'alura'],
  Vestuário:    ['roupa', 'calçado', 'tênis', 'camisa', 'calça', 'vestido', 'loja'],
  Salário:      ['salário', 'pagamento', 'contra-cheque', 'holerite', 'freelance',
                 'honorário', 'remuneração'],
  Outros:       []  // fallback
};
```

**Algoritmo de classificação:**
1. Normalizar descrição (remover acentos, minúsculas, remover stopwords PT-BR)
2. Verificar aprendizados do usuário (`classification_history`) — categoria mais frequente ganha
3. Varredura token-a-token contra `CATEGORY_DICT`
4. Se não encontrado: retornar `"Outros"`

### 3. Financial_Agent (`shared/agent/index.js`)

```typescript
interface Tip {
  tipo: 'economia' | 'alerta' | 'destaque';
  mensagem: string;
  categoria?: string;
}

interface FinancialAgent {
  analyze(userId: number, db: Database): Tip[];
}
```

**Regras implementadas (avaliadas em ordem de prioridade):**

| Regra | Condição | Saída |
|---|---|---|
| R1 – Alerta orçamento | gastos_mês >= 0.9 × receitas_mês (incluindo ambos = 0) | Alerta orçamento |
| R2 – Alta frequência categoria | ≥5 transações Alimentação em 7 dias com média > R$30 | Dica economia Alimentação |
| R3 – Crescimento de categoria | categoria com aumento >20% vs. mês anterior | Dica de categoria |
| R4 – Poucos dados | total de transações < 5 | Orientação de cadastro |

Máximo 3 dicas por sessão (as 3 primeiras regras disparadas).

### 4. Auth_Service (`backend/src/auth/`)

```typescript
interface AuthService {
  register(email: string, password: string): { userId: number };
  login(email: string, password: string): { token: string; expiresAt: Date };
  logout(token: string): void;
  verifyToken(token: string): { userId: number; email: string };
}
```

- Senhas: `bcrypt.hash(password, 10)`
- Token: `jwt.sign({ userId, email }, JWT_SECRET, { expiresIn: '24h' })`
- Revogação: tabela `revoked_tokens(jti TEXT PRIMARY KEY, revoked_at TEXT)`
- Middleware: verifica `Authorization: Bearer <token>`, rejeita com 401 se expirado, inválido ou revogado

### 5. Report_Engine (`backend/src/reports/`)

```typescript
interface MonthlySummary {
  mes: string;            // "YYYY-MM"
  totalReceitas: number;
  totalDespesas: number;
  saldo: number;
}

interface CategoryBreakdown {
  categoria: string;
  total: number;
  percentual: number;
}

interface ReportEngine {
  getMonthlySummary(userId: number, mes: string): MonthlySummary;
  getCategoryBreakdown(userId: number, inicio: string, fim: string): CategoryBreakdown[];
  getBalanceEvolution(userId: number, meses: number): MonthlySummary[];
  exportCSV(userId: number, inicio: string, fim: string): string;
}
```

---

## Data Models

### Schema SQLite

```sql
-- Usuários
CREATE TABLE users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT    NOT NULL UNIQUE,
    password_hash TEXT  NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Tokens revogados (logout explícito)
CREATE TABLE revoked_tokens (
    jti         TEXT PRIMARY KEY,   -- JWT ID (campo "jti" do payload)
    revoked_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Categorias padrão + aprendizados do usuário
CREATE TABLE categories (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,  -- NULL = padrão do sistema
    nome        TEXT    NOT NULL,
    is_system   INTEGER NOT NULL DEFAULT 0  -- 1 = categoria do sistema
);

-- Histórico de aprendizado do classificador
CREATE TABLE classification_history (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    desc_normalizada TEXT   NOT NULL,
    category_id     INTEGER NOT NULL REFERENCES categories(id),
    frequencia      INTEGER NOT NULL DEFAULT 1,
    UNIQUE(user_id, desc_normalizada, category_id)
);

-- Transações financeiras
CREATE TABLE transactions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tipo        TEXT    NOT NULL CHECK(tipo IN ('despesa','receita')),
    valor       INTEGER NOT NULL CHECK(valor >= 0),  -- centavos; valor 0 é válido (req 8.5)
    descricao   TEXT    NOT NULL,
    category_id INTEGER NOT NULL REFERENCES categories(id),
    data        TEXT    NOT NULL,    -- ISO 8601 date "YYYY-MM-DD"
    timestamp_utc TEXT  NOT NULL DEFAULT (datetime('now')),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Metas financeiras
CREATE TABLE financial_goals (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    descricao       TEXT    NOT NULL,
    valor_alvo      INTEGER NOT NULL CHECK(valor_alvo > 0),  -- centavos
    valor_acumulado INTEGER NOT NULL DEFAULT 0 CHECK(valor_acumulado >= 0),
    prazo           TEXT    NOT NULL,  -- ISO 8601 date "YYYY-MM-DD"
    status          TEXT    NOT NULL DEFAULT 'ativa'
                            CHECK(status IN ('ativa','concluida','expirada')),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Índices de performance
CREATE INDEX idx_transactions_user_date   ON transactions(user_id, data);
CREATE INDEX idx_transactions_user_cat    ON transactions(user_id, category_id);
CREATE INDEX idx_goals_user_status        ON financial_goals(user_id, status);
CREATE INDEX idx_clf_history_user_desc    ON classification_history(user_id, desc_normalizada);
```

### Diagrama de entidades

```mermaid
erDiagram
    users {
        INTEGER id PK
        TEXT email UK
        TEXT password_hash
        TEXT created_at
        TEXT updated_at
    }
    revoked_tokens {
        TEXT jti PK
        TEXT revoked_at
    }
    categories {
        INTEGER id PK
        INTEGER user_id FK
        TEXT nome
        INTEGER is_system
    }
    classification_history {
        INTEGER id PK
        INTEGER user_id FK
        TEXT desc_normalizada
        INTEGER category_id FK
        INTEGER frequencia
    }
    transactions {
        INTEGER id PK
        INTEGER user_id FK
        TEXT tipo
        INTEGER valor
        TEXT descricao
        INTEGER category_id FK
        TEXT data
        TEXT timestamp_utc
        TEXT created_at
        TEXT updated_at
    }
    financial_goals {
        INTEGER id PK
        INTEGER user_id FK
        TEXT descricao
        INTEGER valor_alvo
        INTEGER valor_acumulado
        TEXT prazo
        TEXT status
        TEXT created_at
        TEXT updated_at
    }

    users ||--o{ transactions : "registra"
    users ||--o{ financial_goals : "possui"
    users ||--o{ classification_history : "aprende"
    categories ||--o{ transactions : "classifica"
    categories ||--o{ classification_history : "referenciada"
```

### Mapeamento de valores monetários

Todos os valores são armazenados como `INTEGER` em **centavos** para evitar imprecisão de ponto flutuante. Conversões ocorrem nas camadas de apresentação e API:
- `"R$ 50,00"` → `5000` (centavos)
- `"50 reais"` → `5000`
- `"cinquenta reais"` → `5000`

---

## API REST Endpoints

Base URL: `/api/v1`  
Todas as rotas (exceto `/auth/*`) exigem header `Authorization: Bearer <token>`.

### Autenticação

| Método | Rota | Descrição | Body | Resposta |
|---|---|---|---|---|
| `POST` | `/auth/register` | Criar conta | `{email, password}` | `{userId}` 201 |
| `POST` | `/auth/login` | Login | `{email, password}` | `{token, expiresAt}` 200 |
| `POST` | `/auth/logout` | Logout (revoga token) | — | `{}` 200 |

### Transações

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/transactions` | Listar transações (query: `inicio`, `fim`, `categoria`, `tipo`, `page`, `limit`) |
| `POST` | `/transactions` | Criar transação `{tipo, valor, descricao, category_id, data}` |
| `PUT` | `/transactions/:id` | Atualizar transação (edição via chat) |
| `DELETE` | `/transactions/:id` | Remover transação |

### Metas

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/goals` | Listar metas (query: `status`) |
| `POST` | `/goals` | Criar meta `{descricao, valor_alvo, prazo}` |
| `GET` | `/goals/:id` | Detalhe de meta |
| `PATCH` | `/goals/:id/status` | Atualizar status `{status}` |

### Categorias

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/categories` | Listar categorias (sistema + usuário) |
| `POST` | `/categories` | Criar categoria personalizada `{nome}` |

### Relatórios

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/reports/summary` | Resumo mensal `?mes=YYYY-MM` |
| `GET` | `/reports/by-category` | Gastos por categoria `?inicio=&fim=` |
| `GET` | `/reports/balance-evolution` | Evolução de saldo `?meses=6` |
| `GET` | `/reports/export.csv` | Exportar CSV `?inicio=&fim=` |

### Agente Financeiro

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/agent/tips` | Retornar dicas personalizadas (máx. 3) |

### Códigos de resposta padrão

| Código | Situação |
|---|---|
| 200 | Sucesso |
| 201 | Recurso criado |
| 400 | Validação falhou |
| 401 | Token ausente, expirado ou revogado |
| 404 | Recurso não encontrado |
| 409 | Conflito (ex: limite de metas) |
| 500 | Erro interno de persistência |

---

## Error Handling

### Camada NLP

- Mensagem sem valor monetário → `{ success: false, erro: 'VALUE_NOT_FOUND' }` → UI solicita reformulação
- Mensagem com mais de 500 caracteres → truncar e processar os primeiros 500 (requisito 2.8)
- Intenção ambígua → retornar a intenção de maior pontuação de confiança

### Camada API

- Falha de persistência SQLite → `HTTP 500` + log interno + mensagem genérica ao cliente (sem stacktrace)
- Valor negativo de transação → `HTTP 400` com campo `errors[{field:'valor', message:'...'}]`
- Data inválida → `HTTP 400` idem
- Limite de 10 metas ativas → `HTTP 409 Conflict`
- Token revogado ou expirado → `HTTP 401` (requisito 1.4)

### Camada UI

- Erros 401 → redirecionar para login
- Erros 500 → exibir mensagem amigável no chat: "Ocorreu um problema ao salvar. Tente novamente."
- Campos vazios no login → validação inline antes de enviar (requisito 1.6)

### Tratamento de concorrência SQLite

Better-sqlite3 é síncrono e single-writer; não há concorrência multi-processo no design atual. Para o escopo deste projeto, o modo WAL é habilitado para melhor performance de leitura simultânea:

```javascript
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
```

---

## Correctness Properties

*Uma propriedade é uma característica ou comportamento que deve ser verdadeiro em todas as execuções válidas de um sistema — essencialmente, uma declaração formal sobre o que o sistema deve fazer. As propriedades servem como ponte entre especificações legíveis por humanos e garantias de corretude verificáveis por máquina.*


### Property 1: Rejeição universal de tokens inválidos

*Para qualquer* endpoint autenticado da API, qualquer requisição apresentando um token JWT ausente, expirado, mal-formado ou previamente revogado deve receber resposta com status HTTP 401 — independentemente do endpoint, método HTTP ou corpo da requisição.

**Validates: Requirements 1.4**

---

### Property 2: Mensagem de erro de login não revela campo incorreto

*Para qualquer* combinação de e-mail não cadastrado ou senha incorreta enviada ao endpoint de login, a resposta de erro não deve conter as palavras "email", "senha" ou "password" indicando especificamente qual campo falhou.

**Validates: Requirements 1.3**

---

### Property 3: Logout invalida token (round-trip)

*Para qualquer* usuário autenticado com um token válido, após realizar logout, qualquer requisição subsequente usando o mesmo token deve receber status HTTP 401.

**Validates: Requirements 1.5**

---

### Property 4: Validação de senha — rejeição de senhas inválidas

*Para qualquer* string de senha que viole ao menos uma das regras (comprimento < 8, ausência de letra maiúscula, ausência de letra minúscula, ausência de dígito numérico), o endpoint de registro deve retornar status HTTP 400 e não criar o usuário.

**Validates: Requirements 1.7**

---

### Property 5: Equivalência de formatos monetários no NLP

*Para qualquer* valor monetário positivo V (em centavos), expressá-lo nos formatos "R$ X,00", "X reais", "R$X" e "X,00 reais" e passar cada string ao `NLP_Engine.parse()` deve produzir o mesmo valor numérico extraído em todos os casos.

**Validates: Requirements 2.2**

---

### Property 6: Strings sem valor monetário produzem falha de extração

*Para qualquer* string que não contenha padrão monetário reconhecível, `NLP_Engine.parse()` deve retornar `{ success: false }`.

**Validates: Requirements 2.6**

---

### Property 7: Confirmação de transação contém valor, categoria e tipo

*Para qualquer* `ParseResult` válido com `success: true`, a função de renderização de confirmação deve produzir uma string que contenha o valor formatado, a categoria inferida e o tipo (despesa/receita).

**Validates: Requirements 2.4**

---

### Property 8: Round-trip de persistência de transação

*Para qualquer* transação válida (tipo, valor >= 0, descrição não-vazia, category_id existente, data válida), após persistência via `POST /transactions`, uma consulta subsequente por id deve retornar os mesmos dados com timestamp em formato UTC.

**Validates: Requirements 2.5, 8.3**

---

### Property 9: Fallback para categoria "Outros"

*Para qualquer* string de descrição que não contenha nenhum token presente no dicionário de categorias, `Transaction_Classifier.classify()` deve retornar `"Outros"`.

**Validates: Requirements 3.2**

---

### Property 10: Aprendizado prevalece e categoria mais frequente vence

*Para qualquer* descrição normalizada D e qualquer lista de pares `[(D, cat1), (D, cat1), (D, cat2)]` onde `cat1` aparece mais vezes, após registrar todos os aprendizados via `learn()`, `classify(D)` deve retornar `cat1`. Em caso de empate, qualquer das categorias empatadas é aceitável.

**Validates: Requirements 3.4, 3.5**

---

### Property 11: Normalização de descrição é idempotente

*Para qualquer* string S, aplicar a função de normalização duas vezes deve produzir o mesmo resultado que aplicá-la uma vez: `normalize(normalize(S)) === normalize(S)`.

**Validates: Requirements 3.6**

---

### Property 12: Invariantes de criação de Financial_Goal

*Para qualquer* Financial_Goal criada com valor-alvo positivo e data futura válida, o registro recuperado deve conter: id único, valor_alvo igual ao fornecido, prazo igual ao fornecido, valor_acumulado = 0, status = "ativa", created_at e updated_at em formato UTC.

**Validates: Requirements 4.1, 4.2, 8.3**

---

### Property 13: Cálculo de progresso de meta é matematicamente correto

*Para qualquer* meta ativa com valor_acumulado A e valor_alvo T (T > 0), e qualquer nova receita R (R >= 0), o novo percentual de conclusão exibido deve ser igual a `Math.min(100, Math.round((A + R) / T * 100))`.

**Validates: Requirements 4.3**

---

### Property 14: Status de meta reflete progresso e prazo

*Para qualquer* Financial_Goal com status "ativa":
- Se `valor_acumulado >= valor_alvo`, após a próxima avaliação o status deve ser `"concluida"`.
- Se `data_atual > prazo` e `valor_acumulado < valor_alvo`, após a próxima avaliação o status deve ser `"expirada"`.

**Validates: Requirements 4.4, 4.5**

---

### Property 15: Limite de 10 metas ativas é aplicado

*Para qualquer* usuário que já possui N metas ativas (N >= 10), qualquer tentativa de criar uma nova meta deve ser rejeitada com status HTTP 409.

**Validates: Requirements 4.7**

---

### Property 16: Alerta de orçamento para gastos >= 90% das receitas

*Para qualquer* mês e qualquer usuário, se `total_gastos >= 0.9 × total_receitas` (incluindo o caso em que ambos são zero), `Financial_Agent.analyze()` deve retornar ao menos um item do tipo `"alerta"` relacionado ao orçamento.

**Validates: Requirements 5.3**

---

### Property 17: Dica de Alimentação para alta frequência de gastos

*Para qualquer* conjunto de transações de um usuário que contenha 5 ou mais transações na categoria Alimentação dentro de um período de 7 dias consecutivos com valor médio superior a R$30,00, `Financial_Agent.analyze()` deve incluir ao menos uma dica do tipo economia para a categoria Alimentação.

**Validates: Requirements 5.2**

---

### Property 18: Máximo de 3 dicas por análise

*Para qualquer* conjunto de dados de usuário, `Financial_Agent.analyze()` deve retornar um array com no máximo 3 elementos.

**Validates: Requirements 5.5**

---

### Property 19: analyze() nunca retorna null ou undefined

*Para qualquer* estado de dados do usuário (incluindo base de dados vazia, menos de 5 transações, ou dados abundantes), `Financial_Agent.analyze()` deve sempre retornar um valor definido — um array de dicas ou uma lista contendo a mensagem orientativa — nunca `null` ou `undefined`.

**Validates: Requirements 5.6, 5.8**

---

### Property 20: Invariante matemático dos relatórios

*Para qualquer* conjunto de transações em qualquer período, os relatórios calculados pelo `Report_Engine` devem satisfazer:
- `saldo = total_receitas − total_despesas`
- `sum(gastos_por_categoria) = total_despesas`
- Se não houver transações no período: `total_receitas = 0`, `total_despesas = 0`, `saldo = 0`

**Validates: Requirements 6.1, 6.6**

---

### Property 21: Filtragem de relatório respeita intervalo de datas

*Para qualquer* par de datas `(inicio, fim)` com `inicio <= fim`, o relatório retornado pelo `Report_Engine` deve conter apenas transações cuja `data` satisfaça `inicio <= data <= fim`, e nenhuma transação fora deste intervalo deve aparecer nos totais.

**Validates: Requirements 6.4**

---

### Property 22: Exportação CSV contém todos os campos obrigatórios

*Para qualquer* lista de transações de um usuário em qualquer período, o CSV exportado deve ter exatamente uma linha de cabeçalho seguida de N linhas de dados, e cada linha de dados deve conter os cinco campos: data, descrição, categoria, tipo e valor.

**Validates: Requirements 6.5**

---

### Property 23: Rejeição de integridade referencial no banco de dados

*Para qualquer* tentativa de inserir uma Transaction com `category_id` que não existe na tabela `categories`, a operação deve falhar com erro de violação de integridade referencial e a transação não deve ser gravada.

**Validates: Requirements 8.1**

---

### Property 24: Validação de valores de Transaction

*Para qualquer* requisição `POST /transactions` com `valor < 0`, o servidor deve retornar HTTP 400 sem persistir o registro. Para `valor >= 0` (incluindo zero), o servidor deve aceitar e persistir o registro.

**Validates: Requirements 8.5**

---

### Property 25: Erro de persistência não vaza detalhes técnicos

*Para qualquer* falha simulada na camada SQLite durante uma operação de escrita, a resposta HTTP deve ter status 500 e o corpo da resposta não deve conter stacktraces, nomes de arquivos internos, colunas SQL ou nomes de tabelas.

**Validates: Requirements 8.4**

---

## Testing Strategy

### Abordagem dual

O projeto adota uma abordagem de testes em dois níveis complementares:

**1. Testes de propriedade (Property-Based Testing)**

Biblioteca: **fast-check** (JavaScript/TypeScript) — matura, amplamente adotada no ecossistema Node.js/React, suporta geradores arbitrários e shrinking automático.

- Cada propriedade listada acima deve ter um teste PBT correspondente
- Mínimo de **100 iterações** por propriedade (`numRuns: 100` no fast-check)
- Tag de rastreabilidade obrigatória em cada teste:
  ```javascript
  // Feature: finance-chat-app, Property 5: Equivalência de formatos monetários no NLP
  ```
- Cobertura de edge cases via geradores: strings com acentos, valores zero, datas limite, arrays vazios, strings com apenas espaços

**2. Testes de exemplo (unit/integration)**

- Testes específicos para fluxos de UI (confirmação de transação, exibição de lista de categorias)
- Testes de integração para endpoints REST com banco SQLite em memória (`:memory:`)
- Smoke tests para verificar configuração (bcrypt cost, presença de categorias, ausência de chamadas externas)

### Organização de testes

```
backend/
  __tests__/
    unit/
      nlp/          # NLP_Engine + Transaction_Classifier (PBT + exemplos)
      agent/        # Financial_Agent (PBT + exemplos)
      auth/         # Auth_Service (PBT + exemplos)
      reports/      # Report_Engine (PBT + exemplos)
    integration/
      api/          # Endpoints REST com SQLite :memory:
    smoke/
      config.test.js  # bcrypt cost, categorias, módulos compartilhados

frontend/web/
  __tests__/
    components/    # Snapshot tests dos componentes React

shared/
  __tests__/
    nlp/           # Testes do módulo compartilhado (PBT)
    agent/         # Testes do módulo compartilhado (PBT)
```

### Cobertura mínima esperada

| Camada | Estratégia | Meta |
|---|---|---|
| NLP_Engine | PBT (fast-check) | Properties 5, 6, 7, 11 |
| Transaction_Classifier | PBT (fast-check) | Properties 9, 10, 11 |
| Auth_Service | PBT + exemplos | Properties 1, 2, 3, 4 |
| Financial_Agent | PBT (fast-check) | Properties 16, 17, 18, 19 |
| Report_Engine | PBT (fast-check) | Properties 20, 21, 22 |
| API REST | Integração (SQLite :memory:) | Properties 8, 12–15, 23–25 |
| UI Components | Snapshot + exemplos | Properties 7, requisitos UI |

### Nota sobre testes PBT não aplicáveis

Os seguintes critérios foram classificados como SMOKE ou EXAMPLE e **não** terão testes de propriedade:

- Tempo de resposta < 500ms (NLP) e < 200ms (classificador) — performance benchmarks separados
- Responsividade de viewport (320px–1920px) — testes visuais
- Área mínima de toque mobile (44×44pt) — verificação manual/acessibilidade
- Módulos compartilhados entre plataformas — verificação arquitetural
- Ausência de chamadas externas no agente e relatórios — análise estática de código
