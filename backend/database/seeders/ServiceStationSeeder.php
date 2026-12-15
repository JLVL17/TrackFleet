<?php

namespace Database\Seeders;

use App\Models\ServiceStation;
use Illuminate\Database\Seeder;

class ServiceStationSeeder extends Seeder
{
    public function run(): void
    {
        $stations = json_decode(file_get_contents(database_path('data/service-stations.json')), true, 512, JSON_THROW_ON_ERROR);
        foreach ($stations as $station) {
            // Curated ANH records remain separate from the optional OSM importer.
            ServiceStation::firstOrCreate(['external_id' => $station['external_id']], $station);
        }
    }
}
