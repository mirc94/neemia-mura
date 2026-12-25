# Blender (Bullet, corpi rigidi): crolli e macerie simulati, registrati e riprodotti nel gioco.
#  travi   : la catasta di travi bruciate della Porta della Valle che cede (Ne 2:13; se si fa troppo rumore nell'enigma)
#  macerie : le pietre della Porta della Fonte spinte di lato e che rotolano quando si apre il varco (Ne 2:14)
#  cesta   : la terra e i sassi che scivolano dalla cesta di un portatore
# Le coordinate sono quelle del gioco (y in alto); Blender lavora con z in alto: si converte all'ingresso e all'uscita.
# Uscita: assets/crolli/<nome>.json (forme dei corpi) e <nome>.bin (Int16: per fotogramma e per corpo x,y,z in mm e quaternione)
# uso: python3 crolli.py <cartella_uscita> [travi|macerie|cesta ...]
import bpy,bmesh,sys,os,math,json,numpy as np
from mathutils import Matrix,Euler,Vector,Quaternion
OUT=sys.argv[1];ONLY=sys.argv[2:];os.makedirs(OUT,exist_ok=True);FPS=30
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)));Ci=C.inverted()  # gioco -> Blender: (x,y,z) -> (x,-z,y)
def reset(frames):
  bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.frame_start=1;sc.frame_end=frames
  bpy.ops.rigidbody.world_add();w=sc.rigidbody_world;w.point_cache.frame_start=1;w.point_cache.frame_end=frames;w.substeps_per_frame=40;w.solver_iterations=30;return sc
def ground(y=0,fr=.8):
  bpy.ops.mesh.primitive_cube_add(size=2,location=(0,0,y-1));g=bpy.context.object;g.scale=(40,40,1);bpy.ops.rigidbody.object_add(type='PASSIVE');g.rigid_body.friction=fr;g.rigid_body.collision_margin=.004;g.rigid_body.collision_shape='BOX';return g
def body(o,mass,fr=.7,bo=.1,shape='CONVEX_HULL',damp=(.15,.25)):
  bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.rigidbody.object_add();rb=o.rigid_body;rb.mass=mass;rb.friction=fr;rb.restitution=bo;rb.collision_shape=shape;rb.collision_margin=.004;rb.linear_damping,rb.angular_damping=damp;o.select_set(False);return o
def place(o,M_game):o.matrix_world=C@M_game@Ci
def rock_mesh(seed,s):
  r=np.random.default_rng(seed);bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1)
  for v in bm.verts:k=.72+r.random()*.5;v.co=Vector((v.co.x*k*(1+r.random()*.3),v.co.y*k*(.75+r.random()*.3),v.co.z*k*(1+r.random()*.2)))*s
  me=bpy.data.meshes.new('r');bm.to_mesh(me);bm.free();return me
def record(sc,objs,frames,name,shapes,extra={},start=1,origin=(0,0,0)):
  O=Vector(origin)
  bpy.ops.ptcache.bake_all(bake=True);frames=frames-start+1;data=np.zeros((frames,len(objs),7),np.int16)
  for f in range(start,start+frames):
    sc.frame_set(f)
    for i,o in enumerate(objs):
      M=Ci@o.matrix_world@C;t=M.to_translation()-O;q=M.to_quaternion()
      data[f-start,i,:3]=np.clip(np.round(np.array(t)*1000),-32767,32767);data[f-start,i,3:]=np.round(np.array([q.x,q.y,q.z,q.w])*32767)
  data.tofile(os.path.join(OUT,name+'.bin'));json.dump(dict(origin=list(origin),fps=FPS,frames=frames,bodies=len(objs),shapes=shapes,**extra),open(os.path.join(OUT,name+'.json'),'w'),separators=(',',':'))
  print(name,'fatto',frames,'fotogrammi',len(objs),'corpi',flush=True)
