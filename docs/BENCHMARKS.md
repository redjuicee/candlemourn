# Benchmarks

**No graphics card has run this game yet. The frame rate is not measured, on any card.**

## The test anyone can run

Open the public page with `?bench=heavy` (high tier) or `?bench=all` (low, medium, high in turn, about two minutes). Make the window full screen (F11), plug the laptop in, close other tabs, leave it alone, press **Copy result**.

It plays the same fight every time: 60 of the dead around the Mourner, a new one for each that falls, every skill fired from a script. Five seconds to settle, thirty measured. The inside of the picture is always drawn at the pixels of 1920x1080 (1280x720 on low), whatever the window; dynamic resolution then lowers that as in play, and the result says how far.

| Judged | Limit | How |
| --- | --- | --- |
| Work of a frame | 95% under 16.7 ms | the longer of main thread and GPU time. A 60 Hz screen rounds every interval to a refresh, so the interval says nothing about room |
| Frames shown on time | 95% | intervals under 17.7 ms: 16.7 and the wobble of a page's clock |
| Worst | none over 33 ms | every interval. On a 60 Hz screen one missed refresh is 33.3 ms and breaks it |
| Draw calls, triangles, GPU memory | under 300, 1.5 M, 1 GB | highest frame; memory is three.js's own count |

"Not a valid measurement" is neither a pass nor a fail: software rendering, a hidden tab, a screen under 60 Hz, not about 60 enemies, or fewer than six kinds of skill. **A pass on a faster card proves nothing about the target**, an RTX 3060 laptop, and the result says so. Rules: `src/engine/verdict.ts`, tested in `test/perf/verdict.test.ts`.

## On a development machine

```
npm ci && npx vite build
node bench/run.mjs --tier high       # the same fight and rules; also --tier medium|low, --webgl, --seconds 30
CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node bench/run.mjs   # with a real graphics card
node bench/warm.mjs                  # a whole run; fails if a pipeline, texture or target is made after loading
node bench/sweep.mjs --seeds 1,2     # 60 enemies in every room; fails if one breaks a budget
node bench/load.mjs --mbps 50        # download size, first paint, time until the game can start
node bench/strict.mjs                # undefined shader maths, must be 0
node bench/smoke.mjs                 # real mouse input and a resize
node bench/tris.mjs                  # what 40 s of the heavy fight draws in a wide window, the fallen included
node bench/strip.mjs /tmp/x/hit --n 12 --every 0.03   # a strip of pictures from one run, for looking at motion
DIST=/tmp/dbg node bench/alloc.mjs presentOnly 600   # who allocates; build with --minify false --outDir /tmp/dbg
```

Without `CHROME` the browser draws on the processor and frame times are neither valid nor judged. `run.mjs` also fails above 16 KB of garbage a frame from our own code. In the game: F3 or `?debug`. URL options: `tier`, `seed`, `scene=arena`, `webgl`, `scale=0.6` (fixed render scale), `bench`, `still`.

## Dynamic resolution

Steers to 12.5 ms of GPU time. An answer from the GPU comes frames late, so each carries the scale it was measured at and one from before the last change is thrown away. Without GPU times it can only try: one step up, watched for half a second, taken back at the first late frame, and the wait before the next try doubles from 6 s to 2 minutes. In the simulated card of `test/perf/drs.test.ts`, a load that jumps from 9 to 22 ms costs at most 5 late frames with a timer and 12 without, at 60, 120 and 144 Hz, and does not fall more than 0.04 below the scale that was needed.

Not known: laptops lower the graphics card's clock when it has little to do, which makes GPU times look long. Dynamic resolution may then draw smaller than it has to. Look at the scale in the first real result.

## Tier selection

The first start times a fixed shader (`gpuProbe`). The lines, 1.5 ms for high and 2.7 ms for medium, are **worked out from the shader's instruction count and not calibrated on real cards yet**; the sum is in `src/engine/quality.ts`. A tier that is late for ten seconds at its lowest render scale is remembered as too much for that card, and the next start takes the one below. To calibrate: put the probe's time (`__cm.probe` in the console, without `tier` in the address) beside a `?bench=all` result.

