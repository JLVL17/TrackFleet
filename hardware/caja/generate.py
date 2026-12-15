"""Generate the dimensioned enclosure from dispositivo_trackfleet_plano.svg, in mm.

Run with numpy, manifold3d, trimesh, reportlab and Pillow on PYTHONPATH.
"""
from pathlib import Path
import json
import zipfile

import manifold3d as m
import numpy as np
import trimesh
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'artifacts' / 'trackfleet-final-rev-c'
OUT.mkdir(parents=True, exist_ok=True)

L, W, H = 160.0, 110.0, 45.0
WALL, FLOOR, LID = 3.0, 3.0, 3.0
BASE_H = H - LID
LID_POSTS = [(5, 5), (155, 5), (5, 105), (155, 105)]
TRAY_POSTS = [(16, 16), (144, 16), (16, 94), (144, 94)]
TRAY_BOTTOM, TRAY_T = 17.6, 2.4
PORT_Z = 30.5


def box(x, y, z, size):
    return m.Manifold.cube(size).translate((x, y, z))


def cylinder(x, y, z, radius, height):
    return m.Manifold.cylinder(height, radius, radius, 96).translate((x, y, z))


def rounded(x, y, z, width, depth, height, radius):
    result = box(x + radius, y, z, (width - 2 * radius, depth, height))
    result += box(x, y + radius, z, (width, depth - 2 * radius, height))
    for cx in (x + radius, x + width - radius):
        for cy in (y + radius, y + depth - radius):
            result += cylinder(cx, cy, z, radius, height)
    return result


def port(x, y, z, diameter):
    return m.Manifold.cylinder(5, diameter / 2, diameter / 2, 96).rotate((90, 0, 0)).translate((x, y + 4, z))


def base(ports=True):
    result = rounded(0, 0, 0, L, W, BASE_H, 4)
    result -= rounded(3, 3, FLOOR, 154, 104, BASE_H, 1)
    for x, y in LID_POSTS:
        result += cylinder(x, y, FLOOR - .1, 3.4, BASE_H - FLOOR + .1)
    for x, y in TRAY_POSTS:
        result += cylinder(x, y, FLOOR - .1, 4, TRAY_BOTTOM - FLOOR + .1)
    for x, y in LID_POSTS:
        result -= cylinder(x, y, 32, 1.3, 11)
    for x, y in TRAY_POSTS:
        result -= cylinder(x, y, TRAY_BOTTOM - 6, 1.3, 7)
    if ports:
        for x, d in [(25, 16.4), (65, 3.2), (82, 3.2), (99, 3.2), (116, 3.2)]:
            result -= port(x, 0, PORT_Z, d)
        result -= port(140, 0, PORT_Z, 12.4)
        for x in (30, 80, 130):
            result -= port(x, 107, PORT_Z, 6.5)
    return result


def lid():
    # Exterior face on the bed. At assembly invert Z, then translate to z=45.
    plate = rounded(0, 0, 0, L, W, 3, 4)
    lip = rounded(3.3, 3.3, 2.9, 153.4, 103.4, 3.1, 1)
    lip -= rounded(4.7, 4.7, 2.8, 150.6, 100.6, 3.4, 1)
    for x, y in LID_POSTS:
        lip -= cylinder(x, y, 2.8, 4, 3.4)
    lip -= box(13, 3, 2.8, (24, 7, 3.4))
    result = plate + lip
    for x, y in LID_POSTS:
        result -= cylinder(x, y, -.1, 1.7, 7)
        result -= cylinder(x, y, -.1, 3.1, 1.9)
    return result


def tray():
    result = rounded(12, 12, 0, 136, 86, TRAY_T, 3)
    for x, y in TRAY_POSTS:
        result -= cylinder(x, y, -.1, 1.7, 3)
        result -= m.Manifold.cylinder(1.5, 1.7, 3.2, 96).translate((x, y, .9))
    for x in (36, 80, 124):
        for y in (22, 88):
            result -= rounded(x - 6, y - 1.5, -.1, 12, 3, 3, 1)
    return result.translate((-12, -12, 0))


def mesh(solid):
    native = solid.to_mesh()
    return trimesh.Trimesh(vertices=np.asarray(native.vert_properties)[:, :3], faces=np.asarray(native.tri_verts), process=True)


