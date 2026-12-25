# Blender: Neemia in groppa all'asino (Ne 2:12). Non cambia il suo modello: produce solo la posa, come rotazioni delle ossa
# (assets/characters/neemia_cavalca.json), che il gioco mescola con le clip di attesa e camminata: così può anche smontare.
# uso: python3 cavalca.py <neemia_governatore_anim decompresso .glb> <uscita .glb> [asino_anim.glb per un'immagine di prova]
import bpy,sys,os,math,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import comune as C
from mathutils import Vector,Matrix
A=sys.argv[sys.argv.index('--')+1:];SRC,OUT=A[:2]
arm,body=C.load(SRC);C.rest_pose(arm);N=24;H=C.whead(arm,'Hips');RQ={b.name:C.wmat(arm,b).to_quaternion() for b in arm.pose.bones}
bpy.context.scene.render.fps=24;C.new_action(arm,'ride')
def ik(up,lo,end,W,pole):
  S,E0,H0=(C.whead(arm,b) for b in(up,lo,end));a=(E0-S).length;b=(H0-E0).length;d=W-S;L=min(max(d.length,abs(a-b)+1e-3),a+b-1e-4);n=d.normalized()
  ca=(a*a+L*L-b*b)/(2*a*L);p=pole-pole.project(n);E=S+n*a*ca+p.normalized()*a*math.sqrt(max(0,1-ca*ca));C.aim_child(arm,up,lo,E-S);C.aim_child(arm,lo,end,W-C.whead(arm,lo))
for f in range(N+1):
  C.rest_pose(arm);w=2*math.pi*f/N;bob=.012*math.cos(2*w);sw=math.sin(w)
  def rot(b,x=0,y=0,z=0,loc=None):
    pb=arm.pose.bones[b];M=C.wmat(arm,pb);q=(Matrix.Rotation(math.radians(z),3,'Z')@Matrix.Rotation(math.radians(y),3,'Y')@Matrix.Rotation(math.radians(x),3,'X')).to_quaternion()
    C.set_world(arm,pb,Matrix.LocRotScale(loc if loc is not None else M.translation,q@RQ[b],M.to_scale()))
  rot('Hips',-6+1.5*math.cos(2*w),1.6*sw,1.5*sw,Vector((0,.05,1.085+bob)))
  rot('Spine02',1,.8*sw,1*sw);rot('Spine01',5,0,0);rot('Spine',8+1*math.cos(2*w+.5),-.6*sw,0);rot('neck',6,0,0);rot('Head',3-1.2*math.cos(2*w+.8),0,0)
  for s,k in(('Left',1),('Right',-1)):
    ik(s+'UpLeg',s+'Leg',s+'Foot',Vector((k*.285,-.13+.012*sw*k,.425+bob*.6)),Vector((k*.62,-1,.25)))
    C.aim_child(arm,s+'Foot',s+'ToeBase',Vector((k*.22,-1,-.42)));C.aim(arm,s+'ToeBase',Vector((k*.22,-1,-.12)))
  # sinistra: le redini, sulla coscia (il mantello è legato al braccio: se si alza troppo, vola); destra: il bastone, dritto, a lato
  ik('LeftArm','LeftForeArm','LeftHand',Vector((.27,-.13,1.035+bob)),Vector((.5,1,-.3)));C.aim(arm,'LeftHand',Vector((-.25,-1,-.55)))
  ik('RightArm','RightForeArm','RightHand',Vector((-.36,-.17,1.16+bob)),Vector((-1,.8,-.7)));C.aim(arm,'RightHand',Vector((-.05,-1,-.05)))
  if 'Prop_RightHand' in arm.pose.bones:
    pb=arm.pose.bones['Prop_RightHand'];M=C.wmat(arm,pb);C.set_world(arm,pb,Matrix.LocRotScale(C.whead(arm,'RightHand'),M.to_quaternion(),M.to_scale()))
  C.key_all(arm,f,('Hips','Prop_RightHand'))
C.stash_all(arm)
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_skins=True,export_yup=True)
