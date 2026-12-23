# Blender (bpy): cuoce la luce indiretta di una zona del gioco in un'unica lightmap.
# uso: python3 bake.py <prefisso> <risoluzione> <campioni>
import bpy,bmesh,json,sys,math,time,numpy as np
pre,RES,SPP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
meta=json.load(open(pre+'.json'))
# il terreno esterno e gli oggetti enormi restano solo ostacoli
REG=[float(x) for x in sys.argv[5].split(',')] if len(sys.argv)>5 else None
for ob in meta['objs']:
  v=[float(x) for x in ob['key'].split('|')[1].split(',')];sz=v[3:]
  if max(sz[0],sz[2])>36: ob['occ']=True
  if REG and not (REG[0]<=v[0]<=REG[1] and REG[2]<=v[2]<=REG[3]): ob['occ']=True
  ob['skip']=max(sz)>300  # cupole e fondali lontani: fuori dalla scena di Blender
raw=np.fromfile(pre+'.bin',dtype=np.float32)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=SPP;sc.cycles.max_bounces=5;sc.cycles.diffuse_bounces=4;sc.cycles.glossy_bounces=0;sc.cycles.transmission_bounces=0;sc.cycles.sample_clamp_indirect=8
# three: y in alto -> blender: z in alto  (x,y,z)->(x,-z,y)
def cv(a):a=a.reshape(-1,3);return np.stack([a[:,0],-a[:,2],a[:,1]],1)
img=bpy.data.images.new('lightmap',RES,RES,float_buffer=True,alpha=False)
mat=bpy.data.materials.new('alb');mat.use_nodes=True;nt=mat.node_tree;bs=nt.nodes['Principled BSDF'];bs.inputs['Roughness'].default_value=1.0
at=nt.nodes.new('ShaderNodeAttribute');at.attribute_name='alb';nt.links.new(at.outputs['Color'],bs.inputs['Base Color'])
tx=nt.nodes.new('ShaderNodeTexImage');tx.image=img;nt.nodes.active=tx
o=0;targets=[];t0=time.time()
for k,ob in enumerate(meta['objs']):
  n=ob['cnt'];P=cv(raw[o:o+n*3]);o+=n*3;o+=n*3;C=raw[o:o+n].reshape(-1,3);o+=n
  if ob['skip']:continue
  me=bpy.data.meshes.new(f'm{k}');me.vertices.add(n);me.vertices.foreach_set('co',P.ravel());me.loops.add(n);me.loops.foreach_set('vertex_index',np.arange(n,dtype=np.int32))
  nf=n//3;me.polygons.add(nf);me.polygons.foreach_set('loop_start',np.arange(0,n,3,dtype=np.int32));me.update(calc_edges=True)
  ca=me.color_attributes.new('alb','FLOAT_COLOR','CORNER');col=np.repeat(np.c_[C,np.ones(nf)],3,axis=0);ca.data.foreach_set('color',col.astype(np.float32).ravel())
  ta=me.attributes.new('tid','INT','FACE');ta.data.foreach_set('value',np.arange(nf,dtype=np.int32))
  me.materials.append(mat);obj=bpy.data.objects.new(f'o{k}',me);sc.collection.objects.link(obj)
  if not ob['occ']:
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4);bm.to_mesh(me);bm.free();targets.append((k,obj))
print('mesh',len(meta['objs']),'targets',len(targets),round(time.time()-t0,1),flush=True)
# UV per la lightmap: proiezione intelligente su tutti gli oggetti insieme, densità uniforme, impacchettamento unico
for ob in sc.objects:ob.select_set(False)
for k,obj in targets:obj.data.uv_layers.new(name='LM');obj.select_set(True)
bpy.context.view_layer.objects.active=targets[0][1]
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0.0,area_weight=0.0,correct_aspect=True,scale_to_bounds=False)
bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(rotate=True,rotate_method='CARDINAL',margin=0.0035)
bpy.ops.object.mode_set(mode='OBJECT');print('uv',round(time.time()-t0,1),flush=True)
# luci come nel gioco (unità fisiche di three.js -> Blender)
for i,L in enumerate(meta['lights']):
  t=L['type'];c=L['c'];p=cv(np.array(L['p'],dtype=np.float32))[0]
  if t=='DirectionalLight':
    d=cv(np.array(L['t'],dtype=np.float32))[0]-p;ld=bpy.data.lights.new(f'L{i}','SUN');ld.energy=L['i'];ld.angle=math.radians(1.5)
  elif t=='PointLight':ld=bpy.data.lights.new(f'L{i}','POINT');ld.energy=4*math.pi*L['i'];ld.shadow_soft_size=.08
  elif t=='SpotLight':
    d=cv(np.array(L['t'],dtype=np.float32))[0]-p;ld=bpy.data.lights.new(f'L{i}','SPOT');ld.energy=4*math.pi*L['i'];ld.spot_size=2*L['angle'];ld.spot_blend=L.get('pen',0);ld.shadow_soft_size=.1
  else: continue
  ld.color=c;lo=bpy.data.objects.new(f'L{i}',ld);lo.location=p;sc.collection.objects.link(lo)
  if t!='PointLight':
    import mathutils;lo.rotation_euler=mathutils.Vector(d).to_track_quat('-Z','Y').to_euler()