def export_mesh(name, solid):
    shape = mesh(solid)
    shape.export(OUT / f'{name}.stl')
    # Re-open the actual file, checking the artifact rather than just its source CSG.
    verified = trimesh.load_mesh(OUT / f'{name}.stl')
    assert verified.is_watertight and verified.is_winding_consistent and verified.volume > 0, name
    assert len(verified.split()) == 1, f'{name} contains disconnected bodies'
    assert abs(verified.bounds[0, 2]) < .001, f'{name} is not seated on z=0'
    return verified


parts = {
    '01_base_con_aberturas': base(True),
    '02_tapa': lid(),
    '03_bandeja_universal': tray(),
    '04_base_cerrada_para_perforar': base(False),
}
meshes = {name: export_mesh(name, solid) for name, solid in parts.items()}
assembled_lid = parts['02_tapa'].mirror((0, 0, 1)).translate((0, 0, H))
assembled_tray = parts['03_bandeja_universal'].translate((12, 12, TRAY_BOTTOM))
assert (parts['01_base_con_aberturas'] ^ assembled_lid).volume() < 1e-5, 'Lid collision'
assert (parts['01_base_con_aberturas'] ^ assembled_tray).volume() < 1e-5, 'Tray collision'
assert (assembled_lid ^ assembled_tray).volume() < 1e-5, 'Lid/tray collision'
assembly_bounds = mesh(parts['01_base_con_aberturas'] + assembled_lid).bounds
assert np.allclose(assembly_bounds[1] - assembly_bounds[0], [160, 110, 45], atol=.001)


