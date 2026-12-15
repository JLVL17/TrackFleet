# TrackFleet: prototipo de presentación, presupuesto máximo Bs 400

> Revisión histórica Demo D. Para el prototipo solicitado con GPS y LoRa reales, usar [PROTOTIPO_HIBRIDO.md](PROTOTIPO_HIBRIDO.md), que aprovecha el material ya disponible. No comprar ambas listas.

Esta revisión sustituye la lista industrial Rev C para la presentación. Se conserva el software web/Expo existente. El montaje es de mesa: alimentación USB de 5 V, ESP32 comercial y SOS físico por Wi-Fi. GPS, recorrido, LTE, LoRa y desconexiones se representan mediante el simulador. No se incorpora una radio LoRa ni un módem celular.

## Compra mínima

Importes para una unidad, en bolivianos. Precios consultados el 05-12-2026. Las reservas no son cotizaciones de tienda; confirmar existencias y medidas antes de comprar.

| Cantidad | Compra | Precio/reserva Bs | Referencia |
| --- | --- | ---: | --- |
| 1 | ESP32 DevKit V3, 30 pines, CP2102 | 85 | EC Robotics; placa anunciada de 55 x 28 mm |
| 1 | Mini protoboard de 170 puntos, sin shield | 7 | Ardunel, referencia PRO-07/PRO-08; aproximadamente 48,5 x 35 mm |
| 1 | Pulsador de panel rojo de 16 mm, normalmente abierto, NO enclavable | 15–30 | Reserva, pedir en electrónica local; verificar cuerpo interior <=18 x 30 mm y rosca para pared de 2 mm |
| 3 | LED de 5 mm: verde, ámbar y rojo | 1–3 | Reserva; Ardunel publica LED normal de 5 mm a Bs 0,25/unidad |
| 3 | Resistencias de 1 kohm, 1/4 o 1/2 W | 1–2 | Reserva; una en serie por LED |
| 1 lote | 12–20 jumpers, incluyendo hembra para ESP32 | 10–18 | Reserva; confirmar conectores |
| 1 | Cable USB de DATOS compatible con el conector de la placa | 10–15 | Reserva; reutilizar si ya existe |
| 1 juego | 4 tornillos M3 x 8 | 5–10 | Reserva en tornillería |
| 1 juego | Cinta doble cara, bridas y apoyos aislantes | 5–10 | Reserva |
| 2 piezas | Caja Demo D, base y tapa, impresión PLA de mesa | 60–100 | Reserva; cotizar los STL, no hay precio confirmado de taller |
| | **Total previsto** | **199–280** | **Margen restante hasta Bs 400: 120–201** |

Se utiliza la computadora y su puerto USB existentes. Si se compra fuente USB o power bank, cotizarlo aparte dentro del margen. La versión mínima no requiere batería LiPo, BMS, TP4056, reguladores de potencia, microSD, antenas ni PCB a medida. No comprar la batería Soldered que figuraba solamente como referencia dimensional. No mezclar esta lista con la Rev C.

No recomiendo gastar el margen en una sola radio LoRa: una demostración independiente de radio necesita también otro nodo/receptor. Primero conviene presentar el flujo completo por Wi-Fi. Un GPS se puede añadir después, con su integración y montaje revisados; no está incluido ni soportado por este firmware mínimo.

## Proveedores

- EC Robotics, Uruguay Nº260 entre Esteban Arce y 25 de Mayo, Cochabamba. WhatsApp 62452460. ESP32: https://ecrobotics.com.bo/producto/esp32-v3-30-pines/
- Ardunel, consultar sucursal Cochabamba o Quillacollo desde https://ardunel.com.bo/t-cochabamba/ . Catálogo local de mini protoboards: https://cochabamba.ardunel.com.bo/2-inicio?page=11 . LED/resistencias: https://cochabamba.ardunel.com.bo/2-inicio . Confirmar dirección y stock con la sucursal.
- SAWERS, Sucre Nº867 entre Oquendo y 16 de Julio, primer piso. Celular 65486014. Consultar cotización de impresión, sin asumir que su precio será el estimado: https://descargas.sawers.com.bo/Modulos_RF_LORA.pdf

