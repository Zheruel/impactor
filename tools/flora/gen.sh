#!/bin/sh
# Makes missing source pictures with the gemini-image skill.  tools/flora/gen.sh [work folder] name...   (bark, carpet, meat, lava, fall are opaque; twig, web are keyed on green; the rest on magenta)
set -e; P=$(cd "$(dirname "$0")/prompts" && pwd); S=$1; shift; mkdir -p "$S/gen" "$S/empty"; S=$(cd "$S" && pwd); cd "$S/empty" # an empty folder: the script takes any picture in the cwd for its result
for k in "$@"; do [ -s "$S/gen/$k.png" ] || echo "$k"; done | xargs -P 4 -I{} sh -c 'G=~/.claude/skills/gemini-image/gen_image.sh; case {} in bark|carpet|meat|lava|fall) $G "$1/gen/{}.png" "$2/{}.txt";; twig|web) TRANSPARENT=1 $G "$1/gen/{}.png" "$2/{}.txt";; *) TRANSPARENT=1 KEY=magenta $G "$1/gen/{}.png" "$2/{}.txt";; esac' _ "$S" "$P"
