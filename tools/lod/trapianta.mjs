// mette il corpo ridotto in Blender (tools/lod/riduci.py) al posto del corpo del modello animato:
// stesso scheletro, stesse animazioni, stessi oggetti in mano; il corpo ha un materiale nuovo con colore e AO cotti
// uso: node trapianta.mjs <in.glb> <cartella_dati> <out.glb>
import {NodeIO} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/extensions/dist/index.js';
import fs from 'fs';
const [,,inp,dir,out]=process.argv;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const doc=await io.read(inp);const R=doc.getRoot();
const D=JSON.parse(fs.readFileSync(dir+'/dati.json'));const B=new Float32Array(fs.readFileSync(dir+'/dati.bin').buffer.slice(0));
let o=0;const take=n=>{const a=B.subarray(o,o+n);o+=n;return a;};
const nv=D.nv,pos=take(nv*3),nor=take(nv*3),uv=take(nv*2),jf=take(nv*4),w=take(nv*4),idx=take(D.ni);const morph=D.morph?take(D.morph*nv*3):null;
// il nodo del corpo: quello con la mesh più grande che non è un oggetto in mano
let best=null;for(const n of R.listNodes()){const m=n.getMesh();if(!m||m.getName().startsWith('Oggetto_')||!n.getSkin())continue;const c=m.listPrimitives()[0].getAttribute('POSITION').getCount();if(!best||c>best[1])best=[n,c];}
const node=best[0],skin=node.getSkin(),mesh=node.getMesh(),prim=mesh.listPrimitives()[0];
// stessa scala e posizione del corpo di prima (Blender lavora in un'altra unità)
{const op=prim.getAttribute('POSITION'),mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],a=[0,0,0];for(let i=0;i<op.getCount();i++){op.getElement(i,a);for(let c=0;c<3;c++){mn[c]=Math.min(mn[c],a[c]);mx[c]=Math.max(mx[c],a[c]);}}
 const n2=[1e9,1e9,1e9],x2=[-1e9,-1e9,-1e9];for(let i=0;i<nv;i++)for(let c=0;c<3;c++){n2[c]=Math.min(n2[c],pos[i*3+c]);x2[c]=Math.max(x2[c],pos[i*3+c]);}
 const k=(mx[1]-mn[1])/(x2[1]-n2[1]),t=[0,1,2].map(c=>(mn[c]+mx[c])/2-(n2[c]+x2[c])/2*k);for(let i=0;i<nv;i++)for(let c=0;c<3;c++)pos[i*3+c]=pos[i*3+c]*k+t[c];if(morph)for(let i=0;i<morph.length;i++)morph[i]*=k;console.log('scala',k.toFixed(5));}
const jn=skin.listJoints().map(j=>j.getName());const map=D.bones.map(b=>{const i=jn.indexOf(b);if(i<0)throw new Error('osso mancante '+b);return i;});
const J=new Uint16Array(nv*4);for(let i=0;i<nv*4;i++)J[i]=map[jf[i]];
const buf=R.listBuffers()[0];const acc=(a,t)=>doc.createAccessor().setArray(a).setType(t).setBuffer(buf);
const np=doc.createPrimitive().setAttribute('POSITION',acc(new Float32Array(pos),'VEC3')).setAttribute('NORMAL',acc(new Float32Array(nor),'VEC3')).setAttribute('TEXCOORD_0',acc(new Float32Array(uv),'VEC2'))
 .setAttribute('JOINTS_0',acc(J,'VEC4')).setAttribute('WEIGHTS_0',acc(new Float32Array(w),'VEC4')).setIndices(acc(new Uint32Array(idx),'SCALAR'));
const om=prim.getMaterial();const mat=doc.createMaterial('corpo_cotto').setRoughnessFactor(om?om.getRoughnessFactor():1).setMetallicFactor(0).setDoubleSided(true);
mat.setBaseColorTexture(doc.createTexture('colore_cotto').setImage(fs.readFileSync(dir+'/colore.png')).setMimeType('image/png'));
mat.setOcclusionTexture(doc.createTexture('ao_cotta').setImage(fs.readFileSync(dir+'/ao.png')).setMimeType('image/png'));np.setMaterial(mat);
if(morph){const K=D.morph;for(let k=0;k<K;k++){const t=doc.createPrimitiveTarget('velo'+k).setAttribute('POSITION',acc(new Float32Array(morph.subarray(k*nv*3,(k+1)*nv*3)),'VEC3'));np.addTarget(t);}
 mesh.setWeights(new Array(K).fill(0));mesh.setExtras(Object.assign({},mesh.getExtras(),{cloth:JSON.stringify(D.cloth)}));}
mesh.removePrimitive(prim);prim.dispose();mesh.addPrimitive(np);
await io.write(out,doc);console.log('ok',nv,'vertici',D.ni/3,'triangoli',morph?'velo '+D.morph+' modi':'');
