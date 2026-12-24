# Blender: simulazione di fiamme (Mantaflow) registrata come piccola animazione a fotogrammi (flipbook) per il gioco.
# uso: python3 fuoco.py <tipo: torcia|braciere> <cartella_frame>
import bpy,sys,os,math
T,OUT=sys.argv[1],sys.argv[2];os.makedirs(OUT,exist_ok=True)
NF=int(os.environ.get('NF','32'));WARM=int(os.environ.get('WARM','40'));RES=int(os.environ.get('RES','56'))
TW,TH=int(os.environ.get('TW','128')),int(os.environ.get('TH','256'))
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
# tipi: torcia = emettitore piccolo e alto (testa di stoffa con pece), braciere = brace larga e bassa
if T=='torcia':dom=(0.5,0.5,1.0);em=('cyl',.06,.10);fuel=1.6;vort=.25
else:dom=(1.0,1.0,1.3);em=('cyl',.28,.05);fuel=1.0;vort=.35
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,dom[2]/2-.08));D=bpy.context.object;D.scale=dom;D.name='dominio'
bpy.ops.mesh.primitive_cylinder_add(radius=em[1],depth=em[2],location=(0,0,em[2]/2));E=bpy.context.object;E.name='brace'
# il bordo dell'emettitore un po' irregolare: lingue di fuoco diverse
m=E.modifiers.new('d','DISPLACE');tx=bpy.data.textures.new('n','CLOUDS');tx.noise_scale=.08;m.texture=tx;m.strength=.03
mod=D.modifiers.new('fluid','FLUID');mod.fluid_type='DOMAIN';ds=mod.domain_settings
ds.domain_type='GAS';ds.resolution_max=RES;ds.cache_type='ALL';ds.cache_directory=os.path.join(OUT,'_cache');ds.cache_frame_start=1;ds.cache_frame_end=WARM+2*NF+2
ds.use_noise=False;ds.vorticity=vort;ds.burning_rate=.75;ds.flame_smoke=.15;ds.flame_vorticity=.6;ds.flame_ignition=1.25;ds.flame_max_temp=1.75
ds.alpha=1.0;ds.beta=1.6;ds.use_dissolve_smoke=True;ds.dissolve_speed=8;ds.time_scale=1.0
for o in ds.__class__.bl_rna.properties.keys():pass
mf=E.modifiers.new('fluid','FLUID');mf.fluid_type='FLOW';fs=mf.flow_settings;fs.flow_type='FIRE';fs.flow_behavior='INFLOW';fs.fuel_amount=fuel;fs.surface_distance=.6
fs.use_initial_velocity=True;fs.velocity_coord=(0,0,.4);fs.flow_source='MESH'
# una debole turbolenza, come aria che si muove nella stanza
bpy.ops.object.effector_add(type='TURBULENCE',location=(0,0,.5));tb=bpy.context.object;tb.field.strength=.6 if T=='torcia' else 1.0;tb.field.size=.25;tb.field.flow=0
sc.frame_start=1;sc.frame_end=WARM+2*NF+2
bpy.context.view_layer.objects.active=D
print('bake...',flush=True);bpy.ops.fluid.bake_all();print('bake fatto',flush=True)
# materiale: solo la fiamma emette luce (corpo nero), il fumo è quasi trasparente
mt=bpy.data.materials.new('fiamma');mt.use_nodes=True;N=mt.node_tree.nodes;L=mt.node_tree.links;N.clear()
o=N.new('ShaderNodeOutputMaterial');v=N.new('ShaderNodeVolumePrincipled');L.new(v.outputs[0],o.inputs['Volume'])
v.inputs['Density'].default_value=.0;v.inputs['Blackbody Intensity'].default_value=1.0
a=N.new('ShaderNodeAttribute');a.attribute_name='flame';mm=N.new('ShaderNodeMath');mm.operation='MULTIPLY';mm.inputs[1].default_value=6.0;L.new(a.outputs['Fac'],mm.inputs[0]);L.new(mm.outputs[0],v.inputs['Emission Strength'])
cr=N.new('ShaderNodeValToRGB');L.new(a.outputs['Fac'],cr.inputs[0]);e=cr.color_ramp.elements;e[0].position=0;e[0].color=(.9,.12,.01,1);e[1].position=1;e[1].color=(1,.85,.45,1);k=e.new(.45);k.color=(1,.42,.06,1)
L.new(cr.outputs[0],v.inputs['Emission Color'])
D.data.materials.append(mt);E.hide_render=True
# camera ortografica di fianco, sfondo trasparente: il gioco somma la luce (blending additivo)
H=dom[2]+.0;bpy.ops.object.camera_add(location=(0,-4,D.location.z),rotation=(math.pi/2,0,0));C=bpy.context.object;C.data.type='ORTHO';C.data.ortho_scale=H;sc.camera=C
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=int(os.environ.get('SPP','12'));sc.cycles.use_denoising=False;sc.render.film_transparent=True
sc.cycles.volume_step_rate=2.0;sc.cycles.volume_max_steps=256
sc.render.resolution_x=TW;sc.render.resolution_y=TH;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_depth='16'
sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[1].default_value=0
sc.view_settings.view_transform='Standard'
for f in range(WARM,WARM+2*NF):
  sc.frame_set(f);sc.render.filepath=os.path.join(OUT,f'f{f-WARM:03d}.exr');bpy.ops.render.render(write_still=True);print('frame',f-WARM,flush=True)
