import {NodeIO} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/extensions/dist/index.js';
import {prune,compactPrimitive} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/functions/dist/index.js';
import {MeshoptSimplifier as S} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/meshoptimizer/index.js';
const [,,i,o,tgt]=process.argv;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read(i);await S.ready;let TOT=0;for(const m of d.getRoot().listMeshes())for(const p of m.listPrimitives())TOT+=p.getIndices().getCount();
for(const m of d.getRoot().listMeshes())for(const p of m.listPrimitives()){const idx=p.getIndices(),pos=p.getAttribute('POSITION');
 const ia=new Uint32Array(idx.getArray());const pa=new Float32Array(pos.getArray());
 const [res,err]=S.simplifySloppy(ia,pa,3,null,Math.max(3,Math.round((+tgt)*3*ia.length/TOT)),0.02);idx.setArray(res);compactPrimitive(p);console.log('tris',res.length/3,'err',err);}
await d.transform(prune());await io.write(o,d);
