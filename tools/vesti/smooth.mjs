// Pesi delle vesti: smussa (come «Smooth» del Weight Paint di Blender) i pesi dello scheletro sulla parte bassa del corpo,
// attraverso le cuciture delle UV, così tunica e mantello non si stirano tra le gambe e non si gonfiano.
// uso: node smooth.mjs <in.glb> <out.glb> [sel] [iterazioni] [forza] [hmax]
import {NodeIO} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/extensions/dist/index.js';
import fs from 'fs';
const [,,inp,out,self='',IT='14',ST='.55',HM='.56',HB='0']=process.argv;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read(inp);
const skin=d.getRoot().listSkins()[0];const JN=skin.listJoints().map(j=>j.getName());
const lockB=/(Arm|Hand|Finger|Thumb|Index|Middle|Ring|Pinky|Foot|Toe|Head|Neck|Prop_)/i;
const p=d.getRoot().listMeshes()[0].listPrimitives()[0];const P=p.getAttribute('POSITION').getArray(),JA=p.getAttribute('JOINTS_0'),WA=p.getAttribute('WEIGHTS_0');const J=JA.getArray(),W=WA.getArray(),I=p.getIndices().getArray();
const n=P.length/3;const sel=self&&fs.existsSync(self)?new Uint8Array(fs.readFileSync(self)):new Uint8Array(n);
let y0=1e9,y1=-1e9;for(let i=0;i<n;i++){y0=Math.min(y0,P[3*i+1]);y1=Math.max(y1,P[3*i+1]);}const H=y1-y0;
// gruppi per posizione (le cuciture UV dividono i vertici)
const key=new Map(),grp=new Int32Array(n);let ng=0;const q=H*1e-5;
for(let i=0;i<n;i++){const k=Math.round(P[3*i]/q)+','+Math.round(P[3*i+1]/q)+','+Math.round(P[3*i+2]/q);let g=key.get(k);if(g===undefined){g=ng++;key.set(k,g);}grp[i]=g;}
const nb=Array.from({length:ng},()=>new Set());for(let t=0;t<I.length;t+=3){const a=grp[I[t]],b=grp[I[t+1]],c=grp[I[t+2]];nb[a].add(b).add(c);nb[b].add(a).add(c);nb[c].add(a).add(b);}
// pesi per gruppo (mappa osso->peso), media dei vertici del gruppo
const gw=Array.from({length:ng},()=>new Map()),gc=new Int32Array(ng),gh=new Float32Array(ng),glock=new Uint8Array(ng);
for(let i=0;i<n;i++){const g=grp[i];gc[g]++;gh[g]=(P[3*i+1]-y0)/H;if(sel[i])glock[g]=1;let dom=-1,dw=0;for(let k=0;k<4;k++){const w=W[4*i+k];if(w>0){gw[g].set(J[4*i+k],(gw[g].get(J[4*i+k])||0)+w);if(w>dw){dw=w;dom=J[4*i+k];}}}if(dom>=0&&lockB.test(JN[dom])&&dw>.5)glock[g]=1;}
for(let g=0;g<ng;g++)for(const [j,w] of gw[g])gw[g].set(j,w/gc[g]);
const hm=+HM,fade=h=>h>hm?0:h>hm-.08?(hm-h)/.08:h<.015?0:1;
let cur=gw;for(let it=0;it<+IT;it++){const nx=new Array(ng);for(let g=0;g<ng;g++){const s=+ST*fade(gh[g]);if(glock[g]||s<=0||!nb[g].size){nx[g]=cur[g];continue;}
  const acc=new Map();for(const h of nb[g])for(const [j,w] of cur[h])acc.set(j,(acc.get(j)||0)+w/nb[g].size);
  const m=new Map();for(const [j,w] of cur[g])m.set(j,w*(1-s));for(const [j,w] of acc)if(!lockB.test(JN[j])||cur[g].has(j))m.set(j,(m.get(j)||0)+w*s);nx[g]=m;}cur=nx;}
const hips=JN.findIndex(x=>/^Hips$/.test(x));if(+HB>0&&hips>=0)for(let g=0;g<ng;g++){if(glock[g]||cur[g]===gw[g])continue;const a=+HB*fade(gh[g])*Math.min(1,gh[g]/hm*1.4);const m=new Map();for(const [j,w] of cur[g])m.set(j,w*(1-a));m.set(hips,(m.get(hips)||0)+a);cur[g]=m;}
let ch=0;for(let i=0;i<n;i++){const g=grp[i];if(cur[g]===gw[g])continue;const top=[...cur[g]].sort((a,b)=>b[1]-a[1]).slice(0,4);const s=top.reduce((a,b)=>a+b[1],0)||1;
 for(let k=0;k<4;k++){J[4*i+k]=top[k]?top[k][0]:0;W[4*i+k]=top[k]?top[k][1]/s:0;}ch++;}
JA.setArray(J);WA.setArray(W);await io.write(out,d);console.log('vertici cambiati',ch,'di',n,'gruppi',ng);
