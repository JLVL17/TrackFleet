# TrackFleet E: GPS real, respaldo LoRa y SOS físico

Esta es la configuración activa para la presentación. Reutiliza el ESP32 DevKit, pulsador, protoboard, LED y jumpers del usuario. Sustituye Demo D, que solo tenía Wi-Fi. No hace falta comprar un módem LTE ni diseñar una PCB para demostrar los elementos esenciales.

## Arquitectura implementada

```text
GPS NEO-6M --UART--> ESP32 del vehículo <-- pulsador SOS
                         |
                         +-- Wi-Fi --> computadora / coordinador :8787
                         |
                         +-- RFM95 915 MHz ~~~ RFM95 915 MHz
                                                   |
                                              ESP8266 base
                                                   |
                                                USB COM
                                                   |
                                              lora-bridge.mjs
                                                   |
                           /api/hardware/telemetry -> mapa web / mapa Expo
```

La base tiene conexión USB a la computadora. LoRa transporta coordenadas y SOS del vehículo, no internet ni mapas. Wi-Fi representa el enlace principal económico; LTE sigue siendo simulado. Es LoRa punto a punto, sin gateway LoRaWAN y sin cifrado/autenticación de radio. Diseñado para exposición controlada, no para desplegar en vehículos.

## Compras nuevas: prioridad a GPS + dos extremos de radio

Referencias consultadas 05-12-2026. Los precios de catálogo no garantizan existencia ni vigencia al pagar. No se vuelve a cobrar el material que ya tiene el usuario.

| Cant. | Compra | Bs previstos | Fuente / estado |
| --- | --- | ---: | --- |
| 2 | RFM95W / SX1276, variante de 915 MHz, preferiblemente placa adaptadora con pines | 210 | SAWERS código 01517: Bs 105 cada uno en catálogo |
| 1 | GPS NEO-6M en placa con antena cerámica y UART | 82 | EC Robotics publica Bs 82; confirmar que incluya antena/cable |
| 1 | ESP8266 NodeMCU CH340 o CP2102, para base USB | 40–50 | Bs 40 en catálogo SAWERS; reservar hasta 50 y confirmar |
| 2 | Antenas de hilo para 915 MHz, para las pruebas iniciales | 5–10 | Reserva de material; salida ANT soldada, sin conector IPEX/SMA |
| 2 | Adaptación del RFM95 a pines/cableado para protoboard | 20–30 | Reserva de materiales; confirmar si las placas ya la incluyen |
| 1 lote | 100 uF + 100 nF, resistencias LED o fijaciones faltantes | 5–10 | Reserva, según material existente |
| | **Subtotal de electrónica nueva** | **362–392** | Fuente USB y cables existentes reutilizados |

Quedan Bs 8–38 dentro de Bs 400. Si hacen falta adaptadores, regulador de 3,3 V o cables USB, deben salir de ese margen y cotizarse antes. No comprar radios con otro conector sin recalcular. La impresión 3D NO está incluida: usar una caja plástica reutilizada o montaje de mesa en esta primera fase. El modelo imprimible E es una opción posterior, con cotización adicional (reserva Bs 70–110). Con caja nueva, el costo total estimado sube a Bs 432–502; no se presenta como un conjunto completo por debajo de Bs 400.

Si se presta temporalmente otro ESP32, se ahorran Bs 40–50: el receptor también compila para ESP32. No comprar CP2102 USB separado: NodeMCU y DevKit ya incluyen USB-serie. Tampoco comprar microSD, SIM, batería LiPo, cargador o power bank para la presentación inicial; usar USB y una fuente existente. Para mover el vehículo sin cable será necesario prestar o comprar un power bank después.

La ficha de SAWERS describe un módulo de 16 x 16 mm y su diagrama muestra un pad ANT, no un conector IPEX. Por eso no se presupuestan las antenas IPEX como si se pudieran enchufar directamente. Preparar antenas de hilo recto de unos 78–82 mm como punto de partida para 915 MHz, separadas de USB/metal; son antenas reales de prueba, sin ajuste RF ni alcance medido. La guía de Adafruit para RFM95 muestra esta opción económica: https://learn.adafruit.com/adafruit-radio-bonnets/antenna-options . La adaptación requiere soldar: este presupuesto reserva materiales, no compra de cautín ni mano de obra profesional. Si no hay herramientas disponibles, cotizar el servicio antes de comprar. Una antena comercial requiere además su conector/pigtail compatible y se cotiza aparte.

