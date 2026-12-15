<?php

return [
    'overpass_enabled' => env('STATIONS_OVERPASS_ENABLED', false),
    'overpass_url' => env('STATIONS_OVERPASS_URL', 'https://overpass-api.de/api/interpreter'),
    'cache_hours' => (int) env('STATIONS_CACHE_HOURS', 168),
];
