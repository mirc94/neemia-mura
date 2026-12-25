# Strumenti comuni per ricavare nuovi personaggi dai modelli già nel gioco (Blender come modulo Python, bpy).
# - texture: maschere per zona del corpo (dalle facce del modello), ritinta, invecchiamento di capelli e barba;
# - pose: orientare un osso verso una direzione, IK a due ossa (braccia e gambe), chiavi di animazione;
# - oggetti rigidi agganciati a un osso (rotolo, giara, pettorale, turbante...);
# - esportazione: animata (clip idle, walk, work) e statica.
import bpy,math,numpy as np,cv2,bmesh
from mathutils import Vector,Matrix,Quaternion

def load(path):
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=path)
  for n in ['Icosphere']:
    if n in bpy.data.objects:bpy.data.objects.remove(bpy.data.objects[n],do_unlink=True)
  arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
  body=max([o for o in bpy.data.objects if o.type=='MESH' and not o.name.startswith('Oggetto_')],key=lambda o:len(o.data.vertices))
  return arm,body

def drop_objects(prefixes):
  for o in [o for o in bpy.data.objects if o.type=='MESH' and any(o.name.startswith(p) for p in prefixes)]:bpy.data.objects.remove(o,do_unlink=True)

# ---------------- texture
class Tex:
  def __init__(s,body):
    s.body=body;s.me=body.data;s.uv=s.me.uv_layers.active.data;MW=body.matrix_world;s.V=np.array([MW@v.co for v in s.me.vertices])
    mat=s.me.materials[0];s.img=[n.image for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and n.outputs[0].links and any('Color' in l.to_socket.name for l in n.outputs[0].links)][0]
    s.W,s.H=s.img.size;s.px=np.array(s.img.pixels[:],np.float32).reshape(s.H,s.W,4);s.lin=s.img.colorspace_settings.name!='sRGB'
    s.rgb=np.clip(s.px[...,:3],0,1)**(1/2.2) if s.lin else np.clip(s.px[...,:3],0,1)
    # peso dominante di ogni vertice: a quale osso appartiene
    names={g.index:g.name for g in body.vertex_groups};s.dom=[]
    for v in s.me.vertices:
      best=max(v.groups,key=lambda g:g.weight,default=None);s.dom.append(names.get(best.group,'') if best else '')
  def mask(s,sel,dil=5):
    """sel(centro_faccia, ossa_dominanti) -> bool; maschera nello spazio della texture"""
    m=np.zeros((s.H,s.W),np.uint8)
    for p in s.me.polygons:
      vs=list(p.vertices)
      if sel(s.V[vs].mean(0),[s.dom[i] for i in vs]):
        pts=np.array([[s.uv[l].uv[0]*s.W,s.uv[l].uv[1]*s.H] for l in p.loop_indices],np.int32);cv2.fillPoly(m,[pts],1)
    return cv2.dilate(m,np.ones((dil,dil),np.uint8)).astype(bool) if dil else m.astype(bool)
  def hsv(s):
    h=cv2.cvtColor((s.rgb*255).astype(np.uint8),cv2.COLOR_RGB2HSV).astype(np.float32);return h[...,0]*2,h[...,1]/255,h[...,2]/255
  def tint(s,m,col,gain=1.6,soft=1.2,keep_detail=True):
    """ritinge la zona m con il colore col, tenendo le pieghe (luminosità) del tessuto"""
    lum=(s.rgb@np.array([.3,.59,.11]))[...,None];k=cv2.GaussianBlur(m.astype(np.float32),(0,0),soft)[...,None]
    new=np.clip(np.array(col)*lum*gain,0,1) if keep_detail else np.array(col)*np.ones_like(s.rgb)
    s.rgb=s.rgb*(1-k)+new*k
  def inpaint(s,m,r=6):
    b8=(s.rgb*255).astype(np.uint8);b8=cv2.inpaint(b8,m.astype(np.uint8),r,cv2.INPAINT_TELEA);s.rgb=b8.astype(np.float32)/255
  def save(s):
    s.px[...,:3]=s.rgb**2.2 if s.lin else s.rgb;s.img.pixels.foreach_set(s.px.ravel());s.img.update()

