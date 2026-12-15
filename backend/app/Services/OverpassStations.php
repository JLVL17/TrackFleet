<?php

namespace App\Services;

use App\Models\ServiceStation;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class OverpassStations
{
    /** Only successful responses refresh the persistent catalog. Failures preserve stored POIs. */
    public function sync(array $bounds): string
    {
        $bounds = array_map(fn ($value) => round($value, 5), $bounds);
        $key = 'stations:overpass:'.hash('sha256', json_encode($bounds));
        $cache = Cache::store('database');
        if ($cache->has($key)) {
            return $cache->get($key);
        }
        $lock = $cache->lock($key.':lock', 30);
        if (! $lock->get()) {
            return 'refreshing';
        }
        try {
            if ($cache->has($key)) {
                return $cache->get($key);
            }
            // This endpoint accepts only numeric, validated bounds. No client-supplied QL or URL.
            [$south, $west, $north, $east] = $bounds;
            if (($north - $south) * ($east - $west) > 40) {
                return 'area_too_large';
            }
            $query = '[out:json][timeout:12];nwr["amenity"="fuel"]('.implode(',', $bounds).');out center tags;';
            $response = Http::connectTimeout(3)->timeout(18)->asForm()->post(config('stations.overpass_url'), ['data' => $query])->throw();
            $elements = $response->json('elements');
            if (! is_array($elements) || $response->json('remark')) {
                throw new RuntimeException('Respuesta incompleta de Overpass');
            }
            DB::transaction(function () use ($elements) {
                foreach ($elements as $element) {
                    $tags = $element['tags'] ?? [];
                    $latitude = $element['lat'] ?? $element['center']['lat'] ?? null;
                    $longitude = $element['lon'] ?? $element['center']['lon'] ?? null;
                    if (($tags['amenity'] ?? '') !== 'fuel' || ! is_numeric($latitude) || ! is_numeric($longitude)) {
                        continue;
                    }
                    ServiceStation::updateOrCreate(['external_id' => 'osm/'.$element['type'].'/'.$element['id']], [
                        'name' => mb_substr($tags['name'] ?? $tags['brand'] ?? 'Surtidor sin nombre en OSM', 0, 255),
                        'latitude' => $latitude,
                        'longitude' => $longitude,
                        'has_diesel' => ($tags['fuel:diesel'] ?? '') === 'yes',
                        'has_gnv' => ($tags['fuel:cng'] ?? '') === 'yes',
                        'address' => mb_substr(implode(', ', array_filter([$tags['addr:street'] ?? null, $tags['addr:housenumber'] ?? null, $tags['addr:city'] ?? null])), 0, 255) ?: null,
                        'is_24h' => ($tags['opening_hours'] ?? '') === '24/7',
                        'source' => 'api',
                        'verified_at' => now(),
                    ]);
                }
            });
            $cache->put($key, 'cached', now()->addHours(config('stations.cache_hours')));

            return 'updated';
        } catch (Throwable $error) {
            Log::warning('Consulta de surtidores conservó el catálogo local', ['error' => $error->getMessage()]);
            $cache->put($key, 'unavailable', now()->addMinutes(5));

            return 'unavailable';
        } finally {
            $lock->release();
        }
    }
}
