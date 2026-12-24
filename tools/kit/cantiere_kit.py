# Blender: kit «mura in costruzione» per il cantiere (Atti III e IV), con gli stessi strumenti di mura_kit.py.
# Tre stadi dello stesso tratto di 4 m (spessore 1,4 m):
#   fondamenta  – i corsi bassi, rimessi sulle vecchie fondamenta, e sopra il riempimento di pietrame tra le due facce;
#   metà        – il muro arriva a metà altezza (Ne 4:6), con l'ultimo corso ancora a gradini;
#   completo    – 5 m, con la cresta pareggiata (i merli li aggiunge il gioco).
# In basso le pietre vecchie, più scure e annerite dal fuoco (Ne 4:2: «le pietre bruciate» tirate fuori dai mucchi),
# in alto quelle nuove, chiare. Poi il ponteggio di pali legati con le corde e la rampa di terra.
# uso: python3 cantiere_kit.py <cartella_uscita> <risoluzione> [pezzo ...]
import sys,os,math,random,bpy,bmesh
from mathutils import Vector,Matrix,noise
HERE=os.path.dirname(os.path.abspath(__file__))
src=open(os.path.join(HERE,'mura_kit.py')).read().split("\nP={}")[0]
argv=sys.argv;sys.argv=[argv[0],argv[1],argv[2]]+argv[3:];exec(src)
T=1.4
def faced(L,top,seed,old_to=1.3,fill_from=None,flat=None):
  """muro a due facce: sotto conci passanti, sopra due facce di conci e in mezzo pietrame (si vede dove la cresta è aperta)"""
  R=random.Random(seed);S=course_wall(L,(lambda x:flat+.6) if flat else top,T=T,seed=seed,miss=0 if flat else .12)
  if flat:  # muro finito: l'ultimo corso è pareggiato a filo
    S2=[]
    for c,d,r,t in S:
      b0,b1=c.z-d[2]/2,c.z+d[2]/2
      if b0>=flat-.08:continue
      if b1>flat:d=(d[0],d[1],flat-b0);c=Vector((c.x,c.y,b0+d[2]/2))
      S2.append((c,d,r,t))
    S=S2
  if not flat:mt=max(top(i*L/60) for i in range(61));S=[q for q in S if q[0].z+q[1][2]/2<=mt+.3]  # nessun concio isolato sopra la cresta
  out=[]
  for c,d,r,t in S:
    old=c.z+d[2]/2<old_to
    t=t*.32 if old else .45+t*.55  # le pietre vecchie hanno i toni scuri della rampa di colore
    out.append((c,d,r,t))
  if fill_from is not None:  # pietrame del riempimento, a filo della cresta
    for i in range(int(L*14)):
      x=R.uniform(.1,L-.1);under=[c.z+d[2]/2 for c,d,r,t in S if abs(c.x-x)<d[0]/2]
      if not under:continue
      z=max(under)+R.uniform(-.06,.05)  # sopra l'ultimo corso posato, tra le due facce
      if z<fill_from:continue
      s=R.uniform(.12,.26);out.append((Vector((x,R.uniform(-.35,.35),z)),(s*R.uniform(.9,1.5),s*R.uniform(.9,1.4),s*.7),Matrix.Rotation(R.uniform(0,3),4,'Z')@Matrix.Rotation(R.uniform(-.4,.4),4,'X'),R.uniform(.05,.3)))
  return out
