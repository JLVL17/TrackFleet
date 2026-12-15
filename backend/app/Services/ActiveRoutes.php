<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

class ActiveRoutes
{
    public function points(string $id): array
    {
        $routes = json_decode(file_get_contents(database_path('data/active-routes.json')), true, 512, JSON_THROW_ON_ERROR);
        foreach ($routes as $route) {
            if ($route['id'] === $id) {
                return array_map(fn (array $point) => ['lat' => $point[1], 'lng' => $point[0]], $route['coordinates']);
            }
        }

        throw ValidationException::withMessages(['route_id' => 'La ruta activa no existe. Envía route_points para una ruta personalizada.']);
    }
}
