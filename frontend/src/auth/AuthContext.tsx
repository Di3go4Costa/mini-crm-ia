import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, refreshSession, setSessionLostHandler, setToken } from '../api/client';
import type { Session, User } from '../types';

interface AuthValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  useEffect(() => {
    setSessionLostHandler(() => {
      setToken(null);
      setUser(null);
      qc.clear();
    });
    void refreshSession().then((s) => {
      setUser(s?.user ?? null);
      setLoading(false);
    });
  }, [qc]);

  const login = async (email: string, password: string) => {
    const session = await api<Session>('/auth/login', 'POST', { email, password });
    setToken(session.accessToken);
    setUser(session.user);
  };
  const logout = async () => {
    await api<void>('/auth/logout', 'POST');
    setToken(null);
    setUser(null);
    qc.clear(); // evita mostrar datos del usuario anterior
  };

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth requiere AuthProvider');
  return value;
}
