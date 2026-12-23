import { ModelId } from '../ids.ts';
import { CROWMAN_SPEC, GLEANER_SPEC, MOWER_SPEC } from './fielddead.ts';
import { FERRYDOG_SPEC, MONITOR_SPEC, SLATE_SPEC } from './schooldead.ts';
import { COALMAN_SPEC, GOOSE_SPEC, LAMPLIGHTER_SPEC, NEIGHBOUR_SPEC } from './snowdead.ts';
import { DROWNED, EELWIFE_SPEC, LOCKMAN_SPEC } from './weir.ts';

/**
 * Every number the dead use. Damage and health are for level 1 and grow with `SCALING`.
 *
 * The yardstick is a level 1 Mourner with 120 health who runs at 5.4 m/s and has a 4.5 m dash.
 * Anything over 10% of that health must be announced at least 0.5 s ahead. We hold every attack to it,
 * so that one rule is true of the whole game: if it is on the floor, get off it.
 */

/** One attack. `contact` is when the clip touches (docs/ART.md); `windup` is when the game lands it, and the clip is played slower or faster up to the contact so the two agree. */
export interface AttackSpec {
  damage: number;
  /** Seconds of warning. Never under 0.5. */
  windup: number;
  /** Contact time inside the clip at normal speed. */
  contact: number;
  /** Seconds after landing before it can do anything else. This is the player's opening. */
  recover: number;
  /** Radius of a circle or cone, length of a line. */
  reach: number;
  /** Cone half angle (radians) or line half width (metres). */
  spread: number;
  /** Knockback in m/s. */
  push: number;
  /** Seconds before the same one may do it again: least and most. */
  rest0: number; rest1: number;
}

export interface EnemySpec {
  name: string;
  hp: number; armor: number; radius: number; mass: number; xp: number;
  /** Damage within about a second that makes it stagger, and how long it staggers. */
  poise: number; stagger: number;
  /** Metres per second: at its chore, and when it wants you. */
  walk: number; run: number;
  /** Ground speed at which the walk and run clips play at normal rate without sliding. */
  walkClip: number; runClip: number;
  /** Radians per second. */
  turn: number;
  /** Notices you this far outside (or, below zero, inside) the edge of your light, when it is facing you. */
  notice: number;
  /** Share of that distance when you come from behind. */
  behind: number;
  attack: AttackSpec; attack2: AttackSpec;
}

/** For places in the table that belong to nobody who fights by it: the boss, the Late House, the heroes and their company. */
const nobody = (name: string): EnemySpec => ({ name, hp: 1, armor: 0, radius: 0.4, mass: 1, xp: 0, poise: 1, stagger: 0, walk: 0, run: 0, walkClip: 1, runClip: 1, turn: 0, notice: 0, behind: 1, attack: none, attack2: none });
const none: AttackSpec = { damage: 0, windup: 1, contact: 1, recover: 0, reach: 0, spread: 0, push: 0, rest0: 1, rest1: 1 };

