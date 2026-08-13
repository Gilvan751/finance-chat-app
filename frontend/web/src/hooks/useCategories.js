/**
 * Hook para buscar e cachear categorias disponíveis.
 */

import { useState, useEffect } from 'react';
import { api } from '../services/api.js';

export function useCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    api.getCategories()
      .then(res => res?.json())
      .then(data => {
        if (data?.categories) setCategories(data.categories);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return { categories, loading };
}