## Log

### 22 Dec 2026, shadows only where the moon falls

Counted, not timed: `bench/tris.mjs`, high tier, 2:1 window, 40 seconds of the heavy fight with 60 alive and the fallen. Before: 2.08 M triangles, 105 draw calls (what QA measured on a real card). Now: 0.85 M and 90; medium 0.71 M and 73. Shadows are drawn only for what can stand between a hole in the vault and its pool of light, with a quarter of the triangles; the fallen have none, use a coarser mesh, and at most 44 are drawn. The living always come first. Our own garbage while presenting went from 18 to 6 KB a frame.

### 22 Dec 2026, everything joined

**Software renderer, no graphics card: draw calls, triangles, memory and CPU cost only, frame rate not measured.** Headless Chromium 158 on 4 shared Xeon cores at 2.1 GHz with other work running, so CPU times are high and rough. Real art, 60 enemies alive.

| | low | medium | high | high, WebGL 2 |
| --- | --- | --- | --- | --- |
| Draw calls | 74 | 78 | 105 | 105 |
| Triangles, all passes | 0.75 M | 0.75 M | 1.09 M | 1.09 M |
| GPU memory at full internal size | 69 MB | 124 MB | 155 MB | not measured at full size |
| Main thread: step / present / draw | 0.11 / 0.58 / 8.9 ms | 0.14 / 0.60 / 3.7 ms | 0.17 / 0.57 / 9.9 ms | 0.12 / 0.48 / 2.9 ms |
| Garbage a frame, ours | 30 KB | 28 KB | 33 KB | 32 KB |
| Garbage a frame, three.js | 28 KB | 195 KB | 246 KB | 152 KB |

- **Fails:** garbage of our own is about twice the 16 KB limit. It is fractions boxed by the engine, not objects: `showBodies` in `src/fx` 7.8 KB, `present` in `main.ts` 3.0, `flame` in `src/fx` 2.4, the rest under 2 each, and about 8 KB in a step (the walking and thinking of the enemies). At 60 fps three.js makes several times more.
- The heaviest room of seed 1 with 60 enemies in it: 127 draw calls, 1.15 M triangles on high (29 places checked).
- Warm-up: a scripted run of 7717 steps through every skill, enemy, loot, lamp, a new level, a death, Osmer and the ending makes 0 pipelines, 0 shaders, 0 textures and 0 targets after loading, on WebGPU and WebGL 2. Before this day it made 6 pipelines, one the first time each kind of enemy came into view.
- `bench/strict.mjs`: 0 bad pixels in 39 shaders.
- Download: 17.7 MB in 18 files, of which 13.0 MB are the three texture files (`normal.ktx2` 6.7, `orm.ktx2` 5.5). First code 36 KB compressed instead of 474; the title and its candle stand after 0.5 to 0.6 s at both 50 and 10 Mbit/s. "Go in" came after 25 s and 32 s on this machine, most of it software drawing.

### 22 Dec 2026, milestone 1: engine base, stand-in art and stand-in fight

Hardware: none. SwiftShader on 4 shared Xeon cores at 2.1 GHz, headless Chromium 158, 480x270. **Fps not measured.** 61 characters on screen.

| Tier | Draw calls | Triangles | Step / present / draw on the main thread | GPU memory |
| --- | --- | --- | --- | --- |
| high | 101 | 0.43 M | 0.1 / 0.2 / 8 ms | 132 MB at 1080p |
| medium | about 70 | 0.29 M | same / same / lower | not measured at 1080p |
| low | 70 | 0.29 M | 0.03 / 0.1 / 3.2 ms | 18 MB at 270p |

Three.js itself creates 150 to 290 KB of short-lived objects per drawn frame (per-object bookkeeping, spread thinly). That is library code; fewer draws and passes lower it.
