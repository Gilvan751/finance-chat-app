/**
 * Financial_Agent — módulo principal de análise e geração de dicas.
 *
 * Módulo JS puro compartilhado entre web e mobile. Sem chamadas HTTP externas.
 *
 * Requisitos cobertos:
 * - R5.1: analisar transações dos últimos 30 dias
 * - R5.5: máximo 3 dicas por sessão — para exatamente ao atingir 3
 * - R5.6: retornar dicas relevantes ou mensagem de ausência
 * - R5.7: operar exclusivamente com dados locais
 * - R5.8: orientar se menos de 5 transações
 *
 * Property 18: analyze() retorna no máximo 3 itens
 * Property 19: analyze() nunca retorna null ou undefined
 */

const {
  ruleAlertaOrcamento,
  ruleDicaAlimentacao,
  ruleCrescimentoCategoria,
  rulePoucosDados,
} = require('./rules');

const MAX_DICAS = 3;

/**
 * Analisa as transações do usuário e retorna dicas personalizadas.
 * Avalia regras em ordem de prioridade, parando ao atingir MAX_DICAS.
 *
 * @param {Object[]} transacoes30dias - Transações dos últimos 30 dias (com campo categoria_nome)
 * @param {Object[]} [transacoesMesAnterior=[]] - Transações do mês anterior (para comparação)
 * @returns {Array<{ tipo: string, mensagem: string, categoria?: string }>}
 */
function analyze(transacoes30dias, transacoesMesAnterior = []) {
  // Property 19: sempre retornar array, nunca null/undefined
  if (!Array.isArray(transacoes30dias)) {
    return [{
      tipo: 'orientacao',
      mensagem: '💡 Registre suas transações para receber dicas personalizadas!',
    }];
  }

  const dicas = [];

  // R4 — Poucos dados (retorna imediatamente, sem avaliar outras regras)
  const poucosDados = rulePoucosDados(transacoes30dias.length);
  if (poucosDados) {
    return [poucosDados]; // Property 19: nunca vazio quando há orientação
  }

  // Separar transações do mês corrente
  const hoje = new Date();
  const mesAtual = hoje.toISOString().slice(0, 7); // "YYYY-MM"
  const transacoesMesAtual = transacoes30dias.filter(t => t.data && t.data.startsWith(mesAtual));

  // R1 — Alerta de orçamento (maior prioridade)
  if (dicas.length < MAX_DICAS) {
    const alerta = ruleAlertaOrcamento(transacoesMesAtual);
    if (alerta) dicas.push(alerta);
  }

  // R2 — Alta frequência Alimentação
  if (dicas.length < MAX_DICAS) {
    const dicaAlim = ruleDicaAlimentacao(transacoes30dias);
    if (dicaAlim) dicas.push(dicaAlim);
  }

  // R3 — Crescimento de categoria
  if (dicas.length < MAX_DICAS) {
    const dicaCrescimento = ruleCrescimentoCategoria(transacoesMesAtual, transacoesMesAnterior);
    if (dicaCrescimento) dicas.push(dicaCrescimento);
  }

  // Se nenhuma regra disparou, retornar mensagem padrão (Property 19)
  if (dicas.length === 0) {
    return [{
      tipo: 'neutro',
      mensagem: '✅ Suas finanças estão em ordem! Continue registrando para receber dicas personalizadas.',
    }];
  }

  // Property 18: garantia de máximo 3 dicas
  return dicas.slice(0, MAX_DICAS);
}

module.exports = { analyze };
