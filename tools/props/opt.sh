#!/bin/bash
# opt.sh <src> <id> <target_tris> <texsize>
src=$1; id=$2; tgt=$3; tx=$4
tris(){ python3 -c "
import json,struct,sys;b=open(sys.argv[1],'rb').read(1<<25);l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l]);n=0
for m in j['meshes']:
  for p in m['primitives']: n+=(j['accessors'][p['indices']]['count'] if 'indices' in p else j['accessors'][p['attributes']['POSITION']]['count'])//3
print(n)" $1; }
gltf-transform weld $src w_$id.glb >/dev/null 2>&1
t=$(tris w_$id.glb); r=$(python3 -c "print(min(1,$tgt/$t))")
gltf-transform simplify w_$id.glb s_$id.glb --ratio $r --error 0.01 >/dev/null 2>&1
t2=$(tris s_$id.glb)
if [ $t2 -gt $((tgt*3/2)) ]; then node sloppy.mjs w_$id.glb s_$id.glb $tgt >/dev/null 2>&1; t2=$(tris s_$id.glb); m=sloppy; else m=simplify; fi
gltf-transform optimize s_$id.glb $id.glb --no-simplify --texture-compress webp --texture-size $tx --compress meshopt >/dev/null 2>&1
echo "$id orig=$t final=$t2 ($m) $(stat -c%s $id.glb)"
rm -f w_$id.glb s_$id.glb
