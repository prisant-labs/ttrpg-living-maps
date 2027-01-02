"""Offline Blender CPU recipe for Poly Haven Moon Rock 01. See README.md."""
from pathlib import Path
import hashlib
import json
import struct
import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = Path(__file__).resolve().parent
PRIVATE = OUT.parents[1] / '_local'
WIDTH = .463674
INPUTS = {
    'moon_rock_01_1k.gltf': '004cc353fa0c29572a9ba40535f3716c297466fdf2c650d36deaf9e27eed5ce7',
    'moon_rock_01.bin': 'c6671327046efd27ab1a97c4c716412f209a063184e65f0376e3be6583e8f52a'
}


def check(test, why):
    if not test:
        raise ValueError(why)


def digest(data):
    return dict(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())


def read(name):
    data = (PRIVATE / name).read_bytes()
    check(digest(data)['sha256'] == INPUTS[name], 'Unreviewed input ' + name)
    return data


def write(name, value):
    (OUT / name).write_text(json.dumps(value, indent=2) + '\n', encoding='utf8', newline='\n')


def source_mesh():
    # Fixed, hash-pinned LOD0 only. Never open the paths inside the document.
    doc = json.loads(read('moon_rock_01_1k.gltf'))
    raw = read('moon_rock_01.bin')

    def rows(index, fmt):
        view = doc['bufferViews'][index]
        start = view.get('byteOffset', 0)
        return struct.iter_unpack(fmt, raw[start:start+view['byteLength']])

    vertices, remap = {}, []
    for x, y, z in rows(0, '<fff'):
        remap.append(vertices.setdefault((x, -z, y), len(vertices)))
    faces = [tuple(remap[i] for i in face) for face in rows(3, '<HHH')]
    mesh = bpy.data.meshes.new('reconstruction')
    mesh.from_pydata(list(vertices), [], faces)
    mesh.update()
    return mesh


def align(mesh):
    lo, hi = [Vector([f(v.co[i] for v in mesh.vertices) for i in range(3)])
              for f in (min, max)]
    centre = (lo + hi) / 2
    centre.z = lo.z
    factor = WIDTH / (hi.x - lo.x)
    for v in mesh.vertices:
        v.co = (v.co - centre) * factor
    mesh.update()
    return dict(inputBlenderBounds=[list(lo), list(hi)], scale=factor)


def audit(mesh):
    bm = bmesh.new()
    bm.from_mesh(mesh)
    check(all(e.is_manifold and e.is_contiguous for e in bm.edges), 'Hole or winding')
    check(all(len(f.verts) == 3 and f.calc_area() > 1e-11 for f in bm.faces), 'Bad triangle')
    check(len(bm.verts)-len(bm.edges)+len(bm.faces) == 2 and bm.calc_volume(signed=True) > 0,
          'Topology or orientation')
    seen, stack = set(), [next(iter(bm.verts))]
    while stack:
        point = stack.pop()
        if point not in seen:
            seen.add(point)
            stack.extend(e.other_vert(point) for e in point.link_edges)
    check(len(seen) == len(bm.verts), 'Loose geometry')
    tree = BVHTree.FromBMesh(bm)
    bm.faces.ensure_lookup_table()
    check(all(not set(bm.faces[a].verts).isdisjoint(bm.faces[b].verts)
              for a, b in tree.overlap(tree)), 'Nonadjacent face intersection')
    stats = dict(vertices=len(seen), triangles=len(bm.faces), volumeM3=bm.calc_volume())
    bm.free()
    return tree, stats


def distances(mesh, surface):
    samples = [v.co for v in mesh.vertices] + [f.center for f in mesh.polygons]
    values = sorted(surface.find_nearest(p)[3] for p in samples)
    return dict(samples=len(values), p95M=values[int(len(values)*.95)], maxM=values[-1])


