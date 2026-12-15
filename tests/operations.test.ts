import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, createSimulation, pendingSOS } from '../src/data/simulation.ts';
import { fleetAnswer } from '../src/data/fleetAssistant.ts';
import { historyCsv } from '../src/data/historyCsv.ts';

test('reinicios sucesivos tienen identificadores únicos y todas las alarmas pueden confirmarse', () => {
  let state = createSimulation(1000);
  state = applyCommand(state, { type: 'reset', scenario: 'initial' }, 1000);
  state = applyCommand(state, { type: 'reset', scenario: 'initial' }, 1000);
  const alerts = pendingSOS(state);
  assert.equal(new Set(alerts.map((a) => a.id)).size, alerts.length);
  for (const alert of alerts)
    state = applyCommand(state, { type: 'acknowledge', alertId: alert.id, actor: 'Operador' });
  assert.equal(pendingSOS(state).length, 0);
});

test('CSV conserva motivos con comillas y saltos de línea sin ejecutar fórmulas de celdas', () => {
  const csv = historyCsv([
    {
      id: 'test',
      time: '12:00',
      vehicle: 'TF-001',
      title: 'Parada',
      detail: '=SUM(1,2)\nNeumático "dañado"',
      type: 'warning',
    },
  ]);
  assert.ok(csv.startsWith('\ufeff'));
  assert.ok(csv.includes('"\'=SUM(1,2)\nNeumático ""dañado"""'));
});

test('SOS persiste tras historial y reset, confirmar es compartido e idempotente, resolver es otra acción', () => {
  let state = createSimulation(1000, 'clean');
  assert.throws(() =>
    applyCommand(state, { type: 'assign', vehicleId: 'TF-001', routeId: 'RT-003' }),
  );
  state = applyCommand(state, { type: 'sos', vehicleId: 'TF-001' }, 2000);
  const id = pendingSOS(state)[0].id;
  for (let n = 0; n < 270; n++)
    state = applyCommand(state, { type: 'seek', vehicleId: 'TF-002', progress: 1 });
  assert.equal(
    state.events.some((e) => e.id === id),
    false,
  );
  assert.equal(pendingSOS(state)[0].id, id);
  assert.throws(() =>
    applyCommand(state, { type: 'resolve-alert', alertId: id, reason: 'Asistencia finalizada' }),
  );
  const before = state;
  state = applyCommand(state, { type: 'acknowledge', alertId: id, actor: 'Operador A' }, 3000);
  assert.equal(pendingSOS(state).length, 0);
  assert.equal(before.alerts[0].acknowledgedAt, undefined);
  assert.equal(state.vehicles[0].sos, true);
  assert.equal(state.alerts[0].acknowledgedBy, 'Operador A');
  const twice = applyCommand(
    state,
    { type: 'acknowledge', alertId: id, actor: 'Operador B' },
    4000,
  );
  assert.equal(twice, state);
  state = applyCommand(state, { type: 'sos', vehicleId: 'TF-002' });
  assert.equal(pendingSOS(state).length, 1);
  state = applyCommand(state, { type: 'reset', scenario: 'clean' }, 5000);
  assert.equal(pendingSOS(state).length, 1);
  assert.equal(state.alerts.find((a) => a.id === id)?.acknowledgedBy, 'Operador A');
  state = applyCommand(
    state,
    { type: 'resolve-alert', alertId: id, reason: 'Asistencia finalizada' },
    6000,
  );
  assert.equal(state.alerts.find((a) => a.id === id)?.resolvedAt, 6000);
});

test('SOS offline sólo dispara alarma al entregarse; una alerta nueva vuelve a sonar', () => {
  let state = createSimulation(1000, 'clean');
  state = applyCommand(state, { type: 'network', vehicleId: 'TF-001', mode: 'offline' });
  state = applyCommand(state, { type: 'sos', vehicleId: 'TF-001' });
  assert.equal(pendingSOS(state).length, 0);
  state = applyCommand(state, { type: 'network', vehicleId: 'TF-001', mode: 'lte' });
  const alert = pendingSOS(state)[0];
  state = applyCommand(state, { type: 'acknowledge', alertId: alert.id, actor: 'Operador' });
  state = applyCommand(state, {
    type: 'resolve-alert',
    alertId: alert.id,
    reason: 'Mecánico atendió el incidente',
  });
  assert.equal(state.vehicles[0].phase, 'stopped');
  state = applyCommand(state, { type: 'sos', vehicleId: 'TF-001' });
  assert.equal(pendingSOS(state).length, 1);
  assert.notEqual(pendingSOS(state)[0].id, alert.id);
});

test('justificaciones se validan en el dominio y el asistente conserva incertidumbre offline', () => {
  let state = createSimulation(1000, 'clean');
  for (const reason of [undefined, '', '    ', 'abcd', 'x'.repeat(501)])
    assert.throws(() => applyCommand(state, { type: 'stop', vehicleId: 'TF-001', reason }));
  state = applyCommand(state, {
    type: 'stop',
    vehicleId: 'TF-001',
    reason: '  Neumático dañado  ',
  });
  assert.match(fleetAnswer(state, 'Paradas y motivos'), /Neumático dañado/);
  state = applyCommand(state, { type: 'network', vehicleId: 'TF-001', mode: 'offline' });
  assert.match(fleetAnswer(state, 'Dónde está TF-001'), /Sin ETA actualizada/);
  assert.match(fleetAnswer(state, 'Dónde está TF-999'), /No encuentro/);
  assert.match(fleetAnswer(state, 'Consulta desconocida'), /Sólo puedo ayudarte/);
  assert.throws(() => fleetAnswer(state, ''));
});

test('el asistente distingue cantidades y consultas de seguimiento sin ampliar el acceso', () => {
  const state = createSimulation(1000);
  assert.match(fleetAnswer(state, '¿Cuántos vehículos hay?'), /6 unidades registradas/);
  assert.match(fleetAnswer(state, '¿Cuántas unidades sin señal hay?'), /1 unidades sin señal/);
  assert.match(
    fleetAnswer(state, '¿Cuántos conductores hay?'),
    /6 conductores con unidad asignada/,
  );
  const answer = fleetAnswer(state, 'Y su velocidad', { role: 'admin' }, 'TF-001');
  assert.match(answer, /TF-001/);
  assert.doesNotMatch(answer, /TF-002/);
  assert.match(
    fleetAnswer(state, 'Cuántos conductores hay', { role: 'driver', vehicleId: 'TF-001' }),
    /Por privacidad/,
  );
});
