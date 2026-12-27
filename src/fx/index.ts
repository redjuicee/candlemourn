import { lieAt } from '../engine/lie.ts';
import { Fate, type Bodies } from '../engine/bodies.ts';
import { MAX_ENTITIES, type Query } from '../core/ecs.ts';
import { Ev, HitFlag, type EventReader } from '../core/events.ts';
import { damp, lerp, lerpAngle, saturate, smooth, TAU } from '../core/math.ts';
import { LightFlag } from '../engine/lights.ts';
import { moments } from '../engine/moments.ts';
import type { Presenter, View } from '../engine/view.ts';
import { Anim, Corpse, Fighter, Health, Loot, Model, Motion, Projectile, Status, Transform, Zone } from '../game/components.ts';
import type { Game } from '../game/game.ts';
import { isBoss } from '../game/data/skills.ts';
import { iceAt, snowAt } from '../game/systems/snow.ts';
import { ARC_DEPTH, AreaId, classOfSkill, Clip, ModelId, Rarity, Side, SkillId, TelegraphShape } from '../game/ids.ts';
import { isBig } from '../game/foes.ts';
import { clipLength } from '../game/anim.ts';
import { anchor, anchorTo, at, Bone } from './anchors.ts';
import { A, Arcs, type Swing } from './arcs.ts';
import { fetchArt, finishArt, loadArt, type Art } from './art.ts';
import { D, Decals, Manner, APART, TOGETHER } from './decals.ts';
import { setNotHero } from './depth.ts';
import { forAllbright, type AllbrightFx } from './allbright.ts';
import { forPerrin, type PerrinFx } from './perrin.ts';
import { hesterBlow, hesterFlame, hesterPhase } from './hester.ts';
import { House } from './house.ts';
import { likeOf } from '../game/data/more.ts';
import { MoreFx } from './more.ts';
import { Nights } from './nights/index.ts';
import { forJob, type JobFx } from './jobs.ts';
import { FieldFx, WARN_FIELD } from './places/field.ts';
import { FarthingFx } from './farthing.ts';
import { ExtrasFx } from './places/extras.ts';
import { RoundFx } from './places/round.ts';
import { CompanyFx } from './company.ts';
import { SchoolFx } from './places/school.ts';
import { fromAll } from '../game/data/jobs.ts';
import { WeirFx } from './places/weir.ts';
import { herDog } from './nights/kind.ts';
import { bidder } from './kits/bidder.ts';
import type { KitFx } from './kits/kit.ts';
import { eater } from './kits/eater.ts';
import { mourner } from './kits/mourner.ts';
import { ringer } from './kits/ringer.ts';
import { sexton } from './kits/sexton.ts';
import { teller } from './kits/teller.ts';
import { FxLights } from './lights.ts';
import { Numbers } from './numbers.ts';
import { BLADE, DANGER, DAWN, DUST, EMBER, WARN, WARN_DEEP, HEARTH, LIFE, LIFE_LOW, FLAME, FLAME_HOT, HEAL, MOLTEN, WICK_B, WICK_CHANDLER, WICK_HOUND, WICK_TOLLMAN, RARITY, SOUL, THEIRS, WAX, type Rgb } from './palette.ts';
import { P, Particles, rnd, roomFor, spread, type Spec } from './particles.ts';
import * as R from './recipes.ts';
import { S, Solids } from './solids.ts';
import { makeNoise, makePuffs } from './textures.ts';

export { setSceneDistance } from './depth.ts';
export { setBoneSource, Bone, type BoneSource } from './anchors.ts';

/** Switches for whoever wires the game together. Set them before the first frame. */
export const fxOptions = {
  /** Damage figures over whoever is hit. Turn off if the UI draws its own. */
  numbers: true,
  /** Small unshadowed lights on the burning heads nearest the camera. 0 to leave them to the engine. */
  headLights: 8,
  /** Drifting specks that catch the light. */
  air: true,
};

/**
 * Wicks that burn all the time: x, y, z, flame width, flame height, five numbers each. The dungeon
 * renderer can pass the real `flame` nodes of its pieces; otherwise one flame per light is used.
 */
let wicks: Float32Array | null = null, wickCount = 0;
export function setWicks(data: Float32Array, count: number) { wicks = data; wickCount = count; }

/** A line of fire wider than this is where she has walked (Hot Cobbles), not where she stepped through. */
const COBBLES = 0.6;
const blueMote: Spec = { ...R.paleMote, color: THEIRS }, dearMote: Spec = { ...R.paleMote, color: RARITY[3]! };
const STAMPS = 160, WARNINGS = 64, KEEP = 24;
/** Height of the wick above the floor: the kit's vigil lamp, and its brazier at the size the arena uses. */
const LAMP_WICK = 1.57, ARENA_WICK = 1.54;
/** Seconds from the start of a clip to the frame that hits, from docs/ART.md. */
const CONTACT: Partial<Record<number, number>> = {
  [Clip.reap1]: 0.18, [Clip.reap2]: 0.18, [Clip.reap3]: 0.3, [Clip.snuff]: 0.42, [Clip.dawnfall]: 0.6, [Clip.attack]: 0.5, [Clip.attack2]: 0.5, [Clip.reach]: 0.6,
};
const CONTACT_BY_MODEL: Partial<Record<number, readonly [number, number]>> = {
  [ModelId.TallowedA]: [0.5, 0.55], [ModelId.TallowedB]: [0.5, 0.55], [ModelId.Wickhound]: [0.45, 0.45], [ModelId.Chandler]: [0.6, 0.4], [ModelId.Tollman]: [0.95, 0.7], [ModelId.Osmer]: [0.8, 1.1], [ModelId.Hester]: [0.8, 1.1], [ModelId.Harvey]: [0.8, 1.1], [ModelId.Allbright]: [0.6, 0.6], [ModelId.Perrin]: [0.6, 0.55],
  [ModelId.Drowned]: [0.5, 0.55], [ModelId.Eelwife]: [0.6, 0.42], [ModelId.Lockman]: [0.8, 0.8],
  [ModelId.Gleaner]: [0.45, 0.5], [ModelId.Crowman]: [0.6, 0.7], [ModelId.Mower]: [0.6, 0.6],
};
/** Swing height above the floor differs by model size; swings are drawn for a 1.8 m body. */
const NUMBER: Rgb = [0.95, 0.88, 0.72], NUMBER_CRIT: Rgb = [1.5, 0.95, 0.3], NUMBER_HURT: Rgb = [1.3, 0.12, 0.07], NUMBER_BURN: Rgb = [1.25, 0.5, 0.14], NUMBER_HEAL: Rgb = [0.95, 1.05, 0.55];
const CROWN = ['flame', 'flame1', 'flame2', 'flame3', 'flame4'] as const;
const spreadOf = (seed: number, i: number) => ((seed * 7.7 + i * 0.618) % 1) * 2 - 1;
/** Undyed cloth that has lain about: a thing on the floor must not outshine whoever stands there. */
const BUNDLE: Rgb = [0.17, 0.12, 0.075];
/** What breaks off set wax: the colour of the painted dead, not of a new candle, or splinters look like popcorn. */
const SPLINTER: Rgb = [0.27, 0.185, 0.10];
const STONE: Rgb = [0.13, 0.125, 0.12], EARTH: Rgb = [0.16, 0.1, 0.055], BLACK: Rgb = [0, 0, 0];

/** How the other classes look when they do something, by ClassId. The Mourner's own are in this file. */
const KITS: readonly (KitFx | null)[] = [mourner, ringer, sexton, teller, bidder, eater];

/** Who draws a shot or a patch on the floor. What the Mourner does as she first learned it is drawn here, in lamp fire; only her other ways burn blue. */
const kitOf = (skill: number): KitFx | null => (skill <= SkillId.Chrism ? null : KITS[classOfSkill(skill)] ?? null);

/** The ring under whoever a controller means: bone, so that no warning is mistaken for it. */
const AIMED: Rgb = [0.95, 0.86, 0.66];
export class Fx implements Presenter {
  readonly name = 'effects';
  parts!: Particles; decals!: Decals; /** Over fire and smoke: warnings, and where the Mourner stands. */ over!: Decals; arcs!: Arcs; solids!: Solids; numbers!: Numbers;
  readonly lights = new FxLights();
  /** Farthing, once he is hers. */ dog!: FarthingFx;
  /** One of the others, who comes along. */ along!: CompanyFx;
  /** Doors, pennies, the bundle and the Late House. */ house!: House;
  /** Dishes, kindnesses, the well-remembered, stubs of candle. */ nights!: Nights;
  /** Only in its own place: the water, the net and the river of the Weir. */ weir: WeirFx | null = null;
  /** And only in the Long Field: straw, dust, scythes and birds. */ field: FieldFx | null = null;
  /** And on a small job, what belongs to that. */ job: JobFx | null = null;
  /** And only at the Ferry School: fog, chalk, breath and bells. */ school: SchoolFx | null = null;
  /** And only where there is a room that is only there on some nights. */ extras: ExtrasFx | null = null;
  /** And only in the Round: snow thrown up, coals, feathers, and the light out of its doors. */ round: RoundFx | null = null;
  /** What the five do for somebody who has been there often. */ private readonly more = new MoreFx(this);
  /** And who keeps the lamp there. */ allbright: AllbrightFx | null = null; /** And the last lane of the Round. */ perrin: PerrinFx | null = null;
  private warn: Rgb = WARN;
  private reader!: EventReader;
  private bodies!: Query; private shots!: Query; private zones!: Query; private loot!: Query;
  private frames = 0;
  time = 0;

  // Marks on the floor that fade by themselves.
  private readonly sKind = new Uint8Array(STAMPS); private readonly sX = new Float32Array(STAMPS); private readonly sY = new Float32Array(STAMPS); private readonly sZ = new Float32Array(STAMPS);
  private readonly sR = new Float32Array(STAMPS); private readonly sDx = new Float32Array(STAMPS); private readonly sDz = new Float32Array(STAMPS); private readonly sLen = new Float32Array(STAMPS);
  private readonly sGain = new Float32Array(STAMPS); private readonly sCover = new Float32Array(STAMPS); private readonly sAge = new Float32Array(STAMPS); private readonly sLife = new Float32Array(STAMPS); private readonly sSeed = new Float32Array(STAMPS);
  private readonly sColor: Rgb[] = new Array<Rgb>(STAMPS).fill(BLACK);
  private sNext = 0;

  // Warnings under way.
  private readonly wBy = new Int32Array(WARNINGS); private readonly wShape = new Uint8Array(WARNINGS); private readonly wX = new Float32Array(WARNINGS); private readonly wY = new Float32Array(WARNINGS); private readonly wZ = new Float32Array(WARNINGS);
  private readonly wDx = new Float32Array(WARNINGS); private readonly wDz = new Float32Array(WARNINGS); private readonly wR = new Float32Array(WARNINGS); private readonly wLen = new Float32Array(WARNINGS);
  private readonly wFrom = new Float64Array(WARNINGS); private readonly wFor = new Float32Array(WARNINGS); private readonly wGone = new Float32Array(WARNINGS);
  /** 0 free, 1 on its way, 2 landed, 3 called off. */
  private readonly wPale = new Float32Array(WARNINGS); private readonly wOn = new Uint8Array(WARNINGS); private readonly wSkill = new Uint8Array(WARNINGS); private readonly wOx = new Float32Array(WARNINGS); private readonly wOz = new Float32Array(WARNINGS);
  private wNext = 0;

  // Per entity.
  private readonly owed = new Float32Array(MAX_ENTITIES);
  private readonly burnShown = new Float32Array(MAX_ENTITIES); private readonly burnSum = new Float32Array(MAX_ENTITIES);
  private readonly lastX = new Float32Array(MAX_ENTITIES); private readonly lastY = new Float32Array(MAX_ENTITIES); private readonly lastZ = new Float32Array(MAX_ENTITIES);
  private readonly lastVx = new Float32Array(MAX_ENTITIES); private readonly lastVz = new Float32Array(MAX_ENTITIES);

  // Planted candles, so that one can go out with a wisp of smoke after its zone is gone.
  private readonly kBy = new Int32Array(KEEP); private readonly kX = new Float32Array(KEEP); private readonly kZ = new Float32Array(KEEP); private readonly kY = new Float32Array(KEEP); private readonly kSeen = new Uint8Array(KEEP);

  private readonly lampLevel = new Float32Array(16);
  private readonly airOwed = new Float32Array(1);
  private censerReach = 2.6;
  private hitLit = 0;
  /** The frame in which Osmer last broke the floor. */
  private burstAt = -1;
  private gutter = 0;
  /** How the finished fall (engine/bodies.ts), and the events of this night. Without a crowd (the test room) everybody falls the same way. */
  how: Bodies | null = null; private on: Game['events'] | null = null;
  private lowFlame = 0;
  private great = -1; private greatX = 0; private greatY = 0; private greatZ = 0; private greatLevel = 1;
  /** Where the player is drawn. */
  px = 0; py = 0; pz = 0;

  /** Where bones are, for what somebody wears on them. */ crowd!: View['crowd'];
  /** The new pictures of fire, wax and stone (art.ts): everywhere but in the Long Field, which has a look of its own. */ fine = true;
  /** Warnings come up through the floor itself: in the abbey, whose floors are of stone. */ private forged = true;
  private art: Art | null = null;
  /** The finest level of the pictures of effects, behind the door (art.ts). */
  finish(v: View, when: () => Promise<void>): Promise<void> { return this.art ? finishArt(v.renderer, this.art, when) : Promise.resolve(); }
  async init(v: View, g: Game) {
    this.crowd = v.crowd; 
    if (this.forged) this.warn = WARN_DEEP;
    const art = (this.art = await loadArt(v.renderer)), { fine, forged } = this;
    const noise = makeNoise(), puffs = makePuffs();
    if (v.pipeline) setNotHero(() => v.pipeline.notHero()); // the test room has no pipeline
    this.parts = new Particles(v.lights, noise, puffs, art, fine);
    this.decals = new Decals(v.lights, noise, this.parts.hero, art, forged, fine, 320);
    this.over = new Decals(v.lights, noise, this.parts.hero, art, forged, fine, 104, this.decals);
    this.arcs = new Arcs(v.lights, noise, art, fine);
    this.solids = new Solids(noise, fine);
    this.numbers = new Numbers();
    this.parts.share = this.solids.share = v.quality.particles;
    v.fxScene.add(this.decals.mesh, this.over.mesh, this.arcs.mesh, this.parts.mesh, this.numbers.mesh);
    v.scene.add(this.solids.mesh);
    this.house = new House(this); this.dog = new FarthingFx(this); this.along = new CompanyFx(this);
    this.nights = new Nights(this, v);
    // Everybody comes to the Wake, and brings what is seen of them elsewhere.
    const everybody = fromAll(g.run.job, g.run.area);
    if (g.run.area === AreaId.Weir || everybody) this.weir = new WeirFx(this, v);
    if (g.run.area === AreaId.Field) { this.field = new FieldFx(this); this.warn = WARN_FIELD; }
    if (g.run.area === AreaId.Snow) { this.round = new RoundFx(this, g); this.warn = WARN_FIELD; }
    if (g.run.area === AreaId.School || everybody) { this.school = new SchoolFx(this, v, g.run.area === AreaId.School); this.warn = WARN_FIELD; }
    if (g.dungeon.extras?.length) this.extras = new ExtrasFx(this, v, g);
    this.allbright = forAllbright(this, g.run.area); this.perrin = forPerrin(this, v, g.run.area); this.job = forJob(this, v, g);
    this.attach(g);
  }

  reset(_v: View, g: Game) {
    this.parts.clear(); this.arcs.clear(); this.solids.clear(); this.numbers.clear(); this.lights.clear();
    this.sLife.fill(0); this.wOn.fill(0); this.burstAt = -1; this.kBy.fill(0); this.owed.fill(0); this.burnSum.fill(0); this.lampLevel.fill(0);
    this.gutter = 0; this.greatLevel = 1; this.lowFlame = 0; this.lifeOf.fill(0); this.lifeOf[0] = this.lifeOf[1] = 1; this.lifeOf[3] = -9;
    this.attach(g);
  }

