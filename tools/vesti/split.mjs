// Stacca gli oggetti tenuti in mano dal corpo: i triangoli di ogni oggetto diventano una mesh a sé («Oggetto_<nome>»),
// legata a un solo osso; il gioco la trasforma in un oggetto figlio dell'osso, che si può posare e riprendere.
// uso: node split.mjs <in.glb> <sel> <id> <out.glb>
import {NodeIO} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/extensions/dist/index.js';
import {compactPrimitive} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/functions/dist/index.js';
import fs from 'fs';
const [,,inp,selp,id,out]=process.argv;const cfg=JSON.parse(fs.readFileSync('/home/claude/cloth/props.json'))[id];
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read(inp);const R=d.getRoot();
const node=R.listNodes().find(n=>n.getMesh()&&n.getSkin());const mesh=node.getMesh();const prim=mesh.listPrimitives()[0];
const sel=new Uint8Array(fs.readFileSync(selp));const I=prim.getIndices().getArray();const body=[],parts=cfg.map(()=>[]);
for(let t=0;t<I.length;t+=3){const a=sel[I[t]],b=sel[I[t+1]],c=sel[I[t+2]];if(a&&a===b&&b===c)parts[a-1].push(I[t],I[t+1],I[t+2]);else body.push(I[t],I[t+1],I[t+2]);}
const mk=arr=>{const p=prim.clone();p.setIndices(d.createAccessor().setType('SCALAR').setArray(new Uint32Array(arr)).setBuffer(R.listBuffers()[0]));return p;};
const par=node.getParentNode();
cfg.forEach((c,k)=>{if(!parts[k].length)return;const p=compactPrimitive(mk(parts[k]));const m=d.createMesh('Oggetto_'+c.name).addPrimitive(p);
 const nd=d.createNode('Oggetto_'+c.name).setMesh(m).setSkin(node.getSkin()).setTranslation(node.getTranslation()).setRotation(node.getRotation()).setScale(node.getScale());
 if(par)par.addChild(nd);else R.listScenes()[0].addChild(nd);console.log(id,'oggetto',c.name,parts[k].length/3,'triangoli');});
const old=prim;const pb=compactPrimitive(mk(body));mesh.removePrimitive(old);mesh.addPrimitive(pb);old.dispose();
await io.write(out,d);console.log(id,'corpo',body.length/3);