def game_matrix(p,e,order='XYZ'):return Matrix.Translation(Vector(p))@Euler(e,order).to_matrix().to_4x4()
# ---------------------------------------------------------------- travi
def travi():
  # la catasta a incastro: due travi di base (lungo la profondità), due di traverso sopra, una in cima. Cadono una alla volta e si assestano (fotogrammi 1-60, non registrati).
  # Poi la trave di base a sinistra scivola via di colpo (lo sbaglio nell'enigma): i traversi si inclinano e la trave in cima rotola giù
  S0=60;F=S0+110;sc=reset(F);ground(-1.42,.9)
  HP=math.pi/2
  L=[(-.72,-1.27,0,2.6,0,0,0),(.72,-1.27,.05,2.4,0,0,0),(0,-.98,.62,2.6,0,HP,0),(.05,-.98,-.6,2.5,0,HP,.06),(.05,-.69,0,2.3,0,.1,0)]  # a incastro: base, traverso, cima
  objs=[];shapes=[]
  for i,(x,y,z,ln,rz,ry,rx) in enumerate(L):
    bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.scale=(.28,ln,.28);bpy.ops.object.transform_apply(scale=True)
    place(o,game_matrix((x,y,z),(rx,ry,rz),'YXZ' if False else 'XYZ'));body(o,40*ln,.85,.02,'BOX',(.25,.5));objs.append(o);shapes.append(dict(k='trave',w=.28,h=.28,l=ln))
    o.rigid_body.kinematic=True;o.keyframe_insert('rigid_body.kinematic',frame=1)
    if i==0:  # la base sinistra resta ferma finché non viene tirata via
      o.keyframe_insert('location',frame=S0+2);o.location.x-=.75;o.keyframe_insert('location',frame=S0+8);o.keyframe_insert('rigid_body.kinematic',frame=S0+8);o.rigid_body.kinematic=False;o.keyframe_insert('rigid_body.kinematic',frame=S0+9)
    else:o.keyframe_insert('rigid_body.kinematic',frame=4+i*9);o.rigid_body.kinematic=False;o.keyframe_insert('rigid_body.kinematic',frame=5+i*9)
  record(sc,objs,F,'travi',shapes,start=S0)
# ---------------------------------------------------------------- macerie
def macerie():
  # 1) le pietre cadono da una griglia a cupola (nessuna tocca l'altra) sui tre cumuli di terra e si assestano: è il mucchio fermo del gioco
  # 2) da quella posa, chi sgombera le getta di lato una dopo l'altra (dal lato sud verso nord): ognuna parte con una spinta
  #    verso l'esterno del passaggio, poi è la fisica a farla rotolare giù dal cumulo e fermarsi
  def build(poses=None,F=120):
    sc=reset(F);ground(0,.85);r=np.random.default_rng(14);objs=[];shapes=[];RS=[rock_mesh(100+s_,1.0) for s_ in range(6)]
    for zz in (1.6,4,6.4):
      bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=1,location=(33,-zz,-.04));m=bpy.context.object;m.scale=(1.85,1.33,.51);bpy.ops.object.transform_apply(scale=True)
      bpy.ops.rigidbody.object_add(type='PASSIVE');m.rigid_body.collision_shape='CONVEX_HULL';m.rigid_body.friction=.95
      if poses is not None:  # la terra del cumulo viene portata via con le ceste: il cumulo si abbassa
        m.rigid_body.kinematic=True
        for f,zz2 in ((1,-.04),(30,-.04),(110,-.4)):m.location.z=zz2;m.keyframe_insert('location',index=2,frame=f)
    for zz in (1.6,4,6.4):
      P=[(x,y,z) for x in np.arange(-1.05,1.06,.62) for z in np.arange(-.8,.81,.62) for y in np.arange(.75,2.3,.62) if y<.8+1.1*max(0,1-(x/1.3)**2-(z/1.05)**2)]
      for (dx,y,dz) in P:
        x=33+dx+(r.random()-.5)*.08;z=zz+dz+(r.random()-.5)*.08;rot=tuple(r.random()*6 for _ in range(3))
        if r.random()<.72:
          s=.1+r.random()**1.5*.17;k=int(r.integers(0,6));o=bpy.data.objects.new('p',RS[k].copy());bpy.context.collection.objects.link(o);[setattr(v,'co',v.co*s) for v in o.data.vertices]
          place(o,game_matrix((x,y,z),rot));body(o,2400*s**3*4,.8,.12);shapes.append(dict(k='sasso',f=k,s=s))
        else:
          w,h,dd=.3+r.random()*.22,.18+r.random()*.14,.24+r.random()*.2;bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.scale=(w,dd,h);bpy.ops.object.transform_apply(scale=True)
          place(o,game_matrix((x,y,z),((r.random()-.5)*.6,rot[1],(r.random()-.5)*.6)));body(o,2200*w*h*dd,.8,.06,'BOX');shapes.append(dict(k='concio',w=w,h=h,d=dd,soot=bool(r.random()<.35)))
        objs.append(o)
    if poses is not None:
      for o,M in zip(objs,poses):
        g=Ci@M@C;t=g.to_translation();gx,gz=t.x,t.z;side=1 if gx>=33 else -1;inpass=abs(gx-33)<1.4
        st=3+int((gz-.6)*7)+int(r.integers(0,4))  # la fila di chi sgombera avanza verso nord
        sp=(1.3+r.random()*1.6) if inpass else (.25+r.random()*.4);up=(.6+r.random()*.8) if inpass else .2
        o.matrix_world=M;o.rigid_body.kinematic=True;o.keyframe_insert('location',frame=1);o.keyframe_insert('rotation_euler',frame=1)
        o.keyframe_insert('location',frame=st);o.keyframe_insert('rotation_euler',frame=st)
        d=Vector((side*sp,0,up))/FPS*3  # 3 fotogrammi di spinta (in Blender: x di lato, z in alto)
        o.location=o.location+d;o.rotation_euler.y+=side*.25;o.keyframe_insert('location',frame=st+3);o.keyframe_insert('rotation_euler',frame=st+3)
        o.keyframe_insert('rigid_body.kinematic',frame=st+3);o.rigid_body.kinematic=False;o.keyframe_insert('rigid_body.kinematic',frame=st+4)
        for fc in (o.animation_data.action.fcurves if hasattr(o.animation_data.action,'fcurves') else []):
          for kp in fc.keyframe_points:kp.interpolation='LINEAR'
    return sc,objs,shapes,RS
  sc,objs,shapes,RS=build(None,90);bpy.ops.ptcache.bake_all(bake=True);sc.frame_set(90);poses=[o.matrix_world.copy() for o in objs]
  sc,objs,shapes,RS=build(poses,120)
  RV=[[list(v.co) for v in me.vertices] for me in RS];RF=[[list(p.vertices) for p in me.polygons] for me in RS]
  record(sc,objs,120,'macerie',shapes,dict(rocks=dict(v=RV,f=RF),mound=dict(rx=1.85,rz=1.33,h=.51,z=[1.6,4,6.4],sink=[30,110,.36])),start=1,origin=(33,0,4))