def soot_old(v):return .55*max(0,1-v.z/1.4)
P2={}
P2['c_fond_a']=lambda:piece('c_fond_a',faced(4,lambda x:jag(31,1.35,.22,1.1)(x),31,fill_from=.9),soot_old)
P2['c_fond_b']=lambda:piece('c_fond_b',faced(4,lambda x:jag(32,1.2,.3,1.4)(x)+.25*max(0,1-abs(x-1)/1.2),32,fill_from=.8),soot_old)
P2['c_meta_a']=lambda:piece('c_meta_a',faced(4,lambda x:2.75 if x<2.4 else 2.3,33,fill_from=2.2),soot_old)  # l'ultimo corso posato solo a metà tratto
P2['c_meta_b']=lambda:piece('c_meta_b',faced(4,lambda x:2.3 if x<1.1 else 2.75,34,fill_from=2.2),soot_old)
P2['c_fine_a']=lambda:piece('c_fine_a',faced(4,None,35,flat=5.0),soot_old)
P2['c_fine_b']=lambda:piece('c_fine_b',faced(4,None,36,old_to=1.8,flat=5.0),soot_old)
# ponteggio: pali (con la corteccia scura), traversi legati con le corde, assi di camminamento
def ponteggio(name,H):
  reset();bm=bmesh.new();tint=bm.faces.layers.float.new('tint');R=random.Random(len(name)*7+int(H*10))
  def cyl(a,b,r,t,seg=7):
    a=Vector(a);b=Vector(b);d=b-a;L=d.length;res=bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r*.9,depth=L)
    q=d.to_track_quat('Z','Y');M=Matrix.Translation((a+b)/2)@q.to_matrix().to_4x4();bmesh.ops.transform(bm,matrix=M,verts=res['verts'])
    for f in {f for v in res['verts'] for f in v.link_faces}:f[tint]=t
  def box(c,dim,t,rz=0):
    res=bmesh.ops.create_cube(bm,size=1);M=Matrix.Translation(c)@Matrix.Rotation(rz,4,'Z')@Matrix.Diagonal((*dim,1));bmesh.ops.transform(bm,matrix=M,verts=res['verts'])
    for f in {f for v in res['verts'] for f in v.link_faces}:f[tint]=t
  ys=[.45,1.45]  # due file di pali, davanti al muro (asse y del pezzo = distanza dal muro)
  xs=[.0,2.0,4.0]
  for x in xs:
    for y in ys:cyl((x+R.uniform(-.04,.04),y,-.3),(x+R.uniform(-.06,.06),y+R.uniform(-.04,.04),H+1.2+R.uniform(0,.3)),.06,R.uniform(0,.15))
  lv=[l for l in [1.25,2.5,3.75,5.0] if l<H+.3]
  for z in lv:
    for y in ys:
      cyl((-.15,y,z),(4.15,y,z+R.uniform(-.03,.03)),.045,R.uniform(.1,.25))
      for x in xs:  # legature di corda attorno agli incroci
        for k in range(3):
          rr=bmesh.ops.create_cone(bm,cap_ends=False,segments=8,radius1=.075,radius2=.075,depth=.03)
          M=Matrix.Translation((x,y,z-.06+k*.045))@Matrix.Rotation(R.uniform(-.3,.3),4,'X');bmesh.ops.transform(bm,matrix=M,verts=rr['verts'])
          for f in {f for v in rr['verts'] for f in v.link_faces}:f[tint]=.95
    for x in xs:cyl((x,.3,z+.05),(x,1.6,z+.05),.04,R.uniform(.1,.25))
    x=0
    while x<4:  # assi, una accanto all'altra, non tutte uguali
      L=min(R.uniform(.9,1.6),4-x)
      for k in range(4):box(Vector((x+L/2,.6+k*.27,z+.12)),(L-.02,.25,.045),R.uniform(.35,.6),R.uniform(-.015,.015))
      x+=L
  cyl((0,ys[1],.1),(4,ys[1],lv[-1]),.035,.2)  # controvento
  bmesh.ops.triangulate(bm,faces=bm.faces[:])
  me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob)
  me.attributes.new('soot','FLOAT','POINT');ob.data.materials.append(mat_wood(name));bake(ob,name);export(ob,name)