def age_hair(T,head_z,front_ok=True,grey=(.78,.76,.72),thr=.33):
  """capelli e barba grigi: pixel scuri e poco saturi della testa"""
  Hh,Sa,Va=T.hsv();head=T.mask(lambda c,d:c[2]>head_z and any(n in ('Head','neck','head_end') for n in d),3)
  hair=head&(Va<thr)&(Sa<.55)
  lum=(T.rgb@np.array([.3,.59,.11]))[...,None];k=cv2.GaussianBlur(hair.astype(np.float32),(0,0),1.0)[...,None]
  g=np.clip(np.array(grey)*(.55+lum*1.4),0,1);T.rgb=T.rgb*(1-k)+g*k;return int(hair.sum())

# ---------------- pose
def ctx_update():bpy.context.view_layer.update()
def wmat(arm,pb):return arm.matrix_world@pb.matrix
def whead(arm,name):return wmat(arm,arm.pose.bones[name]).translation.copy()
def rest_pose(arm):
  for pb in arm.pose.bones:pb.rotation_mode='QUATERNION';pb.rotation_quaternion=(1,0,0,0);pb.location=(0,0,0);pb.scale=(1,1,1)
  ctx_update()
def set_world(arm,pb,M):pb.matrix=arm.matrix_world.inverted()@M;ctx_update()
def aim(arm,name,d,twist=0):
  """gira l'osso perché punti nella direzione d (mondo), con la minima rotazione"""
  pb=arm.pose.bones[name];M=wmat(arm,pb);loc,rot,sc=M.decompose();y=rot@Vector((0,1,0));r=y.rotation_difference(Vector(d).normalized())
  if twist:r=Quaternion(Vector(d).normalized(),twist)@r
  set_world(arm,pb,Matrix.LocRotScale(loc,r@rot,sc))
def aim_child(arm,name,child,d):
  """gira l'osso perché il suo figlio (child) stia nella direzione d: le ossa di Meshy non puntano sempre verso il figlio"""
  pb=arm.pose.bones[name];M=wmat(arm,pb);loc,rot,sc=M.decompose();cur=whead(arm,child)-loc;r=cur.rotation_difference(Vector(d).normalized())
  set_world(arm,pb,Matrix.LocRotScale(loc,r@rot,sc))
def rot_world(arm,name,q,loc=None):
  pb=arm.pose.bones[name];M=wmat(arm,pb);l,r,sc=M.decompose();set_world(arm,pb,Matrix.LocRotScale(loc if loc is not None else l,q@r,sc))
def length(arm,a,b):return (arm.matrix_world@arm.data.bones[b].head_local-arm.matrix_world@arm.data.bones[a].head_local).length
def ik2(arm,up,lo,end,target,pole):
  """IK a due ossa: up -> lo -> end (es. LeftArm, LeftForeArm, LeftHand): la punta di lo arriva su target, il gomito verso pole"""
  a=length(arm,up,lo);b=length(arm,lo,end);S=whead(arm,up);T=Vector(target);d=T-S;L=min(max(d.length,abs(a-b)+1e-3),a+b-1e-4);dn=d.normalized()
  ca=(a*a+L*L-b*b)/(2*a*L);sa=math.sqrt(max(0,1-ca*ca));p=Vector(pole);pn=(p-p.project(dn)).normalized()
  E=S+dn*a*ca+pn*a*sa;aim_child(arm,up,lo,E-S);E2=whead(arm,lo);aim_child(arm,lo,end,S+dn*L-E2);return E
def key_all(arm,frame,loc_bones=('Hips',)):
  for pb in arm.pose.bones:
    pb.keyframe_insert('rotation_quaternion',frame=frame)
    if pb.name in loc_bones:pb.keyframe_insert('location',frame=frame)
    pb.keyframe_insert('scale',frame=frame)
