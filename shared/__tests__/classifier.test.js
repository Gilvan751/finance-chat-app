/**
 * Testes do Transaction_Classifier — unitários + Property-Based Testing.
 *
 * Propriedades cobertas:
 * - Property 9: fallback para categoria "Outros"
 * - Property 10: aprendizado — categoria mais frequente vence
 */

const fc = require('fast-check');
const { describe, it, expect } = require('@jest/globals');

const { classify, buildHistory } = require('../nlp/classifier');
const { CATEGORY_DICT, getCategoryNames } = require('../nlp/categoryDict');
const { normalize } = require('../nlp/normalizer');

describe('categoryDict', () => {
  it('deve conter exatamente as 9 categorias obrigatórias', () => {
    const nomes = getCategoryNames();
    const obrigatorias = [
      'Alimentação', 'Transporte', 'Moradia', 'Saúde',
      'Lazer', 'Educação', 'Vestuário', 'Salário', 'Outros',
    ];
    for (const cat of obrigatorias) {
      expect(nomes).toContain(cat);
    }
  });

  it('todas as categorias (exceto Outros) devem ter pelo menos 5 tokens', () => {
    for (const [cat, tokens] of Object.entries(CATEGORY_DICT)) {
      if (cat !== 'Outros') {
        expect(tokens.length).toBeGreaterThanOrEqual(5);
      }
    }
  });
});

describe('classify()', () => {
  it('deve classificar "almoço" como Alimentação', () => {
    expect(classify('almoço')).toBe('Alimentação');
  });

  it('deve classificar "uber" como Transporte', () => {
    expect(classify('uber')).toBe('Transporte');
  });

  it('deve classificar "aluguel" como Moradia', () => {
    expect(classify('aluguel')).toBe('Moradia');
  });

  it('deve classificar "farmácia" como Saúde', () => {
    expect(classify('farmácia')).toBe('Saúde');
  });

  it('deve classificar "netflix" como Lazer', () => {
    expect(classify('netflix')).toBe('Lazer');
  });

  it('deve classificar "faculdade" como Educação', () => {
    expect(classify('faculdade')).toBe('Educação');
  });

  it('deve classificar "tênis" como Vestuário', () => {
    expect(classify('tênis')).toBe('Vestuário');
  });

  it('deve classificar "salário" como Salário', () => {
    expect(classify('salário')).toBe('Salário');
  });

  it('deve retornar "Outros" para descrição desconhecida', () => {
    expect(classify('xyzabcqwerty')).toBe('Outros');
    expect(classify('coisa aleatória')).toBe('Outros');
  });

  it('deve retornar "Outros" para descrição vazia', () => {
    expect(classify('')).toBe('Outros');
    expect(classify(null)).toBe('Outros');
    expect(classify(undefined)).toBe('Outros');
  });

  it('deve classificar corretamente com texto composto', () => {
    expect(classify('lanche no restaurante')).toBe('Alimentação');
    expect(classify('passagem de ônibus')).toBe('Transporte');
    expect(classify('conta de luz')).toBe('Moradia');
  });

  // Feature: finance-chat-app, Property 9: fallback para categoria "Outros"
  it('[PBT] Property 9: descrições sem tokens do dicionário retornam "Outros"', () => {
    // Gerar strings que não contenham nenhum token do dicionário
    const allTokens = Object.values(CATEGORY_DICT).flat();

    fc.assert(
      fc.property(
        fc.stringMatching(/^[0-9]{5,20}$/) // apenas dígitos — nunca em nenhuma categoria
          .filter(s => !allTokens.some(t => s.includes(t))),
        (s) => {
          return classify(s) === 'Outros';
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('buildHistory() e aprendizado', () => {
  it('deve retornar Map vazio para array vazio', () => {
    const history = buildHistory([]);
    expect(history.size).toBe(0);
  });

  it('deve construir mapa de histórico corretamente', () => {
    const rows = [
      { desc_normalizada: 'almoco', nome: 'Alimentação', frequencia: 3 },
      { desc_normalizada: 'almoco', nome: 'Lazer', frequencia: 1 },
    ];
    const history = buildHistory(rows);
    expect(history.get('almoco')).toBe('Alimentação'); // frequência maior
  });

  it('deve prevalecer sobre o dicionário padrão', () => {
    // "netflix" normalmente seria Lazer, mas usuário corrigiu para Educação
    const descNorm = normalize('netflix');
    const history = new Map([[descNorm, 'Educação']]);
    expect(classify('netflix', history)).toBe('Educação');
  });

  it('deve usar dicionário quando não há histórico para a descrição', () => {
    const history = new Map([['almoco', 'Alimentação']]);
    // "uber" não está no histórico — deve usar dicionário
    expect(classify('uber', history)).toBe('Transporte');
  });

  // Feature: finance-chat-app, Property 10: aprendizado — categoria mais frequente vence
  it('[PBT] Property 10: categoria mais frequente do histórico prevalece', () => {
    fc.assert(
      fc.property(
        // Gerar uma descrição normalizada e duas categorias (cat1 com maior freq)
        fc.record({
          desc: fc.stringMatching(/^[a-z]{4,15}$/)
            .filter(s => !['Outros'].includes(s)),
          cat1: fc.constantFrom('Alimentação', 'Transporte', 'Moradia', 'Saúde'),
          cat2: fc.constantFrom('Lazer', 'Educação', 'Vestuário', 'Salário'),
          freq1: fc.integer({ min: 2, max: 10 }),
        }),
        ({ desc, cat1, cat2, freq1 }) => {
          // cat1 tem sempre mais frequência que cat2 (freq2 = 1)
          const rows = [
            { desc_normalizada: desc, nome: cat1, frequencia: freq1 },
            { desc_normalizada: desc, nome: cat2, frequencia: 1 },
          ];
          const history = buildHistory(rows);
          return history.get(desc) === cat1;
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Integração: classify() com histórico do usuário', () => {
  it('deve ignorar histórico null/undefined e usar dicionário', () => {
    expect(classify('almoço', null)).toBe('Alimentação');
    expect(classify('almoço', undefined)).toBe('Alimentação');
  });

  it('deve usar histórico vazio e cair no dicionário', () => {
    const emptyHistory = new Map();
    expect(classify('netflix', emptyHistory)).toBe('Lazer');
  });

  it('deve funcionar com texto com acentos (normaliza internamente)', () => {
    // O classify normaliza internamente — 'farmácia' → 'farmacia'
    expect(classify('farmácia')).toBe('Saúde');
    expect(classify('médico particular')).toBe('Saúde');
  });
});
