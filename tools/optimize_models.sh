#!/usr/bin/env bash
# Riduce i modelli Poly Haven scaricati (assets/models/<id>/) a un unico .glb leggero per il browser:
# texture ridimensionate e ricompresse, triangoli semplificati. Poi elimina le cartelle originali.
# Richiede: python3 + Pillow, node (npx @gltf-transform/cli@4).
set -euo pipefail
cd "$(dirname "$0")/../assets/models"

# id  rapporto-semplificazione  errore  lato-texture
MODELS="
namaqualand_boulder_02 0.025 0.02 1024
namaqualand_boulder_03 0.035 0.02 1024
namaqualand_boulder_05 0.025 0.02 1024
wild_rooibos_bush 0.3 0.01 512
wicker_basket_02 0.2 0.005 512
wooden_bowl_01 0.12 0.005 512
food_pomegranate_01 0.12 0.005 256
wooden_stool_02 0.2 0.005 512
wooden_table_02 1 0.0001 512
"
GT="${GT:-npx -y @gltf-transform/cli@4}"
echo "$MODELS" | while read -r id ratio err size; do
  [ -z "$id" ] && continue
  [ -d "$id" ] || continue
  python3 - "$id" "$size" <<'PY'
import sys, glob
from PIL import Image
d, s = sys.argv[1], int(sys.argv[2])
for f in glob.glob(f"{d}/textures/*.jpg"):
    im = Image.open(f).convert("RGB")
    if im.size[0] > s:
        im = im.resize((s, s), Image.LANCZOS)
    im.save(f, "JPEG", quality=80, optimize=True)
PY
  $GT optimize "$id/${id}_1k.gltf" "$id.glb" --compress false --texture-compress false \
      --simplify-ratio "$ratio" --simplify-error "$err" --instance false >/dev/null
  rm -rf "$id"
  echo "$id.glb $(du -k "$id.glb" | cut -f1) KB"
done
