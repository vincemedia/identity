# Assert · Your identity. Your call.

The 72-second film follows the holder of a passport card from setup to a single status check and a change of phone. The 40-second cut focuses on the decision to share. Both use a 120 BPM instrumental, English narration and optional captions. The approach follows the [gameplay trailer production notes](https://github.com/vincemedia/cosmic-capital/blob/lanes/docs/gameplay-trailer.md). The artwork, recordings and edit are specific to Assert.

## Watch the films

- [72-second explainer](playback/Assert-Explainer.mp4) · [English captions](playback/Assert-Explainer.en.vtt)
- [40-second launch cut](playback/Assert-Launch.mp4) · [English captions](playback/Assert-Launch.en.vtt)
- [Cover artwork](playback/Assert-Cover.png)

The playback copies keep the 1080p60 picture, stereo audio and optional subtitles. After rendering, run `bash publish-copies.sh` to refresh them locally and `bash verify.sh playback` to check them.

## Scope of the demonstration

The Android app components were captured on an isolated emulator with the bundled specimen passport and staged states. The QR contains an inert example. The example issuer, approval and receipt illustrate the interface. No live service was involved. The white Clara Bennett card is the app’s example before setup. The blue card uses the specimen passport.

The film shows the issuer-backed path. Both phones use the same service. The issuer sees both wallet IDs and the card number. The other phone learns whether the card is on file and unpaused and can keep that answer. This does not establish a person’s age, prove who is holding the phone or check passport expiry. Reminders use the passport date. Restoring cards requires the encrypted identity file in addition to the 24 words.

## Rebuild on macOS

Use a Metal-capable Mac with Xcode command line tools, FFmpeg with libx264, and Python 3 with Pillow, NumPy, SciPy and SoundFile. From this directory run

```sh
bash export.sh
bash verify.sh
```

The export replaces both MP4s, English SRT and WebVTT tracks and the cover in the ignored output directory. The verification script decodes the video and audio, compares embedded captions against the SRT files and measures loudness. No emulator or network connection is needed to render.

- The shared 40-second edit and cover are in `edit.h`. The expanded story uses `extra.h` at 10–30 and 56–68 seconds.
- `plates.py` prepares display textures from Android captures, the mobile app’s Chillax typeface, its icon and its specimen assets. `render.mm` runs `light.metal` for the perspective, glass, light and security patterns.
- `script.json` and `explainer.json` contain narration timings and caption copy. The edited voice, score and interface sounds in `assets` were made using Sound. `mix.py` arranges them and ducks the score under speech. Changing the words also requires updating the voice recording.
- For a still, run `bash build` then `work/render 2640 2641 | ffmpeg -f rawvideo -pixel_format bgra -video_size 1920x1080 -i - -frames:v 1 work/decision.png`. Frame ranges have an exclusive end. Set `SHORT=1` for the shorter cut.
