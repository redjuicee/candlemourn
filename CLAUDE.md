# Candlemourn: rules for anyone working in this repo

- Read `docs/DESIGN.md`, `docs/LORE.md`, `docs/ART.md` and `docs/ARCHITECTURE.md` (when present) first.
- The performance contract outranks every visual feature: 60 fps at 1080p on an RTX 3060-class laptop with 60 enemies; high tier under 300 draw calls, 1.5M triangles and 1 GB of GPU memory.
- No allocations inside `step()` or `frame()`: no array/object literals, closures, spreads, string building, `map/filter/forEach`, or `new`. Pool or preallocate.
- Three.js is pinned at 0.188.0. Check its API in `node_modules/three/src` or the docs of that version, never from memory. Materials and post in TSL. Everything must also work on the WebGL 2 fallback (so no compute-only features without a fallback).
- Guard shader maths: no `normalize` of a possible zero vector, no `pow`/`sqrt`/`log` of a negative, no division by a possible zero. Test browsers forgive these; real graphics cards draw black or nothing.
- Look at a picture of every visual change (`node bench/shot.mjs`). Numbers passing is not enough.
- Everything is original: no names, assets, UI or story beats from existing games. No third-party assets without a line in `ASSETS.md`.
- No personal details of the owner anywhere in the repo or its commits.
- TypeScript strict; `npm run typecheck` must pass before a commit.