/** By ModelId. */
export const ENEMIES: readonly EnemySpec[] = [
  { name: 'Mourner', hp: 1, armor: 0, radius: 0.4, mass: 1, xp: 0, poise: 1, stagger: 0, walk: 0, run: 0, walkClip: 1, runClip: 1, turn: 0, notice: 0, behind: 1, attack: none, attack2: none },
  // Thin and stooped. Quick to lunge, falls over if you breathe on it.
  {
    name: 'Tallowed', hp: 38, armor: 0, radius: 0.38, mass: 1, xp: 5, poise: 14, stagger: 0.42,
    walk: 0.95, run: 2.35, walkClip: 1, runClip: 2.37, turn: 5, notice: -1.5, behind: 0.55,
    attack: { damage: 7, windup: 0.5, contact: 0.5, recover: 0.45, reach: 1.9, spread: 0.8, push: 1, rest0: 1.3, rest1: 2.6 },
    attack2: { damage: 10, windup: 0.62, contact: 0.55, recover: 0.7, reach: 4.0, spread: 0.55, push: 4, rest0: 3.5, rest1: 7 },
  },
  // Broad, with a yoke on. Slower and harder to stop, and hits like a sack.
  {
    name: 'Tallowed', hp: 57, armor: 0, radius: 0.46, mass: 1.7, xp: 5, poise: 26, stagger: 0.4,
    walk: 0.85, run: 1.95, walkClip: 0.88, runClip: 2.09, turn: 4, notice: -1.5, behind: 0.55,
    attack: { damage: 10, windup: 0.6, contact: 0.5, recover: 0.6, reach: 2.05, spread: 0.9, push: 2, rest0: 1.6, rest1: 3 },
    attack2: { damage: 14, windup: 0.75, contact: 0.55, recover: 0.95, reach: 3.6, spread: 0.65, push: 6, rest0: 6, rest1: 11 },
  },
  // attack2 is not used.
  {
    name: 'Wickhound', hp: 46, armor: 0, radius: 0.45, mass: 1.1, xp: 7, poise: 16, stagger: 0.5,
    walk: 1.4, run: 7.6, walkClip: 1.38, runClip: 6.62, turn: 9, notice: 3, behind: 0.8,
    attack: { damage: 12, windup: 0.62, contact: 0.45, recover: 0.4, reach: 5.4, spread: 0.6, push: 5, rest0: 2.8, rest1: 5.4 },
    attack2: none,
  },
  // attack is the lob: windup is the release, and the flight comes on top. attack2 is the ladle.
  {
    name: 'Chandler', hp: 54, armor: 0, radius: 0.42, mass: 1.2, xp: 11, poise: 18, stagger: 0.5,
    walk: 1.3, run: 3.5, walkClip: 1.29, runClip: 3.3, turn: 5, notice: 1.5, behind: 0.6,
    attack: { damage: 13, windup: 0.7, contact: 0.6, recover: 0.55, reach: 1.45, spread: 0, push: 1, rest0: 2.6, rest1: 4.2 },
    attack2: { damage: 9, windup: 0.52, contact: 0.4, recover: 0.5, reach: 2.1, spread: 1, push: 6, rest0: 2, rest1: 3 },
  },
  // attack is the slam, attack2 the sweep.
  {
    name: 'Tollman', hp: 260, armor: 0.35, radius: 0.85, mass: 9, xp: 40, poise: 110, stagger: 0.7,
    walk: 1.0, run: 1.75, walkClip: 1.16, runClip: 1.73, turn: 2.4, notice: 0, behind: 0.5,
    attack: { damage: 28, windup: 1.0, contact: 0.95, recover: 0.8, reach: 2.1, spread: 0, push: 10, rest0: 1.2, rest1: 2 },
    attack2: { damage: 20, windup: 0.8, contact: 0.7, recover: 0.7, reach: 3.3, spread: 1.5, push: 9, rest0: 2.4, rest1: 4 },
  },
  ...Array.from({ length: ModelId.Drowned - ModelId.Osmer }, () => nobody('Nobody')),
  DROWNED, EELWIFE_SPEC, LOCKMAN_SPEC, nobody('Nobody'),
  GLEANER_SPEC, CROWMAN_SPEC, MOWER_SPEC, nobody('Nobody'),
  MONITOR_SPEC, SLATE_SPEC, FERRYDOG_SPEC, nobody('Nobody'),
  nobody('Nobody'), nobody('Nobody'),
  NEIGHBOUR_SPEC, LAMPLIGHTER_SPEC, COALMAN_SPEC, GOOSE_SPEC, nobody('Nobody'),
];

/** Per level above the first: health grows faster than damage, so later fights are longer, not unfair. */
export const SCALING = { hp: 0.45, damage: 0.18, xp: 0.15, poise: 0.12 };
export const hpAt = (model: number, level: number) => ENEMIES[model]!.hp * (1 + SCALING.hp * (level - 1));
export const powerAt = (level: number) => 1 + SCALING.damage * (level - 1);
export const xpAt = (model: number, level: number) => Math.round((model === ModelId.Osmer || model === ModelId.Hester || model === ModelId.Harvey || model === ModelId.Allbright || model === ModelId.Perrin ? OSMER_STATS.xp : ENEMIES[model]!.xp) * (1 + SCALING.xp * (level - 1)));

export const PERCEPTION = {
  /** How long the news takes through a pack: nearest first, everyone within about half a second. */
  rippleBase: 0.06, ripplePerMetre: 0.055, rippleMax: 0.55,
  /** The nearest you can be to one that is lying down before it gets up. */
  lying: 3.4,
  /** Gives up after this long without seeing you or hearing you close by, or when you are this far off. */
  forget: 7, tooFar: 32,
  /** Notices you without sight when the walk to you is this short. */
  hearing: 5,
  /** Length of `alert` and `rise`. */
  alert: 0.6, rise: 1.2,
};

