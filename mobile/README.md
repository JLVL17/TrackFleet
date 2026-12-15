# TrackFleet · Expo

Utiliza login con las mismas cuentas que la web y permisos validados en el servidor. Los accesos iniciales se generan en `.data/initial-access.txt`; consulta [acceso y gestión](../docs/ACCESO_Y_GESTION.md). El administrador utiliza el panel completo adaptado al teléfono mediante WebView, con alarma SOS, sonido y avisos en la capa nativa. El conductor añade chat nativo, justificaciones, perfil sincronizado y copiloto flotante privado. La [guía de comunicaciones](../docs/COMUNICACIONES.md) explica la configuración de push en un build propio, el flujo de confirmación y las limitaciones de la demo.

App del administrador y del conductor en React Native y Expo SDK 58, preparada para una demostración en Expo Go. Viaje, actividad, perfil, chat del conductor y alarmas son nativos; el panel completo del administrador y el mapa reutilizan la web mediante WebView.

## Probar en un celular

Desde la raíz de TrackFleet:

```sh
# Terminal 1
npm run demo

# Terminal 2
npm run mobile:install
npm run mobile
```

1. Instala **Expo Go** en Android o iPhone.
2. Conecta el celular y la computadora a la misma red Wi-Fi.
3. Escanea el QR que muestra Expo en la terminal: desde Expo Go en Android o la cámara en iPhone.

El proyecto usa SDK 58. Si Expo Go informa una incompatibilidad, comprueba que su versión corresponda al SDK del proyecto; consulta [las indicaciones de Expo](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/).

`mobile/` es el único proyecto Expo. Desde la raíz usa `npm run mobile` (o `npm start`); ejecuta `npx expo` únicamente dentro de `mobile/`. No mantengas otro Metro abierto para la raíz web. Para limpiar la caché después de actualizar dependencias: `npm --prefix mobile run start:clear`.

La app obtiene la IP de la computadora desde Expo. Si necesitas otra dirección, configura `EXPO_PUBLIC_SIM_URL` y `EXPO_PUBLIC_WEB_URL` siguiendo `mobile/.env.example`. Un túnel de Metro por sí solo no expone el coordinador ni Vite: esta demo está pensada para la misma red local. En Windows se puede usar un iPhone físico con Expo Go; el simulador de iOS requiere macOS. No se necesita Android Studio para probar con un teléfono físico.

## Desarrollo y comprobaciones

```sh
# Desde la raíz
npm run mobile:web    # Vista web de la misma app Expo
npm run mobile:check  # TypeScript
npm run mobile:test   # Pruebas de los estados y eventos

# Desde mobile/
npm run export       # Genera bundles Android, iOS y web
npx expo install --check
```

Expo usa el puerto 8081; `npm run demo` inicia Vite en 5173 y el coordinador de simulación en 8787. Mantén ambos procesos activos. La app y el panel usan por defecto la misma API a través de Vite (5173), que reenvía las solicitudes al coordinador local. El acceso del teléfono no requiere una segunda conexión directa al puerto 8787. Cada app conserva sus propias dependencias y archivo de bloqueo.

El acceso «Bienvenido a TrackFleet» es el único login de la app. El panel Android solicita la sesión después de instalar sus listeners y espera a recibirla; si falla la red, muestra un error con Reintentar, sin pedir otras credenciales. Un corte de red conserva la sesión; una sesión vencida vuelve al acceso nativo.

## Configuración y compilación Android

La configuración de la app está en `mobile/app.json`; Android e iOS usan el identificador `com.trackfleet.demo`. El proyecto nativo generado está en `mobile/android/` y se excluye del control de versiones; EAS lo regenera desde la configuración. Después de cambiar plugins o configuración nativa, ejecuta `npm --prefix mobile run prebuild` para sincronizar Android. Guarda los ajustes nativos en los config plugins, porque Prebuild puede regenerar los archivos. Para compilar e instalar con un SDK Android local: `npm --prefix mobile run android:build`. Usa Node.js 22.13 o superior.

