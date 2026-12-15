import { useEffect, useState } from 'react';
import { Routes, Route, useLocation, Link, NavLink, Navigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Settings2,
  ShieldCheck,
  Siren,
  Truck,
  X,
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import { HistoryPage, SettingsPage } from './pages/ManagementPages';
import { ManagedFleetPage, ManagedRoutesPage, UsersPage } from './pages/CatalogPages';
import DriverPage from './pages/DriverPage';
import { simulationUrl, useSimulation } from './hooks/useSimulation';
import SimulationConsole from './components/SimulationConsole';
import EmbeddedMap from './pages/EmbeddedMap';
import type { SimulationCommand } from './data/simulation';
import { Modal, Toast } from './components/ui';
import { defaultSettings } from './data/mockData';
import { useLocalPreferences } from './hooks/useLocalPreferences';
import { ChatPage } from './components/Communications';
import SOSAlarm from './components/SOSAlarm';
import Incidents from './components/Incidents';
import { useInbox } from './hooks/useCommunications';
import { NotificationControl } from './components/NotificationControl';
import AuthGate, { Avatar, ProfileEditor, useAccount } from './components/Account';
import FloatingAssistant from './components/FloatingAssistant';
import { apiRequest } from './data/authApi';
import type { Account } from './data/authApi';
import ThemeToggle, { useTheme } from './components/ThemeToggle';

const nativeShell = new URLSearchParams(window.location.search).get('native') === '1';
const pageNames: Record<string, string> = {
  '/': 'Centro de operaciones',
  '/flota': 'Flota',
  '/rutas': 'Rutas',
  '/historial': 'Historial',
  '/configuracion': 'Configuración',
  '/simulacion': 'Simulación',
  '/chat': 'Chat interno',
  '/alertas': 'Incidentes SOS',
  '/usuarios': 'Usuarios',
  '/perfil': 'Mi perfil',
};
export default function App() {
  const theme = useTheme();
  return (
    <AuthGate>
      <AuthenticatedApp theme={theme} />
    </AuthGate>
  );
}
function AuthenticatedApp({ theme }: { theme: ReturnType<typeof useTheme> }) {
  const location = useLocation();
  return location.pathname === '/mapa' ? (
    <EmbeddedMap />
  ) : location.pathname === '/copiloto' ? (
    <CopilotOnly />
  ) : location.pathname === '/perfil' && nativeShell ? (
    <div className="standalone-profile">
      <ProfileEditor />
    </div>
  ) : (
    <WorkspaceApp theme={theme} />
  );
}
function CopilotOnly() {
  const simulation = useSimulation();
  return (
    <div className="copilot-only">
      <FloatingAssistant connected={simulation.connected} defaultOpen />
    </div>
  );
}
function WorkspaceApp({ theme }: { theme: ReturnType<typeof useTheme> }) {
  const { user, update, exit } = useAccount();
  const driverMode = user.role === 'driver',
    driverId = user.vehicleId || '';
  const [settings, saveSettings] = useLocalPreferences(
    `trackfleet.workspace.v2.${user.id}`,
    defaultSettings,
  );
  const simulation = useSimulation(),
    { vehicles, events } = simulation.state;
  const driverVehicle = vehicles.find((v) => v.id === driverId);
  const reportedVehicles = vehicles.map((v) => ({
    ...v,
    progress: v.reportedProgress,
    speed: v.reportedSpeed,
  }));
  const inbox = useInbox(simulationUrl, user.role, driverMode ? driverId : undefined);
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false),
    [profile, setProfile] = useState(false),
    [notifications, setNotifications] = useState(false),
    [toast, setToast] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  const visibleNotifications = settings.alerts ? events : events.filter((e) => e.type === 'danger');
  async function onDriverEvent(type: 'stop' | 'arrival' | 'sos' | 'network', detail?: string) {
    const action: SimulationCommand =
      type === 'arrival'
        ? { type: 'arrive', vehicleId: driverId }
        : type === 'network'
          ? {
              type: 'network',
              vehicleId: driverId,
              mode: detail === 'lora' ? 'lora' : detail === 'offline' ? 'offline' : 'lte',
            }
          : type === 'stop' && detail === 'Viaje reanudado'
            ? { type: 'resume', vehicleId: driverId }
            : type === 'stop'
              ? { type: 'stop', vehicleId: driverId, reason: detail }
              : { type: 'sos', vehicleId: driverId };
    await simulation.command(action);
  }
  return (
    <div
      className={`${driverMode ? 'app driver-app' : 'app'} ${nativeShell ? 'native-shell' : ''}`}
    >
      {!driverMode && (
        <Sidebar
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          onSupport={() => setProfile(true)}
          organization={settings.name}
          user={user}
        />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            {!driverMode && (
              <button
                className="mobile-menu icon-button"
                onClick={() => setMenuOpen(true)}
                aria-label="Abrir menú"
                aria-expanded={menuOpen}
                aria-controls="main-sidebar"
              >
                <Menu size={21} />
              </button>
            )}
            <span className="breadcrumb-root">TrackFleet</span>
            <ChevronRight size={13} />
            <strong>
              {driverMode ? 'Mi viaje' : pageNames[location.pathname] || 'Mi espacio'}
            </strong>
          </div>
          <div className="topbar-actions">
            <ThemeToggle {...theme} />
            <span className="session-role">
              <ShieldCheck size={14} />
              {driverMode ? 'Conductor' : 'Administrador'}
            </span>
            {!nativeShell && (
              <NotificationControl
                state={simulation.state}
                threads={inbox.threads}
                driverMode={driverMode}
                driverId={driverId}
                generalAlerts={settings.alerts}
              />
            )}
            {!driverMode && (
              <Link
                to="/chat"
                className="header-chat icon-button"
                aria-label={`Chat interno: ${inbox.unread} sin leer`}
              >
                <MessageCircle size={20} />
                {!!inbox.unread && <b className="unread-count">{inbox.unread}</b>}
              </Link>
            )}
            <div className="notification-container">
              <button
                className="notification-button"
                aria-label="Ver notificaciones"
                aria-expanded={notifications}
                onClick={() => setNotifications(!notifications)}
              >
                <Bell size={19} />
                {!!visibleNotifications.length && <i />}
              </button>
              {notifications && (
                <div className="notifications-popover">
                  <div className="flex items-center justify-between">
                    <h3>Notificaciones</h3>
                    <button
                      className="icon-button"
                      aria-label="Cerrar notificaciones"
                      onClick={() => setNotifications(false)}
                    >
                      <X size={16} />
                    </button>
                  </div>
                  {visibleNotifications.slice(0, 5).map((e) => (
                    <div className="notification-event" key={e.id}>
                      <span className={`event-dot ${e.type}`} />
                      <div>
                        <strong>{e.title}</strong>
                        <p>
                          {e.vehicle} · {e.time}
                        </p>
                      </div>
                    </div>
                  ))}
                  {!visibleNotifications.length && <p className="muted">Sin avisos pendientes.</p>}
                  {!driverMode && (
                    <Link
                      to="/historial"
                      className="text-link"
                      onClick={() => setNotifications(false)}
                    >
                      Abrir historial
                      <ArrowUpRight size={14} />
                    </Link>
                  )}
                </div>
              )}
            </div>
            <button
              className="topbar-profile"
              onClick={() => setProfile(true)}
              aria-label="Abrir mi perfil"
            >
              <Avatar user={user} />
              <span className="profile-name">{user.name.split(' ')[0]}</span>
            </button>
            <button
              className="icon-button logout-button"
              aria-label="Cerrar sesión"
              onClick={() => void exit()}
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        {driverMode ? (
          driverVehicle ? (
            <DriverPage
              key={driverId}
              vehicle={driverVehicle}
              connected={simulation.connected}
              pending={simulation.pending}
              onEvent={onDriverEvent}
              notify={setToast}
              session={{
                lora: driverVehicle.network !== 'lte',
                stopped: driverVehicle.phase === 'stopped',
                arrived: driverVehicle.phase === 'arrived',
              }}
              onSessionChange={() => {}}
              profile={{ phone: user.phone }}
              loraEnabled={simulation.state.loraEnabled}
              chat={<ChatPage vehicles={vehicles} role="driver" vehicleId={driverId} />}
              unread={inbox.unread}
              organization={settings.name}
              onProfileSave={(next) => {
                void apiRequest<{ user: Account }>(simulationUrl, '/api/auth/profile', 'PATCH', {
                  ...user,
                  phone: next.phone,
                })
                  .then((r) => {
                    update(r.user);
                    setToast('Perfil actualizado');
                  })
                  .catch((e) => setToast(e.message));
              }}
            />
          ) : (
            <main className="unassigned-driver">
              <Truck size={42} />
              <h1>
                {simulation.connected
                  ? 'Tu próximo viaje está por comenzar'
                  : 'Conectando con tu operación…'}
              </h1>
              <p>
                {simulation.connected
                  ? 'Administración debe asignarte una unidad. Puedes personalizar tu cuenta desde tu perfil.'
                  : 'Esperando los datos de tu unidad.'}
              </p>
              <button className="primary-button" onClick={() => setProfile(true)}>
                Abrir mi perfil
              </button>
            </main>
          )
        ) : (
          <main className="page-content">
            <div className="simulation-live-bar">
              <span className={simulation.connected ? 'live-dot' : 'disconnected-dot'} />
              <strong>
                {simulation.connected
                  ? simulation.state.playing
                    ? 'Simulación en curso'
                    : 'Operación conectada'
                  : 'Coordinador desconectado'}
              </strong>
              <span>{simulation.state.speed}× · Entorno de demostración</span>
              <Link className="text-link" to="/simulacion">
                Laboratorio
                <ArrowUpRight size={14} />
              </Link>
            </div>
            <Routes>
              <Route
                path="/"
                element={
                  <Dashboard
                    sosAlerts={simulation.state.alerts}
                    connected={simulation.connected}
                    vehicles={reportedVehicles}
                    events={events}
                    selected={selected}
                    onSelect={setSelected}
                  />
                }
              />
              <Route
                path="/flota"
                element={<ManagedFleetPage vehicles={reportedVehicles} notify={setToast} />}
              />
              <Route
                path="/rutas"
                element={<ManagedRoutesPage vehicles={reportedVehicles} notify={setToast} />}
              />
              <Route path="/usuarios" element={<UsersPage notify={setToast} />} />
              <Route path="/chat" element={<ChatPage vehicles={vehicles} />} />
              <Route path="/asistente" element={<Navigate to="/" replace />} />
              <Route path="/perfil" element={<ProfileEditor />} />
              <Route
                path="/alertas"
                element={
                  <Incidents
                    state={simulation.state}
                    command={simulation.command}
                    disabled={!simulation.connected || simulation.pending}
                  />
                }
              />
              <Route
                path="/simulacion"
                element={
                  <SimulationConsole
                    state={simulation.state}
                    connected={simulation.connected}
                    pending={simulation.pending}
                    command={simulation.command}
                    selected={selected}
                    onSelect={setSelected}
                    notify={setToast}
                  />
                }
              />
              <Route
                path="/historial"
                element={<HistoryPage events={events} notify={setToast} />}
              />
              <Route
                path="/configuracion"
                element={
                  <>
                    <ProfileEditor />
                    <SettingsPage
                      settings={{ ...settings, lora: simulation.state.loraEnabled }}
                      onSave={(next) => {
                        void simulation
                          .command({ type: 'lora', enabled: next.lora })
                          .then(() => {
                            saveSettings(next);
                            setToast('Configuración guardada');
                          })
                          .catch((e) => setToast(e.message));
                      }}
                    />
                  </>
                }
              />
              <Route
                path="*"
                element={
                  <div className="not-found">
                    <h1>Este camino todavía no existe.</h1>
                    <Link className="primary-button" to="/">
                      Volver al inicio
                    </Link>
                  </div>
                }
              />
            </Routes>
          </main>
        )}
      </div>
      {!driverMode && (
        <nav className="admin-mobile-nav" aria-label="Navegación móvil del administrador">
          {[
            { to: '/', label: 'Inicio', icon: LayoutDashboard },
            { to: '/flota', label: 'Flota', icon: Truck },
            { to: '/alertas', label: 'SOS', icon: Siren },
            { to: '/chat', label: 'Chat', icon: MessageCircle },
            { to: '/configuracion', label: 'Ajustes', icon: Settings2 },
          ].map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'}>
              <Icon size={20} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      )}
      <FloatingAssistant connected={simulation.connected} />
      <SOSAlarm
        state={simulation.state}
        enabled={!driverMode && !nativeShell && simulation.state.sessionId !== '0'}
        pending={simulation.pending}
        command={simulation.command}
      />
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
      {profile && (
        <Modal title="Tu cuenta TrackFleet" onClose={() => setProfile(false)}>
          <ProfileEditor />
        </Modal>
      )}
    </div>
  );
}
