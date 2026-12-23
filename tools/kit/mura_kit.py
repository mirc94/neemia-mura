# Blender: kit di pezzi di mura riutilizzabili per Gerusalemme (Atto II) e rocce affioranti.
# Ogni pezzo è fatto di conci squadrati con gli spigoli smussati; colore, sporco alla base, muschio, colature
# e fuliggine sono dipinti con un materiale procedurale e cotti in una texture insieme alle ombre negli incavi (AO).
# uso: python3 mura_kit.py <cartella_uscita> <risoluzione> [pezzo ...]
import bpy,bmesh,sys,math,random,os,time
from mathutils import Vector,Matrix,noise
OUT=sys.argv[1];RES=int(sys.argv[2]);ONLY=sys.argv[3:]
os.makedirs(OUT,exist_ok=True)

def reset():
  bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU'
  sc.world=bpy.data.worlds.new('w');return sc

JR=random.Random(77)
def stones_bm(stones,bev=.04):
  bm=bmesh.new();tint=bm.faces.layers.float.new('tint')
  for (c,d,rot,t) in stones:
    r=bmesh.ops.create_cube(bm,size=1.0)
    vs=r['verts'];M=Matrix.Translation(c)@rot@Matrix.Diagonal((d[0],d[1],d[2],1))
    for v in vs:v.co=Vector((v.co.x+JR.uniform(-.06,.06),v.co.y+JR.uniform(-.03,.03),v.co.z+JR.uniform(-.07,.07)))# pietre sbozzate, non squadrate a filo
    bmesh.ops.transform(bm,matrix=M,verts=vs)
    fs=list({f for v in vs for f in v.link_faces})
    for f in fs:f[tint]=t
  bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=1,affect='EDGES',clamp_overlap=True)
  return bm

def course_wall(L,prof,T=1.2,z0=-1.4,seed=1,x0=0,skip=None,lmin=.45,lmax=1.4,hmin=.34,hmax=.66,thick=None,miss=.45):
  """conci a corsi regolari tra x0 e x0+L; prof(x) = altezza massima rimasta (muro diroccato)"""
  R=random.Random(seed);S=[];z=z0;gone=[]  # tratti dove un concio è caduto: sopra non ne resta nessuno
  blk=lambda a,b:any(min(b,g1)-max(a,g0)>.3*(b-a) for g0,g1 in gone)
  while True:
    ch=R.uniform(hmin,hmax);
    if z+ch*.5>max(prof(x0+i*L/40) for i in range(41)):break
    x=x0-R.uniform(0,lmax*.6)
    while x<x0+L:
      l=R.uniform(lmin,lmax);a=max(x,x0);b=min(x+l,x0+L);x+=l
      if b-a<.18:continue
      xc=(a+b)/2;top=prof(xc)+R.uniform(-.25,.15)
      if z+ch>top+.05 and z>0:gone.append((a,b));continue
      if z>0 and blk(a,b):gone.append((a,b));continue
      if z>0 and R.random()<miss*max(0,1-(top-z-ch)/1.6)**2:gone.append((a,b));continue  # conci caduti vicino alla cresta
      if skip and skip(xc,z+ch/2):continue
      Tt=(thick(xc) if thick else T)
      dz=R.uniform(-.035,.035);dy=R.uniform(-.07,.07)
      rot=Matrix.Rotation(R.uniform(-.025,.025),4,'Y')@Matrix.Rotation(R.uniform(-.012,.012),4,'Z')
      S.append((Vector((xc,dy,z+ch/2+dz*.3)),(b-a-.025,Tt+R.uniform(-.03,.06),ch-.025),rot,R.random()))
    z+=ch
  return S

def jag(seed,base,amp,freq=1.3):
  R=random.Random(seed);ph=R.uniform(0,100)
  return lambda x:base+amp*(noise.noise(Vector((x*freq+ph,ph,.3)))*.8+noise.noise(Vector((x*freq*3.1,ph*1.7,.7)))*.35)

def make_obj(name,bm,soot_fn=None):
  me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free()
  ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob)
  at=me.attributes.new('soot','FLOAT','POINT')
  for i,v in enumerate(me.vertices):at.data[i].value=soot_fn(v.co) if soot_fn else 0.0
  return ob

