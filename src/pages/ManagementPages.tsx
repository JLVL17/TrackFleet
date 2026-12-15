import { useState } from 'react';
import { Search, Download, Radio, Bell, ShieldCheck, Check } from 'lucide-react';
import type { FleetEvent, WorkspaceSettings } from '../data/mockData';
import { historyCsv } from '../data/historyCsv';
import { Avatar, useAccount } from '../components/Account';

export function HistoryPage({
  events,
  notify,
}: {
  events: FleetEvent[];
  notify: (message: string) => void;
}) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [date, setDate] = useState('');
  const filtered = events.filter(
    (e) =>
      (filter === 'all' || e.type === filter) &&
      `${e.vehicle} ${e.title} ${e.detail}`.toLowerCase().includes(query.toLowerCase()) &&
      (!date ||
        ('timestamp' in e &&
          new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/La_Paz',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(new Date(e.timestamp as number)) === date)),
  );
  function exportCsv() {
    const content = historyCsv(filtered);
    const bridge = (
      window as Window & { ReactNativeWebView?: { postMessage: (message: string) => void } }
    ).ReactNativeWebView;
    if (bridge) {
      bridge.postMessage(JSON.stringify({ type: 'export-csv', content }));
      notify('Abriendo opciones de exportación');
      return;
    }
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trackfleet-historial.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify('Historial exportado en CSV');
  }
  return (
    <>
      <PageTitle
        eyebrow="REGISTRO DE OPERACIONES"
        title="Historial de actividad"
        description="Sigue el registro de viajes, conectividad y alertas de tu flota."
      />
      <section className="content-card">
        <div className="table-toolbar">
          <select
            className="filter-select"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filtrar actividad"
          >
            <option value="all">Toda la actividad</option>
            <option value="danger">Alertas SOS</option>
            <option value="warning">Avisos y paradas</option>
            <option value="success">Confirmaciones y llegadas</option>
            <option value="info">Información</option>
          </select>
          <label className="search-input">
            <Search size={16} />
            <input
              aria-label="Buscar actividad"
              placeholder="Unidad o descripción…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <input
            type="date"
            aria-label="Filtrar fecha de actividad"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <button className="secondary-button" onClick={exportCsv}>
            <Download size={16} />
            Exportar CSV
          </button>
        </div>
        <div className="history-list">
          {filtered.map((e) => (
            <div className="history-row" key={e.id}>
              <span className={`activity-icon ${e.type}`}>
                {e.type === 'danger' ? (
                  <Bell size={19} />
                ) : e.type === 'warning' ? (
                  <Radio size={19} />
                ) : (
                  <Check size={19} />
                )}
              </span>
              <div>
                <strong>{e.title}</strong>
                <p>{e.detail}</p>
              </div>
              <span className="count-label">{e.vehicle}</span>
              <time>{e.time}</time>
            </div>
          ))}
          {!filtered.length && <div className="empty-state">No hay eventos con este filtro.</div>}
        </div>
      </section>
    </>
  );
}
export function SettingsPage({
  settings,
  onSave,
}: {
  settings: WorkspaceSettings;
  onSave: (settings: WorkspaceSettings) => void;
}) {
  const { user } = useAccount();
  const [name, setName] = useState(settings.name);
  const [email, setEmail] = useState(settings.email);
  const [alerts, setAlerts] = useState(settings.alerts);
  const [lora, setLora] = useState(settings.lora);
  const dirty =
    name.trim() !== settings.name ||
    email.trim() !== settings.email ||
    alerts !== settings.alerts ||
    lora !== settings.lora;
  function discard() {
    setName(settings.name);
    setEmail(settings.email);
    setAlerts(settings.alerts);
    setLora(settings.lora);
  }
  return (
    <>
      <PageTitle
        eyebrow="TU OPERACIÓN, A TU MANERA"
        title="Configuración"
        description="Administra las preferencias de tu espacio de trabajo."
      />
      <form
        className="settings-card content-card"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ name: name.trim(), email: email.trim(), alerts, lora });
        }}
      >
        <div className="settings-account">
          <Avatar user={user} />
          <div>
            <span className="settings-account-label">TU ORGANIZACIÓN</span>
            <h2>{user.name}</h2>
            <p>{user.role === 'admin' ? 'Administrador' : 'Conductor'}</p>
          </div>
          <span className="settings-account-badge">
            <ShieldCheck size={14} />
            Cuenta activa
          </span>
        </div>
        <div className="settings-section">
          <h2>Espacio de trabajo</h2>
          <p>La información de tu organización.</p>
          <div className="form-grid">
            <label>
              Nombre de la organización
              <input
                required
                minLength={2}
                maxLength={80}
                pattern=".*\S.*"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Correo de operaciones
              <input
                type="email"
                required
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          </div>
        </div>
        <div className="settings-section">
          <h2>Conectividad y notificaciones</h2>
          <div className="setting-row">
            <span className="setting-symbol">
              <Bell size={20} />
            </span>
            <div>
              <strong>Notificaciones de actividad</strong>
              <p>Mostrar avisos de viajes y cambios de conectividad.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Notificaciones de actividad"
              aria-checked={alerts}
              className={`toggle ${alerts ? 'on' : ''}`}
              onClick={() => setAlerts(!alerts)}
            >
              <span />
            </button>
          </div>
          <div className="setting-row">
            <span className="setting-symbol">
              <Radio size={20} />
            </span>
            <div>
              <strong>Respaldo automático LoRa</strong>
              <p>Preferencia de contingencia para zonas sin cobertura.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Respaldo automático LoRa"
              aria-checked={lora}
              className={`toggle ${lora ? 'on' : ''}`}
              onClick={() => setLora(!lora)}
            >
              <span />
            </button>
          </div>
          <div className="settings-note">
            <ShieldCheck size={18} />
            Tus preferencias se guardan en este navegador.
          </div>
        </div>
        <div className="settings-actions">
          <span className={`settings-save-state ${dirty ? 'unsaved' : ''}`}>
            {dirty ? 'Tienes cambios sin guardar' : 'Todo está actualizado'}
          </span>
          <button className="secondary-button" type="button" disabled={!dirty} onClick={discard}>
            Descartar
          </button>
          <button className="primary-button" type="submit" disabled={!dirty}>
            Guardar cambios
            <Check size={16} />
          </button>
        </div>
      </form>
    </>
  );
}
export function PageTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>
          {title}
          <span className="heading-dot">.</span>
        </h1>
        <p>{description}</p>
      </div>
    </div>
  );
}
