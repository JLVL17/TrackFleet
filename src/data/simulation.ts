import { vehicles as seeds, initialEvents } from './mockData.ts';
import type { Vehicle, FleetEvent } from './mockData.ts';
import { roadRoutes } from './roadRoutes.ts';
import type { RoadRoute } from './roadRoutes.ts';

export type Network = 'lte' | 'lora' | 'offline';
export type NetworkMode = Network | 'auto';
export type Position = [number, number]; // latitude, longitude
export interface SimulationEvent extends FleetEvent {
  timestamp: number;
  delayed?: boolean;
}
export interface SOSAlert {
  id: string;
  vehicleId: string;
  driver: string;
  position: Position | null;
  createdAt: number;
  acknowledgedAt?: number;
  acknowledgedBy?: string;
  resolvedAt?: number;
}
export interface SimVehicle extends Vehicle {
  routeId: string;
  phase: 'driving' | 'stopped' | 'arrived';
  network: Network;
  networkMode: NetworkMode;
  sos: boolean;
  sosReported: boolean;
  position: Position;
  actualPosition: Position;
  reportedProgress: number;
  reportedSpeed: number;
  lastReportAt: number;
  cruiseSpeed: number;
  fired: string[];
  holdSeconds: number;
  outageSeconds: number;
  outbox: SimulationEvent[];
}
export interface SimulationState {
  revision: number;
  sessionId: string;
  sequence: number;
  playing: boolean;
  speed: number;
  elapsed: number;
  startedAt: number;
  guided: boolean;
  loraEnabled: boolean;
  vehicles: SimVehicle[];
  events: SimulationEvent[];
  alerts: SOSAlert[];
}
export type SimulationCommand =
  | { type: 'play' | 'pause' }
  | { type: 'speed'; value: number }
  | { type: 'reset'; scenario?: 'initial' | 'clean' | 'guided' }
  | { type: 'lora'; enabled: boolean }
  | { type: 'acknowledge'; alertId: string; actor: string }
  | { type: 'resolve-alert'; alertId: string; reason: string }
  | { type: 'stop' | 'resume' | 'arrive' | 'sos' | 'resolve'; vehicleId: string; reason?: string }
  | { type: 'network'; vehicleId: string; mode: NetworkMode }
  | { type: 'seek'; vehicleId: string; progress: number }
  | { type: 'assign'; vehicleId: string; routeId: string; reason?: string };

const MAX_EVENTS = 250;
export function justification(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length < 5 || value.trim().length > 500)
    throw new Error('Escribe una justificación de 5 a 500 caracteres');
  return value.trim();
}
export function registerSOS(state: SimulationState, event: SimulationEvent, vehicle?: SimVehicle) {
  if (state.alerts.some((alert) => alert.id === event.id)) return;
  state.alerts.push({
    id: event.id,
    vehicleId: event.vehicle,
    driver: vehicle?.driver ?? 'Dispositivo físico',
    position: vehicle ? [...vehicle.position] : null,
    createdAt: event.timestamp,
  });
}
export const pendingSOS = (state: SimulationState) =>
  state.alerts.filter((alert) => !alert.acknowledgedAt);
export const activeSOSCount = (state: Pick<SimulationState, 'alerts'>) =>
  state.alerts.filter((alert) => !alert.resolvedAt).length;
export const SPEEDS = [1, 60, 300, 600, 1200] as const;
export const routeById = (id: string) => roadRoutes.find((route) => route.id === id)!;
const radians = (value: number) => (value * Math.PI) / 180;
export function distanceBetween(a: number[], b: number[]) {
  const dLat = radians(b[1] - a[1]),
    dLng = radians(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a[1])) * Math.cos(radians(b[1])) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
