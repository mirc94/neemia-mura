# Blender: la donna alla macina a mano, inginocchiata, che spinge la pietra avanti e indietro sulla macina.
# Parte dalla portatrice del gioco (stesso corpo, stessa veste e velo), senza la cesta, e le aggiunge una clip nuova
# «work» costruita in Blender: ginocchia a terra, busto che si piega e si raddrizza a ogni spinta, braccia tese sulla pietra.
# La macina a mano era un lavoro quotidiano delle donne (vedi Matteo 24:41); nel gioco è un dettaglio della vita in città,
# non un episodio di Neemia (invenzione del gioco).
# uso: python3 macinatrice.py <portatrice_anim decompresso .glb> <uscita_anim.glb> <uscita_statico.glb>
import bpy,sys,os,math,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import comune as C
from mathutils import Vector,Matrix
SRC,OUT,OUTS=sys.argv[-3:]
arm,body=C.load(SRC);C.drop_objects(['Oggetto_cesta']);C.rest_pose(arm)
H0=C.whead(arm,'Hips');cx,y0=H0.x,H0.y
N=58  # un colpo ogni 2,4 s (24 fotogrammi al secondo)
act=C.new_action(arm,'work')
def pose(s):
  C.rest_pose(arm)
  # bacino basso e inclinato in avanti; scivola un poco avanti a ogni spinta
  th=math.radians(22+8*s);pb=arm.pose.bones['Hips'];M=C.wmat(arm,pb);l,r,sc=M.decompose()
  C.set_world(arm,pb,Matrix.LocRotScale(Vector((cx,y0-.04-.05*s,.44)),Matrix.Rotation(th,3,'X').to_quaternion()@r,sc))
  # gambe: caviglie dietro, a terra; ginocchia avanti, a terra
  for sd,sx in (('Left',1),('Right',-1)):
    hp=C.whead(arm,sd+'UpLeg');A=Vector((hp.x+sx*.02,y0+.17,.085))
    C.ik2(arm,sd+'UpLeg',sd+'Leg',sd+'Foot',A,Vector((0,-1,-.15)))
    C.aim_child(arm,sd+'Foot',sd+'ToeBase',Vector((0,.92,-.38)));C.aim(arm,sd+'ToeBase',Vector((0,1,-.05)))
  # busto: si piega sulla macina
  ph=math.radians(46+12*s)
  for b,ch,k in (('Spine02','Spine01',.7),('Spine01','Spine',.9),('Spine','neck',1.0)):
    a=ph*k;C.aim_child(arm,b,ch,Vector((0,-math.sin(a),math.cos(a))))
  C.aim_child(arm,'neck','Head',Vector((0,-math.sin(ph*.75),math.cos(ph*.75))))
  C.aim(arm,'Head',Vector((0,-math.sin(ph*.55),math.cos(ph*.55))))
  # braccia tese sulla pietra
  yS=y0-.5-.15*s
  for sd,sx in (('Left',1),('Right',-1)):
    C.ik2(arm,sd+'Arm',sd+'ForeArm',sd+'Hand',Vector((cx+sx*.1,yS,.26)),Vector((sx*1,.6,.2)))
    C.aim(arm,sd+'Hand',Vector((sx*.15,-.55,-.82)))
for f in range(N+1):
  pose(math.sin(2*math.pi*f/N));C.key_all(arm,f)
print('clip work: %d fotogrammi'%(N+1),flush=True)
for sd in ('Left','Right'):print(sd,'mano',C.whead(arm,sd+'Hand'),'ginocchio',C.whead(arm,sd+'Leg'),'caviglia',C.whead(arm,sd+'Foot'),flush=True)
body.name='Macinatrice'
C.export(OUT,OUTS,arm,static_action='work')
