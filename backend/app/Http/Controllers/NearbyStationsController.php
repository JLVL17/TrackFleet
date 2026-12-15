<?php

namespace App\Http\Controllers;

use App\Http\Requests\NearbyStationsRequest;
use App\Models\ServiceStation;
use App\Services\ActiveRoutes;
use App\Services\OverpassStations;
use App\Services\RouteGeometry;
use Illuminate\Http\JsonResponse;

class NearbyStationsController extends Controller
{
    public function __invoke(NearbyStationsRequest $request, ActiveRoutes $routes, OverpassStations $overpass): JsonResponse
    {
        $input = $request->validated();
        $points = $input['route_points'] ?? $routes->points($input['route_id']);
        $radius = (float) ($input['radius_km'] ?? 3);
        $diesel = (bool) ($input['only_diesel'] ?? true);
        $position = $input['current_position'] ?? $points[0];
        [$south, $west, $north, $east] = $bounds = RouteGeometry::bounds($points, $radius);
        $providerStatus = config('stations.overpass_enabled') ? $overpass->sync($bounds) : 'local';
        $query = ServiceStation::query()->whereBetween('latitude', [$south, $north])->whereBetween('longitude', [$west, $east]);
        if ($diesel) {
            $query->where('has_diesel', true);
        }
        $stations = [];
        foreach ($query->cursor() as $station) {
            $coordinate = ['lat' => $station->latitude, 'lng' => $station->longitude];
            $distance = RouteGeometry::distanceToRoute($coordinate, $points);
            if ($distance <= $radius) {
                $stations[] = array_merge($station->toArray(), [
                    'distance_to_route_km' => $distance,
                    'distance_from_vehicle_km' => RouteGeometry::distance($position, $coordinate),
                ]);
            }
        }
        usort($stations, fn (array $a, array $b) => $a['distance_from_vehicle_km'] <=> $b['distance_from_vehicle_km'] ?: $a['id'] <=> $b['id']);

        return response()->json([
            'stations' => $stations,
            'meta' => [
                'radius_km' => $radius,
                'only_diesel' => $diesel,
                'generated_at' => now()->toIso8601String(),
                'provider_status' => $providerStatus,
                'sorted_from' => $position,
                'attribution' => '© OpenStreetMap contributors · ODbL',
            ],
        ]);
    }
}
