import { NavLink } from 'react-router-dom';
import { useState } from 'react';
import type { Account } from '../data/authApi';
import {
  LayoutDashboard,
  Truck,
  Route,
  History,
  Settings2,
  ArrowUpRight,
  Radio,
  ChevronDown,
  Headphones,
  X,
  FlaskConical,
  MessageCircle,
  Users,
  Siren,
  Pin,
  PinOff,
} from 'lucide-react';
export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M7 7h21l-4 6h-8l-5 13H5l6-16H7z" fill="currentColor" />
        </svg>
      </span>
      <span>
        track<span className="font-normal">fleet</span>
        <span className="brand-dot">.</span>
      </span>
    </div>
  );
}
const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/flota', label: 'Flota', icon: Truck },
  { to: '/rutas', label: 'Rutas', icon: Route },
  { to: '/alertas', label: 'Incidentes SOS', icon: Siren },
  { to: '/chat', label: 'Chat interno', icon: MessageCircle },
  { to: '/usuarios', label: 'Usuarios', icon: Users },
  { to: '/simulacion', label: 'Simulación', icon: FlaskConical },
  { to: '/historial', label: 'Historial', icon: History },
  { to: '/configuracion', label: 'Configuración', icon: Settings2 },
];
export default function Sidebar({
  open,
  onClose,
  onSupport,
  organization,
  user,
}: {
  open: boolean;
  onClose: () => void;
  onSupport: () => void;
  organization: string;
  user: Account;
}) {
  const [pinned, setPinned] = useState(false);
  return (
    <>
      <div className={`sidebar-scrim ${open ? 'visible' : ''}`} onClick={onClose} />
      <aside
        id="main-sidebar"
        aria-label="Menú lateral"
        className={`sidebar ${open ? 'open' : ''} ${pinned ? 'pinned' : ''}`}
      >
        <div className="flex items-center justify-between">
          <Brand />
          <button className="sidebar-close" onClick={onClose} aria-label="Cerrar menú">
            <X size={20} />
          </button>
        </div>
        <button
          className="sidebar-pin"
          onClick={() => setPinned(!pinned)}
          aria-pressed={pinned}
          title={pinned ? 'Ocultar automáticamente el menú' : 'Mantener abierto el menú'}
        >
          {pinned ? <PinOff size={16} /> : <Pin size={16} />}
          <span>{pinned ? 'Ocultar automáticamente' : 'Mantener abierto'}</span>
        </button>
        <button className="workspace-button" onClick={onSupport}>
          <span className="workspace-avatar">A</span>
          <span>
            <strong>{organization}</strong>
            <small>Operador de transporte</small>
          </span>
          <ChevronDown size={15} />
        </button>
        <div className="nav-caption">OPERACIONES</div>
        <nav aria-label="Navegación principal">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              end={to === '/'}
              key={to}
              to={to}
              title={label}
              aria-label={label}
              onClick={onClose}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={19} strokeWidth={1.7} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="network-card">
            <span className="network-icon">
              <Radio size={19} />
            </span>
            <strong>Enlace híbrido</strong>
            <p>LTE celular y respaldo LoRa.</p>
            <div>Entorno de demostración</div>
          </div>
          <button className="support-button" onClick={onSupport}>
            <Headphones size={18} />
            Mi cuenta
            <ArrowUpRight size={15} />
          </button>
          <div className="sidebar-footer">
            {user.avatar ? (
              <img className="avatar account-avatar" src={user.avatar} alt="Mi foto" />
            ) : (
              <span className="avatar manager-avatar">
                {user.name
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')}
              </span>
            )}
            <div>
              <strong>{user.name}</strong>
              <small>Administrador</small>
            </div>
            <span className="online-tiny" />
          </div>
        </div>
      </aside>
    </>
  );
}