  private attach(g: Game) {
    this.reader = g.events.reader();
    this.bodies = g.world.query(Model, Transform, Status);
    this.shots = g.world.query(Projectile, Transform);
    this.zones = g.world.query(Zone, Transform);
    this.loot = g.world.query(Loot, Transform);
    this.house.attach(g);
    this.nights.attach(g);
    this.weir?.clear(); this.field?.attach(g); this.school?.attach(g); this.allbright?.attach(); this.perrin?.attach(g); this.job?.attach(g); this.extras?.attach();
    const d = g.dungeon, name = d.pieceNames.indexOf('great_candle');
    this.great = -1;
    if (name >= 0) for (let i = 0; i < d.pieces.count; i++) if (d.pieces.piece[i] === name) {
      this.great = i; this.greatX = d.pieces.x[i]!; this.greatY = d.pieces.y[i]! + 6.72 * (d.pieces.scale[i] || 1); this.greatZ = d.pieces.z[i]!;
    }
  }

  // Building blocks ---------------------------------------------------------------------------------

  /** Leaves a mark that ages from 0 to 1 over `life` seconds. */
  stamp(kind: D, x: number, y: number, z: number, r: number, dx: number, dz: number, len: number, color: Rgb, gain: number, cover: number, life: number, delay = 0) {
    const q = this.print;
    q[0] = x; q[1] = y; q[2] = z; q[3] = r; q[4] = dx; q[5] = dz; q[6] = len; q[7] = gain; q[8] = cover; q[9] = life; q[10] = delay;
    this.imprint(kind, color);
  }
  /** What `imprint` puts down: place, radius, direction, length, gain, cover, life, delay (see `Particles.spawn`). */
  private readonly print = new Float64Array(11);
  private imprint(kind: D, color: Rgb) {
    const q = this.print; let gain = q[7]!;
    // The more of them stand round her, the less the rings of everybody's blows may shine: the warnings, which are drawn over all of it, stay as they are.
    if (kind === D.Shock) gain *= 1 - 0.4 * this.press;
    const i = this.sNext; this.sNext = (this.sNext + 1) % STAMPS;
    this.sKind[i] = kind; this.sX[i] = q[0]!; this.sY[i] = q[1]!; this.sZ[i] = q[2]!; this.sR[i] = q[3]!; this.sDx[i] = q[4]!; this.sDz[i] = q[5]!; this.sLen[i] = q[6]!;
    this.sColor[i] = color; this.sGain[i] = gain; this.sCover[i] = q[8]!; this.sAge[i] = -q[10]!; this.sLife[i] = q[9]!; this.sSeed[i] = rnd();
  }

  /** Seconds until this body's blow lands, from the clip it is playing; 0 when it cannot be known. */
  untilContact(e: number): number {
    if (e < 0) return 0;
    const clip = Anim.clip[e]!, own = CONTACT_BY_MODEL[Model.id[e]!];
    const c = own !== undefined && clip === Clip.attack ? own[0] : own !== undefined && clip === Clip.attack2 ? own[1] : CONTACT[clip];
    if (c === undefined) return 0;
    return Math.max(0, (c - Anim.time[e]!) / Math.max(0.1, Anim.rate[e]!));
  }

  swing(g: Game, s: Swing, e: number, x: number, y: number, z: number, yaw: number, reach: number) {
    // The middle of the sweep is the moment of contact.
    this.arcs.play(s, x, y, z, yaw, reach, this.untilContact(e) - s.sweep * 0.5, e >= 0 ? g.world.ref(e) : 0);
  }

  /** A light that lifts off the finished and goes to whoever takes it. */
  leave(s: typeof R.soul, x: number, y: number, z: number) { const q = this.print; q[0] = x; q[1] = y; q[2] = z; this.leaving(s); }
  private leaving(s: typeof R.soul) {
    const x = this.print[0]!, y = this.print[1]!, z = this.print[2]!;
    const vx = spread(1.6), vz = spread(1.6);
    for (let i = 0; i < 6; i++) this.parts.spawn(s, x, y, z, vx, 1.6, vz, 1 - i * 0.13, i * 0.022);
  }

  fireburst(x: number, y: number, z: number, size: number) {
    const p = this.parts;
    p.spawn(R.flash, x, y, z, 0, 0, 0, size * 1.4);
    p.burst(R.fire, 7 * size, x, y, z, 0.15 * size, 1.9 * size, 0.7, 0, 0, size);
    p.burst(R.spark, 12 * size, x, y, z, 0.1, 5.5, 2.5);
    p.burst(R.ember, 6 * size, x, y, z, 0.2, 1.6, 1);
    p.burst(R.soot, 3 * size, x, y + 0.2, z, 0.2 * size, 0.6, 0.6, 0, 0, size);
  }

  // Events --------------------------------------------------------------------------------------------

  private onHit(g: Game, i: number) {
    const b = g.events, p = this.parts, e = b.a[i]!, f = b.c[i]!, x = b.x[i]!, y = b.y[i]!, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!, n = b.v[i]!;
    const model = e >= 0 ? Model.id[e]! : 0, onPlayer = (f & HitFlag.OnPlayer) !== 0;
    if (f & HitFlag.Burn) {
      if (e < 0) return;
      this.burnSum[e] = this.burnSum[e]! + n;
      if (fxOptions.numbers && this.time - this.burnShown[e]! > 0.5) {
        this.numbers.add(this.burnSum[e]!, x, y + 0.75, z, onPlayer ? NUMBER_HURT : NUMBER_BURN, 0.24, 0);
        this.burnShown[e] = this.time; this.burnSum[e] = 0;
      }
      return;
    }
    // Somebody of her company: cloth and dust, nothing that glows, and no figures.
    if (!onPlayer && e >= 0 && Fighter.side[e] === Side.Mourner) { p.burst(R.dust, 3, x - dx * 0.25, y, z - dz * 0.25, 0.1, 0.9, 0.4, dx * 1.4, dz * 1.4, 0.7); p.burst(R.paleMote, 3, x, y, z, 0.12, 0.9, 0.5, dx, dz); return; }
    const heavy = (f & HitFlag.Heavy) !== 0, crit = (f & HitFlag.Crit) !== 0, k = heavy ? 1.7 : 1;
    const hx = x - dx * 0.25, hz = z - dz * 0.25;
    if (onPlayer) {
      if (this.fine) p.spawn(R.palerBurst, hx - dx * 0.1, y, hz - dz * 0.1, dx, 0.15, dz, 0.9 * k);
      p.burst(R.blood, 7 * k, hx, y, hz, 0.05, 1.6, 1.4, dx * 2.4, dz * 2.4);
      p.burst(R.drop, 4 * k, hx, y, hz, 0.08, 1.5, 1.2, dx, dz);
      if (!this.fine) p.spawn(R.paleFlare, hx, y, hz, 0, 0, 0, 0.8 * k);
    } else if (f & HitFlag.Blocked || model === ModelId.Tollman) {
      p.spawn(R.flare, hx, y, hz, 0, 0, 0, 0.75 * k);
      p.burst(R.ironSpark, 11 * k, hx, y, hz, 0.05, 5, 2, dx * 1.5, dz * 1.5);
      if (heavy) this.solids.chips(WAX, 0.1, 3, hx, y, hz, Transform.y[e]!, dx * 2, dz * 2, 2, 2.5, 0.07);
    } else if (this.fine) this.struck(e, i, k, crit || heavy);
    else {
      // Set wax breaks: a pale crack of light, chips along the blow, and what is still soft inside.
      p.spawn(R.flare, hx, y, hz, 0, 0, 0, (crit ? 1.05 : 0.7) * k);
      p.burst(R.spark, 7 * k, hx, y, hz, 0.06, 3.4, 1.6, dx * 3.2, dz * 3.2);
      p.burst(R.moltenDrop, 4 * k, hx, y, hz, 0.06, 1.7, 1.8, dx * 2.4, dz * 2.4);
      p.spawn(R.dust, hx, y, hz, dx * 0.8, 0.3, dz * 0.8, 0.6 * k);
      this.solids.chips(WAX, 0.25, heavy || crit ? 5 : 2, hx, y, hz, Transform.y[e]!, dx * 3, dz * 3, 1.7, 2.6, 0.075);
    }
    // One light for a blow that catches many.
    if ((crit || heavy) && this.time - this.hitLit > 0.05) { this.hitLit = this.time; this.lights.flash(hx, y + 0.3, hz, FLAME_HOT, 1.6 * k, 4, 0.16); }
    if (fxOptions.numbers) this.numbers.add(n, x, y + 0.7, z, onPlayer ? NUMBER_HURT : crit ? NUMBER_CRIT : NUMBER, crit ? 0.5 : heavy ? 0.42 : 0.34, crit ? 0.9 : 0.35);
  }

  /** Set wax breaks along the blow: a flash thrown the way it went, splinters, what is still soft inside, dust off the floor, and all of it comes down beyond. */
  private struck(e: number, i: number, k: number, hard: boolean) {
    const b = this.on!, p = this.parts, x = b.x[i]!, y = b.y[i]!, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!, floor = Transform.y[e]!, hx = x - dx * 0.25, hz = z - dz * 0.25;
    p.spawn(R.burst, hx - dx * 0.08, y, hz - dz * 0.08, dx, 0.10 + rnd() * 0.25, dz, (hard ? 1.2 : 0.85) * (0.8 + 0.2 * k));
    p.burst(R.spark, 6 * k, hx, y, hz, 0.06, 2.6, 1.8, dx * 5, dz * 5);
    p.burst(R.gob, 5 * k, hx, y, hz, 0.07, 1.4, 2.1, dx * 3.4, dz * 3.4);
    p.spawn(R.dust, x + dx * 0.2, floor + 0.12, z + dz * 0.2, dx * 1.1, 0.25, dz * 1.1, 0.55 * k);
    this.solids.chips(SPLINTER, 0.30, hard ? 6 : 3, hx, y, hz, floor, dx * 4.6, dz * 4.6, 1.5, 2.9, hard ? 0.10 : 0.075, 2.6);
    if (rnd() < (hard ? 0.8 : 0.3) * p.share) this.stamp(D.Splat, x + dx * (0.45 + 0.35 * rnd()), floor, z + dz * (0.45 + 0.35 * rnd()), (hard ? 0.72 : 0.5) * (0.75 + 0.5 * rnd()), dx, dz, 4 + Math.floor(rnd() * 3.99), MOLTEN, 0.85, 0.95, 5 + rnd() * 3, 0.07);
  }

  private onDeath(g: Game, i: number) {
    const b = g.events, p = this.parts, e = b.a[i]!, model = b.c[i]!, x = b.x[i]!, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!;
    if (isBoss(model)) return;
    if (e >= 0 && Fighter.side[e] === Side.Mourner) { if (e !== g.player) KITS[g.ps.cls]?.fell?.(this, g, i); return; }
    const y = e >= 0 ? Transform.y[e]! : 0, big = isBig(model), low = model === ModelId.Wickhound || model === ModelId.Goose, k = big ? 2 : low ? 0.75 : 1, mid = y + (big ? 1.5 : low ? 0.5 : 1);
    const how = e >= 0 && this.how !== null ? this.how.fate[e]! : Fate.Cut;
    if (how === Fate.Burnt) this.burntUp(i, k, y, mid);
    else {
      if (this.fine) this.burstOpen(i, k, y, mid);
      this.solids.chips(this.fine ? SPLINTER : WAX, this.fine ? 0.4 : 0.7, 7 * k, x, mid, z, y, dx * 3.5, dz * 3.5, 2.2, 3.4, big ? 0.17 : 0.11, 2.8);
      p.burst(this.fine ? R.gob : R.moltenDrop, 8 * k, x, mid, z, 0.2, 2.2, 2.6, dx * 2, dz * 2);
      p.burst(R.dust, 3 * k, x, y + 0.35, z, 0.25, 0.9, 0.3, dx, dz, k);
      if (this.fine) p.burst(R.emberFall, 5 * k, x, mid, z, 0.3, 1.2, 1.2, dx, dz); else p.burst(R.paleMote, 5 * k, x, mid, z, 0.3, 0.7, 0.8);
      // Rung: the dust jumps off them all round before they know it.
      if (how === Fate.Rung) { p.ring(R.dust, 9 * k, x, mid, z, 0.22 * k, 1.7, 0.2, 0.5); p.ring(R.paleMote, 10 * k, x, mid + 0.25, z, 0.25 * k, 1.5, 0.3); }
      if (e >= 0 && this.how !== null) this.comesDown(e, i, k, y);
    }
    this.goesOut(e, i, g, k, y);
    if (big) { this.stamp(D.Shock, x, y, z, 2.6, 0, 1, 0.3, DUST, 0.35, 0.35, 0.6); p.ring(R.dust, 14, x, y + 0.2, z, 0.5, 2.6, 0.4); }
  }
  /** What was soft inside goes out over the floor, most of it the way the blow went, and lies there. */
  private burstOpen(i: number, k: number, y: number, mid: number) {
    const b = this.on!, p = this.parts, x = b.x[i]!, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!, l = Math.sqrt(dx * dx + dz * dz), ux = l > 0.01 ? dx / l : 0, uz = l > 0.01 ? dz / l : 1;
    p.spawn(R.burst, x - ux * 0.2, mid, z - uz * 0.2, ux, 0.35, uz, 1.5 * k); p.spawn(R.tatter, x, mid, z, ux * 1.5, 0.6, uz * 1.5, 1.1 * k);
    p.burst(R.gob, 9 * k, x, mid, z, 0.18, 2.1, 3.0, ux * 2.6, uz * 2.6, 1.25);
    this.stamp(D.Splat, x + ux * 0.15, y, z + uz * 0.15, 0.95 * k, ux, uz, Math.floor(rnd() * 3.99), MOLTEN, 0.9, 0.97, 9, 0.10);
    if (this.press < 0.7 || rnd() < 0.4) this.stamp(D.Splat, x + ux * 1.0 * k, y, z + uz * 1.0 * k, 0.85 * k, ux, uz, 4 + Math.floor(rnd() * 3.99), MOLTEN, 0.95, 0.97, 7, 0.16);
    this.lights.flash(x, mid + 0.2, z, MOLTEN, 1.8, 4, 0.22);
  }
  /** Fire finished them: no chips and no crack, but soot, a last lick of flame, and embers that go on for a while. */
  private burntUp(i: number, k: number, y: number, mid: number) {
    const b = this.on!, p = this.parts, x = b.x[i]!, z = b.z[i]!;
    p.burst(R.soot, 4 * k, x, mid, z, 0.2 * k, 0.5, 0.9, 0, 0, 0.9 * k);
    p.burst(R.emberFall, 5 * k, x, mid, z, 0.25 * k, 0.8, 0.6);
    for (let s = 0; s < 3 * k; s++) p.spawn(R.fireSmall, x + spread(0.18 * k), y + 0.3 + rnd() * mid * 0.8, z + spread(0.18 * k), 0, 0.5, 0, 1.1, s * 0.07);
    for (let s = 0; s < 9 * k; s++) p.spawn(R.ember, x + spread(0.35 * k), y + 0.15 + rnd() * 0.5, z + spread(0.35 * k), spread(0.15), 0.35, spread(0.15), 0.9, 0.35 + s * 0.13 / k);
    for (let s = 0; s < 4; s++) p.spawn(R.soot, x + spread(0.2), y + 0.4, z + spread(0.2), 0, 0.5, 0, 0.8 * k, 0.5 + s * 0.35);
  }
  /** Seconds until somebody who has just been finished lies down: for the places, whose floors answer it. */
  lands(e: number): number { const air = e >= 0 && this.how !== null ? this.how.aloft(e) : 0; return air > 0 ? air : 0.5; }
  /** Somebody who left the floor comes down on it again. */
  private comesDown(e: number, i: number, k: number, y: number) {
    const air = this.how!.aloft(e); if (air <= 0) return;
    const b = this.on!, far = this.how!.flies(e, air), x = b.x[i]! + this.how!.dirX[e]! * far, z = b.z[i]! + this.how!.dirZ[e]! * far;
    this.parts.ring(R.dust, 8 * k, x, y + 0.1, z, 0.25, 1.5, 0.25, 0.75, air);
  }
  /** The other half of it: what the flame does. Apart, so that the compiler has room to put everything both call into them. */
  private goesOut(e: number, i: number, g: Game, k: number, y: number) {
    const b = g.events, p = this.parts, x = b.x[i]!, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!;
    const s = this.spot; s[0] = x; s[1] = y; s[2] = z; anchorTo(e >= 0 ? e : 0, Bone.Flame, s, 1);
    const ax = at[0]!, ay = at[1]!, az = at[2]!;
    // All six from one place, so it is put down once (`go` in particles.ts).
    const o = p.o; o[0] = ax; o[1] = ay; o[2] = az; o[3] = o[4] = o[5] = o[7] = 0; o[6] = 0.7 + 0.2 * k; if (!this.fine) p.go(R.paleFlare);
    o[4] = 0.4; o[6] = 1; for (let n = 0; n < 5; n++) { o[3] = spread(0.06); o[5] = spread(0.06); o[7] = 0.08 + n * 0.09; p.go(R.wisp); }
    this.leave(this.fine ? R.soulThread : R.soul, ax, ay, az);
    if (!this.fine) this.stamp(D.Puddle, x + dx * 0.4, y, z + dz * 0.4, 0.55 * k, 0, 1, 0, MOLTEN, 0.2, 0.8, 5);
  }

