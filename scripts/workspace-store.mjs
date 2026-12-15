import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { roadRoutes } from '../src/data/roadRoutes.ts';
import { createSimulation, applyCommand, positionOnRoute } from '../src/data/simulation.ts';

const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};
const text = (value, label, min = 2, max = 100) => {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max)
    fail(`${label}: entre ${min} y ${max} caracteres`);
  return value.trim();
};
const email = (value) => {
  const result = text(value, 'Correo', 5, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) fail('Correo inválido');
  return result;
};
const passwordHash = (password) => {
  text(password, 'Contraseña', 10, 128);
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
};
const verify = (password, hash) => {
  if (typeof password !== 'string' || password.length > 128) return false;
  const [salt, digest] = hash.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(digest, 'hex'));
};
const image = (value = '') => {
  if (value === '' || value === '/images/andes-truck.png') return value;
  if (
    typeof value !== 'string' ||
    value.length > 700000 ||
    !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(value)
  )
    fail('Usa una imagen PNG, JPEG o WebP de hasta 500 KB');
  return value;
};
const publicUser = ({ passwordHash, hiddenEventIds, hiddenAlertIds, ...user }) => user;

export function createWorkspaceStore({ dataDir, bootstrapPassword, deviceKey } = {}) {
  const directory = dataDir ? resolve(dataDir) : null;
  const file = directory && join(directory, 'workspace.json');
  const sessions = new Map(),
    attempts = new Map();
  const tokenKey = (token) => createHash('sha256').update(token).digest('hex');
  let data;
  function persist() {
    if (!directory) return;
    mkdirSync(directory, { recursive: true });
    writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2), { mode: 0o600 });
    renameSync(`${file}.tmp`, file);
  }
  if (file && existsSync(file)) data = JSON.parse(readFileSync(file, 'utf8'));
  else {
    const seeds = createSimulation().vehicles;
    const credentials = [];
    const makeUser = (name, address, role, vehicleId) => {
      const password = bootstrapPassword || `Tf!${randomBytes(12).toString('base64url')}`;
      credentials.push(`${address}\t${password}\t${role}`);
      return {
        id: randomUUID(),
        name,
        email: address,
        role,
        vehicleId,
        phone: '',
        avatar: '',
        accent: 'forest',
        active: true,
        mustChangePassword: true,
        passwordHash: passwordHash(password),
      };
    };
    data = {
      version: 1,
      users: [
        makeUser('Jorge Valencia', 'admin@trackfleet.bo', 'admin', null),
        ...seeds.map((v) =>
          makeUser(v.driver, `${v.id.toLowerCase()}@trackfleet.bo`, 'driver', v.id),
        ),
      ],
      routes: roadRoutes.map((r) => ({
        id: r.id,
        name: `${r.origin} → ${r.destination}`,
        geometryId: r.id,
        notes: '',
      })),
      vehicles: seeds.map((v) => ({
        id: v.id,
        plate: v.plate,
        model: v.model,
        cargo: v.cargo,
        image: '/images/andes-truck.png',
        catalogRouteId: v.routeId,
      })),
    };
    persist();
    if (directory)
      writeFileSync(
        join(directory, 'initial-access.txt'),
        `ACCESOS INICIALES DE TRACKFLEET\nCambia cada contraseña al iniciar sesión. No compartas este archivo.\n\nCorreo\tContraseña temporal\tRol\n${credentials.join('\n')}\n`,
        { mode: 0o600 },
      );
  }
  const dummyHash = passwordHash(randomBytes(16).toString('hex'));
  const deviceFile = directory && join(directory, 'device-key.txt');
  const hardwareKey =
    deviceKey ||
    process.env.TRACKFLEET_DEVICE_KEY ||
    (deviceFile && existsSync(deviceFile)
      ? readFileSync(deviceFile, 'utf8').trim()
      : randomBytes(32).toString('base64url'));
  if (deviceFile && !existsSync(deviceFile))
    writeFileSync(deviceFile, hardwareKey, { mode: 0o600 });
  const revoke = (id) => {
    for (const [key, session] of sessions) if (session.userId === id) sessions.delete(key);
  };
  const routeInfo = (r) => ({
    ...r,
    ...Object.fromEntries(
      ['origin', 'destination', 'distanceKm'].map((k) => [
        k,
        roadRoutes.find((g) => g.id === r.geometryId)[k],
      ]),
    ),
  });
  function assigned(vehicleId) {
    return data.users.find((u) => u.role === 'driver' && u.vehicleId === vehicleId && u.active);
  }
  function configure(state) {
    const seed = createSimulation(Date.now(), 'clean').vehicles[0];
    return {
      ...state,
      vehicles: data.vehicles.map((config) => {
        const previous = state.vehicles.find((v) => v.id === config.id);
        const catalog = data.routes.find((r) => r.id === config.catalogRouteId);
        const route = roadRoutes.find((r) => r.id === catalog.geometryId);
        const user = assigned(config.id);
        return {
          ...(previous || seed),
          ...config,
          routeId: route.id,
          origin: route.origin,
          destination: route.destination,
          distance: route.distanceKm,
          driver: user?.name || 'Sin conductor',
          initials: (user?.name || 'Sin conductor')
            .split(' ')
            .map((n) => n[0])
            .slice(0, 2)
            .join(''),
          ...(!previous || previous.routeId !== route.id
            ? {
                progress: 0,
                reportedProgress: 0,
                speed: 0,
                reportedSpeed: 0,
                phase: 'stopped',
                eta: 'En parada',
                position: positionOnRoute(route, 0),
                actualPosition: positionOnRoute(route, 0),
                fired: [],
                outbox: [],
              }
            : {}),
        };
      }),
    };
  }
  function audit(state, title, detail) {
    return {
      ...state,
      revision: state.revision + 1,
      sequence: state.sequence + 1,
      events: [
        {
          id: `${state.sessionId}-manage-${state.sequence + 1}`,
          vehicle: 'SIM',
          title,
          detail,
          type: 'info',
          timestamp: Date.now(),
          time: new Intl.DateTimeFormat('es-BO', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'America/La_Paz',
          }).format(new Date()),
        },
        ...state.events,
      ].slice(0, 250),
    };
  }
  function ensureAdmin(identity) {
    if (identity?.role !== 'admin') fail('Se requiere una cuenta de administrador', 403);
  }
  function validateUser(input, current) {
    const role = input.role;
    if (!['admin', 'driver'].includes(role)) fail('Rol inválido');
    const address = email(input.email);
    if (data.users.some((u) => u.id !== current?.id && u.email === address))
      fail('Ese correo ya tiene una cuenta');
    const vehicleId = role === 'driver' ? input.vehicleId || null : null;
    if (vehicleId && !data.vehicles.some((v) => v.id === vehicleId)) fail('Vehículo no encontrado');
    if (vehicleId && data.users.some((u) => u.id !== current?.id && u.vehicleId === vehicleId))
      fail('La unidad ya está asignada a otro conductor');
    if (typeof input.active !== 'boolean') fail('Estado de cuenta inválido');
    return {
      name: text(input.name, 'Nombre'),
      email: address,
      role,
      vehicleId,
      active: input.active,
    };
  }
  return {
    configure,
    assignments() {
      return data.users
        .filter((u) => u.role === 'driver' && u.active && u.vehicleId)
        .map((u) => [u.vehicleId, u.id]);
    },
    hardwareAllowed(key) {
      const candidate = typeof key === 'string' ? Buffer.from(key) : Buffer.alloc(0),
        expected = Buffer.from(hardwareKey);
      return candidate.length === expected.length && timingSafeEqual(candidate, expected);
    },
    async login(input, ip) {
      const address =
        typeof input.email === 'string' ? input.email.trim().toLowerCase().slice(0, 120) : '';
      const now = Date.now(),
        keys = [`ip:${ip}`, `${ip}:${address}`];
      for (const [key, item] of attempts) if (item.until < now) attempts.delete(key);
      if (keys.some((key, i) => (attempts.get(key)?.count || 0) >= (i ? 5 : 30)))
        fail('Demasiados intentos. Intenta de nuevo en 15 minutos.', 429);
      const user = data.users.find((u) => u.email === address);
      const valid = verify(input.password, user?.passwordHash || dummyHash);
      if (!valid || !user?.active) {
        for (const key of keys) {
          const old = attempts.get(key);
          attempts.set(key, { count: (old?.count || 0) + 1, until: old?.until || now + 900000 });
        }
        fail('Correo o contraseña incorrectos', 401);
      }
      attempts.delete(keys[1]);
      for (const [key, session] of sessions) if (session.expiresAt <= now) sessions.delete(key);
      if (sessions.size >= 2000) fail('Demasiadas sesiones activas', 429);
      const token = randomBytes(32).toString('base64url'),
        expiresAt = now + 8 * 3600000;
      sessions.set(tokenKey(token), { userId: user.id, expiresAt });
      return { token, user: publicUser(user), expiresAt };
    },
    authenticate(header) {
      if (!header?.startsWith('Bearer ')) return null;
      const key = tokenKey(header.slice(7)),
        session = sessions.get(key);
      if (!session || session.expiresAt <= Date.now()) {
        sessions.delete(key);
        return null;
      }
      const user = data.users.find((u) => u.id === session.userId && u.active);
      return user
        ? {
            ...publicUser(user),
            hiddenEventIds: user.hiddenEventIds || [],
            hiddenAlertIds: user.hiddenAlertIds || [],
          }
        : null;
    },
    logout(header) {
      if (header?.startsWith('Bearer ')) sessions.delete(tokenKey(header.slice(7)));
    },
    publicIdentity: publicUser,
    profile(identity, input, state) {
      const user = data.users.find((u) => u.id === identity.id);
      const next = {
        ...user,
        name: text(input.name, 'Nombre'),
        phone: typeof input.phone === 'string' ? input.phone.trim().slice(0, 30) : user.phone,
        avatar: image(input.avatar ?? user.avatar),
      };
      if (!['forest', 'ocean', 'violet'].includes(input.accent ?? user.accent))
        fail('Color inválido');
      next.accent = input.accent ?? user.accent;
      if (input.newPassword) {
        if (!verify(input.currentPassword, user.passwordHash))
          fail('La contraseña actual no es correcta', 403);
        next.passwordHash = passwordHash(input.newPassword);
        next.mustChangePassword = false;
      } else if (user.mustChangePassword) fail('Cambia tu contraseña temporal para continuar');
      data.users = data.users.map((u) => (u.id === user.id ? next : u));
      persist();
      if (input.newPassword) revoke(user.id);
      return {
        user: publicUser(next),
        state: configure(state),
        passwordChanged: !!input.newPassword,
      };
    },
    catalog(identity) {
      ensureAdmin(identity);
      return {
        users: data.users.map(publicUser),
        routes: data.routes.map(routeInfo),
        vehicles: data.vehicles,
      };
    },
    mutate(identity, collection, method, id, input, state) {
      ensureAdmin(identity);
      if (!['users', 'routes', 'vehicles'].includes(collection))
        fail('Registro no encontrado', 404);
      const items = data[collection],
        current = items.find((item) => item.id === id);
      if (method !== 'POST' && !current) fail('Registro no encontrado', 404);
      if (method === 'DELETE') {
        if (collection === 'users') {
          if (id === identity.id) fail('No puedes eliminar tu propia cuenta');
          if (
            current.role === 'admin' &&
            current.active &&
            data.users.filter((u) => u.role === 'admin' && u.active).length <= 1
          )
            fail('Debe existir un administrador activo');
          revoke(id);
        }
        if (collection === 'routes' && data.vehicles.some((v) => v.catalogRouteId === id))
          fail('Reasigna los vehículos antes de eliminar esta ruta');
        if (collection === 'vehicles') {
          if (data.users.some((u) => u.vehicleId === id))
            fail('Desasigna la cuenta del conductor antes de eliminar la unidad');
          if (
            state.alerts.some((a) => a.vehicleId === id && !a.resolvedAt) ||
            state.vehicles.find((v) => v.id === id)?.sos ||
            state.vehicles.find((v) => v.id === id)?.outbox.length
          )
            fail('Resuelve los incidentes y sincroniza los eventos antes de eliminar');
        }
        data[collection] = items.filter((item) => item.id !== id);
      } else {
        let next;
        if (collection === 'users') {
          const fields = validateUser(input, current);
          if (current?.id === identity.id && (fields.role !== 'admin' || !fields.active))
            fail('No puedes quitarte tu propio acceso de administrador');
          if (
            current?.role === 'admin' &&
            current.active &&
            (fields.role !== 'admin' || !fields.active) &&
            data.users.filter((u) => u.role === 'admin' && u.active).length <= 1
          )
            fail('Debe existir un administrador activo');
          next = {
            ...(current || { id: randomUUID(), avatar: '', phone: '', accent: 'forest' }),
            ...fields,
          };
          if (next.vehicleId !== current?.vehicleId) {
            for (const vehicleId of [next.vehicleId, current?.vehicleId].filter(Boolean))
              if (
                state.vehicles.find((v) => v.id === vehicleId)?.sos ||
                state.alerts.some((a) => a.vehicleId === vehicleId && !a.resolvedAt) ||
                state.vehicles.find((v) => v.id === vehicleId)?.outbox.length
              )
                fail(
                  'Resuelve los incidentes y sincroniza los eventos antes de cambiar al conductor',
                );
            next.hiddenEventIds = [
              ...state.events.filter((e) => e.vehicle === next.vehicleId).map((e) => e.id),
              ...(state.vehicles.find((v) => v.id === next.vehicleId)?.outbox || []).map(
                (e) => e.id,
              ),
            ];
            next.hiddenAlertIds = state.alerts
              .filter((a) => a.vehicleId === next.vehicleId)
              .map((a) => a.id);
          }
          if (!current || input.password) {
            next.passwordHash = passwordHash(input.password);
            next.mustChangePassword = true;
          }
          if (
            current &&
            (input.password ||
              current.email !== fields.email ||
              current.role !== fields.role ||
              current.vehicleId !== fields.vehicleId ||
              current.active !== fields.active)
          )
            revoke(id);
        }
        if (collection === 'routes') {
          if (!roadRoutes.some((r) => r.id === input.geometryId))
            fail('Selecciona un corredor verificado');
          if (
            current &&
            input.geometryId !== current.geometryId &&
            data.vehicles.some((v) => v.catalogRouteId === id)
          )
            fail('Reasigna las unidades antes de cambiar el corredor');
          next = {
            id: current?.id || `RT-${randomBytes(4).toString('hex').toUpperCase()}`,
            name: text(input.name, 'Nombre de ruta'),
            geometryId: input.geometryId,
            notes: text(input.notes || 'Sin observaciones', 'Observaciones', 1, 500),
          };
        }
        if (collection === 'vehicles') {
          const vehicleId = current?.id || text(input.id, 'Identificador').toUpperCase();
          if (!/^TF-\d{3}$/.test(vehicleId) || (!current && items.some((v) => v.id === vehicleId)))
            fail('Usa un identificador disponible con formato TF-007');
          const plate = text(input.plate, 'Placa', 3, 20).toUpperCase();
          if (items.some((v) => v.id !== current?.id && v.plate === plate))
            fail('Esa placa ya está registrada');
          if (!data.routes.some((r) => r.id === input.catalogRouteId)) fail('Selecciona una ruta');
          next = {
            id: vehicleId,
            plate,
            model: text(input.model, 'Modelo'),
            cargo: text(input.cargo, 'Carga'),
            catalogRouteId: input.catalogRouteId,
            image: image(input.image || '/images/andes-truck.png'),
          };
          if (current && next.catalogRouteId !== current.catalogRouteId) {
            const vehicle = state.vehicles.find((v) => v.id === id);
            if (
              vehicle.sos ||
              state.alerts.some((a) => a.vehicleId === id && !a.resolvedAt) ||
              vehicle.outbox.length
            )
              fail('Resuelve el SOS y sincroniza los eventos antes de reasignar');
            state = applyCommand(state, {
              type: 'assign',
              vehicleId: id,
              routeId: data.routes.find((r) => r.id === input.catalogRouteId).geometryId,
              reason: 'Reasignación desde gestión de flota',
            });
          }
        }
        data[collection] = current
          ? items.map((item) => (item.id === id ? next : item))
          : [...items, next];
      }
      persist();
      return configure(
        audit(
          state,
          method === 'DELETE' ? 'Registro eliminado' : 'Registro guardado',
          `${collection} · ${id || 'nuevo'}`,
        ),
      );
    },
    recordAssignment(vehicleId, geometryId) {
      const route = data.routes.find((r) => r.geometryId === geometryId);
      if (!route) fail('Corredor no disponible en el catálogo');
      data.vehicles = data.vehicles.map((v) =>
        v.id === vehicleId ? { ...v, catalogRouteId: route.id } : v,
      );
      persist();
    },
  };
}

export function scopedState(state, identity) {
  if (identity.role === 'admin') return state;
  return {
    ...state,
    vehicles: state.vehicles
      .filter((v) => v.id === identity.vehicleId)
      .map((v) => ({
        ...v,
        outbox: v.outbox.filter((e) => !identity.hiddenEventIds?.includes(e.id)),
      })),
    events: state.events.filter(
      (e) => e.vehicle === identity.vehicleId && !identity.hiddenEventIds?.includes(e.id),
    ),
    alerts: state.alerts.filter(
      (a) => a.vehicleId === identity.vehicleId && !identity.hiddenAlertIds?.includes(a.id),
    ),
  };
}
