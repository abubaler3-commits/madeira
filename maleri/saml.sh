#!/bin/bash
# Render the film in four parts at once, join them and lay in the recitation.  MAL_DATA=folder TUR=its folder of enlarged stretches ORD=word tracks (ordkort.py track) GANG=pace (jaevn.py gang) RIFE=network (mellem.py) PY=python saml.sh OUT.mp4 WORKDIR
set -e; H=$(cd "$(dirname "$0")" && pwd); OUT=$1; D=$2; PY=${PY:-python3}; mkdir -p "$D"; rm -f "$D"/d?.mp4
C=(0 26 52 78 104.0416667); for i in 0 1 2 3; do OMP_NUM_THREADS=1 $PY "$H/tur.py" part "$D/d$i.mp4" ${C[$i]} ${C[$((i+1))]} & P[$i]=$!; done; for p in "${P[@]}"; do wait $p; done
for i in 0 1 2 3; do echo "file '$D/d$i.mp4'"; done > "$D/l.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$D/l.txt" -i "$H/../audio/noor.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart "$OUT"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration -show_entries format=size,duration -of compact "$OUT"
