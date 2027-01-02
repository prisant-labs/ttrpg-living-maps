"""Original timber entrance kit. Run with Blender in background from repository root."""
from pathlib import Path
from math import radians, sin, cos, pi
import hashlib
import json
import struct

import bpy
import bmesh
from mathutils import Matrix, Vector

OUT = Path(__file__).resolve().parent
WORK = OUT.parents[1] / "_local" / "threshold"
WORK.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 16
scene.cycles.seed = 234
scene.render.threads_mode = 'FIXED'
scene.render.threads = 4
scene.render.bake.margin = 4
scene.render.bake.margin_type = 'EXTEND'
scene.render.bake.normal_space = 'TANGENT'
scene.render.bake.use_selected_to_active = True
scene.render.bake.cage_extrusion = .058
scene.render.bake.max_ray_distance = .125
RES = 512
palette = {
    "timber": ("824627", .73, 0),
    "stone": ("8c867c", .91, 0),
    "iron": ("514840", .43, .78),
    "slate": ("445363", .68, 0)
}
materials = {}
for slot, (hexrgb, rough, metal) in palette.items():
    m = materials[slot] = bpy.data.materials.new(slot)
    m.diffuse_color = [((int(hexrgb[k:k+2], 16)/255 + .055)/1.055)**2.4 for k in (0, 2, 4)] + [1.]
    m.roughness, m.metallic = rough, metal


def xyz(x, y, z):
    """Authoring dimensions are specified in the target Y-up frame."""
    return Vector((x, -z, y))


class Model:
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.slots = []

    def part(self, slot, centre, size, radius=0, tilt=0, turn=0, sides=0, wear=0):
        if slot not in self.slots:
            self.slots.append(slot)
        bm = self.bm
        if sides:
            vertices = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=sides,
                                              radius1=.5, radius2=.5, depth=1.)['verts']
        else:
            vertices = bmesh.ops.create_cube(bm, size=1.)['verts']
        # Local lengths are in metres. No unapplied transform enters the asset.
        sx, sy, sz = size
        rotate = Matrix.Rotation(radians(tilt), 3, 'X') @ Matrix.Rotation(radians(turn), 3, 'Y')
        for v in vertices:
            x, y, z = v.co
            k = 1 + wear * sin(16*x - 9*y + 3*z)
            v.co = rotate @ Vector((x*sx*k, y*sz*k, z*sy)) + xyz(*centre)
        if radius:
            edges = list(dict.fromkeys(e for v in vertices for e in v.link_edges))
            bmesh.ops.bevel(bm, geom=edges, offset=radius, segments=1, affect='EDGES',
                              clamp_overlap=True, profile=.5)
        # All previous polygons already have a nonzero slot.
        for face in bm.faces:
            if not face.material_index:
                face.material_index = 1 + self.slots.index(slot)

    def make(self, bake_atlas=False):
        mesh = bpy.data.meshes.new(self.name)
        for f in self.bm.faces:
            f.material_index -= 1
        # Canonicalize polygon winding start and order before triangulation
        # and baking. Blender may enumerate bevel faces differently per run.
        faces = []
        for face in self.bm.faces:
            points = [tuple(round(n, 6) or 0. for n in v.co) for v in face.verts]
            start = points.index(min(points))
            faces.append((face.material_index, points[start:]+points[:start]))
        faces.sort()
        coords = {}
        polygons = [[coords.setdefault(p, len(coords)) for p in points] for _, points in faces]
        mesh.from_pydata(list(coords), [], polygons)
        for poly, (idx, _) in zip(mesh.polygons, faces):
            poly.material_index = idx
        self.bm.free()
        mesh.update()
        obj = bpy.data.objects.new(self.name, mesh)
        scene.collection.objects.link(obj)
        for name in self.slots:
            mesh.materials.append(materials[name])
        # Consistent right-handed face projections preserve bevel UVs even at grazing angles.
        # For the low frame UV0 is a padded atlas. UV1 stores metric grain coordinates.
        if bake_atlas:
            mesh.uv_layers.new(name='Atlas')
        uv = mesh.uv_layers.new(name='Metres')
        for poly in mesh.polygons:
            normal = poly.normal
            tangent = Vector((0, 0, 1)) if abs(normal.z) < .78 else Vector((0, 1, 0))
            u = tangent.cross(normal).normalized()
            v = normal.cross(u)
            for i in poly.loop_indices:
                p = mesh.vertices[mesh.loops[i].vertex_index].co
                uv.data[i].uv = (p.dot(u), p.dot(v))
        if bake_atlas:
            pack(mesh)
            mesh.uv_layers.active_index = 0
            mesh.uv_layers[0].active_render = True
        return obj


