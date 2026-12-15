# TrackFleet · Gestión de flota

El copiloto integra IA generativa local con Ollama, respaldo por reglas identificado y acceso según rol. La interfaz web incluye modo oscuro y menú lateral autoexpandible. Consulta la [configuración del asistente y las preferencias](docs/ASISTENTE_IA.md).

## Diseño, acceso y gestión

Acceso con contraseña y permisos de administrador/conductor; vehículos con fotografías; perfiles con avatar, teléfono y color; operaciones de agregar, editar, eliminar y filtrar en flota, rutas y usuarios; y copiloto flotante disponible para ambos roles. El conductor sólo recibe sus datos desde el servidor. Consulta [acceso inicial, permisos y funcionamiento](docs/ACCESO_Y_GESTION.md).

Al ejecutar `npm run demo` por primera vez se generan credenciales aleatorias en `.data/initial-access.txt`. La contraseña temporal debe cambiarse al entrar. Catálogo y perfiles persisten en `.data/workspace.json`.

## SOS, comunicaciones y administrador móvil

Incluye alarma SOS a pantalla completa con sonido continuo y confirmación compartida, conversaciones separadas entre administración y cada conductor, justificaciones de paradas y resoluciones, asistente de consultas operativas y acceso móvil del administrador con todas las pantallas. Consulta [configuración, alcance y pruebas](docs/COMUNICACIONES.md), incluidos los requisitos de notificaciones push y la persistencia del simulador. Reinicia `npm run demo` después de actualizar el servidor.

Beta interactiva de gestión de transporte pesado con dashboard React/Vite, app Expo SDK 58, mapa Leaflet/OpenStreetMap y simulación compartida. El módulo de surtidores utiliza Laravel 12 y MySQL. El coordinador de flota conserva la sesión de simulación en memoria.

## Prototipo económico para presentación

La configuración actual añade **GPS NEO-6M real y dos radios RFM95 de 915 MHz**, aprovechando el ESP32, pulsador y otros componentes existentes. Un ESP8266 actúa como base LoRa USB. La [guía del prototipo híbrido](docs/PROTOTIPO_HIBRIDO.md) incluye compras nuevas previstas de Bs 362–392 (sin caja nueva), conexiones, firmware y demostración. Wi-Fi es el enlace principal económico; LTE permanece simulado. El marcador físico TF-HW01 aparece separado de la flota simulada en los mapas web/Expo. La revisión industrial Rev C y la básica Demo D se conservan como referencias anteriores.

## Surtidores cercanos a la ruta

El mapa del conductor y el Dashboard permiten mostrar surtidores, filtrar diésel y radio, consultar fichas, calcular una vista previa de desvío y conservar el catálogo offline. Inicia MySQL y Laravel además del panel para consultar las estaciones. La instalación, las migraciones, el seeder y los comandos están en la [guía de surtidores](docs/SURTIDORES.md).

## Simulación completa

```sh
# Terminal 1: dashboard y coordinador
npm install
npm run demo

# Terminal 2: app móvil
npm run mobile:install
npm run mobile
```

Abre [el laboratorio](http://localhost:5173/simulacion) y selecciona **Demo guiada**. Prueba movimiento sobre carreteras de Bolivia, pausas, velocidades, cobertura LTE/LoRa, Offline, eventos pendientes, SOS, llegadas y reasignación de rutas. En Expo Go, escanea el QR con el celular conectado a la misma red Wi-Fi.

El gerente y Expo ahora usan **la misma sesión**. Las posiciones se actualizan por distancia recorrida; un camión Offline conserva su última ubicación reportada y entrega sus eventos al reconectarse.

- [Guía de la demostración y casos de prueba](docs/SIMULACION.md)
- [Opciones investigadas y elección del mapa](docs/MAPAS.md)

## Demostración móvil con Expo

La app nativa del conductor está en [`mobile/`](mobile/README.md). Incluye viaje, actividad, perfil, SOS y conectividad simulada, sin contacto de emergencia.

```sh
npm run mobile:install
npm run mobile
```

Mantén `npm run demo` activo en otra terminal. Abre **Expo Go** y escanea el QR, con ambos dispositivos en la misma red Wi-Fi. Para verla en el navegador, usa `npm run mobile:web`. La pestaña Mapa utiliza la misma cartografía y sesión que el gerente.

## Desarrollo

```sh
npm install
npm run demo
```

Abre la dirección que indica Vite. Para producción: `npm run build`. Para revisar la compilación: `npm run preview`.

## Vistas

- `/`: métricas, mapa geográfico de Bolivia, rutas reales guardadas, selección y seguimiento de camiones, filtros, búsqueda y actividad.
- `/flota`: vehículos, conductores y detalle de viaje.
- `/rutas`: recorridos y progreso de demostración.
- `/historial`: eventos de la sesión, filtros y exportación CSV.
- `/configuracion`: formulario de preferencias simuladas.
- `/simulacion`: controles de los seis vehículos, velocidad, redes, cola Offline, SOS y escenarios guiados.
- `/mapa?vehicle=TF-001`: mapa integrado utilizado por Expo.
- `/usuarios`: cuentas, permisos y asignación de conductores.
- El acceso web y Expo exige iniciar sesión; la cuenta determina el rol y la unidad. El copiloto está disponible mediante su botón flotante.

El conductor puede registrar paradas con justificación, reanudar, confirmar llegada, emitir un SOS simulado, conversar con administración y cambiar de red. Su perfil permite nombre, avatar, teléfono, color y contraseña, sin contacto de emergencia. La flota y el historial se comparten con el coordinador y se reinician al detener ese proceso o restablecer la simulación, no al recargar el navegador. Restablecer la simulación conserva conversaciones e incidentes pendientes; detener el coordinador pierde los datos en memoria. El catálogo y los perfiles se guardan en el servidor; las preferencias de organización se guardan por cuenta en el navegador. Los SOS de demostración no contactan servicios de emergencia; los avisos push requieren configuración adicional.

## Estructura

```text
src/
  App.tsx                  # Rutas, contexto gerente/conductor y estado compartido
  main.tsx                 # Entrada
  styles.css               # Tailwind y sistema visual adaptable
  data/mockData.ts         # Vehículos, conductores, rutas y eventos estáticos tipados
  components/
    Sidebar.tsx
    GeoFleetMap.tsx        # Leaflet, tiles OSM y trazados OSRM guardados
    SimulationConsole.tsx # Laboratorio de simulación
    ui.tsx
  pages/
    Dashboard.tsx
    DriverPage.tsx
    ManagementPages.tsx
```

Las fuentes DM Sans y Manrope se sirven desde `public/fonts/` con sus licencias y alternativas de sistema; el acceso no depende de Google Fonts. Las seis rutas OSRM se guardan comprimidas en el proyecto; el mapa base necesita internet y conserva la atribución de OpenStreetMap. El perfil de las rutas es de automóvil, sin validación específica para camiones. Las horas usan America/La_Paz.

Al alojar la compilación, configura la reescritura de rutas a `index.html` y un coordinador accesible por ambos clientes. Redirige `/api` al coordinador, reservando `/api/routes/nearby-stations` para Laravel, o configura `VITE_SIM_URL` antes de compilar para usar una API externa. En desarrollo, Vite ya proporciona estas redirecciones y Expo utiliza el mismo origen del panel. El servidor incluido es para demostraciones en red local. Las variables opcionales se documentan en `.env.example`, `mobile/.env.example` y la guía de simulación.
