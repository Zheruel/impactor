#!/bin/sh
# Builds public/tex/flora/*.webp and src/world2/flora/atlas.js from the cutouts in <work>/gen.  tools/flora/bake.sh [work folder, default flora-work]
set -e; cd "$(dirname "$0")/../.."; O=$PWD; S=$(cd "${1:-flora-work}" && pwd); T=$O/public/tex/flora; PY="uv run -q --with pillow --with numpy --with scipy python -I"
$PY tools/flora/bake.py "$S" > "$S/atlas.json" & A=$!; $PY tools/flora/tile.py "$S" & B=$!; wait $A; wait $B; cd "$S"
cwebp -quiet -q 82 -alpha_q 80 -exact atlas_a.png -o "$T/leaf_a.webp" & cwebp -quiet -q 74 -alpha_q 45 -exact atlas_n.png -o "$T/leaf_n.webp" &
for k in bark carpet meat; do cwebp -quiet -q 80 ${k}_a.png -o "$T/${k}_a.webp" & cwebp -quiet -q 78 ${k}_n.png -o "$T/${k}_n.webp" & done; [ -s "$T/fall.webp" ] || cwebp -quiet -q 80 fall.png -o "$T/fall.webp"; [ -s "$T/lava.webp" ] || cwebp -quiet -q 84 lava.png -o "$T/lava.webp"; wait
python3 - "$S/atlas.json" "$O/src/world2/flora/atlas.js" <<'P'
import json,sys;d=json.load(open(sys.argv[1])); j=lambda k:json.dumps(d[k]).replace('"','')
open(sys.argv[2],'w').write("// Leaf atlas map, written by tools/flora/bake.sh (docs/CREDITS.md lists the sources). rect = [u, v, width, height], base of every leaf at the bottom centre. SIZE = pixels. MEAN = average linear colour. MIP = alpha scale that keeps coverage constant per mip.\nexport const SIZE = [2048, 3072];\nexport const RECT = "+j('rects')+";\nexport const MEAN = "+j('means')+";\nexport const MIP = "+j('scale')+";\n")
P
ls -l "$T"
