import { Color } from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/math.ts';
import { AreaId } from '../game/ids.ts';
import { Condition } from '../game/data/nights.ts';
import type { Game } from '../game/game.ts';
import { Transform } from '../game/components.ts';
import { hall, HallRoom, hallRoomAt } from '../game/notice/hall.ts';
import { SCHOOL_DAY, SCHOOL_SKY, between, goldUp, whiteLeft } from './dawn_school.ts';
import { JOB_AIR } from './jobsky.ts';
import type { Pipeline } from './pipeline.ts';
import { FILM, type Film } from './post/finish.ts';
import type { Sky } from './sky.ts';
import type { CameraRig } from './camera.ts';
import { sky as air, skyAt, tonight } from '../game/weather.ts';
import { BOLT, SKIES, moonThrough } from './weather.ts';
import { AIR, MORNING } from './river.ts';
import { BEFORE, CLOUDLESS, DAY, RED_SUN, SUN, TURNS_AT, moonLeft, morningOf, sunUp, towardsMorning } from './dawn.ts';

/** What the picture is made of besides lights: the abbey is cold between its flames, the Late House is warm all through. */
export interface Look { fog: Color; density: number; haze: number; tint: Color; night: number; saturation: number; vignette: number; exposure: number; near: number; /** The moon: its colour, and how strong it comes in. */ moon: Color; /** How bright its light hangs in the air. */ shafts: number; /** Air that is clear round her and shut from `from` metres on: how much thicker it is out there. */ wall?: number; from?: number; /** How fast the haze thins out upwards. */ ground?: number; /** Dust that only shows in the rays of a low sun, and what the haze is worth in them (sunrays.ts). */ dust?: number; /** The film's curve, 0 for none, and how dark it is where things meet. */ contrast?: number; ao?: number; /** How much puddles mirror. */ mirror?: number; /** The beams of a job that has a sky of its own (jobsky.ts), as BEAMS. */ beam?: { air: number; low: number; top: number }; /** What it is filmed on (post/finish.ts), and how fast the air thickens away from her (post/mist.ts). */ film?: Film; far?: number }
const on = (dark: readonly [number, number, number], light: readonly [number, number, number]): Film => ({ dark: new Color(...dark), light: new Color(...light) });
const ABBEY: Look = { fog: new Color(0.05, 0.085, 0.145), density: 0.02, haze: 0.22, tint: new Color(1, 1, 1), night: 1, saturation: 0.94, vignette: 0.32, exposure: 1, near: 1, moon: new Color(0.55, 0.72, 1).multiplyScalar(5.5), shafts: 1.5, film: on([0.89, 0.99, 1.14], [1.06, 1.0, 0.91]), far: 0.014 };
/** Out of doors under a moon: greener, and the mist lies low on the water. */
const WEIR: Look = { fog: new Color(0.040, 0.092, 0.084), density: 0.020, haze: 0.24, tint: new Color(0.86, 1.02, 0.80), night: 1.36, saturation: 0.98, vignette: 0.34, exposure: 1.10, near: 1, moon: new Color(0.62, 0.92, 0.80).multiplyScalar(4.7), shafts: 0.7, film: on([0.90, 1.01, 1.05], [1.05, 1.0, 0.93]), far: 0.016 };
/** An August evening: the sun is red gold and nearly down, whatever it does not reach is blue, and there is dust in between. */
const FIELD: Look = { fog: new Color(0.15, 0.092, 0.066), density: 0.010, haze: 0.16, tint: new Color(1.02, 1.00, 1.16), night: 1.18, saturation: 1.0, vignette: 0.32, exposure: 1.18, near: 1, moon: new Color(1, 0.545, 0.215).multiplyScalar(10.2), shafts: 1, dust: 0.0165, contrast: 0.30, ao: 1.5, film: on([0.93, 0.98, 1.12], [1.05, 1.0, 0.92]), far: 0.007 };
/** The same evening, once Harvey has looked at the sun: it is redder, lower and longer. Then it has set, and what is left is the blue behind the hill. */
const LATE: Look = { fog: new Color(0.17, 0.074, 0.050), density: 0.014, haze: 0.19, tint: new Color(1.02, 0.92, 1.26), night: 1.34, saturation: 1.05, vignette: 0.40, exposure: 1.06, near: 1, moon: new Color(1, 0.30, 0.085).multiplyScalar(8.6), shafts: 1, dust: 0.020, contrast: 0.30, ao: 1.5, film: on([0.95, 0.96, 1.14], [1.06, 0.99, 0.90]), far: 0.008 };
const DUSK: Look = { fog: new Color(0.055, 0.066, 0.105), density: 0.016, haze: 0.14, tint: new Color(0.86, 0.98, 1.34), night: 1.25, saturation: 0.9, vignette: 0.40, exposure: 1.02, near: 1, moon: new Color(0.55, 0.36, 0.46).multiplyScalar(0.7), shafts: 1, dust: 0.004, contrast: 0.22, ao: 1.4, film: on([0.90, 0.98, 1.15], [1.05, 1.0, 0.94]), far: 0.012 };
/** Four in the afternoon in November, on the river: white air with dark things in it. What is near is plain; what is far is a shape first. */
const SCHOOL: Look = { fog: new Color(0.66, 0.72, 0.76), density: 0.0088, haze: 0.24, tint: new Color(1.62, 1.26, 0.96), night: 1.72, saturation: 1.0, vignette: 0.30, exposure: 1.10, near: 1, moon: new Color(1, 0.925, 0.79).multiplyScalar(10.5), shafts: 1.25, wall: 13, from: 11, ao: 1.75, contrast: 0.34, mirror: 0.34, film: on([0.94, 0.99, 1.08], [1.04, 1.0, 0.94]), far: 0.003 };
/** A village under snow, late: deep blue, and whatever burns is gold. The snow keeps what light there is, so the night itself is bright and nothing else is. */
const ROUND: Look = { fog: new Color(0.034, 0.056, 0.112), density: 0.015, haze: 0.34, tint: new Color(0.50, 0.80, 1.36), night: 0.42, saturation: 1.04, vignette: 0.42, exposure: 1.04, near: 1, moon: new Color(0.36, 0.60, 1).multiplyScalar(2.3), shafts: 0.5, film: on([0.88, 0.98, 1.16], [1.07, 1.0, 0.89]), far: 0.01 };
/** The small jobs are done at night, each under its own (by JobId). The road by the Toll House: clear, blue, a big moon and the frost not come yet. */
const ROAD: Look = { fog: new Color(0.030, 0.048, 0.098), density: 0.013, haze: 0.2, tint: new Color(0.66, 0.90, 1.46), night: 0.86, saturation: 1.02, vignette: 0.38, exposure: 1.12, near: 1, moon: new Color(0.52, 0.72, 1).multiplyScalar(7.4), shafts: 1, dust: 0.015, contrast: 0.32, ao: 1.5, mirror: 0.3, film: on([0.88, 0.99, 1.15], [1.05, 1.0, 0.92]), far: 0.012 };
/** The Quarry: a hole with stone dust in the air, paler and drier than the abbey. */
const PIT: Look = { fog: new Color(0.074, 0.080, 0.096), density: 0.016, haze: 0.25, tint: new Color(0.86, 0.96, 1.16), night: 0.72, saturation: 0.94, vignette: 0.40, exposure: 1.12, near: 1, moon: new Color(0.84, 0.92, 1).multiplyScalar(6.4), shafts: 1.15, contrast: 0.36, ao: 1.6, mirror: 0.42, beam: { air: 0.0085, low: 0.14, top: 9.5 }, film: on([0.93, 0.99, 1.09], [1.04, 1.0, 0.94]), far: 0.012 };
/** The Top Orchard: a cold violet under white blossom. */
const BLOSSOM: Look = { fog: new Color(0.064, 0.054, 0.120), density: 0.013, haze: 0.2, tint: new Color(0.80, 0.80, 1.56), night: 0.74, saturation: 1.04, vignette: 0.36, exposure: 1.12, near: 1, moon: new Color(0.70, 0.68, 1).multiplyScalar(6.8), shafts: 1, dust: 0.015, contrast: 0.34, ao: 1.5, film: on([0.96, 0.95, 1.15], [1.04, 0.99, 0.95]), far: 0.012 };
/** The Sea Gate: salt green and wet, with the wind off the water. */
const SALT: Look = { fog: new Color(0.026, 0.074, 0.088), density: 0.017, haze: 0.25, tint: new Color(0.70, 1.02, 1.10), night: 0.92, saturation: 1.0, vignette: 0.38, exposure: 1.12, near: 1, moon: new Color(0.56, 0.92, 1).multiplyScalar(5.8), shafts: 0.9, film: on([0.87, 1.01, 1.09], [1.05, 1.0, 0.92]), far: 0.014 };
/** The Wake: the middle of the night on the green, clear and still, with one warm thing in it. */
const VIGIL: Look = { fog: new Color(0.034, 0.042, 0.084), density: 0.012, haze: 0.18, tint: new Color(0.70, 0.94, 1.34), night: 0.88, saturation: 1.04, vignette: 0.42, exposure: 1.12, near: 1, moon: new Color(0.50, 0.68, 1).multiplyScalar(4.6), shafts: 1, dust: 0.015, contrast: 0.32, ao: 1.5, film: on([0.88, 0.98, 1.16], [1.07, 1.0, 0.90]), far: 0.012 };
/** The Long Way Home: late, no lamps, a small high moon behind thin cloud. What is lit is lit by whoever walks. */
const LONGWAY: Look = { fog: new Color(0.040, 0.054, 0.094), density: 0.014, haze: 0.24, tint: new Color(0.86, 0.98, 1.24), night: 1.18, saturation: 0.98, vignette: 0.36, exposure: 1.16, near: 1, moon: new Color(0.62, 0.78, 1).multiplyScalar(6.8), shafts: 1, dust: 0.013, contrast: 0.28, ao: 1.5, mirror: 0.36, beam: { air: 0.013, low: 0.24, top: 9 }, film: on([0.90, 0.99, 1.13], [1.05, 1.0, 0.92]), far: 0.012 };
/**
 * The Night of the Notice (docs/NOTICE.md): blue before the door, with the last of the day in it; gold inside, as at the Late House and more of it; nothing but what she
 * carries once a room has gone out; and a grey morning. In this order in EVENING, and `before` goes from one to the other as she does.
 */