def new_action(arm,name):
  if name in bpy.data.actions:bpy.data.actions.remove(bpy.data.actions[name])
  if not arm.animation_data:arm.animation_data_create()
  a=bpy.data.actions.new(name);arm.animation_data.action=a;return a
def fcurves(a):
  try:
    return list(a.fcurves)
  except Exception:
    out=[]
    for l in a.layers:
      for st in l.strips:
        for cb in st.channelbags:out+=list(cb.fcurves)
    return out
def stash_all(arm):
  """ogni azione su una traccia NLA propria, così l'esportatore glTF le prende tutte"""
  if not arm.animation_data:arm.animation_data_create()
  arm.animation_data.action=None
  for tr in list(arm.animation_data.nla_tracks):arm.animation_data.nla_tracks.remove(tr)
  for a in bpy.data.actions:
    a.use_fake_user=True

# ---------------- oggetti rigidi su un osso
def rigid(obj,arm,bone):
  for b in arm.data.bones:obj.vertex_groups.new(name=b.name)
  obj.vertex_groups[bone].add([v.index for v in obj.data.vertices],1.0,'REPLACE')
  obj.parent=arm;obj.matrix_parent_inverse=arm.matrix_world.inverted();md=obj.modifiers.new('Armature','ARMATURE');md.object=arm;return obj
def mat_color(name,col,rough=.7,metal=0.):
  m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*[c**2.2 for c in col],1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;return m
def mesh_from_bm(name,bm,mat):
  me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
  if isinstance(mat,(list,tuple)):
    for m in mat:me.materials.append(m)
  else:me.materials.append(mat)
  return o

# ---------------- esportazione
def export(out_anim,out_static,arm,static_action='idle'):
  stash_all(arm)
  bpy.ops.export_scene.gltf(filepath=out_anim,export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_skins=True,export_morph=True,export_extras=True,export_yup=True)
  print('animata',out_anim,flush=True)
  rest_pose(arm)
  # la versione statica ha la posa del primo fotogramma di idle (non quella di partenza del rig)
  a=bpy.data.actions.get(static_action)
  if a:arm.animation_data.action=a;sc=bpy.context.scene;f=a.frame_range[0];sc.frame_set(int(f),subframe=f-int(f));ctx_update()
  for o in [o for o in bpy.data.objects if o.type=='MESH']:
    bpy.context.view_layer.objects.active=o;o.select_set(True)
    if o.data.shape_keys:
      for kb in list(o.data.shape_keys.key_blocks)[::-1]:o.shape_key_remove(kb)
    for md in list(o.modifiers):
      if md.type=='ARMATURE':bpy.ops.object.modifier_apply(modifier=md.name)
    M=o.matrix_world.copy();o.parent=None;o.matrix_world=M;o.select_set(False)
    if 'cloth' in o.data:del o.data['cloth']
  bpy.data.objects.remove(arm,do_unlink=True)
  bpy.ops.export_scene.gltf(filepath=out_static,export_format='GLB',export_animations=False,export_yup=True,export_apply=True)
  print('statica',out_static,flush=True)

def _remove_fc(a,pred):
  try:
    for fc in [fc for fc in a.fcurves if pred(fc)]:a.fcurves.remove(fc)
  except Exception:
    for l in a.layers:
      for st in l.strips:
        for cb in st.channelbags:
          for fc in [fc for fc in cb.fcurves if pred(fc)]:cb.fcurves.remove(fc)
def frames_of(a):
  fs=set()
  for fc in fcurves(a):
    for k in fc.keyframe_points:fs.add(round(k.co.x,3))
  return sorted(fs)
