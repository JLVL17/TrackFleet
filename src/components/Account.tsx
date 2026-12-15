import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  ShieldCheck,
  Upload,
  UserRound,
} from 'lucide-react';
import { apiRequest, getSessionToken, login, logout, setSessionToken } from '../data/authApi';
import type { Account } from '../data/authApi';
import { isSessionToken } from '../data/embeddedSession';
import { simulationUrl } from '../hooks/useSimulation';
import { Brand } from './Sidebar';

const AccountContext = createContext<{
  user: Account;
  update: (u: Account) => void;
  exit: () => Promise<void>;
} | null>(null);
export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error('Cuenta no disponible');
  return value;
}
export function Avatar({ user }: { user: Pick<Account, 'name' | 'avatar'> }) {
  return user.avatar ? (
    <img className="avatar account-avatar" src={user.avatar} alt={`Foto de ${user.name}`} />
  ) : (
    <span className="avatar account-avatar">
      {user.name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')}
    </span>
  );
}
export async function uploadImage(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw new Error('Elige una imagen PNG, JPG o WebP de hasta 8 MB');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas'),
      scale = Math.min(1, 1100 / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const value = canvas.toDataURL('image/jpeg', 0.8);
    if (value.length > 700000)
      throw new Error('La imagen es demasiado grande; selecciona una más pequeña');
    return value;
  } finally {
    URL.revokeObjectURL(url);
  }
}
type NativeSessionWindow = Window & {
  ReactNativeWebView?: { postMessage: (message: string) => void };
};
function embeddedSessionHost() {
  return !!(window as NativeSessionWindow).ReactNativeWebView || window.parent !== window;
}
function notifySessionHost(type: 'trackfleet:ready' | 'trackfleet:session-expired') {
  const native = (window as NativeSessionWindow).ReactNativeWebView;
  if (native) native.postMessage(JSON.stringify({ type }));
  else if (window.parent !== window) window.parent.postMessage({ type }, '*');
}
export default function AuthGate({ children }: { children: ReactNode }) {
  const embedded = embeddedSessionHost();
  const [user, setUser] = useState<Account | null>(null),
    [loading, setLoading] = useState(embedded || !!getSessionToken());
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    let requestVersion = 0;
    let received = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    async function acceptSession(value: string) {
      received = true;
      clearTimeout(timeout);
      const version = ++requestVersion;
      setSessionToken(value);
      setLoading(true);
      setMessage('');
      try {
        const result = await apiRequest<{ user: Account }>(simulationUrl, '/api/auth/me');
        if (active && version === requestVersion) setUser(result.user);
      } catch (error) {
        if (active && version === requestVersion) {
          setUser(null);
          setMessage(error instanceof Error ? error.message : 'No se pudo verificar la sesión.');
        }
      } finally {
        if (active && version === requestVersion) setLoading(false);
      }
    }
    const expire = () => {
      setUser(null);
      setMessage('Tu sesión terminó. Inicia sesión nuevamente.');
      notifySessionHost('trackfleet:session-expired');
    };
    const bridge = (event: MessageEvent) => {
      if (
        event.source !== window.parent ||
        window.parent === window ||
        event.data?.type !== 'trackfleet:session'
      )
        return;
      let origin: URL;
      try {
        origin = new URL(event.origin);
      } catch {
        return;
      }
      if (
        origin.hostname !== window.location.hostname ||
        !['8081', '8082', '5173', '5174'].includes(origin.port) ||
        !isSessionToken(event.data.token)
      )
        return;
      void acceptSession(event.data.token);
    };
    const nativeBridge = (event: Event) => {
      const value = (event as CustomEvent<unknown>).detail;
      if (!(window as NativeSessionWindow).ReactNativeWebView || !isSessionToken(value)) return;
      void acceptSession(value);
    };
    window.addEventListener('trackfleet:expired', expire);
    window.addEventListener('trackfleet:native-session', nativeBridge);
    window.addEventListener('message', bridge);
    if (embedded) {
      // Android may finish loading before React installs its listeners. Request
      // the session only after they exist; never show a second login form.
      timeout = setTimeout(() => {
        if (active && !received) {
          setLoading(false);
          setMessage('No se pudo recibir la sesión de la app. Toca Reintentar.');
        }
      }, 10000);
      notifySessionHost('trackfleet:ready');
    } else if (getSessionToken()) void acceptSession(getSessionToken());
    return () => {
      active = false;
      clearTimeout(timeout);
      window.removeEventListener('trackfleet:expired', expire);
      window.removeEventListener('trackfleet:native-session', nativeBridge);
      window.removeEventListener('message', bridge);
    };
  }, [embedded]);
  async function exit() {
    try {
      await logout(simulationUrl);
    } catch {
      /* Local session is cleared even if disconnected. */
    }
    setUser(null);
    notifySessionHost('trackfleet:session-expired');
  }
  if (loading || (!user && embedded))
    return (
      <div className="auth-loading">
        <Brand />
        <p role={message ? 'alert' : 'status'}>{message || 'Verificando tu sesión…'}</p>
        {!loading && message && (
          <button className="primary-button" onClick={() => notifySessionHost('trackfleet:ready')}>
            Reintentar
          </button>
        )}
      </div>
    );
  if (!user) return <LoginPage message={message} onLogin={setUser} />;
  return (
    <AccountContext.Provider value={{ user, update: setUser, exit }}>
      <div data-accent={user.accent}>
        {user.mustChangePassword ? (
          <div className="first-access">
            <Brand />
            <ProfileEditor firstAccess />
          </div>
        ) : (
          children
        )}
      </div>
    </AccountContext.Provider>
  );
}
function LoginPage({ message, onLogin }: { message: string; onLogin: (u: Account) => void }) {
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [visible, setVisible] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState('');
  return (
    <main className="login-page">
      <section className="login-story">
        <Brand />
        <div>
          <span className="login-kicker">CADA KILÓMETRO, BAJO CONTROL</span>
          <h1>
            Tu flota.
            <br />
            Más cerca.
          </h1>
          <p>Conecta a tu equipo, acompaña cada viaje y toma el control de tu operación.</p>
          <div className="login-pills">
            <span>Monitoreo en vivo</span>
            <span>Conexión LTE + LoRa</span>
          </div>
        </div>
        <small>TRACKFLEET / OPERACIONES CONECTADAS</small>
      </section>
      <section className="login-panel">
        <div className="login-form-wrap">
          <span className="login-lock">
            <LockKeyhole size={25} />
          </span>
          <span className="eyebrow">BIENVENIDO A TRACKFLEET</span>
          <h2>Inicia sesión</h2>
          <p>Ingresa con la cuenta de tu organización.</p>
          <form
            className="editor-form"
            onSubmit={(e) => {
              e.preventDefault();
              setPending(true);
              setError('');
              void login(simulationUrl, email, password)
                .then(onLogin)
                .catch((e) => setError(e.message || 'No se pudo conectar'))
                .finally(() => setPending(false));
            }}
          >
            <label>
              Correo electrónico
              <input
                type="email"
                autoComplete="username"
                required
                maxLength={120}
                placeholder="tu.nombre@empresa.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Contraseña
              <div className="password-field">
                <input
                  type={visible ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            {(error || message) && (
              <p className="inline-error" role="alert">
                {error || message}
              </p>
            )}
            <button className="primary-button login-submit" disabled={pending}>
              {pending ? 'Verificando…' : 'Entrar a mi espacio'}
              <ArrowRight size={18} />
            </button>
          </form>
          <div className="login-security">
            <ShieldCheck size={18} />
            <span>Acceso por rol y privacidad para cada conductor.</span>
          </div>
          <p className="login-help">
            ¿Necesitas acceso? Solicita tu cuenta al administrador de flota.
          </p>
        </div>
        <small>TrackFleet · Gestión de transporte pesado</small>
      </section>
    </main>
  );
}
export function ProfileEditor({ firstAccess = false }: { firstAccess?: boolean }) {
  const { user, update, exit } = useAccount();
  const [name, setName] = useState(user.name),
    [phone, setPhone] = useState(user.phone),
    [avatar, setAvatar] = useState(user.avatar),
    [accent, setAccent] = useState(user.accent);
  const [currentPassword, setCurrent] = useState(''),
    [newPassword, setPassword] = useState(''),
    [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState(false);
  return (
    <section className="content-card profile-editor">
      <div className="profile-heading">
        <UserRound size={22} />
        <div>
          <h2>{firstAccess ? 'Protege tu cuenta' : 'Mi perfil'}</h2>
          <p>
            {firstAccess
              ? 'Cambia tu contraseña temporal antes de continuar.'
              : 'Personaliza tu cuenta y tus preferencias.'}
          </p>
        </div>
      </div>
      <form
        className="editor-form"
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
          setSaved(false);
          if (newPassword !== confirm) {
            setError('Las contraseñas nuevas no coinciden');
            return;
          }
          setPending(true);
          void apiRequest<{ user: Account; passwordChanged: boolean }>(
            simulationUrl,
            '/api/auth/profile',
            'PATCH',
            { name, phone, avatar, accent, currentPassword, newPassword },
          )
            .then(async (result) => {
              if (result.passwordChanged) {
                await exit();
              } else {
                update(result.user);
                setSaved(true);
              }
            })
            .catch((e) => setError(e.message))
            .finally(() => setPending(false));
        }}
      >
        <div className="profile-upload">
          <Avatar user={{ name, avatar }} />
          <label className="secondary-button">
            <Upload size={16} />
            Cambiar foto
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file)
                  void uploadImage(file)
                    .then(setAvatar)
                    .catch((e) => setError(e.message));
              }}
            />
          </label>
          {avatar && (
            <button className="text-link" type="button" onClick={() => setAvatar('')}>
              Quitar foto
            </button>
          )}
        </div>
        <div className="form-grid">
          <label>
            Nombre visible
            <input
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Teléfono
            <input
              type="tel"
              maxLength={30}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
        </div>
        <label>
          Correo de acceso
          <input value={user.email} disabled />
        </label>
        <label>
          Color del espacio
          <select
            aria-label="Color del espacio"
            value={accent}
            onChange={(e) => setAccent(e.target.value as Account['accent'])}
          >
            <option value="forest">Bosque</option>
            <option value="ocean">Océano</option>
            <option value="violet">Violeta</option>
          </select>
        </label>
        <fieldset>
          <legend>{firstAccess ? 'Nueva contraseña obligatoria' : 'Cambiar contraseña'}</legend>
          <label>
            Contraseña actual
            <input
              type="password"
              autoComplete="current-password"
              required={firstAccess || !!newPassword}
              maxLength={128}
              value={currentPassword}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </label>
          <div className="form-grid">
            <label>
              Nueva contraseña
              <input
                type="password"
                autoComplete="new-password"
                required={firstAccess || !!currentPassword}
                minLength={10}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label>
              Repetir contraseña
              <input
                type="password"
                autoComplete="new-password"
                required={firstAccess || !!newPassword}
                minLength={10}
                maxLength={128}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
          </div>
          <small>
            Usa al menos 10 caracteres. Cambiarla cierra tus sesiones; después podrás volver a
            entrar.
          </small>
        </fieldset>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="saved-message" role="status">
            Perfil actualizado.
          </p>
        )}
        <div className="editor-actions">
          <button type="button" className="secondary-button" onClick={() => void exit()}>
            <LogOut size={16} />
            Cerrar sesión
          </button>
          <button className="primary-button" disabled={pending}>
            {pending ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </section>
  );
}
