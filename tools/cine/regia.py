# Blender (bpy): regia delle scene d'intermezzo.
# Importa la geometria di una zona esportata dal gioco (tools/bake/esporta_zona.py), crea la camera con i suoi
# fotogrammi chiave (curve di Bézier, così ogni movimento parte e arriva dolcemente), un bersaglio che la camera segue
# (vincolo Track To) e la focale; poi registra la camera fotogramma per fotogramma in assets/cine/<scena>.json,
# che il gioco riproduce. Facoltativo: provini a bassa risoluzione per controllare le inquadrature.
# uso: python3 regia.py <cartella_zone> <inquadrature.json> <scena> <cartella_uscita> [provini]
import bpy,json,sys,math,os,numpy as np
from mathutils import Vector
ZD,SPEC,NAME,OUT=sys.argv[1:5];PROV=len(sys.argv)>5
sp=json.load(open(SPEC))[NAME];FPS=30
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.fps=FPS
# gioco (x, y su, z) -> Blender (x, -z, y)
G2B=lambda p:Vector((p[0],-p[2],p[1]))
meta=json.load(open(os.path.join(ZD,sp['zona']+'.json')));raw=np.fromfile(os.path.join(ZD,sp['zona']+'.bin'),dtype=np.float32)
mat=bpy.data.materials.new('alb');mat.use_nodes=True;bs=mat.node_tree.nodes['Principled BSDF'];bs.inputs['Roughness'].default_value=1
at=mat.node_tree.nodes.new('ShaderNodeAttribute');at.attribute_name='alb';mat.node_tree.links.new(at.outputs['Color'],bs.inputs['Base Color'])
o=0
for k,ob in enumerate(meta['objs']):
  n=ob['cnt'];P=raw[o:o+n*3].reshape(-1,3);o+=n*6;C=raw[o:o+n].reshape(-1,3);o+=n
  v=[float(x) for x in ob['key'].split('|')[1].split(',')]
  if max(v[3:])>300 and min(v[3],v[5])<60:continue  # cupole e fondali lontani (il terreno resta)
  P=np.stack([P[:,0],-P[:,2],P[:,1]],1)
  me=bpy.data.meshes.new(f'm{k}');me.vertices.add(n);me.vertices.foreach_set('co',P.ravel());me.loops.add(n);me.loops.foreach_set('vertex_index',np.arange(n,dtype=np.int32))
  nf=n//3;me.polygons.add(nf);me.polygons.foreach_set('loop_start',np.arange(0,n,3,dtype=np.int32));me.update(calc_edges=True)
  ca=me.color_attributes.new('alb','FLOAT_COLOR','CORNER');ca.data.foreach_set('color',np.repeat(np.c_[C,np.ones(nf)],3,axis=0).astype(np.float32).ravel())
  me.materials.append(mat);obj=bpy.data.objects.new(f'o{k}',me);sc.collection.objects.link(obj)
# quote del suolo campionate nel gioco (suolo_<zona>.json, griglia di 1 m); senza file il suolo è a 0
SF=os.path.join(ZD,'suolo_'+sp['zona']+'.json');SU=json.load(open(SF)) if os.path.exists(SF) else None
def gnd(x,z):
  if not SU:return 0.0
  h=SU['h'];fx=(x-SU['x0'])/SU['s'];fz=(z-SU['z0'])/SU['s'];i=max(0,min(len(h[0])-2,int(fx)));j=max(0,min(len(h)-2,int(fz)));u=fx-i;v=fz-j
  return (h[j][i]*(1-u)+h[j][i+1]*u)*(1-v)+(h[j+1][i]*(1-u)+h[j+1][i+1]*u)*v
def pos(p):
  b=G2B([p[0],0,p[2]]);y=p[1]
  if isinstance(y,str):y=gnd(p[0],p[2])+float(y.split('+')[1])
  b.z=y;return b
cam=bpy.data.cameras.new('cam');cam.sensor_fit='VERTICAL';cam.sensor_height=24;co=bpy.data.objects.new('camera',cam);sc.collection.objects.link(co);sc.camera=co
tg=bpy.data.objects.new('bersaglio',None);sc.collection.objects.link(tg)
c=co.constraints.new('TRACK_TO');c.target=tg;c.track_axis='TRACK_NEGATIVE_Z';c.up_axis='UP_Y'
for t,p in sp['cam']:co.location=pos(p);co.keyframe_insert('location',frame=round(t*FPS))
for t,p in sp['tgt']:tg.location=pos(p);tg.keyframe_insert('location',frame=round(t*FPS))
for t,l in sp['lens']:cam.lens=l;cam.keyframe_insert('lens',frame=round(t*FPS))
for idb in (co,tg,cam):
  ad=idb.animation_data
  for fc in ad.action.fcurves if hasattr(ad.action,'fcurves') else [fc for l in ad.action.layers for s in l.strips for cb in s.channelbags for fc in cb.fcurves]:
    for kp in fc.keyframe_points:kp.interpolation='BEZIER';kp.handle_left_type=kp.handle_right_type='AUTO_CLAMPED'
    fc.update()
N=round(sp['dur']*FPS);sc.frame_start=0;sc.frame_end=N
# registrazione della camera: posizione, rotazione (quaternione) e campo visivo verticale, nelle coordinate del gioco
import mathutils
R=mathutils.Matrix.Rotation(-math.pi/2,4,'X')  # Blender z in alto -> gioco y in alto
fr=[]
for f in range(N+1):
  sc.frame_set(f);M=R@co.matrix_world;l,q,s=M.decompose();fov=math.degrees(2*math.atan(12/cam.lens))
  fr.append([round(l.x,3),round(l.y,3),round(l.z,3),round(q.x,5),round(q.y,5),round(q.z,5),round(q.w,5),round(fov,2)])
os.makedirs(OUT,exist_ok=True);json.dump({'fps':FPS,'f':fr},open(os.path.join(OUT,NAME+'.json'),'w'),separators=(',',':'))
print(NAME,'fotogrammi',len(fr),flush=True)
if PROV:
  sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=6;sc.render.resolution_x=384;sc.render.resolution_y=216
  w=bpy.data.worlds.new('w');w.use_nodes=True;w.node_tree.nodes['Background'].inputs['Strength'].default_value=2.2;sc.world=w
  sun=bpy.data.lights.new('sole','SUN');sun.energy=2.5;so=bpy.data.objects.new('sole',sun);so.rotation_euler=(.9,.2,2.2);sc.collection.objects.link(so)
  for i,f in enumerate(np.linspace(0,N,6).astype(int)):
    sc.frame_set(int(f));sc.render.filepath=f'/tmp/prov_{NAME}_{i}.png';bpy.ops.render.render(write_still=True)
