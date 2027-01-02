"""Original threshold kit. Run in background Blender with factory settings."""
from collections import defaultdict
from hashlib import sha256
import json
from math import atan2, ceil, cos, pi, sin, sqrt
from pathlib import Path
import struct

import zlib

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

OUT = Path(__file__).resolve().parent
SIZES = {"090": (.9, 2.2), "120": (1.2, 2.2), "180": (1.8, 2.2), "200": (2., 2.45)}
# Linear RGB, metallic, roughness
PALETTE = {
    "timber": ([.31, .128, .052], 0., .73),
    "iron": ([.12, .105, .093], .76, .42),
    "slate": ([.09, .15, .19], 0., .68),
    "stone": ([.36, .32, .26], 0., .89),
}
SIZE, DENSITY, PAD, MARGIN = 512, 100, 6, 5
CAGE, DISTANCE, SAMPLES = .034, .045, 12
AA = 2
# Author with glTF dimensions, model in Blender.
G = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))


def piece(parts, slot, center, dims, bevel=0, *, turn=0, pitch=0, sides=0, taper=1):
    """Make an applied mesh in metres. Components retain separate closed shells."""
    bm = bmesh.new()
    if sides:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=sides,
                              radius1=.5, radius2=taper*.5, depth=1)
    else:
        bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=Vector(dims), verts=list(bm.verts))
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1,
                        affect='EDGES', clamp_overlap=True)
    transform = G @ Matrix.Rotation(turn, 3, 'Z') @ Matrix.Rotation(pitch, 3, 'X')
    for v in bm.verts:
        v.co = transform @ v.co + G @ Vector(center)
    bm.normal_update()
    mesh = bpy.data.meshes.new(slot)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    parts.append((slot, mesh))


def surround(w, h):
    """Each pair holds the low structural prism and its detailed source."""
    pairs = []

    def member(slot, center, dims, bevel):
        low, high = [], []
        piece(low, slot, center, dims)
        piece(high, slot, center, dims, bevel)
        pairs.append((low, high))
        return high

    # Wear on the sill stays below ground.
    member("stone", (0, -.045, .05), (w, .09, .46), .009)
    for s in (-1, 1):
        x = s * (w/2 + .115)
        plinth = member("stone", (x, .14, 0), (.23, .28, .27), .016)
        piece(plinth, "stone", (x, .23, .136), (.21, .036, .015), .006)
        # Interrupt the applied facing at each hinge to leave a recessed strap seat.
        post = member("timber", (x, (h+.28)/2, 0), (.23, h-.28, .24), .011)
        for a, b in ((.28, .39), (.47, h-.45), (h-.37, h)):
            piece(post, 'timber', (x, (a+b)/2, .123), (.212, b-a, .012), .004)
        for offset in (-.084, .084):
            for a, b in ((.31, .37), (.49, h-.47), (h-.35, h-.05)):
                piece(post, "timber", (x+offset, (a+b)/2, .13),
                      (.023, b-a, .019), .005)
        for y in (.43, h-.41):
            piece(post, "iron", (x, y, .122), (.211, .072, .009), .003)
            piece(post, 'iron', (x-s*.06, y, .136), (.031, .043, .025), .003)
            for u in (-.086, .086):
                piece(post, "iron", (x+u, y, .129), (.026, .026, .012),
                      .002, sides=8, taper=.76)
        # Twin stop cuts and a carved lozenge on the outer stile.
        for y in (.55, h-.53):
            piece(post, "timber", (x, y, .13), (.082, .082, .02), .006, turn=pi/4)
        for j in range(5):
            piece(post, "timber", (x+s*(.024+j*.009), .74+j*.11, .129),
                  (.005, .074+j*.037, .006), .001, turn=s*.033)
    lintel = member("timber", (0, h+.12, 0), (w+.56, .24, .28), .013)
    for s in (-1, 1):
        x = s*(w/2+.115)
        piece(lintel, "timber", (x, h+.12, .14), (.134, .17, .032), .007)
        for y in (.075, .165):
            piece(lintel, "iron", (x, h+y, .154), (.032, .032, .022),
                  .003, sides=8, taper=.74)
    # Split chevrons, with a forged pin at the meeting point.
    for i in range(-2, 3):
        for s in (-1, 1):
            piece(lintel, "timber", (i*.156+s*.034, h+.12, .14),
                  (.024, .119, .019), .004, turn=s*.59)
    piece(lintel, "iron", (0, h+.172, .148), (.03, .03, .024), .003, sides=8)
    return pairs


