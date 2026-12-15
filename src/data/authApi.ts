export interface Account {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'driver';
  vehicleId: string | null;
  phone: string;
  avatar: string;
  accent: 'forest' | 'ocean' | 'violet';
  active: boolean;
  mustChangePassword: boolean;
}
let token = '';
try {
  token = globalThis.sessionStorage?.getItem('trackfleet.session') || '';
} catch {
  /* Native keeps sessions in memory. */
}
export const getSessionToken = () => token;
const expiryListeners = new Set<() => void>();
export function onSessionExpired(listener: () => void) {
  expiryListeners.add(listener);
  return () => {
    expiryListeners.delete(listener);
  };
}
export function expireSession() {
  setSessionToken('');
  for (const listener of expiryListeners) listener();
  if (
    typeof window !== 'undefined' &&
    typeof window.dispatchEvent === 'function' &&
    typeof Event !== 'undefined'
  )
    window.dispatchEvent(new Event('trackfleet:expired'));
}
export function setSessionToken(value: string) {
  token = value;
  try {
    if (value) globalThis.sessionStorage?.setItem('trackfleet.session', value);
    else globalThis.sessionStorage?.removeItem('trackfleet.session');
  } catch {
    /* In-memory session remains available. */
  }
}
export const authHeaders = (): Record<string, string> =>
  token ? { Authorization: `Bearer ${token}` } : {};
export async function apiRequest<T>(
  base: string,
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const requestToken = token;
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), path === '/api/assistant' ? 35000 : 10000);
  try {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: controller.signal,
    });
    const result = await response.json();
    if (!response.ok) {
      if (
        response.status === 401 &&
        requestToken &&
        token === requestToken &&
        path !== '/api/auth/login'
      ) {
        expireSession();
      }
      throw new Error(result.error || 'No se pudo completar la solicitud');
    }
    return result as T;
  } catch (error) {
    if (error instanceof TypeError || (error instanceof Error && error.name === 'AbortError'))
      throw new Error(
        'No se pudo conectar con el servidor de TrackFleet. Comprueba la red y que la demo esté abierta en la computadora.',
      );
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
export async function login(base: string, email: string, password: string) {
  const result = await apiRequest<{ token: string; user: Account }>(
    base,
    '/api/auth/login',
    'POST',
    { email, password },
  );
  setSessionToken(result.token);
  return result.user;
}
export async function logout(base: string) {
  try {
    await apiRequest(base, '/api/auth/logout', 'POST', {});
  } finally {
    setSessionToken('');
  }
}
