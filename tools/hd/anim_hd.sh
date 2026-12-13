#!/bin/bash
# anim_hd.sh <id> <src> <target> <sloppy 0/1>
id=$1;src=$2;tgt=$3;sl=$4;w=/tmp/hd_$id
if [ "$sl" = 1 ]; then node sloppy.mjs $src $w.glb $tgt >/dev/null 2>&1; gltf-transform optimize $w.glb characters/${id}_anim.glb --no-simplify --texture-compress webp --texture-size 2048 --compress meshopt >/dev/null 2>&1
else t=$(python3 tris.py $src); r=$(python3 -c "print(min(1,$tgt/$t))"); gltf-transform optimize $src characters/${id}_anim.glb --simplify-ratio $r --simplify-error 0.002 --texture-compress webp --texture-size 2048 --compress meshopt >/dev/null 2>&1; fi
echo "$id $(stat -c%s characters/${id}_anim.glb 2>/dev/null)"; rm -f $w.glb
