import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, Maximize2, Layers, Navigation, X } from 'lucide-react';
import type { Vehicle } from '../data/mockData';
import type { SimVehicle } from '../data/simulation';
import { coverageSegment, positionOnRoute } from '../data/simulation';
import { roadRoutes } from '../data/roadRoutes';
import { StatusBadge } from './ui';
import RouteStationsLayer from './RouteStationsLayer';
import HardwareLayer from './HardwareLayer';
import { useAccount } from './Account';

const colors = { route: '#348263', lora: '#cc942d', sos: '#d8574c', offline: '#8c9891' };
const tileUrl = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const tileAttribution =
  import.meta.env.VITE_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
function location(vehicle: Vehicle): L.LatLngExpression {
  const sim = vehicle as SimVehicle;
  if (sim.position) return sim.position;
  const route = roadRoutes.find((item) => item.vehicleId === vehicle.id) ?? roadRoutes[0];
  return positionOnRoute(route, vehicle.progress);
}
function icon(vehicle: Vehicle) {
  return L.divIcon({
    className: `sim-marker ${vehicle.status}`,
    iconSize: [38, 48],
    iconAnchor: [19, 19],
    html: `<div class="sim-marker-pin" style="background:${colors[vehicle.status]}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8"><path d="M3 5h11v12H3zM14 9h4l3 4v4h-7"/><circle cx="7" cy="18" r="2" fill="white"/><circle cx="18" cy="18" r="2" fill="white"/></svg></div><span class="sim-marker-label">${vehicle.id}</span>`,
  });
}
export default function GeoFleetMap({
  vehicles,
  selected,
  onSelect,
}: {
  vehicles: Vehicle[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const { user } = useAccount();
  const container = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>()),
    paths = useRef(new Map<string, L.Polyline>());
  const coverage = useRef<L.LayerGroup | null>(null),
    selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const [showCoverage, setShowCoverage] = useState(true),
    [follow, setFollow] = useState(false),
    [expanded, setExpanded] = useState(false),
    [tileError, setTileError] = useState(false);
  const current = vehicles.find((vehicle) => vehicle.id === selected) as SimVehicle | undefined;
  const activeRouteRef = useRef(current?.routeId);
  activeRouteRef.current = current?.routeId;
  const [readyMap, setReadyMap] = useState<L.Map | null>(null);
  const [stationFocused, setStationFocused] = useState(false);
  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, {
      zoomControl: true,
      minZoom: 4,
      maxZoom: 18,
      preferCanvas: true,
    });
    map.current = instance;
    setReadyMap(instance);
    const tiles = L.tileLayer(tileUrl, { attribution: tileAttribution, maxZoom: 19 });
    tiles.on('tileerror', () => setTileError(true));
    tiles.on('tileload', () => setTileError(false));
    tiles.addTo(instance);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(instance);
    for (const route of roadRoutes) {
      const line = L.polyline(
        route.coordinates.map(([lng, lat]) => [lat, lng]),
        { weight: 3, opacity: 0.55, color: '#799583' },
      ).addTo(instance);
      line.bindTooltip(`${route.origin} → ${route.destination} · ${route.distanceKm} km`);
      paths.current.set(route.id, line);
    }
    coverage.current = L.layerGroup(
      roadRoutes.map((route) =>
        L.polyline(coverageSegment(route), {
          color: '#e3a431',
          weight: 10,
          opacity: 0.28,
        }).bindTooltip('Zona ciega simulada · 30–48% del trayecto'),
      ),
    ).addTo(instance);
    const bounds = L.latLngBounds(
      roadRoutes.flatMap((route) =>
        route.coordinates.map(([lng, lat]) => [lat, lng] as L.LatLngTuple),
      ),
    );
    instance.setView(bounds.getCenter(), 6);
    let needsFit = true;
    const observer = new ResizeObserver(() => {
      if (!container.current?.clientWidth || !container.current.clientHeight) {
        needsFit = true;
        return;
      }
      instance.invalidateSize();
      if (needsFit) {
        const activePath = paths.current.get(activeRouteRef.current ?? '');
        instance.fitBounds(activePath?.getBounds() ?? bounds, { padding: [35, 35] });
        needsFit = false;
      }
    });
    observer.observe(container.current);
    const markerStore = markers.current,
      pathStore = paths.current;
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
      markerStore.clear();
      pathStore.clear();
    };
  }, []);
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const ids = new Set(vehicles.map((vehicle) => vehicle.id));
    for (const [id, marker] of markers.current)
      if (!ids.has(id)) {
        marker.remove();
        markers.current.delete(id);
      }
    for (const vehicle of vehicles) {
      let marker = markers.current.get(vehicle.id);
      if (!marker) {
        marker = L.marker(location(vehicle), {
          icon: icon(vehicle),
          title: `${vehicle.id} · ${vehicle.driver}`,
          keyboard: true,
        }).addTo(instance);
        marker.on('click', () => selectRef.current(vehicle.id));
        markers.current.set(vehicle.id, marker);
      }
      marker.setLatLng(location(vehicle));
      if (marker.getElement()?.dataset.status !== vehicle.status) {
        marker.setIcon(icon(vehicle));
        const element = marker.getElement();
        if (element) element.dataset.status = vehicle.status;
      }
      marker.setZIndexOffset(vehicle.id === selected ? 1000 : vehicle.status === 'sos' ? 500 : 0);
      marker.getElement()?.setAttribute('aria-label', `Ver ${vehicle.id}: ${vehicle.driver}`);
      marker.getElement()?.classList.toggle('sim-selected', vehicle.id === selected);
    }
    const activeRoute = (
      vehicles.find((vehicle) => vehicle.id === selected) as SimVehicle | undefined
    )?.routeId;
    for (const [id, path] of paths.current)
      path.setStyle({
        color: id === activeRoute ? '#267b57' : '#81988b',
        weight: id === activeRoute ? 5 : 3,
        opacity: id === activeRoute ? 0.95 : 0.5,
      });
    if (follow && current) instance.panTo(location(current), { animate: true, duration: 0.8 });
  }, [vehicles, selected, follow, current]);
  useEffect(() => {
    if (!map.current || !coverage.current) return;
    if (showCoverage) coverage.current.addTo(map.current);
    else coverage.current.remove();
  }, [showCoverage]);
  useEffect(() => {
    if (
      !selected ||
      !map.current ||
      !container.current?.clientWidth ||
      !container.current.clientHeight
    )
      return;
    const vehicle = vehicles.find((item) => item.id === selected) as SimVehicle | undefined;
    const route = roadRoutes.find((item) => item.id === vehicle?.routeId);
    if (route)
      map.current.fitBounds(L.latLngBounds(route.coordinates.map(([lng, lat]) => [lat, lng])), {
        padding: [35, 35],
      });
  }, [selected, current?.routeId]);
  useEffect(() => {
    function close(event: KeyboardEvent) {
      if (event.key === 'Escape') setExpanded(false);
    }
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);
  function center() {
    if (current && map.current) {
      const route = roadRoutes.find((item) => item.id === current.routeId);
      if (route)
        map.current.fitBounds(L.latLngBounds(route.coordinates.map(([lng, lat]) => [lat, lng])), {
          padding: [35, 35],
        });
    } else if (map.current && vehicles.length)
      map.current.fitBounds(
        L.latLngBounds(vehicles.map((vehicle) => L.latLng(location(vehicle)))),
        { padding: [55, 55], maxZoom: 10 },
      );
  }
  return (
    <div className={`fleet-map actual-map ${expanded ? 'expanded-map' : ''}`}>
      <div
        ref={container}
        className="leaflet-surface"
        aria-label="Mapa geográfico de Bolivia con camiones simulados"
      />
      {user.role === 'admin' && <HardwareLayer map={readyMap} />}
      <div className="geographic-map-label">
        <span className="live-dot" />
        SIMULACIÓN · BOLIVIA
      </div>
      <div className="geographic-map-actions">
        <button title="Ajustar vista" aria-label="Centrar mapa" onClick={center}>
          <LocateFixed size={18} />
        </button>
        <button
          title="Seguir vehículo"
          aria-label="Seguir vehículo seleccionado"
          aria-pressed={follow}
          disabled={!selected}
          className={follow ? 'active' : ''}
          onClick={() => setFollow(!follow)}
        >
          <Navigation size={18} />
        </button>
        <button
          title="Cobertura simulada"
          aria-label="Mostrar zonas ciegas"
          aria-pressed={showCoverage}
          className={showCoverage ? 'active' : ''}
          onClick={() => setShowCoverage(!showCoverage)}
        >
          <Layers size={18} />
        </button>
        <button
          aria-label={expanded ? 'Cerrar mapa ampliado' : 'Ampliar vista del mapa'}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X size={18} /> : <Maximize2 size={18} />}
        </button>
      </div>
      {tileError && (
        <div className="map-network-note">
          No se pudo cargar parte del mapa base. Las rutas y la simulación siguen disponibles.
        </div>
      )}
      <RouteStationsLayer map={readyMap} vehicle={current} onFocus={setStationFocused} />
      {current && !stationFocused && (
        <div className="geographic-vehicle-card">
          <div className="flex items-center justify-between gap-3">
            <strong>{current.id}</strong>
            <StatusBadge status={current.status} />
            <button aria-label="Cerrar selección" onClick={() => onSelect(null)}>
              <X size={15} />
            </button>
          </div>
          <p>{current.driver}</p>
          <span>
            {current.origin} → {current.destination}
          </span>
          <div className="geographic-vehicle-stats">
            <span>{current.speed} km/h</span>
            <span>{current.reportedProgress?.toFixed(1) ?? current.progress}% reportado</span>
          </div>
          {current.network === 'offline' && (
            <small>Última ubicación conservada · {current.outbox.length} eventos pendientes</small>
          )}
          <button
            className="text-link"
            onClick={() => {
              center();
              setFollow(true);
            }}
          >
            Ver recorrido y seguir <Navigation size={12} />
          </button>
        </div>
      )}
    </div>
  );
}
