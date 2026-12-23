# Blender: versione leggera di un personaggio animato, fatta bene.
# Il corpo viene ridotto con il Decimate di Blender (riduzione per collasso degli spigoli: nessun buco),
# riceve UV nuove e una texture nuova cotta dal modello pesante (colore e ombre negli incavi, AO), così non ci sono
# le macchie e le crepe della semplificazione automatica. I pesi dello scheletro passano al modello leggero.
# Facoltativo: velo simulato come tessuto (pochi modi di movimento, come le stoffe).
# uso: python3 riduci.py <in.glb> <triangoli> <risoluzione> <ao.png> <cartella_uscita> [velo]
import bpy,bmesh,sys,os,math,json,time,numpy as np
from mathutils import Vector
INP,TGT,RES,AOP,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],sys.argv[5];VELO='velo' in sys.argv[6:]
WV=float(([a[3:] for a in sys.argv[6:] if a.startswith('wv=')] or ['0'])[0])  # peso del velo nella riduzione (0 = non si riduce)
VIC='vicino' in sys.argv[6:]  # cottura con i raggi scelti a mano: per le stoffe a più strati (il velo sopra la veste)
VDA=[a[8:] for a in sys.argv[6:] if a.startswith('velo_da=')]  # copia il movimento del velo già simulato su un'altra versione (la più leggera)
os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU'
bpy.ops.import_scene.gltf(filepath=INP,merge_vertices=True)
arm=[o for o in sc.objects if o.type=='ARMATURE'][0];arm.data.pose_position='REST'
body=max([o for o in sc.objects if o.type=='MESH' and not o.name.startswith('Oggetto_') and o.vertex_groups],key=lambda o:len(o.data.polygons))
for o in list(sc.objects):
  if o.type=='MESH' and o is not body:bpy.data.objects.remove(o)
for m in list(body.modifiers):body.modifiers.remove(m)
src=body.copy();src.data=body.data.copy();sc.collection.objects.link(src);src.name='pesante'
lo=body;lo.name='leggero';nt=sum(len(p.vertices)-2 for p in lo.data.polygons)
bm=bmesh.new();bm.from_mesh(lo.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=max(lo.dimensions)*1e-5);bm.to_mesh(lo.data);bm.free()  # cuce le isole delle UV vecchie: si riduce tutto insieme
t=time.time();d=lo.modifiers.new('d','DECIMATE');d.ratio=min(1,TGT/nt);d.use_collapse_triangulate=True
if VELO or VDA:  # il velo si riduce meno: altrimenti si schiaccia sulla veste che ha sotto
  SI0=[n.image for n in src.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE' and n.image][0];w0,h0=SI0.size;S0=np.array(SI0.pixels[:],np.float32).reshape(h0,w0,SI0.channels)
  uv0=lo.data.uv_layers[0].data;wv=np.ones(len(lo.data.vertices),np.float32)
  for p in lo.data.polygons:
    for li in p.loop_indices:
      u,v=uv0[li].uv;c=S0[min(h0-1,int((v%1)*h0)),min(w0-1,int((u%1)*w0))][:3]
      if c.min()>.5 and c.max()-c.min()<.16:wv[lo.data.loops[li].vertex_index]=0
  g=lo.vertex_groups.new(name='riduci');g.add(list(range(len(wv))),1.0,'REPLACE')
  for i in np.where(wv==0)[0]:g.add([int(i)],WV,'REPLACE')
  d.vertex_group='riduci';d.vertex_group_factor=1.0;print('velo protetto',int((wv==0).sum()),'vertici',flush=True)
bpy.context.view_layer.objects.active=lo;bpy.ops.object.modifier_apply(modifier='d')
if 'riduci' in lo.vertex_groups:lo.vertex_groups.remove(lo.vertex_groups['riduci'])  # serviva solo alla riduzione
print('ridotto',nt,'->',sum(len(p.vertices)-2 for p in lo.data.polygons),'in',round(time.time()-t),'s',flush=True)
# UV nuove
for u in list(lo.data.uv_layers):lo.data.uv_layers.remove(u)
lo.data.uv_layers.new(name='UV');lo.data.uv_layers.active_index=0
for o in sc.objects:o.select_set(False)
lo.select_set(True);bpy.context.view_layer.objects.active=lo;bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(80),island_margin=.002,area_weight=0,correct_aspect=True,scale_to_bounds=False)
bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(rotate=True,margin=.003);bpy.ops.object.mode_set(mode='OBJECT')
# materiale di destinazione sul leggero
mt=bpy.data.materials.new('cotto');mt.use_nodes=True;tn=mt.node_tree.nodes.new('ShaderNodeTexImage');mt.node_tree.nodes.active=tn
lo.data.materials.clear();lo.data.materials.append(mt)
# sul pesante: l'AO come emissione (per cuocerla), il colore com'è
sm=src.data.materials[0];sm2=sm.copy();src.data.materials[0]=sm2
col=bpy.data.images.new('col',RES,RES,alpha=False);ao=bpy.data.images.new('ao',RES,RES,alpha=False);ao.colorspace_settings.name='Non-Color'
for o in sc.objects:o.select_set(False)
src.select_set(True);lo.select_set(True);bpy.context.view_layer.objects.active=lo
dim=max(lo.dimensions);ext=dim*.022
bk=sc.render.bake;bk.use_selected_to_active=True;bk.cage_extrusion=ext;bk.max_ray_distance=ext*4;bk.margin=8;bk.margin_type='EXTEND'
sc.cycles.samples=1;t=time.time()
# due cotture: con la gabbia stretta (fedele, ma qualche raggio non trova il modello pesante) e con quella larga, usata solo dove la prima resta vuota
cA=bpy.data.images.new('cA',RES,RES,alpha=False);cB=bpy.data.images.new('cB',RES,RES,alpha=False)
for im,e in ((cA,dim*.01),):
  bk.cage_extrusion=e;bk.max_ray_distance=e*3;tn.image=im;bpy.ops.object.bake(type='DIFFUSE',pass_filter={'COLOR'})
