/** Physical classroom prototype. Its positions never move with simulated routes. */
export interface HardwarePacket {
  v: 1;
  id: 'TF-HW01';
  boot: string;
  seq: number;
  fix: boolean;
  lat: number | null;
  lng: number | null;
  kph: number;
  sats: number;
  gpsAgeMs: number;
  sampleAgeMs: number;
  sosCount: number;
  sosPending: boolean;
  link: 'wifi' | 'lora';
  rssi?: number;
  snr?: number;
}
export interface HardwareDevice extends HardwarePacket {
  receivedAt: number;
  lastSOSAt: number | null;
  position: { lat: number; lng: number; observedAt: number } | null;
  online: boolean;
  gpsFresh: boolean;
}
export interface HardwareResponse {
  devices: HardwareDevice[];
  serverTime: number;
}

export function validateHardwarePacket(input: unknown): HardwarePacket {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Paquete inválido');
  const p = input as Record<string, unknown>;
  const number = (key: string, min: number, max: number, integer = false) => {
    const value = p[key];
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < min ||
      value > max ||
      (integer && !Number.isInteger(value))
    )
      throw new Error(`Campo inválido: ${key}`);
    return value;
  };
  if (
    p.v !== 1 ||
    p.id !== 'TF-HW01' ||
    typeof p.boot !== 'string' ||
    !/^[0-9a-f]{8}$/i.test(p.boot)
  )
    throw new Error('Protocolo o dispositivo inválido');
  if (
    typeof p.fix !== 'boolean' ||
    typeof p.sosPending !== 'boolean' ||
    !['wifi', 'lora'].includes(p.link as string)
  )
    throw new Error('Enlace, SOS o fix inválido');
  if (!p.fix && (p.lat !== null || p.lng !== null))
    throw new Error('Sin fix: coordenadas deben ser null');
  const packet: HardwarePacket = {
    v: 1,
    id: 'TF-HW01',
    boot: p.boot.toLowerCase(),
    seq: number('seq', 1, 0xffffffff, true),
    fix: p.fix,
    lat: p.fix ? number('lat', -90, 90) : null,
    lng: p.fix ? number('lng', -180, 180) : null,
    kph: number('kph', 0, 300),
    sats: number('sats', 0, 99, true),
    gpsAgeMs: number('gpsAgeMs', 0, 0xffffffff, true),
    sampleAgeMs: number('sampleAgeMs', 0, 600000, true),
    sosCount: number('sosCount', 0, 0xffffffff, true),
    sosPending: p.sosPending,
    link: p.link as 'wifi' | 'lora',
  };
  if (p.rssi !== undefined) packet.rssi = number('rssi', -200, 30);
  if (p.snr !== undefined) packet.snr = number('snr', -50, 50);
  return packet;
}
