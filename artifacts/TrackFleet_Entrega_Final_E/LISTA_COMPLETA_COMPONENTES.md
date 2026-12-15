# TrackFleet E — Lista completa para un vehículo y una base USB

Carcasa cerrada 160 × 110 × 40 mm. Pulsador panel16 y LED5 confirmados por el usuario. Placas y cableado de las imágenes son representativos; sus dimensiones de fabricante deben verificarse antes del montaje.

| Cantidad | Componente | Modelo / dimensiones | Ubicación | Estado |
|---|---|---|---|---|
| 1 | ESP32 DevKit clásico | ESP32-WROOM, 30/38 pines. Referencia visual 55 x 28 mm; reserva CAD 60 x 32 x 15. | Vehículo | Ya tienes. Confirmar que no sea C3/S3/WROVER con otros pines. |
| 1 | GPS en placa | NEO-6M UART, NMEA 9600. Placa y cable variables; reserva TOTAL 45 x 40 x 15 mm. | Vehículo | Comprar. Debe incluir antena cerámica o comprarla con conector compatible. |
| 1 | Antena GPS cerámica | Patch de referencia aprox. 25 x 25 x 4 mm, con cable según kit. | Vehículo | Normalmente incluida con el GPS; NO comprar dos veces. Bajo plástico sin metal encima. |
| 2 | Radios LoRa | RFM95W / SX1276 de 915 MHz, SPI, 3,3 V. Módulo desnudo 16 x 16 mm. | Uno por nodo | Comprar dos. No sustituir por E220/SX1262 ni variante 433 MHz en este firmware. |
| 2 | Adaptación de radio | Adaptador RFM95 a paso 2,54 mm o cableado soldado. Reserva de placa del vehículo 54 x 30 x 18 mm. | Uno por nodo | Comprar/preparar. El módulo de 16 mm no se supone enchufable directamente en protoboard. |
| 2 | Antenas LoRa de hilo | Hilo conductor recto, longitud inicial 78–82 mm para 915 MHz; ajustar al montaje. | Una por nodo | Preparar y soldar a ANT. Sin conector SMA/IPEX obligatorio. No es una antena RF caracterizada. |
| 1 | Placa receptora USB | ESP8266 NodeMCU CH340 o CP2102; referencia visual aprox. 58 x 31 mm. | Base externa | Comprar. Incluye conversor USB-serie; no comprar otro CP2102 separado. |
| 1 | Pulsador SOS | Normalmente abierto, momentáneo, panel 16 mm; perforación STL Ø16,4. | Frente vehículo | Ya tienes; medida confirmada por el usuario. Reserva del cuerpo interior 18 x 30 x 18 mm. |
| 3 | LED indicadores | LED desnudos de Ø5 mm: verde GPS, ámbar LoRa y rojo SOS; perforaciones Ø5,2. | Frente vehículo | Ya tienes; comprobar que haya tres. No se presupone un portaled de mayor diámetro. |
| 3 | Resistencias LED | 1 kohm, 1/4 W o 1/2 W; una en serie por LED. | Vehículo | Verificar stock o comprar. No conectar LED directamente al GPIO. |
| 1 | Mini protoboard | 170 puntos, aprox. 48,5 x 35 mm; reserva con conectores 50 x 36 x 20. | Vehículo | Ya tienes protoboard: verificar que sea mini. Una de 830 puntos no cabe en esta distribución; mini adicional aprox. Bs 7 si hace falta. |
| 2 | Condensadores de reserva | 100 uF, tensión nominal >=10 V, electrolíticos; referencia Ø6,3 x 11 mm. | Uno por radio | Comprar si faltan. Entre 3V3 y GND cerca del radio, respetando polaridad. Usar versión de bajo perfil. |
| 3 | Condensadores cerámicos | 100 nF, >=16 V, referencia paso 2,54/5,08 mm. | 2 radios + GPS | Comprar si faltan. Desacoplos próximos a alimentación; pueden duplicar los ya incluidos en placas. |
| 30–40 | Jumpers y cable de conexión | Mezcla macho-macho, macho-hembra y hembra-hembra, según los headers. | Ambos nodos | Ya tienes; revisar cantidad/tipos. Mantener SPI corto, preferiblemente <=10 cm. |
| 2 juegos | Headers / terminales | Pines paso 2,54 mm para adaptadores; conexión al radio de paso propio según placa. | Ambos radios | Pueden venir con los adaptadores; incluirlos al cotizar, no contarlos como dos compras si ya vienen. |
| 2 | Cables USB de datos | Conector según cada placa (micro-USB o USB-C), tipo A al PC si corresponde. | Uno por MCU | Reutilizar o prestar. Sirven para programar; el de base también transporta los datos. |
| 1 | Fuente USB del vehículo | 5 V regulados, capacidad recomendada >=1 A; USB del PC o cargador existente. | Fuera de caja | Reutilizar/prestar. No se confirmó que tengas cargador. No conectar el montaje a 12/24 V. |
| 1 | Soporte aislante de la base | Placa plástica/soporte reutilizado, referencia visual 86 x 80 mm. | Base externa | Reutilizar. No es una tercera pieza que deba imprimirse obligatoriamente. |
| 12 aprox. | Apoyos aislantes | Tacos/almohadillas no conductores de 4–6 mm, o fijación equivalente según placas. | Placas vehículo | Evitar soldaduras contra el fondo. Sujeción sin perforaciones de PCB asumidas; ajustar con piezas reales. |
| 1 lote | Cinta doble cara / fijación | Cinta de espuma o adhesivo desmontable para placas y protoboard. | Ambos nodos | Reutilizar/comprar. No cubrir antena GPS ni componentes calientes. |
| 6 aprox. | Bridas pequeñas | Ancho 2–2,5 mm; longitud 80–100 mm. | Ambos nodos | Sujeción de cables y alivio de tracción; no comprimir placas ni cable RF. |
| 20–30 cm | Termorretráctil / aislante | Tubos para soldaduras y pasos de cable, diámetros según conductor. | Ambos nodos | Proteger uniones. Sin cobre desnudo junto a tornillos. |
| 1 | Protección de salida de antena | Pasacable/aislante o fijación de silicona para orificio posterior Ø6,5. | Posterior vehículo | El diámetro es una abertura de paso; no obliga a comprar un SMA. Sujetar el hilo sin cortarlo ni dejarlo suelto. |
| 4 | Tornillos de cierre | M3 x 8 mm, cabeza exterior, preferiblemente pan de Ø<=6 mm. | Caja vehículo | Comprar si faltan. Rosca directa en pilotos Ø2,6; sin tuercas ni insertos. No forzar el plástico. |
| 1 | Base impresa final | 160 x 110 x 38 mm, paredes/fondo 2 mm; puertos para pulsador16 y LED5. | Caja vehículo | 01_BASE_TRACKFLEET_E.stl. Imprimir una unidad, boca arriba. |
| 1 | Tapa impresa final | 160 x 110 x 4 mm incluido labio; agrega 2 mm al cerrar. | Caja vehículo | 02_TAPA_TRACKFLEET_E.stl. Imprimir una unidad, exterior hacia cama. |
| 1 | Computadora con USB | Equipo que ejecuta TrackFleet y puente de puerto COM. | Equipo externo | Existente; no va dentro de la caja y no está incluido en el costo de electrónica. |
| 1 | Red Wi-Fi de 2,4 GHz | Router o hotspot con comunicación local entre clientes. | Equipo externo | Reutilizar. Solo para el enlace principal Wi-Fi; la base LoRa funciona por USB. |
| 1 opcional | Teléfono con Expo Go | Teléfono del conductor para mostrar el sistema móvil. | Equipo externo | Existente/prestado; no es necesario para que el radio envíe coordenadas al PC. |

