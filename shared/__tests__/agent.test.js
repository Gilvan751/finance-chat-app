/**
 * Testes PBT do Financial_Agent.
 *
 * Propriedades cobertas:
 * - Property 16: alerta de orçamento quando gastos >= 90% receitas (incluindo ambos = 0)
 * - Property 17: dica de Alimentação para 5+ transações em 7 dias com média > R$30
 * - Property 18: analyze() retorna no máximo 3 itens
 * - Property 19: analyze() nunca retorna null ou undefined
 */

const fc = require('fast-check');
const { describe, it, expect } = require('@jest/globals');

const { analyze } = require('../agent/index');
const {
  ruleAlertaOrcamento,
  ruleDicaAlimentacao,
  ruleCrescimentoCategoria,
  rulePoucosDados,
} = require('../agent/rules');

// Helper: criar transação fake
function makeTx(tipo, valor, categoria = 'Outros', data = '2026-08-01') {
  return { tipo, valor, categoria_nome: categoria, data, id: Math.random() };
}

// Data no mês corrente para os testes
const hoje = new Date();
const mesAtual = hoje.toISOString().slice(0, 7);
const dataHoje = hoje.toISOString().split('T')[0];

describe('ruleAlertaOrcamento', () => {
  it('deve disparar quando gastos >= 90% das receitas', () => {
    const txs = [
      makeTx('receita', 100000, 'Salário', `${mesAtual}-01`),
      makeTx('despesa', 95000, 'Outros', `${mesAtual}-05`),
    ];
    expect(ruleAlertaOrcamento(txs)).not.toBeNull();
  });

  it('deve disparar quando ambos são zero (Requisito 5.3)', () => {
    expect(ruleAlertaOrcamento([])).not.toBeNull();
  });

  it('não deve disparar quando gastos < 90% das receitas', () => {
    const txs = [
      makeTx('receita', 100000, 'Salário', `${mesAtual}-01`),
      makeTx('despesa', 50000, 'Outros', `${mesAtual}-05`),
    ];
    expect(ruleAlertaOrcamento(txs)).toBeNull();
  });
});

describe('ruleDicaAlimentacao', () => {
  it('deve disparar com 5+ transações Alimentação em 7 dias com média > R$30', () => {
    const txs = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(hoje);
      d.setDate(d.getDate() - i);
      return makeTx('despesa', 5000, 'Alimentação', d.toISOString().split('T')[0]);
    });
    expect(ruleDicaAlimentacao(txs)).not.toBeNull();
  });

  it('não deve disparar com menos de 5 transações', () => {
    const txs = [makeTx('despesa', 5000, 'Alimentação', dataHoje)];
    expect(ruleDicaAlimentacao(txs)).toBeNull();
  });

  it('não deve disparar com média <= R$30,00', () => {
    const txs = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(hoje);
      d.setDate(d.getDate() - i);
      return makeTx('despesa', 1000, 'Alimentação', d.toISOString().split('T')[0]); // R$10
    });
    expect(ruleDicaAlimentacao(txs)).toBeNull();
  });
});

describe('ruleCrescimentoCategoria', () => {
  it('deve disparar com crescimento > 20%', () => {
    const atual = [makeTx('despesa', 12000, 'Lazer', `${mesAtual}-01`)];
    const anterior = [makeTx('despesa', 5000, 'Lazer', '2026-07-01')];
    expect(ruleCrescimentoCategoria(atual, anterior)).not.toBeNull();
  });

  it('não deve disparar com crescimento <= 20%', () => {
    const atual = [makeTx('despesa', 6000, 'Lazer', `${mesAtual}-01`)];
    const anterior = [makeTx('despesa', 5000, 'Lazer', '2026-07-01')];
    expect(ruleCrescimentoCategoria(atual, anterior)).toBeNull();
  });

  it('não deve disparar quando não há dados anteriores', () => {
    const atual = [makeTx('despesa', 10000, 'Lazer', `${mesAtual}-01`)];
    expect(ruleCrescimentoCategoria(atual, [])).toBeNull();
  });
});

describe('rulePoucosDados', () => {
  it('deve disparar com menos de 5 transações', () => {
    expect(rulePoucosDados(0)).not.toBeNull();
    expect(rulePoucosDados(4)).not.toBeNull();
  });

  it('não deve disparar com 5 ou mais transações', () => {
    expect(rulePoucosDados(5)).toBeNull();
    expect(rulePoucosDados(100)).toBeNull();
  });
});

