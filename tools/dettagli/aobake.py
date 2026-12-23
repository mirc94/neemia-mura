# Blender: ombre negli incavi (AO) cotte sul modello pesante, nelle sue UV (le stesse del modello leggero, che ne deriva)
# uso: python3 aobake.py <hi.glb> <uscita.png> <res> <campioni>
import bpy,sys,time
hi,out,RES,AOS=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=AOS
sc.world=bpy.data.worlds.new('w')
bpy.ops.import_scene.gltf(filepath=hi)
for o in sc.objects:
  if o.type=='ARMATURE':o.data.pose_position='REST'
ms=[o for o in sc.objects if o.type=='MESH' and o.data.uv_layers and len(o.data.polygons)>50]
for o in [o for o in sc.objects if o.type=='MESH' and o not in ms]:bpy.data.objects.remove(o)
im=bpy.data.images.new('ao',RES,RES,alpha=False);im.colorspace_settings.name='Non-Color'
for o in ms:
  for m in o.data.materials:
    n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.nodes.active=n
for o in sc.objects:o.select_set(False)
for o in ms:o.select_set(True)
bpy.context.view_layer.objects.active=ms[0]
import mathutils
dims=max(max((o.matrix_world@mathutils.Vector(c))[i] for o in ms for c in o.bound_box)-min((o.matrix_world@mathutils.Vector(c))[i] for o in ms for c in o.bound_box) for i in range(3))
sc.world.light_settings.distance=dims*.08
t=time.time();bpy.ops.object.bake(type='AO',margin=8,margin_type='EXTEND')
im.filepath_raw=out;im.file_format='PNG';im.save();print('ao',round(time.time()-t,1),'dist',round(dims*.08,3),flush=True)
