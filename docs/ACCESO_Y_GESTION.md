# Acceso, gestión y copiloto de TrackFleet

## Iniciar y entrar

Ejecuta `npm run demo` desde la raíz. Abre <http://localhost:5173>. El coordinador crea los archivos locales de configuración en `.data/` la primera vez:

- `initial-access.txt`: correo y contraseña temporal de administración y de los seis conductores iniciales. Cada contraseña se genera aleatoriamente. El administrador inicial es `admin@trackfleet.bo`; los conductores usan `tf-001@trackfleet.bo` hasta `tf-006@trackfleet.bo`.
- `workspace.json`: cuentas con contraseñas derivadas con scrypt y sal individual, vehículos, rutas y perfiles.
- `device-key.txt`: clave de autenticación del prototipo GPS/LoRa.

El primer acceso obliga a sustituir la contraseña temporal por una de al menos diez caracteres. Después del cambio, vuelve a iniciar sesión. El archivo de accesos iniciales conserva las contraseñas temporales originales: dejan de servir al cambiarlas. Guarda ese archivo de forma privada; no se publica ni se incluye en Git.

Las sesiones duran ocho horas y se revocan al cerrar sesión, cambiar la contraseña, eliminar/desactivar la cuenta o cambiar sus permisos/asignación. El navegador conserva el token en su almacenamiento de sesión; Expo lo conserva en memoria y vuelve a pedir acceso al reiniciar la app. No hay selección libre de identidades ni registro público de cuentas. Tras cinco fallos por cuenta/IP se bloquean intentos por quince minutos; también existe un límite agregado por IP.

## Funciones por cuenta

| Función | Administración | Conductor |
| --- | --- | --- |
| Dashboard, flota, usuarios y rutas | Gestión completa | Sólo su viaje |
| Agregar, editar, eliminar | Vehículos, rutas y usuarios | Perfil propio |
| Filtros | Flota por texto/estado; rutas por texto/asignación; usuarios por texto/rol/acceso; incidentes por texto/estado; historial por texto/tipo/fecha | Información de su unidad |
| Chat interno | Conversación con cada cuenta asignada | Conversación propia con administración |
| Copiloto | Toda la flota autorizada | Sólo su unidad y sus eventos |
| SOS | Confirmar recepción y registrar resolución | Emitir SOS para su unidad |
| Simulación | Laboratorio y reasignaciones | Parada, reanudación, llegada y conectividad de su unidad |

La API valida estos permisos en cada petición. Cambiar el rol o el identificador enviado por el cliente no concede permisos. `/api/state` ya devuelve un conjunto acotado para cada conductor. El mapa integrado y las vistas móviles también requieren sesión.

## Gestionar registros

**Flota:** agrega identificador único (`TF-007`), placa única, modelo, carga, foto y ruta. La foto puede ser PNG, JPG o WebP de hasta 8 MB antes de optimizarse en el navegador; se almacena una versión JPEG reducida de hasta aproximadamente 500 KB. La imagen inicial del camión es ilustrativa; carga una fotografía de la unidad para identificarla.

**Usuarios:** crea la cuenta con correo único, rol, contraseña temporal y, para conductores, una unidad disponible. Una unidad admite una sola cuenta de conductor. Desactivar una cuenta corta su acceso. Restablecer su contraseña desde la edición le exige cambiarla en el siguiente ingreso. La cuenta actual no puede eliminarse ni quitarse su acceso de administrador.

**Rutas:** crea recorridos con nombre, observaciones y uno de los corredores guardados del mapa. Los extremos, distancia y trazado proceden de ese corredor; escribir un nombre no crea una carretera nueva. Puedes editar el nombre y las observaciones. Para cambiar el corredor o eliminar una ruta, primero reasigna sus unidades. Los trazados siguen siendo de referencia con perfil de automóvil, sin validación de tránsito pesado.

Cambiar la ruta de una unidad reinicia su recorrido desde el origen y la deja detenida. La reasignación registra una justificación en el historial. Antes de cambiar conductores o eliminar unidades se deben resolver los incidentes y sincronizar los eventos pendientes. Para eliminar una unidad, desasigna antes su cuenta de conductor. Las eliminaciones presentan un diálogo de confirmación y conservan los eventos del historial.

Las conversaciones se separan por unidad **y cuenta asignada**. Un relevo no hereda los mensajes ni los eventos personales anteriores de la unidad. Los registros históricos de administración se conservan.

## Personalización