def goto(f):bpy.context.scene.frame_set(int(math.floor(f)),subframe=f-math.floor(f));ctx_update()
def bdir(arm,name):return (wmat(arm,arm.pose.bones[name]).to_3x3().normalized()@Vector((0,1,0))).normalized()
def mirror_arm(arm,src='Right',dst='Left',half=('walk',),chain=('Shoulder','Arm','ForeArm','Hand')):
  """il braccio dst rifà i movimenti del braccio src, specchiati (per la camminata sfasati di mezzo passo)"""
  for a in [a for a in bpy.data.actions]:
    arm.animation_data.action=a;fr=frames_of(a);P=fr[-1]-fr[0];off=P/2 if a.name in half else 0;D={}
    for f in fr:
      g=f+off
      if g>fr[-1]:g-=P
      goto(g);D[f]=[Vector((-d.x,d.y,d.z)) for d in (bdir(arm,src+b) for b in chain)]
    _remove_fc(a,lambda fc:any(('"%s%s"'%(dst,b)) in fc.data_path for b in chain))
    for f in fr:
      goto(f)
      for pb in [arm.pose.bones[dst+b] for b in chain]:pb.rotation_mode='QUATERNION';pb.rotation_quaternion=(1,0,0,0)
      ctx_update()
      for b,d in zip(chain,D[f]):aim(arm,dst+b,d)
      for b in chain:arm.pose.bones[dst+b].keyframe_insert('rotation_quaternion',frame=f)
    print('braccio specchiato in',a.name,len(fr),'fotogrammi',flush=True)

def import_prop(path,objname):
  """prende un oggetto (es. Oggetto_rotolo) da un altro modello del gioco, senza scheletro né animazioni"""
  before=set(bpy.data.objects);acts=set(bpy.data.actions);bpy.ops.import_scene.gltf(filepath=path);new=[o for o in bpy.data.objects if o not in before]
  for ac in [a_ for a_ in bpy.data.actions if a_ not in acts]:bpy.data.actions.remove(ac)
  ob=[o for o in new if o.name.startswith(objname)][0]
  for o in new:
    if o is not ob:bpy.data.objects.remove(o,do_unlink=True)
  M=ob.matrix_world.copy();ob.parent=None;ob.matrix_world=M
  for md in list(ob.modifiers):ob.modifiers.remove(md)
  ob.vertex_groups.clear();bpy.context.view_layer.objects.active=ob;ob.select_set(True);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);ob.select_set(False)
  return ob
def place_upright(ob,center,heavy_up=False,length=None,tilt=(0,0,0),grip=.5):
  """l'asse lungo dell'oggetto diventa verticale, il centro va in center"""
  P=np.array([v.co for v in ob.data.vertices]);c=P.mean(0);Q=P-c;w,ev=np.linalg.eigh(Q.T@Q);ax=Vector(ev[:,-1])
  r=ax.rotation_difference(Vector((0,0,1)));R=r.to_matrix()
  Pn=np.array([R@Vector(q) for q in Q])
  if heavy_up!=None:
    # dove c'è più materia (per il martello, la testa) va in alto o in basso
    up=(np.abs(Pn[:,2])*np.sign(Pn[:,2])).sum()
    if (up<0)==heavy_up:Pn[:,[0,2]]*=-1
  if length:Pn*=length/(Pn[:,2].max()-Pn[:,2].min())
  z0,z1=Pn[:,2].min(),Pn[:,2].max();Pn[:,2]-=z0+(z1-z0)*grip
  E=Matrix.Rotation(tilt[0],3,'X')@Matrix.Rotation(tilt[1],3,'Y')@Matrix.Rotation(tilt[2],3,'Z')
  for v,q in zip(ob.data.vertices,Pn):v.co=Vector(center)+E@Vector(q)
  return ob

def hand_center(arm,side,d=.065):
  b=arm.data.bones[side+'Hand'];h=arm.matrix_world@b.head_local;t=arm.matrix_world@b.tail_local;return h+(t-h).normalized()*d,(t-h).normalized()

