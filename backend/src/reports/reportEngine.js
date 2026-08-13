/**
 * Report_Engine — cálculos de relatórios financeiros.
 *
 * Requisitos cobertos:
 * - R6.1: resumo mensal, gastos por categoria, evolução de saldo
 * - R6.4: filtro por intervalo de datas
 * - R6.5: exportação CSV
 * - R6.6: retornar zeros quando sem transações
 * - R6.7: apenas dados locais, sem chamadas externas
 *
 * Property 20: invariante matemático (saldo = receitas - despesas)
 * Property 21: filtragem respeita intervalo de datas
 * Property 22: CSV contém header + campos obrigatórios
 */

/**
 * Calcula resumo mensal: total receitas, total despesas, saldo.
 * Satisfaz: saldo = totalReceitas - totalDespesas (Property 20).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {string} mes - Formato "YYYY-MM"
 * @returns {Promise<{ mes, totalReceitas, totalDespesas, saldo }>}
 */
async function getMonthlySummary(db, userId, mes) {
  const inicio = `${mes}-01`;
  // Último dia do mês
  const [ano, m] = mes.split('-').map(Number);
  const fim = new Date(ano, m, 0).toISOString().split('T')[0];

  const rows = await _queryTransactions(db, userId, inicio, fim);

  const totalReceitas = rows
    .filter(t => t.tipo === 'receita')
    .reduce((s, t) => s + t.valor, 0);

  const totalDespesas = rows
    .filter(t => t.tipo === 'despesa')
    .reduce((s, t) => s + t.valor, 0);

  // Invariante: saldo = receitas - despesas (Property 20)
  return {
    mes,
    totalReceitas,
    totalDespesas,
    saldo: totalReceitas - totalDespesas,
  };
}

/**
 * Calcula evolução de saldo dos últimos N meses.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {number} [meses=6]
 * @returns {Promise<Array<{ mes, totalReceitas, totalDespesas, saldo }>>}
 */
async function getBalanceEvolution(db, userId, meses = 6) {
  const hoje = new Date();
  const result = [];

  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const mes = d.toISOString().slice(0, 7);
    const summary = await getMonthlySummary(db, userId, mes);
    result.push(summary);
  }

  return result;
}

/**
 * Calcula gastos por categoria em um período.
 * sum(gastos_por_categoria) = totalDespesas (Property 20).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {string} inicio - "YYYY-MM-DD"
 * @param {string} fim    - "YYYY-MM-DD"
 * @returns {Promise<Array<{ categoria, total, percentual }>>}
 */
async function getCategoryBreakdown(db, userId, inicio, fim) {
  const rows = await _queryTransactions(db, userId, inicio, fim);

  const despesas = rows.filter(t => t.tipo === 'despesa');
  const totalDespesas = despesas.reduce((s, t) => s + t.valor, 0);

  // Agrupar por categoria
  const grupos = {};
  for (const t of despesas) {
    const cat = t.categoria_nome || 'Outros';
    grupos[cat] = (grupos[cat] || 0) + t.valor;
  }

  return Object.entries(grupos).map(([categoria, total]) => ({
    categoria,
    total,
    percentual: totalDespesas > 0 ? Math.round((total / totalDespesas) * 100) : 0,
  }));
}

/**
 * Exporta transações de um período no formato CSV.
 * Campos: data, descrição, categoria, tipo, valor (em reais).
 *
 * Property 22: header + N linhas com 5 campos obrigatórios.
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {string} inicio - "YYYY-MM-DD"
 * @param {string} fim    - "YYYY-MM-DD"
 * @returns {Promise<string>} Conteúdo CSV
 */
async function exportCSV(db, userId, inicio, fim) {
  const rows = await _queryTransactions(db, userId, inicio, fim);

  // Header obrigatório
  const lines = ['data,descricao,categoria,tipo,valor'];

  for (const t of rows) {
    const valor = (t.valor / 100).toFixed(2);
    // Escapar vírgulas e aspas na descrição e categoria
    const desc = `"${(t.descricao || '').replace(/"/g, '""')}"`;
    const cat  = `"${(t.categoria_nome || 'Outros').replace(/"/g, '""')}"`;
    lines.push(`${t.data},${desc},${cat},${t.tipo},${valor}`);
  }

  return lines.join('\n');
}

/**
 * Query interna de transações com filtro de datas (Property 21).
 * Apenas dados locais — sem chamadas externas (R6.7).
 *
 * @param {sqlite3.Database} db
 * @param {number} userId
 * @param {string} inicio
 * @param {string} fim
 * @returns {Promise<Object[]>}
 */
async function _queryTransactions(db, userId, inicio, fim) {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT t.id, t.tipo, t.valor, t.descricao, t.data,
              c.nome as categoria_nome
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = ?
         AND t.data >= ?
         AND t.data <= ?
       ORDER BY t.data ASC`,
      [userId, inicio, fim],
      (err, rows) => {
        if (err) return reject(err);
        resolve(rows || []);
      }
    );
  });
}

module.exports = {
  getMonthlySummary,
  getBalanceEvolution,
  getCategoryBreakdown,
  exportCSV,
};
