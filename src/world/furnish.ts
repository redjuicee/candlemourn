import { GROWS, Mend, MEND_IDS, PLATES } from '../game/data/house.ts';
import type { Room } from '../game/mending.ts';
import { DOOR } from './homespots.ts';
import { MENDED_PIECES, SOLID, type Piece } from './kit.ts';
import type { DungeonData, LightSpec } from './types.ts';

/**
 * The Late House as it stands this evening (docs/HOME.md, "Mended"). A plan always lays the same house (home.ts); what has been bought since
 * is put into it here, once, when the level has come and before anybody walks in it, so that what stands there is solid and lit like the rest
 * and nothing has to be switched on or off while the page is open. `room` is roomOf() in game/mending.ts.
 *
 * Local metres from the house's far corner, rot in degrees, 0 faces +z, 90 faces +x, as in home.ts.
 */
const DEG = Math.PI / 180;
export interface Put { readonly p: Piece; readonly x: number; readonly z: number; readonly rot?: number; readonly y?: number; readonly scale?: number }

/** The boards over the back window, and the bucket: what is there until somebody pays. */
const BACK = { x: 0, z: 5 };
const BARE: Readonly<Record<'roof' | 'window', Put>> = { roof: { p: 'house_bucket', x: 1.55, z: 5.3, rot: 40 }, window: { p: 'house_boards', ...BACK, rot: 90 } };
/** The middle of the bucket, where it drips. */
export const DRIP = BARE.roof;

const TABLE = { x: 6.1, z: 6.7 } as const;
/** By Mend and step: what comes. What it takes the place of is in `furnish`. */
const COMES: Readonly<Partial<Record<keyof typeof Mend, readonly (readonly Put[])[]>>> = {
  kettle: [[{ p: 'house_kettle', x: 5.0, z: 1.5, rot: 200 }]],
  table: [
    [{ p: 'house_table', ...TABLE }, { p: 'bench', x: TABLE.x - 0.62, z: 5.72, scale: 0.74 }, { p: 'bench', x: TABLE.x + 0.62, z: 5.72, scale: 0.74 }, { p: 'bench', x: TABLE.x - 0.62, z: 7.68, rot: 180, scale: 0.74 }, { p: 'bench', x: TABLE.x + 0.62, z: 7.68, rot: 180, scale: 0.74 }],
    [{ p: 'house_chair', x: TABLE.x - 1.58, z: TABLE.z, rot: 90 }, { p: 'house_chair', x: TABLE.x + 1.58, z: TABLE.z + 0.05, rot: -90 }],
  ],
  dresser: [[{ p: 'house_dresser', x: 1.75, z: 0.27 }]],
  sign: [[{ p: 'house_sign', x: DOOR.x, z: 0 }]],
  window: [[{ p: 'house_sill', ...BACK, rot: 90 }]],
  lamp: [[{ p: 'hanging_lamp', x: 9.15, z: 1.75 }]],
  rug: [[{ p: 'house_ragrug', x: 10.35, z: 3.75, rot: 12 }]],
  bed: [[{ p: 'house_bed', x: 4.2, z: 9.38 }], [{ p: 'house_quilt', x: 4.2, z: 9.38 }]],
  case: [[{ p: 'house_case', x: 2.25, z: 6.42, y: 0.955, rot: 90 }], [{ p: 'house_case_tall', x: 0.36, z: 8.28, rot: 90 }]],
  bell: [[{ p: 'house_bell', x: DOOR.x, z: 0 }]],
  pot: [[], [{ p: 'house_dips', x: 11.68, z: 2.95, rot: 90 }]],
};
/** Maud's: how much bigger. */
const BIGGER = 1.16;
/** On the wall over the firewood: its foot, and the middle of its face, where the hands and the pendulum hang (tools/art/kit_mended.py). */
export const CLOCK = { x: 6.0, z: 0, y: 2.08, hands: 0.186, hangs: 1.84 } as const;
/** What plates stand on, up the dresser, and where along it. The same numbers as SHELVES in tools/art/kit_mended.py. */
const DRESSER = { x: 1.75, z: 0.27, shelves: [0.905, 1.27, 1.66], back: -0.15, each: 7, apart: 0.178 } as const;
/** By place, and the one of everybody: over Bess's shelf and the board, and on the chimney breast. */
const PICTURES: readonly Put[] = [
  { p: 'house_picture_abbey', x: 8.2, z: 0.03, y: 2.74, scale: 1.2 }, { p: 'house_picture_weir', x: 8.82, z: 0.03, y: 2.70, scale: 1.2 }, { p: 'house_picture_field', x: 9.44, z: 0.03, y: 2.74, scale: 1.2 }, { p: 'house_picture_school', x: 10.02, z: 0.03, y: 2.70, scale: 1.1 },
  { p: 'house_picture_all', x: 4, z: 0.43, y: 2.62, scale: 1.25 },
];
/** Outside the low wall on Maud's side, where one can see it from the table. */
const GARDEN = { x: 13.85, z: 3.6, rot: 90 } as const;
/** Where it is warm. `needs`: only when that stands. */
const WARM: readonly (Put & { needs?: number })[] = [
  { p: 'house_cat', x: 3.35, z: 1.95, rot: 30 }, { p: 'house_cat_up', x: 2.75, z: 2.95, y: 0.455, rot: 20 }, { p: 'house_cat', x: 4.6, z: 2.75, rot: 200 }, { p: 'house_cat_up', x: 7.62, z: 2.3, y: 0.955, rot: 40 },
  { p: 'house_cat', x: 2.25, z: 7.08, y: 0.955, rot: 110 }, { p: 'house_cat_up', x: 10.55, z: 6.85, rot: 60 }, { p: 'house_cat', x: 6.05, z: 0.3, y: 0.56, rot: 0 }, { p: 'house_cat', x: 4.55, z: 9.38, y: 0.555, rot: 160, needs: Mend.bed },
];
/** Tonight's place for it. Never the one it had the evening before. */
export function warmest(room: Room): Put {
  const all = WARM.filter((w) => w.needs === undefined || room.steps[w.needs]! > 0);
  return all[(room.evening * 3) % all.length] ?? all[0]!;
}

