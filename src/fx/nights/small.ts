import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P } from '../particles.ts';

/** A small flame close to something solid, a dish or a dog's back: it does not fade where it touches, as the big fires do, so that it is seen at all. */
export function small(fx: Fx, x: number, y: number, z: number, w: number, h: number, gain: number, id: number, leanX: number, leanZ: number, color: Rgb) {
  const f = 1 + 0.07 * Math.sin(fx.time * 11.3 + id * 40) + 0.05 * Math.sin(fx.time * 19.7 + id * 71);
  fx.parts.show(P.Flame, color, gain * f, x, y, z, leanX, 1, leanZ, w, h * f, id, 0.02, 0.35);
}
