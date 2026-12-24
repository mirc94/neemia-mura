# Blender (Cycles): fasci di luce che entrano da una finestra in una stanza con pulviscolo.
# Una luce ad area grande come la finestra manda raggi quasi paralleli; davanti, per la versione "grata", le sbarre di legno.
# Il fascio attraversa un volume di aria polverosa (densità che varia a chiazze) e la camera, ortografica e di fianco,
# registra solo la luce diffusa dal pulviscolo. Il gioco usa l'immagine su tre piani incrociati lungo l'asse del fascio.
# uso: python3 raggi.py <cartella_uscita> <larghezza_px> [grata|aperta ...]
import bpy,sys,os,math,numpy as np,cv2
OUT,W=sys.argv[1],int(sys.argv[2]);KINDS=sys.argv[3:] or ['grata','aperta'];os.makedirs(OUT,exist_ok=True)
L=8.0;S=1.1;H=W//4  # fascio lungo 8 m, finestra di 1,1 m; immagine 4:1 (alta 2,2 m: il doppio della finestra, per i bordi sfumati)
def scene(kind):
  bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
  sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=int(os.environ.get('SPP','48'));sc.cycles.use_denoising=True
  sc.cycles.volume_step_rate=.5;sc.cycles.volume_max_steps=512;sc.render.film_transparent=False
  sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[1].default_value=0
  sc.view_settings.view_transform='Standard';sc.render.resolution_x=W;sc.render.resolution_y=H
  # la finestra: luce ad area quadrata, raggi stretti (spread piccolo), che punta lungo +X
  bpy.ops.object.light_add(type='AREA',location=(-.05,0,0),rotation=(0,-math.pi/2,0));li=bpy.context.object;li.data.shape='SQUARE';li.data.size=S;li.data.energy=900;li.data.spread=math.radians(3)
  if kind=='grata':  # sbarre come la grata dello scriptorium: 4 verticali e 4 orizzontali, sottili
    m=bpy.data.materials.new('legno');m.diffuse_color=(0,0,0,1)
    for k in range(-2,3):
      for vert in (0,1):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(.06,0 if vert else 0,0));o=bpy.context.object;o.data.materials.append(m)
        if vert:o.location.y=k*.22;o.scale=(.06,.035,S)
        else:o.location.z=k*.22;o.scale=(.06,S,.035)
        o.visible_camera=False
  # aria polverosa: densità bassa con chiazze lente e qualche filo più denso
  bpy.ops.mesh.primitive_cube_add(size=1,location=(L/2,0,0));v=bpy.context.object;v.scale=(L,S*3,S*3);v.visible_shadow=False
  mt=bpy.data.materials.new('aria');mt.use_nodes=True;N=mt.node_tree.nodes;Lk=mt.node_tree.links;N.clear()
  o=N.new('ShaderNodeOutputMaterial');pv=N.new('ShaderNodeVolumePrincipled');Lk.new(pv.outputs[0],o.inputs['Volume'])
  pv.inputs['Anisotropy'].default_value=.45;pv.inputs['Color'].default_value=(1,.92,.8,1)
  nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=2.2;nz.inputs['Detail'].default_value=6;nz.inputs['Roughness'].default_value=.6
  n2=N.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=4.5;n2.inputs['Detail'].default_value=3
  mr=N.new('ShaderNodeMapRange');Lk.new(nz.outputs[0],mr.inputs[0]);mr.inputs[1].default_value=.35;mr.inputs[2].default_value=.75;mr.inputs[3].default_value=.04;mr.inputs[4].default_value=2.6
  mm=N.new('ShaderNodeMath');mm.operation='MULTIPLY';Lk.new(mr.outputs[0],mm.inputs[0]);m2=N.new('ShaderNodeMapRange');Lk.new(n2.outputs[0],m2.inputs[0]);m2.inputs[3].default_value=.35;m2.inputs[4].default_value=1.6;Lk.new(m2.outputs[0],mm.inputs[1])
  md=N.new('ShaderNodeMath');md.operation='MULTIPLY';md.inputs[1].default_value=.06;Lk.new(mm.outputs[0],md.inputs[0]);Lk.new(md.outputs[0],pv.inputs['Density'])
  v.data.materials.append(mt)
  # camera di fianco, ortografica: inquadra tutto il fascio (8 m) e 2,2 m di altezza
  bpy.ops.object.camera_add(location=(L/2,-10,0),rotation=(math.pi/2,0,0));c=bpy.context.object;c.data.type='ORTHO';c.data.ortho_scale=L;sc.camera=c
  return sc
for kind in KINDS:
  sc=scene(kind);p=os.path.join(OUT,f'_{kind}.exr');sc.render.image_settings.file_format='OPEN_EXR';sc.render.filepath=p
  bpy.ops.render.render(write_still=True);print('reso',kind,flush=True)
  im=bpy.data.images.load(p);a=np.array(im.pixels[:],np.float32).reshape(H,W,4)[::-1,:,:3]
  # normalizza: il gioco decide l'intensità; ai lati e alle due estremità si sfuma a zero
  a=a/np.percentile(a,99.7);a=np.clip(a,0,1.2)
  y=np.linspace(-1,1,H)[:,None];x=np.linspace(0,1,W)[None,:]
  a*=(np.clip(1-np.abs(y)*1.05,0,1)**.5)[...,None]*(np.clip(x/.03,0,1)*np.clip((1-x)/.35,0,1)**1.5)[...,None]
  a=np.clip(a,0,1)**(1/2.2);cv2.imwrite(os.path.join(OUT,f'fascio_{kind}.jpg'),cv2.cvtColor((a*255+.5).astype(np.uint8),cv2.COLOR_RGB2BGR),[cv2.IMWRITE_JPEG_QUALITY,92]);os.remove(p)
  print('fatto',kind,flush=True)
