# Demostración integral de TrackFleet

## Arranque

Usa Node.js 24 LTS (el coordinador ejecuta TypeScript con el soporte nativo de Node).

```sh
# Terminal 1, en la raíz
npm install
npm run demo

# Terminal 2, también en la raíz
npm run mobile:install
npm run mobile
```

- Gerente: `http://localhost:5173/`.
- Laboratorio: `http://localhost:5173/simulacion`.
- Coordinador en memoria: puerto `8787`.
- Expo Go: escanea el QR de la segunda terminal; PC y celular deben estar en la misma red Wi-Fi.
- Alternativa en navegador para Expo: `npm run mobile:web`.

`npm run demo` inicia el coordinador y Vite juntos. `npm run dev` inicia solamente Vite: para esa modalidad, ejecuta `npm run simulator` por separado. El puerto 5173 debe estar disponible; no se cambia silenciosamente porque Expo utiliza esa dirección para el mapa.

## Recorrido recomendado para una presentación

1. Abre **Simulación → Demo guiada → Iniciar demo guiada**. Restablece los seis vehículos y el historial de todos los clientes.
2. Vuelve al **Dashboard**. Los camiones avanzan sobre carreteras; selecciona uno en el mapa o en la lista. Usa **Ver recorrido y seguir** para mantenerlo centrado.
3. TF-001 hará una parada de cinco segundos de reproducción y reanudará su viaje automáticamente.
4. Entre el 30% y el 48% de cada recorrido, la franja naranja simula falta de cobertura celular. En modo automático se usa LoRa; si se desactiva el respaldo, se pasa a Offline.
5. TF-002 sufrirá una pérdida total de señal durante cinco segundos de reproducción. Su marcador quedará congelado, avanzará su posición simulada y se retendrá un evento. Al reconectar, se actualizará la posición y se entregará el evento una sola vez.
6. TF-004 emitirá un SOS al 62% y se detendrá. En el laboratorio, selecciónalo, pulsa **Atender SOS** y después **Reanudar**. Atender la alerta no mueve el camión por sí solo.
7. Los vehículos registrarán su llegada automáticamente. Cuando todos lleguen, se pausa la reproducción.

La velocidad inicial es **1200×**: un segundo de reproducción equivale a veinte minutos de viaje. Puedes reducirla a 600×, 300×, 60× o tiempo real. Las pausas de presentación y la pérdida de señal guiada duran cinco segundos de reproducción, para que sean visibles al presentar.

## Control manual

Desde el laboratorio puedes elegir cualquiera de los seis vehículos y:

- Iniciar o pausar el reloj compartido.
- Cambiar LTE, LoRa, Offline o cobertura automática.
- Desactivar o activar el respaldo LoRa para toda la flota.
- Reportar una parada, reanudar y confirmar llegada.
- Emitir y atender un SOS.
- Reposicionar un camión a un porcentaje de su carretera; la acción lo deja detenido.
- Asignar uno de los seis recorridos; comienza al 0%, detenido hasta pulsar Reanudar.
- Reiniciar toda la sesión, con confirmación.

**Iniciar** mueve únicamente los vehículos cuyo viaje está activo. No reanuda paradas ni resuelve SOS. Un viaje completado requiere una nueva asignación o reposicionamiento antes de continuar.

## Expo y sincronización

Expo representa al conductor de TF-001. Sus paradas, llegadas, redes y SOS cambian la misma sesión que usa el gerente. La pestaña **Mapa** muestra el mapa geográfico compartido; **Actividad** muestra los eventos del conductor y su cola pendiente.

La app obtiene la dirección de la computadora desde Expo (`hostUri`). Si tu red necesita otra dirección, configura en `mobile/.env.local`:

```dotenv
EXPO_PUBLIC_SIM_URL=http://IP_DE_LA_PC:5173
EXPO_PUBLIC_WEB_URL=http://IP_DE_LA_PC:5173
```

Ambas capas usan el proxy de Vite para compartir la API y evitar un segundo acceso. Reinicia Metro después de modificar estas variables. Abrir solamente Expo no inicia el coordinador ni Vite: mantén la primera terminal activa.

Un corte de la conexión real con el coordinador se muestra como **Coordinador desconectado**. Es diferente de seleccionar Offline dentro de la simulación. No se confirma una acción hasta recibir la respuesta del coordinador; las acciones del viaje se deshabilitan si no se puede contactar con él.

## Telemetría y cola Offline

- `progress` y `actualPosition`: estado real del mundo simulado, visible al operador de pruebas.
- `position`, `reportedProgress` y `lastReportAt`: última telemetría reportada; el mapa utiliza esos valores.
- Offline conserva el marcador y retiene eventos. Un SOS sin señal existe en el conductor, pero no se reporta al gerente como alerta entregada hasta reconectar.
- Reconectar por LTE o LoRa actualiza la ubicación y entrega la cola con la indicación **Recibido tras reconexión**.
- El SOS tiene prioridad sobre el estado de red una vez reportado y bloquea el movimiento hasta su resolución.

Todos los clientes consultan una instantánea por segundo. El coordinador es la única autoridad para avanzar el reloj y aplicar comandos: abrir más dispositivos no acelera la flota. Las revisiones impiden que una respuesta atrasada sobrescriba un estado más nuevo.

## Rutas y límites

Las seis geometrías proceden de OSRM y están guardadas en `src/data/roadRoutes.ts`. Se interpolan por distancia acumulada, no por cantidad de vértices, para mantener una velocidad coherente en curvas y rectas. Para actualizarlas manualmente:

```sh
npm run routes:refresh
```

El mapa base se carga desde OpenStreetMap con atribución visible y caché normal del navegador. No hay descargas masivas ni paquetes de tiles offline. Si la cartografía no carga, permanecen las geometrías y la lógica de simulación.

**OSRM usa aquí un perfil de automóvil.** Las rutas son adecuadas para mostrar la demo; no validan peso, gálibo, restricciones HGV, riesgos, tráfico real ni tiempos legales de conducción. La pérdida LTE/LoRa, el GPS y los SOS son ficticios. No se contacta a servicios de emergencia.

No hay base de datos: vehículos, reloj, cola e historial viven en memoria y se restablecen al reiniciar el coordinador. El teléfono del conductor y las preferencias del navegador siguen guardándose localmente. El coordinador es una herramienta de demostración para la red local, no un backend de producción.

## Verificación

```sh
npm test
npm run build
npm run mobile:check
npm run mobile:test
cd mobile
npm run export -- --max-workers 2
```

Las pruebas cubren geometrías, interpolación, pausa y movimiento, SOS, cobertura LoRa, cola Offline sin duplicados, reasignación, finalización, un escenario completo y dos clientes HTTP compartiendo la misma sesión. También se validan comandos y orígenes HTTP inválidos.
