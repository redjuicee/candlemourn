# Benchmarks

`node bench/run.mjs` plays the same scripted heavy fight every time (60 enemies around the Mourner, every skill fired as it comes up) and fails when the performance contract is missed.

| Judged | Limit |
| --- | --- |
| Frame time | 95% of frames under 16.7 ms, none over 33 ms (only on a real graphics card) |
| Main thread | 95% under 8 ms (only on a real graphics card) |
| Draw calls, triangles, GPU memory | under 300, 1.5 M, 1 GB |
| Garbage from our own code per frame | under 16 KB; what is left is the engine boxing numbers, not objects |

## Running it

```
npm ci && npx vite build
node bench/run.mjs --tier high            # also --tier medium|low, --webgl, --seconds 30
CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node bench/run.mjs   # the real thing, on a computer with a graphics card
```

Without `CHROME` it uses a headless browser that draws on the processor. Frame times from that are **not** a measurement of anything a player would see, and the script says so and does not judge them.

Other tools: `bench/shot.mjs` (pictures), `bench/smoke.mjs` (real mouse input, resize), `bench/strict.mjs` (undefined shader maths, must be 0), `bench/alloc.mjs` (who allocates). In the game: F3 or `?debug`. URL options: `tier`, `seed`, `scene=arena`, `webgl`, `scale=0.6` (fixed render scale), `bench`, `still`.

## Tier selection

The first start times a fixed fill-heavy shader at 1280x720 (`gpuProbe`). Thresholds in `engine/quality.ts` are **guesses, not yet calibrated on real cards**.

## Log

### 22 Dec 2026, milestone 1: engine base, stand-in art and stand-in fight

Hardware: none. SwiftShader on 4 shared Xeon cores at 2.1 GHz, headless Chromium 158, 480x270. **Fps not measured.** 61 characters on screen.

| Tier | Draw calls | Triangles | Step / present / draw on the main thread | GPU memory |
| --- | --- | --- | --- | --- |
| high | 101 | 0.43 M | 0.1 / 0.2 / 8 ms | 132 MB at 1080p |
| medium | about 70 | 0.29 M | same / same / lower | not measured at 1080p |
| low | 70 | 0.29 M | 0.03 / 0.1 / 3.2 ms | 18 MB at 270p |

Three.js itself creates 150 to 290 KB of short-lived objects per drawn frame (per-object bookkeeping, spread thinly). That is library code; fewer draws and passes lower it.
