import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  apiRequest,
  getSessionToken,
  onSessionExpired,
  setSessionToken,
} from '../src/data/authApi.ts';
import { isSessionToken, nativeSessionScript } from '../src/data/embeddedSession.ts';

test('Android entrega la sesión aunque el almacenamiento de WebView esté bloqueado', () => {
  const token = 'a'.repeat(43);
  const events: Array<{ type: string; detail: string }> = [];
  vm.runInNewContext(nativeSessionScript(token), {
    sessionStorage: {
      setItem() {
        throw new Error('Storage disabled');
      },
    },
    window: {
      dispatchEvent(event: { type: string; detail: string }) {
        events.push(event);
      },
    },
    CustomEvent: class {
      type: string;
      detail: string;
      constructor(type: string, options: { detail: string }) {
        this.type = type;
        this.detail = options.detail;
      }
    },
  });
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'trackfleet:native-session');
  assert.equal(events[0].detail, token);
  assert.equal(isSessionToken(token), true);
  for (const invalid of [null, undefined, 123, '', 'a'.repeat(42), '<script>'.repeat(6)])
    assert.equal(isSessionToken(invalid), false);
});

test('una respuesta 401 atrasada no cierra la nueva sesión recibida desde Android', async (context) => {
  let respond!: (response: Response) => void;
  context.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise<Response>((resolve) => {
        respond = resolve;
      }),
  );
  context.after(() => setSessionToken(''));
  let expired = 0;
  const unsubscribe = onSessionExpired(() => expired++);
  context.after(unsubscribe);
  setSessionToken('a'.repeat(43));
  const pending = apiRequest('http://localhost:5173', '/api/auth/me');
  setSessionToken('b'.repeat(43));
  respond(Response.json({ error: 'Sesión anterior vencida' }, { status: 401 }));
  await assert.rejects(pending, /Sesión anterior vencida/);
  assert.equal(getSessionToken(), 'b'.repeat(43));
  assert.equal(expired, 0);
});

test('un corte de red muestra un error útil y conserva la sesión para reintentar', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Failed to fetch');
  });
  context.after(() => setSessionToken(''));
  setSessionToken('a'.repeat(43));
  await assert.rejects(
    apiRequest('http://localhost:5173', '/api/auth/me'),
    /No se pudo conectar con el servidor de TrackFleet/,
  );
  assert.equal(getSessionToken(), 'a'.repeat(43));
});

test('una sesión realmente vencida sigue cerrándose y las credenciales inválidas mantienen su mensaje', async (context) => {
  context.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: 'Correo o contraseña incorrectos' }, { status: 401 }),
  );
  context.after(() => setSessionToken(''));
  setSessionToken('a'.repeat(43));
  await assert.rejects(
    apiRequest('http://localhost:5173', '/api/auth/me'),
    /Correo o contraseña incorrectos/,
  );
  assert.equal(getSessionToken(), '');
  await assert.rejects(
    apiRequest('http://localhost:5173', '/api/auth/login', 'POST', {}),
    /Correo o contraseña incorrectos/,
  );
});
