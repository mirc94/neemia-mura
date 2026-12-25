# Blender: i tre bambini del cantiere (Atto IV), dai modelli 3D caricati dall'autore del gioco (posa a T, senza scheletro).
#  - pietre : testa del primo modello (che era senza tunica) sul corpo vestito del secondo, con la tunica ritinta in lana beige;
#             porta una pietra davanti a sé con le due mani;
#  - giara  : il bambino con il copricapo; porta una giara d'acqua davanti a sé con le due mani;
#  - bambina: tiene una giara per il manico, nella mano sinistra.
# Scheletro con gli stessi nomi delle ossa degli altri personaggi; pesi automatici di Blender (testa rigida).
# Le clip idle e walk si ricavano da quelle di un adulto del gioco: busto e testa copiano le rotazioni, braccia e gambe le direzioni.
# Gli oggetti sono rigidi e legati a un solo osso: non si deformano; le mani li seguono con la cinematica inversa.
# Invenzione del gioco: Neemia 3 nomina famiglie al lavoro (Ne 3:12) ma non descrive bambini.
# uso: python3 bimbi.py pietre|giara|bambina <cartella modelli alleggeriti> <adulto .glb con idle e walk> <uscita_anim> <uscita_statico>
import bpy,sys,os,math,numpy as np,bmesh,cv2
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import comune as C
from mathutils import Vector,Matrix,Quaternion
KIND,DIR,ADULT,OUT,OUTS=sys.argv[-5:];GIRL=KIND=='bambina';S=1.3/.98;Z0=.49
SP=['Hips','Spine02','Spine01','Spine','neck','Head']
LIMB={'Arm':'ForeArm','ForeArm':'Hand','UpLeg':'Leg','Leg':'Foot','Foot':'ToeBase'}
# ---------- 1) movimenti dell'adulto: rotazioni (busto) e direzioni (arti), con il bacino riportato di fronte
arm,body=C.load(ADULT);C.rest_pose(arm);R0={b:C.wmat(arm,arm.pose.bones[b]).to_quaternion() for b in SP};H0=C.whead(arm,'Hips').z;CL={}
for name in ('idle','walk'):
  a=bpy.data.actions[name];arm.animation_data.action=a
  if hasattr(arm.animation_data,'action_slot') and a.slots:arm.animation_data.action_slot=a.slots[0]
  f0,f1=a.frame_range;n=round(f1-f0);L=[];yaw=None
  for i in range(n+1):
    C.goto(f0+i);D={b:C.wmat(arm,arm.pose.bones[b]).to_quaternion()@R0[b].inverted() for b in SP}
    if yaw is None:
      v=D['Hips']@Vector((0,-1,0));yaw=Quaternion((0,0,1),math.atan2(-v.x,-v.y)*-1);w=yaw@v
      if abs(w.x)>1e-3:yaw=yaw.inverted()
      h0=C.whead(arm,'Hips')
    lim={s+b:yaw@(C.whead(arm,s+c)-C.whead(arm,s+b)).normalized() for s in('Left','Right') for b,c in LIMB.items()}
    L.append(({b:yaw@q for b,q in D.items()},lim,yaw@((C.whead(arm,'Hips')-h0)/H0)))
  CL[name]=L
# ---------- 2) modello
def read(f):
  bpy.ops.import_scene.gltf(filepath=os.path.join(DIR,f));o=[o for o in bpy.context.selected_objects if o.type=='MESH'][0]
  M=Matrix.Rotation(-math.pi/2,4,'Z')@o.matrix_world;o.parent=None;o.matrix_world=Matrix()
  o.data.transform(M);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bm.to_mesh(o.data);bm.free();return o
def keep(o,fn):
  bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.delete(bm,geom=[f for f in bm.faces if not fn(f.calc_center_median())],context='FACES');bm.to_mesh(o.data);bm.free()
