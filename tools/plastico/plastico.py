# Blender: il plastico di Gerusalemme ai giorni di Neemia, come un modellino in gesso dipinto su un tavolo di legno.
# Unità: 1 = 100 m; x verso est, z verso sud (nord = -z, come nel gioco); altezze esagerate di 1,35 volte per leggere il rilievo.
# Le mura circondano la Città di Davide e il monte del tempio (Ne 3); fuori restano la collina occidentale, la valle di Hinnom,
# la valle del Chidron e il monte degli Ulivi. Dentro le mura poche case: la città era grande ma con poca gente e le case
# non erano state ricostruite (Ne 7:4). Posizioni esatte di porte e torri: ricostruzione del gioco (l'ordine è quello di Ne 3).
# Uscita: <out>/plastico.glb e <out>/plastico.json (porte, luoghi, zone del gioco, riprese per le introduzioni)
# uso: python3 plastico.py <cartella_uscita> <risoluzione_terreno (es. 200)>
import bpy,bmesh,sys,os,math,json,numpy as np
from mathutils import Vector,Matrix
OUT,RES=sys.argv[1],int(sys.argv[2]);os.makedirs(OUT,exist_ok=True);rng=np.random.default_rng(7)
EX=1.35
# ---- mura: poligono in senso antiorario a partire dalla Porta delle Pecore (Ne 3:1-32)
W=[(1.05,-3.0),(0.5,-3.35),(-0.15,-3.42),(-0.75,-3.12),(-1.25,-2.6),(-1.38,-1.6),(-1.2,-0.5),(-0.82,0.8),(-0.6,2.6),(-0.38,4.4),(-0.06,5.9),
   (0.36,5.62),(0.56,4.6),(0.72,3.3),(0.82,2.3),(0.96,1.3),(1.06,0.2),(1.16,-0.6),(1.26,-1.5),(1.27,-2.3),(1.21,-2.75)]
WA=np.array(W)
def seg_dist(px,pz):
  P=np.stack([px,pz],-1);d=np.full(px.shape,1e9)
  for i in range(len(WA)):
    a,b=WA[i],WA[(i+1)%len(WA)];ab=b-a;t=np.clip(((P-a)@ab)/(ab@ab),0,1);q=a+t[...,None]*ab;d=np.minimum(d,np.linalg.norm(P-q,axis=-1))
  return d
def inside(px,pz):
  c=np.zeros(px.shape,bool);n=len(WA)
  for i in range(n):
    (x1,z1),(x2,z2)=WA[i],WA[(i+1)%n];m=((z1>pz)!=(z2>pz));xi=(x2-x1)*(pz-z1)/(z2-z1+1e-12)+x1;c^=m&(px<xi)
  return c
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def nz(x,z,f,s):return s*(np.sin(x*f*1.7+np.cos(z*f*1.3)*1.4)*np.cos(z*f*1.1-np.sin(x*f*.9))*.5+.25*np.sin(x*f*3.9+z*f*2.7))
def height(x,z):
  x=np.asarray(x,float);z=np.asarray(z,float)
  # crinale della città: alto a nord (monte del tempio), più basso verso la punta sud; fuori dalle mura il pendio scende nelle valli
  Hc=np.interp(z,[-4,-2.2,-1,1,4,6,7],[1.5,1.48,1.3,1.05,.88,.7,.45])
  d=seg_dist(x,z);ins=inside(x,z);out=np.where(ins,0,d)
  din=np.where(ins,d,0)
  city=Hc-.1+.14*ss(0,.55,din)-0.95*ss(0,1.25,out)*np.clip(Hc-.2,0,None)/1.2  # dentro: il crinale si arrotonda verso le mura
  west=1.32*np.exp(-(((x+2.55)/1.05)**2+((z-0.4)/2.7)**2)**1.4)+.18  # collina occidentale
  olive=.25+1.15*ss(2.0,3.5,x)*ss(7.5,3,z)+.3*ss(2.2,3.6,x)        # monte degli Ulivi, oltre il Chidron
  north=.3+1.05*ss(-3.0,-4.4,z)                                     # a nord il terreno è alto: niente valle a proteggere la città
  h=np.maximum.reduce([city,west,olive,north,np.full(x.shape,.22)])
  h=h-.12*np.exp(-((x-1.5+.05*z)/.25)**2)*ss(-3.5,-1,z)              # letto del torrente Chidron
  h=h+nz(x,z,2.2,.03)+nz(x,z,6,.008)
  return h*EX
