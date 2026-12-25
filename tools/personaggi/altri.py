# Blender: gli ultimi personaggi, ricavati da modelli già nel gioco.
#  - scriba_seduto : (dallo scriba) seduto allo sgabello, scrive con la canna; clip «work» costruita qui (Atto I);
#  - sacerdote_tromba: (da sacerdote.glb) suona una tromba d'argento diritta, le due mani sul tubo (Ne 12:35, 41; Nu 10:2);
#  - servitore     : (dal messaggero) il servitore di Sanballat con la lettera non sigillata in mano (Ne 6:5);
#  - artigiano     : (da Semaia) orefici e profumieri alle mura (Ne 3:8): grembiule di cuoio, in mano un martelletto o un vasetto
#                    di alabastro (nel gioco se ne mostra uno solo).
# Gli oggetti sono rigidi e legati a un solo osso; le mani li raggiungono con la cinematica inversa.
# Invenzione del gioco: aspetto, gesti e oggetti in mano (la Bibbia non li descrive).
# uso: python3 altri.py <tipo> <base .glb> <uscita_anim> <uscita_statico>
import bpy,sys,os,math,numpy as np,cv2,bmesh
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import comune as C
from mathutils import Vector,Matrix,Quaternion
KIND,SRC,OUT,OUTS=sys.argv[-4:]
arm,body=C.load(SRC)
isarm=lambda d:sum(any(a in n for a in('Arm','Hand','Shoulder')) for n in d)>len(d)/2
def ik(up,lo,end,W,pole):
  """come C.ik2 ma con le lunghezze della posa (alcune clip spostano le ossa)"""
  S,E0,H0=(C.whead(arm,b) for b in(up,lo,end));a=(E0-S).length;b=(H0-E0).length;d=W-S;L=min(max(d.length,abs(a-b)+1e-3),a+b-1e-4);n=d.normalized()
  ca=(a*a+L*L-b*b)/(2*a*L);p=pole-pole.project(n);E=S+n*a*ca+p.normalized()*a*math.sqrt(max(0,1-ca*ca))
  C.aim_child(arm,up,lo,E-S);C.aim_child(arm,lo,end,W-C.whead(arm,lo))
def setact(n):
  a=bpy.data.actions[n];arm.animation_data.action=a
  if hasattr(arm.animation_data,'action_slot') and a.slots:arm.animation_data.action_slot=a.slots[0]
  return a
def override(fn,bones,names=('idle','walk')):
  """riscrive nelle clip le rotazioni di alcune ossa: fn(sistema del petto rispetto alla posa di partenza)"""
  C.rest_pose(arm);M0=C.wmat(arm,arm.pose.bones['Spine01']).inverted()
  for n in names:
    a=setact(n);fr=C.frames_of(a);f0,f1=a.frame_range;fr=[f0+i for i in range(round(f1-f0)+1)]
    P=[]
    for f in fr:
      C.goto(f)
      for b in bones:arm.pose.bones[b].rotation_mode='QUATERNION'
      fn(C.wmat(arm,arm.pose.bones['Spine01'])@M0);P.append([arm.pose.bones[b].rotation_quaternion.copy() for b in bones])
    C._remove_fc(a,lambda fc:any('"%s"].rotation'%b in fc.data_path for b in bones))
    for f,q in zip(fr,P):
      for b,x in zip(bones,q):pb=arm.pose.bones[b];pb.rotation_quaternion=x;pb.keyframe_insert('rotation_quaternion',frame=f)
    print(n,len(fr),'fotogrammi',flush=True)