bpy.ops.wm.read_factory_settings(use_empty=True)
body=read('bambina_l.glb' if GIRL else 'giara_l.glb');hd=None
if KIND=='pietre':
  T=C.Tex(body);Hh,Sa,Va=T.hsv()
  cloth=T.mask(lambda c,d:abs(c[0])<.236 and c[2]>-.232 and not(c[2]>.262 and abs(c[0])<.055),3)
  sk=T.mask(lambda c,d:math.hypot(c[0],c[1]-.015)<.085 and c[2]>.222 and (c[1]<.03 or math.hypot(c[0],c[1]-.015)<.055),2)&(Hh<25.5);sk=cv2.morphologyEx(sk.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))>0;cloth&=~sk  # la pelle nello scollo resta pelle
  red=cloth&((Hh<12)|(Hh>345))&(Sa>.5)&T.mask(lambda c,d:-.16<c[2]<.08,3)
  T.tint(cloth&~red,(.93,.82,.62),gain=2.3,soft=.8);T.tint(red,(.45,.3,.18),gain=2.2,soft=.8);T.save()
  keep(body,lambda c:c.z<.285)
  hd=read('pietre_l.glb');keep(hd,lambda c:c.z>.212 and abs(c.x)<.14 and (c.z>.25 or math.hypot(c.x,c.y-.01)<.053 or (c.y<-.04 and c.z>.228)))
  hd.data.transform(Matrix.Translation((0,.004,.028)))
top=Matrix.Scale(S,4)@Matrix.Translation((0,0,Z0))
for o in (body,hd):
  if o:o.data.transform(top)
# ---------- 3) scheletro
J={'Hips':(0,.005,-.04),'Spine02':(0,.005,.03),'Spine01':(0,.006,.09),'Spine':(0,.008,.15),'neck':(0,.015,.255),'Head':(0,.012,.292),'end':(0,.012,.48),
 'Shoulder':(.02,.01,.212),'Arm':(.1,.012,.21),'ForeArm':(.245,.02,.21),'Hand':(.372,.03,.213),'HandEnd':(.47,.012,.215),
 'UpLeg':(.05,.0,-.06),'Leg':(.066,.028,-.275),'Foot':(.074,.043,-.435),'ToeBase':(.092,-.035,-.474),'ToeEnd':(.1,-.085,-.476)}
if GIRL:J.update({'neck':(0,.018,.272),'Head':(0,.015,.305),'Shoulder':(.02,.012,.24),'Arm':(.092,.013,.24),'ForeArm':(.24,.022,.241),'Hand':(.372,.012,.24),'HandEnd':(.465,.012,.236),
 'UpLeg':(.045,0,-.06),'Leg':(.05,.008,-.265),'Foot':(.053,.02,-.435),'ToeBase':(.068,-.04,-.474),'ToeEnd':(.075,-.09,-.476)})
P=lambda n,s=1:top@Vector((J[n][0]*s,J[n][1],J[n][2]))
ad=bpy.data.armatures.new('Armature');arm=bpy.data.objects.new('Armature',ad);bpy.context.collection.objects.link(arm);bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='EDIT');E=ad.edit_bones
def bone(n,h,t,par,z=(0,-1,0)):
  b=E.new(n);b.head=h;b.tail=t;b.align_roll(Vector(z));b.parent=E[par] if par else None
ch=['Hips','Spine02','Spine01','Spine','neck','Head','end']
for i,n in enumerate(ch[:-1]):
  h=P(n);t=P(ch[i+1]);t=Vector((h.x,h.y,t.z)) if n=='Hips' else t;bone(n,h,t,ch[i-1] if i else None)
