/**
 * Transaction_Classifier — classificação automática de transações.
 *
 * Requisitos cobertos:
 * - R3.1: dicionário com 9 categorias mínimas
 * - R3.2: fallback para "Outros" quando não há correspondência
 * - R3.5: categoria mais frequente do histórico do usuário prevalece
 * - R3.6: normalização de descrição antes de comparar
 *
 * Property 9: fallback para "Outros"
 * Property 10: aprendizado — categoria mais frequente vence
 * Property 11: normalização idempotente (herdada do normalizer)
 */

const { normalize } = require('./normalizer');
const { CATEGORY_DICT, getCategoryNames } = require('./categoryDict');

/**
 * Constrói um mapa de histórico de aprendizado a partir das linhas do banco.
 *
 * Cada linha deve ter: { desc_normalizada, nome (categoria), frequencia }
 *
 * @param {Array<{desc_normalizada: string, nome: string, frequencia: number}>} rows
 * @returns {Map<string, string>} descNormalizada → categoria mais frequente
 */
function buildHistory(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return new Map();

  // Agrupar por descrição normalizada e encontrar categoria mais frequente
  const groups = new Map();

  for (const row of rows) {
    const key = row.desc_normalizada;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push({ nome: row.nome, frequencia: row.frequencia || 1 });
  }

  const result = new Map();
  for (const [key, entries] of groups) {
    // Categoria com maior frequência (Property 10)
    const best = entries.reduce((a, b) => (b.frequencia > a.frequencia ? b : a));
    result.set(key, best.nome);
  }

  return result;
}

/**
 * Classifica uma transação em uma categoria com base na descrição.
 *
 * Algoritmo:
 * 1. Normalizar a descrição
 * 2. Verificar histórico do usuário — categoria mais frequente prevalece
 * 3. Varredura token-a-token contra CATEGORY_DICT
 * 4. Fallback: "Outros"
 *
 * @param {string} descricao - Descrição original da transação
 * @param {Map<string, string>} [userHistory] - Mapa de aprendizado do usuário
 * @returns {string} Nome da categoria
 */
function classify(descricao, userHistory) {
  if (!descricao || typeof descricao !== 'string') return 'Outros';

  const normalized = normalize(descricao);

  // 1. Verificar histórico do usuário (Requisito 3.4, 3.5 — Property 10)
  if (userHistory instanceof Map && userHistory.size > 0) {
    if (userHistory.has(normalized)) {
      return userHistory.get(normalized);
    }

    // Verificar correspondência parcial (tokens da descrição vs. chaves do histórico)
    const tokens = normalized.split(' ').filter(Boolean);
    for (const token of tokens) {
      if (userHistory.has(token)) {
        return userHistory.get(token);
      }
    }
  }

  // 2. Varredura token-a-token contra CATEGORY_DICT (exceto Outros)
  const tokens = normalized.split(' ').filter(Boolean);
  const categories = getCategoryNames().filter(c => c !== 'Outros');

  for (const category of categories) {
    const dictTokens = CATEGORY_DICT[category];
    for (const token of tokens) {
      if (dictTokens.includes(token)) {
        return category;
      }
    }
  }

  // 3. Tentativa de substring — token da descrição contido em token do dicionário
  for (const category of categories) {
    const dictTokens = CATEGORY_DICT[category];
    for (const descToken of tokens) {
      if (descToken.length >= 4) { // evitar falsos positivos com palavras curtas
        for (const dictToken of dictTokens) {
          if (dictToken.includes(descToken) || descToken.includes(dictToken)) {
            return category;
          }
        }
      }
    }
  }

  // 4. Fallback (Requisito 3.2 — Property 9)
  return 'Outros';
}

module.exports = { classify, buildHistory };
