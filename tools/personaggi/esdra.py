# Blender: Esdra, il copista, che cammina davanti al primo coro sulle mura il giorno dell'inaugurazione (Ne 12:36).
# Parte dallo scriba del gioco (veste di lino, rotolo in mano) e:
#  - capelli e barba grigi: è un uomo anziano (era già a Gerusalemme 13 anni prima di Neemia, Esdra 7:8);
#  - sopra la veste, un mantello di lana tinto di blu scuro, per distinguerlo dagli altri scribi;
#  - il rotolo resta nelle sue mani: è «il copista» (Ne 12:36).
# Invenzione del gioco: l'aspetto di Esdra (colori, età apparente) non è descritto nella Bibbia.
# uso: python3 esdra.py <scriba decompresso .glb> <uscita_anim.glb> <uscita_statico.glb>
import bpy,sys,os,numpy as np,cv2
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import comune as C
SRC,OUT,OUTS=sys.argv[-3:]
arm,body=C.load(SRC);T=C.Tex(body);V=T.V
head=V[[i for i,d in enumerate(T.dom) if d in ('Head','head_end')]];top=head[:,2].max()
print('capelli e barba grigi: pixel',C.age_hair(T,top-.34,grey=(.8,.79,.76),thr=.36),flush=True)
Hh,Sa,Va=T.hsv()
isfoot=lambda d:any('Foot' in n or 'Toe' in n for n in d)
cloth=T.mask(lambda c,d:not any(n in('Head','neck','head_end') for n in d) and not isfoot(d) and not any('Hand' in n for n in d))
# la veste (poco satura) diventa blu scuro; la cintura in vita e la pelle restano
waist=T.mask(lambda c,d:.96<c[2]<1.03,1)
lin=(Sa<.2)&(Va>.38)
robe=cloth&(Sa<.32)&(Va>.18)&~waist
robe=(cv2.morphologyEx(robe.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((9,9),np.uint8)).astype(bool)&cloth&~waist)|(waist&cloth&lin)
robe=cv2.dilate(robe.astype(np.uint8),np.ones((5,5),np.uint8)).astype(bool)&T.mask(lambda c,d:not any(n in('Head','neck','head_end') for n in d) and not any('Hand' in n for n in d),9)
T.tint(robe,(.22,.28,.44),gain=1.15,soft=.4)
T.save();body.name='Esdra'
C.export(OUT,OUTS,arm)