def glb(mesh):
    # Indexed smooth vertices shared within a UV island, with the threshold gate's packed order.
    mesh.calc_loop_triangles()
    vertices, indices = {}, []
    for tri in mesh.loop_triangles:
        for i in tri.loops:
            vertex = mesh.vertices[mesh.loops[i].vertex_index]
            x, z, y = vertex.co
            a, c, b = vertex.normal
            u, v = mesh.uv_layers.active.data[i].uv
            key = ((x, y, -z), (a, b, -c), (u, 1-v))
            indices.append((vertices.setdefault(key, len(vertices)),))
    positions, normals, uv = zip(*vertices)
    payload, views, accessors = bytearray(), [], []

    def add(items, fmt, kind):
        indexed = kind == 'SCALAR'
        blob = b''.join(struct.pack(fmt, *row) for row in items)
        views.append(dict(buffer=0, byteOffset=len(payload), byteLength=len(blob),
                          target=34963 if indexed else 34962))
        payload.extend(blob)
        payload.extend(bytes(-len(payload) % 4))
        accessors.append(dict(bufferView=len(views)-1, componentType=5123 if indexed else 5126,
                              count=len(items), type=kind))

    add(positions, '<fff', 'VEC3')
    bounds = [list(map(f, zip(*positions))) for f in (min, max)]
    accessors[0].update(min=bounds[0], max=bounds[1])
    add(normals, '<fff', 'VEC3')
    add(uv, '<ff', 'VEC2')
    add(indices, '<H', 'SCALAR')
    material = dict(name='stone', pbrMetallicRoughness=dict(
        baseColorFactor=[.2622506618499756, .23839756846427917, .2015562504529953, 1],
        roughnessFactor=.9100000262260437, metallicFactor=0))
    part = dict(attributes=dict(POSITION=0, NORMAL=1, TEXCOORD_0=2), indices=3, mode=4, material=0)
    doc = dict(asset=dict(version='2.0', generator='Living Maps / Blender threshold'),
               scenes=[dict(nodes=[0])], scene=0, nodes=[dict(mesh=0, name='stone')],
               meshes=[dict(primitives=[part])], materials=[material], accessors=accessors,
               bufferViews=views, buffers=[dict(byteLength=len(payload))])
    header = json.dumps(doc, separators=(',', ':')).encode('ascii')
    header += b' ' * (-len(header) % 4)
    data = (struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(payload), len(header), b'JSON')
            + header + struct.pack('<I4s', len(payload), b'BIN\0') + payload)
    (OUT/'stone.glb').write_bytes(data)
    return dict(file='stone.glb', **digest(data), bounds=bounds, triangles=len(indices)//3,
                slots=['stone'], pivot=[0, 0, 0])


def bake(high, low):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 8
    scene.cycles.seed = 0
    target = scene.render.bake
    target.use_selected_to_active = True
    target.margin = 4
    target.margin_type = 'EXTEND'
    target.normal_space = 'TANGENT'
    target.cage_extrusion = .018
    target.max_ray_distance = .036
    mat = bpy.data.materials.new('stone')
    mat.use_nodes = True
    low.data.materials.append(mat)
    texture = mat.node_tree.nodes.new('ShaderNodeTexImage')
    mat.node_tree.nodes.active = texture
    image = bpy.data.images.new('detail', 256, 256, alpha=False)
    image.colorspace_settings.name = 'Non-Color'
    texture.image = image
    high.select_set(True)
    bpy.ops.object.bake(type='NORMAL')
    path = OUT / 'stone-normal.png'
    image.filepath_raw = str(path)
    image.file_format = 'PNG'
    image.save()
    return dict(file=path.name, **digest(path.read_bytes()))


bpy.ops.wm.read_factory_settings(use_empty=True)
high = bpy.data.objects.new('high', source_mesh())
for poly in high.data.polygons:
    poly.use_smooth = True
bpy.context.scene.collection.objects.link(high)
alignment = align(high.data)
source_tree, source = audit(high.data)
low = bpy.data.objects.new('stone', high.data.copy())
bpy.context.scene.collection.objects.link(low)
low.select_set(True)
bpy.context.view_layer.objects.active = low
mod = low.modifiers.new('Reduce', 'DECIMATE')
mod.ratio = 321 / source['triangles']
mod.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=mod.name)
correction = align(low.data)
for poly in low.data.polygons:
    poly.use_smooth = True
low.data.uv_layers.new()
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.12, island_margin=.022)
bpy.ops.object.mode_set(mode='OBJECT')
tree, reduced = audit(low.data)
entry = glb(low.data)
write('entry.json', entry)
write('report.json', dict(blender=bpy.app.version_string, inputHashes=INPUTS,
                          source=source, reduced=reduced, alignment=alignment, correction=correction,
                          sourceToReduced=distances(high.data, tree),
                          reducedToSource=distances(low.data, source_tree),
                          geometry=entry, normal=bake(high, low)))
