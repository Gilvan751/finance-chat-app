# Finance Chat App

Aplicativo multiplataforma de organização de finanças pessoais com interface conversacional em linguagem natural.

## Estrutura do Projeto

```
finance-chat-app/
├── backend/          # API Node.js + Express + SQLite
├── shared/           # Módulos JS compartilhados (NLP + Agente Financeiro)
├── frontend/
│   ├── web/          # React + Tailwind CSS
│   └── mobile/       # React Native + Expo
└── .kiro/            # Specs e configurações do projeto
```

## Pré-requisitos

- Node.js >= 18.0.0
- npm >= 8.0.0
- Expo CLI (para o mobile): `npm install -g expo-cli`

## Instalação

Na raiz do projeto, instale todas as dependências de todos os workspaces:

```bash
npm install
```

## Executando o projeto

### Backend (API)

```bash
npm run dev:backend
```

O servidor inicia na porta definida em `backend/.env` (padrão: `3001`).

### Frontend Web

```bash
npm run dev:web
```

Acesse em `http://localhost:5173`.

### Frontend Mobile

```bash
cd frontend/mobile
npx expo start
```

Escaneie o QR code com o aplicativo Expo Go no seu dispositivo.

## Testes

Rodar todos os testes:

```bash
npm test
```

Rodar apenas os testes do backend:

```bash
npm run test:backend
```

Rodar apenas os testes dos módulos compartilhados:

```bash
npm run test:shared
```

## Variáveis de ambiente

Copie o arquivo de exemplo e configure:

```bash
cp backend/.env.example backend/.env
```

| Variável | Descrição | Padrão |
|---|---|---|
| `PORT` | Porta do servidor Express | `3001` |
| `JWT_SECRET` | Chave secreta para assinar tokens JWT | — (obrigatório) |
| `DB_PATH` | Caminho do arquivo SQLite | `./data/finance.db` |
| `NODE_ENV` | Ambiente de execução | `development` |

## Arquitetura

- **NLP local**: Processamento de linguagem natural via regex e dicionário PT-BR, sem APIs externas
- **Agente Financeiro**: Regras pré-definidas offline para dicas personalizadas
- **Módulos compartilhados**: `NLP_Engine` e `Financial_Agent` em `shared/`, importados por web e mobile
- **Armazenamento**: SQLite local via `better-sqlite3`
- **Autenticação**: JWT com revogação via tabela de tokens no banco