const DUSK_BLUE: Look = { fog: new Color(0.052, 0.078, 0.180), density: 0.014, haze: 0.22, tint: new Color(0.88, 1.10, 1.95), night: 1.12, saturation: 1.06, vignette: 0.32, exposure: 1.12, near: 1, moon: new Color(0.80, 0.50, 0.92).multiplyScalar(4.6), shafts: 0.9, film: on([0.92, 0.96, 1.18], [1.05, 1.0, 0.92]), far: 0.01 };
const GOLDEN: Look = { fog: new Color(0.088, 0.064, 0.056), density: 0.012, haze: 0.30, tint: new Color(2.7, 1.42, 0.98), night: 1.0, saturation: 1.08, vignette: 0.32, exposure: 1.14, near: 1, moon: new Color(0.26, 0.46, 1).multiplyScalar(8), shafts: 1.2, contrast: 0.34, ao: 1.6, mirror: 0.4, beam: { air: 0.013, low: 0.20, top: 8 }, film: on([0.94, 0.98, 1.08], [1.05, 1.0, 0.92]), far: 0.007 };
const GONE: Look = { fog: new Color(0.016, 0.020, 0.030), density: 0.030, haze: 0.16, tint: new Color(0.55, 0.66, 0.9), night: 0.34, saturation: 0.82, vignette: 0.52, exposure: 1, near: 1, moon: new Color(0.42, 0.52, 0.95).multiplyScalar(0.5), shafts: 0.3 };
const GREY: Look = { fog: new Color(0.30, 0.36, 0.44), density: 0.012, haze: 0.2, tint: new Color(1.22, 1.42, 1.72), night: 2.2, saturation: 0.96, vignette: 0.24, exposure: 1.1, near: 1, moon: new Color(1, 0.72, 0.42).multiplyScalar(6.5), shafts: 0.3 };
/** How fast the air of the next room is there, a second. */
const TURNS = 1.5;
function towards(l: Look, to: Look, k: number) {
  l.fog.lerp(to.fog, k); l.tint.lerp(to.tint, k); l.moon.lerp(to.moon, k); l.density = lerp(l.density, to.density, k); l.haze = lerp(l.haze, to.haze, k); l.night = lerp(l.night, to.night, k);
  l.saturation = lerp(l.saturation, to.saturation, k); l.vignette = lerp(l.vignette, to.vignette, k); l.exposure = lerp(l.exposure, to.exposure, k); l.shafts = lerp(l.shafts, to.shafts, k);
}
/**
 * The Pouring Hall (engine/hallfloor.ts) is lit by its vats, and the night comes in only where the vault is open: factors on whatever the weather is. `falls` is how
 * fast the haze thins out upwards: it lies on the floor there, and the vats burn in it.
 */
