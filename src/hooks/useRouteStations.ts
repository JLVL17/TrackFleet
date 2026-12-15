import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoadRoute } from '../data/roadRoutes';
import type {
  NearbyStationsRequest,
  NearbyStationsResponse,
  RoutePoint,
} from '../data/serviceStations';
import { isNearbyStationsResponse, sortStations } from '../data/serviceStations';

const base = import.meta.env.VITE_STATIONS_API_URL || '/api';
const cachePrefix = 'trackfleet.stations.v1.';

export function useRouteStations(
  route: RoadRoute | undefined,
  position: RoutePoint | undefined,
  offline: boolean,
) {
  const [radius, setRadius] = useState(3);
  const [onlyDiesel, setOnlyDiesel] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);
  const [response, setResponse] = useState<NearbyStationsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [cached, setCached] = useState(false);
  const [error, setError] = useState('');
  const positionRef = useRef(position);
  const memoryCache = useRef(new Map<string, NearbyStationsResponse>());
  positionRef.current = position;
  // Geometry, filters and API identity are part of the key. A reassignment cannot reuse old POIs.
  const key = useMemo(
    () =>
      route
        ? cachePrefix + JSON.stringify([base, route.id, route.generatedAt, radius, onlyDiesel])
        : '',
    [route, radius, onlyDiesel],
  );

  useEffect(() => {
    let saved: NearbyStationsResponse | null = memoryCache.current.get(key) ?? null;
    if (key) {
      try {
        const value: unknown = JSON.parse(localStorage.getItem(key) || 'null');
        if (isNearbyStationsResponse(value)) saved = value;
      } catch {
        /* Storage may be unavailable in a WebView or private browsing session. */
      }
    }
    setResponse(saved);
    setCached(!!saved);
    setError('');
    setLoading(false);
    if (!route || !key) return;
    if (offline || !online) {
      if (!saved)
        setError('Sin conexión. Carga los surtidores de esta ruta cuando recuperes señal.');
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    let active = true;
    setLoading(true);
    const request: NearbyStationsRequest = {
      route_points: route.coordinates.map(([lng, lat]) => ({ lat, lng })),
      radius_km: radius,
      only_diesel: onlyDiesel,
      current_position: positionRef.current,
    };
    void (async () => {
      try {
        const result = await fetch(`${base.replace(/\/$/, '')}/routes/nearby-stations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(request),
          signal: controller.signal,
        });
        if (!result.ok) throw new Error(`Consulta de surtidores no disponible (${result.status}).`);
        const value: unknown = await result.json();
        if (!isNearbyStationsResponse(value)) throw new Error('Respuesta de surtidores inválida.');
        if (!active) return;
        setResponse(value);
        setCached(false);
        memoryCache.current.set(key, value);
        if (memoryCache.current.size > 12) {
          const oldest = memoryCache.current.keys().next().value;
          if (oldest && oldest !== key) memoryCache.current.delete(oldest);
        }
        try {
          localStorage.setItem(key, JSON.stringify(value));
          const keys = Object.keys(localStorage).filter((item) => item.startsWith(cachePrefix));
          for (const old of keys.slice(0, Math.max(0, keys.length - 12)))
            if (old !== key) localStorage.removeItem(old);
        } catch {
          setError('Surtidores cargados. El dispositivo no permitió guardarlos para uso offline.');
        }
      } catch (failure) {
        if (active)
          setError(
            saved
              ? 'Mostrando datos guardados. No se pudo actualizar.'
              : failure instanceof Error
                ? failure.message
                : 'No se pudieron cargar los surtidores.',
          );
      } finally {
        clearTimeout(timeout);
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [route, key, radius, onlyDiesel, offline, online, refresh]);

  useEffect(() => {
    const retry = () => {
      setOnline(true);
      setRefresh((value) => value + 1);
    };
    const disconnect = () => setOnline(false);
    window.addEventListener('online', retry);
    window.addEventListener('offline', disconnect);
    return () => {
      window.removeEventListener('online', retry);
      window.removeEventListener('offline', disconnect);
    };
  }, []);

  return {
    stations:
      position && response ? sortStations(response.stations, position) : (response?.stations ?? []),
    response,
    loading,
    cached: cached || offline || !online,
    error,
    radius,
    setRadius,
    onlyDiesel,
    setOnlyDiesel,
    reload: () => setRefresh((value) => value + 1),
  };
}
