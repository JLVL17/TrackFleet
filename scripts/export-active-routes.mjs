import { mkdir, writeFile } from 'node:fs/promises';
import { roadRoutes } from '../src/data/roadRoutes.ts';

const destination = new URL('../backend/database/data/', import.meta.url);
await mkdir(destination, { recursive: true });
await writeFile(
  new URL('active-routes.json', destination),
  JSON.stringify(roadRoutes.map(({ id, coordinates }) => ({ id, coordinates }))),
);
console.log(`Exportadas ${roadRoutes.length} rutas de Leaflet al catálogo de Laravel.`);