def door(span, h, side):
    parts = []
    # Positive run points away from the hinge on either hand.
    def add(slot, x, y, z, dims, bevel, turn=0, **opts):
        piece(parts, slot, (-side*x, y, z), dims, bevel, turn=-side*turn, **opts)

    n = ceil(span/.17)
    step = (span-.016)/n
    for i in range(n):
        add("timber", .063+(i+.5)*step, h/2, 0, (step-.002, h-.024, .064), .005)
    for y in (.43, h-.41):
        add("iron", 0, y, 0, (.036, .036, .146), .003, sides=10, pitch=pi/2)
        add("iron", .043, y, .02, (.092, .054, .036), .004)
        add("iron", .052+span*.34, y, .036, (.68*span, .065, .012), .003)
        add("iron", .052+span*.68, y, .036, (.084, .084, .012), .003, pi/4)
        for u in (.1, .32, .54, .68):
            add("iron", .052+span*u, y, .044, (.022, .022, .012),
                .002, sides=8, taper=.63)
        add("timber", .055+span/2, y, -.038, (span-.06, .12, .016), .003)
    run, rise = span-.18, h-.99

    add("timber", .055+span/2, h/2+.01, -.038,
        (.102, sqrt(run**2+rise**2), .016), .003, -atan2(run, rise))
    # Escutcheon with a faceted drop ring.
    x = span-.108
    add("iron", x, 1.07, .036, (.124, .124, .014), .003, pi/4)
    add("iron", x, 1.07, .056, (.047, .047, .04), .004, sides=8)
    for i in range(12):
        a = i*pi/6
        add("iron", x+.051*cos(a), 1.019+.051*sin(a), .072,
            (.012, .03, .013), .002, a)
    return parts


def canopy():
    parts = []
    slope = .34
    piece(parts, 'timber', (0, .181, .035), (2.46, .362, .135), .008)
    for x in (-1.13, -.565, 0, .565, 1.13):
        piece(parts, "timber", (x, .169, .38), (.097, .118, .93), .008, pitch=slope)
    piece(parts, "timber", (0, .004, .826), (2.64, .146, .081), .007)
    for j in range(3):
        # Staggered slate courses bear on stepped battens above the rafters.
        z = .175+j*.268
        depth = .076-.03*j
        piece(parts, "timber", (0, .365-z*.354+depth/2, z),
              (2.61, depth, .075), .003, pitch=slope)
        count = 12 + j%2
        for i in range(count):
            x = ((i+.5)/count-.5)*2.72
            z = .175+j*.268 + .004*sin(i*13+j)
            piece(parts, "slate", (x, .465-z*.354-j*.033, z),
                  (2.72/count-.003, .028, .36), .005, pitch=slope)
    # Open U-shaped rain channel with rolled lip and a fall to the right.
    for y, z, dy, dz in ((-.033, .92, .014, .122), (.002, .977, .071, .011),
                         (.037, .977, .016, .021), (.002, .864, .071, .012)):
        piece(parts, "iron", (0, y, z), (2.77, dy, dz), .003, turn=-.009)
    return parts


def boulder():
    parts = []
    piece(parts, "stone", (0, .103, 0), (.46, .34, .206),
          .026, sides=7, pitch=-pi/2, taper=.81)
    return parts


def project(mesh, face):
    # Long grain along V for standing posts, along U on a horizontal beam.
    n = face.normal
    axis = max(range(3), key=lambda k: abs(n[k]))
    v = Vector((0, 0, 1) if axis != 2 else (0, 1, 0))
    u = v.cross(n).normalized()
    v = n.cross(u).normalized()
    coords = [mesh.vertices[i].co for i in face.vertices]
    return [(p.dot(u), p.dot(v)) for p in coords]


def atlas(pairs):
    faces = []
    for low, _ in pairs:
        mesh = low[0][1]
        uv = mesh.uv_layers.new(name="Bake")
        for f in mesh.polygons:
            coords = project(mesh, f)
            dx, dy = zip(*coords)
            w, h = [ceil((max(a)-min(a))*DENSITY) for a in (dx, dy)]
            faces.append((h, w, uv, list(f.loop_indices), coords, min(dx), min(dy)))
    x = y = row = 0
    rects = []
    for h, w, uv, loops, coords, x0, y0 in sorted(faces, key=lambda r: -r[0]):
        if x+w+2*PAD > SIZE:
            x, y, row = 0, y+row, 0
        assert y+h+2*PAD <= SIZE and x+w+2*PAD <= SIZE
        for i, (u, v) in zip(loops, coords):
            uv.data[i].uv = ((x+PAD+(u-x0)*DENSITY)/SIZE, (y+PAD+(v-y0)*DENSITY)/SIZE)
        rects.append((x+PAD, y+PAD, w, h))
        row = max(row, h+2*PAD)
        x += w+2*PAD
    return rects


