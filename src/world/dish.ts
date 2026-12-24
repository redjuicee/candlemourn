import { smooth } from '../core/math.ts';
import type { DungeonData } from './types.ts';

/** A slow, uneven swell over the plan, -1 to 1: what every edge of poured wax wanders by. */
export const wave = (x: number, z: number) => Math.sin(x * 1.31 + Math.sin(z * 0.83) * 1.7) * Math.sin(z * 1.17 + Math.sin(x * 0.71) * 1.9);
/** How much of that wax there is at a point of the Keeping, a little under a half being its edge. */
export function dishOf(d: DungeonData): ((x: number, z: number) => number) | null {
  const hall = d.rooms.find((r) => r.place === 'keeping'), id = d.pieceNames.indexOf('great_candle'), at = id < 0 ? -1 : d.pieces.piece.indexOf(id);
  if (!hall || at < 0 || at >= d.pieces.count) return null;
  const mx = hall.x + hall.w / 2, mz = hall.z + hall.d / 2, cx = d.pieces.x[at]!, cz = d.pieces.z[at]!;
  return (X, Z) => {
    const q = Math.hypot(X - cx, Z - cz), a = Math.atan2(X - cx, Z - cz), out = Math.hypot(X - mx, Z - mz), round = Math.atan2(X - mx, Z - mz), rough = wave(X * 1.7, Z * 1.7);
    const far = 4.5 + 1.1 * Math.sin(a * 5 + 0.8 + Math.sin(a * 2)) + 0.7 * Math.sin(a * 11 + 2) + rough * 0.25, pool = Math.min((far - q) / 1.1 + 0.4, (out - 5.2 - rough * 0.3) / 1.2);
    const wide = 0.62 + 0.42 * Math.sin(round * 4 + 1) + 0.16 * Math.sin(round * 13), rim = (wide - Math.abs(out - 10.2 - 0.3 * Math.sin(round * 6))) / 0.8 + 0.45 + rough * 0.06, worn = smooth(0.3, 0.8, wave(X * 0.4 + 7, Z * 0.4));
    return Math.max(pool, rim - worn * 0.9);
  };
}
