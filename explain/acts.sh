#!/bin/bash
# acts.sh OUT name t1,t2,.. t3,t4,.. t5,.. : checks one scene with up to three browsers at once, sheet in OUT/z.jpg
cd "$(dirname "$0")"; O=$1; N=$2; shift 2; rm -rf "$O"; mkdir -p "$O"; for g in "$@"; do node act.js "$O" "$N" "$g" & done; wait
cd "$O" && ls t*.png | sort -V | sed 's/^/file /' > l.txt && n=$(wc -l < l.txt) && ffmpeg -v error -y -f concat -i l.txt -vf "crop=1080:1240:0:0,scale=540:-1,tile=4x$(( (n+3)/4 ))" -frames:v 1 -q:v 2 z.jpg; ls -la z.jpg