Fuentes de compra:
- https://descargas.sawers.com.bo/Modulos_RF_LORA.pdf (RFM95 código 01517 y antena 01785).
- https://descargas.sawers.com.bo/IOT_Telemetria_RF.pdf (ESP8266 NodeMCU código 00819/01349; referencia de catálogo anterior, reconfirmar).
- https://ecrobotics.com.bo/producto/modulo-gnss-neo6m/ .
- SAWERS: Sucre 867 entre Oquendo y 16 de Julio, primer piso, Cochabamba. 65486014.
- EC Robotics: Uruguay 260 entre Esteban Arce y 25 de Mayo, Cochabamba. 62452460.

## Conexión del vehículo: ESP32 DevKit

| Componente | Pin del componente | ESP32 |
| --- | --- | --- |
| RFM95 | SCK | GPIO18 |
| RFM95 | MISO | GPIO19 |
| RFM95 | MOSI | GPIO23 |
| RFM95 | NSS/CS | GPIO5 |
| RFM95 | RESET | GPIO14 |
| RFM95 | DIO0 | GPIO4 |
| RFM95 | VCC / GND | 3,3 V regulados / GND común |
| GPS | TX | GPIO16 (RX2 del ESP32) |
| GPS | RX | Opcional GPIO17; basta TX del GPS para lectura |
| GPS | VCC / GND | Según placa adquirida; UART debe ser de 3,3 V |
| Pulsador normalmente abierto | Dos contactos | GPIO27 y GND |
| LED verde, con resistencia 1 kohm | Ánodo / cátodo | GPIO25 / GND |
| LED ámbar, con resistencia 1 kohm | Ánodo / cátodo | GPIO26 / GND |
| LED rojo, con resistencia 1 kohm | Ánodo / cátodo | GPIO33 / GND |

Verde = fix GPS reciente, ámbar = último envío confirmado por LoRa, rojo = SOS pendiente de confirmación. Una confirmación de recepción no equivale a incidente atendido; los SOS físicos quedan en Historial y notificaciones con id TF-HW01. No hay botón remoto de resolución que borre el pulsador físico.

## Conexión de la base: ESP8266 NodeMCU

| RFM95 | NodeMCU | GPIO |
| --- | --- | ---: |
| SCK | D5 | 14 |
| MISO | D6 | 12 |
| MOSI | D7 | 13 |
| NSS/CS | D1 | 5 |
| RESET | D0 | 16 |
| DIO0 | D2 | 4 |
| VCC / GND | 3V3 / GND | — |

Si se usa otro ESP32 como base, los pines de radio son los mismos de la tabla del vehículo. Conectar antenas antes de transmitir. RFM95 es de 3,3 V: no alimentarlo ni manejar SPI a 5 V. Verificar que la fuente/regulador 3,3 V pueda sostener la carga del radio y GPS; la biblioteca indica al menos 120 mA para el radio a potencia alta. Con cables cortos y condensadores cerca del radio se reducen reinicios. Si el regulador de la placa no alcanza, usar uno dedicado con GND común; no suponer que toda salida 3V3 de un adaptador USB tiene capacidad suficiente.

Ambos radios: 915 MHz, SF7, ancho de banda 125 kHz, coding rate 4/5, sync word 0x54, CRC y 10 dBm. Se deben comprar dos módulos compatibles; E220, SX1262 y SX1278 de 433 MHz no son sustitutos directos de esta configuración. La selección/regulación final de frecuencia y potencia para despliegue queda fuera de esta demo; no hay ensayo de alcance.

## Compilar y cargar

Proyecto PlatformIO: `hardware/prototipo-hibrido`. Instalar PlatformIO Core o extensión para VS Code y ejecutar desde la raíz:

