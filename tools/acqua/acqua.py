# Blender: l'acqua del gioco.
# 1) onde: il modificatore Ocean di Blender (spettro di onde piccole mosse dal vento) su un riquadro che si ripete;
#    dalle altezze si ricava una normal map ripetibile (derivate spettrali: niente cuciture). Il gioco ne fa scorrere due copie.
# 2) increspature della Fonte: equazione delle onde su griglia; un filo d'acqua cade sempre nello stesso punto e qualche goccia
#    cade altrove; le onde si propagano, rimbalzano sul bordo e si smorzano. Si registrano 24 fotogrammi di un periodo intero
#    (dopo il riscaldamento), così il giro si chiude senza scatti, e se ne fa un atlante di normal map 6 x 4.
# uso: python3 acqua.py <cartella_uscita> <risoluzione_onde> <risoluzione_increspature>
import bpy,sys,os,math,numpy as np,cv2,shutil
OUT,RO,RI=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);os.makedirs(OUT,exist_ok=True)
def wjpg(path,a):cv2.imwrite(path,cv2.cvtColor((np.clip(a,0,1)*255+.5).astype(np.uint8),cv2.COLOR_RGB2BGR),[cv2.IMWRITE_JPEG_QUALITY,92])
def normals(h,strength):
  dx=(np.roll(h,-1,1)-np.roll(h,1,1))/2;dy=(np.roll(h,-1,0)-np.roll(h,1,0))/2
  n=np.stack([-dx*strength,-dy*strength,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return n*.5+.5
# ---------- 1) onde ----------
if True:
  bpy.ops.wm.read_factory_settings(use_empty=True)
  bpy.ops.mesh.primitive_plane_add(size=1);o=bpy.context.object
  m=o.modifiers.new('o','OCEAN');m.geometry_mode='GENERATE';m.resolution=m.viewport_resolution=24;m.spatial_size=4;m.repeat_x=m.repeat_y=1
  m.wave_scale=.6;m.wind_velocity=4.5;m.choppiness=0;m.wave_alignment=0;m.wave_direction=.6;m.damping=.5;m.random_seed=7;m.time=3.0
  dg=bpy.context.evaluated_depsgraph_get();me=o.evaluated_get(dg).to_mesh();V=np.array([v.co[:] for v in me.vertices])
  xs=np.unique(np.round(V[:,0],5));ys=np.unique(np.round(V[:,1],5));n=len(xs);H=np.zeros((len(ys),n))
  ix=np.searchsorted(xs,np.round(V[:,0],5));iy=np.searchsorted(ys,np.round(V[:,1],5));H[iy,ix]=V[:,2]
  H=H[:-1,:-1]  # l'ultima riga e colonna ripetono la prima: il riquadro si chiude su sé stesso
  print('onde: griglia',H.shape,flush=True)
  # ricampionamento spettrale: esatto per un campo periodico
  F=np.fft.fft2(H);k=H.shape[0];P=np.zeros((RO,RO),complex);hk=min(k,RO)//2
  P[:hk,:hk]=F[:hk,:hk];P[:hk,-hk:]=F[:hk,-hk:];P[-hk:,:hk]=F[-hk:,:hk];P[-hk:,-hk:]=F[-hk:,-hk:]
  Hh=np.real(np.fft.ifft2(P))*(RO/k)**2;Hh=(Hh-Hh.mean())/(Hh.std()+1e-9)
  wjpg(os.path.join(OUT,'onde_nrm.jpg'),normals(Hh,3.0*RO/512))
# ---------- 2) increspature della Fonte ----------
# (il simulatore di onde di Blender, Dynamic Paint, in questa versione di Blender come modulo non produce onde:
#  qui c'è la stessa equazione delle onde su una griglia, con il bordo circolare della vasca che le riflette)
PER=24;SUB=8;NP=6;N=RI;L=4.0;dx=L/N
yy,xx=np.mgrid[0:N,0:N];X=(xx+.5)*dx-L/2;Y=(yy+.5)*dx-L/2;inside=(X*X+Y*Y)<(1.9**2)
h=np.zeros((N,N),np.float32);hp=h.copy();c2=(0.32)**2  # velocità delle onde per passo (stabile sotto 0.5)
def blob(x,y,r):return np.exp(-((X-x)**2+(Y-y)**2)/(r*r)).astype(np.float32)
SP=blob(1.55,0,.05)  # dove cade il filo d'acqua dal beccuccio
rr=np.random.default_rng(5);DR=[(blob(rr.uniform(-1.2,.9),rr.uniform(-1.2,1.2),.035),int(rr.integers(0,PER))) for q in range(3)]
frames=[]
for f in range(PER*NP):
  for st in range(SUB):
    t=(f*SUB+st)/(PER*SUB)  # in periodi
    lap=np.roll(h,1,0)+np.roll(h,-1,0)+np.roll(h,1,1)+np.roll(h,-1,1)-4*h
    hn=(2*h-hp+c2*lap)*.9975
    # il filo d'acqua: spinta continua che pulsa (4 volte per periodo) + un po' di rumore
    hn-=SP*(.010*(1+.6*math.sin(t*2*math.pi*4))+.004*math.sin(t*2*math.pi*9))
    for B,ph in DR:
      if st==0 and f%PER==ph:hn-=B*.35
    hn[~inside]=0;hp,h=h,hn
  if f>=PER*(NP-1):frames.append(h.copy())
sd=max(np.std(f[inside]) for f in frames)+1e-9;COLS=6;rows=PER//COLS
atl=np.zeros((rows*RI,COLS*RI,3),np.float32)
for i,f in enumerate(frames):
  f=f/sd;gx=(np.roll(f,-1,1)-np.roll(f,1,1))/2;gy=(np.roll(f,-1,0)-np.roll(f,1,0))/2;st=.5*RI/256
  nm=np.stack([-gx*st,-gy*st,np.ones_like(f)],-1);nm/=np.linalg.norm(nm,axis=-1,keepdims=True)
  atl[(i//COLS)*RI:(i//COLS+1)*RI,(i%COLS)*RI:(i%COLS+1)*RI]=nm*.5+.5
wjpg(os.path.join(OUT,'fonte_nrm.jpg'),atl);print('fatto',flush=True)
