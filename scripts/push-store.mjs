export function createPushStore(
  deliver = async (payload) => {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.EXPO_ACCESS_TOKEN
          ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }
          : {}),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    const result = await response.json();
    if (!response.ok || result.errors || result.data?.some((ticket) => ticket.status === 'error'))
      throw new Error(
        'Expo rechazó una notificación. Revisa credenciales y registros de dispositivos.',
      );
  },
) {
  const devices = new Map();
  return {
    removeAccount(userId) {
      for (const [token, user] of devices) if (user.id === userId) devices.delete(token);
    },
    prune(users) {
      for (const [token, user] of devices)
        if (
          !users.some(
            (u) =>
              u.id === user.id &&
              u.active &&
              u.role === user.role &&
              u.vehicleId === user.vehicleId,
          )
        )
          devices.delete(token);
    },
    register(identity, input) {
      if (
        typeof input.token !== 'string' ||
        !/^(ExponentPushToken|ExpoPushToken)\[[\w-]+\]$/.test(input.token)
      )
        throw new Error('Token push inválido');
      if (devices.size >= 100 && !devices.has(input.token))
        throw new Error('Límite de dispositivos alcanzado');
      devices.set(input.token, { ...identity });
      return { ok: true };
    },
    remove(identity, input) {
      const registered = devices.get(input.token);
      if (registered?.role === identity.role && registered?.vehicleId === identity.vehicleId)
        devices.delete(input.token);
      return { ok: true };
    },
    notify({ role = 'admin', vehicleId, title, body, data, sos = false }) {
      const payload = [...devices]
        .filter(([, id]) => id.role === role && (role === 'admin' || id.vehicleId === vehicleId))
        .map(([to]) => ({
          to,
          title,
          body,
          data,
          sound: sos ? 'sos.wav' : 'default',
          channelId: sos ? 'sos' : 'operations',
          priority: 'high',
          ttl: 3600,
        }));
      if (payload.length)
        void deliver(payload).catch((error) => console.error('Push TrackFleet:', error.message));
    },
  };
}
