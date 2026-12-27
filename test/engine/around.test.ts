// The light of the surroundings: that its sums are right, that no surface gives back more than it gets, and that every place still adds up to the night it had.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import zlib from 'node:zlib';
import { Around, fileAround, placeAround } from '../../src/engine/around.ts';
import { blend, dirOf, EDGE, faceDirs, harmonics, irradiance, packed, placeOf, seenAt, shares, STEPS, TEXELS, unpacked, was, WIDE } from '../../src/engine/aroundsums.ts';
import { filesBehind, filesFor } from '../../src/engine/files.ts';
import { LightFlag, LightGrid } from '../../src/engine/lights.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { AREA_KEYS } from '../../src/game/ids.ts';

/** The sum that `shares` stands for: GGX with Smith's shadowing, over the directions its normals favour. */
function truly(rough: number, facing: number): [number, number] {
  const a = rough * rough, V = [Math.sqrt(1 - facing * facing), facing], N = 6000; let x = 0, y = 0;
  for (let i = 0; i < N; i++) {
    let b = i, r = 0; for (let k = 0.5; b; b >>= 1, k /= 2) if (b & 1) r += k;
    const u = (i + 0.5) / N, c = Math.sqrt((1 - r) / (1 + (a * a - 1) * r)), s = Math.sqrt(1 - c * c), H = [s * Math.cos(u * 2 * Math.PI), c], vh = V[0]! * H[0]! + V[1]! * H[1]!, l = 2 * vh * H[1]! - V[1]!;
    if (l <= 0 || vh <= 0) continue;
    const g = (2 * l) / (l * Math.sqrt(a * a + (1 - a * a) * facing * facing) + facing * Math.sqrt(a * a + (1 - a * a) * l * l)) * facing * vh / (H[1]! * facing), f = (1 - vh) ** 5; x += g * (1 - f) / N; y += g * f / N;
  }
  return [x, y];
}
/** What comes back of light that is 1 all round, as shine.ts and three.js add it up: one bounce, more bounces, and what is left for the paint. */
function back(rough: number, facing: number, f0: number, paint: number) {
  const [x, y] = shares(rough, facing), once = f0 * x + y, ess = x + y, avg = f0 + (1 - f0) / 21, more = once * avg / (1 - (1 - ess) * avg) * (1 - ess), shine = once + more;
  return { shine, all: shine + paint * (1 - shine) };
}

test('the short sum for what a surface mirrors is the long one, to a few hundredths', () => {
  let worst = 0; for (const r of [0.12, 0.25, 0.4, 0.6, 0.8, 1]) for (const c of [0.2, 0.35, 0.5, 0.8, 1]) { const [x, y] = shares(r, c), [X, Y] = truly(r, c); for (const f0 of [0.04, 0.5, 1]) worst = Math.max(worst, Math.abs(f0 * x + y - f0 * X - Y)); }
  assert.ok(worst < 0.075, `off by ${worst.toFixed(3)}`);
});

test('in a white furnace nothing gives back more than it gets, and white metal gives back nearly all', () => {
  for (let r = 0.05; r <= 1.001; r += 0.05) for (let c = 0.02; c <= 1.001; c += 0.07) {
    for (const f0 of [0.02, 0.04, 0.08, 0.5, 0.95, 1]) for (const paint of f0 < 0.1 ? [0, 0.18, 0.8, 1] : [0]) { const { all } = back(r, c, f0, paint); assert.ok(all <= 1.003, `rough ${r.toFixed(2)}, facing ${c.toFixed(2)}, ${f0}, ${paint}: ${all.toFixed(3)}`); }
    if (c > 0.2) assert.ok(back(r, c, 1, 0).shine > 0.985, `white metal, rough ${r.toFixed(2)}, facing ${c.toFixed(2)}: ${back(r, c, 1, 0).shine.toFixed(3)}`);
  }
});

test('a direction finds its place in the square and back, and no reading of any level leaves it', () => {
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < 4000; i++) {
    const v = [rnd(), rnd(), rnd()], l = Math.hypot(...v) || 1, d = v.map((c) => c / l) as [number, number, number], [u, w] = placeOf(...d), e = dirOf(u, w);
    assert.ok(Math.hypot(d[0] - e[0], d[1] - e[1], d[2] - e[2]) < 1e-9); assert.ok(u >= EDGE - 1e-9 && u <= 1 - EDGE + 1e-9 && w >= EDGE - 1e-9 && w <= 1 - EDGE + 1e-9);
  }
  // Half a texel of the smallest level is the rim itself.
  assert.ok(EDGE * (WIDE >> (STEPS - 1)) >= 0.5);
  // Behind the rim it goes on without a jump: two texels on both sides of it look nearly the same way.
  for (let k = 0.1; k < 0.9; k += 0.05) { const a = dirOf(EDGE - 0.002, k), b = dirOf(EDGE + 0.002, k); assert.ok(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > 0.999); }
});

