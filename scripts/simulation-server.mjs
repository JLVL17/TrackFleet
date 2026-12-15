import http from 'node:http';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { advanceSimulation, applyCommand, createSimulation } from '../src/data/simulation.ts';
import { createHardwareStore } from './hardware-store.mjs';
import { createCommunicationsStore } from './communications-store.mjs';
import { createPushStore } from './push-store.mjs';
import { createGenerativeAssistant } from './generative-assistant.mjs';
import { createWorkspaceStore, scopedState } from './workspace-store.mjs';
import { resolve } from 'node:path';

export function startSimulationServer({
  port = 8787,
  host = '0.0.0.0',
  tick = true,
  dataDir = port === 0 ? null : resolve('.data'),
  bootstrapPassword,
  deviceKey,
  assistantOptions = port === 0 ? { enabled: false } : undefined,
} = {}) {
  const assistant = createGenerativeAssistant(assistantOptions);
  const hardware = createHardwareStore({ dataDir });
  const workspace = createWorkspaceStore({ dataDir, bootstrapPassword, deviceKey });
  let state = createSimulation(),
    previous = Date.now();
  state = workspace.configure(state);
  function restorePhysicalSOS() {
    const records = hardware.history();
    const eventIds = new Set(state.events.map((event) => event.id));
    const alertIds = new Set(state.alerts.map((alert) => alert.id));
    for (const record of records) {
      if (!eventIds.has(record.id))
        state.events.push({
          id: record.id,
          vehicle: 'TF-HW01',
          title: 'SOS del dispositivo físico',
          detail: `SOS físico #${record.counter} · Recibido por ${record.link === 'lora' ? 'LoRa' : 'Wi-Fi'} · Prototipo GPS real`,
          type: 'danger',
          timestamp: record.timestamp,
          time: new Intl.DateTimeFormat('es-BO', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'America/La_Paz',
          }).format(record.timestamp),
        });
      if (!alertIds.has(record.id))
        state.alerts.push({
          id: record.id,
          vehicleId: 'TF-HW01',
          driver: 'Dispositivo físico',
          position: record.position,
          createdAt: record.timestamp,
          acknowledgedAt: record.acknowledgedAt,
          acknowledgedBy: record.acknowledgedBy,
          resolvedAt: record.resolvedAt,
        });
    }
    state.events.sort((a, b) => b.timestamp - a.timestamp);
  }
  restorePhysicalSOS();
  const push = createPushStore();
  const communications = createCommunicationsStore(
    state.vehicles.map((v) => v.id),
    (message) =>
      push.notify({
        role: message.sender === 'driver' ? 'admin' : 'driver',
        vehicleId: message.vehicleId,
        title: `Chat · ${message.vehicleId}`,
        body: 'Tienes un nuevo mensaje en TrackFleet.',
        data: { type: 'chat', vehicleId: message.vehicleId },
      }),
    workspace.assignments(),
  );
  function notifyChanges(before) {
    for (const alert of state.alerts.filter((a) => !before.alerts.some((old) => old.id === a.id)))
      push.notify({
        title: `SOS · ${alert.vehicleId}`,
        body: `${alert.driver} necesita atención. Abre TrackFleet para confirmar.`,
        data: { type: 'sos', alertId: alert.id },
        sos: true,
      });
    for (const event of state.events.filter(
      (e) =>
        !before.events.some((old) => old.id === e.id) && e.type !== 'danger' && e.vehicle !== 'SIM',
    ))
      push.notify({
        title: `${event.vehicle} · ${event.title}`,
        body: event.detail,
        data: { type: 'event', eventId: event.id },
      });
  }
  function allowedOrigin(origin) {
    if (!origin) return true;
    try {
      const url = new URL(origin);
      // Wi-Fi / DHCP can change while the coordinator is running.
      const allowedHosts = new Set([
        'localhost',
        '127.0.0.1',
        '[::1]',
        ...Object.values(os.networkInterfaces())
          .flat()
          .filter(Boolean)
          .map((item) => item.address),
      ]);
      return (
        ['http:', 'https:'].includes(url.protocol) &&
        allowedHosts.has(url.hostname) &&
        ['5173', '5174', '8081', '8082', '4173'].includes(url.port)
      );
    } catch {
      return false;
    }
  }
  const server = http.createServer(async (request, response) => {
    if (!allowedOrigin(request.headers.origin)) {
      response.writeHead(403);
      response.end('Origen no permitido');
      return;
    }
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': request.headers.origin || '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Device-Key',
      Vary: 'Origin',
      'X-Content-Type-Options': 'nosniff',
    };
    const send = (code, body) => {
      response.writeHead(code, headers);
      response.end(JSON.stringify(body));
    };
    if (request.method === 'OPTIONS') {
      send(204, null);
      return;
    }
    const url = new URL(request.url, 'http://localhost');
    const path = url.pathname;
    const identity = workspace.authenticate(request.headers.authorization);
    if (
      path.startsWith('/api/') &&
      !['/api/auth/login', '/api/hardware/telemetry'].includes(path) &&
      !identity
    ) {
      send(401, { error: 'Inicia sesión para continuar' });
      return;
    }
    if (
      identity?.mustChangePassword &&
      !['/api/auth/me', '/api/auth/profile', '/api/auth/logout'].includes(path)
    ) {
      send(403, { error: 'Cambia tu contraseña temporal para continuar' });
      return;
    }
    if (
      path === '/api/hardware/telemetry' &&
      !workspace.hardwareAllowed(request.headers['x-device-key'])
    ) {
      send(401, { error: 'Clave del dispositivo inválida' });
      return;
    }
    if (request.method === 'GET' && path === '/api/auth/me') {
      send(200, { user: workspace.publicIdentity(identity) });
      return;
    }
    if (request.method === 'GET' && path === '/api/catalog') {
      try {
        send(200, workspace.catalog(identity));
      } catch (error) {
        send(error.status || 400, { error: error.message });
      }
      return;
    }
    if (request.method === 'GET' && ['/api/chat', '/api/chat/threads'].includes(path)) {
      try {
        send(
          200,
          path === '/api/chat/threads'
            ? communications.threads(identity)
            : communications.messages(identity, url.searchParams.get('vehicleId')),
        );
      } catch (error) {
        send(403, { error: error.message });
      }
      return;
    }
    if (request.method === 'GET' && path === '/health') {
      send(200, { ok: true, mode: 'demo-memory', revision: state.revision });
      return;
    }
    if (request.method === 'GET' && path === '/api/state') {
      send(200, scopedState(state, identity));
      return;
    }
    if (request.method === 'GET' && path === '/api/hardware') {
      if (identity.role !== 'admin') {
        send(403, { error: 'Dispositivo reservado a administración' });
        return;
      }
      send(200, hardware.snapshot());
      return;
    }
    if (
      !['POST', 'PATCH', 'DELETE'].includes(request.method) ||
      (!path.startsWith('/api/manage/') &&
        ![
          '/api/command',
          '/api/hardware/telemetry',
          '/api/auth/login',
          '/api/auth/logout',
          '/api/auth/profile',
          '/api/chat',
          '/api/chat/read',
          '/api/push',
          '/api/assistant',
        ].includes(path)) ||
      (request.method === 'DELETE' && path !== '/api/push' && !path.startsWith('/api/manage/')) ||
      (request.method === 'PATCH' &&
        path !== '/api/auth/profile' &&
        !path.startsWith('/api/manage/'))
    ) {
      send(404, { error: 'Ruta no encontrada' });
      return;
    }
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of request) {
        bytes += chunk.length;
        if (
          bytes > (path.startsWith('/api/manage/') || path === '/api/auth/profile' ? 750000 : 16384)
        ) {
          send(413, { error: 'Comando demasiado grande' });
          return;
        }
        chunks.push(chunk);
      }
      const command = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
      if (!command || typeof command !== 'object' || Array.isArray(command))
        throw new Error('Datos inválidos');
      if (path === '/api/auth/login') {
        send(200, await workspace.login(command, request.socket.remoteAddress));
        return;
      }
      if (path === '/api/auth/logout') {
        workspace.logout(request.headers.authorization);
        push.removeAccount(identity.id);
        send(200, { ok: true });
        return;
      }
      if (path === '/api/auth/profile') {
        const result = workspace.profile(identity, command, state);
        state = result.state;
        if (result.passwordChanged) push.removeAccount(identity.id);
        send(200, { user: result.user, passwordChanged: result.passwordChanged });
        return;
      }
      if (path.startsWith('/api/manage/')) {
        const match = path.match(/^\/api\/manage\/(users|routes|vehicles)(?:\/([\w-]+))?$/);
        if (!match || (request.method === 'POST' ? !!match[2] : !match[2])) {
          send(404, { error: 'Registro no encontrado' });
          return;
        }
        state = workspace.mutate(identity, match[1], request.method, match[2], command, state);
        communications.syncVehicles(
          state.vehicles.map((v) => v.id),
          workspace.assignments(),
        );
        push.prune(workspace.catalog(identity).users);
        send(200, { ok: true, revision: state.revision });
        return;
      }
      if (path === '/api/chat') {
        send(200, communications.send(identity, command));
        return;
      }
      if (path === '/api/chat/read') {
        send(200, communications.read(identity, command));
        return;
      }
      if (path === '/api/push') {
        send(
          200,
          request.method === 'DELETE'
            ? push.remove(identity, command)
            : push.register(identity, command),
        );
        return;
      }
      if (path === '/api/assistant') {
        const snapshot = state;
        const receivedAt = Date.now();
        const result = await assistant(snapshot, command.question, identity, command.context);
        send(200, {
          ...result,
          revision: snapshot.revision,
          receivedAt,
        });
        return;
      }
      const before = state;
      if (path === '/api/hardware/telemetry') {
        const result = hardware.receive(command);
        if (result.newSOS) {
          state = {
            ...state,
            revision: state.revision + 1,
            alerts: [...state.alerts],
            events: [...state.events],
          };
          restorePhysicalSOS();
          notifyChanges(before);
        }
        send(result.accepted ? 200 : 409, result);
        return;
      }
      if (
        identity.role !== 'admin' &&
        (!['stop', 'resume', 'arrive', 'sos', 'network'].includes(command.type) ||
          command.vehicleId !== identity.vehicleId)
      ) {
        send(403, { error: 'Sólo puedes operar tu unidad asignada' });
        return;
      }
      if (['acknowledge', 'resolve', 'resolve-alert'].includes(command.type)) {
        if (identity?.role !== 'admin') {
          send(403, { error: 'Se requiere identidad de administrador' });
          return;
        }
        if (command.type === 'acknowledge') command.actor = identity.name;
      }
      if (command.type === 'assign') {
        if (!workspace.catalog(identity).routes.some((r) => r.geometryId === command.routeId))
          throw new Error('Corredor no disponible en el catálogo');
        if (
          state.alerts.some((a) => a.vehicleId === command.vehicleId && !a.resolvedAt) ||
          state.vehicles.find((v) => v.id === command.vehicleId)?.outbox.length
        )
          throw new Error('Resuelve los incidentes y sincroniza los eventos antes de reasignar');
      }
      state = applyCommand(state, command);
      if (command.type === 'assign') workspace.recordAssignment(command.vehicleId, command.routeId);
      if (command.type === 'reset') state = workspace.configure(state);
      if (['acknowledge', 'resolve-alert', 'resolve'].includes(command.type))
        hardware.syncAlerts(state.alerts);
      restorePhysicalSOS();
      notifyChanges(before);
      send(200, scopedState(state, identity));
    } catch (error) {
      send(error.status || 400, {
        error: error instanceof Error ? error.message : 'Comando inválido',
      });
    }
  });
  const timer = tick
    ? setInterval(() => {
        const now = Date.now();
        const before = state;
        state = advanceSimulation(state, (now - previous) / 1000);
        restorePhysicalSOS();
        notifyChanges(before);
        previous = now;
      }, 1000)
    : null;
  server.on('close', () => {
    if (timer) clearInterval(timer);
  });
  server.on('error', () => {
    if (timer) clearInterval(timer);
  });
  server.listen(port, host);
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.SIM_PORT || 8787);
  const server = startSimulationServer({ port });
  server.on('listening', () =>
    console.log(`TrackFleet · Coordinador de simulación en memoria http://localhost:${port}`),
  );
  server.on('error', (error) => {
    console.error(`No se pudo iniciar el simulador: ${error.message}`);
    process.exitCode = 1;
  });
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.on(signal, () => server.close(() => process.exit(0)));
}
