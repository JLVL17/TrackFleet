import test from 'node:test';
import assert from 'node:assert/strict';
import { isNearbyStationsResponse, sortStations } from '../src/data/serviceStations.ts';
import type { ServiceStation, NearbyStationsResponse } from '../src/data/serviceStations.ts';

const station: ServiceStation = {
  id: 1,
  name: 'Estación de prueba',
  latitude: -17,
  longitude: -66,
  has_diesel: true,
  has_gnv: false,
  address: null,
  is_24h: false,
  source: 'manual',
  external_id: null,
  verified_at: null,
  created_at: '2026-11-19T12:00:00Z',
  updated_at: '2026-11-19T12:00:00Z',
  distance_to_route_km: 0.2,
  distance_from_vehicle_km: 500,
};
const response: NearbyStationsResponse = {
  stations: [station],
  meta: {
    radius_km: 3,
    only_diesel: true,
    generated_at: '2026-11-19T12:00:00Z',
    provider_status: 'local',
    sorted_from: { lat: -17, lng: -66 },
    attribution: 'ANH',
  },
};

test('ordena el catálogo guardado desde la nueva posición sin mutar sus distancias originales', () => {
  const farther = { ...station, id: 2, longitude: -65 };
  const sorted = sortStations([station, farther], { lat: -17, lng: -65 });
  assert.equal(sorted[0].id, 2);
  assert.equal(sorted[0].distance_from_vehicle_km, 0);
  assert.equal(station.distance_from_vehicle_km, 500);
  assert.equal(sorted[0].distance_to_route_km, 0.2);
});

test('descarta respuestas y cachés corruptos antes de crear marcadores', () => {
  assert.equal(isNearbyStationsResponse(response), true);
  for (const invalid of [
    null,
    {},
    { ...response, stations: [null] },
    { ...response, stations: [{ ...station, latitude: 110 }] },
    { ...response, stations: [{ ...station, has_diesel: 'yes' }] },
    { ...response, meta: {} },
  ]) {
    assert.equal(isNearbyStationsResponse(invalid), false);
  }
});
