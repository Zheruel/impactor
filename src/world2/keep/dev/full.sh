#!/bin/zsh
# full.mjs plus contact sheets f1.jpg, f2.jpg (dev only)
cd "$(dirname $0)/../../../.."; O=shots/jungle-north; node src/world2/keep/dev/full.mjs $O/full > $O/full.txt 2>&1; grep -v "^\[\|^$" $O/full.txt | cut -c1-420 | head -${1:-60}
cd $O/full; magick montage gate.png jaws.png jaws2.png mouth.png jawsback.png hall.png -tile 2x -geometry 960x540+2+2 ../f1.jpg 2>/dev/null &
magick montage breach.png vault.png meat.png south.png bridge.png west.png crater.png craterback.png -tile 2x -geometry 960x540+2+2 ../f2.jpg 2>/dev/null & wait