def rigid_in_pose(obj,arm,bone,action,frame):
  """l'oggetto è stato messo dove deve stare nella posa (action, frame): lo si riporta nella posa di partenza e lo si lega all'osso"""
  arm.animation_data.action=bpy.data.actions[action];goto(frame);Mp=wmat(arm,arm.pose.bones[bone])
  rest_pose(arm);arm.animation_data.action=None;rest_pose(arm);Mb=wmat(arm,arm.pose.bones[bone])
  X=Mb@Mp.inverted()
  for v in obj.data.vertices:v.co=X@v.co
  return rigid(obj,arm,bone)
def posed_head(arm,name,action,frame):
  arm.animation_data.action=bpy.data.actions[action];goto(frame);p=whead(arm,name);return p
def lathe(name,prof,cen,mat,n=20):
  bm=bmesh.new();rings=[[bm.verts.new((cen[0]+r*math.cos(2*math.pi*i/n),cen[1]+r*math.sin(2*math.pi*i/n),cen[2]+z)) for i in range(n)] for r,z in prof]
  for a,b in zip(rings,rings[1:]):
    for i in range(n):bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
  bot=bm.verts.new((cen[0],cen[1],cen[2]+prof[0][1]))
  for i in range(n):bm.faces.new((rings[0][(i+1)%n],rings[0][i],bot))
  bmesh.ops.recalc_face_normals(bm,faces=bm.faces);return mesh_from_bm(name,bm,mat)
def child_scale(arm,head=1.22,leg=.86,armk=.9,drop=None):
  """proporzioni da bambino nelle clip: testa più grande, gambe e braccia più corte; il bacino scende quanto si accorciano le gambe"""
  rest_pose(arm);legL=whead(arm,'LeftUpLeg').z;drop=legL*(1-leg) if drop is None else drop
  S={'Head':head,'LeftUpLeg':leg,'RightUpLeg':leg,'LeftArm':armk,'RightArm':armk}
  for a in bpy.data.actions:
    for fc in fcurves(a):
      for bn,k in S.items():
        if fc.data_path=='pose.bones["%s"].scale'%bn:
          for kp in fc.keyframe_points:kp.co.y=k;kp.handle_left.y=k;kp.handle_right.y=k
      if fc.data_path=='pose.bones["Hips"].location' and fc.array_index==1:
        for kp in fc.keyframe_points:kp.co.y-=drop;kp.handle_left.y-=drop;kp.handle_right.y-=drop
    # se una clip non ha la scala di un osso, la si aggiunge costante
    have={fc.data_path for fc in fcurves(a)}
    arm.animation_data.action=a;fr=frames_of(a)
    for bn,k in S.items():
      if 'pose.bones["%s"].scale'%bn not in have:
        pb=arm.pose.bones[bn];pb.scale=(k,k,k)
        for f in (fr[0],fr[-1]):pb.keyframe_insert('scale',frame=f)
  arm.animation_data.action=None;return drop

def flatten_normals(T,m):
  """dove si ridipinge (es. la barba tolta) anche la mappa dei rilievi diventa piatta"""
  mat=T.me.materials[0];imgs=[n.image for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and n.image!=T.img]
  for im in imgs:
    W,H=im.size
    if (W,H)!=(T.W,T.H):continue
    px=np.array(im.pixels[:],np.float32).reshape(H,W,4);mm=cv2.resize(m.astype(np.uint8),(W,H))>0
    nm='normal' in im.name.lower() or any(l.to_node.type=='NORMAL_MAP' for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image==im for l in n.outputs[0].links)
    if nm:px[mm,0]=.5;px[mm,1]=.5;px[mm,2]=1.
    elif 'ao' in im.name.lower() or 'occlusion' in im.name.lower():px[mm,0]=np.maximum(px[mm,0],.92)
    else:print('immagine lasciata',im.name,flush=True);continue
    im.pixels.foreach_set(px.ravel());im.update();print('rilievi spianati in',im.name,int(mm.sum()),flush=True)
