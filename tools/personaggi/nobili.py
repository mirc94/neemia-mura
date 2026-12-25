# Blender: i nobili di Giuda. Servono in due momenti:
#  - i nobili e i governatori delegati che Neemia rimprovera perché prestano a interesse (Ne 5:7);
#  - i nobili di Tecoa, che non si sottomisero al lavoro sotto i loro sorveglianti (Ne 3:5): nel gioco stanno in disparte, voltati.
# Parte dal modello di un uomo ricco (lo stesso corpo di Tobia) e:
#  - il mantello rosso diventa di lana tinta di verde scuro (nel gioco ogni nobile lo ha di un colore diverso).
# Invenzione del gioco: aspetto e gesto dei nobili (la Bibbia non li descrive).
# uso: python3 nobili.py <tobia decompresso .glb> <uscita_anim.glb> <uscita_statico.glb>
import bpy,sys,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import comune as C
SRC,OUT,OUTS=sys.argv[-3:]
arm,body=C.load(SRC);T=C.Tex(body);V=T.V;Hh,Sa,Va=T.hsv()
red=T.mask(lambda c,d:not any(n in('Head','neck','head_end') for n in d))&((Hh<16)|(Hh>335))&(Sa>.3)
T.tint(red,(.24,.44,.34),gain=2.1,soft=.6);T.save();body.name='Nobile'
C.export(OUT,OUTS,arm)