```sh
pio run -d hardware/prototipo-hibrido -e vehicle_esp32
pio run -d hardware/prototipo-hibrido -e base_esp8266
# Opcional, solo si la placa de base es otro ESP32:
pio run -d hardware/prototipo-hibrido -e base_esp32
```

Se asume un ESP32 DevKit clásico WROOM, no ESP32-C3/S3 ni WROVER con PSRAM ocupando GPIO16/17. Confirmar la serigrafía de la placa antes de conectar.

Copiar `include/device_config.example.h` a `include/device_config.local.h` y configurar WIFI_SSID, WIFI_PASSWORD, SERVER_URL (`http://IP_DE_LA_COMPUTADORA:8787`, nunca localhost) y DEVICE_KEY (contenido de `.data/device-key.txt`). El archivo local está excluido de Git; no publicar contraseñas reales ni copiarlo al paquete de distribución. La red debe ser de 2,4 GHz y permitir comunicación entre clientes. Cargar con `pio run -d hardware/prototipo-hibrido -e vehicle_esp32 -t upload --upload-port COMx` y análogo para la base. Comprobar el COM correcto antes de cargar.

El vehículo acepta comandos USB a 115200 baudios, terminados en salto de línea: `LINK AUTO` (Wi-Fi y respaldo LoRa), `LINK WIFI` (solo Wi-Fi), `LINK LORA` (solo radio) y `LINK OFFLINE` (sin entregas). El modo es temporal y vuelve al predeterminado al reiniciar. No altera el contador SOS persistente ni genera pulsaciones artificiales. Estos comandos permiten probar cada enlace y un SOS pendiente sin recompilar. Cerrar el monitor de la base antes de iniciar el puente; el monitor del vehículo puede permanecer abierto.

## Ejecutar y demostrar

```sh
npm install
npm run demo
# Otra terminal:
npm run hardware:bridge -- --list
npm run hardware:bridge -- --port COM5
```

Usar el COM de la BASE, no el del vehículo. Cerrar su monitor serie mientras el puente lo utiliza. El receptor entrega líneas JSON al puente; este envía ACK por USB solamente tras aceptación del coordinador, y la base transmite ese ACK por LoRa al vehículo. Si la computadora no recibe el paquete, no hay confirmación de radio falsa.

Si se desenchufa la base USB, volver a conectarla y reiniciar el comando del puente con su COM; esta versión no reconecta automáticamente un puerto USB retirado.

1. Abrir Dashboard y seleccionar un recorrido simulado para mostrar la flota habitual.
2. Encender el vehículo con alimentación USB. Llevar el GPS al exterior/cielo abierto; interiores pueden impedir el primer fix durante varios minutos.
3. Al recibir telemetría aparece el panel **TF-HW01 · Dispositivo real** y su marcador azul en el mapa. Pulsar **Centrar GPS real**. También aparece en el mapa integrado de Expo porque utiliza la misma vista web.
4. Con Wi-Fi disponible la entrega es directa; el panel dice Wi-Fi. Para comprobar el respaldo, establecer `FORCE_LORA=true`, volver a cargar y repetir. También puede desconectarse el vehículo de su Wi-Fi manteniendo la computadora/base funcionando. El panel debe indicar LoRa, RSSI y SNR reales reportados por el receptor.
5. Pulsar SOS. El evento físico aparece en Historial/notificaciones, identificado TF-HW01, separado de los SOS simulados de TF-001.
6. Desconectar la base USB y eliminar el enlace Wi-Fi del vehículo. El LED rojo queda pendiente ante un SOS. Al volver la base, el contador pendiente se entrega y confirma. Los contadores SOS y confirmaciones se conservan en NVS del ESP32 incluso tras reiniciar.

## Comportamiento real y límites