def three_mf():
    # A single plate with the open base, lid and tray. Millimetres are explicit in 3MF.
    placements = [('01_base_con_aberturas', (0, 0)), ('02_tapa', (170, 0)), ('03_bandeja_universal', (0, 120))]
    resources, build = [], []
    for index, (name, (dx, dy)) in enumerate(placements, 1):
        shape = meshes[name]
        vertices = ''.join(f'<vertex x="{x:.6f}" y="{y:.6f}" z="{z:.6f}"/>' for x, y, z in shape.vertices)
        triangles = ''.join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in shape.faces)
        resources.append(f'<object id="{index}" type="model" name="{name}"><mesh><vertices>{vertices}</vertices><triangles>{triangles}</triangles></mesh></object>')
        build.append(f'<item objectid="{index}" transform="1 0 0 0 1 0 0 0 1 {dx} {dy} 0"/>')
    model = '<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="es" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>' + ''.join(resources) + '</resources><build>' + ''.join(build) + '</build></model>'
    with zipfile.ZipFile(OUT / 'trackfleet_piezas_mm.3mf', 'w', zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        archive.writestr('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        archive.writestr('3D/3dmodel.model', model)


three_mf()

# Workshop drawing shares the same constants as the solid models.
from technical_drawing import create_drawings
create_drawings(OUT, LID_POSTS, TRAY_POSTS, PORT_Z, TRAY_BOTTOM, TRAY_T)


def preview(exploded=True):
    image = Image.new('RGB', (1500, 940), '#f4f6f2')
    # Orthographic depth-buffer rendering of the exact meshes, including openings.
    display = [(parts['01_base_con_aberturas'], '#a2b1bc'),
               (parts['02_tapa'].mirror((0, 0, 1)).translate((0, 0, 86 if exploded else H)), '#6c8394')]
    if exploded:
        display.append((parts['03_bandeja_universal'].translate((12, 12, 53)), '#d4bd88'))
    projected = []
    for solid, color in display:
        shape = mesh(solid)
        vertices = shape.vertices
        raw = np.column_stack((vertices[:, 0]-vertices[:, 1], -.4*(vertices[:, 0]+vertices[:, 1])-1.125*vertices[:, 2]))
        projected.append((shape, color, raw))
    all_points = np.concatenate([item[2] for item in projected])
    minimum, maximum = all_points.min(axis=0), all_points.max(axis=0)
    scale = min(1180/(maximum[0]-minimum[0]), 650/(maximum[1]-minimum[1]))
    offset = np.array([230, 180]) - minimum*scale
    pixels = np.asarray(image).copy()
    depth_buffer = np.full((940, 1500), -np.inf)
    camera = np.array([-4.5, -4.5, 3.2])
    light = np.array([-.3, -.5, 1.0])
    light /= np.linalg.norm(light)
    for shape, color, raw in projected:
        screen_points = raw*scale + offset
        depths = shape.vertices @ camera
        rgb = np.array([int(color[i:i+2], 16) for i in (1, 3, 5)])
        for face in shape.faces:
            points = shape.vertices[face]
            normal = np.cross(points[1]-points[0], points[2]-points[0])
            length = np.linalg.norm(normal)
            if length < 1e-10 or normal @ camera <= 0:
                continue
            a, b, c = screen_points[face]
            denominator = (b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
            if abs(denominator) < 1e-8:
                continue
            low = np.maximum(np.floor(np.minimum(np.minimum(a,b),c)).astype(int), [0,0])
            high = np.minimum(np.ceil(np.maximum(np.maximum(a,b),c)).astype(int), [1499,939])
            xx, yy = np.meshgrid(np.arange(low[0],high[0]+1)+.5, np.arange(low[1],high[1]+1)+.5)
            u = ((b[1]-c[1])*(xx-c[0])+(c[0]-b[0])*(yy-c[1]))/denominator
            v = ((c[1]-a[1])*(xx-c[0])+(a[0]-c[0])*(yy-c[1]))/denominator
            w = 1-u-v
            depth = u*depths[face[0]]+v*depths[face[1]]+w*depths[face[2]]
            target = depth_buffer[low[1]:high[1]+1,low[0]:high[0]+1]
            mask = (u>=-1e-7)&(v>=-1e-7)&(w>=-1e-7)&(depth>target)
            target[mask] = depth[mask]
            color_pixels = pixels[low[1]:high[1]+1,low[0]:high[0]+1]
            brightness = .5+.48*max(0, (normal/length) @ light)
            color_pixels[mask] = np.clip(rgb*brightness, 0, 255).astype(np.uint8)
    image = Image.fromarray(pixels)
    draw = ImageDraw.Draw(image)
    # Prefer portable fonts available on Windows.
    from PIL import ImageFont
    font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 26)
    small = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 20)
    draw.text((55, 40), 'TRACKFLEET  /  CAJA REV C', fill='#294638', font=font)
    draw.text((55, 80), '160 x 110 x 45 mm montada', fill='#45604c', font=small)
    draw.text((55, 120), 'Tapa + bandeja universal + base' if exploded else 'Vista exterior / frente: SOS, indicadores y entrada de cable', fill='#45604c', font=small)
    draw.text((55, 870), 'Geometria de los STL. No incluye boton, conectores, tornillos ni componentes electronicos.', fill='#45604c', font=small)
    image.save(OUT / ('vista_explotada.png' if exploded else 'caja_montada.png'))


preview()
preview(False)
battery = box(40, 25, 3.5, (80, 60, 12))
pcb = box(8, 8, 20, (144, 94, 1.6))
for name, solid in [('base', parts['01_base_con_aberturas']), ('tapa', assembled_lid), ('bandeja', assembled_tray)]:
    assert (battery ^ solid).volume() < 1e-5, f'Battery collision: {name}'
    assert (pcb ^ solid).volume() < 1e-5, f'PCB collision: {name}'
report = {
    'units': 'mm',
    'assembled_dimensions': (assembly_bounds[1]-assembly_bounds[0]).tolist(),
    'revision': 'C',
    'port_center_z_mm': PORT_Z,
    'tray_underside_z_mm': TRAY_BOTTOM,
    'battery_max_envelope_mm': [80, 60, 12],
    'battery_tray_gap_mm': 2.1,
    'pcb_reference_mm': [144, 94, 1.6],
    'pcb_top_z_mm': 21.6,
    'lid_clearance_per_side': .3,
    'lid_base_intersection_mm3': (parts['01_base_con_aberturas'] ^ assembled_lid).volume(),
    'tray_base_intersection_mm3': (parts['01_base_con_aberturas'] ^ assembled_tray).volume(),
    'parts': {name: {'dimensions_mm': shape.extents.tolist(), 'watertight': bool(shape.is_watertight), 'winding_consistent': bool(shape.is_winding_consistent), 'volume_mm3': float(shape.volume), 'triangles': len(shape.faces)} for name, shape in meshes.items()},
}
(OUT / 'verificacion_geometrica.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
print(json.dumps(report, indent=2))