def mat_stone(name,rock=False):
  m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;N=nt.nodes;Lk=nt.links;N.clear()
  def n(t,**k):
    x=N.new(t)
    for a,b in k.items():setattr(x,a,b)
    return x
  out=n('ShaderNodeOutputMaterial');bs=n('ShaderNodeBsdfPrincipled');Lk.new(bs.outputs[0],out.inputs[0]);bs.inputs['Roughness'].default_value=.9
  geo=n('ShaderNodeNewGeometry');tc=n('ShaderNodeTexCoord');sep=n('ShaderNodeSeparateXYZ');Lk.new(tc.outputs['Object'],sep.inputs[0])
  tint=n('ShaderNodeAttribute',attribute_name='tint');soot=n('ShaderNodeAttribute',attribute_name='soot')
  # colore dei conci: calcare chiaro con variazioni da concio a concio
  ramp=n('ShaderNodeValToRGB');Lk.new(tint.outputs['Fac'],ramp.inputs[0])
  e=ramp.color_ramp.elements;e[0].color=(.38,.33,.25,1);e[1].color=(.70,.64,.52,1);e.new(.35).color=(.55,.46,.34,1);e.new(.7).color=(.62,.57,.47,1)
  if rock:e[0].color=(.42,.38,.31,1);e[1].color=(.62,.58,.50,1)
  nz=n('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=7;nz.inputs['Detail'].default_value=8;Lk.new(tc.outputs['Object'],nz.inputs['Vector'])
  bri=n('ShaderNodeMapRange');Lk.new(nz.outputs['Fac'],bri.inputs['Value']);bri.inputs['To Min'].default_value=.7;bri.inputs['To Max'].default_value=1.15
  c1=n('ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY');c1.inputs[0].default_value=1;Lk.new(ramp.outputs[0],c1.inputs[6]);Lk.new(bri.outputs[0],c1.inputs[7])
  # colature verticali scure (pioggia che scende dalle creste)
  mp=n('ShaderNodeMapping');Lk.new(tc.outputs['Object'],mp.inputs[0]);mp.inputs['Scale'].default_value=(3.2,3.2,.35)
  st=n('ShaderNodeTexNoise');st.inputs['Scale'].default_value=2.2;st.inputs['Detail'].default_value=3;Lk.new(mp.outputs[0],st.inputs['Vector'])
  stm=n('ShaderNodeMapRange');Lk.new(st.outputs['Fac'],stm.inputs['Value']);stm.inputs['From Min'].default_value=.48;stm.inputs['From Max'].default_value=.7;stm.inputs['To Max'].default_value=.5
  c2=n('ShaderNodeMix',data_type='RGBA',blend_type='MIX');Lk.new(stm.outputs[0],c2.inputs[0]);Lk.new(c1.outputs[2],c2.inputs[6]);c2.inputs[7].default_value=(.24,.22,.19,1)
  # terra alla base: sotto 1 m il colore va verso il marrone, con un bordo irregolare
  nz2=n('ShaderNodeTexNoise');nz2.inputs['Scale'].default_value=3;Lk.new(tc.outputs['Object'],nz2.inputs['Vector'])
  zb=n('ShaderNodeMath',operation='MULTIPLY_ADD');Lk.new(nz2.outputs['Fac'],zb.inputs[0]);zb.inputs[1].default_value=.7;Lk.new(sep.outputs[2],zb.inputs[2])
  dm=n('ShaderNodeMapRange');Lk.new(zb.outputs[0],dm.inputs['Value']);dm.inputs['From Min'].default_value=1.9;dm.inputs['From Max'].default_value=.5;dm.inputs['To Max'].default_value=.85
  c3=n('ShaderNodeMix',data_type='RGBA',blend_type='MIX');Lk.new(dm.outputs[0],c3.inputs[0]);Lk.new(c2.outputs[2],c3.inputs[6]);c3.inputs[7].default_value=(.30,.24,.17,1)
  # muschio e licheni: sulle facce rivolte in alto e in basso sul muro, a chiazze
  nz3=n('ShaderNodeTexNoise');nz3.inputs['Scale'].default_value=5.5;nz3.inputs['Detail'].default_value=6;Lk.new(tc.outputs['Object'],nz3.inputs['Vector'])
  up=n('ShaderNodeSeparateXYZ');Lk.new(geo.outputs['Normal'],up.inputs[0])
  upm=n('ShaderNodeMapRange');Lk.new(up.outputs[2],upm.inputs['Value']);upm.inputs['From Min'].default_value=.45;upm.inputs['From Max'].default_value=.9
  low=n('ShaderNodeMapRange');Lk.new(sep.outputs[2],low.inputs['Value']);low.inputs['From Min'].default_value=2.2;low.inputs['From Max'].default_value=0;low.inputs['To Max'].default_value=1
  mx=n('ShaderNodeMath',operation='MAXIMUM');Lk.new(upm.outputs[0],mx.inputs[0]);Lk.new(low.outputs[0],mx.inputs[1])
  mn=n('ShaderNodeMapRange');Lk.new(nz3.outputs['Fac'],mn.inputs['Value']);mn.inputs['From Min'].default_value=.46;mn.inputs['From Max'].default_value=.62
  mm=n('ShaderNodeMath',operation='MULTIPLY');Lk.new(mx.outputs[0],mm.inputs[0]);Lk.new(mn.outputs[0],mm.inputs[1])
  mm2=n('ShaderNodeMath',operation='MULTIPLY');Lk.new(mm.outputs[0],mm2.inputs[0]);mm2.inputs[1].default_value=.75 if not rock else .55
  c4=n('ShaderNodeMix',data_type='RGBA',blend_type='MIX');Lk.new(mm2.outputs[0],c4.inputs[0]);Lk.new(c3.outputs[2],c4.inputs[6]);c4.inputs[7].default_value=(.27,.30,.15,1)
  # fuliggine: dove le porte e le mura bruciarono (Ne 1:3; 2:13), a lingue che salgono
  mp2=n('ShaderNodeMapping');Lk.new(tc.outputs['Object'],mp2.inputs[0]);mp2.inputs['Scale'].default_value=(2.5,2.5,.8)
  nz4=n('ShaderNodeTexNoise');nz4.inputs['Scale'].default_value=2.6;nz4.inputs['Detail'].default_value=5;Lk.new(mp2.outputs[0],nz4.inputs['Vector'])
  sa=n('ShaderNodeMath',operation='MULTIPLY_ADD');Lk.new(nz4.outputs['Fac'],sa.inputs[0]);sa.inputs[1].default_value=.9;Lk.new(soot.outputs['Fac'],sa.inputs[2])
  sm=n('ShaderNodeMapRange');Lk.new(sa.outputs[0],sm.inputs['Value']);sm.inputs['From Min'].default_value=.95;sm.inputs['From Max'].default_value=1.35;sm.inputs['To Max'].default_value=.92
  c5=n('ShaderNodeMix',data_type='RGBA',blend_type='MIX');Lk.new(sm.outputs[0],c5.inputs[0]);Lk.new(c4.outputs[2],c5.inputs[6]);c5.inputs[7].default_value=(.045,.04,.035,1)
  Lk.new(c5.outputs[2],bs.inputs['Base Color'])
  return m

def bake(ob,name):
  sc=bpy.context.scene
  for o in sc.objects:o.select_set(False)
  ob.select_set(True);bpy.context.view_layer.objects.active=ob
  bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
  bpy.ops.uv.smart_project(angle_limit=math.radians(50),island_margin=0.004,area_weight=0.0,correct_aspect=True,scale_to_bounds=False)
  bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(rotate=True,rotate_method='CARDINAL',margin=0.004)
  bpy.ops.object.mode_set(mode='OBJECT')
  m=ob.data.materials[0];nt=m.node_tree
  col=bpy.data.images.new(name+'_c',RES,RES,alpha=False);ao=bpy.data.images.new(name+'_ao',RES,RES,alpha=False);ao.colorspace_settings.name='Non-Color'
  tn=nt.nodes.new('ShaderNodeTexImage');nt.nodes.active=tn
  t=time.time();sc.cycles.samples=1;tn.image=col;bpy.ops.object.bake(type='DIFFUSE',pass_filter={'COLOR'},margin=6,margin_type='EXTEND')
  sc.cycles.samples=24;sc.world.light_settings.distance=.7;tn.image=ao;bpy.ops.object.bake(type='AO',margin=6,margin_type='EXTEND')
  import numpy as np
  c=np.array(col.pixels[:],dtype=np.float32).reshape(-1,4);a=np.array(ao.pixels[:],dtype=np.float32).reshape(-1,4)
  k=.32+.68*a[:,0:1]**1.15;c[:,:3]*=k;col.pixels.foreach_set(c.ravel())
  col.filepath_raw=os.path.join(OUT,name+'.png');col.file_format='PNG';col.save()
  # materiale finale per l'esportazione: solo la texture cotta
  m2=bpy.data.materials.new(name+'_m');m2.use_nodes=True;b=m2.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.92
  im=m2.node_tree.nodes.new('ShaderNodeTexImage');im.image=col;m2.node_tree.links.new(im.outputs[0],b.inputs['Base Color'])
  ob.data.materials[0]=m2;print(name,'bake',round(time.time()-t,1),'tri',sum(len(p.vertices)-2 for p in ob.data.polygons),flush=True)

def export(ob,name):
  for o in bpy.context.scene.objects:o.select_set(o==ob)
  bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),use_selection=True,export_format='GLB',export_attributes=False,export_yup=True,export_apply=True)

