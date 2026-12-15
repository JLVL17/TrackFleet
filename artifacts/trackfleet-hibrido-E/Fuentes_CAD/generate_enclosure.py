"""GPS and LoRa presentation enclosure E, units mm. Previous revisions preserved."""
from pathlib import Path
import json
import shutil
import zipfile
import numpy as np
import manifold3d as m
import trimesh
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'artifacts/trackfleet-hibrido-E'
OUT.mkdir(parents=True, exist_ok=True)
POSTS = [(5,5),(155,5),(5,105),(155,105)]

def box(x,y,z,a,b,c):
    return m.Manifold.cube((a,b,c)).translate((x,y,z))

def cyl(x,y,z,r,h):
    return m.Manifold.cylinder(h,r,r,64).translate((x,y,z))

def rounded(x,y,z,a,b,c,r):
    shape=box(x+r,y,z,a-2*r,b,c)+box(x,y+r,z,a,b-2*r,c)
    for px in [x+r,x+a-r]:
        for py in [y+r,y+b-r]:
            shape+=cyl(px,py,z,r,c)
    return shape

def port(x,z,d):
    return m.Manifold.cylinder(4,d/2,d/2,64).rotate((90,0,0)).translate((x,3,z))

base=rounded(0,0,0,160,110,38,4)-rounded(2,2,2,156,106,38,2)
for x,y in POSTS:
    base+=cyl(x,y,1.9,3.4,36.1)
for x,y in POSTS:
    base-=cyl(x,y,31.5,1.3,7)
closed_base=base
for x in [55,70,85]:
    base-=port(x,26,5.2)
base-=port(140,26,16.4)
base-=m.Manifold.cylinder(4,3.25,3.25,64).rotate((90,0,0)).translate((130,111,26))
base-=box(13,-1,7,14,4,10)
lid=rounded(0,0,0,160,110,2,4)
lip=rounded(2.3,2.3,1.9,155.4,105.4,2.1,2)-rounded(3.5,3.5,1.8,153,103,2.4,2)
for x,y in POSTS:
    lip-=cyl(x,y,1.8,4,2.4)
lid+=lip
for x,y in POSTS:
    lid-=cyl(x,y,-.1,1.7,5)

def mesh(solid):
    obj=solid.to_mesh()
    return trimesh.Trimesh(vertices=np.asarray(obj.vert_properties)[:,:3],faces=np.asarray(obj.tri_verts),process=True)

parts={'01_base_gps_lora':base,'02_tapa':lid,'03_base_cerrada_opcional':closed_base}
report={}
for name,solid in parts.items():
    mesh(solid).export(OUT/f'{name}.stl')
    actual=trimesh.load_mesh(OUT/f'{name}.stl')
    assert actual.is_watertight and actual.is_winding_consistent and actual.volume>0
    assert len(actual.split())==1 and abs(actual.bounds[0,2])<1e-5
    report[name]={'dimensions_mm':actual.extents.tolist(),'watertight':bool(actual.is_watertight),'volume_mm3':actual.volume,'triangles':len(actual.faces)}
mounted=lid.mirror((0,0,1)).translate((0,0,40))
assert (base ^ mounted).volume()<1e-5
envelopes=[box(10,8,4,60,32,15),box(75,55,4,45,40,15),box(75,15,4,54,30,18),box(10,55,4,50,36,20),box(131,2,17,18,30,18)]
for envelope in envelopes:
    assert (base ^ envelope).volume()<1e-5
    assert (mounted ^ envelope).volume()<1e-5
assert np.allclose(mesh(base+mounted).extents,[160,110,40],atol=.001)
report['assembled_mm']=[160,110,40]
report['lid_clearance_per_side_mm']=.3
report['base_lid_intersection_mm3']=(base ^ mounted).volume()
(OUT/'verificacion_geometrica.json').write_text(json.dumps(report,indent=2),encoding='utf-8')

# Render exact triangles using a depth buffer, with no invented electronics.
def render(exploded=False):
    display=[(base,'#9cacb9'),(lid.mirror((0,0,1)).translate((0,0,65 if exploded else 40)),'#607c90')]
    projections=[]
    for solid,color in display:
        obj=mesh(solid); v=obj.vertices
        raw=np.column_stack((v[:,0]-v[:,1],-.4*(v[:,0]+v[:,1])-1.125*v[:,2]))
        projections.append((obj,color,raw))
    points=np.concatenate([p[2] for p in projections]); low=points.min(axis=0); high=points.max(axis=0)
    scale=min(950/(high[0]-low[0]),480/(high[1]-low[1])); offset=np.array([125,145])-low*scale
    pixels=np.full((750,1200,3),248,dtype=np.uint8); depth=np.full((750,1200),-np.inf)
    camera=np.array([-4.5,-4.5,3.2]); light=np.array([-.3,-.5,1.]); light/=np.linalg.norm(light)
    for obj,color,raw in projections:
        screen=raw*scale+offset; depths=obj.vertices@camera
        rgb=np.array([int(color[i:i+2],16) for i in [1,3,5]])
        for face in obj.faces:
            p=obj.vertices[face]; normal=np.cross(p[1]-p[0],p[2]-p[0]); length=np.linalg.norm(normal)
            if length<1e-10 or normal@camera<=0: continue
            a,b,c=screen[face]; den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
            if abs(den)<1e-8: continue
            lo=np.maximum(np.floor(np.minimum(np.minimum(a,b),c)).astype(int),[0,0])
            hi=np.minimum(np.ceil(np.maximum(np.maximum(a,b),c)).astype(int),[1199,749])
            xx,yy=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5)
            u=((b[1]-c[1])*(xx-c[0])+(c[0]-b[0])*(yy-c[1]))/den
            v=((c[1]-a[1])*(xx-c[0])+(a[0]-c[0])*(yy-c[1]))/den; w=1-u-v
            z=u*depths[face[0]]+v*depths[face[1]]+w*depths[face[2]]
            dest=depth[lo[1]:hi[1]+1,lo[0]:hi[0]+1]; mask=(u>=-1e-7)&(v>=-1e-7)&(w>=-1e-7)&(z>dest)
            dest[mask]=z[mask]; destpixels=pixels[lo[1]:hi[1]+1,lo[0]:hi[0]+1]
            destpixels[mask]=np.clip(rgb*(.5+.48*max(0,normal/length@light)),0,255).astype(np.uint8)
    img=Image.fromarray(pixels); d=ImageDraw.Draw(img); font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',25); small=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18)
    d.text((40,30),'TRACKFLEET / HIBRIDO E / 160 x 110 x 40 mm',fill='#253e4b',font=font)
    d.text((40,73),'ESP32 + GPS + LoRa + SOS. Alimentacion USB; antena LoRa exterior.',fill='#526674',font=small)
    d.text((40,690),'Vista de las mallas STL. Sin electronica ni tornillos representados.',fill='#526674',font=small)
    img.save(OUT/('despiece_demo.png' if exploded else 'caja_demo.png'))
render(); render(True)


for i,a in enumerate(envelopes):
    for b in envelopes[i+1:]:
        assert (a ^ b).volume()<1e-5
shutil.copy(ROOT/'docs/PROTOTIPO_HIBRIDO.md',OUT/'GUIA_MONTAJE_Y_COMPRAS.md')
print(json.dumps(report,indent=2))
