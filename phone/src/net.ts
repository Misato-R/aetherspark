import { useApp } from './store';

/**
 * The local Aetherspark server (app/server/index.mjs) on the presenter's PC. The Android emulator sees the PC as
 * 10.0.2.2. It is the AI proxy and the small backend (accounts, cloud save, friends). For a real phone on the same
 * Wi-Fi, put the PC's LAN address here.
 */
export const SERVER = 'http://10.0.2.2:8787';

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
