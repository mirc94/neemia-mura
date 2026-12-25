# Blender: i sacerdoti e il sommo sacerdote Eliasìb che costruiscono la Porta delle Pecore (Ne 3:1).
# Si parte da un modello con la veste lunga e il copricapo avvolto (quello di Semaia, senza la sua ciotola) e:
#  - sacerdote: veste e copricapo di lino bianco, cintura tessuta di blu, porpora e scarlatto (Esodo 28:39, 40);
#    nella mano destra un martello: costruiscono la porta;
#  - Eliasìb, sommo sacerdote: sopra la veste di lino il mantello blu senza maniche, con melagrane e campanelli d'oro
#    all'orlo (Esodo 28:31-34); l'efod d'oro, blu, porpora e scarlatto con le due pietre di onice sulle spalle (Esodo 28:6-12);
#    il pettorale con dodici pietre in quattro file (Esodo 28:15-21); il turbante con la lamina d'oro sul davanti (Esodo 28:36-38);
#    barba e capelli grigi; nella mano destra un rotolo.
# Invenzione del gioco: la Bibbia non descrive l'aspetto di Eliasìb mentre lavora; le vesti sacre servono a riconoscerlo
# (aspetto ricostruito da Esodo 28, non descritto in Neemia 3).
# uso: python3 sacerdoti.py <semaia decompresso .glb> sacerdote|eliasib <uscita_anim.glb> <uscita_statico.glb>
#      (variabili SCRIBA e COSTR: modelli decompressi da cui prendere rotolo e martello)
import bpy,sys,math,numpy as np,cv2,bmesh,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import comune as C
from mathutils import Vector,Matrix
SRC,KIND,OUT,OUTS=sys.argv[-4:];HP=KIND=='eliasib';DON='/home/claude/donna/'
arm,body=C.load(SRC);C.drop_objects(['Oggetto_ciotola'])
T=C.Tex(body);V=T.V
head=V[[i for i,d in enumerate(T.dom) if d in ('Head','head_end')]];top=head[:,2].max();hc=head.mean(0);cx=float(np.median(V[:,0]))
ARMS=('Arm','ForeArm','Hand','Shoulder')
isarm=lambda d:sum(any(a in n for a in ARMS) for n in d)>len(d)/2
isfoot=lambda d:any('Foot' in n or 'Toe' in n for n in d)
Hh,Sa,Va=T.hsv()
nohead=T.mask(lambda c,d:not any(n in('Head','neck','head_end') for n in d) and not isfoot(d))
purple=nohead&(Hh>190)&(Hh<345)&(Sa>.01)
# ---------- veste di lino bianco
T.tint(purple,(.93,.9,.83),gain=1.75)
# ---------- copricapo di lino (Esodo 28:40): la fascia avvolta in testa
cap=T.mask(lambda c,d:c[2]>top-.095 and any(n in('Head','head_end') for n in d),3)&(Va>.22)&(Sa<.42)
T.tint(cap,(.94,.92,.86),gain=1.8)
# ---------- cintura (Esodo 28:39; 39:29): in vita, a righe blu, porpora, scarlatto e lino
waist=T.mask(lambda c,d:.95<c[2]<1.05 and not isarm(d))
yy=np.arange(T.H)[:,None]*np.ones((1,T.W));band=((yy//5)%4).astype(int)
cols=np.array([[.16,.25,.55],[.42,.16,.4],[.68,.14,.12],[.9,.86,.78]])
k=cv2.GaussianBlur(waist.astype(np.float32),(0,0),1.0)[...,None];lum=T.rgb@np.array([.3,.59,.11])
T.rgb=T.rgb*(1-k)+np.clip(cols[band]*(.5+lum[...,None]*.8),0,1)*k
if HP:
  # ---------- mantello blu senza maniche (Esodo 28:31): la veste tranne le maniche
  robe=purple&T.mask(lambda c,d:not isarm(d) and c[2]<1.42)&~waist
  T.tint(robe,(.17,.28,.6),gain=1.3)
  # orlo: melagrane di blu, porpora e scarlatto e campanelli d'oro, alternati (Esodo 28:33, 34)
  rz=np.array([c[2] for c,d in zip(V,T.dom) if 'Leg' in d and 'Up' not in d]);lowz=np.percentile(rz,6)
  for s_ in range(40):
    a0=s_/40*2*math.pi;a1=(s_+1)/40*2*math.pi
    m=T.mask(lambda c,d,a0=a0,a1=a1:lowz<c[2]<lowz+.04 and a0<=(math.atan2(c[0]-cx,c[1]-hc[1])%(2*math.pi))<a1 and not isfoot(d),1)&purple
    T.tint(m,(.95,.74,.26) if s_%2 else (.66,.14,.13),gain=1.5)
  C.age_hair(T,top-.34)
T.save()
gold=C.mat_color('oro',(.98,.78,.36),.35,.55)
def addbox(bm,c,s):
  r=bmesh.ops.create_cube(bm,size=1)['verts']
  for v in r:v.co=Vector((c[0]+v.co.x*s[0],c[1]+v.co.y*s[1],c[2]+v.co.z*s[2]))
def front_y(z,x=None,w=.05):
  x=cx if x is None else x;s=V[(np.abs(V[:,2]-z)<.025)&(np.abs(V[:,0]-x)<w)];return float(s[:,1].min()) if len(s) else float(hc[1]-.15)
if HP:
  # lamina d'oro sul davanti del turbante (Esodo 28:36-38)
  zl=top-.06;bm=bmesh.new();addbox(bm,(hc[0],front_y(zl,hc[0],.03)-.004,zl),(.07,.006,.026));C.rigid(C.mesh_from_bm('Lamina',bm,gold),arm,'Head')
  # ---------- efod: le facce del busto copiate e sollevate di poco, tessuto d'oro con fili di blu, porpora, scarlatto e lino (Esodo 28:6)
  bpy.context.view_layer.objects.active=body;body.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bm=bmesh.from_edit_mesh(body.data)
  for f in bm.faces:
    vs=[v.index for v in f.verts];c=V[vs].mean(0);d=[T.dom[i] for i in vs]
    f.select=bool(.97<c[2]<1.36 and not isarm(d) and not any(n in("Head","neck") for n in d))
  bmesh.update_edit_mesh(body.data);bpy.ops.mesh.duplicate();bpy.ops.mesh.separate(type='SELECTED');bpy.ops.object.mode_set(mode='OBJECT')
  ep=[o for o in bpy.context.selected_objects if o.type=='MESH' and o is not body][0];ep.name='Efod';body.select_set(False);me=ep.data
  for v in me.vertices:v.co=v.co+v.normal*.012
  if me.shape_keys:
    for kb in list(me.shape_keys.key_blocks)[::-1]:ep.shape_key_remove(kb)
  W=256;img=bpy.data.images.new('efod',W,W);st=np.zeros((W,W,4),np.float32);st[...,3]=1
  thr=np.array([[.16,.25,.58],[.45,.15,.42],[.72,.14,.12],[.92,.88,.8]]);goldc=np.array([.96,.78,.38])
  for x in range(W):st[:,x,:3]=thr[(x//9)%4] if x%9<2 else goldc
  st[...,:3]*=(.86+.14*np.sin(np.arange(W)[:,None]*1.7))[...,None]
  img.pixels.foreach_set((st**np.array([2.2,2.2,2.2,1],np.float32)).astype(np.float32).ravel());img.pack()
  m=bpy.data.materials.new('efod');m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];tx=nt.nodes.new('ShaderNodeTexImage');tx.image=img;nt.links.new(tx.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.45;b.inputs['Metallic'].default_value=.3
  me.materials.clear();me.materials.append(m);uvl=me.uv_layers.active
  for p in me.polygons:
    for li in p.loop_indices:
      co=me.vertices[me.loops[li].vertex_index].co;uvl.data[li].uv=((math.atan2(co.x-cx,co.y-hc[1])/(2*math.pi)+.5)*7,co.z*3)
  # pietre di onice sulle spalle, in castoni d'oro (Esodo 28:9-12)
  onyx=C.mat_color('onice',(.08,.08,.1),.15,.1);bo=bmesh.new();bg=bmesh.new()
  for xs in (-.11,.11):
    s=V[(np.abs(V[:,0]-(cx+xs))<.025)&(np.abs(V[:,1]-hc[1])<.07)&(V[:,2]<1.55)&(V[:,2]>1.25)]
    p=s[s[:,2].argmax()] if len(s) else np.array([cx+xs,hc[1],1.42])
    r=bmesh.ops.create_uvsphere(bo,u_segments=12,v_segments=8,radius=.016)['verts']
    for v in r:v.co=Vector((v.co.x+p[0],v.co.y+p[1],v.co.z*.55+p[2]+.012))
    addbox(bg,(p[0],p[1],p[2]+.006),(.042,.042,.008))
  C.rigid(C.mesh_from_bm('Onice',bo,onyx),arm,'Spine');C.rigid(C.mesh_from_bm('Castoni',bg,gold),arm,'Spine')
  # pettorale: dodici pietre in quattro file di tre, in castoni d'oro (Esodo 28:17-21)
  zc=1.22;fy=front_y(zc)-.018
  stones=[(.55,.1,.12),(.7,.62,.32),(.16,.45,.28),(.25,.55,.58),(.18,.26,.55),(.36,.42,.3),(.7,.42,.22),(.5,.46,.44),(.42,.26,.5),(.62,.66,.36),(.14,.12,.13),(.32,.5,.38)]
  bp=bmesh.new();addbox(bp,(cx,fy,zc),(.17,.01,.19));C.rigid(C.mesh_from_bm('Pettorale',bp,gold),arm,'Spine')
  for i,col in enumerate(stones):
    r_,c_=divmod(i,3);bs=bmesh.new();addbox(bs,(cx+(c_-1)*.05,fy-.006,zc+.066-r_*.044),(.034,.008,.03))
    C.rigid(C.mesh_from_bm('Pietra',bs,C.mat_color('pietra%d'%i,col,.2,0.)),arm,'Spine')
# ---------- nella mano destra: Eliasìb un rotolo, i sacerdoti un martello per la porta (Ne 3:1)
hc_,hd_=C.hand_center(arm,'Right')
if HP:pr=C.place_upright(C.import_prop(os.environ.get('SCRIBA',DON+'scriba.glb'),'Oggetto_rotolo'),hc_,None,.28,tilt=(math.pi/2,0,0));pr.name='Oggetto_rotolo'
else:pr=C.place_upright(C.import_prop(os.environ.get('COSTR',DON+'costruttore.glb'),'Oggetto_martello'),hc_,True,.34,tilt=(math.pi/2,0,0),grip=.3);pr.name='Oggetto_martello'
C.rigid(pr,arm,'RightHand')
# le parti aggiunte (lamina, onici, pettorale, pietre) in un solo oggetto: meno disegni per fotogramma
add=[o for o in bpy.data.objects if o.type=='MESH' and o.name.split('.')[0] in ('Lamina','Onice','Castoni','Pettorale','Pietra')]
if add:
  bpy.ops.object.select_all(action='DESELECT')
  for o in add:o.select_set(True)
  bpy.context.view_layer.objects.active=add[0];bpy.ops.object.join();add[0].name='Ornamenti'
body.name='Eliasib' if HP else 'Sacerdote'
C.export(OUT,OUTS,arm)
