<?php

namespace Tests\Feature;

use App\Models\ServiceStation;
use Database\Seeders\ServiceStationSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class NearbyStationsTest extends TestCase
{
    use RefreshDatabase;

    private function station(float $latitude, float $longitude, bool $diesel = true): ServiceStation
    {
        return ServiceStation::create([
            'name' => 'Surtidor de prueba', 'latitude' => $latitude, 'longitude' => $longitude,
            'has_diesel' => $diesel, 'source' => 'manual',
        ]);
    }

    private function route(array $extra = []): array
    {
        return array_merge([
            'route_points' => [['lat' => 0, 'lng' => 0], ['lat' => 0, 'lng' => 1]],
            'current_position' => ['lat' => 0, 'lng' => 0.9],
        ], $extra);
    }

    public function test_searches_whole_segments_filters_diesel_and_sorts_from_vehicle(): void
    {
        $middle = $this->station(0.01, 0.5);
        $nearVehicle = $this->station(0.01, 0.8);
        $this->station(0.04, 0.5);
        $gasOnly = $this->station(0, 0.9, false);
        $this->station(0, -0.1); // Outside the segment, despite being on its infinite line.

        $this->postJson('/api/routes/nearby-stations', $this->route())
            ->assertOk()->assertJsonCount(2, 'stations')
            ->assertJsonPath('stations.0.id', $nearVehicle->id)
            ->assertJsonPath('stations.1.id', $middle->id)
            ->assertJsonPath('meta.radius_km', 3)
            ->assertJsonPath('meta.only_diesel', true);
        $this->postJson('/api/routes/nearby-stations', $this->route(['radius_km' => 5, 'only_diesel' => false]))
            ->assertOk()->assertJsonCount(4, 'stations')->assertJsonPath('stations.0.id', $gasOnly->id);
    }

    public function test_radius_boundary_and_duplicate_vertices_are_handled(): void
    {
        $this->station(0.02, 0.5);
        $points = [['lat' => 0, 'lng' => 0], ['lat' => 0, 'lng' => 0], ['lat' => 0, 'lng' => 1]];
        $this->postJson('/api/routes/nearby-stations', $this->route(['route_points' => $points, 'radius_km' => 2]))
            ->assertOk()->assertJsonCount(0, 'stations');
        $this->postJson('/api/routes/nearby-stations', $this->route(['route_points' => $points, 'radius_km' => 2.3]))
            ->assertOk()->assertJsonCount(1, 'stations');
    }

    public function test_accepts_full_resolution_route_geometry(): void
    {
        $this->seed(ServiceStationSeeder::class);
        $routes = json_decode(file_get_contents(database_path('data/active-routes.json')), true);
        $points = array_map(fn (array $point) => ['lat' => $point[1], 'lng' => $point[0]], $routes[0]['coordinates']);
        $this->postJson('/api/routes/nearby-stations', ['route_points' => $points])
            ->assertOk()->assertJsonCount(6, 'stations');
        $this->postJson('/api/routes/nearby-stations', $this->route(['route_points' => [['lat' => 91, 'lng' => 0], ['lat' => 0, 'lng' => 0]]]))
            ->assertUnprocessable();
    }

    public function test_validates_payload_and_unknown_route(): void
    {
        $this->postJson('/api/routes/nearby-stations', [])->assertUnprocessable();
        $this->postJson('/api/routes/nearby-stations', ['route_id' => 'missing'])->assertUnprocessable()->assertJsonValidationErrors('route_id');
        $this->postJson('/api/routes/nearby-stations', $this->route(['radius_km' => -1]))->assertUnprocessable();
        $this->postJson('/api/routes/nearby-stations', $this->route(['current_position' => ['lat' => 100, 'lng' => 0]]))->assertUnprocessable();
        $this->postJson('/api/routes/nearby-stations', $this->route(['route_points' => [['lat' => 0, 'lng' => 0]]]))->assertUnprocessable();
        $this->postJson('/api/routes/nearby-stations', $this->route(['route_id' => 'RT-001']))->assertUnprocessable();
    }

    public function test_seed_is_idempotent_and_route_ids_match_the_leaflet_catalog(): void
    {
        $this->seed(ServiceStationSeeder::class);
        $this->seed(ServiceStationSeeder::class);
        $this->assertDatabaseCount('service_stations', 7);
        $this->postJson('/api/routes/nearby-stations', ['route_id' => 'RT-002'])
            ->assertOk()->assertJsonStructure(['stations', 'meta']);
        $this->assertGreaterThan(0, count($this->postJson('/api/routes/nearby-stations', ['route_id' => 'RT-002'])->json('stations')));
    }

    public function test_overpass_uses_database_cache_and_keeps_catalog_on_failure(): void
    {
        config(['stations.overpass_enabled' => true]);
        $station = $this->station(0, 0.5);
        Http::fake(['*' => Http::response('Unavailable', 503)]);
        $this->postJson('/api/routes/nearby-stations', $this->route())
            ->assertOk()->assertJsonPath('meta.provider_status', 'unavailable')->assertJsonPath('stations.0.id', $station->id);
        $this->postJson('/api/routes/nearby-stations', $this->route())->assertOk();
        Http::assertSentCount(1);
        $this->assertDatabaseHas('cache', ['value' => serialize('unavailable')]);
    }

    public function test_overpass_imports_known_fuels_and_does_not_assume_unknown_diesel(): void
    {
        config(['stations.overpass_enabled' => true]);
        Http::fake(['*' => Http::response(['elements' => [
            ['type' => 'node', 'id' => 123, 'lat' => 0, 'lon' => 0.5, 'tags' => ['amenity' => 'fuel', 'name' => 'Con diésel', 'fuel:diesel' => 'yes', 'fuel:cng' => 'yes', 'opening_hours' => '24/7']],
            ['type' => 'way', 'id' => 456, 'center' => ['lat' => 0, 'lon' => 0.6], 'tags' => ['amenity' => 'fuel', 'name' => 'Sin datos de combustible']],
        ]])]);
        $this->postJson('/api/routes/nearby-stations', $this->route())
            ->assertOk()->assertJsonCount(1, 'stations')->assertJsonPath('stations.0.has_gnv', true)->assertJsonPath('stations.0.is_24h', true);
        $this->postJson('/api/routes/nearby-stations', $this->route(['only_diesel' => false]))->assertJsonCount(2, 'stations');
        Http::assertSentCount(1);
    }
}