- No se inventa una coordenada cuando falta fix: se transmite null. El mapa conserva la última posición conocida, la identifica como antigua y nunca usa el recorrido simulado para desplazar TF-HW01.
- Un dispositivo sin paquetes por más de 20 s queda sin telemetría. Un fix de más de 15 s queda antiguo; estos tiempos usan reloj real, independientemente de pausa/velocidad del simulador.
- Paquetes cada 5 s. Secuencia y boot id evitan duplicados y paquetes retrasados. SOS se cuenta de forma persistente; no existe almacenamiento del historial completo de posiciones durante cortes. Se reenvía la posición más reciente al recuperar enlace.
- El contador SOS es acumulativo. No borrar NVS para reiniciar una demostración: la placa y el registro del coordinador deben conservar la misma numeración. El coordinador guarda telemetría y registros SOS físicos en `.data/hardware.json`, sin escribirlos a MySQL. Reiniciar el servidor o restablecer la simulación conserva esos incidentes, su confirmación y su resolución. La flota simulada sigue en memoria.
- El panel muestra el dato recibido por el enlace que lo entregó primero. Un HTTP/ACK confirma recepción técnica, no la atención de emergencias.
- Software y compilación se pueden validar sin componentes. Recepción GPS, alcance de radio, consumo y ajuste de caja requieren montaje/pruebas físicas. No se han medido ni se promete cobertura en kilómetros.

## Caja opcional E

Caja 160 x 110 x 40 mm, dos piezas, sin batería ni bandeja. Puertos nominales: USB pasacable 14 x 10; SOS Ø16,4; tres LED Ø5,2; pasamuros SMA posterior Ø6,5. Reservas CAD separadas: DevKit 60 x 32 x 15, GPS con antena 45 x 40 x 15, adaptador de radio 54 x 30 x 18 y mini protoboard con conectores 50 x 36 x 20 mm. Son máximos de diseño, no dimensiones certificadas de artículos de catálogo. Montar con apoyos aislantes y sujeciones; no se presuponen taladros de placas comerciales.

Medir tu pulsador, LED, protoboard y radios antes de imprimir: no se conoce su modelo exacto. Se incluye base sin perforar para adaptarlos. Antena GPS cerámica bajo plástico sin metal encima, antena LoRa fuera de caja. Para la antena de hilo, preferir la base cerrada y perforar un pasacable pequeño con sujeción aislante; el orificio SMA de la base 01 es opcional para una mejora posterior. Si se compra radio IPEX hace falta pigtail compatible para usar el SMA de panel. El pigtail SMA no está presupuestado como compra obligatoria.

Imprimir una base (01 con puertos O 03 cerrada) y una tapa 02, no ambas bases. Base 160 x 110 x 38 mm con fondo en cama y boca arriba; tapa 160 x 110 x 4 mm incluido labio, con cara exterior en cama. Cerrada añade solo 2 mm sobre la base, total 40 mm sin cabezas de tornillos/componentes salientes. STL en mm al 100%; PDF A3 al 100%. PLA para exposición interior, boquilla 0,4, capas 0,20, tres perímetros y relleno 15–20%. Revisar soportes locales en techos de puertos horizontales. Cuatro tornillos M3 x 8 roscan directamente en pilotos ciegos de Ø2,6 mm; probar agarre y par sin forzar. No necesita tuercas ni bandeja. No es una caja para cabina caliente ni una carcasa sellada.

Referencias técnicas: https://github.com/sandeepmistry/arduino-LoRa ; https://github.com/mikalhart/TinyGPSPlus ; https://arduinojson.org/ .

## Verificación de esta entrega

- Firmware `vehicle_esp32`: compilación y generación de BIN correctas; 46.372 bytes de RAM estática y 816.293 bytes de flash de programa.
- Firmware `base_esp8266`: compilación y generación de BIN correctas; 28.664 bytes de RAM estática y 281.359 bytes de flash de programa.
- La variante opcional `base_esp32` comparte código pero no se compiló por separado en esta revisión; la placa receptora elegida es ESP8266.
- Web compila y Expo pasa TypeScript; 13 pruebas automatizadas correctas, incluyendo fix ausente, edad de coordenadas, reenvíos, reinicios y SOS sin duplicados.
- El puente puede enumerar puertos serie en Windows. No había placas conectadas: no se cargó firmware ni se probó recepción GPS/radio, potencia o alcance físico.
- STL reabiertos: mallas cerradas, un cuerpo por pieza, volumen positivo y sin colisiones entre base/tapa y reservas de componentes. No se realizó impresión física.