# ---- terreno
X0,X1,Z0,Z1=-3.6,3.6,-4.6,7.4
def build_terrain():
  nx,nzz=RES,int(RES*(Z1-Z0)/(X1-X0));xs=np.linspace(X0,X1,nx);zs=np.linspace(Z0,Z1,nzz);XX,ZZ=np.meshgrid(xs,zs);H=height(XX,ZZ)
  me=bpy.data.meshes.new('terreno');verts=[(XX.flat[i],-ZZ.flat[i],H.flat[i]) for i in range(XX.size)]
  faces=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(nzz-1) for i in range(nx-1)];me.from_pydata(verts,[],faces);me.update()
  o=bpy.data.objects.new('terreno',me);bpy.context.collection.objects.link(o)
  # colori dipinti: fondovalle verde oliva, pendii ocra, roccia chiara sui ripidi, dentro le mura terra battuta
  ca=me.color_attributes.new('Col','FLOAT_COLOR','CORNER');me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
  dzx=np.gradient(H,xs,axis=1);dzz=np.gradient(H,zs,axis=0);sl=np.sqrt(dzx**2+dzz**2);ins=inside(XX,ZZ)
  col=np.zeros(XX.shape+(3,));lowc=np.array([.42,.43,.27]);midc=np.array([.66,.56,.38]);rock=np.array([.78,.72,.6]);town=np.array([.76,.68,.52])
  hh=H/EX;k=ss(.25,1.0,hh)[...,None];col=lowc*(1-k)+midc*k;r=ss(.9,2.2,sl)[...,None];col=col*(1-r)+rock*r
  col=np.where(ins[...,None],town*(.92+.08*np.sin(XX*9)*np.cos(ZZ*7))[...,None]*np.ones(3),col)
  col*=(.94+.06*nz(XX,ZZ,9,1.5)[...,None])
  # terrazzamenti sul monte degli Ulivi e sulla collina occidentale: righe un po' più scure
  col*=(1-.05*ss(.55,.95,np.sin(hh*30))*(~ins)*ss(.5,.8,hh))[...,None]  # terrazzamenti appena accennati
  lin=col.reshape(-1,3);data=np.zeros((len(me.loops),4))
  vi=np.zeros(len(me.loops),int);me.loops.foreach_get('vertex_index',vi);data[:,:3]=lin[vi];data[:,3]=1;ca.data.foreach_set('color',data.ravel())
  return o,XX,ZZ,H
# ---- utilità
def box(name,cx,cz,y0,w,h,d,ry=0,col=(.8,.75,.65)):
  bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts);bmesh.ops.translate(bm,vec=(0,0,h/2),verts=bm.verts)
  bmesh.ops.rotate(bm,cent=(0,0,0),matrix=Matrix.Rotation(-ry,3,'Z'),verts=bm.verts);bmesh.ops.translate(bm,vec=(cx,-cz,y0),verts=bm.verts);return bm,col
GROUPS={}
def add(group,bm,col):
  me=bpy.data.meshes.new(group);bm.to_mesh(me);bm.free();ca=me.color_attributes.new('Col','FLOAT_COLOR','CORNER');ca.data.foreach_set('color',list(col)+[1]*0 and [] or [c for _ in range(len(me.loops)) for c in (*col,1)])
  o=bpy.data.objects.new(group,me);bpy.context.collection.objects.link(o);GROUPS.setdefault(group,[]).append(o)
def hgt(x,z):return float(height(np.array([x]),np.array([z]))[0])
# ---- mura e torri
GATES=[('Porta delle Pecore',0,'Ne 3:1'),('Torre di Mea',1,'Ne 3:1'),('Torre di Ananèl',2,'Ne 3:1'),('Porta dei Pesci',3,'Ne 3:3'),('Porta della Città Vecchia',4,'Ne 3:6'),('Muro Largo',5,'Ne 3:8'),
  ('Torre dei Forni',6,'Ne 3:11'),('Porta della Valle',7,'Ne 3:13'),('Porta dei Mucchi di Cenere',10,'Ne 3:14'),('Porta della Fonte',11,'Ne 3:15'),('Scalinata della Città di Davide',12,'Ne 3:15'),
  ('Contrafforte',14,'Ne 3:19'),('Porta delle Acque',15,'Ne 3:26'),('Òfel',16,'Ne 3:26-27'),('Porta dei Cavalli',17,'Ne 3:28'),('Porta Orientale',18,'Ne 3:29'),('Porta dell\'Ispezione',19,'Ne 3:31'),('Stanza in terrazza',20,'Ne 3:31-32')]
