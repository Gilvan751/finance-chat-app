/**
 * Cliente HTTP para a API do Finance Chat App — Mobile.
 * Usa expo-secure-store para armazenar o token JWT com segurança.
 * Mesmos endpoints que o web — API unificada (Req. 7.5).
 */

import * as SecureStore from 'expo-secure-store';

const BASE_URL = 'http://10.0.2.2:3001/api/v1'; // Android emulator → localhost
// Para iOS/dispositivo real, substituir pelo IP da máquina

const TOKEN_KEY = 'finance_token';

export async function getToken() {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setToken(token) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function removeToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = await getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  return response;
}

export const api = {
  // Auth
  register: (email, password) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) }),
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () =>
    request('/auth/logout', { method: 'POST' }),

  // Transações
  getTransactions: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/transactions${q ? `?${q}` : ''}`);
  },
  createTransaction: (data) =>
    request('/transactions', { method: 'POST', body: JSON.stringify(data) }),
  updateTransaction: (id, data) =>
    request(`/transactions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  reclassifyTransaction: (id, category_id) =>
    request(`/transactions/${id}/reclassify`, { method: 'POST', body: JSON.stringify({ category_id }) }),

  // Categorias
  getCategories: () => request('/categories'),

  // Metas
  getGoals: (status) => request(`/goals${status ? `?status=${status}` : ''}`),
  createGoal: (data) =>
    request('/goals', { method: 'POST', body: JSON.stringify(data) }),

  // Relatórios
  getSummary: (mes) => request(`/reports/summary?mes=${mes}`),
  getByCategory: (inicio, fim) => request(`/reports/by-category?inicio=${inicio}&fim=${fim}`),
  exportCSV: (inicio, fim) => request(`/reports/export.csv?inicio=${inicio}&fim=${fim}`),

  // Agente
  getTips: () => request('/agent/tips'),
};
