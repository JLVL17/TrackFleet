"""Integration inventory; intentionally not a fabrication BOM for an unrouted PCB."""
from pathlib import Path
import csv
import shutil
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'artifacts' / 'trackfleet-final-rev-c'
# quantity, item, model, dimensions/envelope, integration status, manufacturer source
ROWS = [
('1','Controlador','ESP32-WROOM-32E','18 x 25,5 x 3,1 mm','Módulo SMD; no corresponde a una placa DevKit','https://documentation.espressif.com/esp32-wroom-32e_esp32-wroom-32ue_datasheet_en.pdf'),
('1','GNSS','u-blox NEO-M8N','12,2 x 16 x 2,4 mm','Módulo SMD; antena externa','https://www.u-blox.com/en/product/neo-m8-series?legacy=Legacy'),
('1','Módem LTE','SIMCom SIM7600G-H','30 x 30 x 2,9 mm','Módulo SMD; alimentación y picos por validar en PCB','https://www.simcom.com/product/SIM7600X-H.html'),
('1','Radio LoRa','HopeRF RFM95W-915S2','16 x 16 mm; reservar 3 mm de alto','Variante 915 MHz; no es una placa adaptadora','https://www.hoperf.com/uploads/RFM95W-V2.0_1695351437.pdf'),
('1','Adaptador lógico','TI TXS0102DCU','VSSOP-8; cuerpo 2 x 2,3 mm; ancho con patas aprox. 3,1 mm','Traducción UART según esquema y alimentación del módem','https://www.ti.com/product/TXS0102'),
('1','Zócalo microSD','Molex 1040310811','11,95 x 11,4 x 1,42 mm','Propuesta SMD; acceso abriendo tapa','https://www.molex.com/content/dam/molex/molex-dot-com/en_us/pdf/datasheets/987652-0671.pdf?inline='),
('1','Tarjeta de registro','microSD industrial; marca/capacidad pendientes','15 x 11 x 1 mm','Seleccionar capacidad, temperatura y resistencia a escrituras',''),
('1','Zócalo micro-SIM','Molex 788000001','13,85 x 16,96 x 1,50 mm','Propuesta; verificar huella con plano del fabricante','https://www.molex.com/content/dam/molex/molex-dot-com/en_us/pdf/datasheets/987652-0671.pdf?inline='),
('1','SIM de datos','micro-SIM del operador','15 x 12 x 0,76 mm','Acceso interno; operador por definir',''),
('1','Convertidor principal','TI LM76003-Q1','WQFN-30, 6 x 4 mm','12/24 V a 5 V; requiere inductor y pasivos calculados','https://www.ti.com/product/LM76003-Q1'),
('2','Control de alimentación','Analog Devices LTC4412','TSOT-23; envolvente aprox. 2,9 x 2,8 x 1 mm','Requiere MOSFET externos; comprobar conexión de power-path','https://www.analog.com/media/en/technical-documentation/data-sheets/ltc4412.pdf'),
('1','Cargador de batería','TP4056 con entrada NTC','SOP-8 con pad térmico; verificar fabricante y huella','500 mA propuestos, RPROG 2,4 kohm; disipación por validar',''),
('1','Elevador de respaldo','TI TPS61088','VQFN-20, 4,5 x 3,5 mm','1S a 5 V; dimensionar corriente, inductor y temperatura','https://www.ti.com/lit/ds/symlink/tps61088.pdf'),
('1','Regulador de lógica','Propuesta TI TLV62569DBV','SOT-23-5; envolvente aprox. 2,9 x 2,8 mm','3,3 V; sustitución pendiente de revisión eléctrica','https://www.ti.com/product/TLV62569'),
('1','Regulador LTE','Propuesta TI TPS62130','VQFN-16, 3 x 3 mm','3,8 V / 3 A objetivo; comprobar picos y diseño térmico','https://www.ti.com/product/TPS62130'),
('1','Batería de respaldo','LiPo 1S 3,7 V, 5000 mAh, >=3C; modelo pendiente','Envolvente máxima TOTAL 80 x 60 x 12 mm','Debe incluir PCM/aislante dentro de esa envolvente; no hay modelo aprobado',''),
('1','Protección de batería','PCM/BMS 1S >=8 A; modelo pendiente','Dentro de la envolvente de batería; tamaño pendiente','No comprar una BMS 3S ni asumir corriente por el tamaño',''),
('1','Referencia de tamaño de batería','Soldered 333288 / 105575','Ficha comercial 75 x 55 x 10 mm','SOLO referencia mecánica: documentación indica 1C; NO cumple >=3C','https://docs.soldered.com/li-ion-battery/hardware/'),
('1','Fusible de entrada','3 A + portafusible en línea; modelo pendiente','Ubicación externa en cable de alimentación','Valor del esquema; dimensionar ante transitorios e inrush',''),
('1','Supresor de transitorios','SMCJ33A unidireccional','Encapsulado SMC / DO-214AB','Propuesto en esquema; verificar coordinación con fusible y tensión',''),
('>=3','MOSFET de protección/power-path','Canal P, referencias pendientes','SMD; reserva en PCB, sin modelo dimensional confirmado','Uno de inversión y dos asociados a LTC4412 según esquema final',''),
('1','Transistor de PWRKEY','NPN; referencia pendiente','SOT-23 propuesto','Valor de resistencias y lógica según módem',''),
('1','Reserva local LTE','Condensador 1000 uF; tensión y serie pendientes','No hay diámetro/alto aprobado; usar versión de bajo perfil','Comprobar ESR, polaridad, corriente y holgura con tapa',''),
('4','Indicadores','LED difuso T-1 de 3 mm: LTE/LoRa/GNSS/SOS','Cuerpo Ø3; agujeros CAD Ø3,2 mm','Colores verde, ámbar, azul y rojo; fijación aislada',''),
('4','Resistencias LED','1 kohm, encapsulado a definir','0603 propuesto: 1,6 x 0,8 mm','Valores del esquema, confirmar brillo y corriente',''),
('Según PCB','Pull-ups / control','10 kohm; valores finales según conexiones','0603 propuesto: 1,6 x 0,8 mm','Cantidad pendiente de esquema eléctrico completo',''),
('2','Divisor ADC','100 kohm','0603 propuesto: 1,6 x 0,8 mm','Comprobar rango ADC y tolerancia',''),
('2 mín.','Filtro ADC / antirrebote','100 nF','0603 propuesto: 1,6 x 0,8 mm','Además hacen falta desacoplos por cada IC',''),
('Según cálculo','Pasivos de potencia y desacoplos','Inductores, resistencias, cerámicos y electrolíticos','Dimensiones y cantidades pendientes del diseño PCB','No existe todavía una BOM de fabricación electrónica cerrada',''),
('1','Pulsador SOS','Adafruit 1503, normalmente abierto, panel 16 mm','Envolvente publicada 18,06 x 18 x 29,4 mm; hueco CAD Ø16,4','Centrado x=25, z=30,5; botón sobresale de la caja','https://www.adafruit.com/product/1503'),
('1','Entrada de cable','LAPP SKINTOP ST-M12 x 1,5, rosca corta','Rosca M12 x 1,5; orificio CAD Ø12,4; cable 3,5–7 mm','Elegir versión con rosca útil suficiente para pared 3 mm y contratuerca','https://lapplatinamerica.lappgroup.com/fileadmin/DAM/Global_Media_Folder/service/downloadcenter/catalogues/Food_and_Beverage_2017_EN.pdf'),
('3','Pasamuros de antena','SMA hembra estándar 50 ohm + pigtail U.FL; modelo pendiente','Rosca nominal 1/4-36; agujero Ø6,5; cable aprox. 100 mm','No RP-SMA; verificar tuerca, rosca útil y conectores de cada módulo',''),
('1 c/u','Antenas EXTERNAS','LTE multibanda, GNSS activa compatible, LoRa 915 MHz','Tamaños y modelos pendientes; no se alojan dentro de la caja','Separación, polarización y ganancia se validan en vehículo',''),
('1','Placa portadora personalizada','TrackFleet: referencia mecánica, sin Gerbers','144 x 94 x 1,6 mm; cara inferior z=20','No representa una PCB ya diseñada ni un conjunto de placas DevKit',''),
('1 juego','Fijación aislante de PCB','Separadores bajos o apoyos + bridas; selección pendiente','Bandeja 136 x 86; ranuras 12 x 3 mm','PCB sobresale 4 mm por lado; revisar soldaduras y tornillos',''),
('4','Cierre de tapa','M3 x 10, cabeza baja','Cabeza Ø<=6 mm, alto <=1,8 mm','Piloto ciego Ø2,6; ensayar roscado directo en plástico',''),
('4','Fijación bandeja','M3 x 8, avellanado 90°','Cabeza Ø<=6 mm, al ras','Piloto ciego Ø2,6; avellanado CAD Ø6,4 x 1,5',''),
('1 juego','Cables, conectores y aislamiento','Conectores de potencia y batería según corriente real','Sin modelo definitivo; aislante incluido en reserva de batería','Sujeción de batería sin compresión; alivio de tracción',''),
('1+1+1','Piezas impresas','Base, tapa y bandeja Rev C','160 x 110 x 42; 160 x 110 x 6; 136 x 86 x 2,4 mm','Conjunto cerrado 160 x 110 x 45 mm sin periféricos salientes',''),
]