const POURING = { night: 0.60, tint: new Color(0.76, 0.96, 1.28), moon: 1.0, fog: new Color(0.42, 0.44, 0.52), density: 1.30, haze: 1.15, shafts: 1.25, falls: 0.85, saturation: 1.08, vignette: 0.10, exposure: 1.20, ao: 1.75, contrast: 0.42, /** Her lantern, beside such fires. */ lantern: 0.66 } as const;
const AT_WORK: readonly Look[] = [ABBEY, ROAD, PIT, BLOSSOM, SALT, VIGIL, LONGWAY, ABBEY];
/**
 * Beams (Pipeline.beamNode). `moon` and `sun`: the dust that shows in them, `air`, up to `top` metres (the moon's as it is beside the vats; the other halls have half as much again), and what the low haze is worth in them. `field`: how deep scarecrows, trees and ricks cut into the
 * rays of the Long Field (sunrays.ts); 0: not at all. `inRain`: what a wet morning leaves of the sun.
 */
const BEAMS = { moon: { air: 0.0125, low: 0.32, top: 9 }, sun: { air: 0.0046, low: 0.15, top: 10.5 }, field: 0.94, inRain: 0.35 } as const;
const FROM_ABOVE = { sun: SUN, red: RED_SUN, before: BEFORE, day: DAY } as const;
/** How deep the lanes are that roofs and trees cut into the moonlit air of the Round. */
const LANES = 0.75;
/** Seconds the sun takes for either. */
const SINKS = 3.2;
/**
 * What a lamp does for its whole hall, and for the way to it, for as long as one stays there: the night comes a little nearer and warmer, the
 * air clears and the colours come back. It is only in the numbers of the picture and costs nothing. `night` and `moon` by colour, the rest are factors, `vignette` is taken off.
 */
