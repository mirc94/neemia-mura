#!/bin/bash
# prop_hd.sh <src> <id> <target> <tex> <align 0/1>
src=$1;id=$2;tgt=$3;tx=$4;al=$5;w=/tmp/hp_$id
gltf-transform weld $src ${w}_w.glb >/dev/null 2>&1
t=$(python3 tris.py ${w}_w.glb); r=$(python3 -c "print(min(1,$tgt/$t))")
gltf-transform simplify ${w}_w.glb ${w}_s.glb --ratio $r --error 0.004 >/dev/null 2>&1
t2=$(python3 tris.py ${w}_s.glb); if [ $t2 -gt $((tgt*3/2)) ]; then node sloppy.mjs ${w}_w.glb ${w}_s.glb $tgt >/dev/null 2>&1; t2=$(python3 tris.py ${w}_s.glb); fi
if [ "$al" = 1 ]; then node align.mjs ${w}_s.glb ${w}_a.glb 1 >/dev/null; mv ${w}_a.glb ${w}_s.glb; fi
gltf-transform optimize ${w}_s.glb props/$id.glb --no-simplify --texture-compress webp --texture-size $tx --compress meshopt >/dev/null 2>&1
echo "$id $t -> $t2 $(stat -c%s props/$id.glb)"; rm -f ${w}_*.glb
