/**
 * Dicionário de categorias PT-BR para classificação automática de transações.
 *
 * Requisito 3.1: mínimo 9 categorias com pelo menos 5 tokens cada.
 */

const CATEGORY_DICT = {
  Alimentação: [
    'almoco', 'jantar', 'cafe', 'lanche', 'mercado', 'supermercado',
    'padaria', 'restaurante', 'pizza', 'hamburguer', 'ifood', 'rappi',
    'ubereats', 'sushi', 'churrasco', 'marmita', 'refeitorio', 'cantina',
    'sorveteria', 'pastelaria', 'acougue', 'hortifruti', 'feira',
    'mercearia', 'comida', 'refeicao', 'lanchonete', 'sanduiche',
  ],
  Transporte: [
    'uber', 'taxi', 'onibus', 'metro', 'gasolina', 'combustivel',
    'estacionamento', 'pedagio', '99', 'passagem', 'trem', 'balsa',
    'aviao', 'passagem aerea', 'brt', 'van', 'mototaxi', 'bicicleta',
    'patinete', 'carro', 'revisao', 'pneu', 'oficina', 'mecanico',
  ],
  Moradia: [
    'aluguel', 'condominio', 'iptu', 'luz', 'agua', 'gas', 'internet',
    'financiamento', 'reforma', 'manutencao', 'pintura', 'eletricidade',
    'energia', 'conta de agua', 'conta de luz', 'wifi', 'telefone fixo',
    'faxina', 'limpeza', 'frete', 'mudanca', 'mobilia', 'movel',
  ],
  Saúde: [
    'farmacia', 'remedio', 'medico', 'consulta', 'plano de saude',
    'dentista', 'hospital', 'exame', 'clinica', 'laboratorio',
    'fisioterapia', 'psicólogo', 'psicologo', 'terapia', 'vacina',
    'cirurgia', 'ortopedista', 'oftalmologista', 'dermatologista',
    'nutricionista', 'academia', 'suplemento', 'vitamina',
  ],
  Lazer: [
    'cinema', 'show', 'teatro', 'streaming', 'netflix', 'spotify',
    'jogo', 'viagem', 'hotel', 'bar', 'balada', 'festa', 'passeio',
    'parque', 'museu', 'esporte', 'futebol', 'ingresso', 'disney',
    'amazon prime', 'hbo', 'youtube premium', 'clube', 'piscina',
  ],
  Educação: [
    'faculdade', 'escola', 'curso', 'livro', 'material', 'mensalidade',
    'plataforma', 'udemy', 'alura', 'coursera', 'apostila', 'papelaria',
    'colegio', 'pos graduacao', 'mestrado', 'doutorado', 'idioma',
    'ingles', 'espanhol', 'workshop', 'treinamento', 'certificado',
  ],
  Vestuário: [
    'roupa', 'calcado', 'tenis', 'camisa', 'calca', 'vestido', 'loja',
    'sapato', 'sandalia', 'blusa', 'jaqueta', 'casaco', 'meia',
    'cueca', 'calcinha', 'pijama', 'bermuda', 'shorts', 'cinto',
    'bolsa', 'mochila', 'carteira', 'oculos', 'relogio',
  ],
  Salário: [
    'salario', 'pagamento', 'contra cheque', 'holerite', 'freelance',
    'honorario', 'remuneracao', 'pro labore', 'comissao', 'bonus',
    'gratificacao', 'adiantamento', 'beneficio', 'vale refeicao',
    'vale transporte', 'decimo terceiro', '13 salario', 'ferias',
    'rescisao', 'fgts', 'inss',
  ],
  Outros: [],
};

/**
 * Retorna todas as categorias disponíveis (nomes).
 * @returns {string[]}
 */
function getCategoryNames() {
  return Object.keys(CATEGORY_DICT);
}

/**
 * Retorna os tokens de uma categoria específica.
 * @param {string} categoryName
 * @returns {string[]}
 */
function getCategoryTokens(categoryName) {
  return CATEGORY_DICT[categoryName] || [];
}

module.exports = { CATEGORY_DICT, getCategoryNames, getCategoryTokens };
