import { useState } from 'react';
import { Siren } from 'lucide-react';
import type { SimulationState, SimulationCommand } from '../data/simulation';
import { Modal } from './ui';

export default function Incidents({
  state,
  command,
  disabled,
}: {
  state: SimulationState;
  command: (c: SimulationCommand) => Promise<void>;
  disabled: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [filter, setFilter] = useState('all'),
    [query, setQuery] = useState('');
  const filtered = state.alerts.filter(
    (a) =>
      (filter === 'all' ||
        (filter === 'resolved'
          ? !!a.resolvedAt
          : filter === 'unseen'
            ? !a.acknowledgedAt
            : !a.resolvedAt)) &&
      `${a.vehicleId} ${a.driver}`.toLowerCase().includes(query.toLowerCase()),
  );
  const [error, setError] = useState('');
  return (
    <section className="communications-page">
      <div className="page-heading">
        <div>
          <h1>
            <Siren size={24} /> Incidentes SOS
          </h1>
          <p>Confirma la recepción y registra cómo se resolvió.</p>
        </div>
      </div>
      <div className="catalog-toolbar">
        <label className="search-input">
          <input
            aria-label="Buscar incidente"
            placeholder="Unidad o conductor…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          className="filter-select"
          aria-label="Filtrar incidentes"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">Todos los incidentes</option>
          <option value="pending">Pendientes</option>
          <option value="unseen">Sin confirmar</option>
          <option value="resolved">Resueltos</option>
        </select>
      </div>
      {!filtered.length && (
        <div className="chat-empty">
          <Siren size={32} />
          <p>Sin incidentes SOS</p>
        </div>
      )}
      <div className="incident-list">
        {[...filtered].reverse().map((alert) => (
          <article className={`incident-card ${alert.resolvedAt ? 'resolved' : ''}`} key={alert.id}>
            <div>
              <span className="incident-status">
                {alert.resolvedAt
                  ? 'Resuelto'
                  : alert.acknowledgedAt
                    ? 'Visto · Pendiente de resolución'
                    : 'Sin confirmar'}
              </span>
              <h2>
                {alert.vehicleId} · {alert.driver}
              </h2>
              <p>
                {new Date(alert.createdAt).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })}
              </p>
              {alert.acknowledgedAt && (
                <small>
                  Visto por {alert.acknowledgedBy} ·{' '}
                  {new Date(alert.acknowledgedAt).toLocaleTimeString('es-BO', {
                    timeZone: 'America/La_Paz',
                  })}
                </small>
              )}
            </div>
            {!alert.resolvedAt && (
              <button
                className="primary-button"
                disabled={disabled || !alert.acknowledgedAt}
                onClick={() => {
                  setSelected(alert.id);
                  setReason('');
                  setError('');
                }}
              >
                Registrar resolución
              </button>
            )}
          </article>
        ))}
      </div>
      {selected && (
        <Modal title="Resolver incidente SOS" onClose={() => setSelected(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void command({ type: 'resolve-alert', alertId: selected, reason })
                .then(() => setSelected(null))
                .catch((e) => setError(e.message));
            }}
          >
            <label className="form-label">
              ¿Cómo se resolvió?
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
            <p className="modal-description">
              La unidad permanecerá detenida hasta reanudar el viaje.
            </p>
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
            <button className="primary-button" disabled={disabled || reason.trim().length < 5}>
              Guardar resolución
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}