def output(file, data):
    (OUT/file).write_bytes(data)
    return dict(file=file, bytes=len(data), sha256=sha256(data).hexdigest())


def glb(name, parts):
    """Write Blender loop triangles directly, keeping only the agreed attributes."""
    views, accessors, primitives, slots, data = [], [], [], [], bytearray()

    def attribute(values, key):
        width = len(values[0])
        idx = key == 'index'
        data.extend(bytes(-len(data) % 4))
        view = dict(buffer=0, byteOffset=len(data), target=34963 if idx else 34962)
        fmt = struct.Struct('<' + ('H' if idx else 'f')*width)
        for row in values:
            data.extend(fmt.pack(*row))
        view["byteLength"] = len(data) - view["byteOffset"]
        acc = dict(bufferView=len(views), componentType=5123 if idx else 5126,
                   count=len(values), type=['', 'SCALAR', 'VEC2', 'VEC3'][width])
        if key == "POSITION":
            for fn in (min, max):
                acc[fn.__name__] = [fn(col) for col in zip(*values)]
        views.append(view)
        accessors.append(acc)
        return len(accessors)-1

    groups = defaultdict(list)
    for slot, mesh in parts:
        groups[slot].append(mesh)
    triangles = 0
    for slot, meshes in groups.items():
        rows, indices = {}, []
        for mesh in meshes:
            mesh.calc_loop_triangles()
            base = {}
            for face in mesh.polygons:
                base.update(zip(face.loop_indices, project(mesh, face)))
            for tri in mesh.loop_triangles:
                for i in tri.loops:
                    p = mesh.vertices[mesh.loops[i].vertex_index].co
                    u, v = base[i]
                    row = (tuple(G.transposed() @ p), tuple(G.transposed() @ tri.normal), (u, -v))
                    if mesh.uv_layers:
                        u, v = mesh.uv_layers[0].data[i].uv
                        row += ((u, 1-v),)
                    indices.append((rows.setdefault(row, len(rows)),))
        keys = ["POSITION", "NORMAL", "TEXCOORD_0", "TEXCOORD_1"]
        attrs = {key: attribute(col, key) for key, col in zip(keys, zip(*rows))}
        primitives.append(dict(attributes=attrs, indices=attribute(indices, "index"),
                               material=len(slots), mode=4))
        triangles += len(indices)//3
        rgb, metal, rough = PALETTE[slot]
        slots.append(dict(name=slot, pbrMetallicRoughness=dict(
            baseColorFactor=rgb+[1], metallicFactor=metal, roughnessFactor=rough)))
    doc = dict(asset=dict(version="2.0", generator="Living Maps / Blender "+bpy.app.version_string),
               scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name=name, mesh=0)],
               meshes=[dict(primitives=primitives)], materials=slots, accessors=accessors,
               bufferViews=views, buffers=[dict(byteLength=len(data))])
    text = json.dumps(doc, separators=(',', ':'), allow_nan=False).encode()
    text += b' ' * (-len(text) % 4)
    data.extend(bytes(-len(data) % 4))
    head = struct.pack('<4sIII4s', b'glTF', 2, 28+len(text)+len(data), len(text), b'JSON')
    binary = head + text + struct.pack('<I4s', len(data), b'BIN\0') + data
    bounds = {f.__name__: [f(col) for col in zip(*(a[f.__name__] for a in accessors if "min" in a))]
              for f in (min, max)}
    return dict(id=name, triangles=triangles, materials=list(groups), **bounds,
                **output(name+'.glb', binary))


def png(image, channels):
    """Store raw linear bytes without display transform, dithering or timestamps."""
    pixels = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(pixels)
    data = pixels.reshape(SIZE, AA, SIZE, AA, 4)[..., :channels]
    if channels == 1:
        # AO is white in empty space. Keep minified atlas gutters neutral.
        data[data == 0] = 1
    data = data.mean(axis=(1, 3))
    if channels == 3:
        n = data * 2 - 1
        data = .5 + .5*n / np.maximum(.001, np.linalg.norm(n, axis=2, keepdims=True))
    rows = np.rint(data[::-1].clip(0, 1)*255).astype('uint8')
    buf = b''.join(b'\x00'+row.tobytes() for row in rows)

    def chunk(key, payload):
        return (struct.pack('>I', len(payload)) + key + payload +
                struct.pack('>I', zlib.crc32(key+payload)))

    header = struct.pack('>IIBBBBB', SIZE, SIZE, 8, 2 if channels == 3 else 0, 0, 0, 0)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
            chunk(b'IDAT', zlib.compress(buf, 9)) + chunk(b'IEND', b''))


