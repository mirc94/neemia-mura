# Blender: la bambina che porta l'acqua dal pozzo ai cantieri (Atto IV).
#  - dalla portatrice (veste di lana e velo), senza cesta; nella mano sinistra una piccola giara.
#  - Per i bambini maschi i modelli adulti non bastano (barba e lineamenti scolpiti nel modello): restano le figure semplici,
#    in attesa di un modello vero.
# Proporzioni da bambino nelle clip: testa più grande, gambe e braccia più corte (le ossa si scalano nelle animazioni).
# Invenzione del gioco: Neemia 3 nomina famiglie intere al lavoro (Ne 3:12), ma non descrive i bambini.
# uso: python3 bambini.py <portatrice_anim decompresso .glb> bambina <uscita_anim.glb> <uscita_statico.glb>
import bpy,sys,os,math,numpy as np,cv2,bmesh
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import comune as C
from mathutils import Vector
SRC,KIND,OUT,OUTS=sys.argv[-4:];GIRL=KIND=='bambina'
arm,body=C.load(SRC);C.drop_objects(['Oggetto_cesta'])
T=C.Tex(body);V=T.V;Hh,Sa,Va=T.hsv()
head=V[[i for i,d in enumerate(T.dom) if d in ('Head','head_end')]];top=head[:,2].max();hc=head.mean(0)
terra=C.mat_color('terracotta',(.72,.45,.29),.85)
def jar(name,h=.26):
  pr=[(.0,0),(.07,.005),(.1,.05),(.105,.11),(.085,.17),(.045,.21),(.04,.235),(.055,.25),(.05,.26)]
  return C.lathe(name,[(r*h/.26,z*h/.26) for r,z in pr],(0,0,0),terra)
T.save()
drop=C.child_scale(arm,head=1.32,leg=.82,armk=.86)
print('bacino abbassato di %.3f m'%drop,flush=True)
if GIRL:
  hc_,hd_=C.hand_center(arm,'Left');g=jar('Oggetto_giara');C.place_upright(g,hc_,None,.26,grip=.92);C.rigid(g,arm,'LeftHand')
body.name='Bambina'
C.export(OUT,OUTS,arm)
