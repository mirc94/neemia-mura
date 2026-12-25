# Blender: la portatrice, una delle figlie di Sallùm che lavorano alle mura insieme al padre (Ne 3:12).
# Parte dalla donna già modellata per il gioco (stesso scheletro, camminata, velo che si muove con il vento)
# e la veste da donna del popolo che lavora:
#  - niente ori: il diadema, gli orecchini e i bracciali spariscono dalla texture (si riempiono con i colori vicini);
#  - la veste rossa diventa di lana grezza, chiara e poco tinta (nel gioco ogni portatrice la avrà di un colore naturale diverso);
#  - le pantofole dorate diventano sandali di cuoio;
#  - nella mano sinistra la cesta delle macerie, la stessa dei portatori (si posa e si riprende presso le mura, Ne 4:10).
# Aspetto preciso della veste e del velo: ricostruzione del gioco (la Bibbia dice solo che le figlie lavoravano con lui).
# uso: python3 portatrice.py <donna_anim decompresso .glb> <portatore_anim decompresso .glb> <uscita_anim.glb> <uscita_statico.glb>
import bpy,sys,math,numpy as np,cv2
from mathutils import Vector
SRC,PORT,OUT,OUTS=sys.argv[1:5]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=SRC)
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0];body=bpy.data.objects['char1']
if 'Icosphere' in bpy.data.objects:bpy.data.objects.remove(bpy.data.objects['Icosphere'],do_unlink=True)
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
MW=body.matrix_world;me=body.data;uv=me.uv_layers.active.data;V=np.array([MW@v.co for v in me.vertices])
mat=body.data.materials[0];img=[n.image for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and n.outputs[0].links and any(l.to_socket.name=='Base Color' or 'Color' in l.to_socket.name for l in n.outputs[0].links)][0]
W,H=img.size;px=np.array(img.pixels[:],np.float32).reshape(H,W,4);print('texture',img.name,W,H,flush=True)
def tri_mask(sel):
  m=np.zeros((H,W),np.uint8)
  for p in me.polygons:
    if sel(V[list(p.vertices)].mean(0)):
      pts=np.array([[uv[l].uv[0]*W,uv[l].uv[1]*H] for l in p.loop_indices],np.int32);cv2.fillPoly(m,[pts],1)
  return cv2.dilate(m,np.ones((5,5),np.uint8)).astype(bool)
srgb=np.clip(px[...,:3],0,1)**(1/2.2) if img.colorspace_settings.name!='sRGB' else np.clip(px[...,:3],0,1)
hsv=cv2.cvtColor((srgb*255).astype(np.uint8),cv2.COLOR_RGB2HSV).astype(np.float32);Hh,Sa,Va=hsv[...,0]*2,hsv[...,1]/255,hsv[...,2]/255
# ---------- 1) via gli ori (diadema, orecchini, bracciali): si riempiono con i colori vicini
gold=(Hh>30)&(Hh<62)&(Sa>.33)&(Va>.42)&~tri_mask(lambda c:c[2]<.13)
gold=cv2.dilate(gold.astype(np.uint8),np.ones((5,5),np.uint8))
b8=(srgb*255).astype(np.uint8);b8=cv2.inpaint(b8,gold,6,cv2.INPAINT_TELEA);srgb=b8.astype(np.float32)/255;print('ori tolti: pixel',int(gold.sum()),flush=True)
# ---------- 2) la veste rossa diventa lana grezza chiara (sotto il collo; labbra e guance restano)
hsv=cv2.cvtColor(b8,cv2.COLOR_RGB2HSV).astype(np.float32);Hh,Sa,Va=hsv[...,0]*2,hsv[...,1]/255,hsv[...,2]/255
dress=((((Hh>300)|(Hh<12))&(Sa>.25))|(((Hh>290)|(Hh<20))&(Sa>.12)&tri_mask(lambda c:1.2<c[2]<1.4)))&tri_mask(lambda c:c[2]<1.4)&~tri_mask(lambda c:c[2]>1.37 and c[1]<-.05)  # anche lo scollo; non le labbra
lum=(srgb@np.array([.3,.59,.11]))[...,None];wool=np.array([.86,.8,.7])
k=cv2.GaussianBlur(dress.astype(np.float32),(0,0),1.2)[...,None]
srgb=srgb*(1-k)+np.clip(wool*lum*1.75,0,1)*k;print('veste ritinta: pixel',int(dress.sum()),flush=True)
# ---------- 3) sandali di cuoio al posto delle pantofole dorate
feet=tri_mask(lambda c:c[2]<.11);srgb[feet]=srgb[feet]*np.array([.62,.48,.36])
px[...,:3]=srgb**2.2 if img.colorspace_settings.name!='sRGB' else srgb;img.pixels.foreach_set(px.ravel());img.update()
# ---------- 4) la cesta nella mano sinistra (dal portatore)
before=set(bpy.data.objects);acts=set(bpy.data.actions);bpy.ops.import_scene.gltf(filepath=PORT);new=[o for o in bpy.data.objects if o not in before]
for ac in [a_ for a_ in bpy.data.actions if a_ not in acts]:bpy.data.actions.remove(ac)  # i movimenti del portatore non servono: restano quelli della donna
ces=[o for o in new if o.name.startswith('Oggetto_cesta')][0]
pa=[o for o in new if o.type=='ARMATURE'][0];ph=pa.matrix_world@pa.data.bones['LeftHand'].head_local
for o in new:
  if o is not ces:bpy.data.objects.remove(o,do_unlink=True)
