import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../utils/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [creator, setCreator] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchCreator = useCallback(async (userId, token) => {
    try {
      const res = await fetch('/api/auth-me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCreator(data.creator);
      }
    } catch (err) {
      console.error('Failed to fetch creator:', err);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        fetchCreator(session.user.id, session.access_token);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
        fetchCreator(session.user.id, session.access_token);
      } else {
        setUser(null);
        setCreator(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchCreator]);

  const login = async (email, password) => {
    const res = await fetch('/api/auth-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });

    setUser(data.user);
    setCreator(data.creator);
    return data;
  };

  const register = async (email, password, username, display_name) => {
    const res = await fetch('/api/auth-register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, username, display_name }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setCreator(null);
  };

  const refreshCreator = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await fetchCreator(session.user.id, session.access_token);
    }
  };

  const getToken = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || null;
  };

  return (
    <AuthContext.Provider value={{ user, creator, loading, login, register, logout, refreshCreator, getToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
