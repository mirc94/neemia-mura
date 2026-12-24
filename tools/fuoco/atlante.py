# Dai fotogrammi simulati all'atlante per il gioco: colore di corpo nero, giro senza scatti (dissolvenza), griglia di fotogrammi.
# uso: python3 atlante.py <raw> <tw> <th> <frame> <colonne> <out.png> [scala]
import numpy as np,cv2,sys
f,TW,TH,NF,COLS,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]),sys.argv[6];SC=float(sys.argv[7]) if len(sys.argv)>7 else 1
a=np.fromfile(f,np.float32).reshape(2*NF,TH,TW,4)
# giro: il fotogramma i si dissolve in i+NF, così l'ultimo combacia con il primo
t=(np.arange(NF)/NF)[:,None,None,None];L=a[NF:]*(1-t)+a[:NF]*t
E=L[...,0];heat=L[...,1];ref=np.percentile(E,99.6)
x=np.clip(E/ref,0,1.6)
# rampa: rosso scuro, arancio, giallo, bianco caldo nel nucleo (gli strati più caldi spingono verso il giallo)
k=np.clip(x*.75+heat*.35,0,1)
stops=np.array([[0,.55,.06,.0],[.35,1,.28,.02],[.65,1,.58,.12],[.85,1,.82,.4],[1,1,.95,.75]])
col=np.stack([np.interp(k,stops[:,0],stops[:,c]) for c in (1,2,3)],-1)
I=col*np.clip(x,0,1)[...,None]**.8  # luce sommata (blending additivo): il bordo sfuma da solo
A=np.clip(x*1.4,0,1)
R=np.concatenate([I,A[...,None]],-1)
if SC!=1:R=np.stack([cv2.resize(r,(int(TW*SC),int(TH*SC)),interpolation=cv2.INTER_AREA) for r in R])
th,tw=R.shape[1:3];rows=(NF+COLS-1)//COLS;atl=np.zeros((rows*th,COLS*tw,4),np.float32)
for i in range(NF):atl[(i//COLS)*th:(i//COLS+1)*th,(i%COLS)*tw:(i%COLS+1)*tw]=R[i]
atl=cv2.GaussianBlur(atl,(0,0),.6*min(1,SC*1.6));o=np.clip(atl,0,1);o[...,:3]=o[...,:3]**(1/2.2)
b=(o*255+.5).astype(np.uint8)
if out.endswith('.jpg'):cv2.imwrite(out,cv2.cvtColor(b[...,:3],cv2.COLOR_RGB2BGR),[cv2.IMWRITE_JPEG_QUALITY,90])  # luce da sommare: basta il colore su fondo nero
else:cv2.imwrite(out,cv2.cvtColor(b,cv2.COLOR_RGBA2BGRA))
print(out,atl.shape)
