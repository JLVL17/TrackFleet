import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  ImagePlus,
  Pencil,
  Plus,
  Route,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import type { Account } from '../data/authApi';
import { apiRequest } from '../data/authApi';
import type { Vehicle } from '../data/mockData';
import { roadRoutes } from '../data/roadRoutes';
import { simulationUrl } from '../hooks/useSimulation';
import { Modal, Progress, StatusBadge } from '../components/ui';
import { Avatar, uploadImage } from '../components/Account';
import { PageTitle } from './ManagementPages';

interface ManagedRoute {
  id: string;
  name: string;
  geometryId: string;
  notes: string;
  origin: string;
  destination: string;
  distanceKm: number;
}
interface ManagedVehicle {
  id: string;
  plate: string;
  model: string;
  cargo: string;
  catalogRouteId: string;
  image: string;
}
interface Catalog {
  users: Account[];
  routes: ManagedRoute[];
  vehicles: ManagedVehicle[];
}
type Collection = 'vehicles' | 'routes' | 'users';
type RecordValues = Record<string, string>;
const emptyCatalog: Catalog = { users: [], routes: [], vehicles: [] };
function useCatalog() {
  const [catalog, setCatalog] = useState(emptyCatalog),
    [error, setError] = useState(''),
    [loaded, setLoaded] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const next = await apiRequest<Catalog>(simulationUrl, '/api/catalog');
      setCatalog(next);
      setError('');
      setLoaded(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el catálogo');
    }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    return () => clearInterval(timer);
  }, [refresh]);
  return { catalog, error, loaded, refresh };
}
function matches(query: string, values: string) {
  return values
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .includes(
      query
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim(),
    );
}
function SearchBox({
  query,
  setQuery,
  placeholder,
}: {
  query: string;
  setQuery: (q: string) => void;
  placeholder: string;
}) {
  return (
    <label className="search-input">
      <Search size={17} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
    </label>
  );
}
function RowActions({
  name,
  onEdit,
  onDelete,
}: {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="row-actions">
      <button className="icon-button" aria-label={`Editar ${name}`} onClick={onEdit}>
        <Pencil size={17} />
      </button>
      <button
        className="icon-button danger-text"
        aria-label={`Eliminar ${name}`}
        onClick={onDelete}
      >
        <Trash2 size={17} />
      </button>
    </div>
  );
}