A=np.array(cA.pixels[:],np.float32).reshape(-1,4);miss=A[:,:3].max(1)<.004
# dove i raggi non trovano il modello pesante: per ogni pixel si prende il punto più vicino della sua superficie
# (con i raggi lunghi si attraverserebbe il velo e si prenderebbe la veste sotto)
from mathutils.bvhtree import BVHTree
lw=lo.matrix_world;sw=src.matrix_world;sme=src.data
bvh=BVHTree.FromPolygons([sw@v.co for v in sme.vertices],[p.vertices[:] for p in sme.polygons])
suv=sme.uv_layers[0].data
def src_img(mat):
  for n in mat.node_tree.nodes:
    if n.type=='TEX_IMAGE' and n.image and any(l.to_socket.name=='Base Color' for l in n.outputs[0].links):return n.image
  return [n.image for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image][0]
SI=src_img(sm);sw_,sh_=SI.size;SP=np.array(SI.pixels[:],np.float32).reshape(sh_,sw_,SI.channels)
AOI=bpy.data.images.load(AOP);aw_,ah_=AOI.size;AP=np.array(AOI.pixels[:],np.float32).reshape(ah_,aw_,AOI.channels)
luv=me_uv=lo.data.uv_layers[0].data;M=(np.ones(RES*RES,bool) if VIC else miss).reshape(RES,RES);need={};NRM={}
for p in lo.data.polygons:  # quali pixel mancanti cadono in quale triangolo (coordinate baricentriche)
  li=list(p.loop_indices);U=np.array([luv[k].uv[:] for k in li])*RES;x0,y0=np.floor(U.min(0)).astype(int);x1,y1=np.ceil(U.max(0)).astype(int)
  if x1<0 or y1<0 or x0>=RES or y0>=RES:continue
  xs,ys=np.meshgrid(np.arange(max(0,x0),min(RES,x1+1)),np.arange(max(0,y0),min(RES,y1+1)));xs=xs.ravel();ys=ys.ravel();sel=M[ys,xs]
  if not sel.any():continue
  xs=xs[sel]+.5;ys=ys[sel]+.5;(ax,ay),(bx,by),(cx,cy)=U;den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
  if abs(den)<1e-9:continue
  w1=((by-cy)*(xs-cx)+(cx-bx)*(ys-cy))/den;w2=((cy-ay)*(xs-cx)+(ax-cx)*(ys-cy))/den;w3=1-w1-w2;ins=(w1>-.02)&(w2>-.02)&(w3>-.02)
  if not ins.any():continue
  V3=[lw@lo.data.vertices[lo.data.loops[k].vertex_index].co for k in li]
  nw=(lw.to_3x3()@p.normal).normalized()
  for x,y,a,b,c in zip(xs[ins],ys[ins],w1[ins],w2[ins],w3[ins]):need[(int(y),int(x))]=V3[0]*a+V3[1]*b+V3[2]*c;NRM[(int(y),int(x))]=nw
