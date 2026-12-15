"""Bundle classroom hardware sources and mechanical deliverables, excluding caches."""
from pathlib import Path
import shutil
import zipfile
import hashlib
import json

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'artifacts/trackfleet-hibrido-E'
source=Path(__file__).parent
shutil.copy(ROOT/'docs/PROTOTIPO_HIBRIDO.md',OUT/'GUIA_MONTAJE_Y_COMPRAS.md')
for folder in ['src','include']:
    for path in (source/folder).rglob('*'):
        if path.is_file():
            target=OUT/'Firmware'/folder/path.relative_to(source/folder)
            target.parent.mkdir(parents=True,exist_ok=True)
            shutil.copy(path,target)
shutil.copy(source/'platformio.ini',OUT/'Firmware/platformio.ini')
cad=OUT/'Fuentes_CAD';cad.mkdir(exist_ok=True)
for name in ['generate_enclosure.py','drawing.py']:
    shutil.copy(source/name,cad/name)
shutil.copy(ROOT/'hardware/caja/technical_drawing.py',cad/'technical_drawing.py')
shutil.copy(ROOT/'scripts/lora-bridge.mjs',OUT/'lora-bridge_referencia.mjs')
(OUT/'LEEME.txt').write_text('''TRACKFLEET / PROTOTIPO HIBRIDO E / GPS + LoRa + SOS
Leer primero GUIA_MONTAJE_Y_COMPRAS.md.
Reutiliza ESP32 DevKit, pulsador, protoboard, LED y jumpers del usuario.
Presupuesto de compras nuevas Bs 362-392, sin caja nueva ni mano de obra.
Dos radios RFM95 de 915 MHz y GPS NEO-6M. Base USB con ESP8266.
Antenas de hilo requieren soldadura y adaptacion del modulo; cotizar materiales.

Imprimir UNA base (01 con puertos O 03 cerrada) y tapa 02, mm al 100%.
Conjunto 160 x 110 x 40 mm sin componentes salientes. No mezclar con Rev C o D.
PLANO A3 al 100%, dos hojas con reservas de volumen y conexiones.
Medir componentes adquiridos antes de imprimir. Base cerrada para adaptar
el pulsador/LED propios y salida de antena de hilo.

Firmware: proyecto PlatformIO independiente dentro de Firmware/.
Seleccionar vehicle_esp32 para el ESP32 del vehiculo y base_esp8266 para
la placa USB. Cambiar Wi-Fi e IP de computadora en src/vehicle.cpp.
La opcion base_esp32 sirve solo si se dispone de otro ESP32.

En el proyecto TrackFleet usar npm run demo y, en otra terminal,
npm run hardware:bridge -- --list
npm run hardware:bridge -- --port COM5
Usar el COM real de la BASE. Cerrar su monitor serie antes de usar el puente.
El archivo lora-bridge_referencia.mjs es una copia de referencia: ejecutar
el comando dentro del proyecto, donde estan sus dependencias y validadores.

LTE sigue simulado. GPS y enlace LoRa tienen implementacion para hardware;
su recepcion/alcance/consumo no se comprobaron en placas fisicas.
No alimentar el montaje directamente desde 12/24 V de un camion; esta
revision usa USB 5 V y logica/radio 3,3 V.

Fuentes_CAD contiene los generadores Python de referencia. En el repositorio
se ejecutan en hardware/prototipo-hibrido/ con numpy, manifold3d, trimesh,
Pillow y reportlab. Si se extraen solos, adaptar ROOT/OUT y la importacion
de technical_drawing. Las mallas STL entregadas no necesitan Python.
''',encoding='utf-8')
files=[p for p in OUT.rglob('*') if p.is_file() and '_pagina_' not in p.name and p.name not in ['SHA256SUMS.txt','radio_referencia_proveedor.jpg']]
(OUT/'SHA256SUMS.txt').write_text('\n'.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.relative_to(OUT).as_posix()}' for p in sorted(files)),encoding='utf-8')
files.append(OUT/'SHA256SUMS.txt')
dest=ROOT/'artifacts/TrackFleet_Prototipo_GPS_LoRa_RevE.zip'
with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as archive:
    for p in files: archive.write(p,Path('TrackFleet_Hibrido_E')/p.relative_to(OUT))
with zipfile.ZipFile(dest) as archive:
    assert archive.testzip() is None
    print(f'{dest}: {len(archive.namelist())} archivos, {dest.stat().st_size} bytes')
