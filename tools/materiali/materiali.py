# Blender: materiali ripetibili (colore, rilievo, lucidità) per il gioco.
# Ogni materiale è un nodo procedurale di Blender su un quadrato 1x1 con UV: il rumore usa coordinate "a toro"
# (cos e sin di u e di v, rumore in 4 dimensioni), quindi il bordo destro combacia con quello sinistro e l'alto con il basso;
# mattoni, lastre e assi hanno un numero intero di elementi per riquadro. Si cuociono colore, altezza e ruvidità;
# la normal map si ricava dall'altezza (con le differenze che girano attorno al bordo), e la cavità scurisce un poco il colore.
# uso: python3 materiali.py <cartella_uscita> <risoluzione> [materiale ...]
import bpy,sys,os,math,numpy as np
OUT,RES=sys.argv[1],int(sys.argv[2]);ONLY=sys.argv[3:];os.makedirs(OUT,exist_ok=True)
def reset():
  bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=1
  bpy.ops.mesh.primitive_plane_add(size=1);return sc,bpy.context.object
class G:
  """piccolo aiuto per costruire i nodi"""
  def __init__(s,m):s.m=m;s.N=m.node_tree.nodes;s.L=m.node_tree.links;s.N.clear();s.out=s.n('ShaderNodeOutputMaterial');s.em=s.n('ShaderNodeEmission');s.L.new(s.em.outputs[0],s.out.inputs[0])
  def n(s,t,**k):
    x=s.N.new(t)
    for a,b in k.items():
      if a in x.inputs.keys() if hasattr(x.inputs,'keys') else False:x.inputs[a].default_value=b
      else:setattr(x,a,b)
    return x
  def l(s,a,b):s.L.new(a,b);return b
  def uv(s):
    if not hasattr(s,'_uv'):
      tc=s.n('ShaderNodeTexCoord');sp=s.n('ShaderNodeSeparateXYZ');s.l(tc.outputs['UV'],sp.inputs[0]);s._uv=sp
    return s._uv
  def torus(s,R,ou=0,ov=0):
    """(cos 2πu, sin 2πu, cos 2πv) e w = sin 2πv, tutto per R: rumore periodico sul riquadro"""
    sp=s.uv();outs=[]
    for i,(ax,off) in enumerate(((0,ou),(0,ou),(1,ov),(1,ov))):
      m=s.n('ShaderNodeMath',operation='MULTIPLY_ADD');s.l(sp.outputs[ax],m.inputs[0]);m.inputs[1].default_value=2*math.pi;m.inputs[2].default_value=off
      f=s.n('ShaderNodeMath',operation='COSINE' if i%2==0 else 'SINE');s.l(m.outputs[0],f.inputs[0])
      r=s.n('ShaderNodeMath',operation='MULTIPLY');s.l(f.outputs[0],r.inputs[0]);r.inputs[1].default_value=R;outs.append(r)
    cv=s.n('ShaderNodeCombineXYZ');[s.l(outs[i].outputs[0],cv.inputs[i]) for i in range(3)];return cv.outputs[0],outs[3].outputs[0]
  def noise(s,R,scale,detail=6,rough=.55,dist=0.,seed=0.):
    v,w=s.torus(R,seed*.37,seed*.71);nz=s.n('ShaderNodeTexNoise',noise_dimensions='4D');nz.inputs['Scale'].default_value=scale;nz.inputs['Detail'].default_value=detail;nz.inputs['Roughness'].default_value=rough;nz.inputs['Distortion'].default_value=dist
    s.l(v,nz.inputs['Vector']);s.l(w,nz.inputs['W']);return nz
  def voronoi(s,R,scale,feat='F1',seed=0.):
    v,w=s.torus(R,seed,seed*1.3);vo=s.n('ShaderNodeTexVoronoi',voronoi_dimensions='4D',feature=feat);vo.inputs['Scale'].default_value=scale;s.l(v,vo.inputs['Vector']);s.l(w,vo.inputs['W']);return vo
  def mr(s,x,a,b,c=0.,d=1.):
    m=s.n('ShaderNodeMapRange');s.l(x,m.inputs['Value']);m.inputs['From Min'].default_value=a;m.inputs['From Max'].default_value=b;m.inputs['To Min'].default_value=c;m.inputs['To Max'].default_value=d;return m.outputs[0]
  def math(s,op,a,b=None):
    m=s.n('ShaderNodeMath',operation=op)
    for i,x in enumerate((a,b)):
      if x is None:continue
      if isinstance(x,(int,float)):m.inputs[i].default_value=x
      else:s.l(x,m.inputs[i])
    return m.outputs[0]
  def ramp(s,x,stops):
    r=s.n('ShaderNodeValToRGB');s.l(x,r.inputs[0]);e=r.color_ramp.elements
    e[0].position,e[0].color=stops[0][0],(*stops[0][1],1);e[1].position,e[1].color=stops[-1][0],(*stops[-1][1],1)
    for p,c in stops[1:-1]:k=e.new(p);k.color=(*c,1)
    return r.outputs[0]
  def mix(s,f,a,b,mode='MIX'):
    m=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode)
    if isinstance(f,(int,float)):m.inputs[0].default_value=f
    else:s.l(f,m.inputs[0])
    for i,x in ((6,a),(7,b)):
      if isinstance(x,tuple):m.inputs[i].default_value=(*x,1)
      else:s.l(x,m.inputs[i])
    return m.outputs[2]
  def brick(s,cols,rows,mortar,seed=0):
    """mattoni o lastre in numero intero per riquadro, file sfalsate di mezzo elemento"""
    tc=s.n('ShaderNodeTexCoord');b=s.n('ShaderNodeTexBrick');b.offset=.5;b.offset_frequency=2;b.squash=1;b.squash_frequency=1
    b.inputs['Scale'].default_value=1;b.inputs['Brick Width'].default_value=1/cols;b.inputs['Row Height'].default_value=1/rows;b.inputs['Mortar Size'].default_value=mortar;b.inputs['Mortar Smooth'].default_value=.35
    b.inputs['Color1'].default_value=(0,0,0,1);b.inputs['Color2'].default_value=(1,1,1,1);b.inputs['Bias'].default_value=0
    mp=s.n('ShaderNodeMapping');mp.inputs['Location'].default_value=(seed,0,0);s.l(tc.outputs['UV'],mp.inputs[0]);s.l(mp.outputs[0],b.inputs['Vector']);return b
