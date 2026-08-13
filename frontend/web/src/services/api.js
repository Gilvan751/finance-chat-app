/**
 * Cliente HTTP para a API do Finance Chat App.
 * Injeta o token JWT em todas as requisições autenticadas.
 * Redireciona para /login em respostas 401 (Requisito 1.4).
 */

const BASE_URL = '/api/v1';

function getToken() {
  return localStorage.getItem('finance_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  // Redirecionar para login em 401
  if (response.status === 401) {
    localStorage.removeItem('finance_token');
    window.location.href = '/login';
    return null;
  }

  return response;
}

export const api = {
  // Auth
  register: (email, password) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () =>
    request('/auth/logout', { method: 'POST' }),

  // Transações
  getTransactions: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/transactions${q ? `?${q}` : ''}`);
  },

  createTransaction: (data) =>
    request('/transactions', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateTransaction: (id, data) =>
    request(`/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  reclassifyTransaction: (id, category_id) =>
    request(`/transactions/${id}/reclassify`, {
      method: 'POST',
      body: JSON.stringify({ category_id }),
    }),

  // Categorias
  getCategories: () => request('/categories'),

  // Metas
  getGoals: (status) =>
    request(`/goals${status ? `?status=${status}` : ''}`),

  createGoal: (data) =>
    request('/goals', { method: 'POST', body: JSON.stringify(data) }),

  getGoal: (id) => request(`/goals/${id}`),

  // Relatórios
  getSummary: (mes) => request(`/reports/summary?mes=${mes}`),
  getByCategory: (inicio, fim) =>
    request(`/reports/by-category?inicio=${inicio}&fim=${fim}`),
  getBalanceEvolution: (meses = 6) =>
    request(`/reports/balance-evolution?meses=${meses}`),
  exportCSV: (inicio, fim) =>
    request(`/reports/export.csv?inicio=${inicio}&fim=${fim}`),

  // Agente
  getTips: () => request('/agent/tips'),
};