GATEIDX={i for n,i,_ in GATES if n.startswith('Porta')};TOWIDX={i for n,i,_ in GATES if n.startswith('Torre')}|{4,10,20,14}
WH,WT=.11,.05  # altezza e spessore delle mura (in scala)
def walls():
  n=len(W)
  for i in range(n):
    a=np.array(W[i]);b=np.array(W[(i+1)%n]);L=np.linalg.norm(b-a);k=max(2,int(L/.07));d=(b-a)/L;ry=math.atan2(d[0],d[1])
    for s in range(k):
      t0,t1=s/k,(s+1)/k
      if i in GATEIDX and t0<.04:continue  # varco della porta
      p=a+(b-a)*(t0+t1)/2;gy=min(hgt(*(a+(b-a)*t0)),hgt(*(a+(b-a)*t1)),hgt(*p))
      bm,c=box('mura',p[0],p[1],gy-.03,WT,WH+.03+(hgt(*p)-gy),L/k*1.02,ry,(.86,.8,.68));add('mura',bm,c)
      if s%2==0:  # merli
        bm,c=box('mura',p[0],p[1],gy+WH+(hgt(*p)-gy),WT*.9,.022,L/k*.45,ry,(.86,.8,.68));add('mura',bm,c)
  for i in range(n):
    p=W[i];gy=hgt(*p)
    if i in GATEIDX:
      a=np.array(W[i]);b=np.array(W[(i+1)%n]);d=(b-a)/np.linalg.norm(b-a);ry=math.atan2(d[0],d[1])
      for s in (-1,1):
        q=a+d*(.03+s*.045);bm,c=box('torri',q[0],q[1],hgt(*q)-.03,.075,WH+.09,.06,ry,(.88,.82,.7));add('torri',bm,c)
    elif i in TOWIDX:
      bm,c=box('torri',p[0],p[1],gy-.03,.11,WH+.12,.11,0,(.88,.82,.7));add('torri',bm,c)
# ---- tempio (ricostruito da Zorobabele: Esd 6:15) con i cortili, sul monte a nord della Città di Davide
def temple():
  cx,cz=.22,-2.05;y=hgt(cx,cz)
  for (w,d,col) in ((1.0,1.25,(.9,.86,.76)),):
    for (dx,dz,ww,dd) in ((0,-d/2,w,.03),(0,d/2,w,.03),(-w/2,0,.03,d),(w/2,0,.03,d)):
      bm,c=box('tempio',cx+dx,cz+dz,y-.02,ww,.07,dd,0,col);add('tempio',bm,c)
  for (dx,dz,ww,dd) in ((0,-.3,.55,.03),(0,.3,.55,.03),(-.275,0,.03,.6),(.275,0,.03,.6)):
    bm,c=box('tempio',cx+dx,cz-.15+dz,y-.02,ww,.06,dd,0,(.92,.88,.78));add('tempio',bm,c)
  bm,c=box('tempio',cx,cz-.3,y-.01,.13,.13,.3,0,(.95,.92,.84));add('tempio',bm,c)       # il santuario
  bm,c=box('tempio',cx,cz-.55,y-.01,.2,.17,.06,0,(.95,.92,.84));add('tempio',bm,c)       # il portico
  bm,c=box('tempio',cx,cz-.02,y-.01,.07,.035,.07,0,(.78,.74,.66));add('tempio',bm,c)     # l'altare
# ---- case (poche, Ne 7:4) e rovine
def town(XX,ZZ):
  ins=inside(XX,ZZ);pts=np.stack([XX[ins],ZZ[ins]],-1);rng.shuffle(pts);placed=[]
  for x,z in pts:
    if len(placed)>150:break
    if abs(x-.22)<.65 and abs(z+2.05)<.8:continue
    if seg_dist(np.array([x]),np.array([z]))[0]<.12:continue
    if any((x-a)**2+(z-b)**2<.018 for a,b in placed):continue
    placed.append((x,z));y=hgt(x,z);w,d=.04+rng.random()*.05,.04+rng.random()*.05;ry=rng.random()*.3
    if rng.random()<.42:  # casa ricostruita, tetto piano con il parapetto
      bm,c=box('case',x,z,y-.02,w,.035+rng.random()*.02,d,ry,tuple(np.array([.9,.85,.74])*(.92+rng.random()*.1)));add('case',bm,c)
    else:  # rovina: muri bassi e sassi
      for k in range(3):
        bm,c=box('rovine',x+(rng.random()-.5)*.04,z+(rng.random()-.5)*.04,y-.02,w*(.3+rng.random()*.5),.012+rng.random()*.015,d*(.3+rng.random()*.5),rng.random(),(.66,.62,.55));add('rovine',bm,c)
  # fuori dalle mura: qualche rovina sulla collina occidentale (la città di prima dell'esilio)
  for i in range(70):
    x,z=-2.5+(rng.random()-.5)*1.6,.3+(rng.random()-.5)*4.2;y=hgt(x,z)
    bm,c=box('rovine',x,z,y-.02,.03+rng.random()*.05,.01+rng.random()*.015,.03+rng.random()*.05,rng.random(),(.64,.6,.53));add('rovine',bm,c)