def bake_ch(sc,ob,g,sock,name,cs='Non-Color'):
  img=bpy.data.images.new(name,RES,RES,alpha=False,float_buffer=True);img.colorspace_settings.name=cs
  t=g.n('ShaderNodeTexImage');t.image=img;g.N.active=t;g.L.new(sock,g.em.inputs[0])
  bpy.ops.object.bake(type='EMIT',margin=0);return np.array(img.pixels[:],np.float32).reshape(RES,RES,4)[...,:3]
def finish(name,col,hgt,rgh,strength,cav=.35):
  import cv2
  h=hgt[...,0].astype(np.float32);px=1.0/RES
  dx=(np.roll(h,-1,1)-np.roll(h,1,1))/2;dy=(np.roll(h,-1,0)-np.roll(h,1,0))/2  # differenze che girano attorno al bordo: la normal map resta ripetibile
  nx=-dx*strength*RES/256;ny=-dy*strength*RES/256;nz=np.ones_like(h);l=np.sqrt(nx*nx+ny*ny+nz*nz);N=np.stack([nx/l,ny/l,nz/l],-1)
  blur=cv2.blur(np.concatenate([h[-16:],h,h[:16]],0),(1,1));blur=cv2.GaussianBlur(np.pad(h,16,mode='wrap'),(0,0),6)[16:-16,16:-16]
  ca=np.clip(1-(blur-h)*cav*8,0.55,1.0)[...,None]  # cavità: i fondi delle fughe e delle venature un po' più scuri
  c=np.clip(col*ca,0,1);srgb=np.where(c<=.0031308,c*12.92,1.055*np.power(c,1/2.4)-.055)
  W=lambda a,f:cv2.imwrite(os.path.join(OUT,f'{name}_{f}.jpg'),cv2.cvtColor((np.clip(a,0,1)*255+.5).astype(np.uint8)[::-1],cv2.COLOR_RGB2BGR),[cv2.IMWRITE_JPEG_QUALITY,90])
  W(srgb,'col');W(N*.5+.5,'nrm');W(np.repeat(rgh[...,:1],3,-1),'rgh');print(name,'fatto',flush=True)