# ---------------------------------------------------------------- cesta
def cesta():
  F=95;sc=reset(F);ground(0,.95);r=np.random.default_rng(3);objs=[];shapes=[]
  # la cesta che il portatore, chinandosi presso le mura, inclina in avanti (a circa 1 m da terra): terra e sassi scivolano fuori verso +z nel gioco
  # pareti e fondo fatti di piccole assi (box): collisioni affidabili; una sola forma composta che si inclina
  bpy.ops.mesh.primitive_cube_add(size=.02,location=(0,0,1.0));piv=bpy.context.object;bpy.ops.rigidbody.object_add(type='PASSIVE');piv.rigid_body.kinematic=True;piv.rigid_body.collision_shape='COMPOUND'  # forma composta: fondo e assi figli
  def kin(o):
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.rigidbody.object_add(type='PASSIVE');o.rigid_body.collision_shape='BOX';o.rigid_body.friction=.9;o.select_set(False);o.parent=piv;o.matrix_parent_inverse=piv.matrix_world.inverted()
  bpy.ops.mesh.primitive_cylinder_add(vertices=14,radius=.3,depth=.05,location=(0,0,.86));kin(bpy.context.object);bpy.context.object.rigid_body.collision_shape='CONVEX_HULL'
  for i in range(14):
    a_=i/14*2*math.pi;rr=.26;bpy.ops.mesh.primitive_cube_add(size=1,location=(math.cos(a_)*rr,math.sin(a_)*rr,1.0),rotation=(0,0,a_));o=bpy.context.object;o.scale=(.04,.13,.28);bpy.ops.object.transform_apply(scale=True);o.rotation_euler=(0,-.15,a_)
    kin(o)
  for f,a_ in ((1,0),(20,0),(32,math.radians(115)),(50,math.radians(115)),(62,0)):piv.rotation_euler=(a_,0,0);piv.keyframe_insert('rotation_euler',frame=f)
  RS=[rock_mesh(200+s,1.0) for s in range(4)];RV=[[list(v.co) for v in me.vertices] for me in RS];RF=[[list(p.vertices) for p in me.polygons] for me in RS]
  for i in range(21):
    s=.03+r.random()**2*.022;k=int(r.integers(0,4));o=bpy.data.objects.new('t',RS[k].copy());bpy.context.collection.objects.link(o);[setattr(v,'co',v.co*s) for v in o.data.vertices]
    HX=[(0,0)]+[(math.cos(j/6*6.283)*.135,math.sin(j/6*6.283)*.135) for j in range(6)];hx=HX[i%7];o.location=(hx[0],hx[1],.97+(i//7)*.14);body(o,2000*s**3*4,.9,.05,'CONVEX_HULL',(.3,.6));shapes.append(dict(k='zolla' if r.random()<.75 else 'sasso',f=k,s=s));objs.append(o)  # a strati, senza toccarsi
  # (la terra si assesta nella cesta prima che si inclini: i primi 17 fotogrammi non si registrano)
  record(sc,objs,F,'cesta',shapes,dict(rocks=dict(v=RV,f=RF)),start=18)
for k,f in dict(travi=travi,macerie=macerie,cesta=cesta).items():
  if not ONLY or k in ONLY:f()
