import {NodeIO} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/extensions/dist/index.js';
import fs from 'fs';
const [,,inp,out,id,mark]=process.argv;const cfg=JSON.parse(fs.readFileSync('/home/claude/cloth/props.json'))[id];
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read(inp);
const J=d.getRoot().listSkins()[0].listJoints().map(j=>j.getName());
const p=d.getRoot().listMeshes()[0].listPrimitives()[0];const P=p.getAttribute('POSITION').getArray(),JA=p.getAttribute('JOINTS_0'),WA=p.getAttribute('WEIGHTS_0');const JN=JA.getArray(),W=WA.getArray();
const n=P.length/3;const inB=(i,b)=>['x','y','z'].every((a,k)=>P[3*i+k]>=b[a][0]&&P[3*i+k]<=b[a][1]);
const sel=new Uint8Array(n);
cfg.forEach((c,ci)=>{let cnt=0;
 if(c.box){for(let i=0;i<n;i++)if(inB(i,c.box)){sel[i]=ci+1;cnt++;}}
 else{const S=[];for(let i=0;i<n;i++)if(inB(i,c.line))S.push(i);const m=[0,0,0];S.forEach(i=>{for(let k=0;k<3;k++)m[k]+=P[3*i+k]/S.length});
  const C=[[0,0,0],[0,0,0],[0,0,0]];S.forEach(i=>{const v=[0,1,2].map(k=>P[3*i+k]-m[k]);for(let a=0;a<3;a++)for(let b=0;b<3;b++)C[a][b]+=v[a]*v[b];});
  let v=[0,1,0];for(let it=0;it<60;it++){const w=[0,1,2].map(a=>C[a][0]*v[0]+C[a][1]*v[1]+C[a][2]*v[2]);const l=Math.hypot(...w);v=w.map(x=>x/l);}
  // l'asta si allunga oltre il tratto di partenza: riadatta la retta sui vertici trovati, tre volte
  for(let it=0;it<4;it++){const T=[];for(let i=0;i<n;i++){const y=P[3*i+1];if(y<c.y[0]||y>c.y[1])continue;const q=[0,1,2].map(k=>P[3*i+k]-m[k]);const t=q[0]*v[0]+q[1]*v[1]+q[2]*v[2];if(Math.hypot(q[0]-t*v[0],q[1]-t*v[1],q[2]-t*v[2])<c.r)T.push(i);}
   if(it===3){T.forEach(i=>{sel[i]=ci+1;cnt++;});break;}
   const m2=[0,0,0];T.forEach(i=>{for(let k=0;k<3;k++)m2[k]+=P[3*i+k]/T.length});const C2=[[0,0,0],[0,0,0],[0,0,0]];T.forEach(i=>{const w=[0,1,2].map(k=>P[3*i+k]-m2[k]);for(let a=0;a<3;a++)for(let b=0;b<3;b++)C2[a][b]+=w[a]*w[b];});
   let v2=v.slice();for(let k=0;k<60;k++){const w=[0,1,2].map(a=>C2[a][0]*v2[0]+C2[a][1]*v2[1]+C2[a][2]*v2[2]);const l=Math.hypot(...w);v2=w.map(x=>x/l);}for(let k=0;k<3;k++){m[k]=m2[k];v[k]=v2[k];}}
  console.log(id,ci,'asse finale',v.map(x=>x.toFixed(3)).join(','));
  console.log(id,ci,'seed',S.length,'axis',v.map(x=>x.toFixed(2)).join(','));}
 console.log(id,ci,c.bone,'vertici',cnt);});
// tieni solo i pezzi grandi e collegati della selezione (scarta frammenti di veste o mantello vicini all'oggetto)
{const I=p.getIndices().getArray();const par=new Int32Array(n).map((_,i)=>i);const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x};const u=(a,b)=>{a=f(a);b=f(b);if(a!==b)par[a]=b};
 const key=new Map();for(let i=0;i<n;i++)if(sel[i]){const k=sel[i]+':'+Math.round(P[3*i]*1e4)+','+Math.round(P[3*i+1]*1e4)+','+Math.round(P[3*i+2]*1e4);if(key.has(k))u(i,key.get(k));else key.set(k,i);}
 for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2];if(sel[a]&&sel[a]===sel[b])u(a,b);if(sel[b]&&sel[b]===sel[c])u(b,c);if(sel[a]&&sel[a]===sel[c])u(a,c);}
 const sz=new Map(),tot={};for(let i=0;i<n;i++)if(sel[i]){const r=f(i);sz.set(r,(sz.get(r)||0)+1);tot[sel[i]]=(tot[sel[i]]||0)+1;}
 let drop=0;for(let i=0;i<n;i++)if(sel[i]&&sz.get(f(i))<Math.max(40,.04*tot[sel[i]])){sel[i]=0;drop++;}console.log(id,'scartati',drop);}