describe('analyze()', () => {
  it('deve retornar orientação de poucos dados quando < 5 transações', () => {
    const result = analyze([makeTx('despesa', 1000)]);
    expect(result).toHaveLength(1);
    expect(result[0].tipo).toBe('orientacao');
  });

  it('deve retornar mensagem neutra quando nenhuma regra dispara', () => {
    // 10 transações com gastos < 90% das receitas e sem padrão específico
    const txs = [
      ...Array.from({ length: 5 }, () => makeTx('receita', 50000, 'Salário', `${mesAtual}-01`)),
      ...Array.from({ length: 5 }, () => makeTx('despesa', 1000, 'Outros', `${mesAtual}-10`)),
    ];
    const result = analyze(txs);
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
  });

  it('deve retornar array vazio nunca — sempre ao menos um item', () => {
    const result = analyze([]);
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
  });

  // Feature: finance-chat-app, Property 16: alerta de orçamento para gastos >= 90% receitas
  it('[PBT] Property 16: alerta disparado quando gastos >= 90% receitas (incluindo zeros)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),
        fc.integer({ min: 0, max: 100000 }),
        (receita, despesa) => {
          // Só testar caso onde despesa >= 90% da receita
          if (despesa < 0.9 * receita) return true;

          const txs = [
            ...Array.from({ length: 5 }, () => makeTx('receita', receita, 'Salário', `${mesAtual}-01`)),
            ...Array.from({ length: 5 }, () => makeTx('despesa', despesa, 'Outros', `${mesAtual}-10`)),
          ];
          const result = analyze(txs);
          return result.some(d => d.tipo === 'alerta');
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: finance-chat-app, Property 17: dica Alimentação para 5+ tx em 7 dias com média > R$30
  it('[PBT] Property 17: dica Alimentação dispara com 5+ tx em 7 dias, média > R$30', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 5, max: 10 }),      // quantidade de transações
        fc.integer({ min: 3100, max: 10000 }), // valor > R$31 cada
        (quantidade, valor) => {
          // Criar transações de Alimentação em dias consecutivos
          const txs = Array.from({ length: quantidade }, (_, i) => {
            const d = new Date(hoje);
            d.setDate(d.getDate() - i);
            return makeTx('despesa', valor, 'Alimentação', d.toISOString().split('T')[0]);
          });

          // Adicionar receita para não disparar alerta de orçamento antes
          txs.push(...Array.from({ length: 5 }, () =>
            makeTx('receita', 1000000, 'Salário', `${mesAtual}-01`)
          ));

          const result = analyze(txs);
          return result.some(d => d.tipo === 'economia' && d.categoria === 'Alimentação');
        }
      ),
      { numRuns: 50 }
    );
  });

  // Feature: finance-chat-app, Property 18: máximo 3 dicas por análise
  it('[PBT] Property 18: analyze() retorna no máximo 3 itens', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            tipo: fc.constantFrom('despesa', 'receita'),
            valor: fc.integer({ min: 0, max: 100000 }),
            categoria_nome: fc.constantFrom('Alimentação', 'Transporte', 'Lazer', 'Salário', 'Outros'),
            data: fc.constant(dataHoje),
          }),
          { minLength: 0, maxLength: 50 }
        ),
        (txs) => {
          const result = analyze(txs);
          return result.length <= 3;
        }
      ),
      { numRuns: 200 }
    );
  });

  // Feature: finance-chat-app, Property 19: analyze() nunca retorna null ou undefined
  it('[PBT] Property 19: analyze() nunca retorna null, undefined ou array vazio', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(null),
          fc.constant(undefined),
          fc.constant([]),
          fc.array(
            fc.record({
              tipo: fc.constantFrom('despesa', 'receita'),
              valor: fc.integer({ min: 0, max: 100000 }),
              categoria_nome: fc.constantFrom('Alimentação', 'Transporte', 'Outros'),
              data: fc.constant(dataHoje),
            }),
            { minLength: 0, maxLength: 20 }
          )
        ),
        (input) => {
          const result = analyze(input);
          return (
            result !== null &&
            result !== undefined &&
            Array.isArray(result) &&
            result.length > 0
          );
        }
      ),
      { numRuns: 200 }
    );
  });
});
