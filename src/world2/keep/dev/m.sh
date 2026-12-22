#!/bin/zsh
# contact sheet: m.sh out.jpg a.png b.png ... (dev only)
o=$1; shift; magick montage "$@" -tile 2x -geometry 960x540+2+2 $o 2>/dev/null; true
