// Out of what take.mjs took and the skies of skies.mjs: for every place one small file with the light round it, ready for the graphics card (src/engine/around.ts has the other half).
//   node tools/around/bake.mjs TAKEN [--only abbey] [--look DIR] [--out public/assets/around]
// 1. The game's six pictures, in units of the night light, with a sky wherever they are empty. 2. The sky's total is set so that floors, and the two sides of a wall that one sees, get the
// night light they had (`WAS`): what a place looks like to somebody who squints does not change. 3. Lambert's share as nine numbers a colour. 4. What a surface of five roughnesses mirrors
// (GGX), on an octahedron unfolded into a square. 5. Packed: brightness as a logarithm between the darkest and the brightest of its step, two bytes of colour, each as the difference to its neighbour, deflated.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { PLACES } from './places.mjs'; import { SKIES } from './skies.mjs';
import { EDGE, STEPS, WIDE, dirOf, faceDirs, harmonics, irradiance, packed, roughOf, was } from '../../src/engine/aroundsums.ts';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, taken = a[0], only = opt('only', '').split(',').filter(Boolean), out = opt('out', 'public/assets/around'), look = opt('look', '');
fs.mkdirSync(out, { recursive: true }); if (look) fs.mkdirSync(look, { recursive: true });
const S = 64, { dirs, solid } = faceDirs(S), M = dirs.length / 3;
const half = (h) => { const e = (h >> 10) & 31, m = h & 1023; return (h & 0x8000 ? -1 : 1) * (e === 0 ? m * 2 ** -24 : e === 31 ? 65504 : 2 ** (e - 15) * (1 + m / 1024)); };
let all = 0;
for (const [place, states] of Object.entries(PLACES)) {
  if (only.length && !only.includes(place)) continue; const parts = [];
  for (const s of states) {
    const { N, night, tint } = JSON.parse(fs.readFileSync(`${taken}/${place}-${s.state}.json`)), raw = fs.readFileSync(`${taken}/${place}-${s.state}.bin`), px = new Uint16Array(raw.buffer, raw.byteOffset, raw.length / 2), k = N / S, sky = SKIES[s.sky], L = new Float64Array(M * 3), there = new Float64Array(M), up = new Float64Array(M * 3), d = [0, 0, 0];
    let floor = [0, 0, 0], floors = 0;
    for (let i = 0; i < M; i++) {
      const f = Math.floor(i / (S * S)), x = i % S, y = Math.floor(i / S) % S; let n = 0; const c = [0, 0, 0];
      for (let b = 0; b < k; b++) for (let q = 0; q < k; q++) { const o = ((f * N + y * k + b) * N + x * k + q) * 4; if (half(px[o + 3]) > 0) { n++; for (let j = 0; j < 3; j++) c[j] += Math.max(0, Math.min(40, half(px[o + j]))); } }
      there[i] = n / (k * k); for (let j = 0; j < 3; j++) L[i * 3 + j] = c[j] / (k * k) / (night * tint[j]) * Math.PI;
      if (dirs[i * 3 + 1] < -0.4 && n) { floors += solid[i]; for (let j = 0; j < 3; j++) floor[j] += L[i * 3 + j] * solid[i]; }
    }
    floor = floors > 0.5 ? floor.map((v) => v / floors) : was(0, -1, 0).map((v) => v * 2);
    // The sky, in units of the old night light looking up; and under the edge of the world, where nothing is drawn, more of the floor, darker.
    const old = was(0, 1, 0);
    for (let i = 0; i < M; i++) { for (let j = 0; j < 3; j++) d[j] = dirs[i * 3 + j]; const c = d[1] > 0 ? sky(d) : floor.map((v, j) => v / old[j] * 0.5), t = 1 - there[i]; for (let j = 0; j < 3; j++) up[i * 3 + j] = c[j] * old[j] * t; }
    // The sky is brighter to the right of the camera and in front of it, as the night always was: that parts the two sides of a wall. How much of each, and how much of the sky as it is, is what the three sides ask for.
    const lobe = (x, y, z) => { const l = Math.hypot(x, y, z), o = new Float64Array(M); for (let i = 0; i < M; i++) { const q = Math.max(0, (dirs[i * 3] * x + dirs[i * 3 + 1] * y + dirs[i * 3 + 2] * z) / l); o[i] = dirs[i * 3 + 1] > 0 ? q * q : 0; } return o; }, right = lobe(0.9, 0.35, 0.05), front = lobe(0.05, 0.35, 0.9);
    const E = (get, n) => { let e = 0; for (let i = 0; i < M; i++) { const c = dirs[i * 3] * n[0] + dirs[i * 3 + 1] * n[1] + dirs[i * 3 + 2] * n[2]; if (c > 0) e += get(i) * c * solid[i]; } return e / Math.PI; };
    const sides = [[0, 1, 0], [1, 0, 0], [0, 0, 1]], said = [];
    for (let j = 0; j < 3; j++) {
      const A = sides.map((n) => [E((i) => up[i * 3 + j], n), E((i) => right[i] * up[i * 3 + j], n), E((i) => front[i] * up[i * 3 + j], n)]), goal = sides.map((n) => was(...n)[j]), have = sides.map((n) => E((i) => L[i * 3 + j], n)), x = [1, 0, 0];
      // By turns, each never under nought (the sky itself never under a third of what the floor asks).
      for (let t = 0; t < 400; t++) for (let q = 0; q < 3; q++) { let num = 0, den = 1e-9; for (let r = 0; r < 3; r++) { const w = r === 0 ? 3 : 1, rest = goal[r] - have[r] - A[r].reduce((s, v, u) => s + (u === q ? 0 : v * x[u]), 0); num += w * A[r][q] * rest; den += w * A[r][q] * A[r][q]; } x[q] = Math.max(q ? 0 : 0.3, num / den); }
      for (let i = 0; i < M; i++) L[i * 3 + j] += up[i * 3 + j] * (x[0] + right[i] * x[1] + front[i] * x[2]);
      said.push(x.map((v) => +v.toFixed(2)));
    }
    // Nothing brighter than twelve times what is brightest on average: a single hot point would sparkle in everything.
    const mean = [0, 1, 2].map((j) => { let m = 0; for (let i = 0; i < M; i++) m += L[i * 3 + j] * solid[i]; return m / (4 * Math.PI); }); for (let i = 0; i < M * 3; i++) L[i] = Math.min(L[i], mean[i % 3] * 14);
    const sh = harmonics(dirs, solid, L), e = (n) => irradiance(sh, ...n).map((v) => +v.toFixed(3)).join(' '), w = (n) => was(...n).map((v) => v.toFixed(3)).join(' ');
    // Five roughnesses. The first is nearly a mirror and only averages what falls into its texel.
    const steps = []; for (let l = 0; l < STEPS; l++) {
      const W = WIDE >> l, px3 = new Float64Array(W * W * 3), r = roughOf(l), al = r * r, al2 = al * al;
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 3;
        if (l === 0) { for (let b = 0; b < 3; b++) for (let q = 0; q < 3; q++) { const n = dirOf((x + (q + 0.5) / 3) / W, (y + (b + 0.5) / 3) / W); for (let j = 0; j < 3; j++) px3[o + j] += near(n, L, j) / 9; } continue; }
        const n = dirOf((x + 0.5) / W, (y + 0.5) / W); let sum = 0;
        for (let i = 0; i < M; i++) { const nl = dirs[i * 3] * n[0] + dirs[i * 3 + 1] * n[1] + dirs[i * 3 + 2] * n[2]; if (nl <= 0) continue; const nh2 = (nl + 1) / 2, q = nh2 * (al2 - 1) + 1, g = (al2 / (q * q)) * nl * solid[i]; sum += g; for (let j = 0; j < 3; j++) px3[o + j] += L[i * 3 + j] * g; }
        for (let j = 0; j < 3; j++) px3[o + j] /= sum;
      }
      steps.push(px3);
    }
    parts.push(packed(sh, steps)); console.log(place, s.state, 'sky, right, front by colour', JSON.stringify(said)); for (const [name, n] of [['up', [0, 1, 0]], ['+x', [1, 0, 0]], ['+z', [0, 0, 1]], ['-x', [-1, 0, 0]], ['-z', [0, 0, -1]], ['down', [0, -1, 0]]]) console.log(`   ${name.padEnd(5)} was ${w(n)}   is ${e(n)}`);
    if (look) fs.writeFileSync(`${look}/${place}-${s.state}.json`, JSON.stringify({ S, L: Array.from(L, (v) => +v.toFixed(4)), steps: steps.map((p) => Array.from(p, (v) => +v.toFixed(4))) }));
  }
  const head = Buffer.from([0x43, 0x4d, 0x41, parts.length]), file = zlib.gzipSync(Buffer.concat([head, ...parts]), { level: 9 }); fs.writeFileSync(path.join(out, `${place}.bin`), file); all += file.length; console.log(place, `${(file.length / 1024).toFixed(1)} KB`);
}
console.log(`all ${(all / 1024).toFixed(0)} KB`);
/** The pixel of the six pictures that lies in a direction, blended over four within its picture. */
function near(d, L, j) {
  const ax = Math.abs(d[0]), ay = Math.abs(d[1]), az = Math.abs(d[2]); let f, u, v, m;
  if (ax >= ay && ax >= az) { m = ax; f = d[0] > 0 ? 0 : 1; u = d[0] > 0 ? d[2] : -d[2]; v = d[1]; } else if (ay >= az) { m = ay; f = d[1] > 0 ? 2 : 3; u = d[1] > 0 ? d[0] : d[0]; v = d[1] > 0 ? d[2] : -d[2]; if (d[1] > 0) u = d[0] * 1; } else { m = az; f = d[2] > 0 ? 4 : 5; u = d[2] > 0 ? -d[0] : d[0]; v = d[1]; }
  // Which way a picture's right side lies is what faceDirs says; both are held against each other in test/engine/around.test.ts.
  const X = Math.max(0, Math.min(S - 1.001, ((u / m) * 0.5 + 0.5) * S - 0.5)), Y = Math.max(0, Math.min(S - 1.001, (0.5 - (v / m) * 0.5) * S - 0.5)), x = X | 0, y = Y | 0, p = X - x, q = Y - y, at = (a, b) => L[((f * S + y + b) * S + x + a) * 3 + j];
  return (at(0, 0) * (1 - p) + at(1, 0) * p) * (1 - q) + (at(0, 1) * (1 - p) + at(1, 1) * p) * q;
}
