"""Blender 5.1.2 CPU only. Never load publisher scripts or external materials."""
from pathlib import Path
import json
import hashlib
import ast
import struct
import bpy
import bmesh
from mathutils import Vector

OUT=Path(__file__).resolve().parent
source=OUT.parents[1]/'_local/scan/source.fbx'
assert hashlib.sha256(source.read_bytes()).hexdigest()=='eafd2013c4c65e5ff22c97e16b84d924583ae3f75b1d9912d1002e45caec9cfc'
recipe=(OUT.parent/'threshold/build.py').read_text(encoding='utf8')
helpers=[f for f in ast.parse(recipe).body if isinstance(f,ast.FunctionDef) and f.name in ('digest','export')]
exec(compile(ast.Module(helpers,type_ignores=[]),'build.py','exec'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.fbx_import(filepath=str(source))
scene=bpy.context.scene
for o in scene.objects:
    print(o.name, o.type, list(o.dimensions))
    if o.type=='MESH':
        bm=bmesh.new()
        bm.from_mesh(o.data)
        print(len(o.data.vertices),len(o.data.polygons),len(o.data.uv_layers),sum(not e.is_manifold for e in bm.edges))
        bm.free()
from mathutils.bvhtree import BVHTree
high,=[o for o in scene.objects if o.type=='MESH']
high.name='source'
high.data.transform(high.matrix_world)
high.matrix_world.identity()
high.data.materials.clear()
def material(name):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(.26225,.2384,.20156,1)
    m.roughness=.91
    m.metallic=0
    return m
high.data.materials.append(material('source'))
def bounds(obj):
    return [Vector(tuple(f(v.co[i] for v in obj.data.vertices) for i in range(3))) for f in (min,max)]
def align(obj,width):
    a,b=bounds(obj)
    offset=(a+b)/2
    offset.z=a.z
    scale=width/(b.x-a.x)
    for v in obj.data.vertices:
        v.co=(v.co-offset)*scale
    obj.data.update()
    return scale
old=[list(v) for v in bounds(high)]
scale=align(high,.463674)
low=high.copy()
low.name='stone'
low.data=high.data.copy()
scene.collection.objects.link(low)
bpy.context.view_layer.objects.active=low
low.select_set(True)
high.select_set(False)
modifier=low.modifiers.new('Reduce','DECIMATE')
modifier.ratio=.064
modifier.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier=modifier.name)
adjust=align(low,.463674)
low.data.materials.clear()
mat=material('stone')
low.data.materials.append(mat)
for poly in low.data.polygons:
    poly.material_index=0
    poly.use_smooth=False
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.22,island_margin=.016)
bpy.ops.object.mode_set(mode='OBJECT')
bm=bmesh.new()
bm.from_mesh(low.data)
assert all(e.is_manifold for e in bm.edges)
assert all(f.calc_area()>1e-9 for f in bm.faces)
assert bm.calc_volume()>0
assert len(bm.verts)-len(bm.edges)+len(bm.faces)==2
tree=BVHTree.FromBMesh(bm)
err=sorted(tree.find_nearest(v.co)[3] for v in high.data.vertices)
bm.free()
entry=export(low)
(OUT/'entry.json').write_text(json.dumps(entry,indent=2)+'\n')
print(entry)
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=8
scene.cycles.seed=234
scene.render.bake.margin=3
scene.render.bake.margin_type='EXTEND'
scene.render.bake.normal_space='TANGENT'
scene.render.bake.use_selected_to_active=True
scene.render.bake.cage_extrusion=.016
scene.render.bake.max_ray_distance=.032
mat.use_nodes=True
tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
mat.node_tree.nodes.active=tex
tex.image=image=bpy.data.images.new('scan',256,256,alpha=False)
image.colorspace_settings.name='Non-Color'
high.select_set(True)
bpy.ops.object.bake(type='NORMAL')
normal=OUT/'stone-normal.png'
image.filepath_raw=str(normal)
image.file_format='PNG'
image.save()
report=dict(fbx=digest(source),geometry=entry,normal=digest(normal),sourceBoundsBlenderXYZ=old,
            sourceTriangles=len(high.data.polygons),width=.463674,scale=scale,lowCorrection=adjust,
            sourceToLowMaxM=err[-1],sourceToLowP95M=err[int(.95*len(err))],manifold=True,
            origin='https://www.sharetextures.com/models/nature/stone-5',license='CC0')
(OUT/'report.json').write_text(json.dumps(report,indent=2)+'\n')
