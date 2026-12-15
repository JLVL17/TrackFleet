import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Fuel, RefreshCw, X, Navigation } from 'lucide-react';
import { roadRoutes } from '../data/roadRoutes';
import type { SimVehicle } from '../data/simulation';
import type { ServiceStation } from '../data/serviceStations';
import { calculateStationDetour } from '../data/stationDetour';
import type { StationDetour } from '../data/stationDetour';
import { useRouteStations } from '../hooks/useRouteStations';
import './RouteStationsLayer.css';

const stationIcon = L.divIcon({
  className: 'station-marker',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  html: '<span><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M6 7h6v5H6zM14 12h2a2 2 0 0 1 2 2v3a2 2 0 0 0 4 0V9l-4-4M20 7v3h2"/></svg></span>',
});

export default function RouteStationsLayer({
  map,
  vehicle,
  onFocus,
}: {
  map: L.Map | null;
  vehicle: SimVehicle | undefined;
  onFocus: (focused: boolean) => void;
}) {
  const route = roadRoutes.find((item) => item.id === vehicle?.routeId);
  const coordinates = vehicle?.actualPosition ?? vehicle?.position;
  const position = coordinates ? { lat: coordinates[0], lng: coordinates[1] } : undefined;
  const offline = vehicle?.network === 'offline';
  const data = useRouteStations(route, position, offline);
  const [visible, setVisible] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detour, setDetour] = useState<StationDetour | null>(null);
  const [routing, setRouting] = useState(false);
  const [routingError, setRoutingError] = useState('');
  const controller = useRef<AbortController | null>(null);
  const selected = data.stations.find((station) => station.id === selectedId);
  // A moving truck reorders the list, while Leaflet markers change only with the catalog.
  const catalog = data.response?.stations;

  useEffect(() => {
    setSelectedId(null);
    setDetour(null);
    setRoutingError('');
    setRouting(false);
    controller.current?.abort();
    controller.current = null;
    return () => {
      controller.current?.abort();
      controller.current = null;
    };
  }, [vehicle?.id, vehicle?.routeId, data.radius, data.onlyDiesel]);

  useEffect(() => {
    if (offline) {
      controller.current?.abort();
      controller.current = null;
      setRouting(false);
    }
  }, [offline]);

  useEffect(() => {
    onFocus(visible);
    return () => onFocus(false);
  }, [visible, onFocus]);

  useEffect(() => {
    if (!map || !visible || !catalog) return;
    const markers = L.layerGroup().addTo(map);
    for (const station of catalog) {
      const marker = L.marker([station.latitude, station.longitude], {
        icon: stationIcon,
        title: station.name,
        keyboard: true,
        zIndexOffset: 1200,
      }).addTo(markers);
      const label = document.createElement('span');
      label.textContent = station.name;
      marker.bindTooltip(label);
      marker.on('click', () => {
        controller.current?.abort();
        controller.current = null;
        setRouting(false);
        setRoutingError('');
        setDetour(null);
        setSelectedId(station.id);
      });
      marker.getElement()?.setAttribute('aria-label', `Surtidor ${station.name}`);
    }
    return () => {
      markers.remove();
    };
  }, [map, visible, catalog]);

  useEffect(() => {
    if (!map || !visible || !detour) return;
    const path = L.polyline(
      detour.coordinates.map(([lng, lat]) => [lat, lng]),
      {
        color: '#3269a4',
        weight: 6,
        opacity: 0.9,
        dashArray: '10 6',
      },
    ).addTo(map);
    map.fitBounds(path.getBounds(), { padding: [45, 45] });
    return () => {
      path.remove();
    };
  }, [map, detour, visible]);

  async function recalculate(station: ServiceStation) {
    if (!position || !route) return;
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    const timeout = setTimeout(() => request.abort(), 15000);
    setRouting(true);
    setRoutingError('');
    try {
      const next = await calculateStationDetour(
        position,
        station,
        route.coordinates.at(-1)!,
        request.signal,
      );
      if (!request.signal.aborted && controller.current === request) setDetour(next);
    } catch (error) {
      if (controller.current === request)
        setRoutingError(
          error instanceof Error && error.name !== 'AbortError'
            ? error.message
            : 'El cálculo tardó demasiado. Reintenta con conexión.',
        );
    } finally {
      clearTimeout(timeout);
      if (controller.current === request) setRouting(false);
    }
  }

  if (!vehicle) return null;
  return (
    <>
      <div className="route-stations-controls">
        <button
          className={visible ? 'active' : ''}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          <Fuel size={17} /> Mostrar surtidores en ruta
        </button>
        {visible && (
          <div className="route-stations-filters">
            <label>
              Radio
              <select
                aria-label="Radio de búsqueda de surtidores"
                value={data.radius}
                onChange={(event) => data.setRadius(Number(event.target.value))}
              >
                <option value={1}>1 km</option>
                <option value={3}>3 km</option>
                <option value={5}>5 km</option>
                <option value={10}>10 km</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={data.onlyDiesel}
                onChange={(event) => data.setOnlyDiesel(event.target.checked)}
              />{' '}
              Solo diésel
            </label>
            <button
              title="Actualizar surtidores"
              aria-label="Actualizar surtidores"
              disabled={data.loading || offline}
              onClick={data.reload}
            >
              <RefreshCw size={14} />
            </button>
            <small role="status">
              {data.loading
                ? 'Cargando surtidores…'
                : `${data.stations.length} surtidores${data.cached ? ' · Guardados' : ''}`}
              {data.response &&
                ` · ${new Date(data.response.meta.generated_at).toLocaleDateString('es-BO')}`}
            </small>
            {data.error && (
              <small className="station-warning" role="status">
                {data.error}
              </small>
            )}
            {data.response?.meta.provider_status === 'unavailable' && (
              <small className="station-warning">
                Catálogo local. El proveedor externo no respondió.
              </small>
            )}
          </div>
        )}
      </div>
      {visible && selected && (
        <section className="route-station-card" aria-label="Detalle del surtidor">
          <button
            className="station-close"
            aria-label="Cerrar surtidor"
            onClick={() => {
              controller.current?.abort();
              controller.current = null;
              setRouting(false);
              setRoutingError('');
              setSelectedId(null);
              setDetour(null);
            }}
          >
            <X size={17} />
          </button>
          <strong>
            <Fuel size={17} /> {selected.name}
          </strong>
          <p>{selected.address || 'Dirección no informada'}</p>
          <div className="station-badges">
            <span className={selected.has_diesel ? 'diesel' : ''}>
              {selected.has_diesel ? 'Diésel declarado' : 'Diésel sin confirmar'}
            </span>
            {selected.has_gnv && <span>GNV</span>}
            {selected.is_24h && <span>24 horas</span>}
          </div>
          <p>
            {selected.distance_to_route_km.toFixed(2)} km de la ruta ·{' '}
            {selected.distance_from_vehicle_km.toFixed(1)} km en línea recta desde el camión
          </p>
          <small>Combustible registrado en el catálogo. Existencias por confirmar.</small>
          <button
            className="primary-button"
            disabled={routing || offline || !navigator.onLine}
            onClick={() => void recalculate(selected)}
          >
            <Navigation size={15} /> {routing ? 'Calculando…' : 'Recalcular vía surtidor'}
          </button>
          {offline && (
            <small>
              El recálculo requiere conexión. Puedes consultar los surtidores guardados.
            </small>
          )}
          {routingError && (
            <p role="alert" className="station-warning">
              {routingError}
            </p>
          )}
          {detour && (
            <div className="station-detour-result">
              <strong>Vista previa vía {detour.station.name}</strong>
              <p>
                {detour.distance_km.toFixed(1)} km hasta destino ·{' '}
                {Math.round(detour.duration_minutes)} min estimados
              </p>
              <small>Ruta OSRM para automóvil. Revisa restricciones del camión.</small>
              <button className="text-link" onClick={() => setDetour(null)}>
                Quitar desvío
              </button>
            </div>
          )}
        </section>
      )}
    </>
  );
}