/** Everything there is to put, for this room. */
export function thingsOf(room: Room): Put[] {
  const { steps } = room, out: Put[] = [];
  for (const id of Object.keys(COMES) as (keyof typeof Mend)[]) for (let s = 0; s < steps[Mend[id]]!; s++) out.push(...(COMES[id]![s] ?? []));
  if (!steps[Mend.roof]) out.push(BARE.roof);
  if (!steps[Mend.window]) out.push(BARE.window);
  if (steps[Mend.dresser]) for (let i = 0; i < Math.min(PLATES.most, room.plates); i++) {
    // The middle of the middle shelf first, and outwards.
    const row = [1, 2, 0][Math.floor(i / DRESSER.each)]!, k = i % DRESSER.each, at = (k & 1 ? 1 : -1) * Math.ceil(k / 2);
    // On the board there are a jug and a cloth at the ends.
    out.push({ p: 'house_plate', x: DRESSER.x + at * DRESSER.apart, z: DRESSER.z + DRESSER.back, y: DRESSER.shelves[row]! });
  }
  if (steps[Mend.clock]) out.push({ p: 'house_clock', x: CLOCK.x, z: CLOCK.z }, { p: 'house_hand', x: CLOCK.x, z: CLOCK.hands, y: CLOCK.y }, { p: 'house_hand', x: CLOCK.x, z: CLOCK.hands + 0.004, y: CLOCK.y, scale: 0.62 }, { p: 'house_pendulum', x: CLOCK.x, z: 0.075, y: CLOCK.hangs });
  if (steps[Mend.pictures]) PICTURES.forEach((q, i) => { if (room.pictures & (1 << i)) out.push(q); });
  if (steps[Mend.cat]) out.push(warmest(room));
  if (steps[Mend.garden]) {
    out.push({ p: 'house_plot', ...GARDEN }, { p: room.grown === 0 ? 'house_sprouts' : 'house_beans', ...GARDEN });
    if (room.grown >= GROWS.heights - 1) out.push({ p: 'house_bloom', ...GARDEN });
    if (steps[Mend.garden]! > 1) out.push({ p: 'house_skeps', x: GARDEN.x + 1.25, z: GARDEN.z + 0.6, rot: 90 });
  }
  return out;
}

/** Whether a night needs the file these things are in: not until something has been bought. */
export const wantsMended = (d: DungeonData) => d.pieceNames.some((n) => MENDED.has(n));
const MENDED: ReadonlySet<string> = new Set(MENDED_PIECES.filter((p) => p !== 'house_bucket' && p !== 'house_boards'));

