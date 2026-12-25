# Blender: l'asino, modellato da zero (scheletro di volumi, superficie unica, colori sui vertici) con le clip idle e walk.
# Usato per gli asini da carico del cantiere e per l'animale che Neemia cavalca di notte (Ne 2:12; la Bibbia dice «animale»:
# che sia un asino è una scelta del gioco). Guarda verso -Y; metri veri: circa 1,08 m alla spalla.
# uso: python3 asino.py <uscita_anim.glb> <uscita_statico.glb>
import bpy,sys,os,math,numpy as np,bmesh
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import comune as C
from mathutils import Vector,Matrix,noise
OUT,OUTS=sys.argv[-2:];bpy.ops.wm.read_factory_settings(use_empty=True)
mb=bpy.data.metaballs.new('m');mb.resolution=.022;mb.render_resolution=.022;mb.threshold=.6;mo=bpy.data.objects.new('m',mb);bpy.context.collection.objects.link(mo)
def limb(a,b,ra,rb,sx=1.,n=None):
  a,b=Vector(a),Vector(b);L=(b-a).length;n=n or max(2,int(L/(min(ra,rb)*.55))+1)
  for i in range(n):
    t=i/(n-1);e=mb.elements.new(type='ELLIPSOID');e.co=a.lerp(b,t);r=ra+(rb-ra)*t;e.radius=1.;e.size_x=r*1.75*sx;e.size_y=r*1.75;e.size_z=r*1.75;e.stiffness=2.
# tronco (raggi veri), collo, testa
limb((0,.40,.86),(0,.12,.80),.185,.205);limb((0,.12,.80),(0,-.30,.83),.205,.19);limb((0,-.30,.87),(0,-.40,.84),.17,.14)
limb((0,.42,.92),(0,.50,.84),.15,.12);limb((0,-.36,.95),(0,-.62,1.20),.135,.092,.72);limb((0,-.60,1.23),(0,-.70,1.24),.092,.092,.85)
limb((0,-.70,1.22),(0,-.95,1.04),.088,.056,.85);limb((0,-.93,1.045),(0,-.975,1.02),.058,.054,1.)
J={}
for s,k in(('L',1),('R',-1)):
  x=k*.115
  limb((k*.09,-.33,.80),(x,-.30,.60),.10,.066);limb((x,-.30,.60),(x,-.32,.36),.055,.036);limb((x,-.32,.36),(x,-.31,.35),.043,.043);limb((x,-.32,.34),(x,-.315,.12),.028,.026);limb((x,-.315,.115),(x,-.345,.045),.033,.04)
  limb((k*.09,.40,.82),(x,.33,.60),.125,.082);limb((x,.33,.60),(x,.47,.41),.062,.041);limb((x,.47,.41),(x,.468,.395),.045,.043);limb((x,.465,.39),(x,.43,.13),.031,.028);limb((x,.43,.12),(x,.40,.045),.033,.04)
bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(mo.evaluated_get(dg));bpy.data.objects.remove(mo)
o=bpy.data.objects.new('Asino',me);bpy.context.collection.objects.link(o)
bm=bmesh.new();bm.from_mesh(me)
for _ in range(3):bmesh.ops.smooth_vert(bm,verts=bm.verts[:],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
P=np.array([v.co for v in bm.verts]);print('corpo',len(P),P.min(0).round(3),P.max(0).round(3),flush=True)
def tube(ring_fn,n,m=10,cap=True):
  R=[[bm.verts.new(p) for p in ring_fn(i/(n-1),m)] for i in range(n)]
  for a,b in zip(R,R[1:]):
    for j in range(m):bm.faces.new((a[j],a[(j+1)%m],b[(j+1)%m],b[j]))
  if cap:
    for r in(R[0][::-1],R[-1]):bm.faces.new(r)
  return [v for r in R for v in r]
tag={}
# orecchie lunghe, a cucchiaio
for k in(1,-1):
  A=Vector((k*.045,-.615,1.275));D=Vector((k*.34,.20,1)).normalized();X=D.cross(Vector((0,-1,0))).normalized();Y=X.cross(D)
  if Y.y>0:Y=-Y
  def ear(t,m,A=A,D=D,X=X,Y=Y):
    w=.040*(math.sin(math.pi*min(1,.18+t*.82))**.75)+.004;c=A+D*(t*.235)
    return [c+X*(w*math.cos(u))+Y*(.012*math.sin(u)-.018*(1-(math.cos(u))**2)*(math.sin(u)>0)*(1 if .08<t<.93 else 0)+.010*abs(math.cos(u))) for u in [2*math.pi*j/m for j in range(m)]]
  for v in tube(ear,12,14):tag[v]='orecchio'
# criniera corta e dritta
def mane(t,m):
  y=-.34-.31*t;z=1.085+.235*t+.03*math.sin(math.pi*t);h=.045*math.sin(math.pi*min(1,.12+t*.8))+.012;c=Vector((0,y,z))
  N=Vector((0,.62,.78));return [c+Vector((.013*math.cos(u),0,0))+N*(h*max(0,math.sin(u))*(1+.12*noise.noise(Vector((t*60,u,0))))-.03*(math.sin(u)<0)) for u in [2*math.pi*j/m for j in range(m)]]
for v in tube(mane,34,10):tag[v]='scuro'
def tail(t,m):
  c=Vector((0,.60+.07*math.sin(t*1.7),.93-.52*t+.03*math.sin(t*3)));r=.017*(1-.35*t) if t<.6 else .012+.026*math.sin(math.pi*min(1,(t-.6)/.4*.86+.1))
  return [c+Vector((r*math.cos(u),r*math.sin(u),0)) for u in [2*math.pi*j/m for j in range(m)]]
for v in tube(tail,18,8):tag[v]='coda'
ex=float(np.abs(P[(np.abs(P[:,1]+.755)<.02)&(np.abs(P[:,2]-1.215)<.02)][:,0]).max());print('occhio x',round(ex,3),flush=True)
for k in(1,-1):   # occhi
  for v in bmesh.ops.create_uvsphere(bm,u_segments=12,v_segments=8,radius=.015)['verts']:v.co=v.co+Vector((k*(ex-.0045),-.755,1.215));tag[v]='occhio'
bm.normal_update();vs=bm.verts[:];kind=[tag.get(v,'') for v in vs];Pw=np.array([v.co for v in vs]);Nr=np.array([v.normal for v in vs]);bm.to_mesh(me);bm.free()
# ---------- colori: mantello grigio-bruno, muso, pancia e giro occhi chiari, riga dorsale con la croce sulle spalle, zoccoli scuri
g=np.array([.44,.39,.345]);lt=np.array([.63,.58,.51]);dk=np.array([.15,.125,.11])
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
col=me.color_attributes.new('Col','FLOAT_COLOR','POINT');me.color_attributes.active_color=col;out=np.ones((len(vs),4),np.float32)
for i,(p,n,k) in enumerate(zip(Pw,Nr,kind)):
  x,y,z=p;q=Vector(p);c=g*(1+.16*noise.noise(q*9)+.12*noise.noise(Vector((x*60,y*22,z*22))))
  if k in('scuro',):c=dk*(1+.3*noise.noise(q*40))
  elif k=='occhio':c=np.array([.03,.022,.018])
  elif k=='coda':c=c*(1-ss(.62,.5,z))+dk*ss(.62,.5,z)
  elif k=='orecchio':
    t=(z-1.275)/.23;c=c*(.95) if n[1]>-.1 else lt*.78;c=c*(1-ss(.78,.95,t))+dk*ss(.78,.95,t)
  else:
    c=c+(lt-c)*ss(-.35,-.95,n[2])*(.55<z<.95)*(abs(y)<.5)*.9                       # pancia
    if y<-.82:c=c+(lt-c)*ss(-.82,-.92,y)                                             # muso
    e=math.hypot(y+.755,z-1.215)
    if abs(x)>.035 and y<-.6:c=c+(lt-c)*ss(.046,.024,e)*.5                            # giro occhi
    if z>.9 and n[2]>.5 and y>-.42:c=c+(dk-c)*ss(.022,.010,abs(x))*.85               # riga dorsale
    if abs(y+.31)<.05 and z>.80:c=c+(dk-c)*ss(.024,.010,abs(y+.31))*ss(.80,.92,z)*.8 # croce
    for k2 in(1,-1):
      if math.hypot(abs(x)-.030,(z-1.045)*1.1)<.013 and y<-.95:c=dk*.7                   # narici
    if y<-.93 and abs(z-1.0)<.005:c=c*.55                                            # bocca
    if z<.075:c=dk*1.1
    elif z<.45:c=c*(1-.25*ss(.45,.2,z))
  out[i,:3]=np.clip(c,0,1)**2.2
col.data.foreach_set('color',out.ravel())
m=bpy.data.materials.new('mantello');m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.88;vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Col';nt.links.new(vc.outputs[0],b.inputs['Base Color']);me.materials.append(m)
for p in me.polygons:p.use_smooth=True
# ---------- coperta e cavezza: superfici staccate di poco dal corpo
from mathutils.bvhtree import BVHTree
bv=BVHTree.FromPolygons([Vector(p) for p in Pw],[list(p.vertices) for p in me.polygons])
def skinpt(c,d,off):
  h=bv.ray_cast(Vector(c)+Vector(d)*.5,-Vector(d),.6);return (h[0] if h[0] else Vector(c))+Vector(d)*off
bm=bmesh.new();NY,NA=14,26;G=[]
for i in range(NY+1):
  y=-.21+.42*i/NY;r=[]
  for j in range(NA+1):
    a=math.radians(-104+208*j/NA);r.append(bm.verts.new(skinpt((0,y,.80),(math.sin(a),0,math.cos(a)),.011+.004*noise.noise(Vector((y*14,a*3,0))))))
  G.append(r)
for i in range(NY):
  for j in range(NA):f=bm.faces.new((G[i][j],G[i][j+1],G[i+1][j+1],G[i+1][j]));f.material_index=1 if j in(0,1,NA-1,NA-2) or i in(0,NY-1) else 0;f.smooth=True
bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bmesh.ops.solidify(bm,geom=bm.faces[:],thickness=-.008)
cop=C.mesh_from_bm('Coperta',bm,[C.mat_color('lana',(.44,.25,.19),.95),C.mat_color('bordo',(.80,.70,.50),.95)])
bm=bmesh.new();rope=C.mat_color('corda',(.42,.31,.19),.9)
def band(c,ax,r=.007):
  ax=Vector(ax).normalized();u=ax.orthogonal().normalized();w=ax.cross(u);R=[]
  for j in range(20):
    t=2*math.pi*j/20;d=u*math.cos(t)+w*math.sin(t);p=skinpt(c,d,.004);R.append([bm.verts.new(p+(d*math.cos(q)+ax*math.sin(q))*r) for q in [2*math.pi*h/6 for h in range(6)]])
  for j in range(20):
    for h in range(6):bm.faces.new((R[j][h],R[j][(h+1)%6],R[(j+1)%20][(h+1)%6],R[(j+1)%20][h]))
band((0,-.86,1.105),(0,-.81,-.58));band((0,-.665,1.225),(0,-.93,.28))
bmesh.ops.recalc_face_normals(bm,faces=bm.faces);cav=C.mesh_from_bm('Cavezza',bm,rope)
# ---------- scheletro
ad=bpy.data.armatures.new('Armature');arm=bpy.data.objects.new('Armature',ad);bpy.context.collection.objects.link(arm);bpy.context.view_layer.objects.active=arm;bpy.ops.object.mode_set(mode='EDIT')
B=[('Corpo',(0,.40,.86),(0,-.10,.86),None),('Petto',(0,-.10,.86),(0,-.36,.92),'Corpo'),('Collo',(0,-.36,.96),(0,-.62,1.21),'Petto'),('Testa',(0,-.62,1.21),(0,-.97,1.03),'Collo'),('Coda1',(0,.60,.93),(0,.66,.68),'Corpo'),('Coda2',(0,.66,.68),(0,.67,.42),'Coda1')]
for s,k in(('L',1),('R',-1)):
  x=k*.115;B+=[('Orecchio'+s,(k*.045,-.615,1.275),(k*.12,-.57,1.49),'Testa'),('AntA'+s,(k*.1,-.33,.80),(x,-.30,.60),'Petto'),('AntB'+s,(x,-.30,.60),(x,-.32,.35),'AntA'+s),('AntC'+s,(x,-.32,.35),(x,-.315,.11),'AntB'+s),('AntD'+s,(x,-.315,.11),(x,-.36,.02),'AntC'+s),
    ('PosA'+s,(k*.1,.38,.84),(x,.31,.60),'Corpo'),('PosB'+s,(x,.31,.60),(x,.47,.405),'PosA'+s),('PosC'+s,(x,.47,.405),(x,.43,.12),'PosB'+s),('PosD'+s,(x,.43,.12),(x,.39,.02),'PosC'+s)]
for n,h,t,p in B:
  e=ad.edit_bones.new(n);e.head=h;e.tail=t;e.align_roll(Vector((1,0,0)));e.parent=ad.edit_bones[p] if p else None
bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.select_all(action='DESELECT');o.select_set(True);arm.select_set(True);bpy.context.view_layer.objects.active=arm;bpy.ops.object.parent_set(type='ARMATURE_AUTO')
sg={b[0]:(Vector(b[1]),Vector(b[2])) for b in B}
def near(p,names):
  D=[]
  for n in names:
    a,b_=sg[n];d=b_-a;t=max(0,min(1,(p-a).dot(d)/d.length_squared));D.append(((p-a-d*t).length,n))
  D.sort();return D
ov=0
for v,k in zip(o.data.vertices,kind):
  W=None;s='L' if v.co.x>0 else 'R'
  if k=='orecchio':W={'Orecchio'+s:1}
  elif k=='occhio':W={'Testa':1}
  elif k=='coda':t=ss(.72,.62,v.co.z);W={'Coda1':1-t,'Coda2':t}
  elif sum(g_.weight for g_ in v.groups)<.01:D=near(v.co,list(sg));W={D[0][1]:1};ov+=1
  if W:
    for g_ in o.vertex_groups:g_.remove([v.index])
    for n,w in W.items():
      if w>0:o.vertex_groups[n].add([v.index],w,'REPLACE')
print('vertici senza peso corretti',ov,flush=True)
for b_ in ad.bones:cop.vertex_groups.new(name=b_.name)
for v in cop.data.vertices:t=ss(.02,-.2,v.co.y);cop.vertex_groups['Corpo'].add([v.index],1-t,'REPLACE');cop.vertex_groups['Petto'].add([v.index],t,'REPLACE')
cop.parent=arm;md=cop.modifiers.new('Armature','ARMATURE');md.object=arm;C.rigid(cav,arm,'Testa')
bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);md=o.modifiers.new('d','DECIMATE');md.ratio=min(1,9000/len(o.data.polygons)/2);bpy.ops.object.modifier_move_to_index(modifier='d',index=0);bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.vertex_group_limit_total(limit=4);bpy.ops.object.vertex_group_normalize_all(lock_active=False);print('triangoli',sum(len(p.vertices)-2 for p in o.data.polygons),flush=True)
# ---------- clip: il passo è a quattro tempi; ogni ciclo avanza di circa 0,95 m
bpy.context.scene.render.fps=24;C.rest_pose(arm);R0={b_[0]:C.wmat(arm,arm.pose.bones[b_[0]]).to_quaternion() for b_ in B};H0=C.whead(arm,'Corpo');ST=.95;DU=.63
def turn(n,ax,deg):
  pb=arm.pose.bones[n];M=C.wmat(arm,pb);C.set_world(arm,pb,Matrix.LocRotScale(M.translation,Matrix.Rotation(math.radians(deg),3,ax).to_quaternion()@M.to_quaternion(),None))
