"""Two workshop sheets. Geometry is in millimetres and views are 1:1 unless marked."""
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont


class Sheet:
    def __init__(self, destination):
        self.destination = destination
        self.pdf = canvas.Canvas(str(destination / 'plano_taller_rev_C_A3.pdf'), pagesize=(420 * mm, 297 * mm))
        self.pdf.setTitle('TrackFleet | TF-MEC-003 | Carcasa Rev C')
        self.pdf.setAuthor('Proyecto TrackFleet')
        self.svg = []
        pdfmetrics.registerFont(TTFont('Draft', 'C:/Windows/Fonts/arial.ttf'))
        pdfmetrics.registerFont(TTFont('DraftBold', 'C:/Windows/Fonts/arialbd.ttf'))

    def text(self, x, y, value, size=2.7, bold=False, align='left'):
        self.pdf.setFillColorRGB(0, 0, 0)
        self.pdf.setFont('DraftBold' if bold else 'Draft', size * mm)
        method = self.pdf.drawCentredString if align == 'center' else self.pdf.drawString
        method(x * mm, y * mm, value)
        self.svg.append(f'<text x="{x}" y="{297-y}" font-family="Arial" font-size="{size}" font-weight="{700 if bold else 400}" text-anchor="{"middle" if align == "center" else "start"}">{escape(value)}</text>')

    def line(self, x1, y1, x2, y2, hidden=False, weight=.18):
        self.pdf.setStrokeColorRGB(0, 0, 0)
        self.pdf.setLineWidth(weight * mm)
        self.pdf.setDash([2 * mm, mm] if hidden else [])
        self.pdf.line(x1 * mm, y1 * mm, x2 * mm, y2 * mm)
        self.svg.append(f'<line x1="{x1}" y1="{297-y1}" x2="{x2}" y2="{297-y2}" stroke="black" stroke-width="{weight}"' + (' stroke-dasharray="2 1"' if hidden else '') + '/>')

    def rect(self, x, y, w, h, radius=0, hidden=False):
        self.pdf.setStrokeColorRGB(0, 0, 0)
        self.pdf.setLineWidth(.3 * mm)
        self.pdf.setDash([2 * mm, mm] if hidden else [])
        self.pdf.roundRect(x * mm, y * mm, w * mm, h * mm, radius * mm)
        self.svg.append(f'<rect x="{x}" y="{297-y-h}" width="{w}" height="{h}" rx="{radius}" fill="none" stroke="black" stroke-width=".3"' + (' stroke-dasharray="2 1"' if hidden else '') + '/>')

    def circle(self, x, y, diameter):
        self.pdf.setDash([])
        self.pdf.setLineWidth(.25 * mm)
        self.pdf.circle(x * mm, y * mm, diameter / 2 * mm)
        self.svg.append(f'<circle cx="{x}" cy="{297-y}" r="{diameter/2}" fill="none" stroke="black" stroke-width=".25"/>')
        self.line(x-2, y, x+2, y, hidden=True)
        self.line(x, y-2, x, y+2, hidden=True)

    def horizontal(self, a, b, surface, y, label):
        for x in (a, b):
            self.line(x, min(surface, y)-1, x, max(surface, y)+1)
            self.line(x-.8, y-.8, x+.8, y+.8, weight=.25)
        self.line(a, y, b, y)
        self.text((a+b)/2, y+1.3, label, align='center')

    def vertical(self, a, b, surface, x, label):
        for y in (a, b):
            self.line(min(surface,x)-1, y, max(surface,x)+1, y)
            self.line(x-.8, y-.8, x+.8, y+.8, weight=.25)
        self.line(x, a, x, b)
        self.text(x+1.5, (a+b)/2, label)

    def table(self, x, y, widths, rows):
        height = 6.5
        for index, row in enumerate(rows):
            px = x
            for width, value in zip(widths, row):
                self.text(px+2, y-index*height-4.5, str(value), 2.5, bold=index == 0)
                self.line(px, y-index*height, px, y-(index+1)*height)
                px += width
            self.line(px, y-index*height, px, y-(index+1)*height)
            self.line(x, y-index*height, px, y-index*height)
        self.line(x, y-len(rows)*height, x+sum(widths), y-len(rows)*height)

    def start(self, number, name):
        self.svg = []
        self.rect(10, 10, 400, 277)
        self.text(18, 278, name, 3.5, bold=True)
        self.text(330, 278, 'TODAS LAS COTAS EN mm', 2.6)
        self.line(10, 272, 410, 272)
        self.line(10, 28, 410, 28)
        self.line(216, 10, 216, 28)
        self.line(334, 10, 334, 28)
        self.line(374, 10, 374, 28)
        self.text(14, 22, 'TRACKFLEET / CAJA DE CABINA', 3.2, bold=True)
        self.text(14, 15, 'Fabricación FDM. Dimensiones nominales del modelo CAD.', 2.6)
        self.text(220, 22, 'TF-MEC-003 / REV C', 3, bold=True)
        self.text(220, 15, 'Fecha 05-12-2026', 2.6)
        self.text(338, 22, 'ESCALA', 2.2)
        self.text(338, 15, '1:1 / A3', 2.8)
        self.text(378, 22, 'HOJA', 2.2)
        self.text(378, 15, f'{number} / 2', 2.8)

    def finish(self, number):
        svg = '<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297"><rect width="420" height="297" fill="white"/>' + ''.join(self.svg) + '</svg>'
        (self.destination / f'plano_taller_hoja_{number}.svg').write_text(svg, encoding='utf-8')
        self.pdf.showPage()