def material(name,build,strength=3,cav=.35):
  sc,ob=reset();m=bpy.data.materials.new(name);m.use_nodes=True;ob.data.materials.append(m);g=G(m);col,hgt,rgh=build(g)
  C=bake_ch(sc,ob,g,col,'c','Linear Rec.709');H=bake_ch(sc,ob,g,hgt,'h');R=bake_ch(sc,ob,g,rgh,'r');finish(name,C,H,R,strength,cav)
P={}
def calce(g):
  # intonaco di calce (pareti del palazzo): stesure larghe e morbide, piccoli crateri, qualche crepa sottile
  n1=g.noise(1,2.2,4,.5,seed=1);n2=g.noise(1,9,8,.62,seed=2)
  line=lambda sd,sc:g.mr(g.math('ABSOLUTE',g.math('SUBTRACT',g.noise(1,sc,2,.55,dist=.2,seed=sd).outputs[0],.5)),0,.005,0,1)
  crack=g.math('MAXIMUM',g.math('MINIMUM',line(3,.8),line(4,1.2)),g.mr(g.noise(1,1.6,2,seed=5).outputs[0],.56,.64,1,0))  # crepe solo in poche zone; 1 sull'intonaco sano, 0 sul filo delle crepe
  h=g.math('ADD',g.math('MULTIPLY',n1.outputs[0],.6),g.math('MULTIPLY',n2.outputs[0],.4));h=g.math('MULTIPLY',h,g.math('ADD',.9,g.math('MULTIPLY',crack,.1)))
  c=g.ramp(n1.outputs[0],[(.25,(.76,.69,.56)),(.5,(.80,.74,.61)),(.75,(.84,.79,.68))]);c=g.mix(g.mr(n2.outputs[0],.55,.85,0,.18),c,(.66,.58,.46))
  c=g.mix(g.math('SUBTRACT',1,crack),c,(.55,.49,.40));r=g.mr(n2.outputs[0],.3,.7,.95,.82);return c,h,r
P['calce']=lambda:material('calce',calce,3.2,.12)
def lastre(g):
  # lastre di pietra lavorata per i pavimenti: 3 x 4 per riquadro, fughe di malta, superficie scalpellata e consumata
  b=g.brick(3,4,.012,0);n=g.noise(1,14,7,.6,seed=5);n2=g.noise(1,2.5,3,seed=6)
  mort=b.outputs['Fac'];slab=g.math('SUBTRACT',1,mort)
  h=g.math('ADD',g.math('MULTIPLY',slab,.7),g.math('MULTIPLY',n.outputs[0],.22));h=g.math('ADD',h,g.math('MULTIPLY',g.math('MULTIPLY',b.outputs['Color'],slab),.08))
  tone=g.math('ADD',g.math('MULTIPLY',b.outputs['Color'],.5),g.math('MULTIPLY',n2.outputs[0],.5))
  c=g.ramp(tone,[(.25,(.55,.49,.40)),(.55,(.68,.61,.50)),(.8,(.76,.70,.60))]);c=g.mix(g.mr(n.outputs[0],.55,.75,0,.3),c,(.45,.4,.33));c=g.mix(mort,c,(.52,.48,.41))
  r=g.mix(mort,g.mr(n.outputs[0],.3,.7,.72,.6),(.95,.95,.95));return c,h,r
