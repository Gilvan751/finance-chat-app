/**
 * NLP_Engine — módulo principal de processamento de linguagem natural.
 *
 * Orquestra: normalizar → detectar intenção → extrair valor →
 *            extrair tipo → extrair descrição → delegar ao classificador.
 *
 * Requisitos cobertos:
 * - R2.1: extrair valor, tipo e descrição em até 500ms
 * - R2.2: reconhecer formatos monetários PT-BR
 * - R2.6: retornar falha quando valor não encontrado
 * - R2.7: identificar intenção de edição
 * - R2.8: processar mensagens com até 500 caracteres
 */

const { normalize } = require('./normalizer');
const { extractValue } = require('./valueExtractor');
const { detectIntent, detectTransactionType, extractDeadline } = require('./intentDetector');

const MAX_MESSAGE_LENGTH = 500;

/**
 * @typedef {Object} ParseResult
 * @property {boolean} success
 * @property {number} [cents] - Valor em centavos
 * @property {'despesa'|'receita'} [tipo]
 * @property {string} [descricao] - Descrição da transação
 * @property {string} [categoriaSugerida] - Categoria inferida pelo dicionário
 * @property {'registro'|'edicao'|'consulta_meta'|'consulta_relatorio'|'dica'|'criar_meta'|'desconhecida'} [intencao]
 * @property {string} [prazo] - Para metas: data no formato YYYY-MM-DD
 * @property {string} [erro] - Código de erro quando success=false
 */

/**
 * Extrai a descrição da mensagem removendo as partes identificadas
 * (valor monetário, palavras-chave de tipo, artigos).
 *
 * @param {string} text - Texto original
 * @param {string} [rawValue] - Trecho do valor encontrado para remover
 * @returns {string}
 */
function extractDescription(text, rawValue) {
  let desc = text;

  // Remover o valor monetário encontrado
  if (rawValue) {
    desc = desc.replace(rawValue, '');
  }

  // Remover padrões monetários residuais
  desc = desc
    .replace(/R\$\s*\d+(?:[.,]\d{1,2})?/gi, '')
    .replace(/\d+(?:[.,]\d{1,2})?\s*reais?/gi, '')
    .replace(/\d+(?:[.,]\d{1,2})?\s*real/gi, '');

  // Remover verbos de ação no início
  desc = desc
    .replace(/^(gastei|paguei|comprei|recebi|ganhei)\s+/i, '')
    .replace(/\s+(gastei|paguei|comprei|recebi|ganhei)\s+/i, ' ');

  // Remover preposições iniciais
  desc = desc.replace(/^(no|na|em|com|de|do|da|para|pelo|pela)\s+/i, '');

  // Colapsar espaços e remover bordas
  desc = desc.replace(/\s+/g, ' ').trim();

  return desc || text.trim();
}

/**
 * Analisa uma mensagem em linguagem natural e extrai entidades financeiras.
 *
 * @param {string} message - Mensagem do usuário
 * @param {Function} [classifyFn] - Função de classificação opcional (Transaction_Classifier)
 * @returns {ParseResult}
 */
function parse(message, classifyFn) {
  if (!message || typeof message !== 'string') {
    return { success: false, erro: 'VALUE_NOT_FOUND' };
  }

  // Requisito 2.8: processar apenas os primeiros 500 caracteres
  const truncated = message.slice(0, MAX_MESSAGE_LENGTH);

  // 1. Detectar intenção
  const intencao = detectIntent(truncated);

  // 2. Para intenções que não precisam de valor, retornar apenas a intenção
  if (intencao === 'consulta_meta' || intencao === 'consulta_relatorio' || intencao === 'dica') {
    return { success: true, intencao };
  }

  // 3. Para criação de meta
  if (intencao === 'criar_meta') {
    const valueResult = extractValue(normalize(truncated), truncated);
    const prazo = extractDeadline(truncated);

    if (!valueResult) {
      return { success: false, erro: 'VALUE_NOT_FOUND', intencao };
    }

    return {
      success: true,
      intencao,
      cents: valueResult.cents,
      prazo,
    };
  }

  // 4. Extrair valor monetário (obrigatório para registro e edição)
  const normalizedText = normalize(truncated);
  const valueResult = extractValue(normalizedText, truncated);

  if (!valueResult) {
    // Requisito 2.6: retornar falha quando valor não encontrado
    return { success: false, erro: 'VALUE_NOT_FOUND', intencao };
  }

  // 5. Detectar tipo (despesa/receita)
  const tipo = detectTransactionType(truncated) || 'despesa'; // padrão: despesa

  // 6. Extrair descrição
  const descricao = extractDescription(truncated, valueResult.raw);

  // 7. Classificar categoria (se função disponível)
  let categoriaSugerida = 'Outros';
  if (typeof classifyFn === 'function') {
    categoriaSugerida = classifyFn(descricao) || 'Outros';
  }

  return {
    success: true,
    intencao: intencao !== 'desconhecida' ? intencao : 'registro',
    cents: valueResult.cents,
    tipo,
    descricao,
    categoriaSugerida,
  };
}

module.exports = { parse, extractDescription };