interface Lit { night: Color; moon: Color; fog: Color; density: number; saturation: number; vignette: number; exposure: number; /** Of the shut air, what stays. */ wall?: number }
const LIT: readonly Lit[] = [
  { night: new Color(1.86, 1.36, 0.98), moon: new Color(1.12, 1.06, 1), fog: new Color(1.7, 1.05, 0.66), density: 0.72, saturation: 1.12, vignette: 0.10, exposure: 1.08 },
  { night: new Color(1.62, 1.34, 1.16), moon: new Color(1.34, 1.30, 1.24), fog: new Color(1.6, 1.12, 0.92), density: 0.62, saturation: 1.12, vignette: 0.10, exposure: 1.08 },
  { night: new Color(1.34, 1.20, 0.98), moon: new Color(1.14, 1.16, 1.12), fog: new Color(1.1, 1.0, 0.8), density: 0.65, saturation: 1.12, vignette: 0.12, exposure: 1.05 },
  { night: new Color(1.30, 1.16, 1.0), moon: new Color(1.16, 1.12, 1.02), fog: new Color(0.62, 0.62, 0.66), density: 0.5, saturation: 1.2, vignette: 0.06, exposure: 1.04, wall: 0.12 },
  { night: new Color(1.30, 1.10, 0.90), moon: new Color(1.12, 1.08, 1), fog: new Color(1.5, 1.06, 0.76), density: 0.7, saturation: 1.1, vignette: 0.12, exposure: 1.06 },
];
const WHITE = new Color(1, 1, 1);
/** What is added while the last of a hall goes. */
const UP = { exposure: 0.16, night: 0.3, vignette: 0.1 } as const;
/** How quickly it comes, a second, and how quickly it is left behind. */
const BRIGHTENS = 1.5, LEAVES = 1.1;
/** What her lantern is worth where the sun still shines. */
const LANTERN_BY_DAY = 0.55, LANTERN_IN_FOG = 0.75;
/** By AreaId. */
const OUTSIDE: readonly Look[] = [ABBEY, WEIR, FIELD, SCHOOL, ROUND];
const HOUSE: Look = { fog: new Color(0.060, 0.044, 0.036), density: 0.016, haze: 0.26, tint: new Color(1.75, 0.98, 0.62), night: 0.54, saturation: 1.06, vignette: 0.32, exposure: 1.22, near: 1.08, moon: new Color(0.50, 0.70, 1).multiplyScalar(6.5), shafts: 1.6, dust: 0.022, ao: 1.7, contrast: 0.36, mirror: 0.10, film: on([0.96, 0.98, 1.05], [1.05, 1.0, 0.92]), far: 0.006 };
/** How the lantern burns at home: the hearth is the light there. */
export const LANTERN_AT_HOME = 0.3;
/** How far the camera leans from her towards the middle of the house, 0..1. */
const LEAN = 0.55;
/** And a little towards the near corner, because the lower edge of the picture belongs to the candle and the skills. */
const NEARER = 1.1;
/** Seconds the glow takes to clear once she is through. */
const CLEAR = 0.7;
/** How warm the middle of the picture glows on the sill, and how much of the light goes out of everything meanwhile: the cut happens in the dark of the doorway, not in a white flash. */
const GLOW = 0.075, DARK = 0.82;

