// ruota il modello perché l'asse lungo sia +Y (flip: -1 per capovolgerlo) e il secondo asse sia +X
import {NodeIO} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/extensions/dist/index.js';
const [,,i,o,flip='1']=process.argv;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read(i);
const sc=d.getRoot().listScenes()[0];const pts=[];
const mul=(m,v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]];
sc.traverse(n=>{const me=n.getMesh();if(!me)return;const W=n.getWorldMatrix();for(const p of me.listPrimitives()){const a=p.getAttribute('POSITION');for(let k=0;k<a.getCount();k+=3)pts.push(mul(W,a.getElement(k,[])));}});
const m=[0,0,0];pts.forEach(p=>{for(let k=0;k<3;k++)m[k]+=p[k]/pts.length});const C=[[0,0,0],[0,0,0],[0,0,0]];pts.forEach(p=>{const v=p.map((x,k)=>x-m[k]);for(let a=0;a<3;a++)for(let b=0;b<3;b++)C[a][b]+=v[a]*v[b];});
const pow=(C,v)=>{for(let it=0;it<100;it++){const w=[0,1,2].map(a=>C[a][0]*v[0]+C[a][1]*v[1]+C[a][2]*v[2]);const l=Math.hypot(...w);v=w.map(x=>x/l);}return v;};
let a1=pow(C,[.3,.9,.2]);const lam=[0,1,2].map(a=>C[a][0]*a1[0]+C[a][1]*a1[1]+C[a][2]*a1[2]).reduce((s,x,k)=>s+x*a1[k],0);
const C2=C.map((r,a)=>r.map((x,b)=>x-lam*a1[a]*a1[b]));let a2=pow(C2,[.9,.1,.3]);
// segno: a1 verso la parte con più volume lontano dal centro -> flip decide
a1=a1.map(x=>x*(+flip));const a3=[a1[1]*a2[2]-a1[2]*a2[1],a1[2]*a2[0]-a1[0]*a2[2],a1[0]*a2[1]-a1[1]*a2[0]];
// matrice che porta a2->X, a1->Y, a3->Z: righe = a2,a1,a3 ; in column-major
const R=[a2[0],a1[0],a3[0],0, a2[1],a1[1],a3[1],0, a2[2],a1[2],a3[2],0, 0,0,0,1];
const root=d.createNode('allineato').setMatrix(R);for(const c of sc.listChildren()){sc.removeChild(c);root.addChild(c);}sc.addChild(root);
console.log('asse',a1.map(x=>x.toFixed(2)).join(','));await io.write(o,d);
