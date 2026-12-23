import type { Game } from '../../game/game.ts';
import { AreaId } from '../../game/ids.ts';
import { PIECE_ID, type Piece } from '../../world/kit.ts';
import { Group, type Mixer } from '../mixer.ts';
import type { SoundStage } from '../index.ts';

/** How a place outside the abbey sounds: its ground, its dead, whoever keeps its candle, and what it does by itself. Its recipes are in `<place>.sounds.ts` beside it. */
export interface PlaceSounds {
  /** By ModelId: what a blow sounds like on it, how it falls, how it notices, or -1 where the usual will do. */
  readonly hit: Int16Array; readonly fall: Int16Array; readonly notice: Int16Array;
  /** A night begins. */
  begin(g: Game): void;
  /** Her foot comes down (mine) or somebody else's, whose body is `model`. False: the usual. */
  step(m: Mixer, g: Game, e: number, model: number, mine: boolean, foot: number, x: number, z: number): boolean;
  /** One of the dead announces a blow. `who` is its body, `size` the length or radius of it. */
  warned(m: Mixer, who: number, model: number, skill: number, shape: number, x: number, z: number, lands: number, size: number): boolean;
  /** Ev.Impact. `size` as above. */
  impact(m: Mixer, who: number, skill: number, x: number, z: number, size: number): boolean;
  /** Any other event, before the usual: true when nothing more is to be heard of it. */
  event(m: Mixer, g: Game, i: number): boolean;
  /** Whoever keeps the candle has begun another clip. */
  gesture(m: Mixer, clip: number, x: number, z: number): void;
  frame(s: SoundStage, g: Game, dt: number): void;
  /** What is heard when its light goes out, if that isn't a candle, and seconds from there until the song. */
  readonly out?: number; readonly songAt?: number;
}

/** When a sound has to start for the moment `lead` seconds into it to fall together with the blow. */
export const before = (now: number, lands: number, lead: number) => now + Math.max(0, lands - lead);
/** Heard over everybody else, who step back for it. lead: seconds into the sound at which the blow falls. */
export function warn(m: Mixer, sound: number, x: number, z: number, lands: number, lead: number, gain = 1) {
  m.playAt(sound, x, z, gain, 1, before(m.ctx.currentTime, lands, lead), Group.Warn);
  const dx = x - m.x, dz = z - m.z; if (dx * dx + dz * dz < 196) m.heed(lands);
}

/** What one walks on. */
export const Ground = { None: 0, Cobble: 1, Board: 2, Gravel: 3, Stubble: 4, Earth: 5, /** Boards with a river under them. */ Stage: 6 } as const;
const MADE_OF: Partial<Record<Piece, number>> = {
  cobble_a: Ground.Cobble, cobble_b: Ground.Cobble, deck_a: Ground.Board, deck_b: Ground.Board, shingle_a: Ground.Gravel, shingle_b: Ground.Gravel, bed: Ground.Gravel,
  stubble_a: Ground.Stubble, stubble_b: Ground.Stubble, stubble_c: Ground.Stubble, track_a: Ground.Earth, track_b: Ground.Earth, thresh_a: Ground.Board, thresh_b: Ground.Board,
  board_a: Ground.Board, board_b: Ground.Board, sett_a: Ground.Cobble, sett_b: Ground.Cobble, hopscotch: Ground.Cobble, stage_a: Ground.Stage, stage_b: Ground.Stage, stage_new: Ground.Stage, landing_stage: Ground.Stage,
  yard_a: Ground.Cobble, yard_b: Ground.Cobble, brook_a: Ground.Gravel, brook_step: Ground.Cobble, brook_swept: Ground.Cobble, ice_a: Ground.Cobble, snowbed_a: Ground.Gravel, snowbed_b: Ground.Gravel, lane_a: Ground.Gravel, lane_b: Ground.Gravel,
};
const OF = new Uint8Array(512); for (const k in MADE_OF) OF[PIECE_ID[k as Piece]] = MADE_OF[k as Piece]!;
/** The ground of a whole level by its cells, worked out once from the slabs that were laid: each covers two metres by two. */
export function groundOf(g: Game): Uint8Array<ArrayBuffer> {
  const d = g.dungeon, out = new Uint8Array(d.w * d.h), p = d.pieces;
  if (d.area === undefined || d.area === AreaId.Abbey) return out;
  for (let i = 0; i < p.count; i++) {
    const k = OF[p.piece[i]!]!; if (k === 0) continue;
    const x = Math.round(p.x[i]!), z = Math.round(p.z[i]!);
    for (let b = z - 1; b <= z; b++) for (let a = x - 1; a <= x; a++) if (a >= 0 && b >= 0 && a < d.w && b < d.h) out[b * d.w + a] = k;
  }
  return out;
}
export const underfoot = (g: Game, ground: Uint8Array, x: number, z: number) => ground[Math.floor(z) * g.dungeon.w + Math.floor(x)] ?? 0;