def foot(ph):
  """posizione dello zoccolo lungo il passo (avanti = +), altezza"""
  ph%=1
  if ph<DU:return ST*DU*(.5-ph/DU),0.
  t=(ph-DU)/(1-DU);e=t*t*(3-2*t);return ST*DU*(-.5+e),.085*math.sin(math.pi*t)
def frame(t,walk):
  C.rest_pose(arm);w=2*math.pi*t;pb=arm.pose.bones['Corpo'];M=C.wmat(arm,pb)
  C.set_world(arm,pb,Matrix.LocRotScale(M.translation+Vector((0,0,(.010*math.cos(2*w)-.012) if walk else .003*math.sin(w))),M.to_quaternion(),None))
  if walk:turn('Collo','X',3.5*math.cos(2*w+.6));turn('Testa','X',-2+2.5*math.cos(2*w+1.2))
  else:turn('Collo','X',2.5*math.sin(w));turn('Testa','X',4*math.sin(w+.7));turn('Testa','Z',5*math.sin(w))
  for s,k in(('L',1),('R',-1)):
    a=6*math.sin(w*(2 if walk else 3)+k) if walk or k>0 else 14*max(0,math.sin(w*2))**6;turn('Orecchio'+s,'X',a)
  turn('Coda1','Y',(7 if walk else 13)*math.sin(w*(1 if walk else 2)));turn('Coda2','Y',(9 if walk else 16)*math.sin(w*(1 if walk else 2)-.7))
  if walk:
    for leg,s,of in(('Pos','L',0),('Ant','L',.25),('Pos','R',.5),('Ant','R',.75)):
      f,h=foot(t+of);A0=sg[leg+'D'+s][0];T=Vector((A0.x,A0.y-f,A0.z+h));lift=h/.085
      n=[leg+c+s for c in'ABCD'];S=C.whead(arm,n[0]);sw=f/ST
      # osso alto: segue il passo; le due ossa sotto raggiungono lo zoccolo
      base=(sg[n[0]][1]-sg[n[0]][0]);up=Matrix.Rotation(math.radians((-34 if leg=='Ant' else -26)*sw+(-9*lift if leg=='Ant' else -7*lift)),3,'X')@base;C.aim_child(arm,n[0],n[1],up)
      E=C.whead(arm,n[1]);C.ik2(arm,n[1],n[2],n[3],T,Vector((0,-1 if leg=='Ant' else 1,.1)))
      d=Matrix.Rotation(math.radians(48*lift+(14*max(0,-sw*2) if h==0 else 0)),3,'X')@(sg[n[3]][1]-sg[n[3]][0]);C.aim(arm,n[3],d)
for name,N in(('idle',96),('walk',24)):
  C.new_action(arm,name)
  for f in range(N+1):frame(f/N,name=='walk');C.key_all(arm,f,('Corpo',))
  print(name,N+1,flush=True)
C.export(OUT,OUTS,arm)
