"""Reference electronics rendered inside the actual STL case. Not PCB fabrication CAD."""
from pathlib import Path
import numpy as np
import manifold3d as m
import trimesh
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[2]
SOURCE=ROOT/'artifacts/trackfleet-hibrido-E'
OUT=ROOT/'artifacts/TrackFleet_Entrega_Final_E'
OUT.mkdir(parents=True,exist_ok=True)

def mesh(solid):
    obj=solid.to_mesh()
    return trimesh.Trimesh(vertices=np.asarray(obj.vert_properties)[:,:3],faces=np.asarray(obj.tri_verts),process=True)

def block(x,y,z,a,b,c):return mesh(m.Manifold.cube((a,b,c)).translate((x,y,z)))
def cylinder(x,y,z,r,h,axis='z',segments=20):
    shape=m.Manifold.cylinder(h,r,r,segments)
    if axis=='y':shape=shape.rotate((-90,0,0))
    return mesh(shape.translate((x,y,z)))

def tube(points,r=.45):
    sections=[]
    for a,b in zip(np.array(points)[:-1],np.array(points)[1:]):
        length=np.linalg.norm(b-a)
        if length<1e-6:continue
        transform=trimesh.geometry.align_vectors([0,0,1],(b-a)/length)
        transform[:3,3]=(a+b)/2
        sections.append(trimesh.creation.cylinder(radius=r,height=length,sections=8,transform=transform))
    return trimesh.util.concatenate(sections)

def curve(a,b,c,d):
    return [(1-t)**3*np.array(a)+3*(1-t)**2*t*np.array(b)+3*(1-t)*t*t*np.array(c)+t**3*np.array(d) for t in np.linspace(0,1,15)]