Para un APK independiente, configura `EXPO_PUBLIC_SIM_URL` y `EXPO_PUBLIC_WEB_URL` antes de compilar, con direcciones accesibles desde el teléfono. La detección automática mediante Metro solo sirve durante el desarrollo. En EAS define las variables en el entorno correspondiente; `mobile/app.config.cjs` rechaza builds EAS sin estas direcciones o con `localhost`. El panel web y el coordinador deben seguir disponibles. El acceso HTTP está habilitado para esta demo en red local.

La dependencia transitiva `minimatch` de `@expo/fingerprint` está fijada a 11.0.11 mediante `overrides` para corregir los avisos de seguridad sin bajar de SDK 58. Revisa este override al actualizar Expo.

EAS administra la firma de sus builds. Un release local no usa la clave debug: configura `TRACKFLEET_UPLOAD_STORE_FILE`, `TRACKFLEET_UPLOAD_STORE_PASSWORD`, `TRACKFLEET_UPLOAD_KEY_ALIAS` y `TRACKFLEET_UPLOAD_KEY_PASSWORD` en tu archivo personal `~/.gradle/gradle.properties` para firmarlo. No guardes claves ni contraseñas en el proyecto.

## Funcionalidades

- **Administrador:** dashboard, flota, rutas, historial, configuración, simulación, incidentes, chat y asistente. Alarma SOS nativa y exportación de CSV mediante las opciones de compartir del sistema.
- **Mi viaje:** origen, destino, carga, progreso, parada con motivo y justificación, reanudación y llegada.
- **Chat:** conversación independiente con administración, contador sin leer y confirmación de lectura.
- **Actividad:** historial de eventos de la demostración, con hora de Bolivia.
- **Mapa:** rutas de carretera guardadas, marcadores y cobertura, compartidos con el gerente.
- **Mi perfil:** datos de licencia y vehículo; teléfono sincronizado con el servidor. **Mi cuenta** permite personalizar nombre, foto, color y contraseña. Sin contacto de emergencia.
- **SOS fijo:** confirmación explícita y registro de una alerta simulada, accesible desde todas las pestañas.
- **Conectividad:** selector de LTE, LoRa y Offline, sin pedir permisos de ubicación ni usar hardware LoRa.
- **Reiniciar:** disponible sólo para administración desde el laboratorio; conserva catálogo, cuentas, perfiles, conversaciones e incidentes pendientes.

## Datos y alcance de la demo

Metro observa la carpeta de datos compartidos. El coordinador local es la autoridad para mover los vehículos y aplicar comandos; abrir otro cliente no duplica el avance del reloj. La demo guiada se inicia desde el laboratorio del gerente.

Los viajes y eventos viven en memoria en el coordinador y se reinician al detenerlo o restablecer la sesión. Los cambios de Expo sí se reflejan en el gerente. Cuentas, catálogo y perfiles persisten en archivos locales del servidor. El simulador no activa SOS de emergencia; el prototipo GPS/LoRa dispone de su configuración independiente. Las sesiones de Expo se conservan en memoria y el siguiente inicio de la app solicita acceso otra vez. Offline retiene eventos y conserva el último marcador reportado hasta reconectarse. Un corte real del coordinador deshabilita los comandos y no se confunde con la red simulada.

Consulta [la guía completa de escenarios](../docs/SIMULACION.md) y [la elección del mapa](../docs/MAPAS.md).

## Estructura

```text
mobile/
  App.tsx                    # Navegación, pantallas, controles y confirmaciones nativos
  app.json                   # Configuración Expo para Android, iOS y web
  metro.config.cjs           # Acceso a los mocks compartidos
  src/data/mockData.ts       # Punto de entrada a los datos comunes
  src/useSimulation.ts       # Cliente de la sesión compartida
  src/SimulationMap*         # Mapa compartido, WebView nativa e iframe web
  src/theme.ts               # Paleta compartida por las pantallas móviles
../src/data/simulation.ts     # Motor común a web, Expo y coordinador
../tests/                    # Pruebas del motor y protocolo HTTP
```