## Caja Demo D

120 x 80 x 32 mm cerrada. Base 30 mm, tapa exterior 2 mm, paredes/fondo 2 mm, esquinas R4. Dos piezas, sin bandeja ni batería; menor volumen que la Rev C. Labio de centrado con 0,3 mm por lado. El pulsador requiere orificio de 16,4 mm, LED 5,2 mm y salida de cable USB 14 x 10 mm. El USB sale mediante cable flexible, no es un alojamiento de precisión del conector soldado a la placa. Los componentes se sujetan con cinta/apoyos aislantes; no hay taladros de DevKit asumidos.

Espacios previstos: ESP32 hasta 60 x 32 x 15 mm (x=10..70, y=8..40, z=4..19); mini protoboard hasta 50 x 36 x 12 mm (x=60..110, y=40..76, z=3..15). Medir las placas compradas. No apoyar contactos desnudos sobre tornillos ni forzar el cierre. El cuerpo del pulsador ocupa el frente derecho y puede sobresalir exteriormente.

Imprimir base con boca arriba y tapa con exterior en cama, mm al 100%. Boquilla 0,4, capa 0,20, tres perímetros, relleno 15–20%. Los agujeros horizontales pueden requerir soporte local y desbarbado. PLA solamente para presentación interior; no para dejar en un vehículo caliente. Cuatro M3 x 8 atraviesan la tapa y roscan directamente en pilotos ciegos de 2,6 mm de los pilares. Probar agarre y par sin forzar. Cabezas exteriores; no reutilizar tornillería Rev C.

## Conexión y demostración

1. Conectar cada LED: GPIO -> resistencia de 1 kohm -> ánodo; cátodo -> GND. Verde GPIO25, ámbar GPIO26 y rojo GPIO33. Pulsador NO entre GPIO27 y GND, sin aplicar 5 V a ningún GPIO.
2. Abrir `hardware/prototipo-demo/TrackFleetDemo/TrackFleetDemo.ino` en Arduino IDE con soporte ESP32 de Espressif. Elegir la placa correspondiente. Cambiar SSID, contraseña e IP de la computadora en SERVER_URL; no poner localhost. No guardar credenciales reales en una copia compartida.
3. Iniciar `npm run demo` en la computadora. Conectar ESP32 y computadora a la misma red Wi-Fi de 2,4 GHz con comunicación entre dispositivos. Acceder desde otro dispositivo a `http://IP_COMPUTADORA:8787/health` para comprobar conectividad. Si Windows solicita acceso, revisar la red privada del proceso Node; no desactivar el firewall.
4. Compilar y cargar mediante cable de datos. El firmware usa WiFi/HTTPClient del soporte ESP32; no requiere bibliotecas adicionales. Su compilación con toolchain Arduino y la prueba física quedan pendientes si no hay placa/herramientas disponibles.
5. En el laboratorio `/simulacion`, restablecer una sesión limpia y seleccionar TF-001. Pulsar el SOS físico: se envía el comando existente `/api/command`, y el sistema registra la alerta según el estado simulado del camión. Si el camión está Offline, la simulación retiene su reporte hasta reconectar.
6. Verde significa SOLO Wi-Fi asociado. Ámbar parpadeando significa comando esperando HTTP 200; no significa enlace LoRa. Rojo indica pulsación local y queda encendido hasta reiniciar la placa; no refleja la resolución remota del incidente. Atender el SOS y reanudar desde el panel como antes.

La única cola del ESP32 es un SOS pendiente en RAM: reintenta cada 2,5 s cuando vuelve Wi-Fi y se pierde al cortar alimentación. Un HTTP 200 confirma recepción por el coordinador, no envío a servicios de emergencia. No se ha añadido una integración de telemetría GPS real. El hardware y el escenario simulado son capas distintas y deben explicarse así durante la exposición.

Referencia de API Arduino: https://github.com/espressif/arduino-esp32/tree/master/libraries/HTTPClient/examples .
