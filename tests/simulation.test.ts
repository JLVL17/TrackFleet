import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCommand,
  advanceSimulation,
  createSimulation,
  positionOnRoute,
} from '../src/data/simulation.ts';
import { roadRoutes } from '../src/data/roadRoutes.ts';

const now = Date.UTC(2026, 10, 2, 14, 0),
  id = 'TF-001';
test('el trazado es una carretera guardada, con extremos geográficos y movimiento por distancia', () => {
  assert.equal(roadRoutes.length, 6);
  for (const route of roadRoutes) {
    assert.ok(route.coordinates.length > 500);
    assert.ok(route.distanceKm > 100);
    assert.deepEqual(positionOnRoute(route, 0), [route.coordinates[0][1], route.coordinates[0][0]]);
    const end = route.coordinates.at(-1)!;
    assert.deepEqual(
      positionOnRoute(route, 100).map((n) => +n.toFixed(6)),
      [end[1], end[0]],
    );
  }
  let state = createSimulation(now, 'clean');
  assert.equal(advanceSimulation(state, 1), state);
  state = applyCommand(state, { type: 'play' });
  const next = advanceSimulation(state, 1);
  assert.ok(next.vehicles[0].progress > 0);
  assert.equal(state.vehicles[0].progress, 0);
  assert.notDeepEqual(next.vehicles[0].position, state.vehicles[0].position);
});
test('una parada y un SOS detienen solamente su vehículo; resolver requiere reanudar', () => {
  let state = applyCommand(createSimulation(now, 'clean'), { type: 'play' });
  state = applyCommand(state, { type: 'stop', vehicleId: id, reason: 'Descanso' });
  state = advanceSimulation(state, 1);
  assert.equal(state.vehicles[0].progress, 0);
  assert.ok(state.vehicles[1].progress > 0);
  state = applyCommand(state, { type: 'resume', vehicleId: id });
  state = applyCommand(state, { type: 'sos', vehicleId: id });
  const revision = state.revision;
  assert.equal(applyCommand(state, { type: 'sos', vehicleId: id }).revision, revision);
  assert.throws(() => applyCommand(state, { type: 'resume', vehicleId: id }));
  state = applyCommand(state, { type: 'network', vehicleId: id, mode: 'lte' });
  assert.equal(state.vehicles[0].status, 'sos');
  state = applyCommand(state, { type: 'resolve', vehicleId: id, reason: 'Asistencia completada' });
  assert.equal(state.vehicles[0].phase, 'stopped');
  state = applyCommand(state, { type: 'resume', vehicleId: id });
  assert.equal(state.vehicles[0].phase, 'driving');
});
test('la cobertura automática usa LoRa y respeta la indisponibilidad del respaldo', () => {
  let state = createSimulation(now, 'clean');
  state = applyCommand(state, { type: 'seek', vehicleId: id, progress: 35 });
  assert.equal(state.vehicles[0].network, 'lora');
  state = applyCommand(state, { type: 'lora', enabled: false });
  assert.equal(state.vehicles[0].network, 'offline');
  state = applyCommand(state, { type: 'seek', vehicleId: id, progress: 50 });
  assert.equal(state.vehicles[0].network, 'lte');
});
test('Offline congela el marcador y retiene el SOS hasta recibir confirmación de reconexión', () => {
  let state = applyCommand(createSimulation(now, 'clean'), { type: 'play' });
  state = applyCommand(state, { type: 'network', vehicleId: id, mode: 'offline' });
  const reported = [...state.vehicles[0].position];
  state = advanceSimulation(state, 2);
  assert.deepEqual(state.vehicles[0].position, reported);
  assert.ok(state.vehicles[0].progress > state.vehicles[0].reportedProgress);
  state = applyCommand(state, { type: 'sos', vehicleId: id });
  assert.equal(state.vehicles[0].status, 'offline');
  assert.equal(state.vehicles[0].outbox.length, 1);
  assert.equal(state.vehicles[0].reportedSpeed, 72);
  assert.equal(
    state.events.some((event) => event.title === 'Alerta SOS recibida'),
    false,
  );
  state = applyCommand(state, { type: 'network', vehicleId: id, mode: 'lte' });
  assert.equal(state.vehicles[0].status, 'sos');
  assert.equal(state.vehicles[0].outbox.length, 0);
  assert.notDeepEqual(state.vehicles[0].position, reported);
  assert.equal(
    state.events.filter((event) => event.title === 'Alerta SOS recibida' && event.delayed).length,
    1,
  );
  state = applyCommand(state, { type: 'network', vehicleId: id, mode: 'lte' });
  assert.equal(state.events.filter((event) => event.title === 'Alerta SOS recibida').length, 1);
});
test('llegada, reasignación y posiciones inválidas mantienen estados coherentes', () => {
  let state = applyCommand(createSimulation(now, 'clean'), { type: 'arrive', vehicleId: id });
  assert.equal(state.vehicles[0].progress, 100);
  assert.equal(state.vehicles[0].speed, 0);
  assert.throws(() => applyCommand(state, { type: 'stop', vehicleId: id }));
  assert.throws(() => applyCommand(state, { type: 'seek', vehicleId: id, progress: NaN }));
  assert.throws(() => applyCommand(state, { type: 'speed', value: Infinity }));
  state = applyCommand(state, {
    type: 'assign',
    vehicleId: id,
    routeId: 'RT-003',
    reason: 'Reasignación por cierre del camino',
  });
  assert.equal(state.vehicles[0].origin, 'Oruro');
  assert.equal(state.vehicles[0].progress, 0);
  assert.equal(state.vehicles[0].phase, 'stopped');
});
test('la demo guiada muestra parada, LoRa, Offline, cola entregada y SOS; puede completarse', () => {
  let state = createSimulation(now, 'guided');
  const networks = new Set<string>();
  let sawStop = false,
    sawSos = false;
  for (let i = 0; i < 1500 && state.playing; i++) {
    state = advanceSimulation(state, 1);
    for (const vehicle of state.vehicles) {
      networks.add(vehicle.network);
      if (vehicle.holdSeconds > 0) sawStop = true;
      if (vehicle.sos) {
        sawSos = true;
        state = applyCommand(state, {
          type: 'resolve',
          vehicleId: vehicle.id,
          reason: 'Asistencia completada',
        });
        state = applyCommand(state, { type: 'resume', vehicleId: vehicle.id });
      }
    }
  }
  assert.ok(sawStop && sawSos);
  assert.ok(networks.has('lora') && networks.has('offline'));
  assert.ok(state.events.some((event) => event.delayed));
  assert.ok(state.vehicles.every((vehicle) => vehicle.phase === 'arrived'));
  assert.equal(state.playing, false);
});
