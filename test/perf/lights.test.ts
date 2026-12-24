// A light keeps what it found out about the walls while it stands still: it must never keep something that is no longer so.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ANGLES, LightFlag, LightGrid } from '../../src/engine/lights.ts';

test('shadows kept from the last frame are those that would be traced anew', () => {
  const W = 40, solid = new Uint8Array(W * W); for (let i = 0; i < W; i++) solid[12 * W + i] = solid[i * W + 27] = 1; solid[12 * W + 20] = 0;
  const pillars = new Float32Array([18, 18, 0.6, 23, 16, 0.5]), kept = new LightGrid(); kept.setOccluders(solid, W, W, pillars); kept.dynamicBudget = 3;
  const put = (g: LightGrid, lit: { x: number; z: number; r: number }[]) => lit.map((l, i) => g.add(l.x, 1, l.z, 1, 1, 1, l.r, LightFlag.CharacterShadows | (i ? 0 : LightFlag.Dynamic)));
  const lit = [{ x: 20, z: 20, r: 8 }, { x: 24, z: 15, r: 6 }, { x: 15, z: 22, r: 5 }], ids = put(kept, lit);
  const bodies = (g: LightGrid, f: number) => { g.bodyCount = 3; g.bodies.set([20 + Math.sin(f) * 2, 21, 0.4, 24, 17 + f * 0.05, 0.4, 14, 20, 0.5]); };
  for (let f = 0; f < 40; f++) {
    // Slower than the eye can see, and then it grows, and then the wall opens.
    lit[0]!.x += 0.008; if (f === 15) lit[1]!.r = 7; if (f === 25) { solid[12 * W + 24] = 0; kept.invalidateShadows(24.5, 12.5); }
    kept.move(ids[0]!, lit[0]!.x, 1, lit[0]!.z); kept.radius[ids[1]!] = lit[1]!.r; bodies(kept, f); kept.update(20, 20, 0);
    const anew = new LightGrid(); anew.setOccluders(solid, W, W, pillars); anew.dynamicBudget = 3; put(anew, lit); bodies(anew, f); anew.update(20, 20, 0);
    // A light that crept on by less than two centimetres may have a ray or two on the other side of an edge.
    for (let i = 0; i < 3; i++) { let off = 0; for (let a = 0; a < ANGLES * 4; a++) if (a % 4 < 2 && Math.abs(kept.polar[i * ANGLES * 4 + a]! - anew.polar[i * ANGLES * 4 + a]!) > 2) off++; assert.ok(off <= (i ? 0 : 6), `frame ${f}, light ${i}: ${off} rays`); }
  }
});

test('what the card is told of a light in four words is what the light is, and a tile lists none that nobody would see', () => {
  const g = new LightGrid(), W = 200, half = (h: number) => (h & 0x8000 ? -1 : 1) * ((h & 0x7c00) === 0 ? 0 : 2 ** (((h >> 10) & 31) - 15) * (1 + (h & 1023) / 1024)); g.setOccluders(new Uint8Array(W * W), W, W, new Float32Array(0));
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), kept: number[][] = [];
  for (let i = 0; i < 60; i++) { const l = [80 + rnd() * 40, rnd() * 5 - 1, 80 + rnd() * 40, rnd() * 20, rnd() * 9, rnd() * 2, 1 + rnd() * 14]; kept.push(l); const id = g.add(l[0]!, l[1]!, l[2]!, l[3]!, l[4]!, l[5]!, l[6]!, i % 3 ? 0 : LightFlag.NoShadow); g.soft[id] = 0.35 + rnd(); }
  const faint = g.add(100, 1, 100, 0.004, 0.002, 0.001, 9); g.update(100.7, 99.2, 0);
  const at = g as unknown as { data: Uint32Array; cells: Uint8Array; origin: { value: { x: number; y: number } } }, o = at.origin.value;
  kept.forEach((l, i) => {
    const [a, b, c, d] = at.data.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number], near = (v: number, w: number, by: number, what: string) => assert.ok(Math.abs(v - w) <= by, `light ${i}, ${what}: ${v} for ${w}`);
    near((a & 65535) * 128 / 65535 - 36 + o.x, l[0]!, 0.002, 'x'); near((a >>> 16) * 128 / 65535 - 36 + o.y, l[2]!, 0.002, 'z'); near((b & 65535) * 64 / 65535 - 8, l[1]!, 0.001, 'height'); near((b >>> 16) * 64 / 65535, l[6]!, 0.001, 'reach');
    for (const [k, v] of [[c & 65535, l[3]!], [c >>> 16, l[4]!], [d & 65535, l[5]!], [d >>> 16, g.soft[i]! * (i % 3 ? 1 : -1)]] as const) near(half(k), v, Math.abs(v) / 1000 + 1e-4, 'colour');
  });
  for (let k = 0; k < at.cells.length; k += 2) assert.notEqual(at.cells[k], faint);
});
