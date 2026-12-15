import { useEffect, useState } from 'react';
import L from 'leaflet';
import type { HardwareResponse } from '../data/hardware';
import { simulationUrl } from '../hooks/useSimulation';
import { authHeaders } from '../data/authApi';

export default function HardwareLayer({ map }: { map: L.Map | null }) {
  const [data, setData] = useState<HardwareResponse | null>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController;
    async function poll() {
      controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      try {
        const response = await fetch(`${simulationUrl}/api/hardware`, {
          signal: controller.signal,
          headers: authHeaders(),
        });
        if (!response.ok) throw new Error('Hardware no disponible');
        const next: HardwareResponse = await response.json();
        if (!Array.isArray(next.devices)) throw new Error('Respuesta inválida');
        if (!stopped) {
          setData(next);
          setConnected(true);
        }
      } catch {
        if (!stopped) setConnected(false);
      } finally {
        clearTimeout(timeout);
        if (!stopped) timer = setTimeout(poll, 2000);
      }
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
    };
  }, []);
  const device = data?.devices[0];
  useEffect(() => {
    if (!map || !device?.position) return;
    const position: L.LatLngTuple = [device.position.lat, device.position.lng];
    const marker = L.circleMarker(position, {
      radius: 10,
      weight: 3,
      color: '#fff',
      fillColor:
        connected && device.online && device.gpsFresh && device.fix ? '#176caa' : '#758493',
      fillOpacity: 1,
    }).addTo(map);
    marker.bindTooltip('TF-HW01 · GPS físico', {
      permanent: true,
      direction: 'top',
      offset: [0, -9],
    });
    return () => {
      marker.remove();
    };
  }, [map, device, connected]);
  if (!device)
    return (
      <aside className="hardware-map-panel hardware-map-empty" aria-label="Dispositivo GPS y LoRa">
        <strong>Prototipo GPS + LoRa</strong>
        <span>
          {connected
            ? 'Esperando datos del dispositivo físico'
            : 'Conexión con el coordinador pendiente'}
        </span>
      </aside>
    );
  const live = connected && device.online;
  return (
    <aside className="hardware-map-panel" aria-label="Telemetría del dispositivo físico">
      <strong>TF-HW01 · Dispositivo real</strong>
      <span>
        {live
          ? device.link === 'lora'
            ? 'LoRa recibido por base USB'
            : 'Wi-Fi directo'
          : 'Sin telemetría · última recepción conservada'}
      </span>
      <span>
        {!device.position
          ? 'Esperando primer fix GPS'
          : !live || !device.gpsFresh || !device.fix
            ? 'Último fix GPS · ubicación no actual'
            : `GPS válido · ${device.sats} satélites · ${device.kph.toFixed(1)} km/h`}
      </span>
      {device.position && (
        <span>
          {device.position.lat.toFixed(6)}, {device.position.lng.toFixed(6)}
        </span>
      )}
      {device.rssi !== undefined && (
        <span>
          RSSI {device.rssi} dBm · SNR {device.snr ?? '—'} dB
        </span>
      )}
      <span>SOS registrados: {device.sosCount}</span>
      {device.lastSOSAt !== null && (
        <span className="hardware-sos-record">
          Último SOS físico:{' '}
          {new Intl.DateTimeFormat('es-BO', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'America/La_Paz',
          }).format(device.lastSOSAt)}
        </span>
      )}
      {device.position && (
        <button onClick={() => map?.setView([device.position!.lat, device.position!.lng], 16)}>
          Centrar GPS real
        </button>
      )}
    </aside>
  );
}
