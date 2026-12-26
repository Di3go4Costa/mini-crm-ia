import type { Session } from '../types';

const BASE: string = import.meta.env.VITE_API_URL ?? '';
let accessToken: string | null = null; // en memoria: no queda en localStorage
let onSessionLost: () => void = () => {};

export const setToken = (token: string | null) => {
  accessToken = token;
};
export const setSessionLostHandler = (fn: () => void) => {
  onSessionLost = fn;
};

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

let refreshing: Promise<Session | null> | null = null;

/** Un solo refresh a la vez, porque cada refresh token sirve una sola vez. */
export function refreshSession(): Promise<Session | null> {
  refreshing ??= fetch(`${BASE}/api/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (res) => {
      if (!res.ok) return null;
      const session = (await res.json()) as Session;
      accessToken = session.accessToken;
      return session;
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function api<T>(path: string, method = 'GET', body?: unknown, retry = true): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    credentials: 'include',
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    if (await refreshSession()) return api<T>(path, method, body, false);
    onSessionLost();
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new ApiError(res.status, data?.error?.message ?? 'Error de conexión');
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}
