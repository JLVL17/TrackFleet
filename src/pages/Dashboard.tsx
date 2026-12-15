import { useState } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Truck,
  WifiOff,
  Siren,
  Search,
  SlidersHorizontal,
  ChevronRight,
  ArrowRight,
  Radio,
  CircleCheck,
  Clock3,
  BellRing,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Vehicle, FleetEvent, VehicleStatus } from '../data/mockData';
import type { SimVehicle, SOSAlert } from '../data/simulation';
import { activeSOSCount } from '../data/simulation';
import FleetMap from '../components/GeoFleetMap';
import { StatusBadge, Progress } from '../components/ui';

interface Props {
  vehicles: Vehicle[];
  events: FleetEvent[];
  sosAlerts: SOSAlert[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  connected: boolean;
}
export default function Dashboard({
  vehicles,
  events,
  sosAlerts,
  selected,
  onSelect,
  connected,
}: Props) {
  const [filter, setFilter] = useState<VehicleStatus | 'all'>('all');
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const active = vehicles.filter((v) => v.status !== 'offline').length;
  const offline = vehicles.length - active;
  const alerts = activeSOSCount({ alerts: sosAlerts });
  const networks = vehicles.reduce(
    (counts, vehicle) => {
      const network =
        (vehicle as SimVehicle).network ??
        (vehicle.status === 'lora' ? 'lora' : vehicle.status === 'offline' ? 'offline' : 'lte');
      counts[network]++;
      return counts;
    },
    { lte: 0, lora: 0, offline: 0 },
  );
  const filtered = vehicles.filter(
    (v) =>
      (filter === 'all' || v.status === filter) &&
      `${v.id} ${v.plate} ${v.driver}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MONITOREO DE FLOTA / BOLIVIA</div>
          <h1>Control de operaciones</h1>
          <p>Ubicación reportada, conectividad e incidentes de tus vehículos.</p>
        </div>
        <div className="heading-live">
          <span className={connected ? 'live-dot' : 'disconnected-dot'} />
          <span>
            {connected ? 'Sesión conectada' : 'Sin conexión al simulador'}
            <small>
              {connected ? 'Actualización cada segundo' : 'Verifica el coordinador local'}
            </small>
          </span>
        </div>
      </div>
      <section className="dashboard-welcome">
        <span className="eyebrow">TU OPERACIÓN, SIEMPRE CERCA</span>
        <h2>Cada viaje tiene una historia.</h2>
        <p>
          Acompaña a tu equipo y mantén el pulso de tu flota, desde el primer kilómetro hasta su
          destino.
        </p>
        <Link to="/flota">
          Explorar mi flota <ArrowRight size={15} />
        </Link>
      </section>
      <div className="metrics-grid">
        <Metric
          label="Vehículos conectados"
          value={String(active).padStart(2, '0')}
          icon={<Truck size={21} />}
          trend="Telemetría por LTE o LoRa"
          direction="up"
          color="green"
        >
          <span className="metric-fraction">/ {String(vehicles.length).padStart(2, '0')}</span>
        </Metric>
        <Metric
          label="Vehículos offline"
          value={String(offline).padStart(2, '0')}
          icon={<WifiOff size={21} />}
          trend="Requieren seguimiento"
          direction="down"
          color="slate"
        />
        <Metric
          label="Alertas SOS"
          value={String(alerts).padStart(2, '0')}
          icon={<Siren size={21} />}
          trend={alerts ? 'Pendiente de atención' : 'Sin alertas pendientes'}
          direction="alert"
          color="red"
        />
      </div>
      <section className="monitor-section">
        <div className="section-bar">
          <div className="flex items-center gap-2.5">
            <h2>Mapa de operaciones</h2>
            <span className="count-label">{vehicles.length} vehículos</span>
          </div>
          <div className="map-legend">
            <span>
              <i className="bg-emerald-600" />
              En ruta
            </span>
            <span>
              <i className="bg-amber-500" />
              Zona ciega
            </span>
            <span>
              <i className="bg-red-500" />
              SOS
            </span>
            <span>
              <i className="bg-slate-400" />
              Offline
            </span>
          </div>
        </div>
        <div className="monitor-layout">
          <div className="map-column">
            <FleetMap vehicles={filtered} selected={selected} onSelect={onSelect} />
            <div className="map-footer">
              <span>
                <Radio size={15} />
                <strong>Conectividad híbrida</strong>
                <span className="map-footer-description">
                  Posiciones reportadas · selecciona un vehículo para seguirlo
                </span>
              </span>
              <span className="simulation-label">SIMULACIÓN</span>
            </div>
          </div>
          <div className="fleet-panel">
            <div className="fleet-panel-title">
              <h3>Vehículos</h3>
              <button
                className={`icon-button ${showFilters ? 'is-active' : ''}`}
                aria-label="Mostrar filtros de estado"
                onClick={() => setShowFilters(!showFilters)}
              >
                <SlidersHorizontal size={17} />
              </button>
            </div>
            <label className="search-input">
              <Search size={16} />
              <input
                placeholder="Buscar vehículo o conductor..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Buscar vehículo o conductor"
              />
              <span>⌕</span>
            </label>
            {showFilters && (
              <select
                className="filter-select"
                value={filter}
                onChange={(e) => setFilter(e.target.value as typeof filter)}
                aria-label="Filtrar por estado"
              >
                <option value="all">Todos los estados</option>
                <option value="route">En ruta</option>
                <option value="lora">Zona ciega</option>
                <option value="sos">SOS / Alerta</option>
                <option value="offline">Offline</option>
              </select>
            )}
            <div className="fleet-tabs">
              <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
                Todos <span>{vehicles.length}</span>
              </button>
              <button
                className={filter === 'route' ? 'active' : ''}
                onClick={() => setFilter('route')}
              >
                En ruta
              </button>
              <button className={filter === 'sos' ? 'active' : ''} onClick={() => setFilter('sos')}>
                Alertas <span className="alert-tab-count">{alerts}</span>
              </button>
            </div>
            <div className="vehicle-list">
              {filtered.length ? (
                filtered.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => onSelect(selected === v.id ? null : v.id)}
                    className={`vehicle-list-item ${selected === v.id ? 'selected' : ''}`}
                  >
                    <div className="vehicle-item-top">
                      <img
                        className="mini-truck-photo"
                        src={v.image || '/images/andes-truck.png'}
                        alt={v.model}
                      />
                      <span className="vehicle-name">
                        <strong>
                          {v.id}
                          <small>{v.plate}</small>
                        </strong>
                        <span>{v.driver}</span>
                      </span>
                      <ChevronRight size={15} className="vehicle-chevron" />
                    </div>
                    <div className="vehicle-item-bottom">
                      <span>
                        {v.origin}
                        <ArrowRight size={11} />
                        {v.destination}
                      </span>
                      <StatusBadge status={v.status} />
                    </div>
                    {selected === v.id && (
                      <div className="vehicle-expanded">
                        <Progress value={v.progress} />
                        <div>
                          <span>{Math.round(v.progress)}% del recorrido</span>
                          <span>{v.speed} km/h</span>
                        </div>
                      </div>
                    )}
                  </button>
                ))
              ) : (
                <div className="empty-state">
                  <Search size={25} />
                  <p>No hay vehículos con estos filtros.</p>
                  <button
                    onClick={() => {
                      setQuery('');
                      setFilter('all');
                    }}
                  >
                    Limpiar búsqueda
                  </button>
                </div>
              )}
            </div>
            <Link to="/flota" className="fleet-panel-footer">
              Ver toda la flota
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </section>
      <div className="dashboard-bottom">
        <section className="activity-card">
          <div className="section-bar">
            <div className="flex items-center gap-2.5">
              <h2>Actividad reciente</h2>
              <span className="small-dot" />
            </div>
            <Link to="/historial" className="text-link">
              Ver historial
              <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="activity-list">
            {events.slice(0, 3).map((e) => (
              <div className="activity-row" key={e.id}>
                <span className={`activity-icon ${e.type}`}>
                  {e.type === 'danger' ? (
                    <BellRing size={16} />
                  ) : e.type === 'warning' ? (
                    <Radio size={16} />
                  ) : (
                    <CircleCheck size={16} />
                  )}
                </span>
                <div>
                  <strong>
                    {e.title}
                    <span>{e.vehicle}</span>
                  </strong>
                  <p>{e.detail}</p>
                </div>
                <time>{e.time}</time>
              </div>
            ))}
          </div>
        </section>
        <section className="connectivity-card operational-connectivity">
          <div className="connectivity-card-top">
            <span className="connectivity-symbol">
              <Radio size={22} />
            </span>
            <span className="beta-badge">ESTADO DE RED</span>
          </div>
          <h2>Conectividad de la flota</h2>
          <div className="network-summary">
            <div>
              <span className="network-state lte" />{' '}
              <span>
                LTE <small>Red celular</small>
              </span>
              <strong>{networks.lte}</strong>
            </div>
            <div>
              <span className="network-state lora" />{' '}
              <span>
                LoRa <small>Red de contingencia</small>
              </span>
              <strong>{networks.lora}</strong>
            </div>
            <div>
              <span className="network-state offline" />{' '}
              <span>
                Offline <small>Última posición conservada</small>
              </span>
              <strong>{networks.offline}</strong>
            </div>
          </div>
          <Link to="/simulacion" className="text-link">
            Controlar escenario <ArrowUpRight size={14} />
          </Link>
        </section>
      </div>
      <footer className="page-footer">
        <span>TrackFleet · Transporte pesado · Bolivia</span>
        <span>
          <span className="live-dot" /> Entorno beta · Datos de demostración
        </span>
      </footer>
    </>
  );
}
function Metric({
  label,
  value,
  icon,
  trend,
  direction,
  color,
  children,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  trend: string;
  direction: string;
  color: string;
  children?: React.ReactNode;
}) {
  return (
    <section className={`metric-card ${color}`}>
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">{icon}</span>
      </div>
      <div className="metric-value">
        {value}
        {children}
      </div>
      <div className="metric-bottom">
        {direction === 'up' ? (
          <ArrowUpRight size={13} />
        ) : direction === 'down' ? (
          <ArrowDownRight size={13} />
        ) : (
          <Clock3 size={13} />
        )}
        <span>{trend}</span>
        <span className="metric-period">En este momento</span>
      </div>
    </section>
  );
}
