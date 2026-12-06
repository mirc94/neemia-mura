import {NodeIO} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/home/claude/.npm-global/lib/node_modules/@gltf-transform/cli/node_modules/@gltf-transform/extensions/dist/index.js';
const [,, idle, walk, out]=process.argv;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const base=await io.read(idle);const root=base.getRoot();
const byName=new Map(root.listNodes().map(n=>[n.getName(),n]));
root.listAnimations()[0].setName('idle');
const d=await io.read(walk);const a=d.getRoot().listAnimations()[0];const na=base.createAnimation('walk');const buf=root.listBuffers()[0];
for(const ch of a.listChannels()){const t=byName.get(ch.getTargetNode().getName());if(!t)continue;const s=ch.getSampler();
 const cp=acc=>base.createAccessor().setType(acc.getType()).setArray(acc.getArray().slice()).setBuffer(buf);
 const ns=base.createAnimationSampler().setInput(cp(s.getInput())).setOutput(cp(s.getOutput())).setInterpolation(s.getInterpolation());
 na.addSampler(ns).addChannel(base.createAnimationChannel().setTargetNode(t).setTargetPath(ch.getTargetPath()).setSampler(ns));}
await io.write(out,base);