const distances = new Map<string, number[]>();
function lengths(route: RoadRoute) {
  let result = distances.get(route.id);
  if (!result) {
    result = [0];
    for (let i = 1; i < route.coordinates.length; i++)
      result.push(result[i - 1] + distanceBetween(route.coordinates[i - 1], route.coordinates[i]));
    distances.set(route.id, result);
  }
  return result;
}
export function positionOnRoute(route: RoadRoute, progress: number): Position {
  const cumulative = lengths(route),
    target = (cumulative.at(-1)! * Math.max(0, Math.min(100, progress))) / 100;
  let low = 1,
    high = cumulative.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (cumulative[middle] < target) low = middle + 1;
    else high = middle;
  }
  const start = route.coordinates[low - 1],
    end = route.coordinates[low];
  const fraction = (target - cumulative[low - 1]) / (cumulative[low] - cumulative[low - 1] || 1);
  return [start[1] + (end[1] - start[1]) * fraction, start[0] + (end[0] - start[0]) * fraction];
}
export function inBlindZone(progress: number) {
  return progress >= 30 && progress < 48;
}
export function coverageSegment(route: RoadRoute): Position[] {
  const cumulative = lengths(route),
    total = cumulative.at(-1)!;
  return [
    positionOnRoute(route, 30),
    ...route.coordinates
      .filter((_, index) => cumulative[index] >= total * 0.3 && cumulative[index] <= total * 0.48)
      .map(([lng, lat]) => [lat, lng] as Position),
    positionOnRoute(route, 48),
  ];
}
function desiredNetwork(vehicle: SimVehicle, state: SimulationState): Network {
  const mode =
    vehicle.networkMode === 'auto'
      ? inBlindZone(vehicle.progress)
        ? 'lora'
        : 'lte'
      : vehicle.networkMode;
  return mode === 'lora' && !state.loraEnabled ? 'offline' : mode;
}
function clock(state: SimulationState) {
  return state.startedAt + state.elapsed * 1000;
}
function emit(
  state: SimulationState,
  vehicle: SimVehicle | null,
  title: string,
  detail: string,
  type: FleetEvent['type'] = 'info',
  force = false,
) {
  const timestamp = clock(state);
  const event: SimulationEvent = {
    id: `${state.sessionId}-${++state.sequence}`,
    vehicle: vehicle?.id ?? 'SIM',
    title,
    detail,
    type,
    timestamp,
    time: new Intl.DateTimeFormat('es-BO', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: 'America/La_Paz',
    }).format(timestamp),
  };
  if (vehicle && vehicle.network === 'offline' && !force) vehicle.outbox.push(event);
  else {
    state.events.unshift(event);
    if (type === 'danger' && title.includes('SOS')) registerSOS(state, event, vehicle ?? undefined);
  }
  if (state.events.length > MAX_EVENTS) state.events.length = MAX_EVENTS;
  if (vehicle && vehicle.outbox.length > MAX_EVENTS) vehicle.outbox.length = MAX_EVENTS;
}
function telemetry(state: SimulationState, vehicle: SimVehicle, announce = true) {
  const network = desiredNetwork(vehicle, state),
    previous = vehicle.network;
  vehicle.network = network;
  if (previous !== network && announce)
    emit(
      state,
      vehicle,
      network === 'lte'
        ? 'Conexión LTE restaurada'
        : network === 'lora'
          ? 'Red LoRa de contingencia activa'
          : 'Telemetría desconectada',
      `${vehicle.driver} · ${network === 'lte' ? 'Red celular' : network === 'lora' ? 'Sin cobertura celular' : 'Última ubicación conservada'}`,
      network === 'lte' ? 'success' : 'warning',
      true,
    );
  vehicle.actualPosition = positionOnRoute(routeById(vehicle.routeId), vehicle.progress);
  if (network !== 'offline') {
    vehicle.position = [...vehicle.actualPosition];
    vehicle.reportedProgress = vehicle.progress;
    vehicle.reportedSpeed = vehicle.speed;
    vehicle.lastReportAt = state.elapsed;
    vehicle.sosReported = vehicle.sos;
    if (vehicle.outbox.length) {
      const pending = vehicle.outbox.splice(0).map((event) => ({
        ...event,
        delayed: true,
        detail: `${event.detail} · Recibido tras reconexión`,
      }));
      for (const event of pending)
        if (event.type === 'danger' && event.title.includes('SOS'))
          registerSOS(state, event, vehicle);
      state.events.unshift(...pending.reverse());
      state.events = state.events.sort((a, b) => b.timestamp - a.timestamp).slice(0, MAX_EVENTS);
    }
  }
  vehicle.status = vehicle.sosReported
    ? 'sos'
    : network === 'offline'
      ? 'offline'
      : network === 'lora'
        ? 'lora'
        : 'route';
  vehicle.eta =
    vehicle.phase === 'arrived'
      ? 'Llegó a destino'
      : vehicle.sos
        ? 'Atención SOS'
        : vehicle.phase === 'stopped'
          ? 'En parada'
          : new Intl.DateTimeFormat('es-BO', {
              hour: '2-digit',
              minute: '2-digit',
              hourCycle: 'h23',
              timeZone: 'America/La_Paz',
            }).format(
              clock(state) +
                ((vehicle.distance * (1 - vehicle.progress / 100)) / vehicle.cruiseSpeed) * 3600000,
            );
}
export function createSimulation(
  now = Date.now(),
  scenario: 'initial' | 'clean' | 'guided' = 'initial',
): SimulationState {
  const clean = scenario !== 'initial';
  const state: SimulationState = {
    revision: 0,
    sessionId: String(now),
    sequence: 0,
    playing: scenario === 'guided',
    speed: 1200,
    elapsed: 0,
    startedAt: now,
    guided: scenario === 'guided',
    loraEnabled: true,
    vehicles: [],
    events: [],
    alerts: [],
  };
  state.vehicles = seeds.map((seed, index) => {
    const route = roadRoutes[index],
      progress = clean ? 0 : seed.progress;
    const network: Network =
      !clean && seed.status === 'offline'
        ? 'offline'
        : !clean && seed.status === 'lora'
          ? 'lora'
          : 'lte';
    return {
      ...seed,
      distance: route.distanceKm,
      progress,
      routeId: route.id,
      phase: 'driving',
      network,
      networkMode: clean ? 'auto' : network,
      sos: !clean && seed.status === 'sos',
      sosReported: !clean && seed.status === 'sos',
      position: positionOnRoute(route, progress),
      actualPosition: positionOnRoute(route, progress),
      reportedProgress: progress,
      reportedSpeed: seed.speed,
      lastReportAt: 0,
      cruiseSpeed: seed.speed || 65,
      fired: [],
      holdSeconds: 0,
      outageSeconds: 0,
      outbox: [],
    };
  });
  if (!clean)
    state.events = initialEvents.map((event, index) => ({
      ...event,
      id: `${state.sessionId}-seed-${event.id}`,
      timestamp: now - index * 60000,
    }));
  for (const vehicle of state.vehicles) {
    vehicle.speed = vehicle.sos ? 0 : vehicle.cruiseSpeed;
    telemetry(state, vehicle, false);
    if (vehicle.sosReported) {
      const event = state.events.find(
        (item) => item.vehicle === vehicle.id && item.type === 'danger',
      );
      registerSOS(
        state,
        event ?? {
          id: `${state.sessionId}-initial-${vehicle.id}`,
          vehicle: vehicle.id,
          title: 'Alerta SOS recibida',
          detail: vehicle.driver,
          type: 'danger',
          timestamp: now,
          time: '',
        },
        vehicle,
      );
    }
  }
  emit(
    state,
    null,
    scenario === 'guided' ? 'Demostración guiada iniciada' : 'Simulador preparado',
    'Datos ficticios · Sin GPS ni comunicaciones reales',
  );
  return state;
}
function clone(state: SimulationState): SimulationState {
  return {
    ...state,
    events: [...state.events],
    alerts: state.alerts.map((alert) => ({ ...alert })),
    vehicles: state.vehicles.map((vehicle) => ({
      ...vehicle,
      fired: [...vehicle.fired],
      outbox: [...vehicle.outbox],
    })),
  };
}
export function applyCommand(
  current: SimulationState,
  command: SimulationCommand,
  now = Date.now(),
): SimulationState {
  if (!command || typeof command !== 'object') throw new Error('Comando inválido');
  if (command.type === 'reset') {
    if (command.scenario && !['initial', 'clean', 'guided'].includes(command.scenario))
      throw new Error('Escenario inválido');
    const fresh = createSimulation(
      Math.max(now, Number(current.sessionId) + 1),
      command.scenario ?? 'clean',
    );
    // Un reinicio de la demo no equivale a confirmar una emergencia recibida.
    fresh.alerts = [
      ...current.alerts.filter((alert) => !alert.resolvedAt).map((alert) => ({ ...alert })),
      ...fresh.alerts,
    ];
    fresh.revision = current.revision + 1;
    return fresh;
  }
  const state = clone(current);
  if (command.type === 'play' || command.type === 'pause') state.playing = command.type === 'play';
  else if (command.type === 'speed') {
    if (!(SPEEDS as readonly number[]).includes(command.value))
      throw new Error('Velocidad inválida');
    state.speed = command.value;
  } else if (command.type === 'lora') {
    if (typeof command.enabled !== 'boolean') throw new Error('Preferencia LoRa inválida');
    state.loraEnabled = command.enabled;
    for (const vehicle of state.vehicles) telemetry(state, vehicle);
  } else if (command.type === 'resolve-alert') {
    const alert = state.alerts.find((item) => item.id === command.alertId);
    if (!alert) throw new Error('Alerta no encontrada');
    if (!alert.acknowledgedAt) throw new Error('Confirma primero que viste la alarma');
    if (alert.resolvedAt) return current;
    const reason = justification(command.reason);
    const vehicle = state.vehicles.find((v) => v.id === alert.vehicleId);
    if (vehicle?.sos)
      return applyCommand(state, { type: 'resolve', vehicleId: vehicle.id, reason }, now);
    alert.resolvedAt = now;
    emit(state, null, 'SOS atendido', `${alert.vehicleId} · ${reason}`, 'success', true);
  } else if (command.type === 'acknowledge') {
    const alert = state.alerts.find((item) => item.id === command.alertId);
    if (!alert) throw new Error('Alerta no encontrada');
    if (alert.acknowledgedAt) return current;
    if (typeof command.actor !== 'string' || !command.actor.trim() || command.actor.length > 100)
      throw new Error('Identifica al administrador que vio la alarma');
    alert.acknowledgedAt = now;
    alert.acknowledgedBy = command.actor.trim();
    emit(
      state,
      null,
      'Alarma SOS vista',
      `${alert.vehicleId} · ${alert.acknowledgedBy}`,
      'info',
      true,
    );
  } else {
    const vehicle = state.vehicles.find(
      (item) => item.id === ('vehicleId' in command ? command.vehicleId : ''),
    );
    if (!vehicle) throw new Error('Vehículo no encontrado');
    switch (command.type) {
      case 'network':
        if (!['auto', 'lte', 'lora', 'offline'].includes(command.mode))
          throw new Error('Red inválida');
        vehicle.networkMode = command.mode;
        telemetry(state, vehicle);
        break;
      case 'stop':
        if (vehicle.phase !== 'driving' || vehicle.sos)
          throw new Error('El vehículo no puede reportar otra parada');
        justification(command.reason);
        vehicle.phase = 'stopped';
        vehicle.speed = 0;
        vehicle.holdSeconds = 0;
        emit(state, vehicle, 'Parada reportada', justification(command.reason), 'warning');
        break;
      case 'resume':
        if (vehicle.sos || vehicle.phase !== 'stopped')
          throw new Error('Resuelve el SOS o inicia un viaje antes de reanudar');
        vehicle.phase = 'driving';
        vehicle.holdSeconds = 0;
        vehicle.speed = vehicle.cruiseSpeed;
        emit(state, vehicle, 'Viaje reanudado', vehicle.driver, 'success');
        break;
      case 'arrive':
        if (vehicle.sos) throw new Error('Resuelve el SOS antes de confirmar llegada');
        if (vehicle.phase === 'arrived') return current;
        vehicle.phase = 'arrived';
        vehicle.progress = 100;
        vehicle.speed = 0;
        vehicle.holdSeconds = 0;
        emit(
          state,
          vehicle,
          'Llegada a destino registrada',
          `${vehicle.driver} · ${vehicle.destination}`,
          'success',
        );
        break;
      case 'sos':
        if (vehicle.sos) return current;
        vehicle.sos = true;
        vehicle.speed = 0;
        emit(
          state,
          vehicle,
          'Alerta SOS recibida',
          `${vehicle.driver} · Problema reportado`,
          'danger',
        );
        break;
      case 'resolve':
        if (!vehicle.sos) throw new Error('Este vehículo no tiene una alerta SOS');
        justification(command.reason);
        vehicle.sos = false;
        vehicle.sosReported = false;
        vehicle.phase = vehicle.progress >= 100 ? 'arrived' : 'stopped';
        vehicle.speed = 0;
        emit(
          state,
          vehicle,
          'SOS atendido',
          `${justification(command.reason)} · Reanudar viaje manualmente`,
          'success',
        );
        for (const alert of state.alerts)
          if (alert.vehicleId === vehicle.id && !alert.resolvedAt) alert.resolvedAt = now;
        break;
      case 'seek':
        if (!Number.isFinite(command.progress) || command.progress < 0 || command.progress > 100)
          throw new Error('Progreso fuera de rango');
        vehicle.progress = command.progress;
        vehicle.phase = command.progress >= 100 ? 'arrived' : 'stopped';
        vehicle.speed = 0;
        vehicle.holdSeconds = 0;
        emit(
          state,
          vehicle,
          'Posición de simulación ajustada',
          `${command.progress.toFixed(0)}% del recorrido`,
        );
        break;
      case 'assign': {
        if (vehicle.sos) throw new Error('Atiende la alerta SOS antes de asignar una ruta');
        const reason = justification(command.reason);
        const route = roadRoutes.find((item) => item.id === command.routeId);
        if (!route) throw new Error('Ruta no encontrada');
        Object.assign(vehicle, {
          routeId: route.id,
          origin: route.origin,
          destination: route.destination,
          distance: route.distanceKm,
          progress: 0,
          phase: 'stopped',
          speed: 0,
          fired: [],
          holdSeconds: 0,
          outageSeconds: 0,
        });
        emit(
          state,
          vehicle,
          'Nueva ruta asignada',
          `${route.origin} → ${route.destination} · ${reason}`,
          'info',
        );
        break;
      }
      default:
        throw new Error('Tipo de comando no permitido');
    }
    telemetry(state, vehicle);
  }
  state.revision++;
  return state;
}
export function advanceSimulation(current: SimulationState, realSeconds: number): SimulationState {
  if (!current.playing || !Number.isFinite(realSeconds) || realSeconds <= 0) return current;
  const seconds = Math.min(realSeconds, 5),
    state = clone(current);
  state.elapsed += seconds * state.speed;
  for (const vehicle of state.vehicles) {
    if (vehicle.outageSeconds > 0) {
      vehicle.outageSeconds = Math.max(0, vehicle.outageSeconds - seconds);
      if (!vehicle.outageSeconds) vehicle.networkMode = 'auto';
    }
    if (vehicle.phase === 'stopped' && vehicle.holdSeconds > 0 && !vehicle.sos) {
      vehicle.holdSeconds = Math.max(0, vehicle.holdSeconds - seconds);
      if (!vehicle.holdSeconds) {
        vehicle.phase = 'driving';
        emit(
          state,
          vehicle,
          'Parada finalizada',
          'Reanudación automática del escenario guiado',
          'success',
        );
      }
    }
    if (vehicle.phase !== 'driving' || vehicle.sos) {
      vehicle.speed = 0;
      telemetry(state, vehicle);
      continue;
    }
    vehicle.speed = vehicle.cruiseSpeed;
    vehicle.progress = Math.min(
      100,
      vehicle.progress + ((vehicle.speed * seconds * state.speed) / 3600 / vehicle.distance) * 100,
    );
    if (
      state.guided &&
      vehicle.id === 'TF-001' &&
      vehicle.progress >= 12 &&
      !vehicle.fired.includes('stop')
    ) {
      vehicle.fired.push('stop');
      vehicle.progress = 12;
      vehicle.phase = 'stopped';
      vehicle.holdSeconds = 5;
      vehicle.speed = 0;
      emit(
        state,
        vehicle,
        'Parada programada',
        'Escenario guiado · Reanuda en 5 segundos',
        'warning',
      );
    }
    if (
      state.guided &&
      vehicle.id === 'TF-004' &&
      vehicle.progress >= 62 &&
      !vehicle.fired.includes('sos')
    ) {
      vehicle.fired.push('sos');
      vehicle.progress = 62;
      vehicle.sos = true;
      vehicle.speed = 0;
      emit(
        state,
        vehicle,
        'Alerta SOS recibida',
        'Escenario guiado · Atiende el incidente desde los controles',
        'danger',
      );
    }
    if (
      state.guided &&
      vehicle.id === 'TF-002' &&
      vehicle.progress >= 55 &&
      !vehicle.fired.includes('offline')
    ) {
      vehicle.fired.push('offline');
      vehicle.networkMode = 'offline';
      vehicle.outageSeconds = 5;
      telemetry(state, vehicle);
      emit(
        state,
        vehicle,
        'Punto de control sin señal',
        'Evento retenido por el simulador hasta la reconexión',
      );
    }
    if (vehicle.progress >= 100) {
      vehicle.phase = 'arrived';
      vehicle.speed = 0;
      emit(
        state,
        vehicle,
        'Llegada a destino registrada',
        `${vehicle.driver} · ${vehicle.destination}`,
        'success',
      );
    }
    telemetry(state, vehicle);
  }
  if (state.vehicles.every((vehicle) => vehicle.phase === 'arrived')) {
    state.playing = false;
    emit(state, null, 'Simulación finalizada', 'Todos los vehículos llegaron a destino', 'success');
  }
  state.revision++;
  return state;
}