for s,k in (('Left',1),('Right',-1)):
  for a,b,p in (('Shoulder','Arm','Spine'),('Arm','ForeArm','Shoulder'),('ForeArm','Hand','Arm'),('Hand','HandEnd','ForeArm'),('UpLeg','Leg','Hips'),('Leg','Foot','UpLeg'),('Foot','ToeBase','Leg'),('ToeBase','ToeEnd','Foot')):
    bone(s+a,P(a,k),P(b,k),p if p in('Spine','Hips') else s+p,(0,-1,0) if a not in('Foot','ToeBase') else (0,0,1))
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT');body.select_set(True);arm.select_set(True);bpy.context.view_layer.objects.active=arm;bpy.ops.object.parent_set(type='ARMATURE_AUTO')
nz=[v.index for v in body.data.vertices if sum(g.weight for g in v.groups)<.01];print('vertici senza peso:',len(nz),'su',len(body.data.vertices),flush=True)
if hd:
  for b in ad.bones:hd.vertex_groups.new(name=b.name)
  hd.parent=arm;m=hd.modifiers.new('Armature','ARMATURE');m.object=arm
# testa rigida: sopra il mento tutto alla testa; sotto, il collo sfuma nella testa (le trecce restano al busto)
zn,zh=P('neck').z,P('Head').z
for o in (body,hd):
  if not o:continue
  for v in o.data.vertices:
    c=v.co;r=abs(c.x)
    if o is hd:k=min(1,max(0,(c.z-zn+.01)/(zh-zn)));k=1. if c.y<-.05*S else k
    elif c.z>zh+.005 and r<.17*S:k=1.
    else:continue
    for g in o.vertex_groups:g.remove([v.index])
    o.vertex_groups['Head'].add([v.index],k,'REPLACE')
    if k<1:o.vertex_groups['neck'].add([v.index],1-k,'REPLACE')
bpy.context.view_layer.objects.active=body;body.select_set(True)
for o in (body,hd):
  if o:
    bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.vertex_group_limit_total(limit=4);bpy.ops.object.vertex_group_normalize_all(lock_active=False)
# ---------- 4) l'oggetto portato
yf=min(v.co.y for v in body.data.vertices if abs(v.co.x)<.09 and .56<v.co.z<.82);print('davanti del busto',round(yf,3),flush=True)
terra=C.mat_color('terracotta',(.70,.44,.29),.85)
def jar(h):
  k=h/.26;pr=[(.03,0),(.055,.004),(.085,.035),(.1,.075),(.105,.11),(.1,.14),(.085,.17),(.06,.195),(.045,.21),(.04,.225),(.043,.24),(.055,.252),(.052,.26),(.04,.25),(.034,.225)]
  o=C.lathe('Carico',[(r*k,z*k) for r,z in pr],(0,0,0),terra,32)
  bm=bmesh.new();bm.from_mesh(o.data)
  for sx in (1,-1):  # due manici
    ring=[];n=10
    for i in range(n+1):
      t=i/n*math.pi;cx=sx*(.05+.042*math.sin(t))*k;cz=(.19+.05*math.cos(t))*k;d=Vector((sx*math.sin(t),0,math.cos(t)))
      ring.append([bm.verts.new(Vector((cx,0,cz))+d*.009*k*math.cos(u)+Vector((0,1,0))*.011*k*math.sin(u)) for u in [2*math.pi*j/8 for j in range(8)]])
    for a,b in zip(ring,ring[1:]):
      for j in range(8):bm.faces.new((a[j],a[(j+1)%8],b[(j+1)%8],b[j]))
  bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free()
  for p in o.data.polygons:p.use_smooth=True
  return o
ZC=P('Spine01').z
if KIND=='pietre':
  bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=5,use_grid_fill=True);rg=np.random.default_rng(4)
  for v in bm.verts:
    q=v.co*2;q=Vector([x*(1-.05*(abs(y)**4+abs(z)**4)) for x,y,z in ((q.x,q.y,q.z),(q.y,q.x,q.z),(q.z,q.x,q.y))])/2
    v.co=Vector((q.x*.24,q.y*.16,q.z*.14))+Vector(rg.normal(0,.0022,3))
  cen=Vector((0,yf-.095,ZC+.01))
  load=C.mesh_from_bm('Carico',bm,C.mat_color('pietra',(.80,.74,.63),.95));load.data.transform(Matrix.Translation(cen));load.data.polygons.foreach_set('use_smooth',[True]*len(load.data.polygons));HW=(.115,.045,-.068);HD=(-.55,-.75,.1)