/** Metres of floor on the screen from the player: towards the camera, away from it, and to either side. */
export const VIEW = { near: 4.9, far: 9.6, side: 8.8 };

/** A blow that does not stagger still stops a light body for this long. Not in the middle of its own blow, and not a Tollman. */
export const FLINCH = 0.16;

export const CROWD = {
  /** Melee attackers that may be winding up or landing at one moment, and while Osmer is fighting. */
  tokens: 4, tokensWithOsmer: 2,
  /** Least time between two of them starting, so that blows come as a rattle and not as one clap. */
  gap: 0.14,
  /** When this many hunt her within `closeBy` metres and none has begun a blow for `lull` seconds, the next one does not wait for its rest to be over. Else those she knocked back together all catch their breath together. */
  many: 3, closeBy: 3.5, lull: 1.2,
  /** Rings of standing places round the player: distance and how many. */
  ringRadius: [1.32, 2.2, 3.15, 4.15], ringCount: [8, 14, 19, 25],
  /** Seconds between two rounds of handing out places. */
  every: 0.2,
  /** Wants this much air between bodies. */
  air: 0.28,
  /** After a blow this share of them step back for a while and let the next one in. */
  yield: 0.4, yieldFor: 2.2,
};

/** When one of the dead goes for somebody of her company instead of for her. */
export const ALLIES = {
  /** Looks this far for one, this many steps apart. */
  look: 7, every: 12,
  /** That one has to be this much nearer than she is. A headstone counts as this much nearer than it stands. */
  nearer: 0.5, stone: 5,
  /** Keeps to it for this long, least and most, before it looks round again. */
  keep0: 2.5, keep1: 4.5,
};

/** Those who follow a planted Vigil candle, from how far, and how close they stand. */
export const LURE = { radius: 7.5, stand: 1.5, holdAttack: 1.7 };

/** What is left of their speed inside your light with Ede Marsh's Kitchen Lamp. */
export const SLOW_WAX = 0.72;

export const PACE = { /** Metres the walkers go before they turn round unless their spawn says otherwise, and how long they stand there. */ length: 3, pause0: 0.8, pause1: 2.4 };

export const HOUND = {
  /** Circles this far outside the light, never nearer or farther than min and max. */
  outside: 1.6, min: 5, max: 12.5, speed: 3.2, clipSpeed: 2.6,
  /** Leaps from this far. */
  leapFrom: 4.7,
  /** Sits on its haunches this long before it leaves the ground; the flight ends a little after the blow. */
  crouch: 0.28, flight: 0.4, flightSpeed: 12.5,
  /** Running in through the light: chance to baulk, for how long, and longer if you are looking at it. */
  baulk: 0.65, baulk0: 0.35, baulk1: 0.75, faced: 1.6,
  /** With the Goose Cloak on you they circle this much longer, and will not come from in front of you. */
  afraid: 1.8,
  /** At most this many run in at once. */
  rushers: 2,
  /** Head flame outside the light. */
  dim: 0.22,
};

export const CHANDLER = {
  near: 5.5, far: 8.5, max: 11.5, fleeAt: 3.9, fleeFor: 1.7, fleeRest: 4.5,
  /** Flight time by distance. */
  flight0: 0.55, flightPerMetre: 0.045,
  /** Aims this share of the way to where you are going. */
  lead: 0.6,
  /** Two of them never throw closer together than this. */
  gap: 0.45,
  puddleLife: 4.5, puddleDps: 9, puddleRadius: 1.35,
  /** Gravity of the lobbed wax, m/s2. The projectile system must use the same. */
  gravity: 14,
};

export const TOLLMAN = {
  standOff: 2.3, slamAhead: 1.7,
  /** The ring that runs out from the slam: how far, how long after, how much. */
  waveOuter: 5.2, waveDelay: 0.55, waveDamage: 13, wavePush: 5,
  /** Slams until the clapper sticks, and for how long. Without his footing the bell metal does not help him. */
  slams: 3, stuck: 1.5, stuckArmor: 0,
};

export const CORPSE = { dissolve: 1.4, flameOut: 0.35, /** Bosses' helpers and big crowds: over this many bodies the oldest go early. */ max: 48 };