def mat_wood(name):
  m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;N=nt.nodes;L=nt.links;bs=N['Principled BSDF']
  at=N.new('ShaderNodeAttribute');at.attribute_name='tint';rp=N.new('ShaderNodeValToRGB');L.new(at.outputs['Fac'],rp.inputs[0])
  e=rp.color_ramp.elements;e[0].color=(.22,.16,.10,1);e[1].color=(.62,.55,.45,1);e.new(.3).color=(.42,.32,.21,1);e.new(.6).color=(.58,.47,.33,1);e[1].position=.9;e.new(.93).color=(.55,.45,.3,1)
  tc=N.new('ShaderNodeTexCoord');wv=N.new('ShaderNodeTexWave');wv.wave_type='BANDS';wv.inputs['Scale'].default_value=9;wv.inputs['Distortion'].default_value=6;L.new(tc.outputs['Object'],wv.inputs['Vector'])
  mx=N.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.35;L.new(rp.outputs[0],mx.inputs[6]);L.new(wv.outputs['Color'],mx.inputs[7])
  L.new(mx.outputs[2],bs.inputs['Base Color']);bs.inputs['Roughness'].default_value=.9;return m
P2['ponteggio_3']=lambda:ponteggio('ponteggio_3',2.7)
P2['ponteggio_5']=lambda:ponteggio('ponteggio_5',5.0)
# rampa di terra battuta con pietre e una passerella di assi, per portare su i conci
def rampa():
  reset();bm=bmesh.new();L=7.0;H=2.6;W=2.2;nx,ny=28,10
  for i in range(nx+1):
    for j in range(ny+1):
      x=i/nx*L;y=(j/ny-.5)*W;t=x/L;z=H*t*(1-.15*math.sin(t*math.pi))*(1-(abs(y)/(W/2))**3*.7)+.08*noise.noise(Vector((x*1.3,y*1.3,.5)))
      if j in(0,ny):z=min(z,.05)+.0
      bm.verts.new((x,y,z-.02))
  bm.verts.ensure_lookup_table()
  for i in range(nx):
    for j in range(ny):a=i*(ny+1)+j;bm.faces.new([bm.verts[a],bm.verts[a+ny+1],bm.verts[a+ny+2],bm.verts[a+1]])
  tint=bm.faces.layers.float.new('tint')
  for f in bm.faces:f[tint]=.15
  R=random.Random(5)
  for k in range(26):  # pietre affioranti nella terra
    x=R.uniform(.3,L-.3);y=R.uniform(-W/2+.15,W/2-.15);t=x/L;z=H*t*(1-.15*math.sin(t*math.pi))*(1-(abs(y)/(W/2))**3*.7);s=R.uniform(.12,.3)
    res=bmesh.ops.create_icosphere(bm,subdivisions=1,radius=s);bmesh.ops.transform(bm,matrix=Matrix.Translation((x,y,z-.04))@Matrix.Diagonal((1.3,1,.6,1)),verts=res['verts'])
    for f in {f for v in res['verts'] for f in v.link_faces}:f[tint]=R.uniform(.5,.8)
  for k in range(11):  # passerella
    x=.4+k*.6;t=x/L;z=H*t*(1-.15*math.sin(t*math.pi))+.1;res=bmesh.ops.create_cube(bm,size=1)
    ang=math.atan(H/L*1.1);bmesh.ops.transform(bm,matrix=Matrix.Translation((x,0,z))@Matrix.Rotation(-ang,4,'Y')@Matrix.Diagonal((.26,.9,.05,1)),verts=res['verts'])
    for f in {f for v in res['verts'] for f in v.link_faces}:f[tint]=.97
  bmesh.ops.triangulate(bm,faces=bm.faces[:])
  me=bpy.data.meshes.new('rampa');bm.to_mesh(me);bm.free();ob=bpy.data.objects.new('rampa',me);bpy.context.scene.collection.objects.link(ob)
  me.attributes.new('soot','FLOAT','POINT');m=mat_stone('rampa')
  e=[n for n in m.node_tree.nodes if n.type=='VALTORGB'][0].color_ramp.elements;e[0].color=(.36,.29,.2,1)
  ob.data.materials.append(m);bake(ob,'rampa');export(ob,'rampa')
P2['rampa']=rampa
for k,f in P2.items():
  if ONLY and k not in ONLY:continue
  f()