# ---- alberi: ulivi sul monte degli Ulivi e nelle valli, il giardino del re vicino alla Piscina del Canale
def trees():
  def tree(x,z,s=1):
    y=hgt(x,z);bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.028*s);bmesh.ops.scale(bm,vec=(1,1,.8),verts=bm.verts);bmesh.ops.translate(bm,vec=(x,-z,y+.025*s),verts=bm.verts)
    g=.75+rng.random()*.3;add('alberi',bm,(.3*g,.36*g,.2*g))
  for i in range(1400):
    x,z=X0+rng.random()*(X1-X0),Z0+rng.random()*(Z1-Z0)
    if inside(np.array([x]),np.array([z]))[0] or seg_dist(np.array([x]),np.array([z]))[0]<.25:continue
    hh=hgt(x,z)/EX;p=(.8 if x>1.9 else .35 if hh<.5 else .12)
    if rng.random()<p:tree(x,z,.8+rng.random()*.5)
  for i in range(30):tree(.35+rng.random()*.5,6.1+rng.random()*.5,.9)
# ---- acque: Piscina del Canale e Piscina del Re presso il giardino del re (Ne 2:14; 3:15), Fonte della Grossa Serpe (Ne 2:13)
def waters():
  for (x,z,w,d) in ((.12,6.18,.16,.1),):
    y=hgt(x,z);bm,c=box('acqua',x,z,y-.005,w,.012,d,.3,(.3,.45,.5));add('acqua',bm,c)
  x,z=-1.0,3.0;y=hgt(x,z);bm=bmesh.new();bmesh.ops.create_circle(bm,cap_ends=True,segments=16,radius=.035);bmesh.ops.translate(bm,vec=(x,-z,y+.008),verts=bm.verts);add('acqua',bm,(.3,.45,.5))
# ---- tavolo: cornice di legno scuro
def board():
  t=.18;y0=height(np.array([0]),np.array([0]))*0-.05
  bm,c=box('tavolo',(X0+X1)/2,(Z0+Z1)/2,-.35,X1-X0+.3,.33,Z1-Z0+.3,0,(.24,.15,.09));add('tavolo',bm,c)
# ---- costruzione
bpy.ops.wm.read_factory_settings(use_empty=True)
ter,XX,ZZ,H=build_terrain();walls();temple();town(XX,ZZ);trees();waters();board()
# terreno: le pareti del bordo scendono fino al tavolo (il plastico è un blocco)
mat=bpy.data.materials.new('gesso');mat.use_nodes=True;nt=mat.node_tree;bsdf=nt.nodes['Principled BSDF'];ca=nt.nodes.new('ShaderNodeVertexColor');ca.layer_name='Col';nt.links.new(ca.outputs[0],bsdf.inputs['Base Color']);bsdf.inputs['Roughness'].default_value=.9
objs=[ter]
for g,lst in GROUPS.items():
  bpy.ops.object.select_all(action='DESELECT')
  for o in lst:o.select_set(True)
  bpy.context.view_layer.objects.active=lst[0];bpy.ops.object.join();lst[0].name=g;objs.append(lst[0])
for o in objs:o.data.materials.clear();o.data.materials.append(mat)
# ombre di contatto (occlusione ambientale) cotte nei colori dei vertici: le valli e i piedi delle mura si scuriscono
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=int(os.environ.get('AOS','32'))
for o in objs:
  if o.name=='tavolo':continue
  me=o.data;ao=me.color_attributes.new('AO','FLOAT_COLOR','CORNER');me.color_attributes.active_color=ao
  bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
  bpy.ops.object.bake(type='AO',target='VERTEX_COLORS');n=len(me.loops);a=np.zeros(n*4);ao.data.foreach_get('color',a);c=np.zeros(n*4);me.color_attributes['Col'].data.foreach_get('color',c)
  a=a.reshape(-1,4);c=c.reshape(-1,4);c[:,:3]*=(.45+.55*a[:,:1]);me.color_attributes['Col'].data.foreach_set('color',c.ravel());me.color_attributes.remove(ao);me.color_attributes.active_color=me.color_attributes['Col']
  print('ao',o.name,flush=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'plastico.glb'),export_format='GLB',export_yup=True,export_apply=True)
