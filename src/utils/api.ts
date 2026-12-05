import { handleLocalApi } from './localBackend.ts';

const TOKEN_KEY = 'streak_auth_token';
let useLocalBackend = import.meta.env.VITE_LOCAL_ONLY === 'true';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) || localStorage.getItem('sankalp_auth_token');
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem('sankalp_auth_token');
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('sankalp_auth_token');
  }
}

export function isLocalBackendMode(): boolean {
  return useLocalBackend;
}

export async function apiFetch<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  if (useLocalBackend) {
    return (await handleLocalApi(url, options, token)) as T;
  }

  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) || {}),
  };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch (err) {
    if (url.startsWith('/api/auth/status') || url.startsWith('/api/health')) {
      useLocalBackend = true;
      return (await handleLocalApi(url, options, token)) as T;
    }
    throw err;
  }

  const ct = res.headers.get('content-type') || '';
  if (res.status === 404 || ct.includes('text/html')) {
    useLocalBackend = true;
    return (await handleLocalApi(url, options, token)) as T;
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  if (ct.includes('application/json')) {
    return res.json();
  }
  return (await res.text()) as unknown as T;
}

export async function downloadIcsCalendar() {
  const icsText = await apiFetch<string>('/api/calendar/export.ics');
  const blob = new Blob([icsText], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'streak-calendar-ist.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