P['lastre']=lambda:material('lastre',lastre,3.2)
def cedro(g):
  # legno di cedro (travi, tavoli, porte): venature lunghe e ondulate, nodi rari, rossiccio e profumato di resina
  sp=g.uv();v,w=g.torus(1,0,0)
  wave=g.n('ShaderNodeTexWave',wave_type='BANDS',bands_direction='Y');wave.inputs['Scale'].default_value=3.0;wave.inputs['Distortion'].default_value=7;wave.inputs['Detail'].default_value=4;wave.inputs['Detail Scale'].default_value=1.5
  cm=g.n('ShaderNodeCombineXYZ');g.l(sp.outputs[0],cm.inputs[0]);yy=g.math('MULTIPLY',sp.outputs[1],8);g.l(yy,cm.inputs[1]);g.l(cm.outputs[0],wave.inputs['Vector'])
  # le bande lungo v si ripetono 8 volte esatte; la deformazione viene da un rumore periodico
  n=g.noise(1,3,5,.55,seed=7);dis=g.n('ShaderNodeVectorMath',operation='ADD');g.l(cm.outputs[0],dis.inputs[0])
  off=g.n('ShaderNodeCombineXYZ');g.l(g.math('MULTIPLY',n.outputs[0],0.),off.inputs[0]);g.l(g.math('MULTIPLY',g.math('SUBTRACT',n.outputs[0],.5),.9),off.inputs[1]);g.l(off.outputs[0],dis.inputs[1])
  sn=g.math('SINE',g.math('MULTIPLY',g.math('ADD',yy,g.math('MULTIPLY',g.math('SUBTRACT',n.outputs[0],.5),1.6)),2*math.pi))
  grain=g.mr(sn,-1,1,0,1);fine=g.noise(1,40,6,.6,seed=8);
  h=g.math('ADD',g.math('MULTIPLY',grain,.55),g.math('MULTIPLY',fine.outputs[0],.3))
  c=g.ramp(grain,[(0,(.36,.19,.10)),(.45,(.52,.30,.17)),(.8,(.62,.39,.22)),(1,(.55,.33,.19))]);c=g.mix(g.mr(fine.outputs[0],.4,.7,0,.25),c,(.3,.16,.09))
  r=g.mr(grain,0,1,.62,.5);return c,h,r
P['cedro']=lambda:material('cedro',cedro,2.0,.5)
def mattoni(g):
  # mattoni crudi di fango e paglia, intonacati di fango nelle fughe; spigoli consumati
  b=g.brick(4,8,.03,0);n=g.noise(1,8,7,.6,seed=9);n2=g.noise(1,30,5,.6,seed=10);straw=g.noise(1,60,2,.4,dist=4,seed=11)
  mort=g.mr(b.outputs['Fac'],0,1,0,1);br=g.math('SUBTRACT',1,mort)
  h=g.math('ADD',g.math('MULTIPLY',br,.55),g.math('MULTIPLY',n.outputs[0],.3));h=g.math('ADD',h,g.math('MULTIPLY',n2.outputs[0],.15))
  tone=g.math('ADD',g.math('MULTIPLY',b.outputs['Color'],.6),g.math('MULTIPLY',n.outputs[0],.4))
  c=g.ramp(tone,[(.2,(.48,.38,.27)),(.55,(.58,.47,.34)),(.85,(.66,.55,.40))]);c=g.mix(g.mr(straw.outputs[0],.62,.7,0,.45),c,(.78,.68,.44));c=g.mix(mort,c,(.50,.42,.32))
  r=g.mr(n2.outputs[0],.3,.7,.97,.88);return c,h,r
P['mattoni']=lambda:material('mattoni',mattoni,3.0)
def tessuto(g):
  # tessuto di lana e lino tessuto a mano: trama e ordito, fili non tutti uguali (grigio: il gioco lo tinge)
  sp=g.uv();N=48
  def thread(ax,ph):
    x=g.math('MULTIPLY',sp.outputs[ax],N*2*math.pi);return g.mr(g.math('SINE',g.math('ADD',x,ph)),-1,1,0,1)
  wu=thread(0,0);wv=thread(1,0)
  chk=g.math('MULTIPLY',g.math('SINE',g.math('MULTIPLY',sp.outputs[0],N*math.pi)),g.math('SINE',g.math('MULTIPLY',sp.outputs[1],N*math.pi)))
  over=g.mr(chk,-.05,.05,0,1)
  h=g.math('ADD',g.math('MULTIPLY',g.math('MULTIPLY',wu,over),.5),g.math('MULTIPLY',g.math('MULTIPLY',wv,g.math('SUBTRACT',1,over)),.5))
  slub=g.noise(1,6,3,.5,seed=12);slub2=g.noise(1,22,4,.6,seed=13)
  tone=g.math('ADD',g.math('MULTIPLY',slub.outputs[0],.6),g.math('MULTIPLY',slub2.outputs[0],.4))
  c=g.ramp(tone,[(.3,(.70,.70,.70)),(.55,(.82,.82,.82)),(.75,(.90,.90,.90))]);c=g.mix(g.mr(h,0,.5,.35,0),c,(.5,.5,.5),'MULTIPLY')
  r=g.mr(slub2.outputs[0],.3,.7,.95,.88);return c,h,r
P['tessuto']=lambda:material('tessuto',tessuto,1.6,.2)
for k,f in P.items():
  if ONLY and k not in ONLY:continue
  f()
