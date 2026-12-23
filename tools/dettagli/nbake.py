# Blender: cuoce dal modello pesante (HI) a quello leggero (LO) normal map e ombre negli incavi (AO), nelle UV del modello leggero.
# uso: python3 nbake.py <hi.glb> <lo.glb> <uscita_prefisso> <res> <ao_campioni>
import bpy,sys,time
hi,lo,out,RES,AOS=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5])
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
sc.render.engine='CYCLES';sc.cycles.device='CPU'
def load(path,tag):
  before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=path);new=[o for o in bpy.data.objects if o not in before]
  ms=[o for o in new if o.type=='MESH' and o.data.uv_layers and len(o.data.polygons)>50]
  for o in new:
    if o.type=='MESH' and o not in ms: bpy.data.objects.remove(o)
  for o in new:
    if o.name in bpy.data.objects and o.type=='ARMATURE':o.data.pose_position='REST'
  bpy.context.view_layer.update()
  if len(ms)>1:
    for o in bpy.context.scene.objects:o.select_set(False)
    for o in ms:o.select_set(True)
    bpy.context.view_layer.objects.active=ms[0];bpy.ops.object.join()
  o=ms[0];o.name=tag;return o
H=load(hi,'HI');L=load(lo,'LO')
import mathutils
bb=lambda o:[o.matrix_world@mathutils.Vector(c) for c in o.bound_box]
dims=max((max(v[i] for v in bb(H))-min(v[i] for v in bb(H))) for i in range(3))
print('dim',dims,'tris',len(H.data.polygons),len(L.data.polygons),flush=True)
def target(name,noncolor):
  im=bpy.data.images.new(name,RES,RES,alpha=False,float_buffer=False)
  if noncolor: im.colorspace_settings.name='Non-Color'
  for m in L.data.materials:
    n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.nodes.active=n
  return im
for o in sc.objects:o.select_set(False)
H.select_set(True);L.select_set(True);bpy.context.view_layer.objects.active=L
ext=dims*.012;ray=dims*.03
t0=time.time();sc.cycles.samples=4
im=target('nrm',True);bpy.ops.object.bake(type='NORMAL',normal_space='TANGENT',use_selected_to_active=True,cage_extrusion=ext,max_ray_distance=ray,margin=8,margin_type='EXTEND')
im.filepath_raw=out+'_nrm.png';im.file_format='PNG';im.save();print('normal',round(time.time()-t0,1),flush=True)
sc.cycles.samples=AOS;sc.world=bpy.data.worlds.new('w')
im=target('ao',True);bpy.ops.object.bake(type='AO',use_selected_to_active=True,cage_extrusion=ext,max_ray_distance=ray,margin=8,margin_type='EXTEND')
im.filepath_raw=out+'_ao.png';im.file_format='PNG';im.save();print('ao',round(time.time()-t0,1),flush=True)
