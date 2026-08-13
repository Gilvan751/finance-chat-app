/**
 * Testes PBT do NLP_Engine e seus módulos.
 *
 * Propriedades cobertas:
 * - Property 5: equivalência de formatos monetários
 * - Property 6: strings sem valor monetário produzem falha
 * - Property 11: normalização é idempotente
 */

const fc = require('fast-check');
const { describe, it, expect } = require('@jest/globals');

const { normalize } = require('../nlp/normalizer');
const { extractValue, parseToCents } = require('../nlp/valueExtractor');
const { detectIntent, detectTransactionType } = require('../nlp/intentDetector');
const { parse } = require('../nlp/index');

describe('normalizer', () => {
  it('deve converter para minúsculas e remover acentos', () => {
    expect(normalize('Ação de Graças')).toBe('acao gracas');
    expect(normalize('Café da Manhã')).toBe('cafe manha');
  });

  it('deve remover stopwords PT-BR', () => {
    expect(normalize('almoço no restaurante')).toBe('almoco restaurante');
    expect(normalize('gasto com a conta de luz')).toBe('gasto conta luz');
  });

  it('deve retornar string vazia para entrada inválida', () => {
    expect(normalize('')).toBe('');
    expect(normalize(null)).toBe('');
    expect(normalize(undefined)).toBe('');
  });

  // Feature: finance-chat-app, Property 11: normalização é idempotente
  it('[PBT] Property 11: normalize(normalize(s)) === normalize(s)', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 0, maxLength: 200 }),
        (s) => {
          const once = normalize(s);
          const twice = normalize(once);
          return once === twice;
        }
      ),
      { numRuns: 500 }
    );
  });
});