def pack(mesh):
    # A dedicated padded rectangle per planar face. Sort long edges first.
    projected = mesh.uv_layers[1].data
    atlas = mesh.uv_layers[0].data
    rects = []
    for f in mesh.polygons:
        coords = [projected[i].uv.copy() for i in f.loop_indices]
        w, h = [max(p[d] for p in coords) - min(p[d] for p in coords) for d in range(2)]
        if h > w:
            w, h = h, w
            coords = [Vector((p.y, -p.x)) for p in coords]
        origin = Vector((min(p.x for p in coords), min(p.y for p in coords)))
        rects.append((h, w, f, [p-origin for p in coords]))
    scale = 160
    pad = 6
    while scale > 48:
        x = y = line = 0
        for h, w, f, pts in sorted(rects, key=lambda r: -r[0]):
            width, height = int(w*scale)+1+2*pad, int(h*scale)+1+2*pad
            if x+width > RES:
                x, y, line = 0, y+line, 0
            if y+height > RES or width > RES:
                break
            for i, p in zip(f.loop_indices, pts):
                atlas[i].uv = ((x+pad+p.x*scale)/RES, (y+pad+p.y*scale)/RES)
            line = max(line, height)
            x += width
        else:
            print("Atlas texels per metre", scale)
            return
        scale -= 1
    raise ValueError('Increase the atlas resolution')


def frame(width, height, low=False):
    tag = f'{round(width*100):03}'
    model = Model('frame-'+tag+('-low' if low else ''))
    part = model.part
    bevel = 0 if low else .014
    # Flush sill, dressed plinth and lapped lintel. No fixed piece enters the aperture.
    part('stone', (0, -.045, .105), (width, .09, .55), bevel)
    part('timber', (0, height+.125, .008), (width+.58, .25, .41), bevel)
    for s in (-1, 1):
        x = s*(width/2+.124)
        part('stone', (x, .216, .018), (.248, .432, .46), bevel)
        part('timber', (x, (height+.432)/2, .006), (.242, height-.432, .356), bevel)
        if low:
            continue
        part('stone', (x+.012*s, .446, .015), (.272, .075, .48), .011)
        part('timber', (x, height-.076, .01), (.248, .149, .433), .01)
        for offset in (-.076, .076):
            part('timber', (x+offset, (height+.35)/2, .191), (.03, height-.76, .028), .008)
        # Forged ferrules and pegged lap joints. Hinge seats are recessed between shoulders.
        for y in (.59, height-.285):
            part('iron', (x, y, .188), (.228, .16, .014), .004)
            for dy in (-.063, .063):
                part('iron', (x, y+dy, .203), (.237, .03, .027), .005)
            for dx in (-.075, .075):
                part('iron', (x+dx, y, .205), (.032, .023, .032), .004, tilt=90, sides=8)
        for y in (height+.06, height+.184):
            part('timber', (x, y, .217), (.047, .026, .047), .006, tilt=90, sides=8)
        # Little stepped diamond inlays in an elongated lozenge.
        for dy, r in ((-.156, .052), (0, .105), (.156, .052)):
            part('iron', (x, height*.559+dy, .19), (r, r, .022), .004, turn=45)
        part('timber', (x, height*.559, .206), (.055, .055, .024), .004, turn=45)
    if not low:
        for dy in (.04, .21):
            part('timber', (0, height+dy, .222), (width+.49, .036, .035), .008)
        for i in range(-2, 3):
            part('iron', (i*.13, height+.125, .218), (.067, .067, .022), .005, turn=45)
    return model.make(low)


