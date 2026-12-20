# Bao welcome loop

From the repository root with the web dependencies, Chrome, C++17 and FFmpeg installed, run the following. On Windows use target/wave.exe for the executable. Only the WebM is required at runtime.

```sh
mkdir -p target
c++ -O2 tools/bao-motion/wave.cpp -o target/wave
./target/wave
node tools/bao-motion/render.cjs
ffmpeg -y -framerate 30 -i target/baof%d.png -frames:v 90 -vf scale=384:384 -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 -b:v 0 -crf 24 -threads 4 -speed 4 apps/web/public/bao-assets/bao-wave.webm
```

The C++ motion track drives a canvas wrist joint. Mask coordinates refer to the 512px 01-wave sticker.
