import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BatteryFull,
  Bell,
  Check,
  CheckCheck,
  CircleHelp,
  Flag,
  MapPin,
  Navigation,
  Package,
  Radio,
  ShieldCheck,
  Signal,
  Siren,
  Square,
  Truck,
  WifiOff,
  UserRound,
  Map as MapIcon,
  MessageCircle,
} from 'lucide-react';
import type { Vehicle, DriverProfile as Profile } from '../data/mockData';
import type { SimVehicle } from '../data/simulation';
import DriverProfile from '../components/DriverProfile';
import { Brand } from '../components/Sidebar';
import { Modal, Progress } from '../components/ui';
import GeoFleetMap from '../components/GeoFleetMap';

export interface DriverSession {
  lora: boolean;
  stopped: boolean;
  arrived: boolean;
}
export default function DriverPage({
  vehicle,
  onEvent,
  notify,
  session,
  onSessionChange,
  profile,
  organization,
  onProfileSave,
  loraEnabled,
  connected = true,
  pending = false,
  chat,
  unread,
}: {
  vehicle: Vehicle;
  onEvent: (type: 'stop' | 'arrival' | 'sos' | 'network', detail?: string) => Promise<void>;
  notify: (message: string) => void;
  session: DriverSession;
  onSessionChange: (session: DriverSession) => void;
  profile: Profile;
  organization: string;
  onProfileSave: (profile: Profile) => void;
  loraEnabled: boolean;
  connected?: boolean;
  pending?: boolean;
  chat: ReactNode;
  unread: number;
}) {
  const [page, setPage] = useState<'trip' | 'profile' | 'map' | 'chat'>('trip');
  const [mapSelection, setMapSelection] = useState<string | null>(vehicle.id);
  const { lora, stopped, arrived } = session;
  const network = (vehicle as SimVehicle).network ?? (lora ? 'lora' : 'lte');
  const sos = (vehicle as SimVehicle).sos ?? vehicle.status === 'sos';
  const setLora = (value: boolean) => onSessionChange({ ...session, lora: value });
  const setStopped = (value: boolean) => onSessionChange({ ...session, stopped: value });
  const [dialog, setDialog] = useState<'sos' | 'arrival' | 'stop' | 'help' | null>(null);
  const [reason, setReason] = useState('Descanso programado');
  const [detail, setDetail] = useState('');
  async function confirm() {
    try {
      if (dialog === 'sos') {
        await onEvent('sos');
        notify(
          network === 'offline'
            ? 'SOS en cola. Se enviará al reconectar.'
            : 'SOS simulado compartido con el gerente',
        );
      }
      if (dialog === 'arrival') {
        onSessionChange({ ...session, arrived: true, stopped: false });
        await onEvent('arrival');
        notify('Llegada registrada. ¡Buen trabajo!');
      }
      if (dialog === 'stop') {
        setStopped(true);
        await onEvent('stop', `${reason}: ${detail.trim()}`);
        setDetail('');
        notify('Parada registrada en el centro de operaciones');
      }
      setDialog(null);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo aplicar la acción');
    }
  }
  return (
    <div className="driver-stage">
      <main className="driver-phone max-w-md">
        <div className="phone-status">
          <strong>14:35</strong>
          <div>
            <Signal size={14} />
            <span>{network === 'lte' ? '4G' : network === 'lora' ? 'LoRa' : '—'}</span>
            <BatteryFull size={20} />
          </div>
        </div>
        <div className="driver-brand">
          <Brand />
          <button
            className="icon-button"
            aria-label="Ayuda al conductor"
            onClick={() => setDialog('help')}
          >
            <CircleHelp size={20} />
          </button>
        </div>
        <div className={`driver-network ${lora ? 'lora' : ''}`}>
          <span>
            {lora ? <Radio size={19} /> : <Signal size={19} />}
            <strong>
              {network === 'lte'
                ? 'LTE Conectado'
                : network === 'lora'
                  ? 'Modo LoRa'
                  : 'Sin conexión'}
              <small>
                {network === 'lte'
                  ? 'Telemetría celular simulada'
                  : network === 'lora'
                    ? 'Red de contingencia activa'
                    : 'Eventos pendientes hasta reconexión'}
              </small>
            </strong>
          </span>
          <span className="live-dot" />
        </div>
        {page === 'trip' && (
          <div className="driver-truck-photo">
            <img
              src={vehicle.image || '/images/andes-truck.png'}
              alt={`${vehicle.model} · ${vehicle.id}`}
            />
            <span>
              {vehicle.id} · {vehicle.model}
            </span>
          </div>
        )}
        <div className="driver-route-map" hidden={page !== 'map'}>
          <GeoFleetMap vehicles={[vehicle]} selected={mapSelection} onSelect={setMapSelection} />
        </div>
        {page === 'chat' ? (
          chat
        ) : page === 'profile' ? (
          <DriverProfile
            vehicle={vehicle}
            profile={profile}
            organization={organization}
            onSave={onProfileSave}
          />
        ) : page === 'map' ? null : (
          <div className="driver-body">
            <div className="driver-greeting">
              <div>
                <p>Conductor · {vehicle.driver}</p>
                <h2>
                  {arrived
                    ? 'Has llegado a destino'
                    : stopped
                      ? 'Parada en curso'
                      : 'Viaje asignado'}
                </h2>
              </div>
              <button
                className="avatar"
                aria-label="Abrir mi perfil"
                onClick={() => setPage('profile')}
              >
                {vehicle.initials}
              </button>
            </div>
            <div className="driver-trip-card">
              <div className="trip-card-top">
                <span>
                  <Truck size={15} />
                  {vehicle.id} <i /> {vehicle.plate}
                </span>
                <span
                  className={`status-badge ${sos ? 'sos' : arrived ? 'route' : stopped ? 'lora' : vehicle.status}`}
                >
                  <span />
                  {sos
                    ? network === 'offline'
                      ? 'SOS pendiente'
                      : 'SOS enviado'
                    : arrived
                      ? 'Completado'
                      : stopped
                        ? 'En parada'
                        : 'En viaje'}
                </span>
              </div>
              <div className="journey-stops">
                <div className="journey-line" />
                <div>
                  <span className="origin-pin" />
                  <section>
                    <small>ORIGEN</small>
                    <strong>{vehicle.origin}</strong>
                  </section>
                </div>
                <div>
                  <MapPin size={20} />
                  <section>
                    <small>DESTINO</small>
                    <strong>{vehicle.destination}</strong>
                  </section>
                </div>
              </div>
              <div className="cargo-info">
                <Package size={19} />
                <div>
                  <small>Carga asignada</small>
                  <strong>{vehicle.cargo}</strong>
                </div>
              </div>
              <div className="trip-progress">
                <div>
                  <strong>Progreso del viaje</strong>
                  <span>{arrived ? 100 : Math.round(vehicle.progress)}%</span>
                </div>
                <Progress value={arrived ? 100 : vehicle.progress} />
                <p>
                  <span>
                    {arrived
                      ? vehicle.distance
                      : Math.round((vehicle.distance * vehicle.progress) / 100)}{' '}
                    de {vehicle.distance} km
                  </span>
                  <span>
                    Llegada est. <strong>{arrived ? 'Registrada' : vehicle.eta}</strong>
                  </span>
                </p>
              </div>
            </div>
            <div className="driver-section-label">CONTROLES DEL VIAJE</div>
            <div className="driver-actions">
              <button
                className="driver-stop"
                disabled={!connected || pending || arrived || sos}
                onClick={async () => {
                  if (stopped) {
                    setStopped(false);
                    void onEvent('stop', 'Viaje reanudado')
                      .then(() => notify('Viaje reanudado'))
                      .catch((error) => notify(error.message));
                  } else setDialog('stop');
                }}
              >
                {stopped ? <Navigation size={21} /> : <Square size={19} />}
                <span>{stopped ? 'Reanudar Viaje' : 'Reportar Parada'}</span>
                <ArrowRight size={17} />
              </button>
              <button
                className="driver-arrival"
                disabled={!connected || pending || arrived || sos}
                onClick={() => setDialog('arrival')}
              >
                {arrived ? <CheckCheck size={22} /> : <Flag size={21} />}
                <span>{arrived ? 'Llegada registrada' : 'Llegada a Destino'}</span>
                <ArrowRight size={17} />
              </button>
            </div>
            <p className="driver-security">
              <ShieldCheck size={13} />
              Unidad {vehicle.id} · Centro de operaciones
            </p>
            <button
              className="network-demo"
              disabled={!connected || pending}
              onClick={() => {
                setLora(!lora);
                void onEvent('network', !lora ? (loraEnabled ? 'lora' : 'offline') : 'route')
                  .then(() =>
                    notify(
                      !lora
                        ? loraEnabled
                          ? 'Simulación: red LoRa activada'
                          : 'Simulación: sin conexión, respaldo LoRa desactivado'
                        : 'Simulación: conexión LTE restaurada',
                    ),
                  )
                  .catch((error) => notify(error.message));
              }}
            >
              {lora ? <Signal size={14} /> : <WifiOff size={14} />}Simular{' '}
              {lora ? 'conexión LTE' : 'pérdida de señal LTE'}
              <ArrowRight size={13} />
            </button>
          </div>
        )}
        <div className="driver-sos-dock">
          <button
            className="sos-button"
            disabled={!connected || pending || sos}
            onClick={() => setDialog('sos')}
          >
            <span className="sos-symbol">
              <Siren size={25} />
            </span>
            <span>
              <strong>SOS · Necesito ayuda</strong>
              <small>Alertar al centro de operaciones</small>
            </span>
            <ArrowRight size={19} />
          </button>
        </div>
        <nav className="driver-bottom-nav" aria-label="Navegación del conductor">
          <button className={page === 'chat' ? 'active' : ''} onClick={() => setPage('chat')}>
            <MessageCircle size={19} />
            Chat{!!unread && <b className="unread-count">{unread}</b>}
          </button>
          <button
            className={page === 'map' ? 'active' : ''}
            aria-current={page === 'map' ? 'page' : undefined}
            onClick={() => setPage('map')}
          >
            <MapIcon size={19} /> Mapa
          </button>
          <button
            className={page === 'trip' ? 'active' : ''}
            aria-current={page === 'trip' ? 'page' : undefined}
            onClick={() => setPage('trip')}
          >
            <Navigation size={19} />
            Mi viaje
          </button>
          <button
            className={page === 'profile' ? 'active' : ''}
            aria-current={page === 'profile' ? 'page' : undefined}
            onClick={() => setPage('profile')}
          >
            <UserRound size={19} />
            Mi perfil
          </button>
        </nav>
        <div className="phone-home">
          <span />
        </div>
      </main>
      {dialog && (
        <Modal
          title={
            dialog === 'sos'
              ? '¿Necesitas ayuda inmediata?'
              : dialog === 'arrival'
                ? 'Confirmar llegada'
                : dialog === 'help'
                  ? 'Siempre a tu lado'
                  : 'Reportar una parada'
          }
          onClose={() => setDialog(null)}
        >
          {dialog === 'help' ? (
            <>
              <p className="modal-description">
                Reporta una parada para informar a operaciones, confirma tu llegada al finalizar el
                trayecto o utiliza SOS ante un incidente.
              </p>
              <div className="settings-note">
                <Bell size={18} />
                Esta beta simula las alertas. No contacta servicios de emergencia.
              </div>
              <button className="primary-button w-full mt-5" onClick={() => setDialog(null)}>
                Entendido
                <Check size={16} />
              </button>
            </>
          ) : (
            <>
              <p className="modal-description">
                {dialog === 'sos'
                  ? 'Se registrará una alerta SOS con tu vehículo y ubicación simulada en el panel del gerente.'
                  : dialog === 'arrival'
                    ? `Se registrará el fin de tu viaje a ${vehicle.destination} y se actualizará el progreso al 100%.`
                    : 'Selecciona el motivo para mantener informado al centro de operaciones.'}
              </p>
              {dialog === 'stop' && (
                <div>
                  <label className="form-label">
                    Motivo de la parada
                    <select value={reason} onChange={(e) => setReason(e.target.value)}>
                      <option>Descanso programado</option>
                      <option>Carga de combustible</option>
                      <option>Revisión mecánica</option>
                      <option>Condiciones del camino</option>
                    </select>
                  </label>
                  <label className="form-label">
                    Justificación
                    <textarea
                      rows={3}
                      maxLength={400}
                      minLength={5}
                      placeholder="Explica brevemente la parada"
                      value={detail}
                      onChange={(e) => setDetail(e.target.value)}
                    />
                  </label>
                </div>
              )}
              <div className="modal-actions">
                <button className="secondary-button" onClick={() => setDialog(null)}>
                  <ArrowLeft size={16} />
                  Cancelar
                </button>
                <button
                  className={dialog === 'sos' ? 'danger-button' : 'primary-button'}
                  onClick={confirm}
                  disabled={
                    !connected || pending || (dialog === 'stop' && detail.trim().length < 5)
                  }
                >
                  {dialog === 'sos' ? 'Enviar SOS' : 'Confirmar'}
                  {dialog === 'sos' ? <Siren size={17} /> : <Check size={17} />}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