def scene(exploded):
    objects=[]
    def add(obj,color,offset=(0,0,0)):
        obj=obj.copy();obj.apply_translation(offset);objects.append((obj,color))
    zoff=85 if exploded else 0
    lidHeight=270 if exploded else 0
    anchors={}
    add(trimesh.load_mesh(SOURCE/'01_base_gps_lora.stl'),'#a6b4c1')
    lid=trimesh.load_mesh(SOURCE/'02_tapa.stl')
    if exploded:
        lid.apply_scale([1,1,-1]);lid.apply_translation((0,0,lidHeight));add(lid,'#6b859a')
        for x,y in [(5,5),(155,5),(5,105),(155,105)]:
            add(cylinder(x,y,lidHeight+8,1.5,8),'#9faab0')
            add(cylinder(x,y,lidHeight+16,2.8,1.7),'#c3cbd0')
        anchors['Tapa y 4 tornillos M3']=(80,60,lidHeight+2)
    else:
        # The lid sits beside the open unit, exposing the assembly for inspection.
        lid.apply_translation((-10,155,0));add(lid,'#6b859a')
        anchors['Tapa retirada']=(90,200,2)
    shift=(0,0,zoff)
    for x,y,h in [(15,13,6),(59,13,6),(15,31,6),(59,31,6),(82,21,4),(111,21,4),(82,43,4),(111,43,4),(82,70,4),(120,70,4),(82,90,4),(120,90,4)]:
        add(block(x,y,2,5,5,h),'#e0d8c3')
    # ESP32 DevKit: reference 55 x 28 mm with shield, antenna PCB and pin rows.
    add(block(12,10,8,55,28,1.6),'#223c34',shift)
    add(block(41,15,9.6,16,18,3),'#aab5bc',shift)
    add(block(57,15,9.6,10,18,.8),'#17272b',shift)
    for i in range(4):add(block(59+i*1.6,17,10.4,.6,13,.15),'#c8ad55',shift)
    add(block(24,20,9.6,7,7,1.5),'#20262d',shift)
    add(block(11,20,9.6,8,8,3),'#9ca8af',shift)
    add(block(10.8,21,10.3,.3,6,1.6),'#25313c',shift)
    for y in [11.2,35.2]:
        add(block(15,y,9.6,47,2.3,3),'#25292e',shift)
        for i in range(15):add(cylinder(16.5+i*2.95,y+1.15,12.6,.42,2.5),'#cbb56c',shift)
    anchors['ESP32 DevKit']=(40,24,13+zoff)
    # GNSS module, with its ceramic patch on the GPS board.
    add(block(80,19,6,38,31,1.6),'#236c54',shift)
    add(block(86,22,7.6,25,25,4),'#e4cfaa',shift)
    add(block(87,23,11.6,23,23,.2),'#c1a778',shift)
    add(cylinder(98.5,34.5,11.8,.6,.2),'#695d4a',shift)
    for i in range(4):add(cylinder(82.5+i*2.54,20,7.6,.45,3),'#cbb56c',shift)
    anchors['GPS NEO-6M + antena']=(99,34,13+zoff)
    # Radio on a simple adapter; orientation brings ANT close to the rear port.
    add(block(80,68,6,47,28,1.6),'#967047',shift)
    add(block(107,77,7.6,16,16,1),'#287956',shift)
    add(block(108,78,8.6,14,14,2.5),'#a6b1b6',shift)
    for i in range(8):
        add(block(106.5,77+i*2,7.9,.6,1,.25),'#d8c480',shift)
        add(block(123,77+i*2,7.9,.6,1,.25),'#d8c480',shift)
    for i in range(8):add(cylinder(83+i*2.54,70,7.6,.45,3),'#cbb56c',shift)
    anchors['RFM95 915 MHz + adaptador']=(110,82,12+zoff)
    # 170-point breadboard with two groups of five contacts and a central channel.
    add(block(11,56,4,48.5,35,8.5),'#e8e6df',shift)
    add(block(13,71.8,12.5,44,2.1,.1),'#b8bdc0',shift)
    for i in range(17):
        for row in range(10):
            y=59+row*2.54+(2 if row>=5 else 0)
            add(cylinder(14+i*2.54,y,12.52,.43,.08,segments=8),'#646c71',shift)
    anchors['Protoboard + resistencias']=(34,74,13+zoff)
    for i in range(3):
        add(cylinder(22+i*9,67,13.2,.85,6,axis='y'),'#c3ab83',shift)
        add(tube([(22+i*9,65,12.8),(22+i*9,67,13.2)],.22),'#b4b9ba',shift)
        add(tube([(22+i*9,73,13.2),(22+i*9,75,12.8)],.22),'#b4b9ba',shift)
    # Real front openings: three LED and 16-mm SOS button.
    for x,col in [(55,'#4aab6c'),(70,'#d5a23d'),(85,'#cc4f44')]:
        add(cylinder(x,-2.2,26,2.5,4.7,axis='y'),col)
        add(cylinder(x,2.1,26,2.9,.8,axis='y'),'#3f4b50')
    add(cylinder(140,2,26,7.6,23,axis='y'),'#353c43')
    add(cylinder(140,-1.7,26,9.2,1.8,axis='y'),'#b5bec3')
    add(cylinder(140,-3.4,26,7.4,1.7,axis='y'),'#be3d35')
    anchors['LED GPS / LoRa / SOS']=(70,-2,26)
    anchors['Pulsador SOS de 16 mm']=(140,-4,26)
    # For the exploded view, signal bundles rise with their reference boards.
    wires=[((29,35,15),(24,48,25),(28,50,25),(28,61,13),'#c54c40'),
           ((53,35,15),(62,48,25),(64,68,23),(83,70,10),'#477eaa'),
           ((62,35,15),(70,10,22),(75,20,20),(83,20,10),'#e4b64f'),
           ((34,62,13),(37,45,31),(55,8,30),(55,3,26-zoff),'#3e8e63'),
           ((40,62,13),(45,44,31),(70,8,30),(70,3,26-zoff),'#dca53c'),
           ((46,62,13),(53,43,31),(85,8,30),(85,3,26-zoff),'#bc4b46'),
           ((35,37,15),(70,50,26),(127,39,24),(140,24,26-zoff),'#6b5458')]
    for a,b,c,d,col in wires:
        points=curve(a,b,c,d)+np.array([0,0,zoff]);add(tube(points,.38),col)
    # Quarter-wave reference wire; not a tuned antenna CAD model.
    start=np.array([123,93,10+zoff]);direction=np.array([7,17,16.]);direction/=np.linalg.norm(direction)
    antennaEnd=start+78*direction
    add(tube([start,antennaEnd],.55),'#343d43')
    anchors['Antena de hilo 915 MHz']=tuple(start+direction*(25 if exploded else 78))
    # Short USB lead through the existing flexible-cable opening.
    add(tube(curve((11,24,11+zoff),(0,20,15+zoff),(12,10,18+zoff),(20,2,12)),1.4),'#37424d')
    add(tube([(20,2,12),(20,-15,12),(20,-38,12)],1.4),'#37424d')
    # Receiver is OUTSIDE the case: one NodeMCU and the second radio.
    add(block(220,18,0,86,80,2),'#dce1e5')
    add(block(229,24,5,58,31,1.6),'#243c36')
    add(block(266,29,6.6,15,20,2.5),'#aeb9c0')
    for y in [25,51.5]:add(block(233,y,6.6,49,2.5,3),'#252c32')
    add(block(227,35,6.6,8,9,3),'#aeb9c0')
    add(block(244,65,5,38,26,1.6),'#967047')
    add(block(262,69,6.6,16,16,1),'#287956')
    add(block(263,70,7.6,14,14,2.5),'#a6b1b6')
    for i in range(3):add(tube(curve((240+i*5,52,9),(230+i*5,58,17),(235+i*5,65,17),(246+i*5,67,8)),.4),['#bc4b46','#477eaa','#dca53c'][i])
    add(tube([(277,84,9),(285,120,77)],.5),'#343d43')
    add(tube(curve((227,39,9),(206,32,9),(204,-1,5),(235,-17,4)),1.5),'#37424d')
    anchors['Base USB: ESP8266 + segundo LoRa']=(264,58,13)
    return objects,anchors

