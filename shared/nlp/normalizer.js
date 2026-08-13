/**
 * Normalizador de texto para PT-BR.
 *
 * Requisito 3.6: normalizar descrições removendo acentos,
 * convertendo para minúsculas e eliminando stopwords em português.
 *
 * Property 11: normalize(normalize(s)) === normalize(s) — idempotência garantida.
 */

/** Stopwords PT-BR mais comuns */
const STOPWORDS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'no', 'na', 'nos', 'nas',
  'em', 'um', 'uma', 'uns', 'umas', 'o', 'a', 'os', 'as',
  'e', 'é', 'ao', 'aos', 'à', 'às', 'pelo', 'pela', 'pelos', 'pelas',
  'com', 'por', 'para', 'num', 'numa', 'se', 'que', 'ou', 'mas',
  'isso', 'este', 'esta', 'esse', 'essa', 'meu', 'minha', 'seu', 'sua',
  'foi', 'era', 'ser', 'ter', 'tem', 'fui', 'vai',
]);

/**
 * Remove acentos de uma string usando normalização Unicode NFD.
 *
 * @param {string} str
 * @returns {string}
 */
function removeAccents(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Normaliza um texto para comparação:
 * 1. Converte para minúsculas
 * 2. Remove acentos
 * 3. Remove caracteres especiais (mantém letras, dígitos e espaços)
 * 4. Remove stopwords PT-BR
 * 5. Colapsa espaços múltiplos
 * 6. Remove espaços nas bordas
 *
 * Idempotente: normalize(normalize(s)) === normalize(s)
 *
 * @param {string} text
 * @returns {string}
 */
function normalize(text) {
  if (!text || typeof text !== 'string') return '';

  return removeAccents(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')          // caracteres especiais → espaço
    .split(/\s+/)
    .filter(token => token.length > 0 && !STOPWORDS.has(token))
    .join(' ')
    .trim();
}

module.exports = { normalize, removeAccents, STOPWORDS };
