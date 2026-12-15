import test from 'node:test';
import { authenticated, testPassword, testDeviceKey } from './auth-helper.mjs';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHardwareStore } from '../scripts/hardware-store.mjs';
import { startSimulationServer } from '../scripts/simulation-server.mjs';
import { forwardRadioPacket } from '../scripts/lora-bridge.mjs';
import { activeSOSCount } from '../src/data/simulation.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const packet = (extra = {}) => ({
  v: 1,
  id: 'TF-HW01',
  boot: '1234abcd',
  seq: 1,
  fix: true,
  lat: -17.3895,
  lng: -66.1568,
  kph: 0,
  sats: 7,
  gpsAgeMs: 100,
  sampleAgeMs: 0,
  sosCount: 0,
  sosPending: true,
  link: 'lora',
  ...extra,
});

test('cada pulsacion fisica queda en historial y contador; sobrevive reset y reinicio sin duplicarse', async (context) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'trackfleet-hardware-'));
  let server;
  let restarted = false;
  context.after(async () => {
    if (server?.listening) await new Promise((resolve) => server.close(resolve));
    rmSync(dataDir, { recursive: true, force: true });
  });
  async function start() {
    server = startSimulationServer({
      port: 0,
      host: '127.0.0.1',
      tick: false,
      dataDir,
      bootstrapPassword: testPassword,
      deviceKey: testDeviceKey,
    });
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}`;
    const admin = restarted
      ? await (
          await fetch(url + '/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'admin@trackfleet.bo', password: 'NewTrackFleet2026!' }),
          })
        ).json()
      : await authenticated(url);
    restarted = true;
    const headers = { Authorization: `Bearer ${admin.token}` };
    return {
      read: async () => (await fetch(url + '/api/state', { headers })).json(),
      send: async (body) => {
        const response = await fetch(url + '/api/command', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        assert.equal(response.status, 200);
        return response.json();
      },
      telemetry: (body) => forwardRadioPacket(body, url, testDeviceKey),
    };
  }
  let client = await start();
  await client.send({ type: 'reset', scenario: 'clean' });
  const baselineCount = activeSOSCount(await client.read());
  await client.telemetry(packet({ sosCount: 4, sosPending: false }));
  // Three presses accumulated while offline, delivered in one telemetry packet.
  await client.telemetry(packet({ seq: 2, sosCount: 7 }));
  await client.telemetry(packet({ seq: 2, sosCount: 7 }));
  await client.telemetry(packet({ seq: 3, sosCount: 7, sosPending: false }));
  let state = await client.read();
  const physical = (items) => items.filter((a) => (a.vehicleId ?? a.vehicle) === 'TF-HW01');
  assert.equal(physical(state.events).length, 3);
  assert.equal(physical(state.alerts).length, 3);
  assert.equal(activeSOSCount(state), baselineCount + 3);
  assert.deepEqual(
    physical(state.alerts).map((a) => a.position),
    Array(3).fill([-17.3895, -66.1568]),
  );
  const id = physical(state.alerts)[0].id;
  await client.send({ type: 'acknowledge', alertId: id });
  state = await client.send({
    type: 'resolve-alert',
    alertId: id,
    reason: 'Prueba atendida correctamente',
  });
  assert.equal(activeSOSCount(state), baselineCount + 2);
  state = await client.send({ type: 'reset', scenario: 'clean' });
  assert.equal(physical(state.events).length, 3);
  assert.equal(physical(state.alerts).length, 3);
  await new Promise((resolve) => server.close(resolve));
  client = await start();
  state = await client.read();
  assert.equal(physical(state.events).length, 3);
  assert.equal(physical(state.alerts).length, 3);
  assert.ok(state.alerts.find((a) => a.id === id).resolvedAt);
  // Retrying the last packet after restarting cannot replay the SOS.
  await client.telemetry(packet({ seq: 3, sosCount: 7, sosPending: false }));
  await client.telemetry(packet({ boot: 'bbbbbbbb', sosCount: 7, sosPending: false }));
  await client.telemetry(packet({ boot: 'bbbbbbbb', seq: 2, sosCount: 8 }));
  state = await client.read();
  assert.equal(physical(state.events).length, 4);
  assert.equal(physical(state.alerts).length, 4);
  assert.equal(activeSOSCount(state), state.alerts.filter((a) => !a.resolvedAt).length);
});

test('GPS sin fix nunca inventa coordenadas y un fix viejo permanece identificado como antiguo', () => {
  const store = createHardwareStore();
  store.receive(packet({ fix: false, lat: null, lng: null }), 100000);
  assert.equal(store.snapshot(100000).devices[0].position, null);
  store.receive(packet({ seq: 2 }), 101000);
  store.receive(packet({ seq: 3, fix: false, lat: null, lng: null }), 102000);
  const latest = store.snapshot(118000).devices[0];
  assert.equal(latest.position.lat, -17.3895);
  assert.equal(latest.gpsFresh, false);
  assert.equal(latest.online, true);
  assert.equal(store.snapshot(123000).devices[0].online, false);
  assert.throws(() => store.receive(packet({ lat: 200 })), /lat/);
  assert.throws(() => store.receive(packet({ fix: false })), /null/);
});

test('retransmisión por ambos enlaces y reinicios no duplican SOS ni retroceden secuencias', () => {
  const store = createHardwareStore();
  assert.equal(store.receive(packet({ sosCount: 1 }), 1000).newSOS, true);
  assert.equal(store.receive(packet({ sosCount: 1, link: 'wifi' }), 2000).duplicate, true);
  assert.equal(store.snapshot(2000).devices[0].link, 'lora');
  assert.equal(store.receive(packet({ seq: 3, sosCount: 1 }), 3000).newSOS, false);
  assert.equal(store.receive(packet({ seq: 2, sosCount: 1 }), 4000).duplicate, true);
  assert.equal(store.snapshot(4000).devices[0].seq, 3);
  assert.equal(store.receive(packet({ boot: 'bbbbbbbb', sosCount: 1 }), 5000).newSOS, false);
  assert.equal(store.receive(packet({ seq: 4, sosCount: 2 }), 6000).accepted, false);
  assert.equal(store.receive(packet({ boot: 'bbbbbbbb', seq: 2, sosCount: 2 }), 7000).newSOS, true);
});

test('un SOS ya confirmado en la placa no reaparece como nuevo al iniciar el coordinador', () => {
  const store = createHardwareStore();
  assert.equal(store.receive(packet({ sosCount: 4, sosPending: false }), 1000).newSOS, false);
  assert.equal(store.receive(packet({ seq: 2, sosCount: 5, sosPending: true }), 2000).newSOS, true);
  const oldPosition = store.snapshot(2000).devices[0].position;
  store.receive(packet({ seq: 3, sosCount: 5, sampleAgeMs: 100000 }), 3000);
  assert.deepEqual(store.snapshot(3000).devices[0].position, oldPosition);
});

test('base USB confirma solamente entregas aceptadas y el hardware no mueve vehículos simulados', async (context) => {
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
  const forward = (value, base) => forwardRadioPacket(value, base, testDeviceKey);
  const before = await (await fetch(url + '/api/state', { headers })).json();
  assert.equal(await forward(packet({ sosCount: 1, rssi: -95, snr: 7 }), url), 'ACK|1234abcd|1\n');
  await forward(packet({ sosCount: 1 }), url);
  const after = await (await fetch(url + '/api/state', { headers })).json();
  assert.deepEqual(after.vehicles, before.vehicles);
  assert.equal(after.events.filter((e) => e.vehicle === 'TF-HW01').length, 1);
  const hw = await (await fetch(url + '/api/hardware', { headers })).json();
  assert.equal(hw.devices[0].position.lng, -66.1568);
  assert.equal(hw.devices[0].rssi, -95);
  await assert.rejects(forward(packet({ id: 'fake' }), url));
  const bad = await fetch(url + '/api/hardware/telemetry', {
    method: 'POST',
    headers: { 'X-Device-Key': testDeviceKey },
    body: JSON.stringify(packet({ sats: -1 })),
  });
  assert.equal(bad.status, 400);
  await forward(packet({ boot: 'bbbbbbbb', sosCount: 1 }), url);
  await assert.rejects(forward(packet({ seq: 2 }), url), /409/);
});