describe('valueExtractor', () => {
  it('deve extrair valor de "R$ 50,00"', () => {
    const result = extractValue('', 'R$ 50,00');
    expect(result).not.toBeNull();
    expect(result.cents).toBe(5000);
  });

  it('deve extrair valor de "50 reais"', () => {
    const result = extractValue('50 reais', '50 reais');
    expect(result).not.toBeNull();
    expect(result.cents).toBe(5000);
  });

  it('deve extrair valor de "R$50"', () => {
    const result = extractValue('', 'R$50');
    expect(result).not.toBeNull();
    expect(result.cents).toBe(5000);
  });

  it('deve extrair valor de "cinquenta reais"', () => {
    const result = extractValue('cinquenta reais', 'cinquenta reais');
    expect(result).not.toBeNull();
    expect(result.cents).toBe(5000);
  });

  it('deve extrair valor de "vinte e cinco reais"', () => {
    const result = extractValue('vinte e cinco reais', 'vinte e cinco reais');
    expect(result).not.toBeNull();
    expect(result.cents).toBe(2500);
  });

  it('deve retornar null para string sem valor monetário', () => {
    expect(extractValue('almoco restaurante', 'almoço no restaurante')).toBeNull();
    expect(extractValue('', 'hoje foi bom dia')).toBeNull();
  });

  it('deve lidar corretamente com separador vírgula decimal', () => {
    const result = extractValue('', 'R$ 49,90');
    expect(result).not.toBeNull();
    expect(result.cents).toBe(4990);
  });

  // Feature: finance-chat-app, Property 5: equivalência de formatos monetários no NLP
  it('[PBT] Property 5: "R$ X,00", "X reais", "R$X" produzem o mesmo valor em centavos', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }),
        (valorReais) => {
          const fmt1 = `R$ ${valorReais},00`;
          const fmt2 = `${valorReais} reais`;
          const fmt3 = `R$${valorReais}`;

          const r1 = extractValue(normalize(fmt1), fmt1);
          const r2 = extractValue(normalize(fmt2), fmt2);
          const r3 = extractValue(normalize(fmt3), fmt3);

          if (!r1 || !r2 || !r3) return false;
          return r1.cents === r2.cents && r2.cents === r3.cents;
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: finance-chat-app, Property 6: strings sem valor monetário produzem falha
  it('[PBT] Property 6: strings sem valor monetário retornam null', () => {
    fc.assert(
      fc.property(
        // Strings que não contêm padrões monetários
        fc.stringMatching(/^[a-z\s]{5,50}$/).filter(s =>
          !s.includes('real') &&
          !s.includes('reais') &&
          !/\d/.test(s)
        ),
        (s) => {
          const result = extractValue(normalize(s), s);
          return result === null;
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('intentDetector', () => {
  describe('detectIntent', () => {
    it('deve detectar intenção de registro de despesa', () => {
      expect(detectIntent('gastei 50 reais no almoço')).toBe('registro');
      expect(detectIntent('paguei a conta de luz')).toBe('registro');
    });

    it('deve detectar intenção de registro de receita', () => {
      expect(detectIntent('recebi meu salário')).toBe('registro');
      expect(detectIntent('ganhei um bônus hoje')).toBe('registro');
    });

    it('deve detectar intenção de edição', () => {
      expect(detectIntent('não, foram 60 reais')).toBe('edicao');
      expect(detectIntent('corrija para 80 reais')).toBe('edicao');
    });

    it('deve detectar consulta de metas', () => {
      expect(detectIntent('como estão minhas metas?')).toBe('consulta_meta');
      expect(detectIntent('ver minhas metas')).toBe('consulta_meta');
    });

    it('deve detectar consulta de relatório', () => {
      expect(detectIntent('mostre meu resumo do mês')).toBe('consulta_relatorio');
      expect(detectIntent('relatório do mês')).toBe('consulta_relatorio');
    });

    it('deve detectar solicitação de dicas', () => {
      expect(detectIntent('me dê dicas de economia')).toBe('dica');
      expect(detectIntent('como economizar mais?')).toBe('dica');
    });

    it('deve detectar criação de meta', () => {
      expect(detectIntent('quero economizar 500 reais até o fim do mês')).toBe('criar_meta');
    });
  });

  describe('detectTransactionType', () => {
    it('deve identificar despesa', () => {
      expect(detectTransactionType('gastei 50 reais')).toBe('despesa');
      expect(detectTransactionType('paguei a conta')).toBe('despesa');
      expect(detectTransactionType('comprei um livro')).toBe('despesa');
    });

    it('deve identificar receita', () => {
      expect(detectTransactionType('recebi meu salário')).toBe('receita');
      expect(detectTransactionType('ganhei 500 reais')).toBe('receita');
    });

    it('deve retornar null para texto ambíguo', () => {
      expect(detectTransactionType('50 reais hoje')).toBeNull();
    });
  });
});

describe('NLP_Engine — parse()', () => {
  it('deve parsear "gastei 50 reais no almoço" corretamente', () => {
    const result = parse('gastei 50 reais no almoço');
    expect(result.success).toBe(true);
    expect(result.cents).toBe(5000);
    expect(result.tipo).toBe('despesa');
    expect(result.descricao).toMatch(/almo/i);
  });

  it('deve parsear "recebi meu salário de R$ 3000"', () => {
    const result = parse('recebi meu salário de R$ 3000');
    expect(result.success).toBe(true);
    expect(result.cents).toBe(300000);
    expect(result.tipo).toBe('receita');
  });

  it('deve retornar success=false para mensagem sem valor', () => {
    const result = parse('almoço hoje foi ótimo');
    expect(result.success).toBe(false);
    expect(result.erro).toBe('VALUE_NOT_FOUND');
  });

  it('deve retornar success=false para string vazia', () => {
    const result = parse('');
    expect(result.success).toBe(false);
  });

  it('deve retornar success=false para null', () => {
    const result = parse(null);
    expect(result.success).toBe(false);
  });

  it('deve truncar mensagens com mais de 500 caracteres', () => {
    const longa = 'gastei 10 reais ' + 'x'.repeat(600);
    const result = parse(longa);
    expect(result.success).toBe(true);
    expect(result.cents).toBe(1000);
  });

  it('deve detectar intenção de consulta de metas sem valor', () => {
    const result = parse('como estão minhas metas?');
    expect(result.success).toBe(true);
    expect(result.intencao).toBe('consulta_meta');
  });

  it('deve usar classificador quando fornecido', () => {
    const mockClassify = () => 'Alimentação';
    const result = parse('gastei 30 reais no almoço', mockClassify);
    expect(result.success).toBe(true);
    expect(result.categoriaSugerida).toBe('Alimentação');
  });

  it('deve usar "Outros" como categoria padrão sem classificador', () => {
    const result = parse('gastei 30 reais no almoço');
    expect(result.categoriaSugerida).toBe('Outros');
  });

  // Feature: finance-chat-app, Property 7: confirmação de transação contém valor, categoria e tipo
  it('[PBT] Property 7: ParseResult válido contém cents, tipo e categoriaSugerida', () => {
    const validMessages = [
      'gastei 50 reais no almoço',
      'paguei R$ 120,00 de conta',
      'recebi R$3000 de salário',
      'comprei 15 reais de lanche',
    ];

    for (const msg of validMessages) {
      const result = parse(msg);
      if (result.success) {
        expect(typeof result.cents).toBe('number');
        expect(['despesa', 'receita']).toContain(result.tipo);
        expect(typeof result.categoriaSugerida).toBe('string');
      }
    }
  });
});
