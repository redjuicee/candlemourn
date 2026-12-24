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
