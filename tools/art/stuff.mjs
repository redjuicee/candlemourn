// The six tiles of src/engine/stuff.ts as they are, for whoever draws a body without the game (portraits_hi.py), or as a picture to look at.
//   node tools/art/stuff.mjs OUT.bin        node tools/art/stuff.mjs OUT.png   (above lit from the left, below how light; right to left as in Stuff)
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { make, SIDE, TILES, STEEP } from '../../src/engine/stuff.ts';
const t0 = performance.now(), d = make(), out = process.argv[2]; console.log(`${(performance.now() - t0).toFixed(0)} ms`);
if (!out.endsWith('.png')) fs.writeFileSync(out, d);
else {
  const w = SIDE * TILES, im = Buffer.alloc(w * SIDE * 2);
  for (let l = 0; l < TILES; l++) for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const o = (l * SIDE * SIDE + y * SIDE + x) * 4, sx = (d[o] / 127.5 - 1) * STEEP, sy = (d[o + 1] / 127.5 - 1) * STEEP, k = 1 / Math.hypot(sx, sy, 1);
    im[y * w + l * SIDE + x] = Math.max(0, Math.min(255, (-sx * 0.7 - sy * 0.35 + 0.6) * k * 190)); im[(y + SIDE) * w + l * SIDE + x] = d[o + 2];
  }
  execFileSync('convert', ['-size', `${w}x${SIDE * 2}`, '-depth', '8', 'gray:-', out], { input: im });
}
