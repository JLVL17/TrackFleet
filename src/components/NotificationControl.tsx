import { useEffect, useRef, useState } from 'react';
import { BellRing } from 'lucide-react';
import type { SimulationState } from '../data/simulation';
import type { ChatThread } from '../data/communicationsApi';

let siren: HTMLAudioElement | null = null;
export function alarmAudio() {
  if (!siren) {
    siren = new Audio('/sos.wav');
    siren.loop = true;
  }
  return siren;
}
export function NotificationControl({
  state,
  threads,
  driverMode,
  driverId,
  generalAlerts,
}: {
  state: SimulationState;
  threads: ChatThread[];
  driverMode: boolean;
  driverId: string;
  generalAlerts: boolean;
}) {
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState('');
  const previous = useRef<{
    session: string;
    role: boolean;
    events: Set<string>;
    messages: Set<string>;
    hasThreads: boolean;
  } | null>(null);
  useEffect(() => {
    if (state.sessionId === '0') return;
    const events = state.events.filter((e) => !driverMode || e.vehicle === driverId);
    const messageIds = new Set(threads.flatMap((t) => (t.last ? [t.last.id] : [])));
    const last = previous.current;
    if (
      enabled &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      last?.session === state.sessionId &&
      last.role === driverMode
    ) {
      for (const event of events
        .filter((e) => !last.events.has(e.id) && (generalAlerts || e.type === 'danger'))
        .slice(0, 3))
        new Notification(`${event.vehicle} · ${event.title}`, {
          body: event.detail,
          tag: event.id,
        });
      if (last.hasThreads)
        for (const t of threads.filter((t) => t.unread && t.last && !last.messages.has(t.last.id)))
          new Notification(`Chat · ${t.vehicleId}`, {
            body: 'Tienes un nuevo mensaje.',
            tag: `chat-${t.vehicleId}`,
          });
    }
    previous.current = {
      session: state.sessionId,
      role: driverMode,
      events: new Set(events.map((e) => e.id)),
      messages: messageIds,
      hasThreads: threads.length > 0,
    };
  }, [state, threads, driverMode, driverId, enabled, generalAlerts]);
  return (
    <button
      className="notification-opt-in icon-button"
      aria-label={enabled ? 'Avisos activados' : 'Activar sonido y notificaciones'}
      title={status || 'Activar sonido y notificaciones'}
      onClick={async () => {
        try {
          const audio = alarmAudio();
          audio.muted = true;
          try {
            await audio.play();
          } finally {
            audio.pause();
            audio.currentTime = 0;
            audio.muted = false;
          }
          const permission =
            'Notification' in window ? await Notification.requestPermission() : 'denied';
          setEnabled(permission === 'granted');
          setStatus(
            permission === 'granted'
              ? 'Avisos y sonido activados'
              : 'Sonido preparado; notificaciones del sistema no habilitadas',
          );
        } catch {
          setStatus('No se pudo activar el sonido. Reintenta desde la alarma.');
        }
      }}
    >
      <BellRing size={18} />
      {status && (
        <span className="notification-status" role="status">
          {status}
        </span>
      )}
    </button>
  );
}
