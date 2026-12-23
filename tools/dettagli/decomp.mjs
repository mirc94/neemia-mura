// toglie la compressione meshopt (Blender non la legge)
import {NodeIO} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/extensions/dist/index.js';
import {MeshoptDecoder} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/meshoptimizer/index.js';
await MeshoptDecoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const d=await io.read(process.argv[2]);for(const e of d.getRoot().listExtensionsUsed())if(/meshopt/.test(e.extensionName))e.dispose();
await io.write(process.argv[3],d);console.log('ok');
