#!/bin/bash
# Per ogni modello: AO cotta in Blender sul modello pesante (2048 px), poi versione telefono (leggera, AO 1024) e PC (AO 2048).
cd /home/claude/nb; A=/home/claude/meshy_anim/all; U=/mnt/user-data/uploads; R=/home/claude/neemia-mura/assets
mkdir -p out/characters out/characters_hd out/props out/props_hd ao
tris(){ python3 /home/claude/hd/tris.py $1; }
ao(){ [ -f ao/$2.png ] || timeout 1800 python3 aobake.py "$1" ao/$2.png 2048 24 2>&1 | grep -E "^ao" ; python3 -c "import cv2;a=cv2.imread('ao/$2.png');cv2.imwrite('ao/$2_1k.png',cv2.resize(a,(1024,1024),interpolation=cv2.INTER_AREA))"; }
fin(){ # fin <intermedio> <ao.png> <uscita> <texsize>
 node apply.mjs $1 - $2 /tmp/nb_a.glb 1 >/dev/null && gltf-transform optimize /tmp/nb_a.glb $3 --no-simplify --texture-compress webp --texture-size $4 --compress meshopt >/dev/null 2>&1; echo "  $3 $(stat -c%s $3)"; }
low(){ # low <src> <out> <target> <sloppy>
 if [ "$4" = 1 ]; then node sloppy.mjs $1 $2 $3 >/dev/null 2>&1; else t=$(tris $1); r=$(python3 -c "print(min(1,$3/$t))"); gltf-transform optimize $1 $2 --simplify-ratio $r --simplify-error $5 --compress false --texture-compress false >/dev/null 2>&1; fi; }
while read id src sl; do
 echo "== $id"; ao $src $id
 low $src /tmp/nb_lo.glb 12000 $sl 0.01; echo "  tri telefono $(tris /tmp/nb_lo.glb)"; fin /tmp/nb_lo.glb ao/${id}_1k.png out/characters/${id}_anim.glb 1024
 if [ "$sl" = 1 ]; then low $src /tmp/nb_hi.glb 70000 1; else low $src /tmp/nb_hi.glb 60000 0 0.002; fi; fin /tmp/nb_hi.glb ao/$id.png out/characters_hd/${id}_anim.glb 2048
done <<L
re_artaserse $A/re_artaserse_r.glb 0
regina $A/regina_m.glb 0
neemia_coppiere $A/neemia_coppiere_r.glb 0
neemia_governatore $A/neemia_governatore_r.glb 0
hanani $A/hanani_r.glb 1
uomo_di_giuda $A/uomo_di_giuda_m.glb 1
uomo_di_giuda_2 $A/uomo_di_giuda_2_m.glb 1
scorta $A/scorta_r.glb 0
scriba $A/scriba_r.glb 0
tobia $A/tobia_m.glb 1
semaia $A/semaia_r.glb 0
messaggero $A/messaggero_m.glb 0
portatore $A/portatore_r.glb 0
guardia_mura $A/guardia_mura_r.glb 0
sanballat $A/sanballat_m.glb 0
ghesem $A/ghesem_m.glb 0
levita_cantore $A/levita_cantore_r.glb 0
costruttore $A/costruttore_r.glb 0
L
echo ALLDONE_CHARS
