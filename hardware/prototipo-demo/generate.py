"""Two-piece presentation case; units mm. Does not overwrite industrial Rev C."""
from pathlib import Path
import json
import shutil
import zipfile
import numpy as np
import manifold3d as m
import trimesh
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'artifacts/trackfleet-prototipo-economico'
OUT.mkdir(parents=True, exist_ok=True)
POSTS = [(5,5),(115,5),(5,75),(115,75)]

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

base=rounded(0,0,0,120,80,30,4)-rounded(2,2,2,116,76,30,2)
for x,y in POSTS:
    base+=cyl(x,y,1.9,3.4,28.1)
for x,y in POSTS:
    base-=cyl(x,y,23.5,1.3,7)
for x in [50,65,80]:
    base-=port(x,17,5.2)
base-=port(95,17,16.4)
base-=box(13,-1,7,14,4,10)
lid=rounded(0,0,0,120,80,2,4)
lip=rounded(2.3,2.3,1.9,115.4,75.4,2.1,2)-rounded(3.5,3.5,1.8,113,73,2.4,2)
for x,y in POSTS:
    lip-=cyl(x,y,1.8,4,2.4)
lid+=lip
for x,y in POSTS:
    lid-=cyl(x,y,-.1,1.7,5)

def mesh(solid):
    obj=solid.to_mesh()
    return trimesh.Trimesh(vertices=np.asarray(obj.vert_properties)[:,:3],faces=np.asarray(obj.tri_verts),process=True)

parts={'01_base_demo':base,'02_tapa_demo':lid}
report={}
for name,solid in parts.items():
    mesh(solid).export(OUT/f'{name}.stl')
    actual=trimesh.load_mesh(OUT/f'{name}.stl')
    assert actual.is_watertight and actual.is_winding_consistent and actual.volume>0
    assert len(actual.split())==1 and abs(actual.bounds[0,2])<1e-5
    report[name]={'dimensions_mm':actual.extents.tolist(),'watertight':bool(actual.is_watertight),'volume_mm3':actual.volume,'triangles':len(actual.faces)}
mounted=lid.mirror((0,0,1)).translate((0,0,32))
assert (base ^ mounted).volume()<1e-5
for envelope in [box(10,8,4,60,32,15),box(60,40,3,50,36,12)]:
    assert (base ^ envelope).volume()<1e-5
    assert (mounted ^ envelope).volume()<1e-5
assert np.allclose(mesh(base+mounted).extents,[120,80,32],atol=.001)
report['assembled_mm']=[120,80,32]
report['lid_clearance_per_side_mm']=.3
report['base_lid_intersection_mm3']=(base ^ mounted).volume()
(OUT/'verificacion_geometrica.json').write_text(json.dumps(report,indent=2),encoding='utf-8')

# Render exact triangles using a depth buffer, with no invented electronics.
def render(exploded=False):
    display=[(base,'#9cacb9'),(lid.mirror((0,0,1)).translate((0,0,55 if exploded else 32)),'#607c90')]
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
    d.text((40,30),'TRACKFLEET / DEMO D / 120 x 80 x 32 mm',fill='#253e4b',font=font)
    d.text((40,73),'Caja economica para ESP32 + SOS + 3 LED. Alimentacion USB.',fill='#526674',font=small)
    d.text((40,690),'Vista de las mallas STL. Sin electronica ni tornillos representados.',fill='#526674',font=small)
    img.save(OUT/('despiece_demo.png' if exploded else 'caja_demo.png'))
render(); render(True)

scad='''// TrackFleet Demo D. mm. Seleccionar base o tapa; F6 y exportar STL.
part="base"; $fn=64;
posts=[[5,5],[115,5],[5,75],[115,75]];
module rb(a,b,h,r){ hull(){for(x=[r,a-r],y=[r,b-r]) translate([x,y,0]) cylinder(h=h,r=r);}}
module port(x,z,d){translate([x,3,z])rotate([90,0,0])cylinder(h=4,d=d);}
module base(){difference(){union(){difference(){rb(120,80,30,4);translate([2,2,2])rb(116,76,30,2);}for(p=posts)translate([p[0],p[1],1.9])cylinder(h=28.1,r=3.4);}for(p=posts)translate([p[0],p[1],23.5])cylinder(h=7,d=2.6);for(x=[50,65,80])port(x,17,5.2);port(95,17,16.4);translate([13,-1,7])cube([14,4,10]);}}
module tapa(){difference(){union(){rb(120,80,2,4);difference(){translate([2.3,2.3,1.9])rb(115.4,75.4,2.1,2);translate([3.5,3.5,1.8])rb(113,73,2.4,2);for(p=posts)translate([p[0],p[1],1.8])cylinder(h=2.4,r=4);}}for(p=posts)translate([p[0],p[1],-.1])cylinder(h=5,d=3.4);}}
if(part=="base")base();if(part=="tapa")tapa();
'''
(OUT/'trackfleet_demo_D.scad').write_text(scad,encoding='utf-8')
shutil.copy(ROOT/'docs/PROTOTIPO_ECONOMICO.md',OUT/'GUIA_COMPRAS_Y_MONTAJE.md')
shutil.copytree(Path(__file__).parent/'TrackFleetDemo',OUT/'TrackFleetDemo',dirs_exist_ok=True)
with zipfile.ZipFile(ROOT/'artifacts/TrackFleet_Prototipo_Economico_DemoD.zip','w',zipfile.ZIP_DEFLATED) as archive:
    for path in OUT.rglob('*'):
        if path.is_file(): archive.write(path,Path('TrackFleet_DemoD')/path.relative_to(OUT))
print(json.dumps(report,indent=2))
