#!/bin/bash
cd /home/claude/nb; U=/mnt/user-data/uploads
tris(){ python3 /home/claude/hd/tris.py $1; }
ao(){ [ -f ao/$2.png ] || { node decomp.mjs "$1" /tmp/np_src.glb >/dev/null && timeout 2400 python3 aobake.py /tmp/np_src.glb ao/$2.png 2048 24; } 2>&1 | grep -E "^ao" ; python3 -c "import cv2;a=cv2.imread('ao/$2.png');cv2.imwrite('ao/$2_1k.png',cv2.resize(a,(1024,1024),interpolation=cv2.INTER_AREA));cv2.imwrite('ao/$2_512.png',cv2.resize(a,(512,512),interpolation=cv2.INTER_AREA))"; }
fin(){ node apply.mjs $1 - $2 /tmp/np_a.glb 1 >/dev/null && gltf-transform optimize /tmp/np_a.glb $3 --no-simplify --texture-compress webp --texture-size $4 --compress meshopt >/dev/null 2>&1; echo "  $3 $(stat -c%s $3)"; }
mk(){ # mk <src> <out_intermedio> <target> <align>
 gltf-transform weld $1 /tmp/np_w.glb >/dev/null 2>&1; t=$(tris /tmp/np_w.glb); r=$(python3 -c "print(min(1,$3/$t))")
 gltf-transform simplify /tmp/np_w.glb $2 --ratio $r --error 0.006 >/dev/null 2>&1
 t2=$(tris $2); if [ $t2 -gt $(($3*3/2)) ]; then node sloppy.mjs /tmp/np_w.glb $2 $3 >/dev/null 2>&1; fi
 if [ "$4" = 1 ]; then node align.mjs $2 /tmp/np_al.glb 1 >/dev/null; mv /tmp/np_al.glb $2; fi; echo "  tri $(tris $2)"; }
while read src id tlo txlo thi txhi al; do
 [ -f out/props_hd/$id.glb ] && continue; echo "== $id"; ao "$U/$src" $id
 mk "$U/$src" /tmp/np_lo.glb $tlo $al; fin /tmp/np_lo.glb ao/${id}_$([ $txlo = 512 ] && echo 512 || echo 1k).png out/props/$id.glb $txlo
 mk "$U/$src" /tmp/np_hi.glb $thi $al; fin /tmp/np_hi.glb ao/$id.png out/props_hd/$id.glb $txhi
done <<L
Cumuli_di_macerie.glb cumuli_macerie 16000 1024 50000 2048 0
Conci_di_pietra.glb conci_pietra 12000 1024 40000 2048 0
colonna_persiana.glb colonna_persiana 16000 1024 50000 2048 0
arco_e_faretra.glb arco_faretra 8000 512 25000 1024 0
lancia.glb lancia 4000 512 15000 1024 1
Travi_bruciate.glb travi_bruciate 12000 1024 40000 2048 0
trono_del_re.glb trono_re 16000 1024 50000 2048 0
scudo_rotondo.glb scudo_rotondo 6000 512 20000 1024 0
ffb8f0a8-Battenti_porta_dei_pesci.glb battenti_porta_pesci 16000 1024 50000 2048 0
20fc30b8-impalcature_di_legno.glb impalcature 14000 1024 45000 2048 0
f17f24fa-cesta_per_le_macerie.glb cesta_macerie 8000 512 25000 1024 0
09684d71-corno_di_montone.glb corno_montone 6000 512 20000 1024 1
e8117769-spada_con_fodero.glb spada_fodero 6000 512 20000 1024 1
e5c34107-scala_a_pioli.glb scala_pioli 6000 512 20000 1024 1
3fd93dac-maglio_scalpello_cazzuola.glb attrezzi_muratore 8000 512 25000 1024 0
9c0b2d72-rotoli_dall_archivio.glb rotoli_archivio 10000 1024 35000 2048 0
29cf8e3e-rotolo_col_sigillo_del_re.glb rotolo_sigillo 6000 512 20000 1024 0
L
# personaggi statici: telefono (alto 20.000 + lontano 5.000), PC (90.000 + lontano = telefono alto)
for p in "Uomo_con_corno.glb suonatore_corno" "Giudei_poveri.glb giudei_poveri"; do set -- $p; id=$2; echo "== $id"; ao "$U/$1" $id
 mk "$U/$1" /tmp/np_lo.glb 20000 0; fin /tmp/np_lo.glb ao/${id}_1k.png out/characters/$id.glb 1024
 mk "$U/$1" /tmp/np_lo2.glb 5000 0; fin /tmp/np_lo2.glb ao/${id}_512.png out/characters/${id}_lo.glb 512
 mk "$U/$1" /tmp/np_hi.glb 90000 0; fin /tmp/np_hi.glb ao/$id.png out/characters_hd/$id.glb 2048; cp out/characters/$id.glb out/characters_hd/${id}_lo.glb
done
echo ALLDONE_PROPS