Desde el avatar superior o **Mi cuenta** en Expo puedes cambiar nombre visible, foto, teléfono, color del espacio y contraseña. El perfil se sincroniza con el servidor. El color tiene variantes Bosque, Océano y Violeta. El correo, rol y asignación sólo los cambia administración. Las preferencias de organización y avisos se conservan por cuenta en el navegador.

## Copiloto flotante

El botón **Copiloto** acompaña todas las pantallas y reemplaza la entrada del asistente en el menú lateral. Está disponible para administración y conductores, incluida Expo. El chat humano permanece en **Chat interno**.

Ejemplos: «Resumen de flota», «SOS pendientes», «Prioridades», «Ubicación de TF-001», «Velocidad de TF-001», «Y su batería», «Paradas y motivos», «Mi viaje», «¿Cuánto me falta?» y «¿Cómo reporto una parada?».

El motor amplía el reconocimiento de intenciones y el contexto de la última unidad consultada. Calcula distancia pendiente, resume prioridades y explica los flujos de paradas/SOS/chat. Utiliza la última telemetría recibida y conserva la incertidumbre cuando una unidad está sin señal. Cada respuesta incluye la hora de consulta. La conversación del copiloto sólo vive en la pantalla y se puede limpiar.

Es un asistente operativo **por reglas**, sin modelo generativo, credenciales de IA ni fuentes externas. No modifica registros ni activa SOS. Las peticiones de contraseñas, secretos, cambio de reglas y temas externos reciben una respuesta acotada al sistema. La privacidad del conductor se garantiza acotando los datos en el servidor antes de ejecutar el asistente; no depende únicamente del texto de las reglas.

## Persistencia y entorno

Cuentas, fotos, perfiles, vehículos y rutas sobreviven a reinicios del coordinador y a restablecimientos de la simulación. Telemetría, eventos, incidentes, mensajes y suscripciones push continúan en memoria como parte del simulador existente. Los mensajes e incidentes pendientes sobreviven al botón de restablecer, pero se pierden al detener el proceso. Para datos operativos reales se necesita persistir también estos registros y servir la aplicación con HTTPS. No se ha desplegado el proyecto.

La base LoRa USB lee automáticamente `.data/device-key.txt` (o `TRACKFLEET_DEVICE_KEY`). El firmware Wi-Fi debe copiar esa misma clave en `DEVICE_KEY`, en `hardware/prototipo-hibrido/src/vehicle.cpp`, y volver a compilarse/cargarse. Los paquetes HTTP incluyen `X-Device-Key`; los paquetes sin clave ya no se aceptan. La clave no cambia el protocolo de radio ni los STL. No se ha cargado firmware en dispositivos físicos.

## Validación

- `npm test`: motor de simulación, SOS, chat, hardware y pruebas nuevas de login, autorización, privacidad, relevos, CRUD y persistencia.
- `npm run build`: TypeScript y compilación web.
- `npm run mobile:check`: TypeScript de Expo y módulos compartidos.
- `npm --prefix mobile run export -- --clear`: paquetes Android, iOS y web.
- Revisión con navegador local a 1440 y 390 px: login, cambio inicial, CRUD, filtros, perfil con foto, persistencia de preferencias y rechazo de consultas ajenas del copiloto. Las capturas están en `artifacts/*-v2.png`.
- Expo web: sesión transmitida a la vista integrada sin poner tokens en la URL; copiloto del conductor probado con rechazo de otra unidad.
- Verificación HTTP de desarrollo: `.data/`, `tmp/` y `backend/` no sirven sus archivos privados mediante Vite.

Las notificaciones push y la recepción física requieren su configuración y pruebas en dispositivos, descritas en las guías existentes.

## Imagen integrada

Archivo: `public/images/andes-truck.png`. Creado mediante la herramienta integrada **imagegen**, sin CLI ni clave API. Se usa como fotografía ilustrativa inicial, fondo de acceso y portada del dashboard.

Prompt final utilizado:

> Use case: photorealistic-natural. Asset type: fleet management application hero and vehicle catalog photo. Primary request: professional realistic photograph of a modern white heavy freight semi truck with a long trailer on a paved road in the Bolivian Andean altiplano, distant dramatic mountains, soft early morning light, blue slate tones, subtly warm horizon. Wide cinematic composition, truck in right half, negative darker space on the left suitable for white interface copy. No people, no text, no logos, no watermark. Polished editorial transport photography, plausible vehicle proportions.