def piece(name,stones,soot_fn=None,rock=False,bev=.035):
  reset();bm=stones_bm(stones,bev);ob=make_obj(name,bm,soot_fn);ob.data.materials.append(mat_stone(name,rock))
  bake(ob,name);export(ob,name)

P={}
# tratti dritti (4 m) con creste diroccate diverse
P['dritto_a']=lambda:piece('dritto_a',course_wall(4,jag(11,4.7,.6),seed=1,miss=.3),lambda v:.15*max(0,1-abs(v.x-2.6)/2.2))
P['dritto_b']=lambda:piece('dritto_b',course_wall(4,jag(12,4.2,1.1),seed=2),lambda v:.3*max(0,1-abs(v.x-1.2)/1.8))
P['dritto_c']=lambda:piece('dritto_c',course_wall(4,lambda x:jag(13,4.5,.8)(x)-2.3*max(0,1-abs(x-2.9)/1.2),seed=3),lambda v:.45*max(0,1-abs(v.x-2.9)/1.6))
# breccia (5 m): il muro è franato nel mezzo fino a poco più di un metro
P['breccia']=lambda:piece('breccia',course_wall(5,lambda x:min(4.8,1.15+max(0,abs(x-2.5)-1.15)*3.4)+jag(14,0,.25,2.2)(x),seed=4),lambda v:.35)
# porta (5,2 m): due stipiti più spessi, varco di 2 m, architrave annerito dal fuoco
def porta():
  pf=jag(15,6.0,.3)
  S=course_wall(5.2,pf,T=1.8,seed=5,skip=lambda x,z:1.6<x<3.6 and z<4.75)
  R=random.Random(9)
  S=[s for s in S if not (1.6<s[0].x<3.6 and s[0].z<4.9)]
  S.append((Vector((2.6,0,4.5)),(2.9,1.75,.62),Matrix.Rotation(.01,4,'Y'),.3))
  for (a,b) in [(1.0,1.9),(1.9,2.9),(2.9,3.7),(3.7,4.4)]:S.append((Vector(((a+b)/2,R.uniform(-.03,.03),5.1)),(b-a-.03,1.7,.48),Matrix(),R.random()))
  def soot(v):d=max(abs(v.x-2.6)-1.0,0)+max(v.z-4.2,0)*.8;return 1.1*max(0,1-d/1.8)
  piece('porta',S,soot)