## Opcionales, no incluidos en la compra mínima

| Cantidad | Componente | Modelo | Ubicación | Estado |
|---|---|---|---|---|
| 0–2 | Regulador externo 3,3 V | Solo si la salida 3V3 de cada placa no sostiene la carga; >=500 mA y desacoplos. | Según pruebas | No comprar ni añadir por defecto. Si es necesario, cotizar y revisar la conexión de alimentación. |
| 0–1 | Power bank USB | 5 V regulados para mover el vehículo sin cable de pared; dimensiones no reservadas en caja. | Externo | El usuario no tiene uno. Prestar o cotizar aparte; no es requisito de la prueba de mesa. |
| 0–2 juegos | Antena comercial y pigtail | 915 MHz 50 ohm + conector compatible con ANT/placa adquirida. | Mejora posterior | Alternativa a hilo, no compra simultánea obligatoria; añade costo y exige adaptar mecánica/conector. |

## Herramientas y consumibles fuera de la caja

Cautín de punta fina, estaño y flux, pinza/alicate y pelacables, multímetro, destornillador compatible con los M3, lima fina para desbarbar. Prestar si no se tienen; no están incluidos en la estimación de electrónica. Los radios desnudos y antenas de hilo requieren soldadura.

## Presupuesto y alcance

Referencia de la revisión anterior: compras nuevas Bs 362–392, reutilizando el material disponible. Si tu protoboard no es mini170, reservar aproximadamente Bs 7 adicionales y revisar el margen. Impresión estimada Bs 70–110 aparte; no hay cotización de taller. Mano de obra, herramientas, cargador/cables faltantes y opcionales no se suponen gratuitos. Confirmar stock y precio al comprar.

Esta versión no requiere SIM, módem LTE, batería LiPo, BMS, TP4056, microSD ni PCB personalizada. LTE sigue simulado. GPS, LoRa punto a punto y SOS tienen firmware implementado; faltan pruebas físicas. La segunda radio y el ESP8266 quedan fuera de la caja del vehículo.

Referencias de compra: SAWERS Cochabamba (Sucre867, 65486014), https://descargas.sawers.com.bo/Modulos_RF_LORA.pdf ; GPS EC Robotics (Uruguay260, 62452460), https://ecrobotics.com.bo/producto/modulo-gnss-neo6m/ ; catálogo ESP8266 https://descargas.sawers.com.bo/IOT_Telemetria_RF.pdf . Precios de referencia consultados en la revisión del 05-12-2026, sujetos a confirmación.

Las imágenes no describen cada pin. Para cablear, usar GUIA_MONTAJE_Y_COMPRAS.md y las tablas del plano. Verde=fix GPS, ámbar=última entrega LoRa confirmada y rojo=SOS pendiente de recepción; no son indicadores de LTE real.