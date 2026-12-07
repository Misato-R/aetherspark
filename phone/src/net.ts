import { useApp } from './store';

/**
 * The Aetherspark server (app/server/index.mjs): the AI proxy and the small backend (accounts, cloud save, friends).
 * Set it in app/phone/.env (git-ignored): EXPO_PUBLIC_SERVER_URL=https://<your-host>. Expo inlines it when bundling,
 * so restart Metro / rebuild after changing it. Without it: the local server on the presenter's PC (the Android
 * emulator sees the PC as 10.0.2.2; for a real phone on the same Wi-Fi use the PC's LAN address).
 */
export const SERVER = (process.env.EXPO_PUBLIC_SERVER_URL || 'http://10.0.2.2:8787').replace(/\/+$/, '');

/** Headers for /v1/messages. The deployed server only answers signed-in users (Bearer token); the local one anyone. */
export function aiHeaders(): Record<string, string> {
  const token = useApp.getState().auth?.token;
  return { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) };
}

/** `code` is the HTTP status, or 0 when the server could not be reached. */
export class ApiError extends Error {
  code: number;
  constructor(code: number, message: string) { super(message); this.code = code; }
}

export async function api<T = unknown>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown, token = useApp.getState().auth?.token): Promise<T> {
  let r: Response;
  try {
    r = await fetch(SERVER + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    throw new ApiError(0, 'offline');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, (j as { error?: string }).error || 'error');
  return j as T;
}