# ---- dati per il gioco: coordinate del gioco (x est, y alto, z sud)
def P(x,z,dy=0):return [round(x,3),round(hgt(x,z)+dy,3),round(z,3)]
pins=[dict(n=n,ref=r,p=P(*W[i],WH+.05),k='porta' if n.startswith('Porta') else 'torre' if n.startswith('Torre') else 'luogo') for n,i,r in GATES]
pins+= [dict(n='Tempio',ref='Esd 6:15; Ne 6:10',p=P(.22,-2.35,.2),k='luogo'),dict(n='Fonte della Grossa Serpe',ref='Ne 2:13',p=P(-1.0,3.0,.05),k='acqua'),
  dict(n='Piscina del Re',ref='Ne 2:14',p=P(.12,6.18,.05),k='acqua'),dict(n='Valle del Chidron',ref='Ne 2:15',p=P(1.55,2.2,.05),k='valle'),
  dict(n='Monte degli Ulivi',ref='',p=P(2.9,0,.1),k='valle'),dict(n='Valle di Hinnom',ref='',p=P(-1.6,6.6,.05),k='valle'),dict(n='Città di Davide',ref='Ne 3:15',p=P(.15,3.2,.08),k='luogo')]
def poly(idx):return [P(*W[i%len(W)],WH+.02) for i in idx]
zones=dict(C=dict(t='Atto II · l\'ispezione di notte (Ne 2:13-15)',line=poly([7,8,9,10,11])+[P(.12,6.18,.04),P(1.35,5.0,.04),P(1.5,3.0,.04),P(1.52,1.5,.04)],at=P(-.82,.8,.1)),
  D=dict(t='Atto III · il cantiere del nord (Ne 3:1-3; 4)',line=poly([0,1,2,3]),at=P(-.3,-3.3,.1)),
  D2=dict(t='Porta dei Pesci (Ne 3:3; 6:15)',line=poly([2,3,4]),at=P(-.75,-3.12,.1)),
  E=dict(t='Atto IV · la residenza di Neemia e il tempio (Ne 5-6)',line=[],at=P(.05,-1.0,.1)))
# riprese per le introduzioni (dirette qui: punti di passaggio della camera e del suo bersaglio, 30 fotogrammi al secondo)
def track(keys,dur,fov=40):
  from mathutils import Quaternion
  n=int(dur*30);ks=np.array([k[0] for k in keys]);ls=np.array([k[1] for k in keys]);T=np.linspace(0,1,len(keys));f=[]
  for i in range(n):
    t=i/(n-1);t=t*t*(3-2*t);c=np.array([np.interp(t,T,ks[:,j]) for j in range(3)]);l=np.array([np.interp(t,T,ls[:,j]) for j in range(3)])
    fw=l-c;fw/=np.linalg.norm(fw);r=np.cross(fw,[0,1,0]);r/=np.linalg.norm(r);u=np.cross(r,fw);M=Matrix(((r[0],u[0],-fw[0]),(r[1],u[1],-fw[1]),(r[2],u[2],-fw[2])));q=M.to_quaternion()
    f.append([round(c[0],3),round(c[1],3),round(c[2],3),round(q.x,5),round(q.y,5),round(q.z,5),round(q.w,5),fov])
  return dict(fps=30,f=f)
cams=dict(C=track([([-3.2,4.2,8.5],[0,1,3]),([-2.6,2.6,6.0],[-.3,1.2,3.6]),([-1.9,1.9,3.6],[-.5,1.2,2.4])],7),
  D=track([([0,5.2,-8.5],[0,1.5,-2]),([-1.6,3.6,-6.4],[-.2,2.1,-3]),([-.6,2.8,-5.2],[0,2.2,-3.2])],7),
  D2=track([([-2.6,3.4,-5.4],[-.7,2.2,-3]),([-1.6,3,-4.6],[-.75,2.2,-3.1])],5),
  E=track([([3.4,4.0,-4.4],[.3,2,-1.6]),([2.2,3.3,-2.6],[.2,2.1,-1.4]),([1.4,2.8,-1.6],[.1,2,-1.2])],7))
json.dump(dict(pins=pins,zones=zones,cams=cams,ex=EX),open(os.path.join(OUT,'plastico.json'),'w'),ensure_ascii=False,separators=(',',':'))
print('fatto',flush=True)