  private onCast(g: Game, i: number) {
    const b = g.events, p = this.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, floor = e >= 0 ? Transform.y[e]! : 0, reach = b.v[i]!;
    let dx = b.dx[i]!, dz = b.dz[i]!;
    if (dx === 0 && dz === 0) { const r = e >= 0 ? Transform.rot[e]! : 0; dx = Math.sin(r); dz = Math.cos(r); }
    const yaw = Math.atan2(dx, dz), wait = this.untilContact(e);
    switch (b.c[i]) {
      case SkillId.Reap: {
        const clip = e >= 0 ? Anim.clip[e]! : Clip.reap1, r = reach > 0 ? reach : 2.6;
        if (this.fine) {
          const third = clip === Clip.reap3, back = clip === Clip.reap2;
          this.swing(g, third ? R.slash3Hem : back ? R.slash2Hem : R.slash1Hem, e, x, floor, z, yaw, r); this.swing(g, third ? R.slash3 : back ? R.slash2 : R.slash1, e, x, floor, z, yaw, r);
          this.stamp(D.Rake, x, floor, z, r * 1.02, dx, dz, third ? 1.7 : 1.3, EMBER, third ? 1 : 0.8, third ? 0.85 : 0.62, third ? 3.4 : 1.9, wait + 0.03);
          break;
        }
        if (clip === Clip.reap3) {
          this.swing(g, R.reap3Fire, e, x, floor, z, yaw, r); this.swing(g, R.reap3, e, x, floor, z, yaw, r);
          for (let s = 0; s < 12 * p.share; s++) { const a = yaw + spread(1.2), c = Math.cos(a), q = Math.sin(a); p.spawn(R.ember, x + q * r * 0.85, floor + 0.9, z + c * r * 0.85, q * 1.5 - c * 2, 0.6, c * 1.5 + q * 2, 1, wait + rnd() * 0.08); }
        } else this.swing(g, clip === Clip.reap2 ? R.reap2 : R.reap1, e, x, floor, z, yaw, r);
        break;
      }
      case SkillId.Lance: {
        const hx = x + dx * 0.7, hz = z + dz * 0.7, y = floor + 1.15;
        p.spawn(R.flash, hx, y, hz, 0, 0, 0, 0.9); p.spawn(R.flare, hx, y, hz, 0, 0, 0, 1.3);
        p.burst(R.fireSmall, 7, hx, y, hz, 0.08, 0.9, 0.2, dx * 4, dz * 4);
        p.burst(R.spark, 10, hx, y, hz, 0.05, 2, 0.6, dx * 6, dz * 6);
        this.lights.flash(hx, y + 0.2, hz, FLAME_HOT, 3, 6, 0.18);
        break;
      }
      case SkillId.Censer: if (reach > 0) this.censerReach = reach; break;
      case SkillId.Vigil: p.burst(R.ember, 6, x + dx * 0.6, floor + 0.8, z + dz * 0.6, 0.15, 0.6, 0.5); break;
      case SkillId.Snuff:
        this.swing(g, this.fine ? R.slashDown : R.snuffDown, e, x, floor, z, yaw, reach > 0 ? reach : 2.2);
        break;
      case SkillId.Dawnfall:
        // Everything in the lantern is drawn in first.
        for (let s = 0; s < 46 * p.share; s++) { const a = rnd() * TAU, r = 1.6 + rnd() * 2.6; p.spawn(R.gather, x + Math.cos(a) * r, floor + 0.2 + rnd() * 1.8, z + Math.sin(a) * r, -Math.sin(a) * 2.4, 0.4, Math.cos(a) * 2.4, 1, rnd() * Math.max(0, wait - 0.35)); }
        this.stamp(D.Dark, x, floor, z, 4.2, 0, 1, 0, BLACK, 0, 0.55, Math.max(0.2, wait));
        break;
      case SkillId.Wickstep:
        p.burst(R.dust, 4, x, floor + 0.2, z, 0.2, 0.8, 0.2, -dx * 1.5, -dz * 1.5);
        p.burst(R.fire, 8, x, floor + 0.7, z, 0.35, 0.8, 0.5, dx * 5, dz * 5);
        for (let s = 0; s < 16 * p.share; s++) p.spawn(R.hotSpark, x + spread(0.35), floor + 0.2 + rnd() * 1.4, z + spread(0.35), dx * (7 + rnd() * 6), 0.2, dz * (7 + rnd() * 6), 1, rnd() * 0.12);
        this.lights.flash(x, floor + 1, z, FLAME, 2.4, 5, 0.3);
        break;
      case SkillId.Chrism: this.stamp(D.Vigil, x, floor, z, 1.1, 0, 1, 0, HEAL, 0.35, 0, 0.9); break;
      default: KITS[classOfSkill(b.c[i]!)]?.cast(this, g, i, yaw, wait);
    }
  }

  private onImpact(g: Game, i: number) {
    const b = g.events, p = this.parts, x = b.x[i]!, y = b.y[i]!, z = b.z[i]!, r = b.v[i]!, k = this.landing(g, i), ring = k >= 0 && this.wShape[k] === TelegraphShape.Ring;
    if (k >= 0) this.blow(g, i, k);
    switch (likeOf(b.c[i]!)) {
      case SkillId.Lance: this.fireburst(x, Math.max(0.6, y), z, 1); this.lights.flash(x, 1.3, z, FLAME_HOT, 4, 6, 0.25); break;
      case SkillId.Vigil:
        this.stamp(D.Shock, x, y, z, r > 0 ? r : 3.5, 0, 1, 0.22, FLAME, 0.7, 0.1, 0.55);
        p.ring(R.dust, 9, x, y + 0.12, z, 0.25, 1.6, 0.3, 0.8); p.burst(R.spark, 14, x, y + 0.9, z, 0.05, 2.4, 2);
        this.lights.flash(x, y + 1.3, z, FLAME_HOT, 4, 7, 0.4);
        break;
      case SkillId.Snuff: {
        const k = r > 0 ? r : 1.6;
        // A light being put out: dark first, then the floor answers.
        this.stamp(D.Dark, x, y, z, k * 1.7, 0, 1, 0, BLACK, 0, 0.8, 0.35);
        this.stamp(D.Cracks, x, y, z, k * 1.15, 0, 1, 0, EMBER, 1.5, 0.75, 4.5);
        this.stamp(D.Shock, x, y, z, k * 1.6, 0, 1, 0.25, BLADE, 1.2, 0.3, 0.38);
        p.ring(R.dust, 14, x, y + 0.15, z, 0.4, 3.6, 0.5); p.ring(R.soot, 10, x, y + 0.4, z, k * 1.1, -2.6, 0.6, 0.9);
        p.burst(R.hotSpark, 16, x, y + 0.2, z, 0.1, 4.2, 3.4); p.spawn(R.paleFlare, x, y + 0.5, z, 0, 0, 0, 2);
        this.solids.chips(STONE, 0.12, 9, x, y + 0.1, z, y, 0, 0, 2.8, 4, 0.1);
        this.lights.flash(x, y + 1, z, FLAME_HOT, 3, 5, 0.2);
        break;
      }
      case SkillId.Dawnfall: this.dawnfall(x, y, z, r > 0 ? r : 9); break;
      case SkillId.Wickstep: p.burst(R.ember, 8, x, y + 0.6, z, 0.3, 1.2, 0.8); p.burst(R.dust, 4, x, y + 0.15, z, 0.2, 1, 0.2); break;
      case SkillId.Reap: this.stamp(D.Shock, x, y, z, r > 0 ? r : 2.4, 0, 1, 0.3, DUST, 0.35, 0.2, 0.4); p.ring(R.dust, 8, x, y + 0.15, z, 0.6, 2.2, 0.3); break;
      case SkillId.HoundLeap: p.ring(R.dust, 7, x, y + 0.12, z, 0.25, 1.8, 0.2, 0.8); p.burst(R.spark, 5, x, y + 0.3, z, 0.2, 2, 1); break;
      case SkillId.WaxLob: case SkillId.WaxPuddle:
        this.splash(x, y, z, r > 0 ? r : 1.3);
        break;
      case SkillId.GleanerClod: if (ring) break; p.ring(R.dust, 6, x, y + 0.12, z, 0.15, 1.2, 0.4, 0.8); this.solids.chips(EARTH, 0, 5, x, y + 0.1, z, y, 0, 0, 2, 2.5, 0.07, 1.2); break;
      case SkillId.TollSlam: {
        const k = r > 0 ? r : 3;
        // The ring that runs out after the slam is a wave in the floor, not a second slam.
        if (ring) { this.stamp(D.Shock, x, y, z, k * 1.06, 0, 1, 0.22, DUST, 0.7, 0.45, 0.45); p.ring(R.dust, 22, x, y + 0.15, z, k * 0.62, 2.2, 0.5); p.ring(R.ironSpark, 10, x, y + 0.1, z, k * 0.8, 2.5, 1.6); break; }
        this.stamp(D.Cracks, x, y, z, k * 0.95, 0, 1, 0, DANGER, 1.1, 0.85, 7);
        this.stamp(D.Shock, x, y, z, k * 1.25, 0, 1, 0.2, DUST, 0.45, 0.5, 0.5);
        p.ring(R.dust, 26, x, y + 0.2, z, 0.7, k * 1.7, 0.7, 1.3); p.burst(R.dust, 6, x, y + 0.4, z, 0.5, 1, 1.4, 0, 0, 1.3);
        p.burst(R.ironSpark, 22, x, y + 0.15, z, 0.15, 6, 3.5); p.spawn(R.flash, x, y + 0.4, z, 0, 0, 0, 1.7);
        this.solids.chips(STONE, 0, 16, x, y + 0.1, z, y, 0, 0, 4, 5, 0.16, 3);
        this.lights.flash(x, y + 0.9, z, FLAME, 3, 6, 0.22);
        break;
      }
      case SkillId.OsmerFloor: {
        // Eight spokes land in one frame: they share one burst, and it stays small, because between them the floor is safe.
        if (this.burstAt === this.frames) break;
        this.burstAt = this.frames;
        // A ring that closes in: the wall of it is in blow().
        if (b.b[i] === TelegraphShape.Arc) { this.stamp(D.Shock, x, y, z, r * 1.04, 0, 1, 0.2, MOLTEN, 0.6, 0.3, 0.6); this.lights.flash(x, y + 1.3, z, MOLTEN, 3, 9, 0.3); break; }
        const spokes = k >= 0 && this.wShape[k] === TelegraphShape.Line, size = spokes ? 2.2 : r > 0 ? r : 5;
        this.stamp(D.Shock, x, y, z, size * 1.1, 0, 1, 0.3, MOLTEN, 0.9, 0.4, 0.8);
        if (ring) { p.ring(R.moltenDrop, 34, x, y + 0.2, z, size * 0.8, 1.6, 5, 1.5); p.ring(R.dust, 16, x, y + 0.2, z, size * 0.8, 1.2, 0.6, 1.5); this.lights.flash(x, y + 1.3, z, MOLTEN, 5, 12, 0.35); break; }
        this.stamp(D.Cracks, x, y, z, size * 0.9, 0, 1, 0, DANGER, 1.2, 0.8, 6);
        this.arcs.play(R.waxWall, x, y, z, 0, size);
        p.ring(R.moltenDrop, 34, x, y + 0.2, z, 0.8, size * 1.1, 5, 1.5); p.ring(R.dust, 18, x, y + 0.2, z, 0.8, size * 0.9, 0.6, 1.5);
        this.solids.chips(WAX, 0.8, 14, x, y + 0.2, z, y, 0, 0, 5, 5, 0.17, 3);
        this.lights.flash(x, y + 1.3, z, MOLTEN, 6, 9, 0.45);
        break;
      }
      case SkillId.OsmerSummon: p.burst(R.moltenDrop, 12, x, y + 0.2, z, 0.3, 1.4, 3.5); this.stamp(D.Puddle, x, y, z, 0.9, 0, 1, 0, MOLTEN, 0.8, 0.9, 4); break;
      default: KITS[classOfSkill(b.c[i]!)]?.impact(this, g, i);
    }
  }

  splash(x: number, y: number, z: number, r: number) {
    const p = this.parts;
    if (this.fine) {
      this.stamp(D.Splat, x, y, z, r * 1.55, 0, 1, Math.floor(rnd() * 3.99), MOLTEN, 1.05, 0.97, 11);
      for (let s = 0; s < 5; s++) { const a = s * 1.2566 + rnd(), q = Math.sin(a), c = Math.cos(a); p.spawn(R.burst, x + q * 0.1, y + 0.15, z + c * 0.1, q, 0.75, c, 0.9 + rnd() * 0.4); }
      p.ring(R.gob, 20, x, y + 0.15, z, 0.2, r * 2.0, 5, 1.35); p.ring(R.dust, 8, x, y + 0.15, z, 0.4, r * 1.6, 0.4, 0.9); p.spawn(R.fire, x, y + 0.35, z, 0, 0.8, 0, 2.1);
      p.burst(R.smoke, 3, x, y + 0.4, z, r * 0.35, 0.4, 0.8); this.solids.chips(WAX, 0.9, 7, x, y + 0.15, z, y, 0, 0, 2.6, 3.4, 0.10); this.lights.flash(x, y + 0.9, z, MOLTEN, 4, 5.5, 0.35);
      return;
    }
    this.stamp(D.Shock, x, y, z, r * 1.5, 0, 1, 0.3, MOLTEN, 0.7, 0.2, 0.35);
    p.ring(R.moltenDrop, 16, x, y + 0.12, z, 0.15, r * 2.2, 3.6, 1.2); p.burst(R.drop, 9, x, y + 0.2, z, 0.15, 2.2, 3.2);
    p.burst(R.fireSmall, 6, x, y + 0.25, z, r * 0.4, 0.8, 0.6); p.burst(R.smoke, 3, x, y + 0.3, z, r * 0.35, 0.4, 0.7);
    this.solids.chips(WAX, 1, 5, x, y + 0.15, z, y, 0, 0, 2.2, 3, 0.09);
    this.lights.flash(x, y + 0.9, z, MOLTEN, 3, 5, 0.3);
  }

