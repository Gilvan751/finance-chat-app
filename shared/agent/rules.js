/**
 * Regras do Agente Financeiro — avaliadas em ordem de prioridade.
 *
 * Requisitos cobertos:
 * - R5.1: analisar transações dos últimos 30 dias
 * - R5.2: alta frequência de gastos em Alimentação
 * - R5.3: gastos >= 90% das receitas (incluindo ambos = 0)
 * - R5.4: crescimento de categoria > 20% vs mês anterior
 * - R5.8: menos de 5 transações → orientar usuário
 */

/**
 * R1 — Alerta de orçamento.
 * Dispara quando gastos >= 90% das receitas do mês corrente.
 * Inclui o caso em que ambos são zero (Requisito 5.3).
 *
 * @param {Object[]} transacoesMes - Transações do mês corrente
 * @returns {{ tipo: string, mensagem: string } | null}
 */
function ruleAlertaOrcamento(transacoesMes) {
  const totalReceitas = transacoesMes
    .filter(t => t.tipo === 'receita')
    .reduce((sum, t) => sum + t.valor, 0);

  const totalGastos = transacoesMes
    .filter(t => t.tipo === 'despesa')
    .reduce((sum, t) => sum + t.valor, 0);

  // Inclui caso em que ambos são zero (0 >= 0.9 * 0)
  if (totalGastos >= 0.9 * totalReceitas) {
    const percentual = totalReceitas > 0
      ? Math.round((totalGastos / totalReceitas) * 100)
      : 100;
    return {
      tipo: 'alerta',
      mensagem: `⚠️ Seus gastos estão em ${percentual}% da sua renda este mês. Considere reduzir despesas para manter equilíbrio financeiro.`,
    };
  }
  return null;
}

/**
 * R2 — Dica de Alimentação por alta frequência.
 * Dispara quando há 5+ transações em Alimentação em 7 dias consecutivos
 * com valor médio > R$30,00 (3000 centavos).
 *
 * @param {Object[]} transacoes30dias - Transações dos últimos 30 dias
 * @returns {{ tipo: string, mensagem: string } | null}
 */
function ruleDicaAlimentacao(transacoes30dias) {
  const alimentacao = transacoes30dias.filter(t =>
    t.tipo === 'despesa' &&
    t.categoria_nome === 'Alimentação'
  );

  if (alimentacao.length < 5) return null;

  // Verificar se há 7 dias consecutivos com 5+ transações
  // Agrupar por data
  const porData = {};
  for (const t of alimentacao) {
    const dia = t.data;
    if (!porData[dia]) porData[dia] = [];
    porData[dia].push(t);
  }

  const datas = Object.keys(porData).sort();

  // Janela deslizante de 7 dias
  for (let i = 0; i < datas.length; i++) {
    const inicio = new Date(datas[i]);
    const fim = new Date(inicio);
    fim.setDate(fim.getDate() + 6);

    const naJanela = alimentacao.filter(t => {
      const d = new Date(t.data);
      return d >= inicio && d <= fim;
    });

    if (naJanela.length >= 5) {
      const media = naJanela.reduce((s, t) => s + t.valor, 0) / naJanela.length;
      if (media > 3000) { // > R$30,00
        const mediaReais = (media / 100).toFixed(2);
        return {
          tipo: 'economia',
          categoria: 'Alimentação',
          mensagem: `🍽️ Você fez ${naJanela.length} gastos em Alimentação em 7 dias, com média de R$${mediaReais}. Que tal preparar refeições em casa para economizar?`,
        };
      }
    }
  }

  return null;
}

/**
 * R3 — Crescimento de categoria.
 * Dispara quando uma categoria cresceu > 20% vs mês anterior.
 *
 * @param {Object[]} transacoesMesAtual - Transações do mês corrente
 * @param {Object[]} transacoesMesAnterior - Transações do mês anterior
 * @returns {{ tipo: string, mensagem: string } | null}
 */
function ruleCrescimentoCategoria(transacoesMesAtual, transacoesMesAnterior) {
  // Somar despesas por categoria no mês atual
  const atual = {};
  for (const t of transacoesMesAtual.filter(t => t.tipo === 'despesa')) {
    const cat = t.categoria_nome || 'Outros';
    atual[cat] = (atual[cat] || 0) + t.valor;
  }

  // Somar despesas por categoria no mês anterior
  const anterior = {};
  for (const t of transacoesMesAnterior.filter(t => t.tipo === 'despesa')) {
    const cat = t.categoria_nome || 'Outros';
    anterior[cat] = (anterior[cat] || 0) + t.valor;
  }

  // Encontrar categoria com maior crescimento
  let maiorCrescimento = 0;
  let categoriaCresceu = null;

  for (const [cat, valorAtual] of Object.entries(atual)) {
    const valorAnterior = anterior[cat] || 0;
    if (valorAnterior > 0) {
      const crescimento = ((valorAtual - valorAnterior) / valorAnterior) * 100;
      if (crescimento > 20 && crescimento > maiorCrescimento) {
        maiorCrescimento = crescimento;
        categoriaCresceu = cat;
      }
    }
  }

  if (categoriaCresceu) {
    return {
      tipo: 'destaque',
      categoria: categoriaCresceu,
      mensagem: `📈 Seus gastos com ${categoriaCresceu} cresceram ${Math.round(maiorCrescimento)}% em relação ao mês passado. Fique atento a esse aumento!`,
    };
  }

  return null;
}

/**
 * R4 — Poucos dados.
 * Retorna orientação quando o usuário tem menos de 5 transações.
 *
 * @param {number} totalTransacoes
 * @returns {{ tipo: string, mensagem: string } | null}
 */
function rulePoucosDados(totalTransacoes) {
  if (totalTransacoes < 5) {
    return {
      tipo: 'orientacao',
      mensagem: `💡 Você ainda tem poucos registros (${totalTransacoes}). Registre mais transações para receber dicas personalizadas!`,
    };
  }
  return null;
}

module.exports = {
  ruleAlertaOrcamento,
  ruleDicaAlimentacao,
  ruleCrescimentoCategoria,
  rulePoucosDados,
};
