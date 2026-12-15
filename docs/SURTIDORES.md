# Surtidores cercanos a la ruta

Se usa Leaflet, el mapa actual de React y la WebView de Expo. El backend Laravel 12 está en `backend/`. Requiere PHP 8.2 o posterior, Composer y MySQL/MariaDB. Las rutas de la demo conservan los identificadores `RT-001` a `RT-006` y las geometrías `[lng, lat]` de `src/data/roadRoutes.ts`.

## Instalación y arranque en PowerShell

Inicia MySQL desde XAMPP. Crea la base con tu usuario de MySQL.

```sql
CREATE DATABASE IF NOT EXISTS trackfleet CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Desde la raíz del repositorio, prepara Laravel. En una instalación nueva copia `.env.example` a `.env` y configura `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME` y `DB_PASSWORD` con tus credenciales.

```powershell
Set-Location backend
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve --host=127.0.0.1 --port=8000
```

El seeder es idempotente. Para cargar solamente las estaciones en una instalación con las migraciones aplicadas ejecuta lo siguiente.

```powershell
php artisan db:seed --class=ServiceStationSeeder
```

En otra terminal, desde la raíz, inicia el panel y el coordinador.

```powershell
npm.cmd run demo
```

Vite redirige `/api/routes/nearby-stations` a Laravel en `127.0.0.1:8000`. Expo carga el mapa de Vite y utiliza el mismo proxy, por lo que el celular necesita acceder al puerto 5173 de la PC. Para una API alojada en otro servidor configura `VITE_STATIONS_API_URL` con su prefijo `/api` y configura los orígenes permitidos en Laravel. En producción sirve `/api` mediante el reverse proxy de tu aplicación o configura esa variable al compilar.

## Cómo probarlo

1. Abre `http://localhost:5173/mapa?vehicle=TF-001`, o selecciona un camión en el Dashboard. En el modo conductor web y en Expo abre **Mapa**.
2. Activa **Mostrar surtidores en ruta**. El radio inicial es 3 km y **Solo diésel** está activado. Cambia el radio o el filtro para repetir la búsqueda.
3. Selecciona un marcador de combustible. La ficha presenta dirección, combustibles declarados, distancia perpendicular a la ruta y distancia en línea recta desde el vehículo.
4. Pulsa **Recalcular vía surtidor**. OSRM calcula desde el camión hasta el surtidor y luego al destino original. La línea azul discontinua representa la vista previa. **Quitar desvío** la elimina. El reloj de simulación sigue utilizando el recorrido asignado al camión.
5. Con la ruta cargada, cambia TF-001 a **Offline** desde el laboratorio. Los marcadores se conservan, el estado indica **Guardados** y el recálculo queda deshabilitado. Al recuperar conexión se actualiza el catálogo.
6. Reasigna una ruta. Se consulta y guarda un conjunto independiente de surtidores, también separado por radio y filtro de diésel.

El mapa de Expo permanece montado al cambiar de pestaña y precarga las estaciones al iniciar el viaje. Los resultados se guardan en `localStorage` de la WebView. Las restricciones de almacenamiento del dispositivo se muestran en pantalla. El mapa base y la carga inicial de la WebView requieren acceso al servidor/cartografía. Una WebView ya cargada conserva las estaciones ante cortes temporales. Tras reiniciar completamente la app, la página del mapa necesita estar disponible para leer su almacenamiento.

## Contrato del endpoint

`POST /api/routes/nearby-stations` acepta una polilínea o un identificador conocido. Incluye `current_position` para ordenar desde el vehículo. Si se omite, se usa el primer punto de la ruta.

```json
{
  "route_id": "RT-002",
  "radius_km": 3,
  "only_diesel": true,
  "current_position": { "lat": -17.39, "lng": -66.15 }
}
```

Para una ruta personalizada sustituye `route_id` por `route_points`, con al menos dos objetos `{ "lat": ..., "lng": ... }`. El límite es 20 000 puntos, coordenadas geográficas válidas y radio de 0.1 a 20 km. Enviar ambos formatos devuelve 422.

La respuesta incluye `stations` y `meta`. Cada estación añade `distance_to_route_km` y `distance_from_vehicle_km`, en kilómetros. Se calcula la distancia esférica al segmento completo, con sus extremos, incluso con vértices repetidos. Una envolvente conservadora limita los candidatos de MySQL antes de realizar el cálculo exacto. Las estaciones se ordenan por distancia al vehículo y después por identificador.

Los `route_id` proceden del catálogo exportado desde las rutas existentes. Si regeneras las geometrías ejecuta este comando desde la raíz.

```powershell
node scripts/export-active-routes.mjs
```

## Procedencia y actualización

Los siete ejemplos se verificaron el 19 de noviembre de 2026 en el [directorio oficial de ANH](https://www.anh.gob.bo/w2026/contenido.php?s=40). Incluyen Colomi, Chimoré, Coca, San Silvestre, Parotani, Caracollo y C. Redentor. Los registros conservan identificadores `anh/…` y `source=manual`, porque son una selección curada del directorio. `has_diesel=true` representa el producto declarado, con existencias sujetas a confirmación. GNV y atención 24 horas quedan sin confirmar en esos ejemplos y se almacenan como `false`.

Para habilitar actualizaciones externas configura estas variables en `backend/.env`.

```dotenv
STATIONS_OVERPASS_ENABLED=true
STATIONS_CACHE_HOURS=168
```

Después de cambiar la configuración ejecuta `php artisan config:clear`. El servicio Overpass consulta elementos `amenity=fuel` dentro de la envolvente numérica de la ruta. Identifica estaciones mediante `osm/node/…`, `osm/way/…` o `osm/relation/…` y actualiza esos registros mediante transacción. Confirma diésel y GNV únicamente con `fuel:diesel=yes` y `fuel:cng=yes`, y 24 horas con `opening_hours=24/7`. Los POI con diésel desconocido aparecen al desactivar **Solo diésel**. [Etiquetado de estaciones OSM](https://wiki.openstreetmap.org/wiki/Tag:amenity=fuel)

La caché y sus bloqueos utilizan las tablas `cache` y `cache_locks` de MySQL, con siete días por consulta exitosa. Cambiar la posición del camión o el filtro de diésel reutiliza el mismo catálogo de la envolvente. Los fallos conservan las estaciones previamente guardadas y aplican cinco minutos de espera antes de reintentar. Las consultas concurrentes usan un bloqueo y comprueban la caché de nuevo al adquirirlo. `meta.provider_status` comunica si los datos son locales, se actualizaron o el proveedor falló. La integración está desactivada por defecto para que la demo utilice el catálogo verificado. Las consultas públicas a Overpass realizadas durante la implementación devolvieron HTTP 406/429. La integración y su recuperación ante fallos se verificaron con respuestas HTTP controladas en las pruebas.

Las estaciones OSM conservan su atribución. El mapa muestra © OpenStreetMap contributors. Las rutas OSRM corresponden al perfil `driving` y requieren verificar las restricciones de transporte pesado antes de usarlas para navegación operativa.

## Verificación

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run mobile:check
Set-Location backend
php artisan test
php artisan route:list --path=api/routes
php artisan migrate:status
```

Las pruebas Laravel utilizan SQLite en memoria para aislar los casos de geometría, validación, seeding y caché. La migración y el seeder también se ejecutaron en MariaDB 10.4 de XAMPP usando la conexión `mysql`.