/** Osmer, for a level 5 Mourner with about 190 health who does about 90 damage a second when free to hit. */
export const OSMER_STATS = {
  hp: 6500, armor: 0.1, radius: 1.05, mass: 60, xp: 0, level: 5,
  /** Metres per second and radians per second, and the same for the last phase. */
  walk: 1.5, haste: 2.7, walkClip: 1.2, turn: 2, hasteTurn: 3.2,
  /** Wakes when you are this near, and takes this long to turn round. Keeps within `leash` of the middle of the lamps. */
  wake: 9.5, enter: 2.6, leash: 6.5,
  /** Share of health at which the next phase begins, and how long nothing can hurt him while it does. */
  phase2: 0.68, phase3: 0.36, safe: 1.9,
  /** One huge hit cannot carry him further than this share past the start of a phase. */
  spill: 0.1,
  /** With the wax gone from his face he takes more. */
  bareArmor: -0.15,
  /** Forgets you when you are this far from him for this long. */
  lost: 26, lostFor: 5,
  /** Seconds between the last blow and the last thing he says. */
  thanks: 9,
};

/** Osmer's moves. Damage is absolute, for the level he is met at. */
export const OSMER_MOVES = {
  sweep: { damage: 32, windup: 0.95, contact: 0.8, reach: 5.2, half: 1.1, push: 9, recover: 0.75 },
  /** Spokes of wax out from his hands, then a second set in the gaps of the first. */
  spokes: { damage: 36, windup: 1.25, contact: 1.1, length: 14, half: 0.85, count: 8, again: 0.95, push: 4 },
  /** Rings running outwards, each one shown well before it comes: step out of the first and back in behind it. */
  rings: { damage: 36, windup: 1.3, contact: 1.1, width: 3.3, count: 4, every: 0.62, push: 4 },
  /** How long his hands stay in the wax after the last of it. The big opening. */
  floorRest: 2.2,
  /** The line that pulls you in: speed of the pull, how near, and the longest it lasts. */
  reach: { damage: 14, windup: 0.85, contact: 0.6, length: 11, half: 0.7, pull: 15, stop: 2.4, pullFor: 0.8, recover: 0.9 },
  /** Pairs of blows, each pair aimed afresh with a stride before it. `lead` is the warning before the first. */
  frenzy: { damage: 24, lead: 0.78, first: 0.3, second: 0.7, reach: 3.7, half: 0.8, apart: 0.4, step: 2.4, stride: 0.34, pairs: 3, period: 1.6, push: 4 },
  /** Raises his arms; the first lamp goes at `at`, the others one after another. */
  snuffout: { length: 2.0, at: 1.2, every: 0.4 },
  summon: { length: 1.6, at: 0.8, count: 5, most: 8, first: 2, every: 22, level: 4, radius: 10.5 },
  /** He stops in the middle of it and looks at his hands. */
  falter: 1.7,
  /** Least pause between moves by phase, and how long he will walk after you before he tries something that reaches. */
  breath: [0.7, 0.8, 0.35], patience: 2,
  /** After the third phase's flurries he has nothing left for a moment. */
  spent: 2.6,
};

export const OSMER_LAMPS = {
  /** Armour by number of lamps burning in phase 2, 0 to 4. The dark feeds him; below zero he takes more. */
  armor: [0.7, 0.5, 0.3, 0.1, -0.3],
  /** Seconds to stand by a lamp to light it, how near, and how fast it is forgotten when you step away (share per second). */
  relight: 1.1, near: 2.2, fade: 0.25,
  /** Each lamp relit makes him flinch; all four put him on his knees. */
  flinch: 1.2, allLit: 4,
  /** Puts two of them out again this long after that. */
  again: 16,
  /** Ev.BrazierLit and Ev.BrazierOut carry c = this + lamp: 0 to 2 are the vigil lamps. */
  event: 3,
};

/** What he says, how often: least time between two lines, and between two that nothing in particular has caused. */
export const OSMER_VOICE = { gap: 4.5, idle: 11, sweep: 0.3, low: 0.3 };

/** Moment names for Ev.Speak, in the order of the keys of OSMER in game/text.ts (a test checks it). */
export const OSMER_MOMENTS = ['enter', 'phase1', 'sweep', 'phase2', 'lampsOut', 'lampRelit', 'summon', 'phase3', 'ask', 'playerLow', 'playerDead', 'named', 'end'] as const;
export const Moment = { Enter: 0, Phase1: 1, Sweep: 2, Phase2: 3, LampsOut: 4, LampRelit: 5, Summon: 6, Phase3: 7, Ask: 8, PlayerLow: 9, PlayerDead: 10, Named: 11, End: 12 } as const;