def render(exploded=False,stl_only=False):
    if stl_only:
        folder=OUT/'STL_para_imprimir'
        base=trimesh.load_mesh(folder/'01_BASE_TRACKFLEET_E.stl')
        lid=trimesh.load_mesh(folder/'02_TAPA_TRACKFLEET_E.stl')
        lid.apply_translation((190,0,0))
        objects=[(base,'#9eafbd'),(lid,'#708da3')]
        anchors={'Base: 160 x 110 x 38 mm':(80,55,8),'Tapa: 160 x 110 x 4 mm (incluye labio)':(270,55,4)}
    else:
        objects,anchors=scene(exploded)
    width,height=1900,1100 if stl_only else 1320
    camera=np.array([-1.,-1.,1.15] if exploded else [-.65,-.95,2.8]);camera/=np.linalg.norm(camera)
    right=np.cross([0,0,1],camera);right/=np.linalg.norm(right)
    up=np.cross(camera,right)
    def project(v):return np.column_stack((v@right,-v@up))
    raw=[project(obj.vertices) for obj,_ in objects]
    points=np.concatenate(raw);lo=points.min(0);hi=points.max(0)
    scale=min(1310/(hi[0]-lo[0]),(650 if stl_only else 870)/(hi[1]-lo[1]))
    offset=np.array([(width-(hi[0]-lo[0])*scale)/2,240])-lo*scale
    pixels=np.full((height,width,3),248,dtype=np.uint8);depth=np.full((height,width),-np.inf)
    light=np.array([-.3,-.4,1]);light/=np.linalg.norm(light)
    for (obj,color),projection in zip(objects,raw):
        screen=projection*scale+offset;depths=obj.vertices@camera
        rgb=np.array([int(color[i:i+2],16) for i in [1,3,5]])
        for face in obj.faces:
            p=obj.vertices[face];normal=np.cross(p[1]-p[0],p[2]-p[0]);length=np.linalg.norm(normal)
            if length<1e-10 or normal@camera<=0:continue
            a,b,c=screen[face];den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
            if abs(den)<1e-8:continue
            low=np.maximum(np.floor(np.minimum(np.minimum(a,b),c)).astype(int),[0,0]);high=np.minimum(np.ceil(np.maximum(np.maximum(a,b),c)).astype(int),[width-1,height-1])
            xx,yy=np.meshgrid(np.arange(low[0],high[0]+1)+.5,np.arange(low[1],high[1]+1)+.5)
            u=((b[1]-c[1])*(xx-c[0])+(c[0]-b[0])*(yy-c[1]))/den;v=((c[1]-a[1])*(xx-c[0])+(a[0]-c[0])*(yy-c[1]))/den;w=1-u-v
            z=u*depths[face[0]]+v*depths[face[1]]+w*depths[face[2]]
            dest=depth[low[1]:high[1]+1,low[0]:high[0]+1];mask=(u>=-1e-7)&(v>=-1e-7)&(w>=-1e-7)&(z>dest)
            dest[mask]=z[mask];colorDest=pixels[low[1]:high[1]+1,low[0]:high[0]+1]
            colorDest[mask]=np.clip(rgb*(.55+.43*max(0,normal/length@light)),0,255).astype(np.uint8)
    img=Image.fromarray(pixels);d=ImageDraw.Draw(img)
    font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',26);bold=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',34);small=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',21)
    d.text((65,40),'TRACKFLEET / PROTOTIPO GPS + LoRa',font=bold,fill='#223b4d')
    d.text((65,91),'VISTA PREVIA DE LOS STL FINALES' if stl_only else 'VISTA EXPLOTADA' if exploded else 'VISTA DE MONTAJE / tapa retirada para mostrar el interior',font=font,fill='#4c6474')
    d.text((65,130),'Dos piezas en su orientacion de impresion. Unidades: mm; escala 100%.' if stl_only else 'Caja 160 x 110 x 40 mm. Base receptora USB fuera de la caja.',font=small,fill='#4c6474')
    # Numbered references avoid dense crossing leader lines.
    labels=list(anchors.items())
    for i,(label,point) in enumerate(labels,1):
        pt=project(np.array([point]))[0]*scale+offset
        px,py=map(float,pt)
        d.ellipse((px-15,py-15,px+15,py+15),fill='#fff',outline='#2d526b',width=2)
        text=str(i);bbox=d.textbbox((0,0),text,font=small)
        d.text((px-(bbox[2]-bbox[0])/2,py-13),text,font=small,fill='#29485f')
    for i,(label,_) in enumerate(labels,1):
        col=0 if i<=5 else 1;row=(i-1)%5
        x=65+col*890;y=(965 if stl_only else 1138)+row*29
        d.text((x,y),f'{i:02d}  {label}',font=small,fill='#29485f')
    d.text((65,height-30),'Render directo de los dos archivos STL de la carpeta de impresion. No se modificaron las mallas.' if stl_only else 'Carcasa: geometría STL real. Electrónica y cableado: representación de referencia; no es un plano de conexión.',font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18),fill='#647783')
    name='03_preview_STL_finales.png' if stl_only else '02_vista_explotada.png' if exploded else '01_montaje_representativo.png'
    img.save(OUT/name)
    print(name)

if __name__=='__main__':render(False);render(True)
