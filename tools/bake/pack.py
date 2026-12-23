# lightmap e UV dal bake -> file per il gioco: <out>.webp (alta), <out>_1k.webp, <out>.bin (UV uint16), <out>.json
import numpy as np,json,sys,cv2
pre,out=sys.argv[1],sys.argv[2]
a=np.load(pre+'_lm.npy')[::-1];m=a.sum(-1)>0
# riduzione leggera del rumore, solo dentro le isole cotte
mf=m.astype(np.float32);bl=cv2.GaussianBlur(a*mf[...,None],(3,3),.8);bm=cv2.GaussianBlur(mf,(3,3),.8)
a=np.where(m[...,None],bl/np.maximum(bm,1e-4)[...,None],a)
k=1/float(np.percentile(a[m],99.7));b=np.clip((a*k),0,1)
s=np.where(b<=.0031308,b*12.92,1.055*np.power(b,1/2.4)-.055)  # codifica sRGB
im=(s[...,::-1]*255+.5).astype(np.uint8)
cv2.imwrite(out+'.webp',im,[cv2.IMWRITE_WEBP_QUALITY,92])
h=im.shape[0]//2;cv2.imwrite(out+'_lo.webp',cv2.resize(im,(h,h),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,90])
U=np.load(pre+'_uv.npy');q=np.clip(np.round(U*65535),0,65535).astype(np.uint16);q.tofile(out+'.bin')
J=json.load(open(pre+'_uv.json'));J['k']=k;json.dump(J,open(out+'.json','w'),separators=(',',':'))
print('k',k,'res',im.shape,'uv',q.shape)
