#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
folder=${1:-output}
for name in Assert-Explainer Assert-Launch; do
  film="$folder/$name.mp4"
  echo "$name"
  ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration,nb_frames,channels -of compact "$film"
  ffmpeg -v error -xerror -i "$film" -map 0:v -map 0:a -f null -
  ffmpeg -v error -i "$film" -map 0:s:0 -f srt - | diff -wB "$folder/$name.en.srt" -
  ffmpeg -hide_banner -i "$film" -vn -af ebur128=peak=true -f null - 2>&1 | tail -15
done