/** What the big ones feel of each class's blows, by ClassId. Whoever can stand off and let others do it (bees, guests) hits a single body longer than the rest do. */
export const FROM_CLASS: readonly number[] = [1, 1, 1, 0.86, 0.8, 1];

/** Those of the dead that are big, whatever the place: they are somebody, and count for more. */
export const BIG: readonly number[] = [ModelId.Tollman, ModelId.Lockman, ModelId.Mower, ModelId.Monitor, ModelId.Coalman];

/** The well-remembered (docs/NIGHTS.md, 2): how much more of everything they are, and how many come. */
export const REMEMBERED = {
  scale: 1.3, scaleBig: 1.15, hp: 6, hpBig: 2.5, damage: 1.3, poise: 3, mass: 2, wide: 1.15, glow: 0.4,
  /** The single one of the first night. */
  firstHp: 4,
  /** From night 2 on this many, one more every other night, and never more than `most`. */
  many: 3, most: 8,
  /** From this night on, the chance of a second trait. */
  twoFrom: 5, two: 0.35, twoMore: 0.05, twoMost: 0.6,
  /** She is told of one when it wakes, or when she is this near and can see it. */
  told: 13,
  /** What it leaves: pennies, more for each night, and the chance that the thing is cherished. */
  pennies: 40, penniesMore: 6, cherished: 0.25,
} as const;

/** What each trait does. Everything that hurts is on the floor for at least half a second first. */
export const TRAITS_DO = {
  /** Armour while the plates are whole, seconds they stay broken, and how many light blows do what one heavy one does. */
  plates: { armor: 0.75, broken: 5, light: 14 },
  /** The second blow: seconds after the first, and its share of the damage. */
  twice: { after: 0.6, share: 0.8 },
  stove: { every: 0.45, step: 0.55, radius: 0.75, warn: 0.6, damage: 2, dps: 9, life: 3 },
  /** Metres, and Flame a second. */
  cold: { radius: 3.8, flame: 9, tell: 1 },
  backDoor: { every: 6.5, first: 2.5, behind: 1.9, warn: 0.8, radius: 1.5, damage: 11, push: 5, near: 11, then: 0.5 },
  /** Those within `radius` take this share of a blow. */
  lookedAfter: { radius: 5, share: 0.5, tell: 1 },
  /** Comes apart at this share of its health, and what each half keeps of size and health. */
  twins: { at: 0.5, scale: 0.88, hp: 0.8, apart: 1.1 },
  /** Left alone for `after` seconds it grows, from 0 to 1 in 1 / rate seconds; at 1 it has this much more size and damage. */
  toldNot: { after: 2, rate: 0.14, shrink: 0.6, scale: 0.35, damage: 0.7 },
  /** How much faster, up to `top` metres a second, and how much shorter it rests. */
  late: { speed: 1.9, top: 4.9, least: 1.15, rest: 0.75 },
  knewAll: { every: 9, first: 2, call: 1.2, hears: 18, come: 3, times: 3, ring: 2.8, hp: 0.6 },
  letGo: { every: 7, first: 1, warn: 0.9, radius: 6, near: 5.5, damage: 6, pull: 15, stop: 1.7, pullFor: 0.45 },
  temper: { warn: 1.1, radius: 3.4, damage: 18, push: 8 },
} as const;

/** What the conditions of a notice do to the dead and to her (docs/NIGHTS.md, 3). */
export const CONDITIONS_DO = {
  dogs: { turned: 0.45, gone: 0.3, rushers: 3 },
  noMoon: { light: 0.5 },
  /** Seconds until they get up again, and what they get up with. */
  again: { after: 1.5, hp: 0.45, damage: 0.8 },
  warm: { longer: 3 },
  shortOfOil: { flame: 0.5, skills: 1.5 },
  anybody: { times: 2 },
  /** From this second on, this much more each minute, up to `most`: whoever is slow, or has gone out a few times, still gets there. */
  midnight: { from: 480, more: 0.15, most: 0.6 },
  bigFamily: { packs: 1.5, hp: 0.75, damage: 0.9 },
  /** Packs of at least `from` get a big one, a little less stubborn than usual. */
  outing: { from: 3, hp: 0.7 },
  coffee: { speed: 1.25 },
  thinSkin: { both: 2 },
  fog: { light: 0.7, sight: 0.5, far: 12 },
  quiet: { packs: 1.35, sight: 0.4, hears: 3.5 },
  /** No pack grows past this many by a condition: the picture has to be drawn, too. */
  mostInPack: 40,
} as const;
