#!/bin/bash
# versioni telefono e PC dei personaggi con il corpo ridotto in Blender (niente semplificazione automatica)
# stessi passi di tools/vesti/build.sh (vesti ammorbidite, oggetti staccati), poi riduci.py + trapianta.mjs
cd /home/claude/cloth;A=/home/claude/meshy_anim/all;AO=/home/claude/nb/ao;L=/home/claude/lod;T=/home/claude/neemia-mura/tools/lod;R=/home/claude/neemia-mura/assets
OPT="--flatten false --join false --instance false"
for id in ${IDS:-hanani uomo_di_giuda uomo_di_giuda_2 tobia regina}; do echo "== $id"
 node smooth.mjs $A/${id}_m.glb w/s.glb $A/$id.sel 40 .7 .6 .5 >/dev/null
 if python3 -c "import json,sys;sys.exit(0 if '$id' in json.load(open('props.json')) else 1)"; then node rigid.mjs w/s.glb w/r.glb $id w/sel >/dev/null 2>&1; node split.mjs w/r.glb w/sel $id $L/${id}_x.glb >/dev/null; else cp w/s.glb $L/${id}_x.glb; fi
 for q in tel pc; do
  if [ $q = tel ]; then n=12000;res=1024;ao=$AO/${id}_1k.png;dst=$R/characters/${id}_anim.glb;else n=60000;res=2048;ao=$AO/$id.png;dst=$R/characters_hd/${id}_anim.glb;fi
  V="";[ $id = regina ] && { [ $q = tel ] && V="velo vicino wv=0.4" || V="velo_da=$L/${id}_tel vicino wv=0.4"; }
  timeout 3000 python3 $T/riduci.py $L/${id}_x.glb $n $res $ao $L/${id}_$q $V 2>&1 | grep -E "ridotto|velo|fatto|rror"
  node apply.mjs $L/${id}_x.glb - $ao w/xa.glb 1 >/dev/null && node $T/trapianta.mjs w/xa.glb $L/${id}_$q w/t.glb && gltf-transform optimize w/t.glb $dst --no-simplify --texture-compress webp --texture-size $res --compress meshopt $OPT >/dev/null 2>&1; echo "  $dst $(stat -c%s $dst)"
 done
done; echo FINE
