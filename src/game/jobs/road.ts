/**
 * How the Long Way Home stands: read by its rules (jobs/longway.ts), its pages (ui/nights/longway.ts), its picture (fx/longway.ts), its sounds, and by the
 * few places in the game that ask a walker's gift (damage.ts, player/skills.ts, player/state.ts, enemies/strikes.ts). Nobody but longway.ts writes it.
 */
import { Ev, HitFlag } from '../../core/events.ts';
import { Health, Transform } from '../components.ts';
import { BEHIND, GIFT, KIN_GIFT, ROAD as R, Walker, WALKERS } from '../data/longway.ts';
import type { Game } from '../game.ts';

/** Walk: she is on her way through a gate. Arrive: a breath, and nobody has come yet. Fight: it is on (also the narrow place and the last gate). Rest: a bench or the cart, with the gates open behind it. Choose: the post, gates open. Hill: past the last gate. */
export const Stage = { Walk: 0, Arrive: 1, Fight: 2, Rest: 3, Choose: 4, Hill: 5 } as const;

/** Things going across the narrow place (Across in data/longway.ts): there while `on`. Up to `from` it is only heard and marked: a lane from (x, z) along (dx, dz), `len` metres. */
export const CROSSING = 12;
/** The last places she has stood, one every 0.35 m: what they walk along. */
export const STEPS = 96;

/** What is kept of a road at its last post. `room` is an index into dungeon.road.rooms; the rest is as in `road`. */
export interface RoadSave { room: number; at: number; way: number[]; who: number[]; lit: number[]; out: number[]; life: number; drinks: number; purse: number; met: number; stone: number; woken: boolean; seconds: number }

export const road = {
  /** On this road at all: false on every other night and job. */
  on: false,
  /** 0 to 8: which stretch; the room she is in (index into dungeon.road.rooms); what it is (Room in data/longway.ts: never Unknown, once she is there); what it stood on the post as. */
  stretch: 0, room: 0, kind: 0, asked: 0,
  stage: 0 as number, /** Seconds in this stage. */ since: 0,
  /** The arms of the post while stage is Rest or Choose: how many, what each says (Room), its room, its gate (dungeon.gates) and where that stands. */
  choices: { n: 0, kind: new Int8Array(3), room: new Int16Array(3), gate: new Int16Array(3), x: new Float32Array(3), z: new Float32Array(3) },
  /** The five places behind her. who: 0 to 11 in WALKER_IDS, -1 nobody. lit: 1 it burns; 0 with somebody there: they sit by the road, at x, z, and may be put right again. */
  walkers: {
    who: new Int8Array(BEHIND).fill(-1), lit: new Uint8Array(BEHIND), x: new Float32Array(BEHIND), z: new Float32Array(BEHIND), /** Before this step, for drawing between two. */ px: new Float32Array(BEHIND), pz: new Float32Array(BEHIND), rot: new Float32Array(BEHIND), /** m/s. */ pace: new Float32Array(BEHIND),
    /** Ducks they have left on this stretch; until when they are down and nothing reaches them; stretches since the light went out. */ ducks: new Uint8Array(BEHIND), down: new Float64Array(BEHIND), out: new Uint8Array(BEHIND),
    /** Up the hill: 1 through their own door. */ home: new Uint8Array(BEHIND),
  },
  /** By place behind her: whether one of the dead has set out for that light, and how nearly it has it (0 to 1). */
  wanted: new Uint8Array(BEHIND), tug: new Float32Array(BEHIND),
  /** Somebody who wants walking stands here, or -1. */
  waits: -1, waitsX: 0, waitsZ: 0,
  /** How strong each walker's gift is now, 0 for none (by walker). What Nobody gives stands under that gift's own name; `today`: which. By Kin: how many lit. */
  gifts: new Float32Array(WALKERS), today: -1, kin: new Uint8Array(3),
  /** Pennies of this evening; at the cart: what stands there (Ware, three of them) and which are gone. */
  purse: 0, wares: new Int8Array(3).fill(-1), sold: new Uint8Array(3),
  /** At the bench: 0 nobody has sat down, 1 she has, 2 a light was put right. */
  bench: 0,
  /** What *not on the map* was (Scene, -1 none), and at the last gate which Ending, -1 before it. */
  scene: -1, /** The scene at x, z has been touched. */ touched: false, sceneX: 0, sceneZ: 0, ending: -1,
  /** The narrow place: Across, and what is on its way. The last gate's wind: from when it blows and from where. */
  across: { kind: 0, on: new Uint8Array(CROSSING), x: new Float32Array(CROSSING), z: new Float32Array(CROSSING), dx: new Float32Array(CROSSING), dz: new Float32Array(CROSSING), len: new Float32Array(CROSSING), from: new Float64Array(CROSSING) },
  gust: { at: 0, angle: 0, walked: 0 },
  /** 0 to 1: how far through this stretch. */
  part: 0,
  /** Whetstones; whether the midwife has been needed; beyond round III: how many steps further. */
  stone: 0, woken: false, further: 0,
  /** How many lights got home, and what it was worth (0 to 100). A bit for each walker who got home for the first time tonight. */
  home: 0, score: 0, first: 0,
  /** Whom she has met on this road: a bit for each. */
  met: 0,
  /** Which rooms she went through, by stretch, -1 not yet: the small drawn road. */
  way: new Int16Array(9).fill(-1),
  /** Blows since the last that was a drum's. The road at its last post, for the save (null before the first); and what a save says of one that was begun, until it is taken up. */
  blows: 0, kept: null as RoadSave | null, resumes: null as RoadSave | null,
  steps: { x: new Float32Array(STEPS), z: new Float32Array(STEPS), head: 0, count: 0 },
};

