/**
 * Hook de autenticação.
 * Gerencia token JWT no localStorage e expõe funções de login/logout.
 */

import { useState, useCallback } from 'react';
import { api } from '../services/api.js';

const TOKEN_KEY = 'finance_token';

export function useAuth() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const login = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(email, password);
      if (!res) return false;
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erro ao fazer login.');
        return false;
      }
      localStorage.setItem(TOKEN_KEY, data.token);
      setToken(data.token);
      return true;
    } catch {
      setError('Erro de conexão. Verifique sua rede.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
    }
  }, []);

  const register = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.register(email, password);
      if (!res) return false;
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erro ao criar conta.');
        return false;
      }
      return true;
    } catch {
      setError('Erro de conexão. Verifique sua rede.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { token, login, logout, register, error, loading };
}
