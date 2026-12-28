"""Blender background layout. Coordinates in Earth radii. North is +Z."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector
from math import sin, cos, radians, asin, atan
root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 1
scene.cycles.use_denoising = False
scene.render.resolution_x,scene.render.resolution_y = 1440,900
scene.render.resolution_percentage=100
scene.view_settings.view_transform='Standard'
scene.world=bpy.data.worlds.new("Space")
scene.world.color=(0.001,0.002,0.004)
bpy.ops.mesh.primitive_uv_sphere_add(segments=360, ring_count=180,radius=1)
sphere=bpy.context.object
sphere.name="Atlas • 6371 km / unit"
mesh=sphere.data
uv=mesh.uv_layers.active
for face in mesh.polygons:
    for i in face.loop_indices:
        p=mesh.vertices[mesh.loops[i].vertex_index].co
        lon=math.atan2(p.x,-p.y)/math.tau+.5
        if abs(p.x)<1e-6 and p.y>0: lon=1 if face.center.x>0 else 0
        uv.data[i].uv=(lon,asin(max(-1,min(1,p.z)))/math.pi+.5)
mat=bpy.data.materials.new("NASA • BMNG July")
mat.use_nodes=True
nodes=mat.node_tree.nodes
tex=nodes.new("ShaderNodeTexImage")
tex.image=bpy.data.images.load(str(root/"assets/day.jpg"))
em=nodes.new("ShaderNodeEmission")
mat.node_tree.links.new(tex.outputs[0],em.inputs[0])
mat.node_tree.links.new(em.outputs[0],nodes["Material Output"].inputs[0])
mesh.materials.append(mat)
cameras={}
for key,lon,lat,h in [('eu01',5,46,.29),('eu02',10,50,.45),('eu03',2.35,48.86,.17)]:
    a=radians(lon)
    tilt=asin(1/(1+h))-atan(.31/1.22)
    b=radians(lat)-asin((1+h)*sin(tilt))+tilt
    normal=Vector((sin(a)*cos(b),-cos(a)*cos(b),sin(b)))
    north=Vector((-sin(a)*sin(b),cos(a)*sin(b),cos(b)))
    bpy.ops.object.camera_add(location=(1+h)*normal)
    cam=bpy.context.object
    cam.name=key
    cam.rotation_euler=(-normal*cos(tilt)+north*sin(tilt)).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=36*1.22/1.6
    cam.data.clip_start=.001
    scene.camera=cam
    bpy.context.view_layer.update()
    cameras[key]=dict(center=[lon,lat],height=h,tilt=tilt,matrix=[list(v) for v in cam.matrix_world],lens=cam.data.lens,aspect=1.6)
    scene.render.filepath=str(root/f'art/{key}.png')
    bpy.ops.render.render(write_still=True)
scene.camera=bpy.data.objects['eu01']
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/atlas.blend'),compress=True,relative_remap=True)
(root/'art/cameras.json').write_text(json.dumps(cameras,indent=2)+'\n')