filled=0
for (y,x),q in need.items():
  loc=None
  if VIC:  # raggi in avanti e indietro lungo la normale: vince lo strato più vicino rivolto dalla stessa parte
    n=NRM[(y,x)];best=None
    for dv in (n,-n):
      h=bvh.ray_cast(q-dv*1e-4,dv,dim*.04)
      if h[0] is not None:
        sc_=h[3]+(0 if h[1].dot(n)>0 else dim)
        if best is None or sc_<best[0]:best=(sc_,h)
    if best:loc,nor,fi,d=best[1]
  if loc is None:loc,nor,fi,d=bvh.find_nearest(q)
  if loc is None:continue
  pg=sme.polygons[fi];vs=[sw@sme.vertices[v].co for v in pg.vertices[:3]];ls=list(pg.loop_indices)[:3]
  from mathutils.geometry import barycentric_transform
  uvp=barycentric_transform(loc,vs[0],vs[1],vs[2],Vector((*suv[ls[0]].uv,0)),Vector((*suv[ls[1]].uv,0)),Vector((*suv[ls[2]].uv,0)))
  u,v=uvp.x%1,uvp.y%1;A[y*RES+x,:3]=SP[min(sh_-1,int(v*sh_)),min(sw_-1,int(u*sw_)),:3];filled+=1
  need[(y,x)]=AP[min(ah_-1,int(v*ah_)),min(aw_-1,int(u*aw_)),0]
print('pixel presi dal punto più vicino',filled,'di',int(miss.sum()),flush=True)
col.pixels.foreach_set(A.ravel());tn.image=col
bk.cage_extrusion=dim*.01;bk.max_ray_distance=dim*.03
print('colore cotto',round(time.time()-t),'s',flush=True)
N=sm2.node_tree.nodes;L=sm2.node_tree.links;out=[n for n in N if n.type=='OUTPUT_MATERIAL'][0];em=N.new('ShaderNodeEmission');aot=N.new('ShaderNodeTexImage');aot.image=bpy.data.images.load(AOP);aot.image.colorspace_settings.name='Non-Color'
uvn=N.new('ShaderNodeUVMap');uvn.uv_map=src.data.uv_layers[0].name;L.new(uvn.outputs[0],aot.inputs[0]);L.new(aot.outputs[0],em.inputs[0]);L.new(em.outputs[0],out.inputs[0])
tn.image=ao;bpy.ops.object.bake(type='EMIT')
X=np.array(ao.pixels[:],np.float32).reshape(-1,4)
for (y,x),val in need.items():
  if not hasattr(val,'x'):X[y*RES+x,:3]=val
ao.pixels.foreach_set(X.ravel());print('AO cotta',flush=True)  # gli stessi pixel presi dal punto più vicino
col.filepath_raw=os.path.join(OUT,'colore.png');col.file_format='PNG';col.save();ao.filepath_raw=os.path.join(OUT,'ao.png');ao.file_format='PNG';ao.save()
# vertici per il glTF: uno per ogni combinazione di vertice, UV e normale
me=lo.data;uvl=me.uv_layers[0].data;cn=me.corner_normals;vg=[g.name for g in lo.vertex_groups]
key={};V=[];I=[]
for p in me.polygons:
  for li in p.loop_indices:
    l=me.loops[li];vi=l.vertex_index;uv=uvl[li].uv;n=cn[li].vector;k=(vi,round(uv.x,5),round(uv.y,5),round(n.x,2),round(n.y,2),round(n.z,2))
    if k not in key:key[k]=len(V);V.append((vi,uv.x,uv.y,n.x,n.y,n.z))
    I.append(key[k])
pos=[];nor=[];uv=[];J=[];W=[]
for vi,u,v,nx,ny,nz in V:
  c=me.vertices[vi].co;pos.append((c.x,c.z,-c.y));nor.append((nx,nz,-ny));uv.append((u,1-v))
  gs=sorted([(g.weight,vg[g.group]) for g in me.vertices[vi].groups if g.weight>1e-4],reverse=True)[:4];s=sum(w for w,_ in gs) or 1
  gs=gs+[(0,vg[0])]*(4-len(gs));J.append([n for _,n in gs]);W.append([w/s for w,_ in gs])