# cielo: sostituisce la luce ambiente del gioco (emisfero + ambiente), che nel gioco viene ridotta dove c'è la luce cotta
amb=sum(L['i'] for L in meta['lights'] if L['type']=='HemisphereLight')+meta.get('envI',0)
hc=[L['c'] for L in meta['lights'] if L['type']=='HemisphereLight'];hc=hc[0] if hc else [1,1,1]
w=bpy.data.worlds.new('w');w.use_nodes=True;bg=w.node_tree.nodes['Background'];bg.inputs['Color'].default_value=(*hc,1);bg.inputs['Strength'].default_value=float(sys.argv[4]) if len(sys.argv)>4 and sys.argv[4] else amb/math.pi;sc.world=w
print('ambiente',amb,flush=True)
for ob in sc.objects:ob.select_set(False)
for k,obj in targets:obj.select_set(True);obj.data.uv_layers['LM'].active=True
bpy.context.view_layer.objects.active=targets[0][1]
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'INDIRECT'},margin=6,margin_type='EXTEND',uv_layer='LM')
print('bake',round(time.time()-t0,1),flush=True)
px=np.array(img.pixels[:],dtype=np.float32).reshape(RES,RES,4)[...,:3];np.save(pre+'_lm.npy',px)
# UV per ogni vertice originale (ordine non indicizzato di three.js)
o=0;UV=[];keys=[]
for k,ob in enumerate(meta['objs']):
  n=ob['cnt'];P=cv(raw[o:o+n*3]);o+=n*7
  if ob['occ']:continue
  obj=bpy.data.objects[f'o{k}'];me=obj.data;uvl=me.uv_layers['LM'].data;tid=me.attributes['tid'].data
  uv=np.zeros((n,2),dtype=np.float32)
  co=np.empty(len(me.vertices)*3,dtype=np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
  lv=np.empty(len(me.loops),dtype=np.int32);me.loops.foreach_get('vertex_index',lv)
  lu=np.empty(len(me.loops)*2,dtype=np.float32);uvl.foreach_get('uv',lu);lu=lu.reshape(-1,2)
  ls=np.empty(len(me.polygons),dtype=np.int32);me.polygons.foreach_get('loop_start',ls);lt=np.empty(len(me.polygons),dtype=np.int32);me.polygons.foreach_get('loop_total',lt)
  td=np.empty(len(me.polygons),dtype=np.int32);tid.foreach_get('value',td)
  for f in range(len(me.polygons)):
    t=td[f];
    for j in range(lt[f]):
      L_=ls[f]+j;p=co[lv[L_]];q=P[t*3:t*3+3];m=int(np.argmin(((q-p)**2).sum(1)));uv[t*3+m]=lu[L_]
  UV.append(uv);keys.append(ob['key'])
U=np.concatenate(UV);np.save(pre+'_uv.npy',U);json.dump({'keys':keys,'counts':[len(u) for u in UV]},open(pre+'_uv.json','w'))
print('done',round(time.time()-t0,1),U.shape,float(px.max()),float(np.percentile(px,99)),flush=True)