// togli i triangoli che collegano l'oggetto al corpo o alle vesti: si stirerebbero come una membrana
{const IA=p.getIndices();const I=IA.getArray();const keep=[];let rm=0;for(let t=0;t<I.length;t+=3){const a=sel[I[t]],b=sel[I[t+1]],c=sel[I[t+2]];if(a===b&&b===c)keep.push(I[t],I[t+1],I[t+2]);else rm++;}IA.setArray(new I.constructor(keep));console.log(id,'triangoli di raccordo tolti',rm);}
// oggetti che devono restare dritti: un osso «Prop_<mano>» figlio della radice dello scheletro, senza rotazione; il gioco lo fa seguire alla mano
const skin=d.getRoot().listSkins()[0];const extra={};
const mm=(a,b)=>{const o=new Array(16).fill(0);for(let r=0;r<4;r++)for(let c=0;c<4;c++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;};
const inv=m=>{const [a00,a01,a02,a03,a10,a11,a12,a13,a20,a21,a22,a23,a30,a31,a32,a33]=m;const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;const det=1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
 return [(a11*b11-a12*b10+a13*b09)*det,(a02*b10-a01*b11-a03*b09)*det,(a31*b05-a32*b04+a33*b03)*det,(a22*b04-a21*b05-a23*b03)*det,(a12*b08-a10*b11-a13*b07)*det,(a00*b11-a02*b08+a03*b07)*det,(a32*b02-a30*b05-a33*b01)*det,(a20*b05-a22*b02+a23*b01)*det,(a10*b10-a11*b08+a13*b06)*det,(a01*b08-a00*b10-a03*b06)*det,(a30*b04-a31*b02+a33*b00)*det,(a21*b02-a20*b04-a23*b00)*det,(a11*b07-a10*b09-a12*b06)*det,(a00*b09-a01*b07+a02*b06)*det,(a31*b01-a30*b03-a32*b00)*det,(a20*b03-a21*b01+a22*b00)*det];};
cfg.forEach(c=>{if(!c.upright||extra[c.bone])return;const joints=skin.listJoints();const ibm=skin.getInverseBindMatrices();const hi=J.indexOf(c.bone);const hw=inv(ibm.getElement(hi,[]));const pos=[hw[12],hw[13],hw[14]];
 const hips=joints[J.indexOf('Hips')];const par=hips.getParentNode();const pw=par?par.getWorldMatrix():[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];const lp=mm(inv(pw),[1,0,0,0,0,1,0,0,0,0,1,0,pos[0],pos[1],pos[2],1]);
 const nd=d.createNode('Prop_'+c.bone).setTranslation([lp[12],lp[13],lp[14]]);if(par)par.addChild(nd);else d.getRoot().listScenes()[0].addChild(nd);
 const pwm=mm(pw,[1,0,0,0,0,1,0,0,0,0,1,0,lp[12],lp[13],lp[14],1]);skin.addJoint(nd);const arr=ibm.getArray();const na=new Float32Array(arr.length+16);na.set(arr);na.set(inv(pwm),arr.length);ibm.setArray(na);
 J.push(nd.getName());extra[c.bone]=J.length-1;console.log(id,'osso',nd.getName(),'pos',pos.map(x=>x.toFixed(3)).join(','));});
const N=new Uint8Array(JN.length),Wn=new Float32Array(W.length);
for(let i=0;i<n;i++){if(sel[i]){const c=cfg[sel[i]-1];N[4*i]=c.upright?extra[c.bone]:J.indexOf(c.bone);if(c.bone2){N[4*i+1]=J.indexOf(c.bone2);Wn[4*i]=.5;Wn[4*i+1]=.5;}else Wn[4*i]=1;}else{for(let k=0;k<4;k++){N[4*i+k]=JN[4*i+k];Wn[4*i+k]=W[4*i+k];}}}
JA.setArray(JN.constructor===Uint8Array?N:new JN.constructor(N));WA.setArray(Wn);
if(mark){fs.writeFileSync(mark,Buffer.from(sel.buffer));}
await io.write(out,d);
