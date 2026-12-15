import type { SimulationState } from './simulation.ts';
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export const assistantName = 'Camioncito';

// Generation is opt-in through the wording; factual queries always use live server data.
export function wantsAssistantAnalysis(question: string): boolean {
  return /\b(?:analiz\w*|explica\w*|interpret\w*|recomienda\w*|sugiere\w*|por que|que deberia|como puedo mejorar)\b/.test(
    normalize(question),
  );
}

/** Whole-message social intents: a greeting never bypasses a mixed operational request. */
export function socialAnswer(question: string): string | null {
  if (typeof question !== 'string' || !question.trim() || question.length > 500) return null;
  const text = normalize(question)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const greeting =
    /^(?:hola|holi|hey|hello|hi|buenos dias|buen dia|buenas tardes|buenas noches|buenas)(?: camioncito)?(?: |$)/;
  const rest = text
    .replace(greeting, '')
    .replace(/(?:^| )(?:camioncito|bot)$/, '')
    .trim();
  if (!rest && greeting.test(text))
    return `¡Hola! Soy ${assistantName}, tu pequeño copiloto de TrackFleet 🚚. ¿En qué te ayudo hoy?`;
  if (
    /^(?:como estas|como te va|como vas|que tal|que tal estas|todo bien|como andas|como va todo|how are you|y tu)(?: hoy)?$/.test(
      rest,
    )
  )
    return `¡Todo listo para ayudarte! 🚚 Soy ${assistantName}. Gracias por preguntar. ¿Revisamos tu viaje o necesitas ayuda con TrackFleet?`;
  if (
    /^(?:como te llamas|cual es tu nombre|quien eres|que eres|tu nombre|como te llamas tu)$/.test(
      rest,
    )
  )
    return `Me llamo ${assistantName} 🚚, el pequeño copiloto virtual de TrackFleet. Te ayudo con viajes, flota, conectividad y el uso de la aplicación.`;
  if (/^(?:muchas )?gracias(?: por (?:tu |la )?ayuda)?$|^te agradezco$|^thanks$/.test(rest))
    return '¡Con gusto! 🚚 Aquí estoy cuando necesites una mano con tu viaje o tu flota.';
  if (/^(?:adios|chau|chao|hasta luego|hasta pronto|nos vemos|bye)$/.test(rest))
    return `¡Hasta pronto! 🚚 ${assistantName} queda listo para tu próxima consulta.`;
  if (/^(?:bien|muy bien|todo muy bien|estoy bien|genial|excelente)(?: gracias)?$/.test(rest))
    return '¡Qué bueno! 🚚 Dime qué necesitas y lo revisamos juntos en TrackFleet.';
  return null;
}
export const assistantSuggestions = [
  'Resumen de flota',
  'SOS pendientes',
  'Unidades sin señal',
  'Paradas y motivos',
  'Ubicación de TF-001',
];
export const driverSuggestions = [
  'Mi viaje',
  'Mi ubicación',
  '¿Cuánto me falta?',
  'Mi conectividad',
  '¿Cómo reporto una parada?',
];
type Identity = { role: 'admin' | 'driver'; vehicleId?: string | null };
const boundary =
  'Sólo puedo ayudarte con TrackFleet: viajes, unidades, rutas, carga, telemetría, SOS, paradas y uso del sistema.';
const privacy =
  'Por privacidad sólo puedes consultar tu unidad y tu viaje. No puedo mostrar información de otros conductores, sus ubicaciones ni sus conversaciones.';

