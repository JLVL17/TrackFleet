# Elección de mapa para la beta

**Decisión: Leaflet + OpenStreetMap, trazados OSRM guardados y un motor propio de simulación.** En Expo, el mismo mapa se abre en una WebView; el resto de las pantallas y controles sigue siendo React Native.

| Opción                  | Cuándo conviene                                                           | Decisión para TrackFleet                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leaflet + OpenStreetMap | Mapas 2D, marcadores, polilíneas y seis vehículos de una demo             | Elegida: sencilla, ligera, sin WebGL ni clave comercial para esta configuración                                                                                                              |
| MapLibre GL JS          | Mapas vectoriales, estilos más avanzados, 3D o grandes volúmenes de datos | Buena evolución posterior; añade complejidad que no hace falta para esta simulación                                                                                                          |
| Google Maps             | Integración con el ecosistema de Google y servicios comerciales           | Requiere configurar el proyecto y las claves; la disponibilidad y facturación dependen del producto. Existe una demo key para funciones limitadas, pero no aporta una ventaja necesaria aquí |

Leaflet documenta marcadores, polilíneas, zoom táctil y controles: [documentación oficial](https://leafletjs.com/). MapLibre ofrece animación de puntos sobre rutas: [ejemplo oficial](https://maplibre.org/maplibre-gl-js/docs/examples/animate-a-point-along-a-route/). Google describe la clave y la opción de demo: [configuración oficial](https://developers.google.com/maps/documentation/javascript/get-api-key).

## Por qué compartir el mapa con Expo

Una WebView es suficiente para esta beta de seis camiones: mantiene la misma cartografía, atribución, selección, seguimiento, zonas de cobertura y geometrías en ambos clientes. `react-native-webview` está incluido en Expo Go, según [Expo](https://docs.expo.dev/versions/latest/sdk/webview/). No se requiere configurar una clave nativa de Google o mantener una segunda implementación del mapa.

El coste de esta elección es depender de que Vite esté disponible en la red local para la pestaña Mapa. Para una app de producción con mapas offline o interacción nativa intensiva, conviene reevaluar el SDK nativo, la disponibilidad de tiles y su licencia.

## Rutas: demo y transporte pesado

OSRM entrega GeoJSON y distancia de carretera. Hacemos seis consultas al preparar los datos, guardamos las geometrías y no consultamos la API en cada tick. Su perfil de estas consultas es `driving`, no un perfil de transporte pesado: [API oficial de OSRM](https://project-osrm.org/docs/v5.24.0/api/).

Para navegación real de camiones, la evolución recomendada es un motor con perfil HGV y dimensiones/peso del vehículo, por ejemplo `driving-hgv` de openrouteservice, que documenta restricciones de altura, ancho, longitud y carga: [opciones oficiales](https://giscience.github.io/openrouteservice/api-reference/endpoints/directions/routing-options). Esto requeriría validar la cobertura y calidad de datos para Bolivia y diseñar el backend correspondiente; no está activado en esta beta.

## Uso del mapa base

Se usa la URL oficial de tiles, con atribución visible, peticiones normales de la vista activa y caché HTTP del navegador. No se precargan ciudades, países ni tiles para uso offline: [política oficial de OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/).

El proveedor es configurable con `VITE_TILE_URL` y `VITE_TILE_ATTRIBUTION`. Si cambia, hay que conservar la atribución y cumplir las condiciones del nuevo servicio. La simulación y las rutas guardadas no dependen del proveedor del mapa base.
