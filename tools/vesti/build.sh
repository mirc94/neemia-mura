#!/bin/bash
# vesti ammorbidite + oggetti staccati + AO -> versioni telefono e PC
cd /home/claude/cloth; A=/home/claude/meshy_anim/all; AO=/home/claude/nb/ao; mkdir -p out/characters out/characters_hd w
tris(){ python3 /home/claude/hd/tris.py $1; }
OPT="--flatten false --join false --instance false"
low(){ rm -f $2; if [ "$4" = 1 ]; then node sloppy.mjs $1 $2 $3 >/dev/null 2>&1; else t=$(tris $1); r=$(python3 -c "print(min(1,$3/$t))"); gltf-transform optimize $1 $2 --simplify-ratio $r --simplify-error $5 --compress false --texture-compress false $OPT >/dev/null 2>&1; fi; }
fin(){ node apply.mjs $1 - $2 w/a.glb 1 >/dev/null && gltf-transform optimize w/a.glb $3 --no-simplify --texture-compress webp --texture-size $4 --compress meshopt $OPT >/dev/null 2>&1; echo "  $3 $(stat -c%s $3)"; }
while read id src sl robe; do [ -n "$ONLY" ] && [[ " $ONLY " != *" $id "* ]] && continue; echo "== $id"
 case $robe in S) node smooth.mjs $src w/s.glb $A/$id.sel 40 .7 .6 .5 ;; M) node smooth.mjs $src w/s.glb $A/$id.sel 30 .6 .56 .3 ;; *) cp $src w/s.glb ;; esac
 if python3 -c "import json,sys;sys.exit(0 if '$id' in json.load(open('props.json')) else 1)"; then node rigid.mjs w/s.glb w/r.glb $id w/sel 2>&1 | grep -c raccordo >/dev/null; node split.mjs w/r.glb w/sel $id w/x.glb | grep oggetto; else cp w/s.glb w/x.glb; fi
 low w/x.glb w/lo.glb 12000 $sl 0.01; echo "  tri telefono $(tris w/lo.glb)"; fin w/lo.glb $AO/${id}_1k.png out/characters/${id}_anim.glb 1024
 if [ "$sl" = 1 ]; then low w/x.glb w/hi.glb 70000 1; else low w/x.glb w/hi.glb 60000 0 0.002; fi; fin w/hi.glb $AO/$id.png out/characters_hd/${id}_anim.glb 2048
done <<L
re_artaserse $A/re_artaserse_m.glb 0 S
regina $A/regina_m.glb 0 S
neemia_coppiere $A/neemia_coppiere_m.glb 0 S
neemia_governatore $A/neemia_governatore_m.glb 0 S
hanani $A/hanani_m.glb 1 S
uomo_di_giuda $A/uomo_di_giuda_m.glb 1 S
uomo_di_giuda_2 $A/uomo_di_giuda_2_m.glb 1 S
scorta $A/scorta_m.glb 0 -
scriba $A/scriba_m.glb 0 S
tobia $A/tobia_m.glb 1 S
semaia $A/semaia_m.glb 0 S
messaggero $A/messaggero_m.glb 0 M
portatore $A/portatore_m.glb 0 -
guardia_mura $A/guardia_mura_m.glb 0 -
sanballat $A/sanballat_m.glb 0 S
ghesem $A/ghesem_m.glb 0 S
levita_cantore $A/levita_cantore_m.glb 0 S
costruttore /home/claude/meshy_anim/merged.glb 0 -
L
echo ALLDONE
