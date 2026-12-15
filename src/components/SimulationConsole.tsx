import { useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  FlaskConical,
  Radio,
  Siren,
  CheckCheck,
  Flag,
  ArrowRight,
  Link2,
} from 'lucide-react';
import type { SimulationCommand, SimulationState } from '../data/simulation';
import { SPEEDS } from '../data/simulation';
import { roadRoutes } from '../data/roadRoutes';
import { Modal } from './ui';

export default function SimulationConsole(props: ComponentProps<typeof SimulationControls>) {
  return props.state.vehicles.length ? (
    <SimulationControls {...props} />
  ) : (
    <section className="empty-state">
      <FlaskConical size={30} />
      <h2>{props.connected ? 'Todavía no hay vehículos' : 'Conectando el laboratorio…'}</h2>
      <p>Agrega unidades desde Flota para iniciar la simulación.</p>
    </section>
  );
}
function SimulationControls({
  state,
  connected,
  pending,
  command,
  selected,
  onSelect,
  notify,
}: {
  state: SimulationState;
  connected: boolean;
  pending: boolean;
  command: (action: SimulationCommand) => Promise<void>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  notify: (message: string) => void;
}) {
  const vehicle = state.vehicles.find((item) => item.id === selected) ?? state.vehicles[0];
  const [seek, setSeek] = useState(vehicle.progress),
    [editing, setEditing] = useState(false),
    [routeId, setRouteId] = useState(vehicle.routeId);
  const [reset, setReset] = useState<'clean' | 'guided' | null>(null);
  const [operation, setOperation] = useState<'stop' | 'resolve' | 'assign' | null>(null);
  const [reason, setReason] = useState('');
  useEffect(() => {
    setEditing(false);
    setSeek(vehicle.progress);
    setRouteId(vehicle.routeId);
  }, [vehicle.id, vehicle.routeId]);
  useEffect(() => {
    if (!editing) setSeek(vehicle.progress);
  }, [vehicle.progress, editing]);
  async function act(action: SimulationCommand) {
    try {
      await command(action);
      return true;
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Acción no disponible');
      return false;
    }
  }
  const disabled = !connected || pending;
  const hours = Math.floor(state.elapsed / 3600),
    minutes = Math.floor((state.elapsed % 3600) / 60);
  return (
    <section className="simulation-console">
      <div className="simulation-toolbar">
        <div className="simulation-title">
          <span className="simulation-icon">
            <FlaskConical size={20} />
          </span>
          <div>
            <h2>Laboratorio de simulación</h2>
            <p>Un mismo escenario para el gerente y Expo.</p>
          </div>
        </div>
        <span className={`simulation-connection ${connected ? 'connected' : ''}`}>
          <Link2 size={14} />
          {connected ? 'Sesión compartida' : 'Coordinador desconectado'}
        </span>
      </div>
      {!connected && (
        <div className="simulation-disconnected">
          Inicia <code>npm run demo</code> para conectar los controles y sincronizar los
          dispositivos. La conectividad LTE/LoRa simulada es independiente de esta conexión local.
        </div>
      )}
      <fieldset disabled={disabled} className="simulation-fieldset">
        <div className="simulation-playback">
          <button
            className="primary-button"
            onClick={() => void act({ type: state.playing ? 'pause' : 'play' })}
          >
            {state.playing ? <Pause size={16} /> : <Play size={16} />}{' '}
            {state.playing ? 'Pausar' : 'Iniciar'}
          </button>
          <label>
            Velocidad
            <select
              aria-label="Velocidad de simulación"
              value={state.speed}
              onChange={(event) => void act({ type: 'speed', value: Number(event.target.value) })}
            >
              {SPEEDS.map((value) => (
                <option key={value} value={value}>
                  {value}× {value === 1 ? '· tiempo real' : value === 1200 ? '· 20 min/s' : ''}
                </option>
              ))}
            </select>
          </label>
          <span className="simulation-clock">
            {String(hours).padStart(2, '0')} h {String(minutes).padStart(2, '0')} min
            <small>Tiempo simulado</small>
          </span>
          <div className="simulation-playback-spacer" />
          <button className="secondary-button" onClick={() => setReset('guided')}>
            <FlaskConical size={15} />
            Demo guiada
          </button>
          <button className="secondary-button" onClick={() => setReset('clean')}>
            <RotateCcw size={15} />
            Reiniciar
          </button>
        </div>
        <div className="simulation-vehicle-controls">
          <div className="simulation-control-fields">
            <label>
              Vehículo de prueba
              <select
                aria-label="Vehículo de prueba"
                value={vehicle.id}
                onChange={(event) => onSelect(event.target.value)}
              >
                {state.vehicles.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id} · {item.driver}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Conectividad
              <select
                aria-label="Conectividad simulada"
                value={vehicle.networkMode}
                onChange={(event) =>
                  void act({
                    type: 'network',
                    vehicleId: vehicle.id,
                    mode: event.target.value as typeof vehicle.networkMode,
                  })
                }
              >
                <option value="auto">Automática por cobertura</option>
                <option value="lte">LTE · Con señal celular</option>
                <option value="lora">LoRa · Zona ciega</option>
                <option value="offline">Offline · Sin redes</option>
              </select>
            </label>
            <label className="simulation-checkbox">
              <input
                type="checkbox"
                checked={state.loraEnabled}
                onChange={(event) => void act({ type: 'lora', enabled: event.target.checked })}
              />
              <Radio size={17} />
              Respaldo LoRa disponible
            </label>
          </div>
          <div className="simulation-operational-buttons">
            <button
              className="secondary-button"
              disabled={vehicle.phase === 'arrived' || vehicle.sos}
              onClick={() =>
                vehicle.phase === 'stopped'
                  ? void act({ type: 'resume', vehicleId: vehicle.id })
                  : (setOperation('stop'), setReason(''))
              }
            >
              {vehicle.phase === 'stopped' ? <Play size={15} /> : <Pause size={15} />}
              {vehicle.phase === 'stopped' ? 'Reanudar' : 'Parada'}
            </button>
            <button
              className="secondary-button"
              disabled={vehicle.phase === 'arrived' || vehicle.sos}
              onClick={() => void act({ type: 'arrive', vehicleId: vehicle.id })}
            >
              <Flag size={15} />
              Llegada
            </button>
            <button
              className="simulation-sos"
              disabled={vehicle.sos}
              onClick={() => void act({ type: 'sos', vehicleId: vehicle.id })}
            >
              <Siren size={16} />
              Emitir SOS
            </button>
            <button
              className="secondary-button"
              disabled={!vehicle.sos}
              onClick={() => {
                setOperation('resolve');
                setReason('');
              }}
            >
              <CheckCheck size={16} />
              Resolver SOS
            </button>
          </div>
          <div className="simulation-advanced">
            <label className="simulation-seek">
              Progreso real: {vehicle.progress.toFixed(1)}%
              <input
                type="range"
                min="0"
                max="100"
                step=".1"
                value={seek}
                aria-label="Progreso del vehículo"
                onChange={(event) => {
                  setEditing(true);
                  setSeek(Number(event.target.value));
                }}
              />
              <span>{seek.toFixed(1)}% seleccionado</span>
            </label>
            <button
              className="secondary-button"
              disabled={!editing}
              onClick={() => {
                void act({ type: 'seek', vehicleId: vehicle.id, progress: seek }).then((ok) => {
                  if (ok) setEditing(false);
                });
              }}
            >
              Reposicionar y detener
            </button>
            <label>
              Asignar recorrido
              <select
                aria-label="Recorrido a asignar"
                value={routeId}
                onChange={(event) => setRouteId(event.target.value)}
              >
                {roadRoutes.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.origin} → {route.destination}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="secondary-button"
              disabled={vehicle.sos}
              onClick={() => {
                setOperation('assign');
                setReason('');
              }}
            >
              Asignar
              <ArrowRight size={14} />
            </button>
          </div>
          <div className="simulation-readout">
            <span>
              <i />
              Red: <strong>{vehicle.network.toUpperCase()}</strong>
            </span>
            <span>
              Estado:{' '}
              <strong>
                {vehicle.sos
                  ? 'SOS · detenido'
                  : vehicle.phase === 'arrived'
                    ? 'Llegó a destino'
                    : vehicle.phase === 'stopped'
                      ? 'En parada'
                      : 'En viaje'}
              </strong>
            </span>
            <span>
              Reportado: <strong>{vehicle.reportedProgress.toFixed(1)}%</strong>
            </span>
            <span>
              Cola offline: <strong>{vehicle.outbox.length} eventos</strong>
            </span>
            <span>
              Ubicación:{' '}
              <strong>{vehicle.position.map((value) => value.toFixed(4)).join(', ')}</strong>
            </span>
          </div>
        </div>
      </fieldset>
      <p className="simulation-footnote">
        La franja naranja marca zonas ciegas simuladas (30–48% del trayecto). Offline conserva la
        última ubicación y retiene eventos; al reconectar, la telemetría se actualiza y los eventos
        pendientes se entregan. No se usa GPS ni LoRa reales.
      </p>
      {operation && (
        <Modal
          title={
            operation === 'stop'
              ? 'Registrar parada'
              : operation === 'assign'
                ? 'Justificar cambio de ruta'
                : 'Resolver SOS'
          }
          onClose={() => setOperation(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act(
                operation === 'assign'
                  ? { type: 'assign', vehicleId: vehicle.id, routeId, reason }
                  : { type: operation, vehicleId: vehicle.id, reason },
              ).then((ok) => {
                if (ok) setOperation(null);
              });
            }}
          >
            <label className="form-label">
              Justificación
              <textarea
                autoFocus
                required
                minLength={5}
                maxLength={500}
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <button className="primary-button" disabled={disabled || reason.trim().length < 5}>
              Guardar
            </button>
          </form>
        </Modal>
      )}
      {reset && (
        <Modal
          title={reset === 'guided' ? 'Iniciar demostración guiada' : 'Reiniciar simulación'}
          onClose={() => setReset(null)}
        >
          <p className="modal-description">
            Esta acción restablece los seis vehículos y el historial para todos los dispositivos
            conectados.
            {reset === 'guided'
              ? ' Verás movimiento, una parada programada, pérdida de cobertura, LoRa, una alerta SOS que requiere atención y llegadas automáticas.'
              : ' Los vehículos volverán al inicio con la reproducción pausada.'}
          </p>
          <div className="modal-actions">
            <button className="secondary-button" onClick={() => setReset(null)}>
              Cancelar
            </button>
            <button
              className="primary-button"
              onClick={() => {
                const scenario = reset;
                setReset(null);
                void act({ type: 'reset', scenario });
              }}
            >
              {reset === 'guided' ? 'Iniciar demo guiada' : 'Reiniciar todos'}
              <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
