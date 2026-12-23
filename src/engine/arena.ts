import type { DungeonData, LightSpec, SkyHole } from '../world/types.ts';
import { Rng } from '../core/math.ts';

/**
 * A built-in hall, used by the benchmark (always the same) and whenever no generated level exists.
 * 48 x 48 m: a pillared nave with two aisles, four alcoves and a corridor on each side.
 */
export function arenaDungeon(): DungeonData {
  const S = 48, tile = new Uint8Array(S * S);
  const carve = (x: number, z: number, w: number, d: number) => { for (let cz = z; cz < z + d; cz++) for (let cx = x; cx < x + w; cx++) tile[cz * S + cx] = 1; };
  carve(12, 12, 24, 24); carve(2, 20, 10, 6); carve(36, 22, 10, 6); carve(20, 2, 6, 10); carve(22, 36, 6, 10);
  carve(8, 14, 4, 4); carve(8, 30, 4, 4); carve(14, 8, 4, 4); carve(30, 8, 4, 4);
  const floor = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < S && cz < S && tile[cz * S + cx] === 1;
  for (let cz = 0; cz < S; cz++) for (let cx = 0; cx < S; cx++) if (!floor(cx, cz)) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (floor(cx + a, cz + b)) tile[cz * S + cx] = 2; }

  const names: string[] = [], P: number[][] = [], rng = new Rng(5);
  const put = (n: string, x: number, z: number, rot = 0, y = 0, s = 1) => { let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; P.push([i, x, y, z, rot, s]); };
  const lights: LightSpec[] = [], pillars: number[] = [], holes: SkyHole[] = [];
  const warm = (x: number, y: number, z: number, k: number, radius: number, kind: LightSpec['kind']) => lights.push({ x, y, z, r: 1.0 * k, g: 0.42 * k, b: 0.11 * k, radius, kind });

  for (let z = 0; z < S; z += 2) for (let x = 0; x < S; x += 2) if (floor(x, z)) put(['floor_a', 'floor_b', 'floor_c'][rng.int(0, 3)]!, x + 1, z + 1, rng.int(0, 4) * Math.PI / 2);
  let k = 0;
  for (let z = 0; z < S; z += 2) for (let x = 0; x < S; x += 2) {
    if (!floor(x, z)) continue;
    const variety = () => (rng.chance(0.2) ? 'wall_arch' : rng.chance(0.2) ? 'wall_niches' : ['wall_a', 'wall_b', 'wall_c'][rng.int(0, 3)]!);
    if (!floor(x, z - 1)) { put(variety(), x + 1, z, 0); if (k++ % 4 === 1) { put('wall_torch', x + 1, z, 0); warm(x + 1, 2.25, z + 0.55, 9, 8.5, 'torch'); } }
    if (!floor(x - 1, z)) { put(variety(), x, z + 1, Math.PI / 2); if (k++ % 4 === 1) { put('wall_torch', x, z + 1, Math.PI / 2); warm(x + 0.55, 2.25, z + 1, 9, 8.5, 'torch'); } }
    if (!floor(x, z + 2)) put('wall_low', x + 1, z + 2, Math.PI);
    if (!floor(x + 2, z)) put('wall_low', x + 2, z + 1, -Math.PI / 2);
  }
  for (const x of [17, 23, 25, 31]) for (const z of [17, 31]) { if (x === 23 || x === 25) continue; put('pillar', x, z); pillars.push(x, z, 0.5); }
  for (const [x, z] of [[17, 24], [31, 24]] as const) { put('pillar', x, z); pillars.push(x, z, 0.5); }
  put('pillar_broken', 24, 17); pillars.push(24, 17, 0.4);
  for (const [x, z] of [[20.5, 20.5], [27.5, 27.5]] as const) { put('brazier', x, z); warm(x, 1.55, z, 15, 9, 'torch'); }
  put('vigil_lamp', 24, 13.5); lights.push({ x: 24, y: 2.6, z: 13.7, r: 20, g: 9, b: 3, radius: 11, kind: 'lamp' });
  for (const [x, z, c] of [[13.2, 13.4, 'a'], [34.6, 13.3, 'b'], [13.3, 34, 'c'], [9, 15.2, 'a'], [31.8, 9, 'b'], [16.3, 17.9, 'c']] as const) { put(`candles_${c}`, x, z, rng.range(0, 6)); warm(x, 0.75, z, 2.2, 4.5, 'candle'); }
  put('sarcophagus', 28.5, 14.6, 0.05); put('sarcophagus_open', 20, 33, 1.5); put('vat', 33.2, 20); lights.push({ x: 33.2, y: 1.4, z: 20, r: 7, g: 2.6, b: 0.5, radius: 5, kind: 'vat' });
  put('candelabrum', 26.5, 13.4); warm(26.5, 1.95, 13.6, 4, 6, 'candle'); put('bell_fallen', 15, 28, 0.7); put('chest', 9.3, 31.6, Math.PI / 2);
  for (let i = 0; i < 16; i++) put(rng.chance(0.5) ? 'rubble_a' : 'rubble_b', rng.range(12.6, 35.4), rng.chance(0.5) ? rng.range(12.6, 14) : rng.range(33.5, 35.4), rng.range(0, 6), 0, rng.range(0.6, 1.2));
  holes.push({ x: 24.5, z: 23.5, w: 3.4, d: 5.4, rot: 0.25, shape: 1, strength: 1 }, { x: 14.6, z: 20.8, w: 2.2, d: 3.6, rot: 0.25, shape: 1, strength: 0.8 }, { x: 33, z: 29.5, w: 2.6, d: 2.6, rot: 0, shape: 3, strength: 0.8 }, { x: 40, z: 25, w: 2, d: 2, rot: 0, shape: 2, strength: 0.9 }, { x: 23, z: 6, w: 2, d: 3, rot: 0, shape: 0, strength: 0.7 });

  const blocked = new Uint8Array(S * S), opaque = new Uint8Array(S * S), n = P.length;
  for (let i = 0; i < S * S; i++) blocked[i] = opaque[i] = tile[i] === 1 ? 0 : 1;
  const col = (j: number) => Float32Array.from(P, (p) => p[j]!);
  const at = (x: number, z: number) => ({ x, z, rot: 0, place: 'names' as const });
  return {
    seed: 0, w: S, h: S, tile, blocked, opaque, roomOf: Uint8Array.from(tile, (t) => (t === 1 ? 1 : 0)), rooms: [{ id: 0, place: 'names', x: 12, z: 12, w: 24, d: 24 }],
    pieceNames: names, pieces: { count: n, piece: Uint16Array.from(P, (p) => p[0]!), x: col(1), y: col(2), z: col(3), rot: col(4), scale: col(5) },
    pillars: new Float32Array(pillars), lights, skyHoles: holes, spawns: [], gates: [], lamps: [at(24, 13.5)], arenaLamps: [], chests: [at(9.3, 31.6)], inscriptions: [],
    start: at(24, 25), boss: at(24, 14), chrism: at(9, 16),
  };
}
