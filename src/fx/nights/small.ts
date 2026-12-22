import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P } from '../particles.ts';

/** A small flame close to something solid, a dish or a dog's back: it does not fade where it touches, as the big fires do, so that it is seen at all. */
export function small(fx: Fx, x: number, y: number, z: number, w: number, h: number, gain: number, id: number, leanX: number, leanZ: number, color: Rgb) {
  const q = fx.parts.q;
  q[0] = x; q[1] = y; q[2] = z; q[3] = leanX; q[5] = leanZ; q[6] = w; q[7] = h; q[8] = gain; q[9] = id;
  burn(fx, color);
}
/** The same for the many: place, lean (3 and 5), width, height, gain and id are in `fx.parts.q` already, so that no number becomes an object on the way here. */
export function burn(fx: Fx, color: Rgb) {
  const q = fx.parts.q, f = 1 + 0.07 * Math.sin(fx.time * 11.3 + q[9]! * 40) + 0.05 * Math.sin(fx.time * 19.7 + q[9]! * 71);
  q[4] = 1; q[7] = q[7]! * f; q[8] = q[8]! * f; q[10] = 0.02; q[11] = 0.35;
  fx.parts.put(P.Flame, color);
}
