// sostituisce normal map e aggiunge occlusione (AO) cotte in Blender nel modello leggero; calcola le tangenti (MikkTSpace, come Blender)
import {NodeIO} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/extensions/dist/index.js';
import {tangents,unweld,weld} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/functions/dist/index.js';
import {createRequire} from 'module';const mikk=createRequire(import.meta.url)('/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/mikktspace/dist/main/mikktspace_main.js');
import fs from 'fs';
const [,,inp,nrm,ao,out,aoStr='1']=process.argv;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read(inp);
const tn=nrm&&nrm!=='-'?d.createTexture('nrm_baked').setImage(fs.readFileSync(nrm)).setMimeType('image/png'):null;
const ta=ao?d.createTexture('ao_baked').setImage(fs.readFileSync(ao)).setMimeType('image/png'):null;
for(const m of d.getRoot().listMaterials()){const old=tn?m.getNormalTexture():null;if(tn){m.setNormalTexture(tn);m.setNormalScale(1);}if(ta){m.setOcclusionTexture(ta);m.setOcclusionStrength(+aoStr);}if(tn&&old&&old!==tn&&!old.listParents().some(p=>p!==d.getRoot()&&p.propertyType!=='Root'))old.dispose();}
if(tn)await d.transform(unweld(),tangents({generateTangents:mikk.generateTangents,overwrite:true}),weld());
await io.write(out,d);console.log('ok');