def bake(name, pairs):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = SAMPLES
    scene.cycles.seed = 0
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    target, source = [bpy.data.materials.new(label) for label in ('Target', 'Relief')]

    tex = target.node_tree.nodes.new('ShaderNodeTexImage')
    target.node_tree.nodes.active = tex
    tree = source.node_tree
    ao = tree.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = 8
    ao.inputs['Distance'].default_value = DISTANCE
    emit = tree.nodes.new('ShaderNodeEmission')
    tree.links.new(ao.outputs['AO'], emit.inputs['Color'])
    tree.links.new(emit.outputs[0], tree.nodes.get('Material Output').inputs['Surface'])

    def combine(index, material):
        bm = bmesh.new()
        for j, pair in enumerate(pairs):
            for _, part in pair[index]:
                part.transform(Matrix.Translation((4*j, 0, 0)))
                bm.from_mesh(part)
        if index == 0:
            # Keep each cage ray normal to its receiving face, even at the edge.
            bmesh.ops.split_edges(bm, edges=list(bm.edges))
            bm.normal_update()
        mesh = bpy.data.meshes.new(material.name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(material)
        obj = bpy.data.objects.new(material.name, mesh)
        scene.collection.objects.link(obj)
        obj.select_set(True)
        return obj

    high = combine(1, source)
    low = combine(0, target)
    bpy.context.view_layer.objects.active = low
    maps = {}
    for kind, mode, channels in [('normal', 'NORMAL', 3), ('cavity', 'EMIT', 1)]:
        image = bpy.data.images.new(kind, SIZE*AA, SIZE*AA, alpha=False, float_buffer=True)
        image.colorspace_settings.name = 'Non-Color'
        tex.image = image
        result = bpy.ops.object.bake(type=mode, use_selected_to_active=True, use_clear=True,
                                     cage_extrusion=CAGE, max_ray_distance=.065,
                                     normal_space='TANGENT', margin=MARGIN*AA, margin_type='EXTEND')
        assert result == {'FINISHED'}
        maps[kind] = output(name+'-'+kind+'.png', png(image, channels))
        bpy.data.images.remove(image)
    for obj in (low, high):
        bpy.data.objects.remove(obj, do_unlink=True)
    return maps


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    catalog = dict(revision=1, units='m', up='+Y', front='+Z', modules=[], openings={},
                   bake=dict(blender=bpy.app.version_string, size=SIZE, samples=SAMPLES, supersample=AA,
                             cage=CAGE, cavityDistance=DISTANCE, uv=1, padding=PAD, margin=MARGIN))
    modules = catalog["modules"]
    modules.append(glb("stone", boulder()))
    modules.append(glb("eave", canopy()))
    for code, (w, h) in SIZES.items():
        frame = 'frame-'+code
        pairs = surround(w, h)
        rects = atlas(pairs)
        for k, suffix in [(1, ''), (0, '-low')]:
            modules.append(glb(frame+suffix, [p for pair in pairs for p in pair[k]]))
        sides = (-1, 1) if w >= 1.8 else (-1,)
        leaves = []
        for s in sides:
            label = 'leaf-'+code+('-right' if s == 1 else '')
            modules.append(glb(label, door(w/len(sides), h, s)))
            leaves.append(dict(id=label, hinge=[s*(w/2+.055), 0, .16], radians=s*pi/2))
        outlines = []
        for s in (-1, 1):
            a, b = s*w/2, s*(w/2+.23)
            outlines.append([[a, -.135], [b, -.135], [b, .15], [a, .15]])
        record = dict(width=w, height=h, left=[-w/2, 0, 0], right=[w/2, 0, 0],
                      eave=[0, h+.24, 0], leaves=leaves, postsXZ=outlines,
                      sillXZ=[[-w/2,-.18], [w/2,-.18], [w/2,.28], [-w/2,.28]])
        record['maps'] = bake(frame, pairs)
        catalog['openings'][code] = record
        print(frame, 'UV islands', len(rects), flush=True)
    output('catalog.json', (json.dumps(catalog, indent=2)+'\n').encode())


main()