def eave(width, height):
    model = Model(f'eave-{round(width*100):03}')
    part = model.part
    length = width+.93
    # A shallow lean-to with visible barge boards and overlapping slate courses.
    part('timber', (0, height+.464, .37), (length, .086, .84), .011, tilt=19)
    for s in (-1, 1):
        x = (width/2+.107)*s
        part('timber', (x, height+.245, .344), (.116, .125, .72), .012)
        part('timber', (x, height+.022, .389), (.092, .094, .581), .01, tilt=-44)
        part('timber', (s*(length/2-.042), height+.477, .376), (.086, .155, .842), .012, tilt=19)
    part('timber', (0, height+.319, .737), (length+.026, .162, .085), .009)
    for row in range(3):
        count = 12 + row%2
        dx = (length-.153)/count
        for j in range(count):
            part('slate', ((j-(count-1)/2)*dx, height+.45+row*.101+.003*sin(j), .643-row*.261),
                 (dx-.004, .036, .337+.009*sin(3*j)), .004, tilt=19)
    # Drip channel with open ends and iron clips.
    for z in (.79, .884):
        part('iron', (0, height+.318, z), (length+.04, .065, .011))
    part('iron', (0, height+.289, .838), (length+.04, .012, .1))
    for j in (-2, -1, 0, 1, 2):
        part('iron', (j*length*.217, height+.288, .83), (.028, .02, .135), .003)
    return model.make()


def leaf():
    # 0.90 m half of the 1.80 m trial. Hinge is at the local origin.
    model = Model('leaf')
    for i in range(6):
        model.part('timber', (.075+.149*i, 1.103, -.04), (.148, 2.177, .08), .006)
    for y in (.406, 1.791):
        model.part('iron', (.338, y, .012), (.67, .072, .025), .006)
        model.part('iron', (.682, y, .013), (.087, .087, .026), .005, turn=45)
        model.part('iron', (0, y, 0), (.05, .164, .05), .004, sides=8)
        for x in (.093, .276, .56):
            model.part('iron', (x, y, .029), (.028, .021, .028), .004, tilt=90, sides=8)
    model.part('iron', (.791, 1.04, .012), (.09, .15, .024), .005)
    model.part('iron', (.791, 1.04, .049), (.048, .08, .048), .006, tilt=90, sides=8)
    return model.make()


def stone():
    model = Model('stone')
    model.part('stone', (0, .098, 0), (.476, .196, .381), .039, sides=9, wear=.16)
    return model.make()


def digest(path):
    data = path.read_bytes()
    return dict(sha256=hashlib.sha256(data).hexdigest(), bytes=len(data))


def export(obj):
    """One identity node per module, indexed triangles grouped by surface."""
    mesh = obj.data
    mesh.calc_loop_triangles()
    bounds = [[round(fn((p.co.x, p.co.z, -p.co.y)[k] for p in mesh.vertices), 6)
               for k in range(3)] for fn in (min, max)]
    payload = bytearray()
    views, accessors, primitives, slots = [], [], [], []

    def attribute(items, components):
        start = len(payload)
        for item in items:
            payload.extend(struct.pack('<H' if components == 1 else '<'+'f'*components, *item))
        views.append(dict(buffer=0, byteOffset=start, byteLength=len(payload)-start,
                          target=34963 if components == 1 else 34962))
        while len(payload) % 4:
            payload.extend(b'\0')
        acc = dict(bufferView=len(views)-1, componentType=5123 if components == 1 else 5126,
                   count=len(items), type='SCALAR' if components == 1 else 'VEC'+str(components))
        accessors.append(acc)
        return len(accessors)-1

    for idx, mat in enumerate(mesh.materials):
        slots.append(dict(name=mat.name, pbrMetallicRoughness=dict(
            baseColorFactor=list(mat.diffuse_color), metallicFactor=mat.metallic,
            roughnessFactor=mat.roughness)))
        vertices, indices, triangles = {}, [], []
        for tri in mesh.loop_triangles:
            if tri.material_index != idx:
                continue
            corners = []
            for i in tri.loops:
                x, z, y = mesh.vertices[mesh.loops[i].vertex_index].co
                a, c, b = mesh.polygons[tri.polygon_index].normal
                key = ((x, y, -z), (a, b, -c)) + tuple((uv.data[i].uv.x, 1-uv.data[i].uv.y)
                                                        for uv in mesh.uv_layers)
                corners.append(tuple(tuple(round(n, 6) or 0. for n in group) for group in key))
            triangles.append(min(tuple(corners[i:]+corners[:i]) for i in range(3)))
        # BMesh may visit disconnected solids in different orders between runs.
        for triangle in triangles:
            for key in triangle:
                indices.append((vertices.setdefault(key, len(vertices)),))
        attrs = {}
        for semantic, values in zip(('POSITION', 'NORMAL', 'TEXCOORD_0', 'TEXCOORD_1'), zip(*vertices)):
            attrs[semantic] = attribute(values, len(values[0]))
            if semantic == 'POSITION':
                accessors[-1].update(min=list(map(min, zip(*values))), max=list(map(max, zip(*values))))
        primitives.append(dict(attributes=attrs, indices=attribute(indices, 1), mode=4, material=idx))
    gltf = dict(asset=dict(version='2.0', generator='Living Maps / Blender threshold'),
                scenes=[dict(nodes=[0])], scene=0, nodes=[dict(mesh=0, name=obj.name)],
                meshes=[dict(primitives=primitives)], materials=slots, accessors=accessors,
                bufferViews=views, buffers=[dict(byteLength=len(payload))])
    header = json.dumps(gltf, separators=(',', ':')).encode('ascii')
    header += b' '*(-len(header) % 4)
    path = OUT / (obj.name+'.glb')
    path.write_bytes(struct.pack('<4s4I', b'glTF', 2, 28+len(header)+len(payload), len(header), 0x4E4F534A)
                     + header + struct.pack('<2I', len(payload), 0x004E4942) + payload)
    return dict(file=path.name, **digest(path), bounds=bounds, triangles=len(mesh.loop_triangles),
                slots=[m.name for m in mesh.materials], pivot=[0, 0, 0])


