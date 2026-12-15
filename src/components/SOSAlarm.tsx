import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Siren, Volume2 } from 'lucide-react';
import type { SimulationCommand, SimulationState } from '../data/simulation';
import { pendingSOS } from '../data/simulation';
import { alarmAudio } from './NotificationControl';

export default function SOSAlarm({
  state,
  enabled,
  pending,
  command,
}: {
  state: SimulationState;
  enabled: boolean;
  pending: boolean;
  command: (command: SimulationCommand) => Promise<void>;
}) {
  const alerts = enabled ? pendingSOS(state) : [];
  const alert = alerts[0];
  const audio = useRef<HTMLAudioElement | null>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const [sound, setSound] = useState(false);
  const [error, setError] = useState('');
  async function play() {
    if (!audio.current) audio.current = alarmAudio();
    try {
      await audio.current.play();
      setSound(true);
    } catch {
      setSound(false);
    }
  }
  useEffect(() => {
    if (!alert) {
      audio.current?.pause();
      setSound(false);
      setError('');
      return;
    }
    void play();
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    confirmButton.current?.focus();
    const resume = () => {
      if (document.visibilityState === 'visible') void play();
    };
    const trap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      if (e.key === 'Tab') {
        const buttons = Array.from(
          document.querySelectorAll<HTMLButtonElement>('.sos-alarm button:not(:disabled)'),
        );
        if (!buttons.length) {
          e.preventDefault();
          return;
        }
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        buttons[(index + (e.shiftKey ? buttons.length - 1 : 1)) % buttons.length]?.focus();
      }
    };
    document.addEventListener('visibilitychange', resume);
    document.addEventListener('keydown', trap, true);
    return () => {
      audio.current?.pause();
      document.body.style.overflow = overflow;
      document.removeEventListener('visibilitychange', resume);
      document.removeEventListener('keydown', trap, true);
      previous?.focus();
    };
  }, [alert?.id]);
  if (!alert) return null;
  return createPortal(
    <div
      className="sos-alarm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sos-title"
      aria-describedby="sos-description"
    >
      <Siren size={72} aria-hidden="true" />
      <span className="sos-kicker">
        ATENCIÓN INMEDIATA{alerts.length > 1 ? ` · ${alerts.length} ALARMAS` : ''}
      </span>
      <h1 id="sos-title">SOS · {alert.vehicleId}</h1>
      <h2>{alert.driver}</h2>
      <p id="sos-description">Confirma que viste esta alarma para apagarla.</p>
      <p>
        {new Date(alert.createdAt).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })}
        {alert.position && ` · ${alert.position.map((n) => n.toFixed(5)).join(', ')}`}
      </p>
      {!sound && (
        <button className="sos-enable-sound" onClick={() => void play()}>
          <Volume2 size={20} /> Activar sonido
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      <button
        ref={confirmButton}
        className="sos-acknowledge"
        disabled={pending}
        onClick={() => {
          setError('');
          void command({ type: 'acknowledge', alertId: alert.id, actor: 'Administrador' }).catch(
            (e) => setError(e.message),
          );
        }}
      >
        {pending ? 'Confirmando…' : 'Vi la alarma · Apagar sonido'}
      </button>
      <small>El incidente permanece pendiente hasta registrar su resolución.</small>
    </div>,
    document.body,
  );
}
