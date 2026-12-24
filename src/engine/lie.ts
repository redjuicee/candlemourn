/**
 * How high the snow stands at a place, for what the rules lay on a floor that is flat to them: letters, and what falls out of the dead. The same sum as the
 * corners of the net do (snowground.ts), from the same sheets. Nothing but the Round's ground ever fills it in: everywhere else it says 0.
 */
import { SNOW_CELL } from '../world/snow.ts';
import { GROUND, MARGIN, SNOWS, type SnowGround } from '../world/paving_snow.ts';

let ground: SnowGround | null = null, deep: Uint8Array | null = null, side = 0;
export function liesOn(g: SnowGround | null, snow: Uint8Array | null, wide: number) { ground = g; deep = snow; side = wide; }
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function lieAt(x: number, z: number): number {
  const g = ground; if (g === null || deep === null) return 0;
  const u = Math.round((x + MARGIN) * g.per), v = Math.round((z + MARGIN) * g.per), a = Math.floor(x / SNOW_CELL), b = Math.floor(z / SNOW_CELL);
  if (u < 0 || v < 0 || u >= g.w || v >= g.h || a < 0 || b < 0 || a >= side || b >= side) return 0;
  const o = (v * g.w + u) * 4, low = g.form[o + 1]! / 255 * GROUND.span + GROUND.low, high = g.form[o]! / 255 * SNOWS.span + SNOWS.low, k = step(0.24, 0.74, deep[b * side + a]! / 255) * (g.form[o + 2]! > 122 ? 0 : 1);
  return low + (Math.max(low, high) - low) * k;
}
