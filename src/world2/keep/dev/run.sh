#!/bin/zsh
# One look at the whole keep: screenshots, nav check, stats, contact sheets. run.sh views.json (dev only)
cd "$(dirname $0)/../../../.."; O=${OUT:-shots/jungle-north}; mkdir -p $O; V=${1:-$O/views.json}; find $O -name '*.png' -delete
node src/world2/keep/dev/shots.mjs $O "$(cat $V)" --eval "({ ...E.check(), stats: ${2:-null} })" > $O/log.txt 2>&1
O=$O python3 - <<'PY'
import re,json,os
O=os.environ['O']
t=open(O+'/log.txt').read(); m=re.search(r'eval: (.*)',t); print(t.split('eval:')[0][:900])
try:
    d=json.loads(m.group(1)); mp=d.pop('map',[]); open(O+'/map.txt','w').write('\n'.join(mp)); print(json.dumps(d))
except Exception as e: print('no json', m and m.group(1)[:400])
print((t.split(m.group(0))[1] if m else t)[:1500])
PY
cd $O; setopt nonomatch; rm -f s*.jpg; ls *.png | split -l 6 - .grp; i=0; for g in .grp*; do i=$((i+1)); magick montage $(cat $g) -tile 2x -geometry 960x540+2+2 s$i.jpg 2>/dev/null; cat $g | tr '\n' ' '; echo "-> s$i.jpg"; done; rm -f .grp*