elif KIND=='giara':
  load=jar(.27);cen=Vector((0,yf-.118,ZC-.115));load.data.transform(Matrix.Translation(cen));HW=(.125,.07,.085);HD=(-.45,-.85,-.05);cen=cen
if GIRL:load=jar(.25)
# ---------- 5) clip
legk=C.length(arm,'LeftUpLeg','LeftLeg')+C.length(arm,'LeftLeg','LeftFoot');C.rest_pose(arm)
RT={b:C.wmat(arm,arm.pose.bones[b]).to_quaternion() for b in SP};hip=C.whead(arm,'Hips');Ms=C.wmat(arm,arm.pose.bones['Spine01']).inverted();ank=C.whead(arm,'LeftFoot').z
bpy.context.scene.render.fps=24
for name,L in CL.items():
  act=C.new_action(arm,name);zs=[]
  for f,(D,lim,dh) in enumerate(L):
    C.rest_pose(arm)
    for b in SP:
      pb=arm.pose.bones[b];M=C.wmat(arm,pb);q=D[b]
      if b in('Head','neck'):q=D['Spine'].slerp(q,.55)      # testa grande: movimenti più contenuti
      C.set_world(arm,pb,Matrix.LocRotScale(hip+dh*hip.z*.9 if b=='Hips' else M.translation,q@RT[b],None))
    for s,k in (('Left',1),('Right',-1)):
      for b in ('UpLeg','Leg'):C.aim_child(arm,s+b,s+LIMB[b],lim[s+b])
      pb=arm.pose.bones[s+'Foot'];C.aim_child(arm,s+'Foot',s+'ToeBase',lim[s+'Foot'])
      if GIRL and s=='Left':
        C.aim_child(arm,'LeftArm','LeftForeArm',Vector((.3,.02,-1)));C.aim_child(arm,'LeftForeArm','LeftHand',Vector((.16,-.1,-1)));C.aim(arm,'LeftHand',Vector((.0,-.05,-1)))
      elif GIRL:
        for b in ('Arm','ForeArm'):
          d=lim[s+b].copy();d.x=min(d.x,-.16);C.aim_child(arm,s+b,s+LIMB[b],d)
        C.aim(arm,s+'Hand',C.bdir(arm,s+'ForeArm'))
      else:
        B=C.wmat(arm,arm.pose.bones['Spine01'])@Ms;W=B@(cen+Vector((HW[0]*k,HW[1],HW[2])));R=B.to_quaternion()
        C.ik2(arm,s+'Arm',s+'ForeArm',s+'Hand',W,R@Vector((k*.8,.6,-.6)));C.aim(arm,s+'Hand',R@Vector((HD[0]*k,HD[1],HD[2])))
    zs.append(min(C.whead(arm,'LeftFoot').z,C.whead(arm,'RightFoot').z)-ank);C.key_all(arm,f)
  off=(min(zs) if name=='walk' else float(np.median(zs)))
  for fc in C.fcurves(act):   # i piedi toccano terra (l'osso del bacino ha y = verticale)
    if fc.data_path=='pose.bones["Hips"].location' and fc.array_index==1:
      for kp in fc.keyframe_points:kp.co.y-=off;kp.handle_left.y-=off;kp.handle_right.y-=off
  print(name,len(L),'fotogrammi, piedi corretti di',round(off,3),flush=True)
if GIRL:
  arm.animation_data.action=bpy.data.actions['idle'];C.goto(0);w,d=C.whead(arm,'LeftHand'),C.bdir(arm,'LeftHand')
  load.data.transform(Matrix.Translation(w+d*.085-Vector((.092*.25/.26-.005,0,.195*.25/.26)))@Matrix.Identity(4));load.data.transform(Matrix.Translation((.088,0,0)))
  C.rigid_in_pose(load,arm,'LeftHand','idle',0)
else:C.rigid(load,arm,'Spine01')
body.name=KIND.capitalize()
C.export(OUT,OUTS,arm)