def bake(high, low):
    for item in scene.objects:
        item.hide_render = item not in (high, low)
        item.select_set(item in (high, low))
    bpy.context.view_layer.objects.active = low
    targets = []
    for i, mat in enumerate(low.data.materials):
        mat = mat.copy()
        low.data.materials[i] = mat
        mat.use_nodes = True
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        mat.node_tree.nodes.active = tex
        targets.append(tex)
    for mat in high.data.materials:
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        ao = nodes.new('ShaderNodeAmbientOcclusion')
        ao.inputs['Distance'].default_value = .081
        ao.samples = 8
        emit = nodes.new('ShaderNodeEmission')
        mat.node_tree.links.new(ao.outputs['Color'], emit.inputs['Color'])
        mat.node_tree.links.new(emit.outputs[0], nodes.get('Material Output').inputs['Surface'])
    maps = {}
    for kind, name in [('NORMAL', 'normal'), ('EMIT', 'ao')]:
        image = bpy.data.images.new(name, RES, RES, alpha=False)
        image.colorspace_settings.name = 'Non-Color'
        for tex in targets:
            tex.image = image
        bpy.ops.object.bake(type=kind)
        path = OUT / ('frame-200-'+name+'.png')
        image.filepath_raw = str(path)
        image.file_format = 'PNG'
        image.save()
        maps[name] = dict(file=path.name, **digest(path))
    return maps


models = [(w, 2.45 if w == 2 else 2.2) for w in (2., .9, 1.2, 1.8)]
entries = []
for width, height in models:
    hi = frame(width, height)
    lo = frame(width, height, True)
    entry = dict(width=width, height=height, high=export(hi), low=export(lo),
                 eave=export(eave(width, height)), hinges=[[-width/2, 0, 0], [width/2, 0, 0]],
                 plan=[[s*(width/2+.136), .015, .272, .48] for s in (-1, 1)])
    if width == 2:
        pair = hi, lo
    entries.append(entry)
result = dict(revision=1, unit="m", up="+Y", exterior="+Z", frames=entries, stone=export(stone()),
              leaf=export(leaf()), blender=bpy.app.version_string)
result["rights"] = dict(creator="Living Maps project with Codex", source="build.py",
                        evidence="README.md", webPreview=True, offlineBundle=True,
                        sourceArt=True, redistribution=True)
result["recovery"] = "Use the retained procedural frame and existing door."
result["bake"] = dict(frame="frame-200-low.glb", uv=0, resolution=RES, samples=scene.cycles.samples,
                      space="tangent +Y", extrusion=.058, maximumRay=.125, aoDistance=.081,
                      marginPixels=scene.render.bake.margin)
bpy.ops.wm.save_as_mainfile(filepath=str(WORK/'threshold.blend'))
result["maps"] = bake(*pair)
(OUT/'manifest.json').write_text(json.dumps(result, indent=2)+'\n', encoding='utf8', newline='\n')
print('Finished Blender threshold kit')
