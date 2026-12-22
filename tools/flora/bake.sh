S=$1; O=.; cd $S; uv run -q --with pillow --with numpy --with scipy python -I py/bake.py $S x > atlas.json && cwebp -quiet -q 84 -alpha_q 80 -exact atlas_a.png -o $O/public/tex/flora/leaf_a.webp & 
wait; cd $S; cwebp -quiet -q 78 -alpha_q 50 -exact atlas_n.png -o $O/public/tex/flora/leaf_n.webp
python3 - <<'P'
import json;d=json.load(open('atlas.json'))
open('src/world2/flora/atlas.js','w').write("// Leaf atlas map, written by the bake (docs/CREDITS.md lists the sources). rect = [u, v, width, height], base of every leaf at the bottom centre. MEAN = average linear colour. MIP = alpha scale that keeps coverage constant per mip.\nexport const RECT = "+json.dumps(d['rects']).replace('"','')+";\nexport const MEAN = "+json.dumps(d['means']).replace('"','')+";\nexport const MIP = "+json.dumps(d['scale'])+";\n")
P
