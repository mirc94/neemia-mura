#!/bin/sh
# comprime un personaggio fatto in Blender nei quattro file del gioco:
#   characters_hd/<id>_anim.glb (PC, texture 1024), characters/<id>_anim.glb (telefono, 512),
#   characters/<id>.glb (statico, 512), characters/<id>_lo.glb (lontano: ~6.000 triangoli, 256)
# uso: comprimi.sh <id> <animato.glb> <statico.glb> <cartella assets>
ID=$1;A=$2;S=$3;D=$4;O="--flatten false --join false --instance false --compress meshopt --texture-compress webp"
gltf-transform optimize "$A" "$D/characters_hd/${ID}_anim.glb" $O --texture-size 1024 --simplify false
gltf-transform optimize "$A" "$D/characters/${ID}_anim.glb" $O --texture-size 512 --simplify false
gltf-transform optimize "$S" "$D/characters/${ID}.glb" $O --texture-size 512 --simplify false
gltf-transform optimize "$S" "$D/characters/${ID}_lo.glb" $O --texture-size 256 --simplify-ratio 0.08 --simplify-error 0.01
