"""Workshop drawing for the optional hybrid enclosure; geometry in mm."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'caja'))
from technical_drawing import Sheet

OUT=Path(__file__).resolve().parents[2]/'artifacts/trackfleet-hibrido-E'
d=Sheet(OUT)
# Reuse only drawing primitives; replace the canvas and title block for revision E.
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
d.pdf=canvas.Canvas(str(OUT/'plano_prototipo_hibrido_E_A3_final.pdf'),pagesize=(420*mm,297*mm))
d.pdf.setTitle('TrackFleet / TF-MEC-005 / Híbrido E')

def frame(page,title):
    d.svg=[]
    d.rect(10,10,400,277)
    d.text(18,278,title,3.5,True)
    d.text(330,278,'COTAS NOMINALES EN mm',2.6)
    d.line(10,272,410,272)
    d.line(10,27,410,27)
    d.text(16,19,'TRACKFLEET / TF-MEC-005 / REV E',3,True)
    d.text(16,13,'05-12-2026 / Carcasa de presentación / verificar componentes adquiridos',2.4)
    d.text(290,18,f'A3 / vistas 1:1 salvo detalle / Hoja {page} de 2',2.7)

frame(1,'CAJA DEL VEHÍCULO / GPS + LoRa + SOS')
x,y=22,145
d.rect(x,y,160,110,4);d.rect(x+2,y+2,156,106,2)
for px,py in [(5,5),(155,5),(5,105),(155,105)]:
    d.circle(x+px,y+py,6.8);d.circle(x+px,y+py,2.6)
for px,py,a,b,label in [(10,8,60,32,'ESP32'),(75,12,45,40,'GPS + antena'),(75,65,54,30,'Radio / adaptador'),(10,55,50,36,'Protoboard')]:
    d.rect(x+px,y+py,a,b,hidden=True)
    d.text(x+px+a/2,y+py+b/2,label,2.6,align='center')
d.rect(x+131,y+2,18,30,hidden=True)
d.text(x+140,y+17,'SOS',2.4,align='center')
d.horizontal(x,x+160,y+110,264,'160')
d.vertical(y,y+110,x+160,192,'110')
d.text(102,137,'PLANTA / RESERVAS DE COMPONENTES',2.8,True,'center')
for baseline,rear in [(81,False),(32,True)]:
    d.rect(22,baseline,160,40,1);d.line(22,baseline+38,182,baseline+38)
    if rear:d.circle(152,baseline+26,6.5)
    else:
        d.rect(35,baseline+7,14,10)
        for px in [55,70,85]:d.circle(22+px,baseline+26,5.2)
        d.circle(162,baseline+26,16.4)
    d.vertical(baseline,baseline+40,182,192,'40')
    d.text(24,baseline+3,'POSTERIOR / x desde el origen frontal' if rear else 'FRENTE / USB, 3 LED y SOS',2.3)
d.text(215,261,'PUERTOS / ORIGEN FRONTAL IZQUIERDO',2.9,True)
d.table(215,257,[65,33,33,57],[['Elemento','x','z','Abertura'],['USB pasacable','20','12','14 x 10'],['LED GPS / LoRa / SOS','55 / 70 / 85','26','Ø5,2'],['Pulsador SOS','140','26','Ø16,4'],['Paso antena / SMA opcional','130','26','Ø6,5']])
d.text(215,216,'PARED / TAPA / FIJACIÓN',2.9,True)
d.table(215,212,[65,123],[['Elemento','Medida nominal'],['Pared y fondo','2'],['Base / tapa exterior','38 / 2'],['Labio de tapa','Espesor 1,2; alto 2; juego 0,3 por lado'],['Cierre','4 M3 x 8, cabeza exterior; piloto Ø2,6'],['Pilares Ø6,8','(5;5), (155;5), (5;105), (155;105)'],['Pilotos ciegos','De z=38 hasta 31,5'],['Tapa','160 x 110 x 4 incluido labio; 4 x Ø3,4']])
d.text(215,151,'RESERVAS / NO SON HUELLAS DE FABRICACIÓN',2.9,True)
d.table(215,147,[67,121],[['Componente','Envolvente y origen (x,y,z)'],['ESP32 DevKit','60 x 32 x 15; (10,8,4)'],['GPS y antena cerámica','45 x 40 x 15; (75,12,4)'],['Radio / adaptador','54 x 30 x 18; (75,65,4)'],['Protoboard / conectores','50 x 36 x 20; (10,55,4)'],['Cuerpo SOS interior','18 x 30 x 18; (131,2,17)']])
for i,note in enumerate(['Plano de caja del vehículo; la base USB receptora va fuera.',
                          'Sin batería, PCB personalizada ni bandeja. Fijación aislante.',
                          'Pulsador panel16 y LED5 confirmados; imprimir base y tapa.',
                          'Impresión PLA de mesa: 0,20; 3 perímetros; relleno 15–20%.',
                          'STL al 100% en mm; PDF A3 sin ajustar a página.',
                          'La impresión NO forma parte del subtotal de Bs 362–392.']):
    d.text(215,99-i*7,note,2.6)
d.finish(1)

frame(2,'TAPA Y ENLACE DEL PROTOTIPO / CONEXIONES')
d.rect(22,145,160,110,4)
d.rect(24.3,147.3,155.4,105.4,2,True)
d.rect(25.5,148.5,153,103,2,True)
for px,py in [(5,5),(155,5),(5,105),(155,105)]:d.circle(22+px,145+py,3.4)
d.horizontal(22,182,255,264,'160');d.vertical(145,255,182,192,'110')
d.text(102,137,'TAPA / EXTERIOR / ESPESOR 2',2.8,True,'center')
d.text(22,126,'Labio hacia arriba al imprimir; invertir al montar.',2.6)
d.text(22,116,'Pilotos para roscado directo en plástico; ensayar par y agarre.',2.6)
d.text(22,103,'ENLACE REAL DE LA PRESENTACIÓN',3,True)
for i,line in enumerate(['NEO-6M → ESP32 → Wi-Fi → Computadora',
                         '                       └ RFM95 ~~~ RFM95 → ESP8266 → USB',
                         'USB → puente Node → coordinador → mapa web / Expo',
                         'SOS: GPIO27 a GND. Datos de GPS reales; LTE simulado.',
                         'LoRa punto a punto, 915 MHz, SF7, BW125, CRC, 10 dBm.',
                         'GND común. Radio a 3,3 V; antenas antes de transmitir.',
                         'GPS al exterior; sin fix no se dibuja una posición ficticia.']):
    d.text(22,95-i*7,line,2.6)
d.text(215,261,'SPI DEL RADIO / DOS PLACAS',2.9,True)
d.table(215,257,[48,70,70],[['RFM95','Vehículo ESP32','Base ESP8266'],['SCK','18','D5 / GPIO14'],['MISO','19','D6 / GPIO12'],['MOSI','23','D7 / GPIO13'],['NSS','5','D1 / GPIO5'],['RESET','14','D0 / GPIO16'],['DIO0','4','D2 / GPIO4'],['VCC / GND','3,3 V / GND','3,3 V / GND']])
d.text(215,190,'VEHÍCULO / ENTRADAS E INDICADORES',2.9,True)
d.table(215,186,[66,122],[['Señal','ESP32'],['TX del GPS','GPIO16 / RX2, NMEA 9600'],['RX del GPS','GPIO17 opcional'],['SOS normalmente abierto','GPIO27 a GND, INPUT_PULLUP'],['LED verde / ámbar / rojo','GPIO25 / 26 / 33, cada uno con 1 kohm'],['Alimentación','USB 5 V; señales siempre a 3,3 V']])
d.text(215,137,'AJUSTES Y COMPROBACIONES',2.9,True)
for i,note in enumerate(['Usar firmware de hardware/prototipo-hibrido, no Demo D.',
                          'Base ESP8266 por USB; cerrar monitor serie al usar puente.',
                          'ACK de radio solo tras aceptación por el coordinador.',
                          'FORCE_LORA=true permite demostrar el respaldo.',
                          'No se han probado físicamente radio, GPS ni montaje.',
                          'Los máximos CAD incluyen conectores; medir antes de imprimir.']):d.text(215,128-i*7,note,2.6)
d.line(230,51,330,51)
for a in [230,280,330]:d.line(a,49,a,53)
d.text(280,56,'CONTROL DE ESCALA 100 mm',2.5,align='center')
d.finish(2)
d.pdf.save()
# Sheet writes generic SVG page names; this directory contains only revision E.
(OUT/'plano_taller_rev_C_A3.pdf').unlink(missing_ok=True)
print('Plano E: dos hojas A3')