test('six pictures are read the way they are taken, and nine numbers say what falls on a surface', () => {
  const { dirs, solid } = faceDirs(24); for (let i = 0; i < solid.length; i += 13) { const d = [dirs[i * 3]!, dirs[i * 3 + 1]!, dirs[i * 3 + 2]!], e = [0, 1, 2].map((j) => seenAt(dirs, 24, d, j)); assert.ok(Math.hypot(...d.map((c, j) => c - e[j]!)) < 0.02, `${d} gave ${e}`); }
  assert.ok(Math.abs(solid.reduce((a, b) => a + b, 0) - 4 * Math.PI) < 1e-9);
  const one = harmonics(dirs, solid, new Float64Array(dirs.length).fill(1)); for (const n of [[0, 1, 0], [0.6, 0, 0.8], [0, -1, 0]] as const) for (const v of irradiance(one, n[0], n[1], n[2])) assert.ok(Math.abs(v - 1) < 0.01, `${n}: ${v}`);
  // A sky over a dark floor, against the sum over all directions.
  const L = new Float64Array(dirs.length); for (let i = 0; i < solid.length; i++) for (let j = 0; j < 3; j++) L[i * 3 + j] = Math.max(0, dirs[i * 3 + 1]!) * (1 + j) + 0.1;
  const sh = harmonics(dirs, solid, L); for (const n of [[0, 1, 0], [1, 0, 0], [0, -1, 0], [0.6, 0.64, 0.48]] as const) { let e = 0; for (let i = 0; i < solid.length; i++) e += Math.max(0, dirs[i * 3]! * n[0] + dirs[i * 3 + 1]! * n[1] + dirs[i * 3 + 2]! * n[2]) * L[i * 3 + 1]! * solid[i]! / Math.PI; assert.ok(Math.abs(irradiance(sh, n[0], n[1], n[2])[1] - e) < 0.06, `${n}: ${irradiance(sh, n[0], n[1], n[2])[1]} for ${e}`); }
});

test('packed and unpacked, blended and written for the card, a light is what it was', () => {
  let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, steps = Array.from({ length: STEPS }, (_, l) => Float64Array.from({ length: (WIDE >> l) ** 2 * 3 }, () => 0.02 + rnd() ** 4 * 8)), sh = new Float32Array(27).map(() => rnd()), [got] = unpacked(new Uint8Array([0x43, 0x4d, 0x41, 1, ...packed(sh, steps)]));
  assert.deepEqual(got!.sh, sh); const flat = steps.flatMap((p) => [...p]); assert.equal(flat.length, TEXELS * 3);
  for (let i = 0; i < TEXELS; i++) { const sum = flat[i * 3]! + flat[i * 3 + 1]! + flat[i * 3 + 2]!; for (let j = 0; j < 3; j++) assert.ok(Math.abs(got!.light[i * 3 + j]! - flat[i * 3 + j]!) < sum * 0.03); }
  const other = got!.light.map((v) => v * 3), bits = new Uint32Array(TEXELS); blend(got!.light, other, 0.25, bits);
  for (let i = 0; i < TEXELS; i += 7) { const m = 2 ** ((bits[i]! >>> 27) - 24), most = Math.max(got!.light[i * 3]!, got!.light[i * 3 + 1]!, got!.light[i * 3 + 2]!) * 1.5; for (let j = 0; j < 3; j++) assert.ok(Math.abs((bits[i]! >>> (j * 9) & 511) * m - got!.light[i * 3 + j]! * 1.5) <= most / 200); }
});