names=sorted({n for j in J for n in j});ix={n:i for i,n in enumerate(names)}
data={'nv':len(V),'ni':len(I),'bones':names,'morph':0}
blob=[np.array(pos,np.float32),np.array(nor,np.float32),np.array(uv,np.float32),np.array([[ix[n] for n in j] for j in J],np.float32),np.array(W,np.float32),np.array(I,np.float32)]
# velo: simulato come tessuto, fissato in alto e dove tocca il resto della veste
if VELO:
  import random
  px=np.array(col.pixels[:],np.float32).reshape(RES,RES,4)
  def colat(u,v):return px[min(RES-1,int(v*RES)),min(RES-1,int(u*RES))][:3]
  H=max(c[1] for c in pos);H0=min(c[1] for c in pos);hh=H-H0
  bright=np.zeros(len(me.vertices))
  for p in me.polygons:
    for li in p.loop_indices:
      c=colat(*uvl[li].uv);vi=me.loops[li].vertex_index;bright[vi]=max(bright[vi],1 if (c.min()>.5 and c.max()-c.min()<.16) else 0)
  ZV=np.array([v.co.z for v in me.vertices]);zrel=(ZV-ZV.min())/(ZV.max()-ZV.min())
  veil=(bright>0)&(zrel>.12)&(zrel<.9)
  pin=veil&(zrel>.78)
  print('velo: vertici',int(veil.sum()),'fissati',int(pin.sum()),flush=True)
  dup=lo.copy();dup.data=lo.data.copy();sc.collection.objects.link(dup);dup.name='velo'
  dup.data.attributes.new('oid','INT','POINT').data.foreach_set('value',np.arange(len(me.vertices),dtype=np.int32))
  bm=bmesh.new();bm.from_mesh(dup.data);bm.verts.ensure_lookup_table()
  kill=[f for f in bm.faces if not all(veil[v.index] for v in f.verts)];bmesh.ops.delete(bm,geom=kill,context='FACES_ONLY')
  bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bm.to_mesh(dup.data);bm.free()
  oid=np.zeros(len(dup.data.vertices),np.int32);dup.data.attributes['oid'].data.foreach_get('value',oid)
  # in scala vera (metri) per la simulazione
  dup.parent=None;dup.matrix_world=lo.matrix_world.copy();bpy.context.view_layer.update()
  for o in sc.objects:o.select_set(False)
  dup.select_set(True);bpy.context.view_layer.objects.active=dup;bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
  g=dup.vertex_groups.new(name='pin');g.add([i for i in range(len(dup.data.vertices)) if pin[oid[i]] or zrel[oid[i]]>.74],1.0,'REPLACE')
  body2=lo.copy();body2.data=lo.data.copy();sc.collection.objects.link(body2);body2.parent=None;body2.matrix_world=lo.matrix_world.copy()
  for o in sc.objects:o.select_set(False)
  body2.select_set(True);bpy.context.view_layer.objects.active=body2;bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
  bmb=bmesh.new();bmb.from_mesh(body2.data);bmesh.ops.delete(bmb,geom=[f for f in bmb.faces if all(veil[v.index] for v in f.verts)],context='FACES_ONLY');bmb.to_mesh(body2.data);bmb.free()
  pass  # niente collisioni con il corpo: il velo parte già appoggiato e, rigido com'è, oscilla poco (le collisioni lo facevano esplodere)
  cl=dup.modifiers.new('cloth','CLOTH');s=cl.settings;s.quality=7;s.mass=.15;s.tension_stiffness=s.compression_stiffness=40;s.shear_stiffness=20;s.bending_stiffness=1.5;s.air_damping=1.5;cl.collision_settings.collision_quality=2;s.vertex_group_mass='pin';cl.collision_settings.distance_min=.008
  FR=230;cl.point_cache.frame_end=FR;sc.frame_start=1;sc.frame_end=FR
  bpy.ops.object.effector_add(type='WIND',rotation=(math.radians(90),0,math.radians(200)));e=bpy.context.object;e.field.noise=1.0;R=random.Random(3)
  for f in range(1,FR+1,10):
    e.field.strength=R.uniform(1.5,5.5);e.field.keyframe_insert('strength',frame=f);e.rotation_euler=(math.radians(90)+R.uniform(-.3,.3),0,math.radians(200)+R.uniform(-.5,.5));e.keyframe_insert('rotation_euler',frame=f)
  bpy.ops.ptcache.bake_all(bake=True);P=[]
  for f in range(1,FR+1):
    sc.frame_set(f);dg=bpy.context.evaluated_depsgraph_get();emm=dup.evaluated_get(dg).to_mesh();P.append(np.array([v.co[:] for v in emm.vertices]));dup.evaluated_get(dg).to_mesh_clear()
  P=np.array(P);a,n0,o0=100,96,30
  Lp=np.array([P[a+n0+i]*(1-(i/o0)**2*(3-2*i/o0))+P[a+i]*((i/o0)**2*(3-2*i/o0)) if i<o0 else P[a+i] for i in range(n0)])
  rest=np.array([v.co[:] for v in dup.data.vertices])  # posizione di partenza (in metri, sistema del mondo di Blender)
  D=Lp-rest;bad=np.abs(D).max(axis=(0,2))>.3;D[:,bad,:]=0  # i rari punti impazziti nella simulazione restano fermi
  print('velo: punti scartati',int(bad.sum()),'oscillazione massima %.3f m'%np.abs(D-D.mean(0)).max(),flush=True)
  # nel sistema del modello (centimetri del nodo, assi glTF)
  Minv=np.array(lo.matrix_world.inverted().to_3x3())
  Dl=np.einsum('ij,fvj->fvi',Minv,D);Dg=np.stack([Dl[...,0],Dl[...,2],-Dl[...,1]],-1)
  F=Dg.shape[0];Fl=Dg.reshape(F,-1);mean=Fl.mean(0);U,S,Vt=np.linalg.svd(Fl-mean,full_matrices=False);K=4;modes=Vt[:K];Wt=(Fl-mean)@Vt[:K].T  # solo l'ondeggiare attorno alla forma media; la forma modellata resta
  print('velo: varianza spiegata %.3f'%((S[:K]**2).sum()/(S**2).sum()),flush=True)
  # per vertice del glTF: modo 0 = spostamento medio (sempre pieno), poi i modi del movimento
  vmap={};
  for i,o in enumerate(oid):vmap[o]=i
  Mo=np.zeros((K,len(V),3),np.float32)
  for gi,(vi,*_r) in enumerate(V):
    j=vmap.get(vi)
    if j is not None:Mo[:,gi,:]=modes[:,j*3:j*3+3]
  data['morph']=K;data['cloth']={'fps':24,'k':K,'w':[[round(float(x),4) for x in r] for r in Wt]}
  blob.append(Mo.reshape(-1))
