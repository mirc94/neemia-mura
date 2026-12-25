// estrae la clip «ride» in un piccolo file json: per ogni osso, le rotazioni a 24 fotogrammi al secondo
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import fs from 'fs';
const [,,a,orig,out]=process.argv,io=new NodeIO().registerExtensions(ALL_EXTENSIONS),d=await io.read(a),o=await io.read(orig);
const an=d.getRoot().listAnimations().find(x=>x.getName()==='ride'),R=x=>Math.round(x*1e4)/1e4,T={},N=25;
const lerp=(ti,v,n,t)=>{let i=0;while(i<ti.length-2&&ti[i+1]<t)i++;const k=ti.length<2?0:Math.min(1,Math.max(0,(t-ti[i])/(ti[i+1]-ti[i])));return [...Array(n)].map((_,c)=>v[i*n+c]+((v[Math.min(ti.length-1,i+1)*n+c])-v[i*n+c])*k);};
for(const c of an.listChannels()){const n=c.getTargetNode().getName(),p=c.getTargetPath(),s=c.getSampler();if(/^Prop_/.test(n)||p==='scale'||(p==='translation'&&n!=='Hips'))continue;const ti=s.getInput().getArray(),v=s.getOutput().getArray(),k=p==='rotation'?4:3,a=[];const t0=ti[0];for(let f=0;f<N;f++)a.push(...lerp(ti,v,k,t0+f/24).map(R));T[n+'.'+(k===4?'quaternion':'position')]=a;}
// controllo: gli assi delle ossa devono essere gli stessi del file del gioco
let worst=0;for(const n of d.getRoot().listNodes()){const m=o.getRoot().listNodes().find(x=>x.getName()===n.getName());if(m&&T[n.getName()+'.quaternion']){const q=n.getRotation(),r=m.getRotation(),e=1-Math.abs(q.reduce((s,x,i)=>s+x*r[i],0));worst=Math.max(worst,e);}}
fs.writeFileSync(out,JSON.stringify({fps:24,n:N,tracks:T}));console.log('ossa',Object.keys(T).length,'differenza massima degli assi',worst.toFixed(5),'posizione',T['Hips.position'].slice(0,3));
