#!/bin/bash
# Join the Blender frames (NNNNN.png), the typography layer (u_NNNNN.png from app-reel/scripts/ui-frames.ts)
# and the soundtrack into the Reel.   assemble.sh FRAMES_DIR UI_DIR OUT.mp4 [FPS] [CRF]
set -e
F=$1; U=$2; O=$3; FPS=${4:-30}; CRF=${5:-18}
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
ffmpeg -v error -y -framerate $FPS -i "$F/%05d.png" -framerate $FPS -i "$U/u_%05d.png" -i "$ROOT/audio/noor.wav" \
  -filter_complex "[0]scale=1080:1920:flags=lanczos[b];[1]scale=1080:1920[u];[b][u]overlay=format=auto,fade=t=in:d=0.6,fade=t=out:st=61.47:d=0.8,format=yuv420p[v]" \
  -map "[v]" -map 2:a -c:v libx264 -preset medium -crf $CRF -c:a aac -b:a 256k -shortest -movflags +faststart "$O"
