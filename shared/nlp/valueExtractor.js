/**
 * Extrator de valores monetários em PT-BR.
 *
 * Requisito 2.2: reconhecer formatos "R$ 50,00", "50 reais",
 * "cinquenta reais", "R$50" e variações.
 *
 * Retorna valor em centavos (integer) para evitar imprecisão de ponto flutuante.
 */

/** Mapa de números por extenso PT-BR → valor numérico */
const NUMEROS_EXTENSO = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4,
  cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14,
  quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60,
  setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100,
  duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300,
  quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500,
  seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700,
  oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
  mil: 1000,
};

/**
 * Converte uma string de valor monetário para centavos.
 * Ex: "50,00" → 5000, "50.50" → 5050, "50" → 5000
 *
 * @param {string} str
 * @returns {number} valor em centavos
 */
function parseToCents(str) {
  // Normalizar: trocar vírgula decimal por ponto
  const normalized = str.replace(',', '.');
  const value = parseFloat(normalized);
  if (isNaN(value)) return null;
  return Math.round(value * 100);
}

/**
 * Padrões de regex para extração monetária.
 * Ordem de prioridade: mais específico primeiro.
 */
const MONEY_PATTERNS = [
  // "R$ 50,00" ou "R$50" ou "R$ 50.00"
  /R\$\s*(\d+(?:[.,]\d{1,2})?)/i,
  // "50 reais" ou "50,50 reais" ou "50.50 reais"
  /(\d+(?:[.,]\d{1,2})?)\s*reais/i,
  // "50 real"
  /(\d+(?:[.,]\d{1,2})?)\s*real/i,
];

/**
 * Tenta extrair valor monetário de uma string em texto livre.
 *
 * @param {string} text - Texto normalizado (sem acentos, minúsculas)
 * @param {string} originalText - Texto original (para extenso)
 * @returns {{ cents: number, raw: string } | null}
 */
function extractValue(text, originalText) {
  const searchText = originalText || text;

  // 1. Tentar padrões numéricos (R$, reais, real)
  for (const pattern of MONEY_PATTERNS) {
    const match = searchText.match(pattern);
    if (match) {
      const cents = parseToCents(match[1]);
      if (cents !== null) {
        return { cents, raw: match[0] };
      }
    }
  }

  // 2. Tentar números por extenso
  const lowerText = text.toLowerCase();
  const tokens = lowerText.split(/\s+/);

  // Procurar por padrão "[número] reais" com extenso
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (NUMEROS_EXTENSO.hasOwnProperty(token)) {
      // Verificar se o próximo token (ou próximos) indicam moeda
      const remaining = tokens.slice(i + 1).join(' ');
      if (/^(e\s+)?(reais|real|r\$)/.test(remaining)) {
        return { cents: NUMEROS_EXTENSO[token] * 100, raw: token };
      }
      // Verificar composição: "vinte e cinco reais"
      if (tokens[i + 1] === 'e' && NUMEROS_EXTENSO.hasOwnProperty(tokens[i + 2])) {
        const combined = tokens.slice(i + 3).join(' ');
        if (/^(reais|real|r\$)/.test(combined)) {
          const total = NUMEROS_EXTENSO[token] + NUMEROS_EXTENSO[tokens[i + 2]];
          return { cents: total * 100, raw: `${token} e ${tokens[i + 2]}` };
        }
      }
    }
  }

  return null;
}

module.exports = { extractValue, parseToCents, NUMEROS_EXTENSO };