P['porta']=porta
# torre (4,6 x 4,6 m), diroccata in cima
def torre():
  S=[];H=jag(16,7.2,.5,.9);k=0
  for side,(ox,oy,rz) in enumerate([(0,0,0),(4.6,0,math.pi/2),(4.6,4.6,math.pi),(0,4.6,-math.pi/2)]):
    W=course_wall(4.6,lambda x,sd=side:H(x+sd*4.6),seed=20+side,T=1.2)
    M=Matrix.Translation((ox,oy,0))@Matrix.Rotation(rz,4,'Z')@Matrix.Translation((0,.6,0))
    for c,d,r,t in W:S.append((M@c,d,M.to_3x3().to_4x4()@r,t))
  S=[(c-Vector((2.3,2.3,0)),d,r,t) for c,d,r,t in S]
  piece('torre',S,lambda v:.2*max(0,1-abs(v.z-2)/3))
P['torre']=torre
# rocce affioranti: calcare spaccato, a strati
def roccia(name,seed,sx,sy,sz):
  reset();R=random.Random(seed);bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=4,radius=1.0)
  ph=Vector((R.uniform(0,50),R.uniform(0,50),R.uniform(0,50)))
  for v in bm.verts:
    p=v.co.copy();d=1+.35*noise.noise(p*1.1+ph)+.12*noise.noise(p*3+ph)+.05*noise.noise(p*7+ph)
    d+=.06*math.sin(p.z*9+noise.noise(p*2+ph)*3)  # strati del calcare
    v.co=Vector((p.x*sx,p.y*sy,p.z*sz))*d
    if v.co.z<-.2*sz:v.co.z=-.2*sz+(v.co.z+.2*sz)*.3
  tint=bm.faces.layers.float.new('tint')
  for f in bm.faces:f[tint]=.5+.5*noise.noise(f.calc_center_median()*.8+ph)
  bmesh.ops.triangulate(bm,faces=bm.faces[:])
  me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob)
  me.attributes.new('soot','FLOAT','POINT')
  md=ob.modifiers.new('d','DECIMATE');md.ratio=.5
  bpy.context.view_layer.objects.active=ob;bpy.ops.object.modifier_apply(modifier='d')
  for p in me.polygons:p.use_smooth=True
  ob.data.materials.append(mat_stone(name,True));bake(ob,name);export(ob,name)
P['roccia_a']=lambda:roccia('roccia_a',1,1.6,1.1,.8)
P['roccia_b']=lambda:roccia('roccia_b',2,2.4,1.4,1.0)
P['roccia_c']=lambda:roccia('roccia_c',3,1.1,.9,1.2)
for k,f in P.items():
  if ONLY and k not in ONLY:continue
  f()