const PLACES = [...AREA_KEYS, 'home', 'toll', 'quarry', 'orchard', 'wake', 'road', 'notice'], read = (p: string) => zlib.gunzipSync(fs.readFileSync(`public/assets/${fileAround(p)}`));
test('every place has its own, small enough, and is as bright as it was to somebody who squints', (t) => {
  let all = 0; for (const p of PLACES) {
    const size = fs.statSync(`public/assets/${fileAround(p)}`).size; all += size; const states = unpacked(new Uint8Array(read(p))); assert.equal(states.length, p === 'notice' ? 3 : ['abbey', 'weir', 'field', 'school'].includes(p) ? 2 : 1, p);
    for (const { sh, light } of states) {
      // Floors, and the two sides of a wall that one sees.
      for (const [n, most] of [[[0, 1, 0], 0.12], [[1, 0, 0], 0.32], [[0, 0, 1], 0.55]] as const) { const a = irradiance(sh, n[0], n[1], n[2]), b = was(n[0], n[1], n[2]), lum = (c: readonly number[]) => c[0]! * 0.3 + c[1]! * 0.59 + c[2]! * 0.11; assert.ok(Math.abs(lum(a) / lum(b) - 1) < most, `${p}, ${n}: ${lum(a).toFixed(3)} for ${lum(b).toFixed(3)}`); }
      assert.ok(light.every((v) => Number.isFinite(v) && v >= 0 && v < 40), p);
      // What a dull surface mirrors is what falls on it: the last level against the nine numbers.
      const last = TEXELS - (WIDE >> (STEPS - 1)) ** 2; for (const [u, v] of [[2, 2], [3, 3], [2, 3]] as const) { const W = WIDE >> (STEPS - 1), e = irradiance(sh, ...dirOf((u + 0.5) / W, (v + 0.5) / W)), o = (last + v * W + u) * 3; assert.ok(Math.abs(light[o + 1]! / e[1] - 1) < 0.3, `${p}: ${light[o + 1]} for ${e[1]}`); }
    }
  }
  t.diagnostic(`${(all / 1024).toFixed(0)} KB for all places`); assert.ok(all < 600e3);
  for (let a = 0; a < AREA_KEYS.length; a++) { const of = (l: string[]) => l.filter((f) => f.startsWith('around/')), mine = [...of(filesFor(a)), ...of(filesBehind(a))]; assert.deepEqual(of(filesFor(a, false, true)), mine); assert.deepEqual(mine, [fileAround(placeAround(a, 0)), 'around/home.bin', ...(AREA_KEYS[a] === 'snow' ? [] : ['around/road.bin'])]); assert.ok(mine.reduce((n, f) => n + fs.statSync(`public/assets/${f}`).size, 0) < 120e3); }
  for (const j of Object.values(JobId)) assert.ok(PLACES.includes(placeAround(2, j)));
});

test('the hour turns without a jump, and nothing is written for the card while it stands still', () => {
  const a = new Around() as unknown as { kept: Map<string, unknown>; place: string; bits: Uint32Array; tex: { version: number }; show(home: boolean, k: number, other?: number): void; sh: { value: { w: number } }[] };
  a.kept.set('abbey', unpacked(new Uint8Array(read('abbey')))); a.kept.set('home', unpacked(new Uint8Array(read('home')))); a.show(false, 0);
  const from = a.tex.version; for (let i = 0; i < 50; i++) a.show(false, 0); assert.equal(a.tex.version, from);
  a.show(false, 0.3); const mid = a.sh[0]!.value.w; a.show(false, 0.301); assert.equal(a.tex.version, from + 1); a.show(false, 1); assert.equal(a.tex.version, from + 2); const end = a.sh[0]!.value.w; a.show(false, 0); const begin = a.sh[0]!.value.w; assert.ok(Math.abs(mid - (begin + (end - begin) * 0.3)) < 1e-6);
  a.show(true, 0.5); a.show(true, 0.9); assert.equal(a.tex.version, from + 4);
});

test('lamps leave their light on the floor of their own side of a wall, and a passage is less open than a hall', () => {
  const W = 60, solid = new Uint8Array(W * W); for (let i = 0; i < W; i++) solid[30 * W + i] = 1; for (let i = 0; i < 30; i++) solid[i * W + 40] = solid[i * W + 43] = 1;
  const g = new LightGrid(); g.setOccluders(solid, W, W, new Float32Array(0)); const id = g.add(21, 2, 27, 10, 5, 2, 9, LightFlag.CharacterShadows);
  const at = g as unknown as { shone: Float32Array; origin: { value: { x: number; y: number } } }, tile = (x: number, z: number) => { const o = ((Math.floor(z / 2) - at.origin.value.y / 2) * 28 + Math.floor(x / 2) - at.origin.value.x / 2) * 4; return [...at.shone.subarray(o, o + 4)] as [number, number, number, number]; };
  g.update(30, 27, 0); const here = tile(21, 27), beyond = tile(21, 34), side = tile(27, 27);
  assert.ok(here[0] > 1 && here[0] > side[0] && side[0] > 0 && Math.abs(here[0] / here[1] - 2) < 1e-3); assert.ok(beyond[0] < here[0] * 0.02, `${beyond[0]} behind the wall`);
  assert.ok(tile(20, 15)[3] > 0.85 && tile(41, 15)[3] < 0.6, `${tile(20, 15)[3]} and ${tile(41, 15)[3]}`);
  // It moves, and what is kept of it moves with it; gone, it leaves nothing.
  g.move(id, 25, 2, 24); g.update(30, 27, 0); const anew = new LightGrid(); anew.setOccluders(solid, W, W, new Float32Array(0)); anew.add(25, 2, 24, 10, 5, 2, 9, LightFlag.CharacterShadows); anew.update(30, 27, 0); assert.deepEqual(at.shone, (anew as unknown as typeof at).shone);
  g.level[id] = 0; g.update(30, 27, 0); assert.equal(tile(25, 24)[0], 0);
});