function ManagementDialog({
  collection,
  record,
  catalog,
  onClose,
  onSaved,
}: {
  collection: Collection;
  record: RecordValues;
  catalog: Catalog;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [values, setValues] = useState<RecordValues>(record),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false),
    [uploading, setUploading] = useState(false);
  const editing = !!record._editing;
  const set = (key: string, value: string) => setValues((old) => ({ ...old, [key]: value }));
  function field(
    key: string,
    label: string,
    type = 'text',
    required = true,
    minLength = 2,
    maxLength = 100,
  ) {
    return (
      <label key={key}>
        {label}
        <input
          type={type}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          disabled={key === 'id' && editing}
          autoComplete={type === 'password' ? 'new-password' : 'off'}
          value={values[key] || ''}
          onChange={(e) => set(key, e.target.value)}
        />
      </label>
    );
  }
  const noun =
    collection === 'vehicles' ? 'vehículo' : collection === 'routes' ? 'ruta' : 'usuario';
  return (
    <Modal
      title={`${editing ? 'Editar' : 'Agregar'} ${noun}`}
      onClose={() => {
        if (!pending && !uploading) onClose();
      }}
    >
      <form
        className="editor-form"
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
          setPending(true);
          const payload =
            collection === 'users' ? { ...values, active: values.active === 'true' } : values;
          void apiRequest(
            simulationUrl,
            `/api/manage/${collection}${editing ? `/${record.id}` : ''}`,
            editing ? 'PATCH' : 'POST',
            payload,
          )
            .then(onSaved)
            .then(onClose)
            .catch((e) => setError(e.message))
            .finally(() => setPending(false));
        }}
      >
        {collection === 'vehicles' && (
          <>
            <img
              className="vehicle-editor-photo"
              src={values.image || '/images/andes-truck.png'}
              alt="Imagen del vehículo"
            />
            <label className="secondary-button photo-picker">
              <ImagePlus size={17} />
              {uploading ? 'Preparando foto…' : 'Cargar foto del camión'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setUploading(true);
                    void uploadImage(file)
                      .then((value) => set('image', value))
                      .catch((e) => setError(e.message))
                      .finally(() => setUploading(false));
                  }
                }}
              />
            </label>
            <div className="form-grid">
              {field('id', 'Identificador (TF-007)', 'text', true, 6, 6)}
              {field('plate', 'Placa', 'text', true, 3, 20)}
            </div>
            {field('model', 'Modelo')}
            {field('cargo', 'Carga')}
            <label>
              Ruta asignada
              <select
                required
                aria-label="Ruta asignada"
                value={values.catalogRouteId || ''}
                onChange={(e) => set('catalogRouteId', e.target.value)}
              >
                <option value="">Seleccionar ruta</option>
                {catalog.routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="form-hint">
              Asigna el conductor desde Usuarios. Cambiar la ruta inicia el recorrido desde el
              origen.
            </p>
          </>
        )}
        {collection === 'routes' && (
          <>
            {field('name', 'Nombre de ruta')}
            <label>
              Corredor del mapa
              <select
                required
                aria-label="Corredor del mapa"
                value={values.geometryId || ''}
                onChange={(e) => set('geometryId', e.target.value)}
              >
                <option value="">Seleccionar corredor</option>
                {roadRoutes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.origin} → {r.destination} · {r.distanceKm} km
                  </option>
                ))}
              </select>
            </label>
            <label>
              Observaciones
              <textarea
                maxLength={500}
                rows={3}
                value={values.notes || ''}
                onChange={(e) => set('notes', e.target.value)}
              />
            </label>
            <p className="form-hint">
              La ruta utiliza el trazado guardado del corredor seleccionado. Desasigna sus unidades
              antes de cambiar el corredor o eliminarla.
            </p>
          </>
        )}
        {collection === 'users' && (
          <>
            {field('name', 'Nombre completo')}
            {field('email', 'Correo de acceso', 'email', true, 5, 120)}
            <div className="form-grid">
              <label>
                Rol
                <select
                  aria-label="Rol"
                  value={values.role || 'driver'}
                  onChange={(e) => set('role', e.target.value)}
                >
                  <option value="driver">Conductor</option>
                  <option value="admin">Administrador</option>
                </select>
              </label>
              <label>
                Acceso
                <select
                  aria-label="Acceso"
                  value={values.active ?? 'true'}
                  onChange={(e) => set('active', e.target.value)}
                >
                  <option value="true">Activo</option>
                  <option value="false">Desactivado</option>
                </select>
              </label>
            </div>
            {(values.role || 'driver') === 'driver' && (
              <label>
                Unidad asignada
                <select
                  aria-label="Unidad asignada"
                  value={values.vehicleId || ''}
                  onChange={(e) => set('vehicleId', e.target.value)}
                >
                  <option value="">Sin asignación</option>
                  {catalog.vehicles
                    .filter(
                      (v) => !catalog.users.some((u) => u.id !== record.id && u.vehicleId === v.id),
                    )
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.id} · {v.plate}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {field(
              'password',
              editing ? 'Nueva contraseña temporal (opcional)' : 'Contraseña temporal',
              'password',
              !editing,
              10,
              128,
            )}
            <p className="form-hint">
              La cuenta deberá cambiar su contraseña temporal al ingresar. Los conductores sólo
              acceden a su unidad.
            </p>
          </>
        )}
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        <div className="editor-actions">
          <button
            className="secondary-button"
            type="button"
            disabled={pending || uploading}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button className="primary-button" disabled={pending || uploading}>
            {pending ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function DeleteDialog({
  collection,
  id,
  onClose,
  onSaved,
}: {
  collection: Collection;
  id: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [error, setError] = useState(''),
    [pending, setPending] = useState(false);
  return (
    <Modal
      title={`Eliminar ${id}`}
      onClose={() => {
        if (!pending) onClose();
      }}
    >
      <p className="modal-description">
        Se eliminará este registro. Las asignaciones y los incidentes pendientes deben resolverse
        antes de continuar. Los eventos del historial se conservarán.
      </p>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <div className="editor-actions">
        <button className="secondary-button" disabled={pending} onClick={onClose}>
          Cancelar
        </button>
        <button
          className="danger-button"
          disabled={pending}
          onClick={() => {
            setPending(true);
            void apiRequest(simulationUrl, `/api/manage/${collection}/${id}`, 'DELETE')
              .then(onSaved)
              .then(onClose)
              .catch((e) => setError(e.message))
              .finally(() => setPending(false));
          }}
        >
          {pending ? 'Eliminando…' : 'Eliminar registro'}
        </button>
      </div>
    </Modal>
  );
}
function useDialogs(
  collection: Collection,
  catalog: Catalog,
  refresh: () => Promise<void>,
  notify: (s: string) => void,
) {
  const [edit, setEdit] = useState<RecordValues | null>(null),
    [remove, setRemove] = useState('');
  const saved = async () => {
    await refresh();
    notify('Cambios guardados');
  };
  function editRecord(record: object) {
    setEdit({
      ...Object.fromEntries(
        Object.entries(record).map(([k, v]) => [k, v == null ? '' : String(v)]),
      ),
      _editing: 'true',
    });
  }
  return {
    setEdit,
    editRecord,
    setRemove,
    dialogs: (
      <>
        {edit && (
          <ManagementDialog
            collection={collection}
            record={edit}
            catalog={catalog}
            onClose={() => setEdit(null)}
            onSaved={saved}
          />
        )}
        {remove && (
          <DeleteDialog
            collection={collection}
            id={remove}
            onClose={() => setRemove('')}
            onSaved={saved}
          />
        )}
      </>
    ),
  };
}
export function ManagedFleetPage({
  vehicles,
  notify,
}: {
  vehicles: Vehicle[];
  notify: (s: string) => void;
}) {
  const { catalog, error, loaded, refresh } = useCatalog();
  const dialogs = useDialogs('vehicles', catalog, refresh, notify);
  const [query, setQuery] = useState(''),
    [status, setStatus] = useState('all'),
    [selectedId, setSelected] = useState('');
  const filtered = vehicles.filter(
    (v) =>
      (status === 'all' || v.status === status) &&
      matches(query, `${v.id} ${v.plate} ${v.model} ${v.driver} ${v.origin} ${v.destination}`),
  );
  const selected = vehicles.find((v) => v.id === selectedId);
  return (
    <>
      <div className="catalog-heading">
        <PageTitle
          eyebrow="CADA UNIDAD CUENTA"
          title="Tu flota, en detalle"
          description="Vehículos, conductores y viajes en un mismo lugar."
        />
        <button
          className="primary-button"
          disabled={!loaded}
          onClick={() => dialogs.setEdit({ image: '/images/andes-truck.png' })}
        >
          <Plus size={18} />
          Agregar vehículo
        </button>
      </div>
      <div className="catalog-toolbar">
        <SearchBox
          query={query}
          setQuery={setQuery}
          placeholder="Buscar unidad, placa o conductor"
        />
        <select
          className="filter-select"
          aria-label="Filtrar estado de flota"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">Todos los estados</option>
          <option value="route">En ruta</option>
          <option value="lora">Zona ciega</option>
          <option value="sos">SOS / Alerta</option>
          <option value="offline">Offline</option>
        </select>
        <span>
          {filtered.length} de {vehicles.length} unidades
        </span>
      </div>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <div className="vehicle-grid">
        {filtered.map((v) => (
          <article className="fleet-vehicle-card" key={v.id}>
            <button
              className="vehicle-photo-button"
              aria-label={`Detalles de ${v.id}`}
              onClick={() => setSelected(v.id)}
            >
              <img
                src={v.image || '/images/andes-truck.png'}
                alt={`${v.model} · ${v.id}`}
                loading="lazy"
              />
              <span className="photo-unit">{v.id}</span>
            </button>
            <div className="vehicle-card-content">
              <div className="vehicle-card-title">
                <div>
                  <h2>{v.model}</h2>
                  <p>{v.plate}</p>
                </div>
                <StatusBadge status={v.status} />
              </div>
              <div className="vehicle-driver-line">
                <span className="avatar">{v.initials}</span>
                <div>
                  <strong>{v.driver}</strong>
                  <small>Conductor asignado</small>
                </div>
              </div>
              <div className="vehicle-card-route">
                <span>{v.origin}</span>
                <ArrowRight size={15} />
                <span>{v.destination}</span>
              </div>
              <Progress value={v.progress} />
              <div className="vehicle-card-bottom">
                <span>{Math.round(v.progress)}% del viaje</span>
                <RowActions
                  name={v.id}
                  onEdit={() => {
                    const record = catalog.vehicles.find((r) => r.id === v.id);
                    if (record) dialogs.editRecord(record);
                  }}
                  onDelete={() => dialogs.setRemove(v.id)}
                />
              </div>
            </div>
          </article>
        ))}
      </div>
      {!filtered.length && (
        <div className="empty-state">
          <Truck size={30} />
          <p>No hay unidades con estos filtros.</p>
        </div>
      )}
      {selected && (
        <Modal title={`Vehículo ${selected.id}`} onClose={() => setSelected('')}>
          <img
            className="vehicle-editor-photo"
            src={selected.image || '/images/andes-truck.png'}
            alt={selected.model}
          />
          <dl className="detail-grid">
            <div>
              <dt>Conductor</dt>
              <dd>{selected.driver}</dd>
            </div>
            <div>
              <dt>Carga</dt>
              <dd>{selected.cargo}</dd>
            </div>
            <div>
              <dt>Recorrido</dt>
              <dd>
                {selected.origin} → {selected.destination}
              </dd>
            </div>
            <div>
              <dt>Velocidad / batería</dt>
              <dd>
                {selected.speed} km/h · {selected.battery}%
              </dd>
            </div>
          </dl>
          <Progress value={selected.progress} />
        </Modal>
      )}
      {dialogs.dialogs}
    </>
  );
}
export function ManagedRoutesPage({
  vehicles,
  notify,
}: {
  vehicles: Vehicle[];
  notify: (s: string) => void;
}) {
  const { catalog, error, loaded, refresh } = useCatalog(),
    dialogs = useDialogs('routes', catalog, refresh, notify);
  const [query, setQuery] = useState(''),
    [assignment, setAssignment] = useState('all');
  const assigned = (id: string) =>
    vehicles.filter(
      (v) => (v.catalogRouteId || (v as Vehicle & { routeId?: string }).routeId) === id,
    );
  const filtered = catalog.routes.filter(
    (r) =>
      matches(query, `${r.name} ${r.origin} ${r.destination}`) &&
      (assignment === 'all' ||
        (assignment === 'assigned' ? assigned(r.id).length > 0 : !assigned(r.id).length)),
  );
  return (
    <>
      <div className="catalog-heading">
        <PageTitle
          eyebrow="CONECTA CADA DESTINO"
          title="Rutas y recorridos"
          description="Organiza tus corredores y las unidades que los recorren."
        />
        <button className="primary-button" disabled={!loaded} onClick={() => dialogs.setEdit({})}>
          <Plus size={18} />
          Agregar ruta
        </button>
      </div>
      <div className="catalog-toolbar">
        <SearchBox query={query} setQuery={setQuery} placeholder="Buscar ruta o destino" />
        <select
          className="filter-select"
          aria-label="Filtrar asignación de rutas"
          value={assignment}
          onChange={(e) => setAssignment(e.target.value)}
        >
          <option value="all">Todas las rutas</option>
          <option value="assigned">Con vehículos</option>
          <option value="free">Sin vehículos</option>
        </select>
        <span>{filtered.length} rutas</span>
      </div>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <div className="route-grid">
        {filtered.map((r) => {
          const units = assigned(r.id),
            progress = units.length ? units.reduce((s, v) => s + v.progress, 0) / units.length : 0;
          return (
            <article className="route-card managed-route" key={r.id}>
              <div className="route-card-header">
                <span className="route-icon">
                  <Route size={22} />
                </span>
                <span className="count-label">{r.id}</span>
                <RowActions
                  name={r.name}
                  onEdit={() => dialogs.editRecord(r)}
                  onDelete={() => dialogs.setRemove(r.id)}
                />
              </div>
              <h2>{r.name}</h2>
              <p>
                {r.origin} → {r.destination}
              </p>
              <strong>{r.distanceKm.toLocaleString('es-BO')} km</strong>
              <p className="route-notes">{r.notes || 'Corredor de referencia'}</p>
              <Progress value={progress} />
              <div className="route-card-footer">
                <span>
                  <Truck size={15} />
                  {units.length} unidades
                </span>
                <span>{Math.round(progress)}% promedio</span>
              </div>
              <small>
                {units.map((v) => v.id).join(' · ') || 'Disponible para asignar desde Flota'}
              </small>
            </article>
          );
        })}
      </div>
      {!filtered.length && (
        <div className="empty-state">
          {loaded ? 'No hay rutas con estos filtros.' : 'Cargando rutas…'}
        </div>
      )}
      {dialogs.dialogs}
    </>
  );
}
export function UsersPage({ notify }: { notify: (s: string) => void }) {
  const { catalog, error, loaded, refresh } = useCatalog(),
    dialogs = useDialogs('users', catalog, refresh, notify);
  const [query, setQuery] = useState(''),
    [role, setRole] = useState('all'),
    [active, setActive] = useState('all');
  const filtered = catalog.users.filter(
    (u) =>
      matches(query, `${u.name} ${u.email} ${u.vehicleId || ''}`) &&
      (role === 'all' || u.role === role) &&
      (active === 'all' || String(u.active) === active),
  );
  return (
    <>
      <div className="catalog-heading">
        <PageTitle
          eyebrow="EL EQUIPO DETRÁS DE CADA VIAJE"
          title="Usuarios y accesos"
          description="Asigna unidades y administra los permisos de tu equipo."
        />
        <button
          className="primary-button"
          disabled={!loaded}
          onClick={() => dialogs.setEdit({ role: 'driver', active: 'true' })}
        >
          <Plus size={18} />
          Agregar usuario
        </button>
      </div>
      <div className="catalog-toolbar">
        <SearchBox query={query} setQuery={setQuery} placeholder="Buscar nombre, correo o unidad" />
        <select
          className="filter-select"
          aria-label="Filtrar rol"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="all">Todos los roles</option>
          <option value="admin">Administradores</option>
          <option value="driver">Conductores</option>
        </select>
        <select
          className="filter-select"
          aria-label="Filtrar acceso"
          value={active}
          onChange={(e) => setActive(e.target.value)}
        >
          <option value="all">Todos los accesos</option>
          <option value="true">Activos</option>
          <option value="false">Desactivados</option>
        </select>
      </div>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <section className="content-card">
        <div className="table-scroll">
          <table className="fleet-table">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Permiso</th>
                <th>Unidad</th>
                <th>Acceso</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="user-table-name">
                      <Avatar user={u} />
                      <div>
                        <strong>{u.name}</strong>
                        <small>{u.email}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`role-pill ${u.role}`}>
                      <ShieldCheck size={14} />
                      {u.role === 'admin' ? 'Administrador' : 'Conductor'}
                    </span>
                  </td>
                  <td>{u.vehicleId || '—'}</td>
                  <td>
                    <span className={`account-state ${u.active ? 'active' : ''}`}>
                      {u.active ? 'Activo' : 'Desactivado'}
                    </span>
                    {u.mustChangePassword && <small>Contraseña temporal</small>}
                  </td>
                  <td>
                    <RowActions
                      name={u.name}
                      onEdit={() => dialogs.editRecord(u)}
                      onDelete={() => dialogs.setRemove(u.id)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <div className="empty-state">
            <Users size={28} />
            <p>{loaded ? 'No hay usuarios con estos filtros.' : 'Cargando usuarios…'}</p>
          </div>
        )}
      </section>
      {dialogs.dialogs}
    </>
  );
}