Diagnóstico GPS: si el monitor informa cero caracteres NMEA, comprobar TX del GPS a GPIO16, GND y baudrate 9600. Si llegan caracteres pero no fix, comprobar antena y cielo abierto. No simular una coordenada para ocultar falta de recepción.

## Prueba física del 08-12-2026: dos ESP32

- Vehículo COM3 y base COM4: ambos identificados como ESP32-D0WD-V3, revisión 3.1. Firmware cargado con verificación de hash; la base ESP32 sustituye al ESP8266 de la configuración inicial.
- Wi-Fi: entrega HTTP confirmada al coordinador de la computadora. Credenciales en `include/device_config.local.h`, excluido de Git. Si cambia la red o IP del servidor, actualizar ese archivo y cargar nuevamente el vehículo.
- LoRa: recepción real en COM4 y ACK recibido en COM3, con RSSI aproximado de -32 a -33 dBm y SNR de 9 a 10,25 dB durante esta prueba de mesa. No constituye medición de alcance.
- GPS: recepción NMEA y coordenadas reales con cuatro satélites. Fix intermitente durante la sesión; mejorar ubicación de antena/cielo abierto antes de una demostración de movimiento.
- SOS: pulsación física durante `LINK OFFLINE`, contador de 3 a 4 y confirmaciones en 3. Tras `LINK LORA`, entrega y confirmaciones en 4. Al reiniciar el vehículo conservó SOS 4 y confirmaciones 4, y volvió a entregar por Wi-Fi en modo automático.
- Corte del puente USB: con LoRa forzado y el puente detenido, las entregas quedaron pendientes; al reabrir el puente volvieron los ACK. No se retiró físicamente el cable USB durante esta comprobación.
- Software: 40 pruebas de la suite principal correctas; compilación web y TypeScript móvil correctos; seis pruebas del comando móvil correctas. Las cuatro pruebas de hardware volvieron a pasar tras ajustar los mensajes del puente.
- La sesión verificó transporte de telemetría y SOS. La visualización de la alarma en un navegador/celular autenticado, el sonido, los LED y las notificaciones push no se observaron directamente en esta prueba.

Al terminar, vehículo en modo automático, coordinador y panel web activos, y puente en COM4. El registro del monitor del vehículo está en `tmp/esp32-vehicle.log`; no contiene credenciales.

### Corrección del registro SOS físico

El indicador «Alertas SOS» cuenta los incidentes sin resolver de todas las unidades, incluido TF-HW01. Ver una alarma apaga el sonido, pero no descuenta el incidente hasta registrar su resolución. Cada incremento del contador físico recibido desde una lectura anterior genera un registro propio, incluso si varias pulsaciones llegaron juntas tras un corte. Las retransmisiones no duplican incidentes.

Los nuevos registros físicos se conservan en `.data/hardware.json` y se restauran en Historial e Incidentes SOS al reiniciar. Los SOS antiguos que ya habían sido confirmados antes de habilitar este archivo no se reconstruyen: la placa conserva el total, pero no sus fechas ni detalles históricos.

### Cambio a IA LAB del 08-12-2026

- Vehículo COM3: configuración local actualizada a `IA LAB` y servidor `http://192.168.110.141:8787`; firmware compilado y cargado con hash verificado. Contraseña y clave del dispositivo permanecen en el archivo local excluido de Git.
- Asociación Wi-Fi confirmada (`WiFi 3`), con IP del vehículo `192.168.110.156`. La conexión HTTP directa al coordinador falla con código `-1`; el coordinador responde correctamente desde la computadora. No se confirmó la causa de la falta de conectividad entre placa y PC.
- Base COM4: conserva su función LoRa por USB, sin configuración Wi-Fi. Puente iniciado y entregas LoRa con ACK comprobadas después de cargar el vehículo. El vehículo queda en modo automático y utiliza este respaldo.
- Se añadieron al monitor USB el código de error HTTP, la IP local y la dirección del servidor para diagnosticar cambios de red. Registro de la comprobación: `tmp/esp32-ia-lab.log`.