V=np.array([body.matrix_world@v.co for v in body.data.vertices]);cx=float(np.median(V[:,0]))
front=lambda z,x=0,w=.06:float(V[(np.abs(V[:,2]-z)<.03)&(np.abs(V[:,0]-cx-x)<w)][:,1].min())
def sheet(w,h,curl,name):
  """foglio di papiro appena arrotolato alle estremità, con righe di scrittura"""
  I=bpy.data.images.new('scritto',256,256);a=np.ones((256,256,4),np.float32);rg=np.random.default_rng(3);a[...,:3]=np.array([.85,.76,.56])*(1+rg.normal(0,.03,(256,256,1)))
  for y in range(28,232,17):
    x=22
    while x<228:
      l=rg.integers(6,20);cv2.line(a,(x,y),(min(232,x+l),y+int(rg.integers(-2,3))),(.16,.11,.07,1),3);x+=l+int(rg.integers(4,9))
  I.pixels.foreach_set((np.clip(a,0,1)**np.array([1,1,1,1])).astype(np.float32).ravel());I.pack()
  m=C.mat_color('papiro',(1,1,1),.85);nt=m.node_tree;t=nt.nodes.new('ShaderNodeTexImage');t.image=I;nt.links.new(t.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
  bm=bmesh.new();U=bm.loops.layers.uv.new('UVMap');N=16;R=[]
  for i in range(N+1):
    s=(i/N-.5)*h;e=max(0,abs(s)-h*.36);R.append([bm.verts.new((x,-e*e*curl,s-math.copysign(e*.25,s) if e else s)) for x in(-w/2,w/2)])
  for off in (0,1):
    for i in range(N):
      q=[R[i][0],R[i][1],R[i+1][1],R[i+1][0]]
      if off:break
      f=bm.faces.new(q)
      for l,(u,v) in zip(f.loops,((0,i/N),(1,i/N),(1,(i+1)/N),(0,(i+1)/N))):l[U].uv=(u,v)
  bmesh.ops.solidify(bm,geom=bm.faces[:],thickness=.0025);return C.mesh_from_bm(name,bm,m)
if KIND=='scriba_seduto':
  C.drop_objects(['Oggetto_'])
  bm=bmesh.new();bm.from_mesh(body.data);bm.verts.ensure_lookup_table();seen=set();dl=[]   # la cordicella tesa tra le mani
  for v0 in bm.verts:
    if v0.index in seen:continue
    isl=[];st=[v0];seen.add(v0.index)
    while st:
      v=st.pop();isl.append(v)
      for e in v.link_edges:
        w=e.other_vert(v)
        if w.index not in seen:seen.add(w.index);st.append(w)
    P=V[[v.index for v in isl]]
    if len(isl)<250 and P[:,1].max()<-.1 and np.abs(P[:,0]-cx).max()<.21 and P[:,2].min()>.93 and P[:,2].max()<1.14:dl+=isl
  bmesh.ops.delete(bm,geom=dl,context='VERTS');bm.to_mesh(body.data);bm.free()
  C.rest_pose(arm);H=C.whead(arm,'Hips');N=96;RQ={b:C.wmat(arm,arm.pose.bones[b]).to_quaternion() for b in('Spine02','Spine01','Spine','neck','Head')};act=C.new_action(arm,'work')
  def pose(f):
    C.rest_pose(arm);t=f/N*2*math.pi
    # penna: righe da destra a sinistra (scrittura ebraica/aramaica), tratti brevi, poi una pausa per rileggere
    u=f/N;wr=min(1,u/.7);k=max(0,(u-.7)/.3);ret=k*k*(3-2*k);tip=Vector((cx-.16+.15*(wr*(1-ret)),-.47+.006*math.sin(t*14)*(u<.7),.875+.01*abs(math.sin(t*11))*(u<.7)+.05*math.sin(math.pi*min(1,k))))
    pb=arm.pose.bones['Hips'];M=C.wmat(arm,pb);l,r,s=M.decompose();C.set_world(arm,pb,Matrix.LocRotScale(Vector((H.x,0.03,.635)),Matrix.Rotation(math.radians(4),3,'X').to_quaternion()@r,s))
    for sd,sx in(('Left',1),('Right',-1)):
      hp=C.whead(arm,sd+'UpLeg');ik(sd+'UpLeg',sd+'Leg',sd+'Foot',Vector((hp.x+sx*.05,-.3,.148)),Vector((sx*.12,-1,.35)))
      C.aim_child(arm,sd+'Foot',sd+'ToeBase',Vector((sx*.12,-1,-.45)))
    a0=6+1.2*math.sin(t);hn=20-8*math.sin(math.pi*min(1,k))+1.5*math.sin(2*t)
    for b,q in(('Spine02',a0*.6),('Spine01',a0),('Spine',a0*1.4),('neck',a0+hn*.5),('Head',a0+hn)):
      pb=arm.pose.bones[b];M=C.wmat(arm,pb);yw=math.radians((-9+12*wr*(1-ret)) if b=='Head' else 0)
      C.set_world(arm,pb,Matrix.LocRotScale(M.translation,Matrix.Rotation(yw,3,'Z').to_quaternion()@Matrix.Rotation(math.radians(q),3,'X').to_quaternion()@RQ[b],M.to_scale()))
    ik('RightArm','RightForeArm','RightHand',tip+Vector((-.03,.13,.05)),Vector((-1,.5,-.5)));C.aim(arm,'RightHand',Vector((.25,-1,-.32)))
    ik('LeftArm','LeftForeArm','LeftHand',Vector((cx+.2,-.36,.885)),Vector((1,.5,-.5)));C.aim(arm,'LeftHand',Vector((-.45,-1,-.12)))
  for f in range(N+1):pose(f);C.key_all(arm,f)
  # la canna per scrivere, tra le dita della mano destra
  C.goto(0);w,d=C.whead(arm,'RightHand'),C.bdir(arm,'RightHand');fin=w+d*.115;tp=Vector((cx-.16,-.47,.853))
  pen=C.lathe('Oggetto_canna',[(.0012,0),(.0035,.02),(.0042,.05),(.0042,.2),(.002,.203)],(0,0,0),C.mat_color('canna',(.62,.5,.3),.7),8)
  ax=(fin+Vector((0,0,.02))-tp).normalized();pen.data.transform(Matrix.Translation(tp)@Vector((0,0,1)).rotation_difference(ax).to_matrix().to_4x4());C.rigid_in_pose(pen,arm,'RightHand','work',0);sta='work'
elif KIND=='sacerdote_tromba':
  C.drop_objects(['Oggetto_martello']);C.rest_pose(arm);HD=C.whead(arm,'Head');h=V[V[:,2]>HD.z-.02];mz=HD.z+.045
  fy=float(V[(np.abs(V[:,2]-mz)<.012)&(np.abs(V[:,0]-HD.x)<.02)][:,1].min());mouth=Vector((HD.x,fy-.004,mz));print('bocca',mouth,flush=True)
  ax=Vector((0,-1,.12)).normalized();L=.56
  tr=C.lathe('Tromba',[(.006,0),(.011,.002),(.012,.008),(.0075,.018),(.0075,.2),(.0105,.203),(.0105,.212),(.008,.215),(.0095,.38),(.0125,.384),(.0125,.392),(.0115,.396),(.018,.47),(.032,.525),(.052,L),(.049,L),(.03,.522),(.012,.44)],(0,0,0),C.mat_color('argento',(.86,.86,.84),.28,.85),24)
  tr.data.transform(Matrix.Translation(mouth)@Vector((0,0,1)).rotation_difference(ax).to_matrix().to_4x4())
  for p in tr.data.polygons:p.use_smooth=True
  Q0={b:C.wmat(arm,arm.pose.bones[b]).to_quaternion() for b in('neck','Head')};HM=C.wmat(arm,arm.pose.bones['Head']).inverted()
  def fn(B):
    for b in('neck','Head'):   # la testa guarda avanti, con la tromba
      pb=arm.pose.bones[b];M=C.wmat(arm,pb);C.set_world(arm,pb,Matrix.LocRotScale(M.translation,B.to_quaternion()@Q0[b],M.to_scale()))
    X=C.wmat(arm,arm.pose.bones['Head'])@HM;R=X.to_quaternion()
    for sd,sx,s in(('Right',-1,.07),('Left',1,.3)):
      g=X@(mouth+ax*s);d=R@Vector((-sx*.62,-.62,.48)).normalized();ik(sd+'Arm',sd+'ForeArm',sd+'Hand',g-d*.085+R@Vector((0,0,-.022)),R@Vector((sx*.45,.1,-1)));C.aim(arm,sd+'Hand',d)
  override(fn,['neck','Head']+[s+b for s in('Left','Right') for b in('Arm','ForeArm','Hand')])
  C.rest_pose(arm);C.rigid(tr,arm,'Head');sta='idle'
elif KIND=='servitore':
  T=C.Tex(body);Hh,Sa,Va=T.hsv()
  cl=T.mask(lambda c,d:0.4<c[2]<1.5 and not isarm(d) and not any(n in('Head','neck') for n in d))&(Sa<.27)&(Va>.3);T.tint(cl,(.56,.42,.3),gain=1.5,soft=.8);T.save()
  C.rest_pose(arm);fy=front(1.12);cen=Vector((cx-.1,fy-.23,1.2));lt=sheet(.2,.27,3.2,'Lettera');Rl=Matrix.Rotation(math.radians(-24),4,'X');lt.data.transform(Matrix.Translation(cen)@Rl)
  up=Rl.to_3x3()@Vector((0,0,1))
  def fn(B):
    R=B.to_quaternion();g=B@(cen-up*.1);d=R@Vector((.12,-.75,.5)).normalized();ik('RightArm','RightForeArm','RightHand',g-d*.1,R@Vector((-.6,.6,-.7)));C.aim(arm,'RightHand',d)
  override(fn,['RightArm','RightForeArm','RightHand']);C.rest_pose(arm);C.rigid(lt,arm,'Spine01');sta='idle'
else:  # artigiano
  C.drop_objects(['Oggetto_ciotola']);T=C.Tex(body);Hh,Sa,Va=T.hsv()
  pur=T.mask(lambda c,d:not any(n in('Head','neck','head_end') for n in d) and not any('Foot' in n or 'Toe' in n for n in d))&(Hh>190)&(Hh<345)&(Sa>.01)
  T.tint(pur,(.74,.6,.42),gain=1.6);T.save()
  # grembiule di cuoio: le facce davanti, copiate e sollevate di poco
  dom=T.dom;bpy.context.view_layer.objects.active=body;body.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bm=bmesh.from_edit_mesh(body.data);hy=float(np.median(V[:,1]))
  for f in bm.faces:
    vs=[v.index for v in f.verts];c=V[vs].mean(0);d=[dom[i] for i in vs];f.select=bool(.45<c[2]<1.33 and abs(c[0]-cx)<.24 and c[1]<hy+.02 and not any(n in('Head','neck') for n in d) and not any(('ForeArm' in n or 'Hand' in n) for n in d))
  bmesh.update_edit_mesh(body.data);bpy.ops.mesh.duplicate();bpy.ops.mesh.separate(type='SELECTED');bpy.ops.object.mode_set(mode='OBJECT')
  ap=[o for o in bpy.context.selected_objects if o.type=='MESH' and o is not body][0];ap.name='Grembiule'
  MW=ap.matrix_world.copy();bm=bmesh.new();bm.from_mesh(ap.data);bm.transform(MW)
  for co,no in(((cx,0,1.24),(0,0,1)),((cx,0,.52),(0,0,-1)),((cx+.105,0,1.08),(1,0,.28)),((cx-.105,0,1.08),(-1,0,.28))):
    bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,clear_outer=True)
  bm.normal_update()
  for v in bm.verts:v.co=v.co+v.normal*.012
  bm.transform(MW.inverted());bm.to_mesh(ap.data);bm.free()
  for p in ap.data.polygons:p.use_smooth=True
  ap.data.materials.clear();ap.data.materials.append(C.mat_color('cuoio',(.42,.27,.17),.75))
  hc,hd=C.hand_center(arm,'Right')
  pr=C.place_upright(C.import_prop('/home/claude/donna/costruttore.glb','Oggetto_martello'),hc,True,.24,tilt=(math.pi/2,0,0),grip=.3);pr.name='Oggetto_martello';C.rigid(pr,arm,'RightHand')
  al=C.lathe('Oggetto_vasetto',[(.018,0),(.03,.006),(.036,.035),(.033,.07),(.02,.098),(.013,.108),(.013,.122),(.024,.13),(.022,.134),(.008,.13)],(0,0,0),C.mat_color('alabastro',(.93,.87,.75),.3),24)
  for p in al.data.polygons:p.use_smooth=True
  al.data.transform(Matrix.Translation(hc+Vector((0,0,-.05))));C.rigid(al,arm,'RightHand');sta='idle'
body.name=KIND.capitalize()
C.export(OUT,OUTS,arm,static_action=sta)