  private dawnfall(x: number, y: number, z: number, r: number) {
    const p = this.parts;
    this.arcs.play(R.dawnWall, x, y, z, rnd() * TAU, r * 0.98);
    this.stamp(D.Shock, x, y, z, r * 1.08, 0, 1, 0.3, DAWN, 0.8, 0.1, 0.6);
    if (!this.fine) this.stamp(D.Glow, x, y, z, r * 1.15, 0, 1, 0, DAWN, 0.22, 0, 0.6);
    this.stamp(D.Scorch, x, y, z, r * 0.7, 0, 1, 0, EMBER, 1.5, 0.75, 7);
    p.spawn(R.flash, x, y + 1.2, z, 0, 0, 0, 2.4); p.spawn(R.flare, x, y + 1.3, z, 0, 0, 0, 4.2);
    p.spawn(R.column, x, y, z, 0, 7.5, 0, 2.3); p.spawn(R.column, x, y, z, 0, 5.5, 0, 0.9);
    if (this.fine) {
      // Three rings, one inside the other: the wall of it, large and slow to die; tongues that run ahead; and what is left burning on the floor.
      p.ring(R.fireBig, 20, x, y + 0.5, z, 0.9, r * 2.1, 1.6, 1.6); p.ring(R.fireBig, 10, x, y + 0.3, z, 0.5, r * 1.35, 2.2, 1.25, 0.05); p.ring(R.flung, 60, x, y + 0.5, z, 0.6, r * 3, 3.5, 1.5, 0.02);
      for (let s = 0; s < 14; s++) { const a = s * 0.4488 + spread(0.2), q = Math.sin(a), c = Math.cos(a); p.spawn(R.burst, x + q * 0.4, y + 0.5, z + c * 0.4, q, 0.12, c, 2.6 + rnd() * 1.6); }
      for (let s = 0; s < 34 * p.share; s++) { const a = rnd() * TAU, d = r * (0.25 + 0.65 * Math.sqrt(rnd())); p.spawn(R.tatter, x + Math.sin(a) * d, y + 0.12, z + Math.cos(a) * d, spread(0.4), 0.7, spread(0.4), 1.2, 0.14 + rnd() * 0.5); }
    } else p.ring(R.fireBig, 34, x, y + 0.4, z, 0.7, r * 2.3, 1.2, 0.8);
    if (!this.fine) p.ring(R.fire, 40, x, y + 0.3, z, r * 0.3, r * 1.9, 1.6, 1.5, 0.05);
    p.ring(R.hotSpark, 60, x, y + 0.9, z, 0.5, r * 2.1, 5); p.burst(R.ember, 60, x, y + 0.7, z, r * 0.45, 2, 1.6, 0, 0, 1.2, 0.12);
    p.ring(R.smoke, 14, x, y + 0.5, z, r * 0.25, r * 0.55, 0.9, 1.7, 0.18);
    this.lights.flash(x, y + 2.4, z, this.fine ? FLAME_HOT : DAWN, this.fine ? 2.6 : 5, r * 1.7, 0.7, true);
    this.gutter = 2.6;
  }

  private lampFlare(x: number, z: number, wick: number) {
    const p = this.parts, y = wick;
    this.fireburst(x, y, z, 1.5);
    p.spawn(R.column, x, 0, z, 0, 8.5, 0, 1.4); p.spawn(R.flare, x, y, z, 0, 0, 0, 3.2);
    this.stamp(D.Shock, x, 0, z, 9, 0, 1, 0.3, DAWN, 0.8, 0, 1.3); this.stamp(D.Glow, x, 0, z, 6, 0, 1, 0, FLAME, 0.1, 0, 1.4);
    p.ring(R.ember, 34, x, 0.3, z, 0.7, 3.2, 1.6, 1.2); p.burst(R.paleMote, 16, x, y, z, 0.5, 1.4, 1);
    this.lights.flash(x, y + 0.5, z, DAWN, 9, 14, 1.3, true);
  }

