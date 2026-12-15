# SOS, chat y administración móvil

## Ejecutar y probar

1. Reinicia `npm run demo` para cargar el coordinador actualizado; Vite por sí solo no reinicia el servidor Node.
2. Inicia Expo con `npm run mobile`. Inicia sesión con una cuenta de la organización; los accesos iniciales están en `.data/initial-access.txt`.
3. En la web, inicia sesión con la cuenta de administrador o la del conductor que deseas probar. La cuenta determina el rol y la unidad. Consulta [acceso y gestión](ACCESO_Y_GESTION.md).

## SOS

Un SOS recibido desde la simulación o el prototipo físico abre una pantalla que cubre toda la aplicación del administrador y reproduce `sos.wav` en bucle. No se cierra al pulsar Escape, volver atrás o tocar el fondo. Si el navegador bloquea el audio automático, **Activar sonido** lo inicia. El botón de avisos en la barra superior permite preparar el audio antes del primer SOS.

**Vi la alarma · Apagar sonido** registra fecha e identidad del administrador en el coordinador. Todos los clientes reciben la confirmación. Cada alarma se confirma por separado; una nueva alarma vuelve a sonar. Verla no resuelve el incidente: **Incidentes SOS → Registrar resolución** exige una justificación y mantiene detenida la unidad hasta reanudar el viaje.

El registro de alarmas está separado del historial limitado a 250 eventos. Los incidentes pendientes sobreviven a un restablecimiento de la simulación. Si el vehículo está Offline, su SOS dispara la alarma cuando se entrega al reconectar. Un corte real del coordinador impide confirmar: se muestra el error y la alarma permanece.

## Conversaciones

**Chat interno** muestra una conversación por conductor. El administrador elige el destinatario; cada identidad de conductor sólo puede consultar y escribir su propia conversación. Incluye mensajes de texto, hora de Bolivia, contador sin leer, confirmación de lectura y reintentos sin duplicados. La lectura se confirma para los mensajes cargados en la conversación abierta con la aplicación activa. El texto conserva el borrador si falla el envío. No hay transporte de mensajes por LoRa: el chat requiere acceso al coordinador.

Las conversaciones se consultan en endpoints autenticados; no se incluyen en `/api/state`. Se separan por unidad y cuenta de conductor para impedir que un relevo herede mensajes ajenos. Los permisos se validan en el servidor. `/api/session` ya no emite identidades libres.
Mensajes, sesiones, tokens push, estado de flota y alarmas permanecen en memoria; se pierden al detener el coordinador. Restablecer la simulación conserva las conversaciones y los incidentes pendientes. Cuentas, perfiles, vehículos y rutas sí persisten en `.data/workspace.json`; los registros de la simulación continúan en memoria.

## Justificaciones y asistente

Registrar una parada solicita categoría y una explicación. Resolver un SOS y reasignar una ruta también solicitan explicación. El servidor valida de 5 a 500 caracteres; el historial conserva el motivo y lo incluye en CSV.

**Copiloto**, disponible desde el botón flotante para ambos roles, resuelve consultas operativas sobre resumen, SOS, paradas y motivos, redes, rutas, ubicación y llegada. Filtra por unidad, nombre o matrícula; trabaja con la última información recibida y señala cuando no hay ETA actualizada por falta de señal. Es un asistente por intenciones y reglas, sin modelo generativo ni clave de IA. La respuesta indica hora de consulta; no ejecuta acciones. Para conductores sólo recibe su unidad y sus eventos. También calcula distancias restantes, conserva contexto de unidad y explica operaciones del sistema.

## Administrador en Expo

El panel completo se reutiliza mediante WebView, con navegación adaptada al móvil: Inicio, Flota, SOS, Chat y Ajustes, con el Copiloto flotante. El menú lateral contiene además Rutas, Usuarios, Historial y Simulación. El mapa, los surtidores y la exportación conservan sus requisitos de red y del backend Laravel.

En Android/iOS, **Exportar CSV** genera el archivo de historial y abre la hoja de compartir del sistema para guardarlo o enviarlo a la aplicación elegida por el usuario. En el navegador mantiene la descarga habitual.

La detección SOS, la pantalla de alarma, el audio y la vibración Android se ejecutan en la capa nativa de Expo, independientemente de la pantalla del panel abierta. Los avisos locales se activan desde la campana. El conductor conserva sus pantallas nativas y añade chat nativo y justificaciones.

### Push con la app en segundo plano

Expo Go sirve para probar la interfaz, el audio y los avisos locales mientras la aplicación está ejecutándose. Push remoto requiere un build propio, un proyecto EAS y credenciales FCM/APNs. No se han creado cuentas, proyectos ni credenciales en esta tarea.

1. Vincula la app a tu proyecto EAS y configura las credenciales Android/iOS siguiendo la [guía oficial de Expo](https://docs.expo.dev/push-notifications/push-notifications-setup/).
2. Configura `EXPO_PUBLIC_EAS_PROJECT_ID` en `mobile/.env` (o `extra.eas.projectId` en la configuración Expo).
3. Crea el build con el perfil `preview` de `mobile/eas.json` (APK Android) o un build iOS firmado. El plugin incluye el sonido SOS y los canales `sos` y `operations`.
4. Mantén accesibles el coordinador y la web, abre la app y pulsa la campana. El estado debe indicar **Notificaciones push activadas**. La app registra el token para el rol y conductor elegidos; al cambiar de rol elimina la inscripción anterior. Al volver a primer plano renueva el registro.
5. Si el proyecto exige seguridad de envío Expo, configura `EXPO_ACCESS_TOKEN` únicamente en el entorno del servidor. Nunca uses una variable `EXPO_PUBLIC_*` para ese secreto.

El coordinador envía push para nuevos SOS, actividad y mensajes al destinatario correspondiente. Los cuerpos de avisos de chat no incluyen el texto del mensaje. Los errores de envío de Expo se registran en la consola del coordinador.

Con la app cerrada o suspendida, el sistema operativo administra sonido y presentación del aviso: no se garantiza una pantalla completa ni un audio continuo sobre la pantalla bloqueada. Al abrir TrackFleet, reaparecen las alarmas que aún no fueron confirmadas. Silencio, volumen, permisos, ahorro de batería y restricciones del sistema pueden afectar la entrega. Consulta [notificaciones de Expo](https://docs.expo.dev/versions/latest/sdk/notifications/) y [limitaciones de Expo Go](https://docs.expo.dev/develop/development-builds/faq/).

## Comprobaciones

```sh
npm test
npm run build
npm run mobile:check
npm --prefix mobile run export
```

Prueba manual en dos dispositivos: generar SOS, confirmar en uno y verificar el cierre en el otro; generar otro SOS; entregar un SOS Offline; enviar mensajes a dos conductores y verificar separación; registrar una parada con motivo; resolver un incidente con justificación; consultar la unidad desde el asistente. Para push prueba un dispositivo físico con build propio y la app en segundo plano.