if VDA:
  from scipy.spatial import cKDTree
  dj=json.load(open(VDA[0]+'/dati.json'));db=np.fromfile(VDA[0]+'/dati.bin',np.float32);nv2=dj['nv'];p2=db[:nv2*3].reshape(-1,3);K=dj['morph']
  off=nv2*3+nv2*3+nv2*2+nv2*4+nv2*4+dj['ni'];M2=db[off:off+K*nv2*3].reshape(K,nv2,3)
  px=np.array(col.pixels[:],np.float32).reshape(RES,RES,4);ZV=np.array([v.co.z for v in me.vertices]);zrel=(ZV-ZV.min())/(ZV.max()-ZV.min());br=np.zeros(len(me.vertices),bool)
  for p in me.polygons:  # lo stesso criterio del velo: tessuto chiaro, tra le spalle e il fondo della veste
    for li in p.loop_indices:
      u,v=uvl[li].uv;c=px[min(RES-1,int(v*RES)),min(RES-1,int(u*RES))][:3];vi=me.loops[li].vertex_index
      if c.min()>.5 and c.max()-c.min()<.16:br[vi]=True
  veil=br&(zrel>.12)&(zrel<.9);gv=np.array([veil[vi] for vi,*_r in V])
  P3=np.array(pos,np.float32);H=P3[:,1].max()-P3[:,1].min()
  mov=np.abs(M2).max(axis=(0,2))>0;tr=cKDTree(p2[mov]);dist,j=tr.query(P3,k=1);ok=gv&(dist<H*.06)
  Mo=np.zeros((K,len(V),3),np.float32);Mo[:,ok,:]=M2[:,mov][:,j[ok],:];data['morph']=K;data['cloth']=dj['cloth'];blob.append(Mo.reshape(-1));print('velo copiato su',int(ok.sum()),'vertici',flush=True)
open(os.path.join(OUT,'dati.json'),'w').write(json.dumps(data))
np.concatenate([b.ravel() for b in blob]).astype(np.float32).tofile(os.path.join(OUT,'dati.bin'))
print('fatto',len(V),'vertici',len(I)//3,'triangoli',flush=True)
