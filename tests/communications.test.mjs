import test from 'node:test';
import { authenticated, testPassword, testDeviceKey } from './auth-helper.mjs';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { startSimulationServer } from '../scripts/simulation-server.mjs';
import { createPushStore } from '../scripts/push-store.mjs';

test('chat separado por conductor, permisos, lecturas explícitas, reintentos y asistente', async (context) => {
  const server = startSimulationServer({
    port: 0,
    host: '127.0.0.1',
    tick: false,
    bootstrapPassword: testPassword,
    deviceKey: testDeviceKey,
  });
  context.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (path, identity, body) =>
    fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(identity ? { Authorization: `Bearer ${identity.token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const admin = await authenticated(base);
  const one = await authenticated(base, 'tf-001@trackfleet.bo');
  const two = await authenticated(base, 'tf-002@trackfleet.bo');
  assert.equal((await request('/api/chat/threads')).status, 401);
  assert.equal((await request('/api/chat?vehicleId=TF-001', two)).status, 403);
  const body = { vehicleId: 'TF-001', text: '¿A qué hora llegas?', clientId: 'unique-test-001' };
  const sent = await (await request('/api/chat', admin, body)).json();
  const repeated = await (await request('/api/chat', admin, body)).json();
  assert.equal(sent.id, repeated.id);
  assert.equal((await (await request('/api/chat?vehicleId=TF-001', one)).json()).length, 1);
  assert.equal((await (await request('/api/chat/threads', two)).json()).length, 1);
  assert.equal((await (await request('/api/chat/threads', one)).json())[0].unread, 1);
  await request('/api/chat/read', one, { vehicleId: 'TF-001', ids: [] });
  assert.equal((await (await request('/api/chat/threads', one)).json())[0].unread, 1);
  await request('/api/chat/read', one, { vehicleId: 'TF-001', ids: [sent.id] });
  assert.equal((await (await request('/api/chat/threads', one)).json())[0].unread, 0);
  assert.ok((await (await request('/api/chat?vehicleId=TF-001', admin)).json())[0].readAt);
  assert.equal(
    (await request('/api/chat', two, { ...body, clientId: 'forbidden-001' })).status,
    400,
  );
  assert.equal((await request('/api/chat', one, { ...body, text: '   ' })).status, 400);
  assert.equal((await request('/api/chat', one, { ...body, text: 'a'.repeat(2001) })).status, 400);
  assert.equal((await request('/api/assistant', one, { question: 'Resumen' })).status, 200);
  assert.match(
    (await (await request('/api/assistant', admin, { question: 'Ubicación de TF-001' })).json())
      .answer,
    /TF-001/,
  );
  const state = await (await request('/api/state', admin)).json();
  assert.equal('messages' in state, false);
  const alert = state.alerts[0];
  assert.equal(
    (await request('/api/command', one, { type: 'acknowledge', alertId: alert.id, actor: 'Spoof' }))
      .status,
    403,
  );
  const acked = await (
    await request('/api/command', admin, { type: 'acknowledge', alertId: alert.id, actor: 'Spoof' })
  ).json();
  assert.equal(acked.alerts[0].acknowledgedBy, 'Jorge Valencia');
});

test('push enruta SOS sólo a administradores y mensajes sólo al conductor correspondiente', async () => {
  const sent = [];
  const push = createPushStore(async (payload) => sent.push(...payload));
  const admin = { role: 'admin', vehicleId: null },
    one = { role: 'driver', vehicleId: 'TF-001' },
    two = { role: 'driver', vehicleId: 'TF-002' };
  push.register(admin, { token: 'ExpoPushToken[admin]' });
  push.register(one, { token: 'ExpoPushToken[one]' });
  push.register(two, { token: 'ExpoPushToken[two]' });
  push.notify({ title: 'SOS', body: 'Aviso', sos: true });
  assert.deepEqual(
    sent.map((m) => m.to),
    ['ExpoPushToken[admin]'],
  );
  assert.equal(sent[0].sound, 'sos.wav');
  push.notify({ role: 'driver', vehicleId: 'TF-001', title: 'Chat', body: 'Mensaje' });
  assert.equal(sent.at(-1).to, 'ExpoPushToken[one]');
  push.remove(admin, { token: 'ExpoPushToken[one]' });
  push.notify({ role: 'driver', vehicleId: 'TF-001', title: 'Chat', body: 'Mensaje' });
  assert.equal(sent.length, 3);
  push.remove(one, { token: 'ExpoPushToken[one]' });
  push.notify({ role: 'driver', vehicleId: 'TF-001', title: 'Chat', body: 'Mensaje' });
  assert.equal(sent.length, 3);
});
