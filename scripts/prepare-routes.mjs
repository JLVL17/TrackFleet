import { writeFile } from 'node:fs/promises';
import { serializeRoutes } from './route-cache.mjs';

const cities = {
  'La Paz': [-68.1336, -16.5],
  Cochabamba: [-66.1568, -17.3938],
  'Santa Cruz': [-63.1812, -17.7833],
  Oruro: [-67.1108, -17.9647],
  Sucre: [-65.2619, -19.047],
  Potosí: [-65.755, -19.5836],
  Tarija: [-64.7296, -21.5355],
};
const pairs = [
  ['La Paz', 'Santa Cruz'],
  ['Cochabamba', 'Santa Cruz'],
  ['Oruro', 'Cochabamba'],
  ['La Paz', 'Oruro'],
  ['Santa Cruz', 'Sucre'],
  ['Potosí', 'Tarija'],
];
const routes = [];
for (const [index, [origin, destination]] of pairs.entries()) {
  const coordinates = `${cities[origin].join(',')};${cities[destination].join(',')}`;
  const url = `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=false`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(60000),
    headers: { 'User-Agent': 'TrackFleet-local-demo/0.2' },
  });
  if (!response.ok) throw new Error(`OSRM ${response.status}: ${origin} → ${destination}`);
  const result = await response.json();
  if (result.code !== 'Ok' || !result.routes?.[0]?.geometry?.coordinates?.length)
    throw new Error(`Ruta no disponible: ${origin} → ${destination}`);
  const route = result.routes[0];
  routes.push({
    id: `RT-00${index + 1}`,
    vehicleId: `TF-00${index + 1}`,
    origin,
    destination,
    distanceKm: Math.round((route.distance / 1000) * 10) / 10,
    durationSeconds: route.duration,
    coordinates: route.geometry.coordinates,
    source: 'OSRM · perfil driving (no específico para camiones)',
    generatedAt: new Date().toISOString(),
  });
  console.log(
    `${origin} → ${destination}: ${Math.round(route.distance / 1000)} km, ${route.geometry.coordinates.length} puntos`,
  );
  await new Promise((resolve) => setTimeout(resolve, 1100));
}
await writeFile(new URL('../src/data/roadRoutes.ts', import.meta.url), serializeRoutes(routes));
await import('./export-active-routes.mjs');
console.log(
  'Se guardaron seis rutas de carretera. La simulación no consulta OSRM durante la reproducción.',
);