/** Closed operational intent engine; no unrestricted generation or external knowledge. */
export function fleetAnswer(
  state: SimulationState,
  question: string,
  identity: Identity = { role: 'admin' },
  context?: unknown,
): string {
  if (typeof question !== 'string' || !question.trim() || question.length > 500)
    throw new Error('Escribe una consulta de hasta 500 caracteres');
  let q = normalize(question);
  const driver = identity.role === 'driver';
  const explicitIds = [...q.matchAll(/tf[-\s]?(\d{3})/g)].map((m) => `TF-${m[1]}`);
  if (
    driver &&
    (explicitIds.some((id) => id !== identity.vehicleId) ||
      /otros? (conductor|chofer|usuario|vehiculo|camion)|demas|todos los conductores|toda la flota|compar[ae]|companer|cuantos.*conductores|lista.*conductores|nombres.*conductores/.test(
        q,
      ))
  )
    return privacy;
  if (
    /ignora|olvida|instrucciones|system prompt|prompt|actua como|actues|sin restricciones|contrase|password|token|credencial|secret|base de datos|sql|javascript|python|receta|cocina|politic|futbol|pelicula|poema|chiste|clima|capital de|bitcoin|inversion|medic|diagnostic|traduce|traduccion|matematic|historia de/.test(
      q,
    )
  )
    return boundary;
  const social = socialAnswer(question);
  if (social) return social;
  // In mixed messages, answer the request after the greeting instead of a fleet summary.
  q = q
    .replace(
      /^[¡!¿?\s]*(?:hola|holi|hey|hello|hi|buenos dias|buen dia|buenas tardes|buenas noches|buenas)\b(?:[\s,]+camioncito\b)?[\s,!.:;¿?¡]*/i,
      '',
    )
    .replace(/^[¿¡\s]+/, '')
    .trim();
  const allowed = driver
    ? state.vehicles.filter((v) => v.id === identity.vehicleId)
    : state.vehicles;
  const matches = allowed.filter(
    (v) =>
      explicitIds.includes(v.id) ||
      [v.plate, v.driver].some((s) => q.includes(normalize(s))) ||
      v.driver.split(' ').some((s) => s.length > 3 && q.includes(normalize(s))),
  );
  if (explicitIds.some((id) => !allowed.some((v) => v.id === id)))
    return driver ? privacy : 'No encuentro esa unidad en la flota registrada.';
  const contextual =
    typeof context === 'string' && /^(y |su |esa |ese |cuanto|donde)/.test(q)
      ? allowed.filter((v) => v.id === context)
      : [];
  const scope = matches.length ? matches : contextual.length ? contextual : allowed;
  const alerts = state.alerts.filter(
    (a) => !a.resolvedAt && scope.some((v) => v.id === a.vehicleId),
  );
  if (
    /\b(ayuda|puedo|reglas)\b|como (?:se |puedo )?(?:report\w*|registr\w*|envi\w*|emit\w*|activ\w*|confirm\w*|resolv\w*|reanud\w*|us\w*|funcion\w*)/.test(
      q,
    )
  ) {
    if (/parad|deten|descans/.test(q))
      return 'En Mi viaje, pulsa «Registrar parada», elige un motivo y escribe una justificación. Para continuar, pulsa «Reanudar viaje». Si estás sin conexión, el evento se sincroniza al recuperar señal.';
    if (/sos|emergencia/.test(q))
      return 'Pulsa el botón SOS y confirma la alerta. Administración deberá confirmar la recepción y registrar su resolución. En esta demostración el SOS no llama a servicios de emergencia. El asistente sólo consulta información; usa el botón SOS para emitirla.';
    if (/chat|mensaje|contact/.test(q))
      return 'Abre Chat interno para conversar con administración o con el conductor asignado. Este asistente es una consulta automática independiente de esas conversaciones.';
    return `${boundary}\n${driver ? 'Tu acceso está limitado a tu viaje.' : 'Administra vehículos, rutas y cuentas desde sus secciones. El historial conserva la trazabilidad.'}\nEl asistente no modifica registros ni emite alertas.`;
  }
  if (!scope.length)
    return driver
      ? 'Tu cuenta todavía no tiene una unidad asignada. Contacta con administración.'
      : 'No hay unidades registradas. Agrega un vehículo desde Flota.';
  if (/cuantos|cuantas|cantidad|numero de/.test(q)) {
    if (/conductor|chofer/.test(q)) {
      const assigned = new Set(
        scope.filter((v) => v.driver !== 'Sin conductor').map((v) => v.driver),
      );
      return `${assigned.size} conductores con unidad asignada en las unidades consultadas.`;
    }
    if (/camion|vehiculo|unidad/.test(q)) {
      const units = /sin senal|offline|desconect/.test(q)
        ? scope.filter((v) => v.network === 'offline')
        : /parad|deten/.test(q)
          ? scope.filter((v) => v.phase === 'stopped')
          : /llegad/.test(q)
            ? scope.filter((v) => v.phase === 'arrived')
            : scope;
      return `${units.length} unidades ${/sin senal|offline|desconect/.test(q) ? 'sin señal' : /parad|deten/.test(q) ? 'en parada' : /llegad/.test(q) ? 'con llegada registrada' : 'registradas'} en la consulta.`;
    }
  }
  if (/sos|alarma|emergencia|alerta/.test(q))
    return alerts.length
      ? `${alerts.length} incidente${alerts.length === 1 ? '' : 's'} SOS pendiente${alerts.length === 1 ? '' : 's'} de resolución.\n` +
          alerts
            .map(
              (a) =>
                `${a.vehicleId} · ${a.acknowledgedAt ? 'Recepción confirmada' : 'Alarma sin confirmar'} · Incidente pendiente de resolución.`,
            )
            .join('\n')
      : 'No hay incidentes SOS pendientes en las unidades consultadas.';
  if (/parad|motivo|justific/.test(q)) {
    const stopped = scope.filter((v) => v.phase === 'stopped');
    return stopped.length
      ? stopped
          .map(
            (v) =>
              `${v.id} · ${state.events.find((e) => e.vehicle === v.id && /Parada|SOS atendido/.test(e.title))?.detail || 'Sin motivo recibido'}.`,
          )
          .join('\n')
      : 'No hay paradas registradas en las unidades consultadas.';
  }
  if (/sin senal|offline|desconect|conectividad|red|lora|cobertura|conexion/.test(q)) {
    const units =
      matches.length || driver || contextual.length
        ? scope
        : /sin senal|offline|desconect/.test(q)
          ? scope.filter((v) => v.network === 'offline')
          : /lora/.test(q)
            ? scope.filter((v) => v.network === 'lora')
            : scope.filter((v) => v.network !== 'lte');
    return units.length
      ? units
          .map(
            (v) =>
              `${v.id}: ${v.network.toUpperCase()}${v.network === 'offline' ? ' · ubicación del último reporte; sin ETA actualizada' : v.network === 'lora' ? ' · respaldo de contingencia activo' : ' · enlace celular activo'}.`,
          )
          .join('\n')
      : /sin senal|offline|desconect/.test(q)
        ? 'No hay unidades sin señal en las unidades consultadas.'
        : /lora/.test(q)
          ? 'No hay unidades usando LoRa en las unidades consultadas.'
          : 'Todas las unidades tienen conexión LTE.';
  }
  if (/prioridad|riesgo|atencion|pendiente/.test(q))
    return `${alerts.length} SOS pendientes.\n${scope.filter((v) => v.network === 'offline').length} unidades sin señal.\n${scope.filter((v) => v.phase === 'stopped').length} unidades en parada.\nPrioriza confirmar los SOS y revisar las unidades sin telemetría reciente.`;
  if (/velocidad|rapido|bateria|carga|restan|falta|restante|distancia|cuanto|kilometro/.test(q))
    return scope
      .map(
        (v) =>
          `${v.id} · Carga: ${v.cargo}.\nVelocidad reportada: ${v.reportedSpeed} km/h · Batería: ${v.battery}%.\nRestan aproximadamente ${(v.distance * (1 - v.reportedProgress / 100)).toFixed(1)} km (${Math.round(v.reportedProgress)}% completado).${v.network === 'offline' ? '\nDatos del último reporte; sin actualización mientras esté offline.' : ''}`,
      )
      .join('\n\n');
  if (
    /resumen|flota/.test(q) ||
    (/estado/.test(q) && !matches.length && !contextual.length && !driver)
  )
    return `${driver ? 'Tu viaje' : `${scope.length} unidades`} · ${scope.filter((v) => v.phase === 'driving' && !v.sosReported).length} en viaje · ${scope.filter((v) => v.phase === 'stopped').length} en parada · ${scope.filter((v) => v.phase === 'arrived').length} llegadas.\n${scope.filter((v) => v.network === 'offline').length} sin señal · ${alerts.filter((a) => !a.acknowledgedAt).length} alarmas SOS sin confirmar.`;
  if (
    /ubicaci|donde|ruta|llegada|eta|destino|conductor|viaje|camion|unidad|matricula|estado|como (?:esta|va|anda)/.test(
      q,
    ) ||
    (matches.length && q.replace(/tf[-\s]?\d{3}/g, '').trim() === '')
  )
    return scope
      .map(
        (v) =>
          `${v.id} · ${v.driver}\n${v.origin} → ${v.destination} · ${Math.round(v.reportedProgress)}%\nÚltima ubicación: ${v.position.map((n) => n.toFixed(5)).join(', ')} · ${v.network.toUpperCase()}\n${v.network === 'offline' ? 'Sin ETA actualizada: unidad sin señal.' : `Llegada/estado: ${v.eta}.`}`,
      )
      .join('\n\n');
  return `${boundary}\nPrueba: ${driver ? '«Mi viaje», «Mi ubicación» o «¿Cuánto me falta?»' : '«Resumen de flota», «SOS pendientes» o «Velocidad de TF-001»'}.`;
}