def create_drawings(destination, lid_posts, tray_posts, port_z, tray_bottom, tray_thickness):
    d = Sheet(destination)
    d.start(1, 'BASE Y CONJUNTO MONTADO')
    x, y = 22, 145
    d.rect(x, y, 160, 110, 4)
    d.rect(x+3, y+3, 154, 104, 1)
    d.rect(x+8, y+8, 144, 94, hidden=True)
    d.rect(x+40, y+25, 80, 60, hidden=True)
    for px, py in lid_posts:
        d.circle(x+px, y+py, 6.8)
        d.circle(x+px, y+py, 2.6)
    for px, py in tray_posts:
        d.circle(x+px, y+py, 8)
        d.circle(x+px, y+py, 2.6)
    d.horizontal(x, x+160, y+110, 264, '160')
    d.vertical(y, y+110, x+160, 192, '110')
    d.text(102, 137, 'PLANTA / TAPA RETIRADA', 2.8, True, 'center')
    d.text(102, 198, 'PCB 144 x 94 (referencia)', 2.6, align='center')
    d.text(102, 191, 'Batería bajo bandeja', 2.5, align='center')
    d.text(27, 148, 'O', 2.5)
    d.text(103, 149, 'FRENTE y=0', 2.4, align='center')
    for baseline, rear in [(84, False), (35, True)]:
        d.rect(22, baseline, 160, 45, 1)
        d.line(22, baseline+42, 182, baseline+42)
        d.line(19, baseline+port_z, 185, baseline+port_z, True)
        holes = [(30, 6.5), (80, 6.5), (130, 6.5)] if rear else [(25,16.4), (65,3.2), (82,3.2), (99,3.2), (116,3.2), (140,12.4)]
        for px, diameter in holes:
            d.circle(22+px, baseline+port_z, diameter)
        d.vertical(baseline, baseline+45, 182, 192, '45')
        d.vertical(baseline, baseline+port_z, 22, 15, '30,5')
        d.text(23, baseline+4, 'POSTERIOR / coordenadas x vistas desde dentro' if rear else 'FRENTE / centros referidos al borde izquierdo', 2.2)
    d.text(218, 261, '1. COORDENADAS DE PUERTOS', 2.9, True)
    d.table(218, 257, [61, 36, 36, 54], [
        ['Elemento', 'x', 'z', 'Abertura'],
        ['Pulsador SOS', '25', '30,5', 'Ø16,4'],
        ['LED LTE / LoRa', '65 / 82', '30,5', 'Ø3,2'],
        ['LED GPS / SOS', '99 / 116', '30,5', 'Ø3,2'],
        ['Prensaestopa M12', '140', '30,5', 'Ø12,4'],
        ['SMA GPS / LTE / LoRa', '30 / 80 / 130', '30,5', '3 x Ø6,5'],
    ])
    d.text(218, 210, '2. MONTAJES / ORIGEN O FRONTAL IZQUIERDO', 2.9, True)
    d.table(218, 206, [58, 129], [
        ['Fijación', 'Centros (x ; y)'],
        ['Cierre, 4 pilares Ø6,8', '(5;5)  (155;5)  (5;105)  (155;105)'],
        ['Bandeja, 4 pilares Ø8', '(16;16)  (144;16)  (16;94)  (144;94)'],
    ])
    d.text(218, 178, 'Cierre Ø2,6 ciego de z=42 a 32. Bandeja Ø2,6 de z=17,6 a 11,6.', 2.5)
    d.text(218, 168, '3. SECCIÓN TRANSVERSAL y=55 / FUERA DE PILARES', 2.9, True)
    sx, sy = 230, 112
    d.rect(sx, sy, 160, 3)
    d.rect(sx, sy+3, 3, 39)
    d.rect(sx+157, sy+3, 3, 39)
    d.rect(sx, sy+42, 160, 3)
    d.rect(sx+12, sy+tray_bottom, 136, tray_thickness)
    d.rect(sx+8, sy+20, 144, 1.6, hidden=True)
    d.rect(sx+40, sy+3.5, 80, 12, hidden=True)
    d.rect(sx+3.3, sy+39, 1.4, 3)
    d.rect(sx+155.3, sy+39, 1.4, 3)
    d.text(sx+80, sy+30, 'Componentes sobre PCB: reserva máxima 15', 2.3, align='center')
    d.text(sx+80, sy+8, 'Batería + aislante: 80 x 60 x 12', 2.3, align='center')
    d.text(218, 103, 'Niveles z: fondo 3; bandeja 17,6..20; PCB 20..21,6; tapa 42..45.', 2.5)
    d.text(218, 92, '4. NOTAS DE FABRICACIÓN', 2.9, True)
    for index, note in enumerate([
        'Pared y fondo 3. Base altura 42. Tapa exterior 3. Esquinas R4.',
        'Material candidato ASA. Capa 0,20; boquilla 0,4; 4 perímetros.',
        'Las cotas son nominales. Medir contracción y ajuste en la impresora.',
        'Puertos según modelos de la lista. Base cerrada alternativa incluida.',
        'Desbarbar agujeros. Sujetar batería sin compresión; aislar terminales.',
        'Revisar placa adaptadora, temperatura, RF y fijación con el ingeniero.',
    ]):
        d.text(218, 85-index*6, note, 2.6)
    d.finish(1)

    d.start(2, 'TAPA, BANDEJA Y DETALLE DE ENCAJE')
    d.rect(22, 145, 160, 110, 4)
    d.rect(25.3, 148.3, 153.4, 103.4, 1, True)
    d.rect(26.7, 149.7, 150.6, 100.6, 1, True)
    d.rect(35, 148, 24, 7, hidden=True)
    for px, py in lid_posts:
        d.circle(22+px, 145+py, 3.4)
        d.circle(22+px, 145+py, 6.2)
    d.horizontal(22, 182, 255, 264, '160')
    d.vertical(145, 255, 182, 192, '110')
    d.text(102, 137, 'TAPA / EXTERIOR / 4 x Ø3,4 PASANTES', 2.8, True, 'center')
    d.text(22, 130, 'Cajeado exterior Ø6,2 x 1,8. Ranura de alivio SOS en labio 24 x 7.', 2.5)
    tx, ty = 230, 164
    d.rect(tx, ty, 136, 86, 3)
    for px, py in tray_posts:
        d.circle(tx+px-12, ty+py-12, 3.4)
        d.circle(tx+px-12, ty+py-12, 6.4)
    for px in (24, 68, 112):
        for py in (10, 76):
            d.rect(tx+px-6, ty+py-1.5, 12, 3, 1)
    d.horizontal(tx, tx+136, ty+86, ty+94, '136')
    d.vertical(ty, ty+86, tx+136, 378, '86')
    d.text(298, 156, 'BANDEJA / ESPESOR 2,4', 2.8, True, 'center')
    d.table(218, 147, [59, 128], [
        ['Detalle', 'Medida / posición local'],
        ['4 x Ø3,4', '(4;4)  (132;4)  (4;82)  (132;82)'],
        ['Avellanados 90°', 'Ø6,4, profundidad 1,5'],
        ['6 ranuras', '12 x 3, R1; x=24/68/112; y=10/76'],
        ['Posición montada', 'Desplazar x=12, y=12, z=17,6'],
    ])
    d.text(22, 115, 'DETALLE B / ENCAJE DE TAPA / 5:1', 2.9, True)
    # Enlarged cross-section with actual per-side 0.30 mm clearance.
    bx, by, scale = 30, 58, 5
    d.rect(bx, by, 3*scale, 8*scale)
    d.rect(bx, by+8*scale, 15*scale, 3*scale)
    d.rect(bx+3.3*scale, by+5*scale, 1.4*scale, 3*scale)
    d.horizontal(bx+3*scale, bx+3.3*scale, by+5*scale, by-6, '0,30')
    d.horizontal(bx+3.3*scale, bx+4.7*scale, by+5*scale, by-13, '1,4')
    d.vertical(by+5*scale, by+8*scale, bx+4.7*scale, bx+90, '3')
    d.text(22, 36, 'Labio con alivios R4 junto a pilares. Tapa se invierte al montar.', 2.5)
    d.text(218, 104, 'TORNILLERÍA Y CONTROL', 2.9, True)
    for index, note in enumerate([
        'Cierre: 4 M3 x 10, cabeza Ø<=6 y alto <=1,8.',
        'Bandeja: 4 M3 x 8, cabeza avellanada 90°, al ras.',
        'Pilotos Ø2,6 para rosca directa en plástico. Probar par y agarre.',
        'Imprimir cada pieza al 100% en mm. PDF A3 sin ajustar a página.',
        'STL de bandeja 136 x 86 x 2,4; tapa 160 x 110 x 6 con labio.',
        'Comprobar encaje en seco antes de montar el circuito.',
    ]):
        d.text(218, 97-index*6, note, 2.6)
    d.line(230, 43, 330, 43)
    for px in (230, 280, 330):
        d.line(px, 41, px, 45)
    d.text(280, 47, 'CONTROL DE ESCALA 100 mm', 2.5, align='center')
    d.finish(2)
    d.pdf.save()
