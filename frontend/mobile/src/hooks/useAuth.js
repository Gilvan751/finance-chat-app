/**
 * Hook de autenticação para mobile.
 * Armazena token no expo-secure-store (Req. 7.4).
 */

import { useState, useCallback, useEffect } from 'react';
import { api, getToken, setToken, removeToken } from '../services/api.js';

export function useAuth() {
  const [token, setTokenState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Verificar token salvo ao iniciar
  useEffect(() => {
    getToken().then(t => {
      setTokenState(t);
      setLoading(false);
    });
  }, []);

  const login = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(email, password);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Credenciais inválidas.');
        return false;
      }
      await setToken(data.token);
      setTokenState(data.token);
      return true;
    } catch {
      setError('Erro de conexão.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* silencioso */ }
    await removeToken();
    setTokenState(null);
  }, []);

  const register = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.register(email, password);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erro ao criar conta.');
        return false;
      }
      return true;
    } catch {
      setError('Erro de conexão.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { token, login, logout, register, loading, error };
}
