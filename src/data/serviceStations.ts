export interface RoutePoint {
  lat: number;
  lng: number;
}

export interface ServiceStation {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  has_diesel: boolean;
  has_gnv: boolean;
  address: string | null;
  is_24h: boolean;
  source: 'manual' | 'api';
  external_id: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  distance_to_route_km: number;
  distance_from_vehicle_km: number;
}

interface StationFilters {
  radius_km?: number;
  only_diesel?: boolean;
  current_position?: RoutePoint;
}
export type NearbyStationsRequest = StationFilters &
  ({ route_id: string; route_points?: never } | { route_points: RoutePoint[]; route_id?: never });

export interface NearbyStationsResponse {
  stations: ServiceStation[];
  meta: {
    radius_km: number;
    only_diesel: boolean;
    generated_at: string;
    provider_status:
      'local' | 'updated' | 'cached' | 'unavailable' | 'refreshing' | 'area_too_large';
    sorted_from: RoutePoint;
    attribution: string;
  };
}

export function stationDistance(a: RoutePoint, b: RoutePoint): number {
  const radians = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * radians) / 2) ** 2 +
    Math.cos(a.lat * radians) *
      Math.cos(b.lat * radians) *
      Math.sin(((b.lng - a.lng) * radians) / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function sortStations(stations: ServiceStation[], position: RoutePoint): ServiceStation[] {
  return stations
    .map((station) => ({
      ...station,
      distance_from_vehicle_km: stationDistance(position, {
        lat: station.latitude,
        lng: station.longitude,
      }),
    }))
    .sort((a, b) => a.distance_from_vehicle_km - b.distance_from_vehicle_km || a.id - b.id);
}

export function isNearbyStationsResponse(value: unknown): value is NearbyStationsResponse {
  if (!value || typeof value !== 'object') return false;
  const response = value as Partial<NearbyStationsResponse>;
  return (
    Array.isArray(response.stations) &&
    !!response.meta &&
    typeof response.meta.generated_at === 'string' &&
    Number.isFinite(response.meta.radius_km) &&
    typeof response.meta.only_diesel === 'boolean' &&
    typeof response.meta.attribution === 'string' &&
    ['local', 'updated', 'cached', 'unavailable', 'refreshing', 'area_too_large'].includes(
      response.meta.provider_status,
    ) &&
    !!response.meta.sorted_from &&
    Number.isFinite(response.meta.sorted_from.lat) &&
    Number.isFinite(response.meta.sorted_from.lng) &&
    response.stations.every(
      (station) =>
        !!station &&
        typeof station === 'object' &&
        Number.isInteger(station.id) &&
        typeof station.name === 'string' &&
        Number.isFinite(station.latitude) &&
        Math.abs(station.latitude) <= 90 &&
        Number.isFinite(station.longitude) &&
        Math.abs(station.longitude) <= 180 &&
        typeof station.has_diesel === 'boolean' &&
        typeof station.has_gnv === 'boolean' &&
        typeof station.is_24h === 'boolean' &&
        (station.address === null || typeof station.address === 'string') &&
        ['manual', 'api'].includes(station.source) &&
        (station.external_id === null || typeof station.external_id === 'string') &&
        (station.verified_at === null || typeof station.verified_at === 'string') &&
        typeof station.created_at === 'string' &&
        typeof station.updated_at === 'string' &&
        Number.isFinite(station.distance_to_route_km) &&
        station.distance_to_route_km >= 0 &&
        Number.isFinite(station.distance_from_vehicle_km) &&
        station.distance_from_vehicle_km >= 0,
    )
  );
}
