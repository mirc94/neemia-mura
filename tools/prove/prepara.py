# Prepara una copia del gioco per le prove: aggiunge il gancio window.__g (accesso alle funzioni del gioco)
# e la possibilità di non disegnare la scena durante le prove (window.__norender), così le prove vanno veloci.
# uso: python3 tools/prove/prepara.py [cartella]   (predefinita /tmp/neemia-prova)
import os,sys,subprocess
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'));T=sys.argv[1] if len(sys.argv)>1 else '/tmp/neemia-prova';os.makedirs(T,exist_ok=True)
subprocess.run(f"cd '{R}' && tar --exclude=.git -cf - . | (cd '{T}' && tar xf -)",shell=True,check=True)
s=open(R+'/js/game.js').read()
h="window.__g={ev:s=>eval(s),S,P,J,SND,THREE,mason,carrier,wallGuard,beamsCollapse,rubbleClear,basketDump,plasticoIntro,plasticoLoad,get PV(){return PV},get Z(){return Z},get Z(){return Z},get GY(){return GY},scene,heldDrop,heldTake,gesture,npcG,GEST,playCut,CUTS,growWallD,get CINE(){return CINE},get GY(){return GY},get scene(){return scene},get Z(){return Z},get world(){return world},get inter(){return inter},get panel(){return panel},get DUSK(){return DUSK},guideTarget,get NPCS(){return NPCS},get WALKERS(){return WALKERS},levites,get HD(){return HD}};"
a="document.querySelectorAll('.mode:not(.ver)').forEach(b=>b.onclick"
assert a in s;s=s.replace(a,h+a)
s=s.replace('if(PLX)PLX();else{','if(window.__norender){}else if(PLX)PLX();else{')
open(T+'/js/game.js','w').write(s);print('copia pronta in',T)
