#!/bin/bash
# Make smaller local playback copies for the repository. No upload step.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p playback
for name in Assert-Explainer Assert-Launch; do
  ffmpeg -y -v error -xerror -i "output/$name.mp4" -map 0:v -map 0:a -map 0:s \
    -c:v libx264 -preset veryfast -crf 21 -maxrate 4800k -bufsize 7500k -g 120 \
    -pix_fmt yuv420p -c:a copy -c:s copy -movflags +faststart "playback/$name.mp4"
  cp "output/$name.en.srt" "output/$name.en.vtt" playback/
done
cp output/Assert-Cover.png playback/
