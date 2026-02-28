import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

export function useApi() {
  const { getToken } = useAuth();

  const apiFetch = useCallback(async (url, options = {}) => {
    const token = await getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    const res = await fetch(`/api/${url}`, { ...options, headers });
    const data = await res.json();

    if (!res.ok) {
      const err = new Error(data.error || 'Request failed');
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  }, [getToken]);

  return { apiFetch };
}
