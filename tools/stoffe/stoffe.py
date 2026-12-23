# Blender: stoffe che ondeggiano, con il movimento calcolato da una simulazione di tessuto.
# Per ogni stoffa: simulazione (gravità, vento con turbolenza, bordo superiore fissato), un tratto che si ripete
# senza salti (dissolvenza tra la fine e l'inizio), poi i movimenti principali (analisi delle componenti principali):
# pochi "modi" salvati come forme del modello (morph target) e, per ogni fotogramma, quanto conta ciascun modo.
# Il gioco riproduce i pesi in ciclo: la stoffa si muove come nella simulazione con pochi dati.
# uso: python3 stoffe.py <cartella_uscita> [stoffa ...]
import bpy,bmesh,sys,math,json,os,numpy as np
OUT=sys.argv[1];ONLY=sys.argv[2:];os.makedirs(OUT,exist_ok=True)
def reset():
  bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.fps=24;return sc
def grid(name,w,h,nx,ny):
  bm=bmesh.new();bmesh.ops.create_grid(bm,x_segments=nx,y_segments=ny,size=.5)
  for v in bm.verts:x,y=v.co.x,v.co.y;v.co=(x*w,0,(y+.5)*h-h)  # in piano verticale, bordo superiore a z=0
  uv=bm.loops.layers.uv.new('UVMap')
  for f in bm.faces:
    for l in f.loops:l[uv].uv=(l.vert.co.x/w+.5,l.vert.co.z/h+1)
  me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob);return ob
def simulate(ob,pin_fn,shape_fn,wind,turb,frames,mass=.25,stiff=12,seed=1):
  sc=bpy.context.scene;me=ob.data
  for v in me.vertices:v.co=shape_fn(v.co.copy())
  vg=ob.vertex_groups.new(name='pin');vg.add([v.index for v in me.vertices if pin_fn(v.co)],1.0,'REPLACE')
  cl=ob.modifiers.new('cloth','CLOTH');s=cl.settings;s.quality=8;s.mass=mass;s.tension_stiffness=s.compression_stiffness=stiff;s.bending_stiffness=.4;s.air_damping=1.4;s.vertex_group_mass='pin'
  cl.point_cache.frame_start=1;cl.point_cache.frame_end=frames
  for k,(st,dirv) in enumerate(wind):
    bpy.ops.object.effector_add(type='WIND',rotation=dirv);e=bpy.context.object;e.field.noise=1.2;e.field.seed=seed+k
    import random;R=random.Random(seed*7+k)
    for f in range(1,frames+1,10):  # raffiche: la forza del vento cambia di continuo, e un poco anche la direzione
      e.field.strength=st*R.uniform(.25,1.35);e.field.keyframe_insert('strength',frame=f)
      e.rotation_euler=(dirv[0]+R.uniform(-.25,.25),dirv[1],dirv[2]+R.uniform(-.35,.35));e.keyframe_insert('rotation_euler',frame=f)
  bpy.ops.object.effector_add(type='TURBULENCE');t=bpy.context.object;t.field.strength=turb;t.field.size=.9;t.field.flow=.6;t.field.seed=seed
  sc.frame_start=1;sc.frame_end=frames;P=[];N=[]
  bpy.context.view_layer.update();bpy.ops.ptcache.bake_all(bake=True)
  for f in range(1,frames+1):
    sc.frame_set(f);dg=bpy.context.evaluated_depsgraph_get();em=ob.evaluated_get(dg).to_mesh()
    P.append(np.array([v.co[:] for v in em.vertices]));N.append(np.array([v.normal[:] for v in em.vertices]));ob.evaluated_get(dg).to_mesh_clear()
  return np.array(P),np.array(N)
def loop(A,a,n,o):
  out=[]
  for i in range(n):
    if i<o:w=i/o;w=w*w*(3-2*w);out.append(A[a+n+i]*(1-w)+A[a+i]*w)
    else:out.append(A[a+i])
  return np.array(out)
def export(name,ob,P,N,K,fps):
  F=len(P);mean=P.mean(0);D=(P-mean).reshape(F,-1);U,S,Vt=np.linalg.svd(D,full_matrices=False);modes=Vt[:K];W=D@modes.T  # pesi F x K
  var=(S[:K]**2).sum()/(S**2).sum();Nm=N.mean(0);DN=(N-Nm).reshape(F,-1);MN=np.linalg.lstsq(W,DN,rcond=None)[0]  # normali dei modi
  me=ob.data;ob.modifiers.clear()
  for i,v in enumerate(me.vertices):v.co=mean[i]
  ob.shape_key_add(name='Basis')
  for k in range(K):
    sk=ob.shape_key_add(name=f'modo{k}');m=modes[k].reshape(-1,3)
    for i in range(len(me.vertices)):sk.data[i].co=mean[i]+m[i]
  me['cloth']=json.dumps({'fps':fps,'k':K,'w':np.round(W,4).tolist()})
  for o in bpy.context.scene.objects:o.select_set(o==ob)
  bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),use_selection=True,export_format='GLB',export_morph=True,export_morph_normal=True,export_extras=True,export_apply=False,export_yup=True)
  amp=np.abs(P-mean).max();print('ampiezza max',round(float(amp),3),'per fotogramma',[round(float(np.abs(P[i]-P[i-1]).max()),3) for i in range(1,F,12)])
  print(name,'fotogrammi',F,'modi',K,'varianza spiegata %.3f'%var,'vertici',len(me.vertices),flush=True)
P={}
def tenda():
  # tenda del cortile tra due colonne (Est 1:6): appesa a una corda che si incurva, con le pieghe
  sc=reset();w,h,sag=2.3,1.15,.42;ob=grid('tenda',w,h,30,15)
  def shape(c):u=c.x/w+.5;s=math.sin(u*math.pi)*sag;c.z=c.z-s*(1-(-c.z)/h*.3);c.y=math.sin(u*math.pi*6)*.05;return c
  pin=lambda c:c.z>-math.sin((c.x/w+.5)*math.pi)*sag-.02 and (abs(c.x)>w/2-.02 or abs(c.z+math.sin((c.x/w+.5)*math.pi)*sag)<.02)
  Pp,Nn=simulate(ob,pin,shape,[(85,(math.radians(90),0,math.radians(10))),(40,(math.radians(80),0,math.radians(-30)))],18,200,mass=.18)
  export('tenda',ob,loop(Pp,70,96,28),loop(Nn,70,96,28),6,24)
P['tenda']=tenda
def stendardo():
  # stendardo nella sala del trono: drappo lungo appeso a un'asta, mosso appena dall'aria della sala
  sc=reset();w,h=.95,3.2;ob=grid('stendardo',w,h,10,34)
  Pp,Nn=simulate(ob,lambda c:c.z>-.01,lambda c:c,[(22,(math.radians(90),0,0))],8,250,mass=.35,seed=4)
  export('stendardo',ob,loop(Pp,80,120,36),loop(Nn,80,120,36),4,24)
P['stendardo']=stendardo
for k,f in P.items():
  if ONLY and k not in ONLY:continue
  f()