/**
 * Two of the notices change the air itself (docs/NIGHTS.md, 3). No moon: the holes in the vault stay dark and the night gives half of what it did, so that
 * only what burns is seen. Fog: grey, thick and a little lighter, open round the hero and shut from `from` metres on.
 */
interface Weather { moon: number; night: number; density: number; haze: number; wall: number; from: number; fog: Color; saturation: number; vignette: number; exposure: number }
const CLEAR_NIGHT: Weather = { moon: 1, night: 1, density: 1, haze: 1, wall: 0, from: 7, fog: new Color(1, 1, 1), saturation: 1, vignette: 0, exposure: 1 };
const NO_MOON: Weather = { moon: 0, night: 0.4, density: 0.8, haze: 0.85, wall: 0, from: 7, fog: new Color(0.5, 0.42, 0.42), saturation: 1, vignette: 0.12, exposure: 1.04 };
const FOG: Weather = { moon: 0.4, night: 0.8, density: 1.25, haze: 1.15, wall: 11, from: 4.2, fog: new Color(1.9, 1.5, 1.12), saturation: 0.8, vignette: 0, exposure: 1 };
/** How long the light sinks when a stub of candle has burned down, and how long it takes to come up on the next stair of a sitting. */
const DIP = 2.6, COMES_UP = 3;

/** Going through a door: the wash, the cut of the camera, and the change of weather. Nothing here compiles or uploads anything. */
export class Mood {
  private home: boolean | null = null;
  private wash = 0;
  private weather = CLEAR_NIGHT; private stubs = 0; private world: Game['world'] | null = null;
  private outside = ABBEY;
  /** What the evening of the Long Field looks like just now, and how far it has got towards `level.evening`. */
  private readonly dusk: Look = { ...FIELD, fog: FIELD.fog.clone(), tint: FIELD.tint.clone(), moon: FIELD.moon.clone() }; private late = 0;
  /** How much of its lamp's light the place she is in has, 0..1. */
  private lit = 0; private readonly by = new Color();
  /** Whose lamps these are, by AreaId, and what the clouds leave of the moon. */
  private lamplit = 0; private through = 1; /** How far film and air go towards the place's this time: all the way at a door. */ private turn = 1;
  /** How far she is into the Pouring Hall, 0..1. */
  private poured = 0;
  /** How far the morning has come, 0..1 (dawn.ts), and whether a picture holds it still. */
  dawn = 0; held = false;
  /** BEAMS.field, for pictures of before and after. */ lanes: number = BEAMS.field;
  /** The light comes up for a moment, 0..1 (engine/moments.ts). */
  lift = 0;
  /** How brightly her lantern burns in this air. */
  lantern = 1;
  /** Seconds since a stub burned down and since she stepped on to a further stair, far beyond their time when neither is so. */
  private readonly since = new Float32Array([99, 99, 1]);