  private onTelegraph(g: Game, i: number) {
    const b = g.events, k = this.wNext, e = b.a[i]!, shape = b.c[i]!, r = b.v[i]!; this.wNext = (k + 1) % WARNINGS;
    this.wOn[k] = 1; this.wBy[k] = e >= 0 ? g.world.ref(e) : 0; this.wShape[k] = shape; this.wX[k] = this.wOx[k] = b.x[i]!; this.wY[k] = e >= 0 && Model.id[e] !== ModelId.Harvey /* stoops in the corn: the floor is where it was */ ? Transform.y[e]! : 0; this.wZ[k] = this.wOz[k] = b.z[i]!;
    let dx = b.dx[i]!, dz = b.dz[i]!;
    const l = Math.sqrt(dx * dx + dz * dz);
    if (l > 1e-4) { dx /= l; dz /= l; } else { dx = 0; dz = 1; }
    // y holds the second size of the shape the damage is measured with: half width, half angle or inner radius.
    const second = b.y[i]!;
    let len = 0, rad = r;
    if (shape === TelegraphShape.Line) { rad = second; len = r * 0.5; this.wX[k] = b.x[i]! + dx * len; this.wZ[k] = b.z[i]! + dz * len; }
    else if (shape === TelegraphShape.Cone || shape === TelegraphShape.Arc) len = second;
    else if (shape === TelegraphShape.Ring) len = second / Math.max(0.1, r);
    this.wDx[k] = dx; this.wDz[k] = dz; this.wR[k] = rad; this.wLen[k] = len; this.wFrom[k] = g.time; this.wFor[k] = Math.max(0.1, b.w[i]!); this.wGone[k] = 0; this.wSkill[k] = b.b[i]!; this.wPale[k] = shape === TelegraphShape.Line && b.b[i] === SkillId.SlateHand ? 0.6 /* a rope has two ends: its line is as plain at the one as at the other */ : this.paleAt(g, k);
  }
  /** How much of the floor under a warning is snow, or ice with the moon on it, 0..1: looked at in nine places when it is announced. */
  private paleAt(g: Game, k: number): number {
    if (this.round === null) return 0;
    const line = this.wShape[k] === TelegraphShape.Line, dx = this.wDx[k]!, dz = this.wDz[k]!, along = line ? this.wLen[k]! * 0.7 : this.wR[k]! * 0.7, aside = this.wR[k]! * 0.7;
    let sum = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = this.wX[k]! + dx * along * a + dz * aside * b, z = this.wZ[k]! + dz * along * a - dx * aside * b; sum += iceAt(g.dungeon, x, z) ? 110 : snowAt(x, z); }
    return Math.min(1, sum / (9 * 150));
  }

  /** A blow of the dead has landed: finds the warning it belongs to, which knows its direction, and lets it flash. -1 if there is none. */
  private landing(g: Game, i: number): number {
    const b = g.events, e = b.a[i]!, by = e >= 0 ? g.world.ref(e) : 0;
    for (let k = 0; k < WARNINGS; k++) if (this.wOn[k] === 1 && this.wSkill[k] === b.c[i] && (by === 0 || this.wBy[k] === by) && this.wOx[k] === b.x[i] && this.wOz[k] === b.z[i] && g.time - this.wFrom[k]! > this.wFor[k]! - 0.05) { this.wOn[k] = 2; return k; }
    return -1;
  }
  /** Taken back: whoever threatened it was finished, staggered or broke it off. */
  private onTelegraphEnd(g: Game, i: number) {
    const b = g.events, e = b.a[i]!, by = e >= 0 ? g.world.ref(e) : 0, all = e >= 0 && !g.world.has(e, Corpse);
    for (let k = 0; k < WARNINGS; k++) if (this.wOn[k] === 1 && (by === 0 || this.wBy[k] === by) && (all || (this.wOx[k] === b.x[i] && this.wOz[k] === b.z[i]))) this.wOn[k] = 3;
  }
  /** Whether a warning lies over this spot, so that fire and smoke there can keep low. */
  warned(x: number, z: number): boolean {
    for (let k = 0; k < WARNINGS; k++) {
      if (this.wOn[k] !== 1) continue;
      const dx = x - this.wX[k]!, dz = z - this.wZ[k]!, r = this.wR[k]!;
      if (this.wShape[k] !== TelegraphShape.Line) { if (dx * dx + dz * dz < r * r) return true; continue; }
      const along = dx * this.wDx[k]! + dz * this.wDz[k]!, off = dx * this.wDz[k]! - dz * this.wDx[k]!;
      if (Math.abs(along) < this.wLen[k]! && Math.abs(off) < r) return true;
    }
    return false;
  }

  /** What a blow of the dead looks like as it lands, in the direction it was announced. */
  private blow(g: Game, i: number, k: number) {
    const b = g.events, p = this.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, r = b.v[i]!, floor = this.wY[k]!, dx = this.wDx[k]!, dz = this.wDz[k]!, yaw = Math.atan2(dx, dz), who = e >= 0 ? g.world.ref(e) : 0, skill = likeOf(b.c[i]!);
    if (this.more.blow(b.c[i]!, this.wShape[k]!, x, floor, z, dx, dz, r, this.wShape[k] === TelegraphShape.Line ? this.wR[k]! : this.wLen[k]!)) return;
    if (this.more.habit(skill, this.wShape[k]!, x, floor, z, dx, dz, r, this.wR[k]!)) return;
    if (this.weir !== null && this.weir.blow(g, skill, who, x, floor, z, dx, dz, r)) return;
    if (this.field !== null && this.field.blow(skill, who, x, floor, z, dx, dz, r, this.wR[k]!)) return;
    if (this.allbright !== null && this.allbright.blow(g, skill, who, x, floor, z, dx, dz, r, this.wShape[k] === TelegraphShape.Line ? this.wR[k]! : this.wLen[k]!)) return;
    if (this.perrin !== null && this.perrin.blow(skill, who, x, floor, z, dx, dz, r, this.wShape[k] === TelegraphShape.Line ? this.wR[k]! : this.wLen[k]!)) return;
    if (this.round !== null && this.round.blow(skill, who, x, floor, z, dx, dz, r)) return;
    if (this.school !== null && this.school.blow(skill, who, x, floor, z, dx, dz, r)) return;
    switch (skill) {
      case SkillId.TallowSwipe: case SkillId.DrownedSlap: case SkillId.DrownedHold: if (this.fine && skill === SkillId.TallowSwipe) { this.smear(R.slung, x, floor, z, yaw, r, who); this.stamp(D.Splat, x + dx * r * 0.8, floor, z + dz * r * 0.8, 0.62, dx, dz, 4 + Math.floor(rnd() * 3.99), MOLTEN, 0.5, 0.95, 8, 0.08); p.burst(R.gob, 4, x + dx * r * 0.7, floor + 0.8, z + dz * r * 0.7, 0.25, 1.1, 0.8, dx * 2.4, dz * 2.4); break; }
        this.smear(R.tallow, x, floor, z, yaw, r, who); break;
      case SkillId.TallowLunge: this.smear(this.fine ? R.slung : R.tallow, x + dx * r * 0.35, floor, z + dz * r * 0.35, yaw, r * 0.7, 0); p.burst(R.dust, 2, x, floor + 0.12, z, 0.2, 0.7, 0.2, dx, dz, 0.8); break;
      case SkillId.HoundLeap: this.smear(R.claw, x + dx * Math.max(0, r - 1.6), floor, z + dz * Math.max(0, r - 1.6), yaw, 1.6, 0); break;
      case SkillId.LadleSwipe:
        this.smear(this.fine ? R.slungLadle : R.ladle, x, floor, z, yaw, r, who);
        if (this.fine) for (let s = -1; s <= 1; s++) { const a = yaw + s * 0.55 + spread(0.15), q = Math.sin(a), c = Math.cos(a); this.stamp(D.Splat, x + q * r * 0.85, floor, z + c * r * 0.85, 0.7 + rnd() * 0.25, q, c, 4 + Math.floor(rnd() * 3.99), MOLTEN, 1, 0.97, 9, 0.08 + 0.04 * (s + 1)); }
        for (let s = 0; s < 10 * p.share; s++) { const a = yaw + spread(1), q = Math.sin(a), c = Math.cos(a); p.spawn(R.moltenDrop, x + q * 1.4, floor + 0.9, z + c * 1.4, q * 2.5, 1.2, c * 2.5, 1, rnd() * 0.06); }
        break;
      case SkillId.TollSlam: if (this.wShape[k] === TelegraphShape.Circle && e >= 0) this.smear(this.fine ? R.ironDown : R.tollSlam, Transform.x[e]!, floor, Transform.z[e]!, yaw, 3, who); break;
      case SkillId.TollSweep: case SkillId.HookSweep: case SkillId.HookBlow: this.smear(this.fine && skill === SkillId.TollSweep ? R.ironSweep : R.tollSweep, x, floor, z, yaw, r, who); p.burst(R.dust, 5, x + dx * r * 0.6, floor + 0.2, z + dz * r * 0.6, r * 0.4, 1, 0.4, dx * 1.5, dz * 1.5); break;
      // The Long Field, in what there is until it has a look of its own.
      case SkillId.GleanerSnatch: this.smear(R.tallow, x, floor, z, yaw, r, who); break;
      case SkillId.CrowmanStrike: this.smear(R.claw, x, floor, z, yaw, r, who); break;
      case SkillId.MowerOne: case SkillId.MowerTwo: case SkillId.MowerThree: this.smear(R.tollSweep, x, floor, z, yaw, r, who); p.burst(R.dust, 5, x + dx * r * 0.6, floor + 0.2, z + dz * r * 0.6, r * 0.4, 1, 0.4, dx * 1.5, dz * 1.5); break;
      case SkillId.OsmerSweep:
        this.smear(R.osmerSweep, x, floor, z, yaw, r, who);
        for (let s = 0; s < 26 * p.share; s++) { const a = yaw + spread(1.1), q = Math.sin(a), c = Math.cos(a), out = r * 0.9; p.spawn(R.moltenDrop, x + q * out, floor + rnd() * 1.3, z + c * out, q * 3.5, 1.5 + rnd() * 2, c * 3.5, 1.3, rnd() * 0.16); }
        break;
      case SkillId.OsmerReach:
        for (let s = 0; s < 22 * p.share; s++) { const d = rnd() * r; p.spawn(R.moltenDrop, x + dx * d + spread(0.3), floor + 0.15, z + dz * d + spread(0.3), spread(0.8), 2 + rnd() * 2, spread(0.8), 1.2, d * 0.012); }
        for (let s = 0; s < 7; s++) this.seam(x, floor, z, dx, dz, ((s + 0.5) / 7) * r, 0.5);
        break;
      case SkillId.OsmerFloor:
        if (this.wShape[k] === TelegraphShape.Arc) { this.pour(x, floor, z, yaw, r, this.wLen[k]!); break; }
        // One spoke of eight: a run of broken stone along it. The burst in the middle is shared.
        if (this.wShape[k] === TelegraphShape.Line) for (let s = 0; s < 4; s++) { const d = 1.8 + s * 2.6; if (d > r) break; this.seam(x, floor, z, dx, dz, d, 0.62); p.burst(R.moltenDrop, 2, x + dx * d, floor + 0.15, z + dz * d, 0.3, 1.2, 3.4, 0, 0, 1.3, d * 0.012); }
        break;
      case SkillId.OsmerFrenzy: this.smear((this.frenzy = !this.frenzy) ? R.osmerFrenzy : R.osmerFrenzyBack, x, floor, z, yaw, r, who); break;
      default: if (skill >= SkillId.HesterMow && skill <= SkillId.HesterHands) hesterBlow(this, g, skill, this.wShape[k]!, e, x, floor, z, dx, dz, r, this.wShape[k] === TelegraphShape.Line ? this.wR[k]! : this.wLen[k]!);
    }
  }
  private frenzy = false;
  /** A piece of a ring of wax standing up out of the floor: its ends are the gaps. */
  private pour(x: number, y: number, z: number, yaw: number, r: number, half: number) {
    const p = this.parts, mid = r - ARC_DEPTH / 2;
    this.arcs.play(R.waxPiece(half), x, y, z, yaw, mid);
    for (let s = 0; s < (4 + r * 1.6) * p.share; s++) { const a = yaw + spread(half * 0.97), q = Math.sin(a), c = Math.cos(a), d = mid + spread(ARC_DEPTH * 0.4); p.spawn(R.moltenDrop, x + q * d, y + 0.1, z + c * d, -q * 1.4, 2 + rnd() * 2, -c * 1.4, 1.3, rnd() * 0.06); if (s % 3 === 0) p.spawn(R.dust, x + q * d, y + 0.15, z + c * d, -q, 0.5, -c, 1.1); }
  }
  /** A swing already at its middle. */
  smear(s: Swing, x: number, y: number, z: number, yaw: number, reach: number, owner: number) { this.arcs.play(s, x, y, z, yaw, reach, -s.sweep * 0.45, owner); }
  private seam(x: number, y: number, z: number, dx: number, dz: number, d: number, size: number) {
    const px = x + dx * d + spread(0.2), pz = z + dz * d + spread(0.2), late = d * 0.012;
    this.stamp(D.Puddle, px, y, pz, size + rnd() * 0.25, 0, 1, 0, MOLTEN, 0.8, 0.9, 2.4, late); this.stamp(D.Cracks, px, y, pz, size * 1.5, 0, 1, 0, DANGER, 0.9, 0.6, 3, late);
  }

  private events(v: View, g: Game) {
    const r = this.reader, b = g.events, p = this.parts;
    this.how = v.crowd?.bodies ?? null; this.on = b;
    while (r.next()) {
      const i = r.i, x = b.x[i]!, z = b.z[i]!;
      if ((this.extras !== null && this.extras.event(g, i)) || this.dog.event(g, i) || this.along.event(g, i) || (this.job !== null && this.job.event(g, i)) || this.house.event(g, i, this) || this.nights.event(g, i) || (this.round !== null && this.round.event(g, i)) || (this.weir !== null && this.weir.event(g, i)) || (this.field !== null && this.field.event(g, i)) || (this.school !== null && this.school.event(g, i))) continue;
      switch (b.type[i]) {
        case Ev.Hit: this.onHit(g, i); break;
        case Ev.Death: this.onDeath(g, i); break;
        case Ev.Cast: this.onCast(g, i); break;
        case Ev.Impact: this.onImpact(g, i); break;
        case Ev.WayDone: KITS[classOfSkill(b.c[i]!)]?.done?.(this, g, i); break;
        case Ev.Telegraph: this.onTelegraph(g, i); break;
        case Ev.TelegraphEnd: this.onTelegraphEnd(g, i); break;
        case Ev.ProjectileEnd: {
          const e = b.a[i]!;
          if (e < 0) break;
          const px = x, pz = z, py = b.y[i]!;
          if (b.c[i] === SkillId.Lance) { this.fireburst(px, py, pz, 0.9); p.burst(R.hotSpark, 10, px, py, pz, 0.05, 3.5, 1.5, -this.lastVx[e]! * 0.12, -this.lastVz[e]! * 0.12); this.lights.flash(px, py, pz, FLAME_HOT, 3.5, 6, 0.25); }
          else if (this.field !== null && classOfSkill(b.c[i]!) < 0) this.field.breaks(px, 0, pz, 0.8);
          else KITS[classOfSkill(b.c[i]!)]?.ended?.(this, g, i);
          break;
        }
        case Ev.Step: {
          if (b.v[i]! < 1.5) break;
          const e = b.a[i]!; if (e < 0) break;
          p.ring(R.dust, 4 * b.v[i]!, Transform.x[e]!, Transform.y[e]! + 0.1, Transform.z[e]!, 0.3, 0.9, 0.1, 0.6);
          break;
        }
        case Ev.LootDrop: p.burst(b.c[i] === Rarity.Plain ? R.dust : R.mote, b.c[i]! >= Rarity.Cherished ? 16 : 5, x, 0.4, z, 0.15, 0.9, 1.2); if (b.c[i]! >= Rarity.Cherished) { this.lights.flash(x, 1.2, z, RARITY[b.c[i]!]!, 3, 5, 0.7); p.spawn(R.paleFlare, x, 0.6, z, 0, 0, 0, 2.6); } break;
        case Ev.LootPickup: for (let s = 0; s < 7; s++) p.spawn(R.gather, this.px + spread(0.5), this.py + 0.2, this.pz + spread(0.5), spread(1), 1.5, spread(1)); break;
        case Ev.Heal:
          p.ring(R.mote, 26, this.px, this.py + 0.1, this.pz, 0.55, 0.25, 2.6, 1.3); this.stamp(D.Shock, this.px, this.py, this.pz, 1.8, 0, 1, 0.4, HEAL, 0.6, 0, 0.7);
          this.lights.flash(this.px, this.py + 1.4, this.pz, HEAL, 2.4, 5, 0.7);
          if (fxOptions.numbers && b.v[i]! >= 1) this.numbers.add(b.v[i]!, this.px, this.py + 2, this.pz, NUMBER_HEAL, 0.38, 0.3);
          break;
        case Ev.LevelUp:
          p.spawn(R.column, this.px, this.py, this.pz, 0, 6, 0, 1.3); p.ring(R.mote, 40, this.px, this.py + 0.1, this.pz, 0.7, 0.6, 4, 1.5);
          this.stamp(D.Shock, this.px, this.py, this.pz, 4, 0, 1, 0.35, HEAL, 1, 0, 0.9); this.lights.flash(this.px, this.py + 2, this.pz, HEAL, 7, 9, 1.1);
          break;
        case Ev.BrazierLit: this.lampFlare(x, z, b.c[i]! < 3 ? LAMP_WICK : ARENA_WICK); break;
        case Ev.BrazierOut: {
          const wick = b.c[i]! < 3 ? LAMP_WICK : ARENA_WICK;
          for (let s = 0; s < 9; s++) p.spawn(R.smoke, x, wick, z, spread(0.15), 0.7, spread(0.15), 0.9, s * 0.1);
          for (let s = 0; s < 4; s++) this.leave(R.stolen, x, wick, z);
          p.burst(R.emberFall, 12, x, wick, z, 0.2, 1.4, 1);
          break;
        }
        case Ev.GateOpen: for (let s = 0; s < 22 * p.share; s++) p.spawn(R.dust, x + spread(1.9), 3.6 - rnd() * 0.6, z + spread(1.9), spread(0.2), -1.2, spread(0.2), 0.7, rnd() * 0.6); this.solids.chips(STONE, 0, 8, x, 3.2, z, 0, 0, 0, 0.8, 0.5, 0.06); break;
        case Ev.ChestOpen: p.spawn(R.column, x, 0.4, z, 0, 2.6, 0, 0.7); p.burst(R.mote, 18, x, 0.7, z, 0.25, 0.8, 1.6); this.lights.flash(x, 1, z, HEAL, 3, 5, 0.9); break;
        case Ev.BossSpawn: if (g.level.arenaLamps.length > 0) for (let s = 0; s < g.level.arenaLamps.length; s++) p.burst(R.ember, 10, g.level.arenaLamps[s]!.x, ARENA_WICK, g.level.arenaLamps[s]!.z, 0.2, 1.2, 1); break;
        case Ev.BossPhase: this.bossPhase(g, b.c[i]!); break;
        case Ev.BossDead: { const e = g.world.deref(g.level.boss); if (e >= 0) for (let s = 0; s < 40 * p.share; s++) p.spawn(R.paleMote, Transform.x[e]! + spread(1), Transform.y[e]! + rnd() * 2.6, Transform.z[e]! + spread(1), 0, 0.3, 0, 1.4, rnd() * 1.5); break; }
        case Ev.PlayerDead: for (let s = 0; s < 8; s++) p.spawn(R.wisp, this.px, this.py + 1, this.pz, spread(0.1), 0.4, spread(0.1), 2, s * 0.12); this.gutter = 4; break;
        case Ev.PlayerRespawn: p.spawn(R.column, this.px, this.py, this.pz, 0, 5, 0, 1); p.burst(R.mote, 24, this.px, this.py + 0.8, this.pz, 0.5, 0.9, 1.2); this.gutter = 0; break;
        case Ev.Alert: { const e = b.a[i]!; if (e >= 0 && g.world.isAlive(e)) { anchor(e, Bone.Flame, Transform.x[e]!, Transform.y[e]!, Transform.z[e]!, Transform.rot[e]!); p.spawn(R.flare, at[0]!, at[1]! + 0.1, at[2]!, 0, 0, 0, 0.8); p.burst(R.ember, 3, at[0]!, at[1]!, at[2]!, 0.05, 0.8, 1); } break; }
      }
    }
  }

  private bossPhase(g: Game, phase: number) {
    const e = g.world.deref(g.level.boss), p = this.parts;
    if (e < 0 || phase < 2) return;
    if (Model.id[e] === ModelId.Hester) { hesterPhase(this, e, phase); return; }
    if (Model.id[e] === ModelId.Allbright) { this.allbright?.phase(e, phase); return; }
    if (Model.id[e] === ModelId.Perrin) { this.perrin?.phase(e, phase); return; }
    if (Model.id[e] === ModelId.Harvey) { p.ring(R.dust, 26, Transform.x[e]!, Transform.y[e]! + 0.2, Transform.z[e]!, 0.9, 3.4, 0.5, 1.5); return; }
    const x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!;
    this.stamp(D.Shock, x, y, z, 11, 0, 1, 0.25, phase === 2 ? DANGER : DAWN, 1.1, 0.25, 1.1);
    this.arcs.play(R.waxWall, x, y, z, 0, phase === 2 ? 6 : 4);
    this.solids.chips(WAX, 0.9, 40, x, y + 1.8, z, y, 0, 0, 4.5, 4.5, 0.2, 4); // the pour breaks off him
    p.burst(R.moltenDrop, 50, x, y + 1.8, z, 0.6, 4.5, 4, 0, 0, 1.4); p.burst(phase === 2 ? R.soot : R.smoke, 16, x, y + 1.2, z, 0.9, 2.2, 1, 0, 0, 2.2);
    p.spawn(R.flare, x, y + 2, z, 0, 0, 0, 4); this.lights.flash(x, y + 2.2, z, phase === 2 ? DANGER : DAWN, 14, 13, 0.9, true);
    this.stamp(D.Puddle, x, y, z, 1.7, 0, 1, 0, MOLTEN, 0.7, 0.85, 5);
  }

  // Things that last ----------------------------------------------------------------------------------

  /** The next flame: x, y, z, width, height, brightness, id, lean x, lean z. Written before `burn`, because numbers handed to a function that is not inlined each cost a little garbage. */
  readonly f = new Float32Array(9);
  burn(kind: P, color: Rgb, soft: number, cover: number) {
    const f = this.f, q = this.parts.q, id = f[6]!, flick = 1 + 0.07 * Math.sin(this.time * 11.3 + id * 40) + 0.05 * Math.sin(this.time * 19.7 + id * 71);
    q[0] = f[0]!; q[1] = f[1]!; q[2] = f[2]!; q[3] = f[7]!; q[4] = 1; q[5] = f[8]!; q[6] = f[3]!; q[7] = f[4]! * flick; q[8] = f[5]! * flick; q[9] = id; q[11] = cover;
    // Two stores, not one of either: a value that is one argument or a sum has to become an object first.
    if (soft > 0) q[10] = soft; else q[10] = Math.min(0.3, f[3]!);
    this.parts.put(kind, color);
  }
  flame(x: number, y: number, z: number, w: number, h: number, gain: number, id: number, leanX = 0, leanZ = 0, color: Rgb = FLAME) {
    const f = this.f;
    f[0] = x; f[1] = y; f[2] = z; f[3] = w; f[4] = h; f[5] = gain; f[6] = id; f[7] = leanX; f[8] = leanZ;
    this.burn(P.Flame, color, 0, 0.25);
  }

  private showWicks(v: View, g: Game) {
    const fx = v.focusX, fz = v.focusZ, ending = g.level.state === 'ended';
    this.greatLevel = damp(this.greatLevel, ending ? 0 : 1, ending ? 2.4 : 4, this.dt);
    const dim = ending ? 0.25 + 0.75 * this.greatLevel : 1;
    if (wicks !== null) {
      for (let i = 0; i < wickCount; i++) {
        const o = i * 5, x = wicks[o]!, z = wicks[o + 2]!;
        if (Math.abs(x - fx) > 17 || Math.abs(z - fz) > 17) continue;
        this.flame(x, wicks[o + 1]!, z, wicks[o + 3]!, wicks[o + 4]!, 0.95 * dim, (i * 0.377) % 1);
      }
    } else {
      const list = g.dungeon.lights;
      for (let i = 0; i < list.length; i++) {
        const l = list[i]!;
        if (Math.abs(l.x - fx) > 17 || Math.abs(l.z - fz) > 17) continue;
        const id = (i * 0.377) % 1;
        if (l.kind === 'torch') this.flame(l.x, l.y - 0.1, l.z, 0.17, 0.52, dim, id);
        else if (l.kind === 'candle') this.flame(l.x, l.y - 0.05, l.z, 0.07, 0.2, 0.9 * dim, id);
        else if (l.kind === 'brazier') { this.flame(l.x, l.y - 0.25, l.z, 0.34, 1.0, dim, id); this.flame(l.x + 0.13, l.y - 0.25, l.z - 0.1, 0.22, 0.62, 0.9 * dim, (id + 0.3) % 1, 0.12); this.flame(l.x - 0.14, l.y - 0.25, l.z + 0.08, 0.2, 0.55, 0.9 * dim, (id + 0.6) % 1, -0.12); }
        if ((l.kind === 'torch' || l.kind === 'brazier') && rnd() < this.dt * (l.kind === 'brazier' ? 5 : 1.6) * this.parts.share) this.parts.spawn(R.ember, l.x + spread(0.08), l.y + 0.2, l.z + spread(0.08), spread(0.2), 0.6, spread(0.2), 0.7);
        if (l.kind === 'vat' && rnd() < this.dt * 3 * this.parts.share) { this.parts.spawn(R.smoke, l.x + spread(0.5), l.y, l.z + spread(0.5), 0, 0.4, 0, 0.8); this.parts.spawn(R.moltenDrop, l.x + spread(0.5), l.y - 0.1, l.z + spread(0.5), spread(0.3), 1.4, spread(0.3), 0.8); }
      }
    }
    if (this.great >= 0 && Math.abs(this.greatX - fx) < 24 && Math.abs(this.greatZ - fz) < 24) {
      const k = this.greatLevel;
      // The flame itself burns with all the others (engine/flames.ts); here is only its breath.
      if (k > 0.03) this.parts.show(P.Glow, FLAME, 0.035 * k, this.greatX, this.greatY + 0.9, this.greatZ, 0, 1, 0, 3.4, 3.4, 0.5, 1);
      if (ending && k > 0.05 && rnd() < this.dt * 24) this.parts.spawn(R.smoke, this.greatX, this.greatY + 0.2, this.greatZ, spread(0.2), 0.8, spread(0.2), 1.4);
    }
    this.lamps(g.level.lamps, 0, LAMP_WICK); this.lamps(g.level.arenaLamps, 8, ARENA_WICK);
  }

  private lamps(list: Game['level']['lamps'], base: number, wick: number) {
    for (let i = 0; i < list.length && base + i < 16; i++) {
      const l = list[i]!, k = (this.lampLevel[base + i] = damp(this.lampLevel[base + i]!, l.lit ? 1 : 0, l.lit ? 5 : 9, this.dt));
      if (k > 0.02) {
        this.parts.show(P.Glow, FLAME, 0.05 * k, l.x, wick + 0.35, l.z, 0, 1, 0, 1.1, 1.1, 0.3 + i * 0.2, 0.8);
        if (rnd() < this.dt * 4 * this.parts.share) this.parts.spawn(R.ember, l.x + spread(0.12), wick + 0.3, l.z + spread(0.12), spread(0.2), 0.7, spread(0.2), 0.8);
      }
      if (!l.lit && l.progress > 0.005) {
        const t = saturate(l.progress);
        this.decals.push(D.Progress, l.x, 0, l.z, 2, 0, 1, 0, FLAME, 1, 0.4, t, i);
                if (rnd() < this.dt * (12 + 26 * t) * this.parts.share) { const a = rnd() * TAU; this.parts.spawn(R.ember, l.x + Math.cos(a) * 1.9, 0.1, l.z + Math.sin(a) * 1.9, -Math.cos(a) * 1.7, 1.2, -Math.sin(a) * 1.7, 0.9); }
      }
    }
  }

  private showBodies(v: View, g: Game, alpha: number) {
    const q = this.bodies, p = this.parts, now = g.time, dt = this.dt, f = this.f, at_ = this.where, hx = this.px, hz = this.pz;
    let lit = 0, close = 0;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!, x = Transform.px[e]! + (Transform.x[e]! - Transform.px[e]!) * alpha, y = Transform.py[e]! + (Transform.y[e]! - Transform.py[e]!) * alpha, z = Transform.pz[e]! + (Transform.z[e]! - Transform.pz[e]!) * alpha;
      if (Math.abs(x - v.focusX) > 18 || Math.abs(z - v.focusZ) > 18) continue;
      const model = Model.id[e]!, k = Model.scale[e]!, seed = Model.seed[e]!, dead = g.world.has(e, Corpse);
      // A sixth of a second after the fall the wick is out, and there is nothing left to show.
      if (dead && e !== g.player && Corpse.t[e]! > 0.17) continue;
      at_[0] = x; at_[1] = y; at_[2] = z;
      if (e === g.player) { this.px = x; this.py = y; this.pz = z; this.mourner(g, e, x, y, z, lerpAngle(Transform.prot[e]!, Transform.rot[e]!, alpha)); }
      else if (model === ModelId.Wickhound && Fighter.side[e] !== Side.Dead) { if (!dead) herDog(this, e, at_, alpha); }
      else if (!Model.hidden[e]) {
        if (!dead && Fighter.side[e] === Side.Dead && (x - hx) * (x - hx) + (z - hz) * (z - hz) < 30) close += isBig(model) ? 2 : 1;
        const burning = Model.flame[e]! * v.lights.hush * (1 - Model.dissolve[e]!) * (dead ? saturate(1 - Corpse.t[e]! * 6) : 1);
        if (burning > 0.02) {
          anchorTo(e, Bone.Flame, at_, alpha);
          f[0] = at[0]!; f[1] = at[1]!; f[2] = at[2]!; f[5] = 1; f[6] = seed; f[7] = (Transform.px[e]! - Transform.x[e]!) * 6; f[8] = (Transform.pz[e]! - Transform.z[e]!) * 6;
          if (model === ModelId.Osmer) this.osmer(v, g, e, at[0]!, at[1]!, at[2]!, k, burning);
          else if (model === ModelId.Hester) hesterFlame(this, g, e, at[0]!, at[1]!, at[2]!, k, burning, dt);
          else if (model === ModelId.Wickhound) {
            const rot = Transform.rot[e]!, s = Math.sin(rot), c = Math.cos(rot), ax = at[0]!, ay = at[1]!, az = at[2]!;
            f[3] = 0.055 * k; f[5] = 0.9;
            for (let w = 0; w < 3; w++) { const o = 0.12 - w * 0.24; f[0] = ax + s * o; f[1] = ay - w * 0.03; f[2] = az + c * o; f[4] = (0.2 - w * 0.03) * k * burning; f[6] = (seed + w * 0.31) % 1; this.burn(P.Flame, WICK_HOUND, 0, 0.25); }
          } else if (model === ModelId.Chandler) { f[3] = 0.1 * k; f[4] = 0.24 * k * burning; f[5] = 0.85; this.burn(P.Flame, WICK_CHANDLER, 0, 0.25); f[3] = f[4] = 0.42; f[5] = 0.08; this.burn(P.Glow, MOLTEN, 0.3, 0); }
          else {
            // No two burn alike: one stands tall, one has nearly drowned in its own wax, every sixth has a second wick, and now and then the air takes one for a moment.
            const big = isBig(model), own = (seed * 7.13) % 1, other = (seed * 13.7 + 0.31) % 1, color = big ? WICK_TOLLMAN : model === ModelId.TallowedB ? WICK_B : FLAME;
            const gust = Math.max(0, Math.sin(this.time * (0.7 + other * 0.8) + seed * 90) - 0.86) * 4.5;
            f[3] = (big ? 0.13 : 0.075) * k * (0.84 + 0.42 * other); f[4] = (big ? 0.46 : 0.26) * k * burning * (0.62 + 0.8 * own * own + 0.12 * other) * (1 - gust); f[7] = f[7]! + gust * 0.5 + (other - 0.5) * 0.18; f[8] = f[8]! + (own - 0.5) * 0.18;
            this.burn(P.Flame, color, 0, 0.25);
            if (!big && other > 0.83) { f[0] = at[0]! + 0.075 * k; f[1] = at[1]! - 0.03; f[2] = at[2]! - 0.05 * k; f[3] = f[3]! * 0.8; f[4] = f[4]! * 0.62; f[6] = (seed + 0.37) % 1; this.burn(P.Flame, color, 0, 0.25); }
          }
          if (lit < fxOptions.headLights && model !== ModelId.Osmer) { lit++; this.lights.hold(e + 1, at[0]!, at[1]! + 0.15, at[2]!, FLAME, 0.34 * burning, 3.2, LightFlag.NoShadow | LightFlag.Flicker); }
        }
      }
      if (dead) continue;
      if (this.weir !== null) this.weir.body(g, e, at_);
      if (Status.burnUntil[e]! > now) {
        const left = saturate((Status.burnUntil[e]! - now) * 3), tall = (model === ModelId.Wickhound || model === ModelId.Goose ? 0.55 : isBig(model) ? 1.9 : isBoss(model) ? 2.2 : 1.15) * k, wide = (isBig(model) || isBoss(model) ? 0.5 : 0.24) * k;
        f[3] = 0.25 * k * left; f[4] = 0.85 * k * left; f[5] = 0.6 * (e === g.player ? 1 : this.atFeet(x, z)); f[7] = f[8] = 0;
        for (let s = 0; s < 3; s++) { const side = (s - 1) * wide * 0.8 + spreadOf(seed, s) * 0.1; /* on the side the camera sees */ f[0] = x + 0.32 * k + side; f[1] = y + tall * (0.12 + 0.2 * ((s + 1) % 3)); f[2] = z + 0.32 * k - side; f[6] = (seed + s * 0.37) % 1; this.burn(P.Flame, FLAME, 0, 0.25); }
        this.owed[e] = this.owed[e]! + dt * 15 * p.share;
        while (this.owed[e]! >= 1) { this.owed[e] = this.owed[e]! - 1; const o = p.o; o[0] = x + 0.2 + spread(wide); o[1] = y + rnd() * tall; o[2] = z + 0.2 + spread(wide); o[3] = spread(0.3); o[4] = 0.5; o[5] = spread(0.3); o[6] = 1; o[7] = 0; p.go(rnd() < 0.7 ? R.fireSmall : R.ember); }
      }
      if (Status.stunUntil[e]! > now && e !== g.player) {
        const top = y + (isBig(model) ? 2.7 : 1.75) * k, q2 = p.q;
        for (let s = 0; s < 3; s++) { const a = this.time * 3.4 + s * 2.094; q2[0] = x + Math.cos(a) * 0.42 * k; q2[1] = top + Math.sin(a * 1.7) * 0.06; q2[2] = z + Math.sin(a) * 0.42 * k; q2[3] = q2[5] = q2[11] = 0; q2[4] = 1; q2[6] = q2[7] = 0.07; q2[8] = 0.8; q2[9] = s * 0.3; q2[10] = 0.1; p.put(P.Glow, SOUL); }
      }
    }
    this.close = close;
  }
  /** Where the body being looked at stands. */
  private readonly where = new Float32Array(3);

  private mourner(g: Game, e: number, x: number, y: number, z: number, rot: number) {
    const p = this.parts, ps = g.ps, share = saturate(ps.flame / Math.max(1, ps.flameMax)), dt = this.dt;
    this.gutter = Math.max(0, this.gutter - dt);
    if (Model.id[e] === ModelId.Mourner && Anim.clip[e] === Clip.censer && !ps.dead) { this.censer(e, x, y, z, rot); return; }
    anchor(e, Bone.Lantern, x, y, z, rot);
    const lx = at[0]!, ly = at[1]!, lz = at[2]!;
    p.player.value.set(lx, ly, lz);
    if (ps.dead) return;
    const cut = this.gutter > 0 ? 0.35 + 0.65 * Math.abs(Math.sin(this.time * 23) * Math.sin(this.time * 7.7)) : 1, k = (0.45 + 0.55 * share) * cut;
    this.flame(lx, ly - 0.06, lz, 0.055 * (0.7 + 0.3 * k), 0.17 * k, 0.9, 0.42);
    p.show(P.Glow, FLAME, 0.2 * k, lx, ly, lz, 0, 1, 0, 0.42, 0.42, 0.42, 0.4);
    // A lantern with nothing left in it smokes.
    this.lowFlame = damp(this.lowFlame, share < 0.08 || this.gutter > 0.3 ? 1 : 0, 6, dt);
    if (this.lowFlame > 0.3 && rnd() < dt * 9) p.spawn(R.wisp, lx, ly + 0.08, lz, spread(0.05), 0.35, spread(0.05), 0.9);
  }

  private censer(e: number, x: number, y: number, z: number, rot: number) {
    const p = this.parts, len = Math.max(0.1, clipLength[Model.id[e]!]![Clip.censer]!), turn = Anim.time[e]! / len, r = this.censerReach * 0.86, a = rot + turn * TAU, s = Math.sin(a), c = Math.cos(a), h = y + 0.95 + 0.16 * Math.sin(a * 2);
    const lx = x + s * r, lz = z + c * r;
    p.player.value.set(lx, h, lz);
    // The chain's turning light: a comet, its trail round the circle, and what is flung off it.
    p.show(P.Glow, FLAME_HOT, this.fine ? 0.34 : 0.75, lx, h, lz, 0, 1, 0, 0.62, 0.62, 0.3, 0.5);
    p.show(P.Flame, FLAME_HOT, 0.9, lx, h, lz, -c * 0.95, 0.25, s * 0.95, 0.3, 1.1, 0.71, 0.3, 0.2);
    if (this.fine) {
      // Round behind it, and once more hanging from it: a chain of fire with a thickness.
      this.arcs.show(A.Slash, FLAME, 1.05, 0.75, x, y, z, a - TAU * 0.99, 0, TAU * 1.1, r * 0.62, 1.06, r * 1.10, 0.88, 0, 0.05, 0.9, 0.56, 1, 0.37);
      this.arcs.show(A.Slash, FLAME, 0.75, 0.5, x, y, z, a - TAU * 0.99, 0, TAU * 1.1, r * 1.0, 0.45, r * 1.10, 0.90, 0, 0.05, 0.9, 0.34, 1, 0.71);
    } else this.arcs.show(A.Fire, FLAME, 1.15, 0.18, x, y, z, a - TAU, 0, TAU, r * 0.72, 0.98, r * 1.14, 0.86, 0, 0.05, 1, 0.8, 1, 0.37);
    this.owed[e] = this.owed[e]! + this.dt * 95 * p.share;
    while (this.owed[e]! >= 1) {
      this.owed[e] = this.owed[e]! - 1;
      const back = a - rnd() * 0.5, bs = Math.sin(back), bc = Math.cos(back), kind = rnd();
      p.spawn(kind < 0.4 ? R.fireSmall : kind < 0.75 ? R.spark : R.emberFall, x + bs * r, h + spread(0.12), z + bc * r, bc * 3.4 + bs * 1.8, 0.5, -bs * 3.4 + bc * 1.8);
    }
    this.lights.hold(2001, lx, h + 0.35, lz, FLAME_HOT, 2.6, 7, LightFlag.Dynamic);
    this.decals.push(D.Glow, x, y, z, this.censerReach * 1.1, 0, 1, 0, FLAME, 0.09, 0, 0);
  }

  private osmer(v: View, g: Game, e: number, x: number, y: number, z: number, k: number, burning: number) {
    const p = this.parts, phase = g.level.bossPhase, fierce = phase >= 3 ? 1.55 : phase === 2 ? 1.2 : 1;
    p.boss.value.set(x, y, z);
    // One flame on each stub of the crown that still burns.
    for (let i = 0; i < CROWN.length; i++) if (v.crowd.socket(e, CROWN[i]!, at)) this.flame(at[0]!, at[1]!, at[2]!, 0.075 * k * fierce, (0.26 + (i % 3) * 0.05) * k * fierce * burning, 0.95, (i * 0.29) % 1);
    this.lights.hold(2002, x, y + 0.5, z, phase === 2 ? DANGER : FLAME, 1.5 * fierce, 8, LightFlag.Flicker);
    if (rnd() < this.dt * (phase === 2 ? 14 : 4) * p.share) p.spawn(phase === 2 ? R.soot : R.wisp, x + spread(0.5), y - rnd() * 1.6, z + spread(0.5), spread(0.3), 0.3, spread(0.3), phase === 2 ? 1.2 : 1.6);
    if (rnd() < this.dt * (phase >= 3 ? 34 : 9) * p.share) p.spawn(phase >= 3 ? R.ember : R.moltenDrop, x + spread(0.6), y - 0.3 - rnd() * 1.7, z + spread(0.6), spread(0.6), 0.3, spread(0.6), 1.1);
  }

  private showShots(alpha: number) {
    const q = this.shots, p = this.parts;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!, x = lerp(Transform.px[e]!, Transform.x[e]!, alpha), z = lerp(Transform.pz[e]!, Transform.z[e]!, alpha), ty = lerp(Transform.py[e]!, Transform.y[e]!, alpha);
      const vx = Projectile.vx[e]!, vz = Projectile.vz[e]!, speed = Math.max(0.01, Math.sqrt(vx * vx + vz * vz)), dx = vx / speed, dz = vz / speed;
      if (Projectile.skill[e] === SkillId.GleanerClod) { this.solids.show(S.Glob, EARTH, 0, 1, x, ty, z, 0.12, 0.1, 0.13, 0.71, 0, 0.71, this.time * 9 + e, (e * 0.137) % 1); if (rnd() < this.dt * 12 * p.share) p.spawn(R.dust, x, ty, z, 0, 0, 0, 0.3); continue; }
      const wax = Projectile.skill[e] === SkillId.WaxLob || Projectile.skill[e] === SkillId.LadleSwipe, y = wax ? ty : Math.max(ty, 1.05), key = e + 1025;
      this.lastX[e] = x; this.lastY[e] = y; this.lastZ[e] = z; this.lastVx[e] = vx; this.lastVz[e] = vz;
      const own = kitOf(Projectile.skill[e]!);
      if (own?.shot) { this.lastY[e] = ty; own.shot(this, e, x, ty, z, dx, dz, speed); continue; }
      if (wax && this.fine) { this.slung(e, x, y, z, vx, (Transform.y[e]! - Transform.py[e]!) * 60, vz); continue; }
      if (wax) {
        const spin = this.time * 7 + e;
        this.solids.show(S.Glob, WAX, 1, 0.75, x, y, z, 0.17, 0.15, 0.2, 0.71, 0, 0.71, spin, (e * 0.137) % 1);
        p.show(P.Glow, MOLTEN, 0.4, x, y, z, 0, 1, 0, 0.55, 0.55, 0.2, 0.4);
        if (rnd() < this.dt * 34 * p.share) p.spawn(rnd() < 0.3 ? R.smoke : R.moltenDrop, x + spread(0.08), y, z + spread(0.08), vx * 0.25, 0, vz * 0.25, 0.7);
        this.lights.hold(key, x, y + 0.2, z, MOLTEN, 0.9, 4.5, LightFlag.NoShadow);
        continue;
      }
      if (this.school !== null && Projectile.skill[e] === SkillId.InkThrow) { this.lastY[e] = ty; this.school.ink(e, x, ty, z, dx, dz); continue; }
      if (this.field !== null && classOfSkill(Projectile.skill[e]!) < 0) { this.lastY[e] = ty; this.field.clod(e, x, ty, z, dx, dz); continue; }
      // A spear of fire: white point, two tongues streaming back, embers dropping out of it.
      p.show(P.Flame, FLAME, 0.95, x + dx * 0.25, y, z + dz * 0.25, -dx, 0.02, -dz, 0.27, 1.75, 0.33, 0.35, 0.25);
      p.show(P.Flame, FLAME_HOT, 1.0, x + dx * 0.3, y, z + dz * 0.3, -dx, 0, -dz, 0.13, 1.15, 0.71, 0.2, 0);
      p.show(P.Glow, FLAME, 0.55, x + dx * 0.05, y, z + dz * 0.05, 0, 1, 0, 0.5, 0.5, 0.3, 0.5);
      this.owed[e] = this.owed[e]! + this.dt * 210 * p.share;
      while (this.owed[e]! >= 1) {
        this.owed[e] = this.owed[e]! - 1;
        const back = rnd() * speed * this.dt, kind = rnd();
        const o = p.o; o[0] = x - dx * back + spread(0.07); o[1] = y + spread(0.07); o[2] = z - dz * back + spread(0.07); o[3] = dx * 2 + spread(0.8); o[4] = spread(0.6); o[5] = dz * 2 + spread(0.8); o[6] = 0.9; o[7] = 0;
        p.go(this.fine ? (kind < 0.10 ? R.tatter : kind < 0.82 ? R.flung : R.emberFall) : kind < 0.55 ? R.fireSmall : kind < 0.72 ? R.spark : kind < 0.92 ? R.emberFall : R.soot);
      }
      this.lights.hold(key, x, y + 0.25, z, FLAME_HOT, 3.4, 8, LightFlag.Dynamic);
      this.decals.push(D.Glow, x, 0, z, 1.5, 0, 1, 0, FLAME, 0.12, 0, 0);
    }
  }

  /** A ladleful in the air: a lump drawn out along its flight, crust and seams, with threads and drops coming off behind it. */
  private slung(e: number, x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    const p = this.parts, speed = Math.max(0.5, Math.sqrt(vx * vx + vy * vy + vz * vz)), dx = vx / speed, dy = vy / speed, dz = vz / speed, flat = Math.sqrt(dx * dx + dy * dy);
    const b = this.solids.q, long = 0.19 + Math.min(0.09, speed * 0.009);
    b[0] = x; b[1] = y; b[2] = z; b[3] = 0.15; b[4] = 0.135; b[5] = long; b[6] = flat > 1e-3 ? -dy / flat : 0; b[7] = flat > 1e-3 ? dx / flat : 1; b[8] = 0; b[9] = 0.12; b[10] = 0.86; b[11] = Math.acos(Math.max(-1, Math.min(1, dz))); b[12] = (e * 0.137) % 1; this.solids.put(S.Slung, WAX);
    p.show(P.Flame, FLAME, 0.42, x - dx * 0.16, y - dy * 0.16, z - dz * 0.16, -dx, -dy + 0.12, -dz, 0.15, 0.95, (e * 0.31) % 1, 0.3, 0.35);
    p.show(P.Glow, FLAME, 0.09, x, y, z, 0, 1, 0, 0.62, 0.62, 0.2, 0.4);
    this.owed[e] = this.owed[e]! + this.dt * 60 * p.share;
    while (this.owed[e]! >= 1) { this.owed[e] = this.owed[e]! - 1; const back = rnd() * 0.3, o = p.o; o[0] = x - dx * back + spread(0.08); o[1] = y - dy * back + spread(0.08); o[2] = z - dz * back + spread(0.08); o[3] = vx * 0.45 + spread(0.5); o[4] = vy * 0.35 + spread(0.4); o[5] = vz * 0.45 + spread(0.5); o[6] = 0.95; o[7] = 0; const kind = rnd(); p.go(kind < 0.62 ? R.gob : kind < 0.9 ? R.tatter : R.wisp); }
    this.lights.hold(e + 1025, x, y + 0.2, z, MOLTEN, 1.7, 5, LightFlag.NoShadow);
  }

  /** Where the patch is that a kit draws now, how old it is and how long it has left (`Kit.patch`). */
  readonly spot = new Float64Array(5);
  private puddle(e: number, each: number) {
    const p = this.parts, f = this.f, x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!, r = Zone.radius[e]!, max = Math.max(0.01, Zone.max[e]!), left = Zone.life[e]!, t = saturate(1 - left / max), age = max - left, id = (e * 0.137) % 1;
    // Wax on the floor: spreads, burns, skins over.
    const spreadOut = smooth(0, 0.3, age), k = smooth(0, 0.8, left);
    const l = this.decals.q; l[0] = x; l[1] = y; l[2] = z; l[3] = r * (0.35 + 0.65 * spreadOut); l[4] = 0; l[5] = 1; l[6] = 0; l[7] = 0.95 * k * (0.45 + 0.55 * each); l[8] = 0.94 * k; l[9] = t * 0.75; l[10] = id; l[11] = 1; this.decals.lay(D.Puddle, MOLTEN);
    for (let s = 0; s < 5; s++) { const a = id * 6 + s * 1.257 + s * s * 0.3, d = r * (0.25 + 0.5 * ((s * 0.618 + id) % 1)); f[0] = x + Math.cos(a) * d; f[1] = y; f[2] = z + Math.sin(a) * d; const low = (this.warned(f[0]!, f[2]!) ? 0.4 : 1) * this.atFeet(f[0]!, f[2]!); f[3] = 0.15 * k; f[4] = (0.34 + 0.22 * ((s * 0.37 + id) % 1)) * k * spreadOut * (0.4 + 0.6 * low); f[5] = 0.8 * low; f[6] = (id + s * 0.23) % 1; f[7] = f[8] = 0; this.burn(P.Flame, FLAME, 0, 0.25); }
    if (rnd() < this.dt * 5 * p.share && !this.warned(x, z)) p.spawn(rnd() < 0.5 ? R.ember : R.smoke, x + spread(r * 0.6), y + 0.1, z + spread(r * 0.6), 0, 0.6, 0, 0.7);
    const h = this.lights.q; h[0] = x; h[1] = y + 0.5; h[2] = z; h[3] = 0.85 * k * each; h[4] = 4; this.lights.keep(e + 3001, MOLTEN, LightFlag.NoShadow | LightFlag.Flicker);
  }
  private showZones(g: Game) {
    const q = this.zones, p = this.parts, f = this.f;
    for (let i = 0; i < KEEP; i++) this.kSeen[i] = 0;
    // Many puddles side by side share their light, or the middle of a fight is one blaze with no shapes in it.
    let wet = 0;
    for (let i = 0; i < q.count; i++) if (Zone.len[q.ids[i]!]! <= 0 && Zone.skill[q.ids[i]!] === SkillId.WaxPuddle) wet++;
    const each = wet > 1 ? 1 / Math.sqrt(wet) : 1;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!, x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!, r = Zone.radius[e]!, max = Math.max(0.01, Zone.max[e]!), left = Zone.life[e]!, t = saturate(1 - left / max), age = max - left, id = (e * 0.137) % 1;
      const own = kitOf(Zone.skill[e]!);
      if (this.school !== null && Zone.skill[e] === SkillId.InkBlot) { this.school.blot(x, y, z, r, age, left, id); continue; }
      if (own?.patch) { const s = this.spot; s[0] = x; s[1] = y; s[2] = z; s[3] = age; s[4] = left; own.patch(this, g, e); continue; }
      if (Zone.skill[e] === SkillId.Vigil) {
        const up = smooth(0, 0.18, age), k = up * smooth(0, 0.35, left), h = 0.6 * (1 - 0.4 * t);
        this.solids.show(S.Candle, WAX, 1.15, 0.12, x, y + h * up, z, 0.17, h * up, 0.17, 0, 1, 0, id * 6, id);
        this.flame(x, y + h * 2 * up, z, 0.17 * k, 0.66 * k, 1.1, id); p.show(P.Glow, FLAME, 0.22 * k, x, y + h * 2 + 0.2, z, 0, 1, 0, 0.9, 0.9, id, 0.5);
        this.decals.push(D.Vigil, x, y, z, r * up, 0, 1, 0, FLAME, 0.75, 0.1, k, id);
        this.lights.hold(e + 3001, x, y + h * 2 + 0.45, z, FLAME, 4.2 * k, r * 2.3, LightFlag.Dynamic | LightFlag.CharacterShadows | LightFlag.Flicker);
        if (rnd() < this.dt * 20 * p.share) { const a = rnd() * TAU, c = Math.cos(a), s = Math.sin(a); p.spawn(R.ember, x + c * r * 0.95, y + 0.1, z + s * r * 0.95, -c * r * 1.1, 0.5, -s * r * 1.1, 0.8); }
        let slot = -1;
        for (let w = 0; w < KEEP; w++) if (this.kBy[w] === e + 1) { slot = w; break; } else if (slot < 0 && this.kBy[w] === 0) slot = w;
        if (slot >= 0) { this.kBy[slot] = e + 1; this.kX[slot] = x; this.kY[slot] = y + h * 2; this.kZ[slot] = z; this.kSeen[slot] = 1; }
      } else if (Zone.len[e]! > 0 && r > COBBLES) this.nights.cobble(e, x, y, z, age, left);
      else if (Zone.len[e]! > 0) {
        const len = Zone.len[e]!, dx = Zone.dx[e]!, dz = Zone.dz[e]!, k = smooth(0, 0.12, age) * smooth(0, 0.5, left), half = len * 0.5;
        this.decals.push(D.FireLine, x + dx * half, y, z + dz * half, r, dx, dz, half, FLAME, 1.1 * k, 0.6, t, id);
        const n = Math.min(16, Math.ceil(len / 0.34));
        for (let s = 0; s < n; s++) {
          const h0 = (s * 0.618 + id) % 1, h1 = (s * 0.381 + id * 3) % 1, along = ((s + 0.5) / n) * len, side = (h0 - 0.5) * r * 1.1;
          f[0] = x + dx * along + dz * side; f[1] = y; f[2] = z + dz * along - dx * side;
          const low = (this.warned(f[0]!, f[2]!) ? 0.4 : 1) * this.atFeet(f[0]!, f[2]!); f[3] = 0.13 + 0.08 * h0; f[4] = (0.4 + 0.5 * h1) * k * (0.4 + 0.6 * low); f[5] = 0.85 * k * low; f[6] = h1; f[7] = 0.15 * dx; f[8] = 0.15 * dz; this.burn(P.Flame, FLAME, 0, 0.25);
        }
        if (rnd() < this.dt * len * 5 * p.share) { const s = rnd() * len; if (!this.warned(x + dx * s, z + dz * s)) p.spawn(rnd() < 0.7 ? R.ember : R.smoke, x + dx * s, y + 0.3, z + dz * s, spread(0.2), 0.7, spread(0.2), 0.8); }
        this.lights.hold(e + 3001, x + dx * half, y + 0.6, z + dz * half, FLAME, 1.7 * k, 5.5, LightFlag.Flicker);
      } else if (this.round === null || !this.round.patch(e)) {
        this.puddle(e, each);
      }
    }
    for (let i = 0; i < KEEP; i++) if (this.kBy[i] !== 0 && !this.kSeen[i]) {
      this.kBy[i] = 0;
      for (let s = 0; s < 7; s++) p.spawn(R.wisp, this.kX[i]!, this.kY[i]!, this.kZ[i]!, spread(0.06), 0.45, spread(0.06), 1.4, s * 0.07);
      this.stamp(D.Scorch, this.kX[i]!, 0, this.kZ[i]!, 0.7, 0, 1, 0, EMBER, 0.8, 0.5, 4);
    }
    void g;
  }

  private showLoot(v: View, g: Game, alpha: number) {
    const q = this.loot, p = this.parts, wanted = g.input.hover ? g.world.deref(g.input.hover) : -1;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!, x = lerp(Transform.px[e]!, Transform.x[e]!, alpha), z = lerp(Transform.pz[e]!, Transform.z[e]!, alpha), y = Transform.y[e]! + lieAt(x, z) * 0.85;
      if (Math.abs(x - v.focusX) > 17 || Math.abs(z - v.focusZ) > 17) continue;
      const rare = Loot.rarity[e]!, theirs = g.ps.floorItems[Loot.item[e]!]?.of != null, dear = rare === Rarity.Beloved, c = theirs ? THEIRS : RARITY[rare] ?? RARITY[0]!, age = Loot.age[e]!, hop = age < 0.45 ? 3.2 * age * (1 - age / 0.45) * 2 : 0, id = (e * 0.271) % 1, slot = Loot.slot[e]!, on = smooth(0.3, 0.9, age);
      const w = slot === 0 ? 0.12 : slot === 3 ? 0.13 : 0.23, d = slot === 0 ? 0.46 : slot === 3 ? 0.13 : 0.19, tall = slot === 2 ? 0.24 : slot === 1 ? 0.1 : 0.11;
      const b = this.solids.q; b[0] = x; b[1] = y + tall + hop; b[2] = z; b[3] = w; b[4] = tall; b[5] = d; b[6] = 0; b[7] = 1; b[8] = 0; b[9] = rare === Rarity.Plain ? 0.6 : 0.95; b[10] = rare >= Rarity.Cherished ? 0.12 : 0; b[11] = id * 6 + (age < 0.45 ? age * 9 : 4); b[12] = id; this.solids.put(S.Parcel, this.fine ? BUNDLE : WAX, true);
      const breath = 0.85 + 0.15 * Math.sin(this.time * 2.4 + id * 6);
      const l = this.decals.q; l[0] = x; l[1] = y; l[2] = z; l[3] = 0.5 + rare * 0.3; l[4] = 0; l[5] = 1; l[6] = 0; l[7] = (0.05 + 0.06 * (dear ? 1.4 : rare)) * on * breath; l[8] = l[9] = 0; l[10] = id; l[11] = 1; this.decals.lay(D.Glow, c);
      if (e === wanted) { this.over.push(D.Hearth, x, y, z, 0.62, 0, 1, 0, HEARTH, 1.25, 0.3, 0, id); p.show(P.Glow, c, 0.45, x, y + tall, z, 0, 1, 0, 0.6, 0.6, id, 0.4); }
      if (rare === Rarity.Plain) continue;
      // Told apart from afar: somebody's things stand in two thin blue lights leaning together, a beloved one in a tall one that beats like a heart.
      const beam = dear ? 5 : rare >= Rarity.Cherished ? 3.4 : theirs ? 2.7 : 1.7, heart = dear ? 0.8 + 0.5 * Math.max(0, Math.sin(this.time * 3.4)) ** 6 + 0.35 * Math.max(0, Math.sin(this.time * 3.4 - 0.9)) ** 6 : 1;
      if (theirs) { for (let k = -1; k <= 1; k += 2) { const o = 0.17 * k; p.show(P.Beam, c, 0.42 * on * breath, x + o, y + 0.05, z - o, -o * 0.36, 1, o * 0.36, 0.13, beam, id, 0.4); } if (rnd() < this.dt * 3) p.spawn(blueMote, x + spread(0.25), y + 0.2, z + spread(0.25), 0, 0.3, 0, 0.8); continue; }
      const f = p.q; f[0] = x; f[1] = y + 0.05; f[2] = z; f[3] = 0; f[4] = 1; f[5] = 0; f[6] = dear ? 0.42 : rare >= Rarity.Cherished ? 0.3 : 0.18; f[7] = beam; f[8] = (rare >= Rarity.Cherished ? 0.5 : 0.26) * on * (dear ? heart : breath); f[9] = id; f[10] = 0.4; f[11] = 0; p.put(P.Beam, c);
      if (rare >= Rarity.Cherished) { if (rnd() < this.dt * 7) p.spawn(dear ? dearMote : R.paleMote, x + spread(0.25), y + 0.2, z + spread(0.25), 0, 0.4, 0, 0.9); this.lights.hold(e + 5001, x, y + 0.7, z, c, (dear ? 0.6 * heart : 0.55) * on, dear ? 4.5 : 3.5, LightFlag.NoShadow); }
      if (dear) for (let k = 0; k < 2; k++) { const a = this.time * 1.7 + k * Math.PI, h = 0.5 + 0.35 * Math.sin(this.time * 1.1 + k); p.show(P.Glow, c, 0.9 * on, x + Math.cos(a) * 0.42, y + h, z + Math.sin(a) * 0.42, 0, 1, 0, 0.07, 0.07, k * 0.5, 0.1); }
    }
  }

  private showMarks(g: Game) {
    const dt = this.dt, d = this.decals;
    // Dark and burnt things first: the list is drawn in order, and light belongs on top.
    for (let i = 0; i < STAMPS; i++) {
      if (this.sLife[i]! <= 0) continue;
      const a = (this.sAge[i] = this.sAge[i]! + dt), t = a / this.sLife[i]!;
      if (t >= 1) { this.sLife[i] = 0; continue; }
      if (t < 0) continue;
      const kind = this.sKind[i]!; let gain = this.sGain[i]!, cover = this.sCover[i]!, k = t;
      if (kind === D.Glow) { gain *= (1 - t) * (1 - t); } else if (kind === D.Dark) cover *= Math.sin(Math.min(1, t * 1.15) * Math.PI);
      else if (kind === D.Puddle) { const f = smooth(1, 0.65, t); cover *= f; gain *= f; k = Math.min(1, t * 1.8); }
      else if (kind === D.Vigil) k = Math.sin(t * Math.PI);
      else if (kind === D.Window) { gain *= Math.sin(t * Math.PI); k = 0.75; } else if (kind === D.Mark) { const f = smooth(0, 0.12, t) * smooth(1, 0.6, t); gain *= f; cover *= f; }
      else if (kind === D.Print) cover *= smooth(1, 0.5, t);
      d.push(kind as D, this.sX[i]!, this.sY[i]!, this.sZ[i]!, this.sR[i]! * (kind === D.Puddle ? smooth(-0.02, 0.06, t) : 1), this.sDx[i]!, this.sDz[i]!, this.sLen[i]!, this.sColor[i]!, gain, cover, k, this.sSeed[i]!);
    }
  }

  private showWarnings(g: Game) {
    const dt = this.dt, d = this.decals;
    if (this.forged) this.gathered();
    for (let i = 0; i < WARNINGS; i++) {
      if (!this.wOn[i]) continue;
      const age = g.time - this.wFrom[i]!, t = Math.min(1, Math.max(0, age / this.wFor[i]!));
      if (this.wOn[i] === 1 && age > this.wFor[i]! + 0.2) this.wOn[i] = 3; // nobody said what became of it
      // Lands with a short flash; if whoever threatened it is finished, it just goes.
      const landed = this.wOn[i] === 2;
      if (this.wOn[i]! > 1) { this.wGone[i] = this.wGone[i]! + dt; if (this.wGone[i]! > 0.18) { this.wOn[i] = 0; continue; } }
      const left = 1 - this.wGone[i]! / 0.18, on = smooth(0, 0.07, age) * left, show = landed ? 1.55 * left : on, kind = (this.wShape[i] === TelegraphShape.Arc ? D.WarnArc : D.WarnCircle + this.wShape[i]!) as D;
      // The dark of it lies on the floor, over wax and scorch; its lines are drawn over whatever burns there.
      // Numbers go through `q`: thirty handed over one by one for each of twenty warnings would be a third of all the garbage here.
      const a = d.q, b = this.over.q;
      a[0] = b[0] = this.wX[i]!; a[1] = b[1] = this.wY[i]!; a[2] = b[2] = this.wZ[i]!; a[3] = b[3] = this.wR[i]!; a[4] = b[4] = this.wDx[i]!; a[5] = b[5] = this.wDz[i]!; a[6] = b[6] = this.wLen[i]!; a[10] = b[10] = this.forged ? this.manner(i) + 0.05 + ((i * 0.137) % 0.9) : i * 0.13;
      const pale = this.wPale[i]!;
      a[7] = 0; a[8] = (this.forged ? 0.95 : this.field !== null ? 0.84 : 0.7 + 0.2 * pale) * on; a[9] = t; a[11] = 1; a[12] = this.forged ? this.wSlot[i]! : pale; d.lay(kind, BLACK);
      if (this.forged && this.wOn[i] === 1) this.draws(i, t);
      b[7] = show; b[8] = 0; b[9] = landed ? 1 : t; b[11] = this.alone(i); b[12] = this.forged ? this.wSlot[i]! : pale; this.over.lay(kind, this.warn); a[12] = b[12] = 0;
    }
    // In a crowd the floor under the hero goes dark and quiet, and everything that burns there keeps low.
    this.press = damp(this.press, g.ps.dead || g.level.state !== 'playing' ? 0 : 0.1 + 0.9 * saturate((this.close - 2) / 8), 3, dt);
    if (this.press > 0.12) this.decals.push(D.Dark, this.px, this.py, this.pz, 1.35, 0, 1, 0, BLACK, 0, 0.6 * this.press, 0);
    this.life(g);
    if (g.input.pad) this.aimedAt(g);
  }
  /** Tells the floor which warnings are out together. One that has just been announced, or is going, does not yet or no longer count. */
  private gathered() {
    const list = this.decals.together; let n = 0;
    for (let i = 0; i < WARNINGS; i++) {
      this.wSlot[i] = -9;
      if (this.wOn[i] !== 1 || this.wShape[i]! > TelegraphShape.Line || n >= TOGETHER) continue;
      list[n * 2]!.set(this.wX[i]!, this.wZ[i]!, this.wR[i]!, this.wShape[i]!); list[n * 2 + 1]!.set(this.wDx[i]!, this.wDz[i]!, this.wLen[i]!, 1);
      this.wSlot[i] = n++;
    }
    this.decals.many.value = n;
    // Whoever lies clear of all the others is told so: its pixels do not go through the list.
    for (let i = 0; i < WARNINGS; i++) {
      if (!this.wOn[i]) continue;
      const line = this.wShape[i] === TelegraphShape.Line, r = line ? Math.sqrt(this.wR[i]! * this.wR[i]! + this.wLen[i]! * this.wLen[i]!) : this.wR[i]!; let near = false;
      for (let k = 0; k < n && !near; k++) { if (k === this.wSlot[i]) continue; const a = list[k * 2]!, b = list[k * 2 + 1]!, far = r + (a.w === TelegraphShape.Line ? Math.sqrt(a.z * a.z + b.z * b.z) : a.z) + 0.3, dx = a.x - this.wX[i]!, dz = a.y - this.wZ[i]!; near = dx * dx + dz * dz < far * far; }
      if (!near) this.wSlot[i] = APART;
    }
  }
  private readonly wSlot = new Int8Array(WARNINGS);
  /** How the floor gives way under a blow, by what the blow is. */
  private manner(i: number): number {
    const skill = likeOf(this.wSkill[i]!), shape = this.wShape[i]!;
    if (skill === SkillId.WaxLob || skill === SkillId.WaxPuddle) return Manner.Seeps;
    return shape === TelegraphShape.Cone ? Manner.Bow : shape === TelegraphShape.Line ? Manner.Rush : Manner.Breaks;
  }
  /** Embers come up at the edge of it and are drawn towards its middle, more of them the nearer the blow. */
  private draws(i: number, t: number) {
    const p = this.parts, r = this.wR[i]!, line = this.wShape[i] === TelegraphShape.Line, size = line ? this.wLen[i]! : r;
    if (rnd() > this.dt * (5 + 26 * t) * Math.min(2.5, size) * 0.6 * p.share) return;
    const dx = this.wDx[i]!, dz = this.wDz[i]!, o = p.o; let along = 0, aside = 0;
    if (line) { along = spread(this.wLen[i]!); aside = r * (rnd() < 0.5 ? -0.92 : 0.92); }
    else { const half = this.wShape[i] === TelegraphShape.Cone || this.wShape[i] === TelegraphShape.Arc ? this.wLen[i]! : Math.PI, q = spread(half * 0.96), far = r * (0.70 + 0.25 * rnd()); along = Math.cos(q) * far; aside = Math.sin(q) * far; }
    o[0] = this.wX[i]! + dx * along + dz * aside; o[1] = this.wY[i]! + 0.05; o[2] = this.wZ[i]! + dz * along - dx * aside;
    const in_ = line ? 0 : -0.9; o[3] = (dx * along + dz * aside) * in_ + spread(0.2); o[4] = 0.55 + 0.6 * t; o[5] = (dz * along - dx * aside) * in_ + spread(0.2); o[6] = 0.8 + 0.5 * t; o[7] = 0;
    p.go(R.kindle);
  }
  /** With a controller there is no pointer to see: whoever her next blow is meant for has a thin pale ring underfoot, with four points on it. It swells a little when it goes to somebody else. */
  private aimedAt(g: Game) {
    const e = g.input.hover ? g.world.deref(g.input.hover) : -1; if (e < 0 || !g.world.has(e, Fighter)) { this.aimed[0] = 0; return; }
    if (this.aimed[0] !== g.input.hover) { this.aimed[0] = g.input.hover; this.aimed[1] = 0; }
    const k = (this.aimed[1] = damp(this.aimed[1]!, 1, 14, this.dt));
    this.over.push(D.Mark, Transform.x[e]!, Transform.y[e]!, Transform.z[e]!, (Motion.radius[e]! + 0.34) * (1.7 - 0.4 * k), 0, 1, 4, AIMED, 0.75 * k, 0.3 * k, (this.time * 0.12) % 1, 0, 0.6);
  }
  private readonly aimed = new Float64Array(2);
  /** Health as an arc at the hero's feet: cold and pale among all that fire, thick, white and beating when there is hardly any left. */
  private life(g: Game) {
    const dt = this.dt, e = g.player, on = e >= 0 && !g.ps.dead && g.level.state === 'playing' && !g.home.inside, now = e >= 0 ? saturate(Health.hp[e]! / Math.max(1, Health.max[e]!)) : 1, v = this.lifeOf;
    // The part just lost stays for a moment, then runs down to what is left.
    v[1] = now > v[1]! ? now : this.time - v[3]! > 0.35 ? Math.max(now, v[1]! - dt * 0.9) : v[1]!;
    if (now < v[0]! - 0.002) v[3] = this.time;
    v[0] = now;
    const low = smooth(0.42, 0.22, now), want = on ? Math.max(now < 0.995 ? 0.75 : 0.07, this.press * (this.fine && now > 0.995 ? 0.35 : 1), low) : 0;
    v[2] = damp(v[2]!, want, 5, dt);
    if (v[2]! < 0.02 || e < 0) return;
    const c = this.lifeColor, beat = 1 + low * 0.3 * Math.sin(this.time * 7.5), hurt = Math.max(0, 1 - (this.time - v[3]!) * 4) * 0.6;
    for (let i = 0; i < 3; i++) c[i] = (LIFE[i]! + (LIFE_LOW[i]! - LIFE[i]!) * low) * (beat + hurt);
    this.over.push(D.Life, this.px, this.py, this.pz, 0.86, Math.SQRT1_2, Math.SQRT1_2, low, c, v[2]!, v[2]!, now, 0, v[1]!);
  }
  /** Health now, what the arc still shows of what was lost, how clearly it is drawn, and when it last fell. */
  private readonly lifeOf = new Float64Array([1, 1, 0, -9]);
  private readonly lifeColor: [number, number, number] = [0, 0, 0];
  /** Several warnings on one spot share their glow, or the middle would be one bright blot. */
  private alone(i: number): number {
    const said = this.more.heat(this.wSkill[i]!); if (said > 0) return said;
    // Half the floor at once is a lot of heat: of the river only the edges glow.
    if (this.wSkill[i] === SkillId.HesterWave || this.wSkill[i] === SkillId.HesterWheel || this.wSkill[i] === SkillId.HarveyWalk || this.wSkill[i] === SkillId.AllbrightAgain || this.wSkill[i] === SkillId.PerrinDrift) return 0.25;
    if (this.wSkill[i] === SkillId.AllbrightLines || this.wSkill[i] === SkillId.AllbrightPage || this.wSkill[i] === SkillId.PerrinLetters) return 0.8;
    if (this.wSkill[i] === SkillId.AllbrightBeam || this.wSkill[i] === SkillId.PerrinGates) return 0.5;
    let n = 0;
    for (let k = 0; k < WARNINGS; k++) { if (!this.wOn[k]) continue; const dx = this.wX[k]! - this.wX[i]!, dz = this.wZ[k]! - this.wZ[i]!; if (dx * dx + dz * dz < 9) n++; }
    return n > 1 ? (this.forged ? Math.max(0.5, 1.5 / n) : 1.3 / n) : 1;
  }
  /** Tells fire, sparks and lights where the hero stands and how clear of them to keep: a little always, much in a crowd. */
  private room(g: Game) {
    const k = g.ps.dead || g.level.state !== 'playing' || g.home.inside ? 0 : 0.3 + 0.7 * smooth(0.1, 0.8, this.press), l = this.lights.hero;
    this.parts.hero.value.set(this.px, this.py + 0.9, this.pz, k);
    l[0] = this.px; l[1] = this.pz; l[2] = k;
  }
  /** How much of a flame on the floor is left when it burns at the hero's feet. */
  private atFeet(x: number, z: number): number {
    const l = this.lights.hero, dx = x - l[0]!, dz = z - l[1]!, d2 = dx * dx + dz * dz;
    return d2 > 2 ? 1 : 1 - 0.75 * l[2]! * (1 - smooth(0.25, 2, d2));
  }
  /** How hard the hero is pressed, 0..1, from how many stand close by. */
  press = 0; private close = 0;

  private air(v: View) {
    if (!fxOptions.air) return;
    this.airOwed[0] = Math.min(8, this.airOwed[0]! + this.dt * (this.field !== null ? 3 : 9) * this.parts.share);
    while (this.airOwed[0]! >= 1) { this.airOwed[0] = this.airOwed[0]! - 1; this.parts.spawn(R.airDust, v.focusX + spread(9), 0.3 + rnd() * 2.6, v.focusZ + spread(9), spread(0.12), spread(0.05), spread(0.12)); }
  }

  /** What the front of a heavy swing takes along: its light over floor and bodies, and what flies off it. */
  private fronts() {
    const { arcs, parts: p } = this, f = arcs.front, o = p.o;
    for (let i = 0; i < arcs.swings; i++) {
      const s = arcs.leading(i); if (s === null) continue;
      if (s.light) { const h = this.lights.q; h[0] = f[0]!; h[1] = Math.max(0.5, f[1]! + 0.1); h[2] = f[2]!; h[3] = s.light; h[4] = 4.6; this.lights.keep(7001 + i, s.color, LightFlag.NoShadow); }
      for (let n = (s.sheds ?? 0) * this.dt * p.share + rnd(); n >= 1; n--) {
        const in_ = rnd() * 0.45, back = rnd() * 0.35, fast = 5 + rnd() * 8, kind = rnd();
        o[0] = f[0]! - f[3]! * back + spread(0.12) + (this.px - f[0]!) * in_ * 0.6; o[1] = f[1]! + spread(0.12); o[2] = f[2]! - f[4]! * back + spread(0.12) + (this.pz - f[2]!) * in_ * 0.6;
        o[3] = f[3]! * fast + spread(1.2); o[4] = 0.4 + rnd() * 2.2; o[5] = f[4]! * fast + spread(1.2); o[6] = 0.7 + rnd() * 0.7; o[7] = 0;
        if (s.kind === A.Slung) { o[3]! *= 0.5; o[5]! *= 0.5; p.go(R.gob); } else { p.go(kind < 0.68 ? R.flung : kind < 0.88 ? R.gob : R.emberFall); }
      }
    }
  }

  /** Many at once: from each of them a small ring of embers goes up. */
  private goodnight(x: number, y: number, z: number) { this.parts.ring(R.goodnight, 12, x, y + 0.25, z, 0.55, 0.35, 1.5, 1, 0.1 + rnd() * 0.15); }

  dt = 0;
  frame(v: View, g: Game, alpha: number, dt: number) {
    this.dt = Math.min(dt, 0.1);
    this.time += this.dt;
    this.frames++;
    const warm = this.frames <= 4, t = this.time, { parts, decals, arcs, solids, numbers, lights } = this;
    parts.room = roomFor(v.pipeline.scale); parts.begin(this.dt); decals.begin(t); this.over.begin(t); arcs.begin(t); solids.begin(t); numbers.begin(t); lights.step(this.dt);
    this.room(g);
    this.events(v, g);
    for (let i = 0; i < moments.fell; i++) this.goodnight(moments.x[i]!, moments.y[i]!, moments.z[i]!);
    arcs.follow(g.world, alpha);
    this.showMarks(g);
    this.showZones(g);
    KITS[g.ps.cls]?.frame?.(this, g, alpha);
    this.showBodies(v, g, alpha);
    this.showWarnings(g);
    if (this.fine) this.fronts();
    this.allbright?.frame(g); this.more.frame(g); this.perrin?.frame(g, warm);
    this.showShots(alpha);
    this.showLoot(v, g, alpha);
    this.showWicks(v, g);
    this.house.frame(v, g, this.dt);
    this.nights.frame(g, alpha, warm);
    this.dog.frame(g);
    this.weir?.frame(v, g, alpha, warm); this.field?.frame(v, g); this.school?.frame(v, g, warm); this.round?.frame(v, g); this.job?.frame(v, g, alpha, warm); this.extras?.frame(v, g, alpha, warm);
    this.air(v);
    parts.end(warm); decals.end(warm); this.over.end(warm); arcs.end(warm); solids.end(warm); numbers.end(warm);
    lights.sync(v.lights);
  }
}

const fx = new Fx();
if (typeof document !== 'undefined') void Promise.allSettled(fetchArt()); // asked for at once, so that they come with the rest
/** The effects presenter. Add it to the engine's list after the characters. */
export const fxPresenter: Presenter & Pick<typeof fx, 'finish'> = fx;
/** Lights the effects ask for, as data; `frame` has already put them into `View.lights`. */
export const fxLights = fx.lights;
/** Numbers for the overlay. */
export const fxStats = { get flames() { return fx.parts?.flames ?? 0; }, get floor() { return fx.decals?.count ?? 0; }, get arcs() { return fx.arcs?.count ?? 0; } };
