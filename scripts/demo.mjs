import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startSimulationServer } from './simulation-server.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = startSimulationServer();
server.once('error', (error) => {
  console.error(`No se pudo iniciar el coordinador: ${error.message}`);
  process.exit(1);
});
server.once('listening', () => {
  console.log(
    'TrackFleet: http://localhost:8787 · Login y catálogo persistentes. Accesos iniciales: .data/initial-access.txt. Clave del prototipo: .data/device-key.txt.',
  );
  const web = spawn(
    process.execPath,
    [
      fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url)),
      '--host',
      '0.0.0.0',
      '--port',
      '5173',
      '--strictPort',
    ],
    { cwd: root, stdio: 'inherit', windowsHide: true },
  );
  const close = () => {
    web.kill();
    server.close();
  };
  web.once('exit', (code) => {
    server.close();
    if (code) process.exitCode = code;
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, close);
});
