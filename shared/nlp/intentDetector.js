/**
 * Detector de intenção e tipo de transação para PT-BR.
 *
 * Requisito 2.1: extrair tipo (despesa/receita) da mensagem.
 * Requisito 2.7: detectar intenção de edição ("não, foram 60 reais").
 * Requisito 4.1: detectar criação de meta ("quero economizar ... até").
 */

/**
 * Padrões de intenção mapeados para suas chaves.
 * Avaliados em ordem — primeiro match vence.
 */
const INTENT_PATTERNS = [
  {
    intent: 'edicao',
    patterns: [
      /n[aã]o[,\s]+foram\s/i,
      /n[aã]o[,\s]+foi\s/i,
      /corrij[ao]\s/i,
      /muda\s+para\s/i,
      /era\s+na\s+verdade\s/i,
      /quero\s+corrigir\s/i,
    ],
  },
  {
    intent: 'consulta_meta',
    patterns: [
      /como\s+(est[aá][o]?|andam|ficaram)\s+(as\s+)?metas?/i,
      /qual\s+[ée]\s+o\s+progresso/i,
      /ver\s+(as\s+)?metas?/i,
      /minhas\s+metas?/i,
      /status\s+das?\s+metas?/i,
    ],
  },
  {
    intent: 'consulta_relatorio',
    patterns: [
      /mostre?\s+(o\s+)?relat[oó]rio/i,
      /resumo\s+(do\s+)?(m[eê]s|semana|ano)/i,
      /relat[oó]rio/i,
      /quanto\s+(gastei|recebi|ganhei)/i,
      /hist[oó]rico/i,
      /extrato/i,
    ],
  },
  {
    intent: 'dica',
    patterns: [
      /dica[s]?\s+de\s+economia/i,
      /como\s+(economizar|poupar)/i,
      /sugest[aã]o\s+financeira/i,
      /conselh[oa]\s+financeiro/i,
      /me\s+(d[eê]|d[aá])\s+dica/i,
    ],
  },
  {
    intent: 'criar_meta',
    patterns: [
      /quero\s+economizar\s.+at[eé]/i,
      /meta\s+de\s+economia/i,
      /poupar\s.+at[eé]/i,
      /guardar\s.+at[eé]/i,
      /juntar\s.+at[eé]/i,
    ],
  },
  {
    intent: 'registro',
    patterns: [
      // Despesas
      /gastei\s/i, /paguei\s/i, /comprei\s/i, /custou\s/i,
      /saiu\s/i, /devo\s/i, /consumi\s/i,
      // Receitas
      /recebi\s/i, /ganhei\s/i, /sal[aá]rio\s/i, /recebimento/i,
      /entrada\s+de\s/i, /pagaram\s/i,
    ],
  },
];

/**
 * Palavras-chave que indicam DESPESA.
 */
const EXPENSE_KEYWORDS = [
  'gastei', 'paguei', 'comprei', 'custou', 'custo', 'valor',
  'despesa', 'conta', 'fatura', 'boleto', 'debito', 'debitei',
  'saiu', 'sai', 'consumi', 'consumi', 'aluguel', 'pagar',
  'compra', 'gasto',
];

/**
 * Palavras-chave que indicam RECEITA.
 */
const INCOME_KEYWORDS = [
  'recebi', 'ganhei', 'salario', 'salário', 'recebimento',
  'entrada', 'pagaram', 'depósito', 'deposito', 'transferência',
  'transferencia', 'pix recebido', 'credito', 'crédito',
  'reembolso', 'renda', 'freelance', 'honorario',
];

/**
 * Detecta a intenção principal da mensagem.
 *
 * @param {string} text - Texto normalizado
 * @returns {'registro' | 'edicao' | 'consulta_meta' | 'consulta_relatorio' | 'dica' | 'criar_meta' | 'desconhecida'}
 */
function detectIntent(text) {
  if (!text || typeof text !== 'string') return 'desconhecida';

  for (const { intent, patterns } of INTENT_PATTERNS) {
    for (const pattern of patterns) {
      if (pattern.test(text)) return intent;
    }
  }

  return 'desconhecida';
}

/**
 * Detecta o tipo da transação: despesa ou receita.
 *
 * @param {string} text - Texto original ou normalizado
 * @returns {'despesa' | 'receita' | null}
 */
function detectTransactionType(text) {
  if (!text || typeof text !== 'string') return null;

  const lower = text.toLowerCase();

  // Remover acentos para comparação
  const noAccents = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  for (const keyword of INCOME_KEYWORDS) {
    const kw = keyword.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (noAccents.includes(kw)) return 'receita';
  }

  for (const keyword of EXPENSE_KEYWORDS) {
    const kw = keyword.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (noAccents.includes(kw)) return 'despesa';
  }

  return null;
}

/**
 * Extrai prazo de uma mensagem de criação de meta.
 * Ex: "até o fim do mês", "até dezembro", "até 31/12"
 *
 * @param {string} text
 * @returns {string | null} data no formato YYYY-MM-DD ou null
 */
function extractDeadline(text) {
  if (!text) return null;

  const hoje = new Date();
  const lower = text.toLowerCase();

  // "até o fim do mês" ou "até o final do mês"
  if (/at[eé]\s+o\s+(fim|final)\s+do\s+m[eê]s/.test(lower)) {
    const lastDay = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
    return lastDay.toISOString().split('T')[0];
  }

  // "até o fim do ano"
  if (/at[eé]\s+o\s+(fim|final)\s+do\s+ano/.test(lower)) {
    return `${hoje.getFullYear()}-12-31`;
  }

  // "até DD/MM" ou "até DD/MM/YYYY"
  const dateMatch = lower.match(/at[eé]\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/);
  if (dateMatch) {
    const dia = parseInt(dateMatch[1]);
    const mes = parseInt(dateMatch[2]) - 1;
    const ano = dateMatch[3] ? parseInt(dateMatch[3]) : hoje.getFullYear();
    const d = new Date(ano, mes, dia);
    if (!isNaN(d.getTime())) {
      return d.toISOString().split('T')[0];
    }
  }

  // Meses por nome
  const MESES = {
    janeiro: 0, fevereiro: 1, marco: 2, março: 2,
    abril: 3, maio: 4, junho: 5, julho: 6,
    agosto: 7, setembro: 8, outubro: 9, novembro: 10, dezembro: 11,
  };
  for (const [nome, idx] of Object.entries(MESES)) {
    if (lower.includes(`até ${nome}`) || lower.includes(`ate ${nome}`)) {
      const d = new Date(hoje.getFullYear(), idx + 1, 0); // último dia do mês
      return d.toISOString().split('T')[0];
    }
  }

  return null;
}

module.exports = { detectIntent, detectTransactionType, extractDeadline, EXPENSE_KEYWORDS, INCOME_KEYWORDS };
