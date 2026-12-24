#!/bin/sh
# rifà le fiamme del gioco: simulazione (fuoco.c) e atlanti per PC (assets/fuoco_hd) e telefono (assets/fuoco)
set -e;D=$(cd "$(dirname "$0")/../.." && pwd);gcc -O3 -march=native -ffast-math -o /tmp/fuoco "$D/tools/fuoco/fuoco.c" -lm
mkdir -p "$D/assets/fuoco" "$D/assets/fuoco_hd"
THR=.5 DEC=.70 RAD=1.6 BUO=.9 /tmp/fuoco torcia 32 60 128 256 /tmp/f_torcia.raw 2>/dev/null
THR=.5 DEC=.72 BUO=.8 /tmp/fuoco braciere 32 60 192 192 /tmp/f_braciere.raw 2>/dev/null
A="$D/tools/fuoco/atlante.py"
python3 "$A" /tmp/f_torcia.raw 128 256 32 8 "$D/assets/fuoco_hd/torcia.jpg";python3 "$A" /tmp/f_torcia.raw 128 256 32 8 "$D/assets/fuoco/torcia.jpg" .5
python3 "$A" /tmp/f_braciere.raw 192 192 32 8 "$D/assets/fuoco_hd/braciere.jpg";python3 "$A" /tmp/f_braciere.raw 192 192 32 8 "$D/assets/fuoco/braciere.jpg" .5
