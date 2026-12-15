import { pathToFileURL } from 'node:url';
import { validateHardwarePacket } from '../src/data/hardware.ts';
import { readFileSync } from 'node:fs';
function localDeviceKey() {
  if (process.env.TRACKFLEET_DEVICE_KEY) return process.env.TRACKFLEET_DEVICE_KEY;
  try {
    return readFileSync(new URL('../.data/device-key.txt', import.meta.url), 'utf8').trim();
  } catch {
    return '';
  }
}

/** ACK only after the coordinator accepted this exact packet. */
export async function forwardRadioPacket(
  input,
  base = 'http://127.0.0.1:8787',
  deviceKey = localDeviceKey(),
) {
  const packet = validateHardwarePacket({ ...input, link: 'lora' });
  const response = await fetch(`${base}/api/hardware/telemetry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Device-Key': deviceKey },
    body: JSON.stringify(packet),
    signal: AbortSignal.timeout(2000),
  });
  if (!response.ok) throw new Error(`Coordinador HTTP ${response.status}`);
  const result = await response.json();
  if (!result.accepted || result.boot !== packet.boot || result.seq !== packet.seq)
    throw new Error('Confirmación no corresponde al paquete');
  return `ACK|${packet.boot}|${packet.seq}\n`;
}

async function main() {
  const { SerialPort } = await import('serialport');
  const args = process.argv.slice(2);
  if (args.includes('--list')) {
    console.table(await SerialPort.list());
    return;
  }
  const portIndex = args.indexOf('--port');
  if (portIndex < 0 || !args[portIndex + 1])
    throw new Error('Usa npm run hardware:bridge -- --list o --port COM5');
  const base = process.env.HARDWARE_SERVER_URL || 'http://127.0.0.1:8787';
  const port = new SerialPort({ path: args[portIndex + 1], baudRate: 115200 });
  let line = '',
    discard = false,
    pending = 0;
  let queue = Promise.resolve();
  port.on('open', () => console.log(`Base LoRa USB: ${port.path} -> ${base}`));
  port.on('error', (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  port.on('data', (chunk) => {
    for (const char of chunk.toString('utf8')) {
      if (char === '\r') continue;
      if (char !== '\n') {
        if (!discard) line += char;
        if (line.length > 512) {
          line = '';
          discard = true;
        }
        continue;
      }
      const value = line;
      line = '';
      if (discard) {
        discard = false;
        continue;
      }
      if (value.startsWith('#')) {
        console.log(value);
        continue;
      }
      if (!value.startsWith('{') || pending >= 16) continue;
      pending++;
      queue = queue.then(async () => {
        try {
          const packet = JSON.parse(value);
          const ack = await forwardRadioPacket(packet, base);
          if (port.isOpen) port.write(ack);
          console.log(`Recibido ${ack.trim().replaceAll('|', ' / ')}`);
          console.log(
            `${packet.id} · GPS ${packet.fix ? `${packet.lat}, ${packet.lng}` : 'sin fix'} · satélites ${packet.sats} · SOS ${packet.sosCount} · RSSI ${packet.rssi} dBm · SNR ${packet.snr} dB`,
          );
        } catch (error) {
          console.error(`Sin ACK: ${error.message}`);
        } finally {
          pending--;
        }
      });
    }
  });
  process.on('SIGINT', () => {
    if (port.isOpen) port.close();
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
