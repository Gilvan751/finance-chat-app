/**
 * finance-chat-shared
 *
 * Módulo JavaScript puro compartilhado entre web (React) e mobile (React Native/Expo).
 * Não importa dependências de plataforma — apenas JavaScript puro.
 */

const { parse } = require('./nlp/index');
const { classify, buildHistory } = require('./nlp/classifier');
const { getCategoryNames } = require('./nlp/categoryDict');
const { analyze } = require('./agent/index');

module.exports = {
  parse,
  classify,
  buildHistory,
  getCategoryNames,
  analyze,
};
