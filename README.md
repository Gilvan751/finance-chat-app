# 💬 Finance Chat App

> Aplicativo multiplataforma de organização de finanças pessoais com interface conversacional em linguagem natural.

---

## 📋 Sumário

- [Conceito do App](#-conceito-do-app)
- [PRD — Prompt usado com a IA](#-prd--prompt-usado-com-a-ia)
- [Interações com a IA (Kiro)](#-interações-com-a-ia-kiro)
- [Funcionalidades](#-funcionalidades)
- [Arquitetura e Stack](#-arquitetura-e-stack)
- [Como executar o projeto](#-como-executar-o-projeto)
- [Testes](#-testes)
- [Reflexão sobre o processo](#-reflexão-sobre-o-processo)

---

## 💡 Conceito do App

O **Finance Chat App** resolve um problema real: a maioria das pessoas desiste de controlar seus gastos porque os aplicativos financeiros tradicionais são complexos e exigem muita entrada manual de dados.

A solução foi criar uma interface de **conversação em linguagem natural**, onde o usuário registra suas finanças simplesmente digitando frases como faria em um chat:

> *"Gastei 50 reais no almoço"*
> *"Recebi meu salário de 3000 reais"*
> *"Quero economizar 500 reais até o fim do mês"*
> *"Como estão minhas metas?"*

O sistema interpreta as mensagens automaticamente, classifica as transações em categorias, acompanha metas de economia e oferece dicas personalizadas — tudo sem depender de APIs externas de inteligência artificial.

### Diferenciais

| Característica | Detalhe |
|---|---|
| 🗣️ Interface conversacional | Registro por linguagem natural em português |
| 🧠 NLP local | Processamento offline, sem custos de API |
| 📱 Multiplataforma | Web (React) + Mobile (React Native/Expo) |
| 🤖 Agente Financeiro | Dicas personalizadas por regras pré-definidas |
| 📊 Relatórios visuais | Gráficos de pizza e linha com exportação CSV |
| 🔒 Autenticação segura | JWT + bcrypt, token revogável no logout |

---

## 📝 PRD — Prompt usado com a IA

O seguinte **Documento de Requisitos de Produto (PRD)** foi o prompt inicial enviado ao assistente de IA (Kiro) para iniciar o desenvolvimento:

---

### Introdução
Este Documento de Requisitos de Produto (PRD) descreve um aplicativo inovador de organização de finanças pessoais, projetado para simplificar o controle financeiro por meio de uma interface de conversação em linguagem natural. O objetivo é oferecer uma experiência intuitiva e acessível, eliminando a necessidade de formulários complexos ou planilhas manuais.

### Contexto
O aplicativo visa transformar a maneira como os usuários interagem com suas finanças, permitindo o registro e a gestão de gastos por meio de conversas em linguagem natural. Esta abordagem visa facilitar o controle financeiro de forma simples e natural, tornando-o mais acessível a um público amplo.

### Problema a Ser Resolvido
Muitas pessoas desistem de controlar seus gastos devido à complexidade e à necessidade de entrada manual de dados em aplicativos financeiros comerciais. Este projeto busca resolver esse problema, oferecendo uma experiência de conversação fluida e recomendações automáticas de economia, incentivando a adesão e a consistência no controle financeiro.

### Público-Alvo
O público-alvo são indivíduos que desejam organizar suas finanças de forma prática e sem complicações, especialmente aqueles que se sentem sobrecarregados por métodos convencionais e buscam uma solução mais amigável e interativa.

### Funcionalidades-Chave

1. **Registro de Gastos via Chat:** Os usuários poderão registrar suas despesas e receitas por meio de conversas em linguagem natural, como "Gastei 50 reais no almoço" ou "Recebi meu salário de 3000 reais".

2. **Classificação Automática de Transações:** O sistema classificará automaticamente as transações com base no contexto da conversa e em padrões de gastos, permitindo uma visão clara das categorias de despesas.

3. **Definição e Acompanhamento de Metas Financeiras:** Os usuários poderão definir metas de economia e o aplicativo fornecerá feedback e progresso em tempo real através do chat.

4. **Dicas de Economia com "Agente Financeiro":** Um assistente virtual, o "Agente Financeiro", oferecerá dicas personalizadas de economia e insights financeiros baseados nos hábitos do usuário.

5. **Visualização de Relatórios Simples e Personalizados:** Relatórios claros e gráficos intuitivos serão gerados para que os usuários possam visualizar seu desempenho financeiro de forma comunicativa.

### Decisões técnicas tomadas junto à IA

Após apresentar o PRD, foram definidas as seguintes escolhas técnicas em diálogo com o assistente:

- **Plataforma:** Web (React) + Mobile (React Native/Expo)
- **Backend:** Node.js + Express + SQLite
- **NLP:** Local com regex e padrões em português (sem API externa)
- **Agente Financeiro:** Opção A — regras pré-definidas offline (sem custo, sem internet)
- **Autenticação:** JWT com revogação de tokens

---

## 🤖 Interações com a IA (Kiro)

O desenvolvimento foi conduzido inteiramente com auxílio do assistente de IA **Kiro**, seguindo o fluxo **Spec-first**:

### Fluxo de desenvolvimento

```
PRD (requisitos do usuário)
        ↓
  Spec: Requirements
  (8 requisitos, 53 critérios de aceitação)
        ↓
  Spec: Design Técnico
  (arquitetura, schema, API, 25 propriedades PBT)
        ↓
  Spec: Tasks
  (18 tarefas de implementação)
        ↓
  Implementação tarefa por tarefa
  (com testes PBT a cada etapa)
```

### Exemplos de prompts utilizados nas interações

**Definindo a stack:**
> *"utilizar em ambos, linguagem node.js, quero utilizar a nlp local/regex, quando aos dados ficara neste primeiro momento local e precisa de autenticação de usuario"*

**Escolhendo o Agente Financeiro:**
> *"analisando as características de cada plano também gostei da primeira opção A, então iremos começar por ela"*

**Executando as tarefas:**
> *"vamos para a tarefa 2"*, *"tarefa 5"*, *"vamos para 16, 17 e 18"*

### O que a IA gerou automaticamente

- ✅ Documento de requisitos com critérios de aceitação no padrão EARS/INCOSE
- ✅ Design técnico com diagramas Mermaid (arquitetura, ER, sequência)
- ✅ Schema completo do banco SQLite com constraints e índices
- ✅ 25 propriedades de corretude para Property-Based Testing
- ✅ 195 testes automatizados (122 backend + 73 shared)
- ✅ Módulos NLP em português (regex + dicionário de categorias)
- ✅ Agente financeiro com regras pré-definidas
- ✅ Frontend Web (React + Tailwind + Recharts)
- ✅ Frontend Mobile (React Native + Expo)

---

## ✨ Funcionalidades

### Chat com linguagem natural
O coração do app — registre transações conversando:

```
Usuário:  "gastei 45 reais no almoço"
Sistema:  Confirmação: R$ 45,00 em Alimentação — Despesa
          [Confirmar] [Corrigir categoria]

Usuário:  "recebi meu salário de R$ 3.000"
Sistema:  ✅ Receita de R$ 3.000,00 registrada!
          📌 Meta "Reserva de emergência": 30% (R$ 900 de R$ 3.000)
```

### Classificação automática
9 categorias com aprendizado por correção do usuário:
`Alimentação` · `Transporte` · `Moradia` · `Saúde` · `Lazer` · `Educação` · `Vestuário` · `Salário` · `Outros`

### Metas financeiras via chat
```
Usuário:  "quero economizar 500 reais até o fim do mês"
Sistema:  🎯 Meta criada! Economizar R$ 500,00 até 2026-08-31
```

### Agente Financeiro (regras offline)
Analisa os dados locais e dispara até 3 dicas por sessão:
- ⚠️ Alerta quando gastos ≥ 90% da renda
- 🍽️ Dica quando há muitos gastos em Alimentação
- 📈 Destaque quando uma categoria cresceu > 20%

### Relatórios e gráficos
- 🥧 Gráfico de pizza — gastos por categoria
- 📈 Gráfico de linha — evolução de saldo (6 meses)
- ⬇️ Exportação CSV

---

## 🏗️ Arquitetura e Stack

```
finance-chat-app/
├── backend/          # Node.js + Express + SQLite + JWT
│   ├── src/
│   │   ├── auth/     # JWT + bcrypt
│   │   ├── models/   # User, Transaction, Goal, RevokedToken
│   │   ├── services/ # TransactionService, GoalService
│   │   ├── routes/   # auth, transactions, categories, goals, agent, reports
│   │   ├── reports/  # Report_Engine
│   │   └── db/       # setup, migrations, seed
│   └── *.test.js     # 122 testes (jest + supertest + fast-check)
│
├── shared/           # Módulos JS puros — sem dependência de plataforma
│   ├── nlp/          # NLP_Engine (regex PT-BR) + Transaction_Classifier
│   ├── agent/        # Financial_Agent (regras pré-definidas)
│   └── __tests__/    # 73 testes PBT (fast-check)
│
├── frontend/
│   ├── web/          # React 18 + Tailwind CSS + Recharts + Vite
│   └── mobile/       # React Native + Expo 50
│
└── .kiro/specs/      # Documentação do projeto (requirements, design, tasks)
```

### Stack tecnológica

| Camada | Tecnologia |
|---|---|
| Backend API | Node.js 22 + Express 4 |
| Banco de dados | SQLite (sqlite3) |
| Autenticação | JWT (jsonwebtoken) + bcrypt |
| NLP | Regex customizado + dicionário PT-BR |
| Frontend Web | React 18 + Tailwind CSS + Recharts |
| Frontend Mobile | React Native + Expo 50 |
| Testes | Jest + Supertest + fast-check (PBT) |

---

## 🚀 Como executar o projeto

### Pré-requisitos
- Node.js >= 18.0.0
- npm >= 8.0.0

### 1. Clonar e instalar

```bash
git clone https://github.com/Gilvan751/finance-chat-app
cd finance-chat-app
```

### 2. Configurar o backend

```bash
cd backend
cp .env.example .env
# Edite o .env e defina um JWT_SECRET forte
npm install
npm run migrate
```

### 3. Iniciar o backend (Terminal 1)

```bash
cd backend
npm run dev
# Servidor rodando em http://localhost:3001
```

### 4. Iniciar o frontend web (Terminal 2)

```bash
cd frontend/web
npm install
npm run dev
# App disponível em http://localhost:5173
```

### 5. Iniciar o app mobile (Terminal 3 — opcional)

```bash
cd frontend/mobile
npm install
npx expo start
# Escaneie o QR code com o Expo Go no celular
```

### Variáveis de ambiente

| Variável | Descrição | Padrão |
|---|---|---|
| `PORT` | Porta do servidor | `3001` |
| `JWT_SECRET` | Chave secreta JWT | — obrigatório |
| `DB_PATH` | Caminho do banco SQLite | `./data/finance.db` |
| `NODE_ENV` | Ambiente | `development` |

---

## 🧪 Testes

O projeto possui **195 testes automatizados**, incluindo **Property-Based Testing (PBT)** com fast-check.

```bash
# Rodar todos os testes do backend
cd backend && npm test

# Rodar todos os testes dos módulos compartilhados
cd shared && npm test
```

### Cobertura de propriedades testadas

| Propriedade | Descrição |
|---|---|
| P1 | Qualquer token inválido recebe 401 |
| P2 | Erro de login não revela qual campo falhou |
| P3 | Logout invalida token (round-trip) |
| P4 | Senhas inválidas sempre retornam 400 |
| P5 | Formatos monetários equivalentes (R$X, X reais, R$ X,00) |
| P6 | Strings sem valor retornam `{ success: false }` |
| P9 | Descrições desconhecidas → categoria "Outros" |
| P10 | Aprendizado: categoria mais frequente prevalece |
| P11 | Normalização de texto é idempotente |
| P16 | Alerta de orçamento quando gastos ≥ 90% receitas |
| P18 | Agente retorna no máximo 3 dicas |
| P19 | Agente nunca retorna null ou undefined |
| P20 | Saldo = Receitas − Despesas (invariante matemático) |
| P24 | Valor negativo → 400; valor ≥ 0 → aceito |

---

## 🪞 Reflexão sobre o processo

### O que aprendi desenvolvendo com IA

Desenvolver este projeto com o auxílio do assistente de IA Kiro foi uma experiência que mudou minha forma de pensar sobre desenvolvimento de software.

**Sobre o processo Spec-first:**
Antes de escrever uma linha de código, a IA me guiou na criação de um documento de requisitos formal, um design técnico detalhado e uma lista de tarefas estruturada. Aprendi que **planejar antes de codar** não é perda de tempo — é o que faz o código fazer sentido. Cada decisão técnica tinha uma razão documentada.

**Sobre linguagem natural como interface:**
Implementar NLP em português com regex foi revelador. Percebi que a maioria das frases que as pessoas usam para descrever gastos seguem padrões previsíveis: verbo de ação + valor + descrição. Não precisamos de inteligência artificial generativa para entender "gastei 50 reais no almoço".

**Sobre Property-Based Testing:**
Foi o conceito mais novo para mim. Em vez de testar casos específicos, você descreve *propriedades* que devem ser verdadeiras para qualquer entrada. Por exemplo: "para qualquer mensagem sem valor monetário, o NLP deve retornar falha". O fast-check gerou centenas de casos de teste automaticamente e encontrou situações que eu nunca teria pensado em testar manualmente.

**Sobre a IA como ferramenta:**
A IA não "fez o projeto por mim". Ela foi uma ferramenta que acelerou a implementação, mas **todas as decisões de produto foram minhas**: qual problema resolver, para quem, quais funcionalidades priorizar, qual abordagem técnica adotar. A IA me ajudou a transformar essas decisões em código funcional de forma muito mais rápida do que eu conseguiria sozinho.

**O maior aprendizado:**
Saber comunicar claramente o que você quer é a habilidade mais importante quando se trabalha com IA. O PRD detalhado que escrevi no início foi o que determinou a qualidade do resultado final. *Lixo entra, lixo sai* — isso vale tanto para a IA quanto para qualquer equipe de desenvolvimento.

---

## 📄 Licença

MIT © 2026 — Gilvan

---

> *Desenvolvido com ❤️ e com auxílio do assistente de IA [Kiro](https://kiro.dev) — August 2026*