def generate():
    with (OUT / 'componentes_modelos_medidas.csv').open('w', newline='', encoding='utf-8-sig') as file:
        writer = csv.writer(file, delimiter=';')
        writer.writerow(['Cantidad','Componente','Modelo','Dimensiones / reserva','Estado / integración','Fuente primaria'])
        writer.writerows(ROWS)
    pdfmetrics.registerFont(TTFont('Inventory', 'C:/Windows/Fonts/arial.ttf'))
    pdfmetrics.registerFont(TTFont('InventoryBold', 'C:/Windows/Fonts/arialbd.ttf'))
    styles = getSampleStyleSheet()
    for style in styles.byName.values():
        style.fontName = 'Inventory'
    styles['Title'].fontName = 'InventoryBold'
    styles['Normal'].fontSize = 8
    styles['Normal'].leading = 11
    document = SimpleDocTemplate(str(OUT / 'componentes_y_montaje.pdf'), pagesize=(297*mm,210*mm), rightMargin=13*mm,leftMargin=13*mm,topMargin=13*mm,bottomMargin=14*mm)
    story = [Paragraph('TrackFleet / Inventario de integración / Rev C', styles['Title']),
             Paragraph('Caja nominal 160 × 110 × 45 mm. Este inventario distingue módulos SMD, periféricos y piezas pendientes. Las dimensiones de módulos NO son las de una placa de desarrollo. El diseño de PCB, su BOM de fabricación y los ensayos eléctricos todavía no están cerrados.', styles['Normal']), Spacer(1,4*mm)]
    table_rows = [[Paragraph(escape(t),styles['Normal']) for t in ['Cant.','Componente / modelo','Dimensiones','Integración / fuente']]]
    for qty,item,model,size,status,url in ROWS:
        source = f'<br/><link href="{escape(url)}" color="#265e80">Ficha del fabricante</link>' if url else ''
        table_rows.append([Paragraph(escape(t),styles['Normal']) for t in [qty,item+' — '+model,size]] + [Paragraph(escape(status)+source,styles['Normal'])])
    table = Table(table_rows,colWidths=[15*mm,80*mm,73*mm,103*mm],repeatRows=1,hAlign='LEFT')
    table.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('BACKGROUND',(0,0),(-1,0),colors.HexColor('#e4e9ed')),('GRID',(0,0),(-1,-1),.3,colors.HexColor('#a2aab1')),('LEFTPADDING',(0,0),(-1,-1),5),('RIGHTPADDING',(0,0),(-1,-1),5),('TOPPADDING',(0,0),(-1,-1),5),('BOTTOMPADDING',(0,0),(-1,-1),5)]))
    story.append(table)
    def footer(c,doc):
        c.setFont('Inventory',8)
        c.drawString(13*mm,8*mm,'TF-MEC-003 / 05-12-2026 / Revisar selección real antes del montaje electrónico')
        c.drawRightString(284*mm,8*mm,str(doc.page))
    document.build(story,onFirstPage=footer,onLaterPages=footer)
    shutil.copy(ROOT/'hardware/caja/trackfleet_rev_C.scad', OUT/'trackfleet_rev_C.scad')
    shutil.copy(ROOT/'hardware/caja/LEEME_REV_C.txt', OUT/'LEEME_IMPRESION.txt')

if __name__ == '__main__':
    generate()