M=ces.matrix_world.copy();ces.parent=None;ces.matrix_world=M
# la cesta del portatore porta con sé un pezzo della sua mano: si tolgono le facce vicine alla mano del portatore
import bmesh
nt=ces.data.materials[0].node_tree;bc=nt.nodes['Principled BSDF'].inputs['Base Color'].links[0].from_node
while bc.type!='TEX_IMAGE':bc=[i for i in bc.inputs if i.links][0].links[0].from_node
ci=bc.image;CW,CH=ci.size;cp=np.array(ci.pixels[:],np.float32).reshape(CH,CW,4)[...,:3]
bm=bmesh.new();bm.from_mesh(ces.data);MWc=ces.matrix_world;ul=bm.loops.layers.uv.active;dl=[]
for f in bm.faces:  # la mano: facce color pelle (tono rossiccio) vicine alla mano del portatore
  if ((MWc@f.calc_center_median())-ph).length>.16:continue
  q=np.mean([l[ul].uv[:] for l in f.loops],0);col=cp[min(CH-1,max(0,int(q[1]*CH))),min(CW-1,max(0,int(q[0]*CW)))]
  h,sa,va=cv2.cvtColor((np.array([[np.clip(col,0,1)]])*255).astype(np.uint8),cv2.COLOR_RGB2HSV)[0,0]
  if h*2<24 and sa/255>.25:dl.append(f)
bmesh.ops.delete(bm,geom=dl,context='FACES');bm.to_mesh(ces.data);bm.free();print('mano tolta: facce',len(dl),flush=True)
for md in list(ces.modifiers):ces.modifiers.remove(md)
ces.vertex_groups.clear();bpy.context.view_layer.objects.active=ces;ces.select_set(True);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);ces.select_set(False)
cv_=np.array([v.co for v in ces.data.vertices]);top=cv_[cv_[:,2]>cv_[:,2].max()-.04].mean(0)
hand=arm.matrix_world@arm.data.bones['LeftHand'].head_local;off=Vector((hand.x-top[0]+.01,hand.y-top[1],hand.z-top[2]-.05))
for v in ces.data.vertices:v.co=v.co+off
for b in arm.data.bones:ces.vertex_groups.new(name=b.name)
ces.vertex_groups['LeftHand'].add([v.index for v in ces.data.vertices],1.0,'REPLACE')
ces.parent=arm;ces.matrix_parent_inverse=arm.matrix_world.inverted();md=ces.modifiers.new('Armature','ARMATURE');md.object=arm;ces.name='Oggetto_cesta'
body.name='Portatrice'
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_skins=True,export_morph=True,export_extras=True,export_yup=True)
print('animata',OUT,flush=True)
for o in [o for o in bpy.data.objects if o.type=='MESH']:
  bpy.context.view_layer.objects.active=o;o.select_set(True)
  if o.data.shape_keys:
    for kb in list(o.data.shape_keys.key_blocks)[::-1]:o.shape_key_remove(kb)
  for md in list(o.modifiers):
    if md.type=='ARMATURE':bpy.ops.object.modifier_apply(modifier=md.name)
  M=o.matrix_world.copy();o.parent=None;o.matrix_world=M;o.select_set(False)
  if 'cloth' in o.data:del o.data['cloth']
bpy.data.objects.remove(arm,do_unlink=True)
bpy.ops.export_scene.gltf(filepath=OUTS,export_format='GLB',export_animations=False,export_yup=True,export_apply=True)
print('statica',OUTS,flush=True)
