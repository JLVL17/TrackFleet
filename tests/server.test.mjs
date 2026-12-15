import test from 'node:test';
import { authenticated, testPassword, testDeviceKey } from './auth-helper.mjs';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { startSimulationServer } from '../scripts/simulation-server.mjs';
import os from 'node:os';

test('CORS acepta la nueva IP local al cambiar de Wi-Fi sin aceptar orígenes externos', async (context) => {
  let address = '192.168.1.64';
  context.mock.method(os, 'networkInterfaces', () => ({ wifi: [{ address }] }));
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
  const check = (origin) => fetch(base + '/health', { headers: { Origin: origin } });
  assert.equal((await check('http://192.168.1.64:5173')).status, 200);
  address = '192.168.20.6';
  assert.equal((await check('http://192.168.20.6:5173')).status, 200);
  assert.equal((await check('http://192.168.1.64:5173')).status, 403);
  assert.equal((await check('http://192.168.20.6:9999')).status, 403);
  assert.equal((await check('https://example.com:5173')).status, 403);
});

test('dos clientes comparten cambios y el servidor rechaza comandos y orígenes inválidos', async (context) => {
  const server = startSimulationServer({
    port: 0,
    host: '127.0.0.1',
    tick: false,
    bootstrapPassword: testPassword,
    deviceKey: testDeviceKey,
  });
  context.after(() => server.close());
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;
  const admin = await authenticated(url);
  const headers = { Authorization: `Bearer ${admin.token}` };
  const post = (command) =>
    fetch(`${url}/api/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(command),
    });
  let response = await post({ type: 'reset', scenario: 'clean' });
  assert.equal(response.status, 200);
  response = await post({ type: 'network', vehicleId: 'TF-001', mode: 'offline' });
  assert.equal(response.status, 200);
  const second = await (await fetch(`${url}/api/state`, { headers })).json();
  assert.equal(second.vehicles[0].network, 'offline');
  response = await post({ type: 'sos', vehicleId: 'TF-001' });
  const queued = await response.json();
  assert.equal(queued.vehicles[0].outbox.length, 1);
  response = await post({ type: 'network', vehicleId: 'TF-001', mode: 'lte' });
  const delivered = await response.json();
  assert.equal(delivered.vehicles[0].outbox.length, 0);
  assert.equal(delivered.events.filter((e) => e.title === 'Alerta SOS recibida').length, 1);
  response = await post({ type: 'speed', value: -1 });
  assert.equal(response.status, 400);
  response = await fetch(`${url}/api/state`, { headers: { Origin: 'https://example.com' } });
  assert.equal(response.status, 403);
  response = await fetch(`${url}/api/command`, {
    method: 'POST',
    headers,
    body: 'x'.repeat(17000),
  });
  assert.equal(response.status, 413);
});
