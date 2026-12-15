# TrackFleet API

Backend Laravel 12 para consultar surtidores cercanos a los segmentos de una ruta. Usa PHP 8.2+ y la conexión MySQL/MariaDB configurada en `.env`.

Consulta la [guía del módulo](../docs/SURTIDORES.md) para preparar la base, revisar el contrato JSON, habilitar la actualización opcional desde Overpass y probar la caché offline de React y Expo.

```powershell
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve --host=127.0.0.1 --port=8000
```

Prepara `.env` al instalar el backend por primera vez. Usa tus credenciales de base de datos. La migración crea `service_stations` y el seeder carga siete ejemplos verificados en el directorio ANH. Las consultas del frontend pasan por el proxy de Vite.

```powershell
php artisan test
php artisan route:list --path=api/routes
php artisan migrate:status
```

Las pruebas utilizan una base SQLite en memoria. El endpoint `POST /api/routes/nearby-stations` acepta `route_points` o `route_id`, `radius_km`, `only_diesel` y `current_position`. Los servicios geoespaciales y de caché viven en `app/Services`.