/** Puts it all there. Call it once, before the nav is made. A level without a house is left as it is. */
export function furnish(d: DungeonData, room: Room): DungeonData {
  const { home, pieces: P } = d;
  if (!home || !d.solids) return d;
  const ox = home.mat.x - DOOR.x, oz = home.mat.z - 1.35, { steps } = room, things = thingsOf(room), solids = Array.from(d.solids), gone = new Set<number>(), scale = P.scale.slice();
  const find = (p: Piece, x: number, z: number) => { for (let i = 0; i < P.count; i++) if (d.pieceNames[P.piece[i]!] === p && Math.abs(P.x[i]! - ox - x) < 0.1 && Math.abs(P.z[i]! - oz - z) < 0.1) return i; return -1; };
  const solidAt = (x: number, z: number) => { for (let i = 0; i < solids.length; i += 5) if (Math.abs(solids[i]! - ox - x) < 0.06 && Math.abs(solids[i + 1]! - oz - z) < 0.06) return i; return -1; };
  const away = (p: Piece, x: number, z: number) => { const i = find(p, x, z); if (i >= 0) gone.add(i); const s = solidAt(x, z); if (s >= 0) solids.splice(s, 5); };
  // What makes room.
  if (steps[Mend.kettle]) away('kettle', 5.0, 1.45);
  if (steps[Mend.table]) { away('table_laid', 6.2, 6.7); away('bench', 6.2, 5.75); away('bench', 6.2, 7.65); }
  if (steps[Mend.pot]) { const i = find('dipping_pot', 9.7, 5.9), s = solidAt(9.7, 5.9); if (i >= 0) scale[i] = BIGGER; if (s >= 0) solids[s + 2]! *= BIGGER; }

  const kept: number[] = []; for (let i = 0; i < P.count; i++) if (!gone.has(i)) kept.push(i);
  const n = kept.length + things.length, all = (from: ArrayLike<number>, more: (t: Put) => number) => Float32Array.from([...kept.map((i) => from[i]!), ...things.map(more)]);
  // Only what this house has got is added to the names of the level's pieces, behind those of the place.
  const names = [...d.pieceNames], numberOf = (p: Piece) => { const at = names.indexOf(p); return at >= 0 ? at : names.push(p) - 1; };
  const added = things.map((t) => numberOf(t.p));
  d.pieceNames = names;
  d.pieces = {
    count: n, piece: Uint16Array.from([...kept.map((i) => P.piece[i]!), ...added]), x: all(P.x, (t) => ox + t.x), y: all(P.y, (t) => t.y ?? 0), z: all(P.z, (t) => oz + t.z), rot: all(P.rot, (t) => (t.rot ?? 0) * DEG), scale: all(scale, (t) => t.scale ?? 1),
    ...(P.lit ? { lit: Uint8Array.from([...kept.map((i) => P.lit![i]!), ...things.map(() => 1)]) } : {}),
  };
  for (const t of things) {
    const s = SOLID[t.p];
    if (!s || (t.y ?? 0) > 0) continue;
    const k = t.scale ?? 1; solids.push(ox + t.x, oz + t.z, s[0] * k, s[1] * k, (t.rot ?? 0) * DEG);
  }
  d.solids = Float32Array.from(solids);
  const light = (x: number, y: number, z: number, kind: LightSpec['kind'], radius: number, rgb: readonly [number, number, number]) => { d.lights.push({ x: ox + x, y, z: oz + z, r: rgb[0], g: rgb[1], b: rgb[2], radius, kind }); };
  if (steps[Mend.lamp]) light(9.35, 2.0, 2.15, 'torch', 5.5, LAMP);
  // The moon stands over the garden, and the house looks out at it.
  if (steps[Mend.garden]) { d.skyHoles.push({ x: ox + GARDEN.x, z: oz + GARDEN.z, w: 3.6, d: 4.6, rot: 0, shape: 0, strength: 0.3 }); light(GARDEN.x + 0.3, 2.3, GARDEN.z, 'torch', 6, OUT); }
  return d;
}
const LAMP = [1, 0.5, 0.17] as const, OUT = [1.5, 0.95, 0.5] as const;

/** What stands for each thing when it is looked at: by Mend, the piece and how high its middle is. The roof has none: that is where it no longer drips. */
const SEEN: Readonly<Record<keyof typeof Mend, readonly [Piece, number]>> = {
  kettle: ['house_kettle', 0.3], roof: ['hearth', 0], table: ['house_table', 0.8], dresser: ['house_dresser', 1.4], cat: ['house_cat', 0.15], sign: ['house_sign', 2.8], window: ['house_sill', 1.6], lamp: ['hanging_lamp', 2.2], rug: ['house_ragrug', 0.05], bed: ['house_bed', 0.6],
  case: ['house_case', 0.2], clock: ['house_clock', CLOCK.y], pictures: ['house_picture_all', 0], bell: ['house_bell', 2.3], pot: ['dipping_pot', 1], garden: ['house_plot', 0.5],
};
const SIGHTS = MEND_IDS.map((id) => SEEN[id]);
/** Where to look for thing `i` of MEND_IDS this evening, into `out` (x, y, z). False when it is nowhere. */
export function whereIs(d: DungeonData, i: number, out: Float32Array): boolean {
  const { home, pieces: P } = d; if (!home) return false;
  const ox = home.mat.x - DOOR.x, oz = home.mat.z - 1.35;
  if (i === Mend.roof) { out[0] = ox + DRIP.x; out[1] = 0.3; out[2] = oz + DRIP.z; return true; }
  if (i === Mend.lamp) { out[0] = ox + 9.15; out[1] = 2.2; out[2] = oz + 1.75; return true; }
  const seen = SIGHTS[i]!, up = seen[1];
  for (let k = 0; k < P.count; k++) {
    const p = d.pieceNames[P.piece[k]!]!; if (p !== seen[0] && !(i === Mend.cat && p === 'house_cat_up') && !(i === Mend.pictures && p.startsWith('house_picture'))) continue;
    out[0] = P.x[k]!; out[1] = P.y[k]! + up; out[2] = P.z[k]!; return true;
  }
  return false;
}
/** Seconds between two drops into the bucket, by Game.time, so that what is seen and what is heard are the same drop. */
export const DRIPS = 2.3;
/** The same for the clock: two beats there and back. */
export const TICKS = 0.85;