  /** Before the camera moves. */
  before(g: Game, rig: CameraRig, dt: number, calm = false) {
    skyAt(g.time, calm); this.turn = g.world !== this.world || g.home.inside !== this.home ? 1 : 1 - Math.exp(-1.2 * dt);
    this.outside = g.run.job ? (g.run.job === 6 && g.run.area === AreaId.Snow ? ROUND : AT_WORK[g.run.job]!) : (tonight.id > 0 && tonight.area === g.run.area ? SKIES[g.run.area]?.[tonight.id - 1] : null) ?? OUTSIDE[g.run.area] ?? ABBEY;
    this.lamplit = g.run.job ? OUTSIDE.indexOf(this.outside) : g.run.area; this.through = moonThrough(g.time);
    if (g.dungeon.notice && g.player >= 0) { this.outside = this.evening(g, dt); this.lamplit = -1; }
    if (g.world !== this.world) this.late = g.level.evening;
    this.late += clamp(g.level.evening - this.late, -dt / SINKS, dt / SINKS);
    if (this.late > 0 && this.outside === FIELD) this.outside = this.sinking(this.late);
    // The three halls and the ways to them have a lamp; the court between them has a third of each.
    const { lamps, place, lampsLit } = g.level; let has = lampsLit / 3 * 0.6;
    for (let i = 0; i < lamps.length; i++) if (g.dungeon.lamps[i]!.place === place) has = lamps[i]!.lit ? 1 : 0;
    const wax = g.level.place === 'pouring' && g.run.area === AreaId.Abbey && !g.run.job && !g.dungeon.notice && !g.home.inside ? 1 : 0;
    this.poured = g.world !== this.world ? wax : damp(this.poured, wax, 2.2, dt);
    // When she has turned the landing lamp down, the fog goes, and there is the other bank.
    if (!g.run.job && g.run.area === AreaId.School && g.level.state === 'ended') has = 1;
    this.lit = g.world !== this.world ? has : damp(this.lit, has, has > this.lit ? BRIGHTENS : LEAVES, dt);
    this.lantern = g.home.inside ? LANTERN_AT_HOME : g.run.job ? 1 : g.run.area === AreaId.Field ? lerp(LANTERN_BY_DAY, 1, Math.max(0, this.late - 1)) : g.run.area === AreaId.School ? LANTERN_IN_FOG : 1;
    this.lantern *= lerp(1, POURING.lantern, this.poured);
    if (!this.held) this.dawn = g.world !== this.world ? morningOf(g) : towardsMorning(this.dawn, morningOf(g), dt);
    if (g.world !== this.world) { this.world = g.world; this.stubs = g.run.stubs; this.since[0] = 99; this.since[1] = g.run.depth > 0 && g.level.seconds < 1 ? 0 : 99; }
    const c = g.run.notice ? g.run.notice.condition : -1, t = this.since;
    this.weather = g.home.inside ? CLEAR_NIGHT : c === Condition.noMoon ? NO_MOON : c === Condition.fog ? FOG : CLEAR_NIGHT;
    if (g.run.stubs < this.stubs) t[0] = 0;
    this.stubs = g.run.stubs;
    t[0] = t[0]! + dt; t[1] = t[1]! + dt;
    // Down quickly, and slowly up again.
    t[2] = damp(t[2]!, t[0]! < 0.9 ? 0.42 : 1, t[0]! < 0.9 ? 6 : 2.2, dt);
    const { inside, passing } = g.home, came = inside && this.home !== true;
    if (inside !== this.home) {
      const first = this.home === null;
      this.home = inside;
      if (g.player >= 0 && !inside) rig.snap(Transform.x[g.player]!, Transform.z[g.player]!);
      if (!first) this.wash = 1;
    }
    // At home the camera leans towards the middle of the room, so that the fire is in the picture from every corner.
    const r = inside && g.dungeon.home ? g.dungeon.rooms[g.dungeon.home.room]! : null;
    rig.pull = r ? LEAN : 0;
    if (r) { rig.pullX = r.x + r.w * 0.5 + NEARER; rig.pullZ = r.z + r.d * 0.5 + NEARER; if (came) rig.snap(lerp(Transform.x[g.player]!, rig.pullX, LEAN), lerp(Transform.z[g.player]!, rig.pullZ, LEAN)); }
    if (passing > 0) this.wash = passing * passing;
    else this.wash = Math.max(0, this.wash - dt / CLEAR);
  }
  /** The air of the Night of the Notice, as it is where she stands. */
  private readonly eve: Look = { ...GOLDEN, fog: GOLDEN.fog.clone(), tint: GOLDEN.tint.clone(), moon: GOLDEN.moon.clone() }; private readonly wanted: Look = { ...GOLDEN, fog: GOLDEN.fog.clone(), tint: GOLDEN.tint.clone(), moon: GOLDEN.moon.clone() }; private stood = 0;
  /** How far she is out of the halls, 0..1, and by which end: 1 the porch, 2 the road. */ private outdoors = 0; private way = 1;
  private evening(g: Game, dt: number): Look {
    const r = hallRoomAt(g.dungeon, Transform.x[g.player]!, Transform.z[g.player]!); if (r >= 0) this.stood = r;
    const at = this.stood; towards(this.wanted, at === HallRoom.Porch ? DUSK_BLUE : at === HallRoom.Road ? GREY : GOLDEN, 1);
    if (at !== HallRoom.Porch && at !== HallRoom.Road) towards(this.wanted, GONE, 1 - hall.now[at]!);
    const out = at === HallRoom.Porch ? 1 : at === HallRoom.Road ? 2 : 0, fresh = g.world !== this.world; if (out && (fresh || this.outdoors === 0)) this.way = out;
    this.outdoors = fresh ? (out ? 1 : 0) : clamp(this.outdoors + (out === this.way ? dt : -dt) * 0.6, 0, 1);
    towards(this.eve, this.wanted, g.world !== this.world ? 1 : 1 - Math.exp(-TURNS * dt)); return this.eve;
  }
  private sinking(late: number): Look {
    const a = late <= 1 ? FIELD : LATE, b = late <= 1 ? LATE : DUSK, k = smooth(0, 1, late <= 1 ? late : late - 1), l = this.dusk;
    l.fog.lerpColors(a.fog, b.fog, k); l.tint.lerpColors(a.tint, b.tint, k); l.moon.lerpColors(a.moon, b.moon, k);
    l.density = lerp(a.density, b.density, k); l.haze = lerp(a.haze, b.haze, k); l.night = lerp(a.night, b.night, k); l.saturation = lerp(a.saturation, b.saturation, k);
    l.vignette = lerp(a.vignette, b.vignette, k); l.exposure = lerp(a.exposure, b.exposure, k); l.shafts = lerp(a.shafts, b.shafts, k);
    l.dust = lerp(a.dust!, b.dust!, k); l.contrast = lerp(a.contrast!, b.contrast!, k); l.ao = lerp(a.ao!, b.ao!, k);
    return l;
  }
  /** After everybody else has set what they set. */
  after(pipeline: Pipeline, sky: Sky, rig: CameraRig, calm = false) {
    const l = this.home ? HOUSE : this.outside, w = this.wash, a = this.weather, b = LIT[this.home ? -1 : this.lamplit] ?? LIT[2]!, k = this.home ? 0 : this.lit * (1 - Math.min(1, this.late)), t = this.by;
    (sky.color.value as Color).copy(l.moon).multiplyScalar(a.moon).multiply(t.lerpColors(WHITE, b.moon, k)); pipeline.shaftStrength.value = l.shafts; pipeline.fogFall.value = l.ground ?? 0.42;
    // Clouds before the moon, and lightning: it comes in where the moon does, and a little of it everywhere.
    const bolt = this.home ? 0 : air.flash; if (!this.home) { sky.color.value.multiplyScalar(this.through); if (bolt > 0) sky.color.value.add(t.copy(BOLT.moon).multiplyScalar(bolt)); }
    (pipeline.fogTint.value as Color).copy(l.fog).multiply(a.fog).multiply(t.lerpColors(WHITE, b.fog, k)); pipeline.fogDensity.value = l.density * a.density * lerp(1, b.density, k); pipeline.fogLightStrength.value = l.haze * a.haze; const shut = (l.wall ?? 0) * lerp(1, b.wall ?? 1, k); pipeline.fogWall.value = Math.max(shut, a.wall); pipeline.fogFrom.value = a.wall > shut ? a.from : l.from ?? a.from;
    pipeline.saturation.value = l.saturation * a.saturation * lerp(1, b.saturation, k); pipeline.vignette.value = l.vignette + a.vignette - b.vignette * k - UP.vignette * this.lift;
    const over = w * w * (3 - 2 * w), up = (0.18 + 0.82 * smooth(0, COMES_UP, this.since[1]!)) * (1 + UP.exposure * this.lift);
    pipeline.exposure.value = l.exposure * lerp(1, b.exposure, k) * a.exposure * (1 - DARK * over) * up * (this.since[0]! < DIP * 2 ? this.since[2]! : 1); pipeline.wash.value = calm ? 0 : over * GLOW;
    sky.tint.value.copy(l.tint).multiply(t.lerpColors(WHITE, b.night, k)); sky.night.value *= l.night * a.night * (1 + UP.night * this.lift) * (1 + BOLT.night * bolt); rig.closer = l.near;
    const q = this.home ? 0 : this.poured, H = POURING; pipeline.aoStrength.value = lerp(l.ao ?? 1.15, H.ao, q); pipeline.contrast.value = lerp(l.contrast ?? 0, H.contrast, q); pipeline.aoNear.value = lerp(sky.own ? 0.6 : 0, 0.6, q); pipeline.mirrored.value = lerp(l.mirror ?? 0, 0.38, q);
    if (sky.river && !this.home) { pipeline.mirrored.value = AIR.mirrored; pipeline.aoStrength.value = AIR.ao; pipeline.aoNear.value = 0.5; pipeline.contrast.value = AIR.contrast; }
    if (!this.home && this.outside === ROUND) pipeline.mirrored.value = 0.42; // the ice of the pond (snowground.ts)
    if (q > 0.001) {
      sky.tint.value.multiply(t.lerpColors(WHITE, H.tint, q)); sky.night.value *= lerp(1, H.night, q); sky.color.value.multiplyScalar(lerp(1, H.moon, q));
      pipeline.fogTint.value.multiply(t.lerpColors(WHITE, H.fog, q)); pipeline.fogDensity.value *= lerp(1, H.density, q); pipeline.fogLightStrength.value *= lerp(1, H.haze, q); pipeline.fogFall.value = lerp(pipeline.fogFall.value, H.falls, q); pipeline.shaftStrength.value *= lerp(1, H.shafts, q);
      pipeline.saturation.value *= lerp(1, H.saturation, q); pipeline.vignette.value += H.vignette * q; pipeline.exposure.value *= lerp(1, H.exposure, q);
    }
    { const f = l.film ?? FILM, m = pipeline.mist; (pipeline.filmDark.value as Color).lerp(f.dark, this.turn); (pipeline.filmLight.value as Color).lerp(f.light, this.turn); m.far.value = lerp(m.far.value, l.far ?? 0.01, this.turn); pipeline.eye.wide = (1 - over) * up; }
    this.morning(pipeline, sky);
    // What is mirrored goes with the hour: night to morning, the evening of the Field to its dusk, the halls of the Notice to the porch and the road.
    sky.around.show(this.home === true, this.lamplit < 0 ? this.outdoors : this.outside === this.dusk ? (this.late <= 1 ? this.late * 0.35 : this.late * 0.65 - 0.3) : this.dawn, this.lamplit < 0 ? this.way : 1);
  }
  /** What the morning does to all that, last: the moon goes, the shadows change sides while there are none, and the sun comes. */
  private morning(pipeline: Pipeline, sky: Sky) {
    if (sky.white) {
      const k = this.home ? 0 : this.dawn; pipeline.beamLanes.value = this.home ? 0 : LANES; pipeline.beamAir.value = 0; pipeline.beamLow.value = 1;
      sky.color.value.multiplyScalar(lerp(1, CLOUDLESS.moon, k)); sky.night.value *= lerp(1, CLOUDLESS.night, k); pipeline.fogDensity.value *= lerp(1, CLOUDLESS.fog, k); pipeline.fogLightStrength.value *= lerp(1, CLOUDLESS.haze, k); return;
    }
    const d = sky.vault && !this.home ? this.dawn : 0, t = this.by, own = sky.own === SCHOOL_SKY ? SCHOOL_DAY : null, { sun: SUNNY, red: REDDER, before: EARLY, day: LIGHT } = own ?? (sky.river ? MORNING : FROM_ABOVE);
    sky.turn(d > TURNS_AT);
    // Out of doors there is one number for the lanes in the light of the low sun, and it does nothing anywhere else.
    const lanes = this.outside === FIELD || this.outside === this.dusk || AT_WORK.includes(this.outside) ? this.lanes : 0;
    pipeline.beamLanes.value = Math.min(1, lanes);
    { const b = own ? (d > TURNS_AT ? own.beams.gold : own.beams.white) : d > TURNS_AT ? (sky.river ? AIR : BEAMS).sun : (sky.river ? AIR : BEAMS).moon; pipeline.beamAir.value = this.home ? HOUSE.dust! : b.air * (d > TURNS_AT ? lerp(0.78, 1, this.poured) : lerp(1.6, 1, this.poured)); pipeline.beamLow.value = this.home ? 0.45 : b.low; pipeline.beamTop.value = this.home ? 3.6 : b.top; if (sky.own && !own && !this.home) { const j = this.outside.beam ?? JOB_AIR; pipeline.beamAir.value = j.air; pipeline.beamLow.value = j.low; pipeline.beamTop.value = j.top; } if (sky.rays) { pipeline.beamAir.value = this.home ? 0 : this.outside.dust ?? 0; pipeline.beamLow.value = 0.22; } }
    if (d <= 0) return;
    const sun = own ? goldUp(d) : sunUp(d), blue = smooth(0, TURNS_AT, d) * (1 - sun), through = this.weather.moon * (tonight.id === 1 ? BEAMS.inRain : 1);
    if (d > TURNS_AT) sky.color.value.lerpColors(REDDER, SUNNY, sun).multiplyScalar(sun * through); else sky.color.value.multiplyScalar(own ? whiteLeft(d) : moonLeft(d));
    if (own) { const m = between(d); sky.night.value *= 1 + own.between.night * m; pipeline.fogLightStrength.value *= 1 + own.between.haze * m; }
    sky.tint.value.multiply(t.lerpColors(WHITE, EARLY.tint, blue)).multiply(t.lerpColors(WHITE, LIGHT.tint, sun)); sky.night.value *= lerp(1, EARLY.night, blue) * lerp(1, LIGHT.night, sun);
    pipeline.fogTint.value.multiply(t.lerpColors(WHITE, EARLY.fog, blue)).multiply(t.lerpColors(WHITE, LIGHT.fog, sun));
  }
}
