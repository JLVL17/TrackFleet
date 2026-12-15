import type { RoutePoint, ServiceStation } from './serviceStations';

export interface StationDetour {
  coordinates: [number, number][];
  distance_km: number;
  duration_minutes: number;
  station: ServiceStation;
}

export async function calculateStationDetour(
  current: RoutePoint,
  station: ServiceStation,
  destination: [number, number],
  signal: AbortSignal,
): Promise<StationDetour> {
  const points = `${current.lng},${current.lat};${station.longitude},${station.latitude};${destination[0]},${destination[1]}`;
  const result = await fetch(
    `https://router.project-osrm.org/route/v1/driving/${points}?overview=full&geometries=geojson&steps=false`,
    { signal },
  );
  if (!result.ok) throw new Error('No se pudo consultar el desvío. Reintenta al recuperar señal.');
  const value = await result.json();
  const route = value.routes?.[0];
  if (
    value.code !== 'Ok' ||
    !route ||
    !Number.isFinite(route.distance) ||
    !Number.isFinite(route.duration) ||
    !Array.isArray(route.geometry?.coordinates) ||
    route.geometry.coordinates.length < 2 ||
    !route.geometry.coordinates.every(
      (p: unknown) =>
        Array.isArray(p) &&
        p.length >= 2 &&
        Number.isFinite(p[0]) &&
        Math.abs(p[0]) <= 180 &&
        Number.isFinite(p[1]) &&
        Math.abs(p[1]) <= 90,
    )
  ) {
    throw new Error('No se encontró un desvío por carretera hasta este surtidor.');
  }
  return {
    coordinates: route.geometry.coordinates,
    distance_km: route.distance / 1000,
    duration_minutes: route.duration / 60,
    station,
  };
}
