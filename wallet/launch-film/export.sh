#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
bash build
python3 mix.py
input=(-f rawvideo -video_size 1920x1080 -pixel_format bgra -r 60 -i -)
work/render 7200 7201 | ffmpeg -y -v error "${input[@]}" -frames:v 1 -pix_fmt rgb24 output/Assert-Cover.png
for name in Assert-Explainer Assert-Launch; do
  unset SHORT
  frames=4320
  if [[ $name == Assert-Launch ]]; then export SHORT=1; frames=2400; fi
  work/render 0 "$frames" | ffmpeg -v error -xerror -y "${input[@]}" -i "work/$name.wav" -i "output/$name.en.srt" \
    -map 0:v -map 1:a -map 2:s -metadata title="${name/-/ }" -metadata:s:s:0 language=eng -disposition:s:0 0 \
    -vf 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p' -colorspace bt709 -color_trc bt709 -color_primaries bt709 \
    -c:v libx264 -preset fast -crf 16 -g 120 -threads 9 -c:s mov_text -af volume=-1.5dB -ar 48000 -b:a 256k -c:a aac -movflags +faststart "output/$name.mp4"
  echo "$name rendered"
done