const W = road.walkers;
/** How many burn behind her. */
export const lights = () => { let n = 0; for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && W.lit[i]) n++; return n; };

/** RoadNews.GotUp (longway.ts). */
const GOT_UP = 72;
/** A blow of hers on one of the dead (damage.ts). */
export function gifted(target: number, amount: number, flags: number): number {
  const { gifts } = road;
  if (flags & HitFlag.Burn) return amount;
  if (gifts[Walker.Knocker]! > 0 && Health.hp[target]! >= Health.max[target]!) amount *= 1 + GIFT.knocker.more * gifts[Walker.Knocker]!;
  if (gifts[Walker.Drummer]! > 0 && ++road.blows >= GIFT.drummer.every) { road.blows = 0; amount *= 1 + GIFT.drummer.more * gifts[Walker.Drummer]!; }
  return amount;
}
/** She would have gone out (damage.ts): once, if the midwife is behind her. */
export function getsUp(g: Game, target: number): boolean {
  if (road.gifts[Walker.Midwife]! <= 0 || road.woken) return false;
  road.woken = true; Health.hp[target] = Health.max[target]! * Math.min(1, GIFT.midwife.health * road.gifts[Walker.Midwife]!); Health.invuln[target] = g.time + GIFT.midwife.peace;
  g.events.emit(Ev.Job, -1, Walker.Midwife, GOT_UP, Transform.x[target], 0, Transform.z[target]);
  g.events.emit(Ev.Heal, target, -1, 0, Transform.x[target], 1.1, Transform.z[target], Health.hp[target]);
  return true;
}
/** Her hand (player/state.ts): what the whetstones and three from the field make of it. */
export const roadHand = () => (road.on ? (1 + R.wares.stone * road.stone) * (road.kin[1]! >= KIN_GIFT.from ? 1 + KIN_GIFT.field : 1) : 1);
/** How much less her skills keep her waiting: the choir. */
export const roadSooner = () => (road.on && road.gifts[Walker.Choir]! > 0 ? 1 - Math.min(0.6, GIFT.choir.sooner * road.gifts[Walker.Choir]! * lights()) : 1);
/** How far her step goes: the ferryman. */
export const roadStep = () => (road.on ? 1 + GIFT.ferryman.further * road.gifts[Walker.Ferryman]! : 1);

/** Read leniently: whatever is not there, or cannot be, is as at the beginning. */
export function readRoad(v: unknown): RoadSave | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>, n = (q: unknown, least: number, most: number, or = least) => (typeof q === 'number' && Number.isFinite(q) ? Math.min(most, Math.max(least, q)) : or), row = (q: unknown, many: number, least: number, most: number, or: number) => Array.from({ length: many }, (_, i) => Math.floor(n(Array.isArray(q) ? q[i] : undefined, least, most, or)));
  if (r.at !== 1) return null;
  const who = row(r.who, BEHIND, -1, WALKERS - 1, -1).map((w, i, a) => (a.indexOf(w) === i ? w : -1));
  return { room: Math.floor(n(r.room, 0, 40)), at: 1, way: row(r.way, 9, -1, 40, -1), who, lit: row(r.lit, BEHIND, 0, 1, 0).map((l, i) => (who[i]! >= 0 ? l : 0)), out: row(r.out, BEHIND, 0, 9, 0), life: n(r.life, 0.05, 1, 1), drinks: Math.floor(n(r.drinks, 0, R.drinks)), purse: Math.floor(n(r.purse, 0, 2000)), met: Math.floor(n(r.met, 0, (1 << WALKERS) - 1)), stone: Math.floor(n(r.stone, 0, 6)), woken: r.woken === true, seconds: Math.floor(n(r.seconds, 0, 36000)) };
}
