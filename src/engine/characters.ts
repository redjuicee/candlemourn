import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, DataArrayTexture, FloatType, Mesh, NearestFilter, NodeMaterial, OneFactor, OneMinusSrcAlphaFactor, RGBAFormat, Vector3, Vector4, type MeshStandardNodeMaterial } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, dot, exp, float, fract, instanceIndex, int, ivec2, max, min, mix, normalView, output, positionGeometry, positionWorld, saturate, sin, smoothstep, texture, textureLoad, uint, uniform, varying, varyingProperty, vec2, vec3, vec4 } from './tsl.ts';
import { MAX_ENTITIES, type Query } from '../core/ecs.ts';
import { damp, lerp, lerpAngle, saturate as clamp01 } from '../core/math.ts';
import { Anim, Corpse, Fighter, Folk, Model, Motion, Transform } from '../game/components.ts';
import { clipLength } from '../game/anim.ts';
import { wearsSecond } from '../game/coats.ts';
import { kitFor } from '../game/player/kits/index.ts';
import { AreaId, BODY_OF, CLASS_COUNT, ClassId, MODEL_FILES, ModelId, Side, modelsBehind, modelsFirst, modelsLater, modelsOfAll, modelsOfPlace, modelsWith } from '../game/ids.ts';
import { fromAll, JobId } from '../game/data/jobs.ts';
import { STEP, type Game } from '../game/game.ts';
import { ForPlayer, arrive } from './arrive.ts';
import { fewer, shapeOnly, solid } from './cheap.ts';
import { APART_BODIES } from './files.ts';
import { dyeing, redress } from './dresses.ts';
import { PARTS, lightOf, lookOf } from './worn.ts';
import { rowBefore } from './temporal.ts';
import { letsThrough, sunThrough } from './thin.ts';
import { clothOf, hemOf, ownCloth, ownPlum } from './owncloth.ts';
import { finish, loadPaint, type Paint } from './paint.ts';
import { matt, stuffMade, stuffOn, stuffSheet, tilesAcross } from './stuff.ts';
import { Feet } from './feet.ts';
import { uniformArray as uniforms } from 'three/tsl';
import type { Presenter, View } from './view.ts';
import { Clip } from '../game/ids.ts';
import { isSmall } from '../game/enemies/mind.ts';
import { SCHOOL_LIFT } from './looks_school.ts';
import { Bodies } from './bodies.ts';
import { Gaits, Limbs } from './gait.ts';
import { ALL_PARTS, HABITS, LOOKS, Wardrobe } from './looks.ts';
import { Manners } from './manners.ts';
import { DogParts } from './dogparts.ts';
import { headOf, Petting } from './petting.ts';
import { farthing, isHers } from '../game/systems/farthing.ts';
import { isAlong } from '../game/along.ts';
import type { Sky } from './sky.ts';
import { coarser, rigFromGltf, type BakedClip, type Rig } from './rig.ts';
import { hasStandIn, placeholderRig } from './placeholder.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * Draws every character. Each model is one instanced draw. The main thread blends each visible
 * character's bone matrices from the baked clips and writes them, with its transform and state,
 * into one row of a shared float texture. The vertex shader reads that row, so sixty animated
 * enemies cost a handful of draw calls and one 300 KB upload. The texture has two layers that are
 * written by turns, so the last picture's poses are still on the card: that is how the shader knows
 * which way every point of every body has gone since (`ways`).
 *
 * The living come first: whatever the crowd, nobody who can still hurt you is left out. The fallen
 * take what room is left, the freshest first, with fewer triangles and no shadow.
 */
const MAX_VISIBLE = 128, BONES = 42, HEAD = 9, WIDTH = HEAD + BONES * 3;
const CULL = 27;
/** Most bodies on the floor in one picture, and how many places before that they begin to fade. */
const MAX_FALLEN = 44, FADING = 8;
/** Seconds after the last blow during which somebody still falls: whole, and with a shadow. */
const FALLING = 0.55;
/** Corners closer than this become one, in the shadows and, on the low tier, on the floor. Elsewhere the fallen keep this share of their triangles, and shadows start from those. */
const SHADOW_CELL = 0.1, FALLEN_CELL = 0.045, FALLEN_SHARE = 0.45;

/** Red wool by place: how much of the light from beside the camera and of the one from behind it gives back. */
const RED: Partial<Record<AreaId, readonly [number, number]>> = { [AreaId.Abbey]: [0.84, 0.74], [AreaId.Weir]: [0.66, 0.55], [AreaId.Field]: [0.92, 0.75], [AreaId.School]: [0.80, 0.62], [AreaId.Snow]: [0.58, 0.48] };
/**
 * What each kind is made of, so that they are told apart by colour before shape: bone, tallow, soot, and iron gone green.
 * Multiplied into the wax and into the rest (cloth, wood, iron) once, at load. Nobody but the Mourner is red.
 */
const TINT: Partial<Record<number, readonly [wax: readonly [number, number, number], rest: readonly [number, number, number]]>> = {
  [ModelId.TallowedA]: [[0.84, 0.90, 0.95], [0.8, 0.95, 1.2]],
  [ModelId.TallowedB]: [[0.84, 0.65, 0.40], [1.1, 0.85, 0.6]],
  [ModelId.Wickhound]: [[0.44, 0.39, 0.38], [0.5, 0.5, 0.55]],
  [ModelId.Chandler]: [[1.0, 0.92, 0.72], [0.8, 0.8, 0.9]],
  [ModelId.Tollman]: [[0.60, 0.66, 0.55], [0.8, 1.12, 1.0]],
  // The Weir's: under the moon black oilskin goes blue, so theirs is pushed towards bottle green.
  [ModelId.Drowned]: [[0.80, 0.94, 0.80], [1.25, 1.75, 1.0]],
  [ModelId.Eelwife]: [[0.90, 0.92, 0.74], [1.15, 1.3, 0.8]],
  [ModelId.Lockman]: [[0.82, 0.86, 0.66], [1.2, 1.5, 0.8]],
  [ModelId.Hester]: [[0.96, 0.94, 0.80], [1.1, 1.25, 0.85]],
  // The Field's: the sun has bleached the wax and nothing else. Their blue is a dusty one: under the moon it would turn to ink.
  [ModelId.Gleaner]: [[0.94, 0.86, 0.70], [1.25, 1.12, 0.85]],
  [ModelId.Crowman]: [[1.0, 0.94, 0.82], [1.1, 1.0, 0.85]],
  [ModelId.Mower]: [[0.92, 0.80, 0.62], [1.2, 1.1, 0.85]],
  [ModelId.Harvey]: [[0.96, 0.86, 0.68], [1.15, 1.02, 0.85]],
};
function dye(g: BufferGeometry, id: number) {
  const t = TINT[id], c = g.getAttribute('color'), s = g.getAttribute('surface');
  if (!t || !s) return;
  for (let i = 0; i < c.count; i++) { const w = Math.min(1, s.getW(i) * 2.5); c.setXYZ(i, c.getX(i) * lerp(t[1][0], t[0][0], w), c.getY(i) * lerp(t[1][1], t[0][1], w), c.getZ(i) * lerp(t[1][2], t[0][2], w)); }
}

/** What one draw of the crowd needs to know: its first row in the texture, and how tall the model is. */
class Crowd extends Mesh { base = 0; tall = 1; casters = 0; /** How many tiles of stuff.ts lie across its picture. */ across = 8; /** Under 1 where nothing that is laid on the floor may lie on it too (fx/decals.ts): a train that belongs to its wearer. */ clean = 1; private all = 0;
  /** Which triangles are drawn, by Rig.levels: 0 as it was made, 1, 2; and 3 for the shadow. One for everybody of a kind, so that a kind stays one draw. */
  level = 0; levels!: Uint32Array;
  /** From the points of the file to metres (Rig.metres), and where its wick stands, in metres. */
  /** Only for its way: how far it is drawn before the body, 0 where it has the body's own triangles. */ before = 0; shape = 0; shapes = 0;
  readonly metres = new Vector4(1, 0, 0, 0); readonly wick = new Vector3(0, 9, 0);
  use(level: number) { this.level = level; this.geometry.setDrawRange(this.levels[level * 2]!, this.levels[level * 2 + 1]!); }
  override onBeforeShadow = () => { this.all = this.count; this.count = this.casters; this.geometry.setDrawRange(this.levels[6]!, this.levels[7]!); };
  override onAfterShadow = () => { this.count = this.all; this.use(this.level); };
}
/** Lighter triangles: what share of them each level keeps, and how far they may lie from where they were, in shares of the body's size. */
const LIGHTER = [0.45, 0.2] as const, STRAY = [0.03, 0.06] as const;
/** For a body's way from picture to picture, where it is drawn small: what share of all its triangles, how far off that may lie in shares of its size, and how far it is drawn before the body so that no knee of it hides behind it: metres. */
const SHAPE = { keep: 0.085, stray: 0.025, before: 0.03 } as const;
/** A body taller than `near` pixels is drawn as it was made; one under `far`, or one of a kind of which there are more than `many`, with the fewest triangles. */
const LEVEL = { near: 440, far: 105, many: 16 } as const;

/** What the hero has on, for the shader (dresses.ts), and how the points of her file become metres. */
interface Dyes { readonly cls: number; readonly now: ReturnType<typeof uniforms>; readonly values: Vector4[]; readonly metres: readonly [number, number, number, number] }
/** Whoever can be played has no outline of her own. */
/** By ClassId: madder red, verdigris, moss, honey, undertaker's white, sour plum. What shows of the hero behind others: the body, then the edge. */
const OWN: readonly (readonly [number, number, number, number, number, number])[] = [
  [0.10, 0.004, 0.004, 0.95, 0.22, 0.07], [0.004, 0.055, 0.038, 0.18, 0.85, 0.52], [0.022, 0.05, 0.008, 0.5, 0.82, 0.18], [0.10, 0.055, 0.004, 1.05, 0.7, 0.12], [0.02, 0.034, 0.075, 0.5, 0.68, 1.1], [0.05, 0.008, 0.045, 0.85, 0.3, 0.78],
];

/** How dark a burnt body goes, on the scale of the veil: 1 is as dark as whoever stands in her way. */
const BLACK = 1.45;
/** `_PART` of the lower end of the Mourner's shaft (tools/art/hi/mourner.py). */
const BUTT = 6;
/** `_PART` of the wax over Osmer's face (tools/art/hi/osmer.py): for the last part of the fight it has come away, and the man is underneath. */
const MASK = 1;
/** Which way its death lies, from the front: where the head comes to rest, seen from the feet. NaN for one that folds where it stands. */
function liesOf(rig: Rig): number {
  const head = rig.socket.get('head') ?? rig.socket.get('neck'), c = rig.clips[Clip.death]!;
  if (!head || !rig.own[Clip.death]) return NaN;
  const b = (c.frames - 1) * rig.bones * 12 + head.bone * 12, d = c.data, x = d[b]! * head.x + d[b + 1]! * head.y + d[b + 2]! * head.z + d[b + 3]!, z = d[b + 8]! * head.x + d[b + 9]! * head.y + d[b + 10]! * head.z + d[b + 11]!;
  return x * x + z * z < 0.12 ? NaN : Math.atan2(x, z);
}

/** Her company, and what comes out of the dark with it: nothing about them glows, and what shows when they are struck or come and go is cold. Told to the shader as a glow of -1. */
const COLD: ReadonlySet<number> = new Set([ModelId.Guest, ModelId.Horse]);
/** Farthing stands in a little of the light that is there for her: a wet brown dog on a dark floor is not much to look at. */
const HIS_LIGHT = 0.42;
/** So does whoever comes along, a little more of it: a face she knows, and not one of the dead. */
const THEIR_LIGHT = 0.6;
/** The six, and what each of them brings and nobody else has. */
const OF_THE_SIX: ReadonlySet<number> = new Set(BODY_OF.flatMap((_, c) => modelsWith(c)));
const HEROES: ReadonlySet<number> = new Set([ModelId.Mourner, ModelId.Ringer, ModelId.Sexton, ModelId.Teller, ModelId.Bidder, ModelId.Eater]);

/** Somebody of the dead, who may move as he likes. Her company and their hounds keep to their clips. */
const isMine = (g: Game, e: number) => Fighter.side[e] === Side.Dead || g.world.has(e, Corpse);

export class Characters implements Presenter {
  readonly name = 'characters';
  /** By ModelId. Whoever is not met in tonight's place has none, is not loaded and not drawn. */
  readonly rigs: (Rig | undefined)[] = new Array(MODEL_FILES.length).fill(undefined);
  private readonly both = new Float32Array(WIDTH * MAX_VISIBLE * 4 * 2);
  private readonly layers = [this.both.subarray(0, WIDTH * MAX_VISIBLE * 4), this.both.subarray(WIDTH * MAX_VISIBLE * 4)] as const;
  /** The layer that is written now, and the other one, with what the last picture showed. */
  private data = this.layers[0]; private last = this.layers[1];
  private readonly tex = new DataArrayTexture(this.both, WIDTH, MAX_VISIBLE, 2);
  private readonly layer = uniform(0, 'int') as N; private side = 0; private drawn = -1;
  /** Seconds of the picture when the last one was drawn. */ private readonly clockWas = uniform(0) as N;
  /** By entity: its row in the last picture, and whose row that was. */
  private rowWas = new Int16Array(MAX_ENTITIES).fill(-1); private readonly refs = new Float64Array(MAX_ENTITIES); private readonly refsWas = new Float64Array(MAX_ENTITIES);
  private readonly moving: (Crowd | undefined)[] = [];
  private readonly meshes: (Crowd | undefined)[] = [];
  private readonly lying: (Crowd | undefined)[] = [];
  private rowOf = new Int16Array(MAX_ENTITIES).fill(-1);
  private readonly lists = MODEL_FILES.map(() => new Int32Array(MAX_VISIBLE));
  private readonly counts = new Int32Array(MODEL_FILES.length);
  private readonly casters = new Int32Array(MODEL_FILES.length);
  /** The fallen in the picture, the freshest first. */
  private readonly fallen = new Int32Array(MAX_ENTITIES);
  /** How far somebody on the floor has gone to make room, 0..1. */
  private readonly gone = new Float32Array(MAX_ENTITIES);
  private query!: Query;
  private readonly sky: Sky;
  /** 1 while the great candle burns; the small flames of the dead go out with it. */
  private hush = 1;
  visible = 0;
  /** Everyone alive near the camera, drawn or not: for tests. */
  living = 0;
  private ghost!: Mesh; private readonly ghostRow = uniform(0, 'int') as N;
  private readonly ghostFill = uniform(new Color(0.1, 0.004, 0.004)) as N; private readonly ghostRim = uniform(new Color(0.95, 0.22, 0.07)) as N;
  private readonly outlines: Mesh[] = []; private readonly outlineRow = uniform(0, 'int') as N; private readonly outlineOn = uniform(0) as N;
  private pointedAt = 0;
  /** What the ferryman's dog has on, and how each of the six bends down to him. */
  private dog: DogParts | null = null; private readonly petting: (Petting | undefined)[] = []; private readonly his = new Float32Array(3);
  /** By ClassId: 1 where the hero's body has its second coat on. */
  private readonly second = new Uint8Array(CLASS_COUNT);
  /** Warm light of head flames and glowing wax. */
  readonly glowColor = uniform(new Color(1.0, 0.27, 0.035).multiplyScalar(1.5)) as N;
  readonly heroKey = uniform(new Color(0.92, 0.76, 0.68)) as N;
  readonly crowdKey = uniform(new Color(0.26, 0.29, 0.36)) as N;
  /** What madder gets of the two lights that only bodies have: blood and rust by fire and sun, wine under a moon (RED). */
  private readonly redKey = uniform(1) as N;
  private readonly redRim = uniform(1) as N;
  readonly heroRim = uniform(new Color(0.6, 0.92, 1.6)) as N;
  /** Her own two lights in the thick of it: more of them round her, more light on her. */
  private readonly apart = uniform(1) as N;
  readonly crowdRim = uniform(new Color(0.24, 0.36, 0.60)) as N;

  /** How the finished fall, and what weight the hero has. */
  readonly bodies = new Bodies();
  /** Which of its kind's looks each of the dead has, and how it moves besides its clips. */
  readonly wardrobe = new Wardrobe(); readonly gaits = new Gaits(this.wardrobe);
  private readonly limbs: (Limbs | undefined)[] = [];
  /** What she does with herself when nobody wants anything of her. */
  readonly manners = new Manners(this.bodies);

  constructor(sky: Sky) { this.sky = sky; this.tex.format = RGBAFormat; this.tex.type = FloatType; this.tex.minFilter = this.tex.magFilter = NearestFilter; this.tex.needsUpdate = true; }

  private readonly painted: (MeshStandardNodeMaterial | undefined)[] = [];
  private readonly dyes: (Dyes | undefined)[] = []; private readonly dyed = new Float32Array((PARTS.length + 4) * 4);
  /** Seconds of the picture, for what is never quite still. */
  private clock!: N;
  private wax!: MeshStandardNodeMaterial; private line!: NodeMaterial; private trail!: NodeMaterial;
  /** By ClassId: whose body is here, or on its way. */
  private readonly here: (Promise<void> | undefined)[] = [];

  /** In the Ferry School every body has more of the crowd's two lights. */
  private lifted = false;
  /** What bodies are made of, seen from close by (stuff.ts): null on the low tier. */
  private sheet: ReturnType<typeof stuffSheet> | null = null;
  /** Set before `init`: whoever is met further in or on some nights only (ids.ts, BEHIND and LATER) is left for `rest`. */
  behind = false;
  /** The night begins in the Late House, and its four are there from the first picture on. */
  private home = false;
  /** Who was left for later, in the order they are fetched in: first those of the dead who may be near soon, and what she herself brings out; then the others. */
  later(g: Game): ModelId[][] {
    const dead = modelsBehind(g.run.area, this.hers), late = modelsLater(g.run.area, this.home), own = (id: ModelId) => (id === ModelId.BellFrame && g.ps.cls === ClassId.Ringer) || (id === ModelId.Headstone && g.ps.cls === ClassId.Sexton) || (id === ModelId.Guest && g.ps.cls === ClassId.Bidder);
    return [[...dead, ...late.filter(own)], late.filter((id) => !own(id))];
  }
  /** By ModelId: 1 while somebody who may be met tonight is still on the way. */
  private readonly awaited = new Uint8Array(MODEL_FILES.length); private still = 0;
  /** `drawn`: draws them once out of sight, before anybody can stand before her. */
  async rest(v: View, who: readonly ModelId[], drawn: () => Promise<void>): Promise<void> { await this.fetch(v, who); await drawn(); for (const id of who) if (this.awaited[id]) { this.awaited[id] = 0; this.still--; } }
  /** Whether somebody stands in the picture or a few steps outside it, or in the house she is in, whose body is not here yet: then nothing moves until it is (main.ts). Only on a line so slow that she was there first. */
  lacks(g: Game): boolean {
    if (this.still === 0) return false;
    const q = this.query, inside = g.home.inside || g.home.passing > 0;
    for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (this.awaited[Model.id[e]!] && !Model.hidden[e] && (inside || !g.world.has(e, Folk)) && this.soonSeen(e)) return true; }
    return false;
  }
  /** By the camera of the last frame, 5 m wide of the body: its shadow, and what somebody runs while the next frame comes. */
  private soonSeen(e: number): boolean {
    const m = this.eye, x = Transform.x[e]!, y = Transform.y[e]! + 1, z = Transform.z[e]!;
    const a = m[0]! * x + m[1]! * y + m[2]! * z + m[3]!, b = m[4]! * x + m[5]! * y + m[6]! * z + m[7]!, far = -(m[8]! * x + m[9]! * y + m[10]! * z + m[11]!);
    return (Math.abs(a) * m[12]! - far) * m[14]! < 5 && (Math.abs(b) * m[13]! - far) * m[15]! < 5;
  }
  /** The finest level of the pictures of those who came without it, hers first (files.ts, APART). */
  async finish(v: View, when: () => Promise<void>): Promise<void> { this.rough.sort((a, b) => Number(a.hero) - Number(b.hero)); for (let p = this.rough.pop(); p; p = this.rough.pop()) await finish(v.renderer, p.file, p.paint, when); }
  private readonly rough: { file: string; paint: Paint; hero: boolean }[] = [];
  async init(v: View, g: Game) {
    this.query = g.world.query(Transform, Model, Anim);
    this.sheet = v.quality.detail ? stuffSheet(v.quality.anisotropy) : null; this.clock = v.time; this.wax = this.material(solid(v.quality)); this.line = this.outline(v); this.trail = this.ways(v);
    this.hers = isHers(g.home.candles); this.home = g.home.night > 1 || g.run.leaf !== null;
    if (this.behind) for (const list of this.later(g)) for (const id of list) { this.awaited[id] = 1; this.still++; }
    [this.redKey.value, this.redRim.value] = RED[g.run.area as AreaId] ?? RED[AreaId.Field]!;
    // Dark wool on dark boards under a grey window: the School's stand in more of the two lights that only bodies have (looks_school.ts).
    if ((this.lifted = g.run.area === AreaId.School)) { this.crowdKey.value.multiplyScalar(SCHOOL_LIFT.key); this.crowdRim.value.copy(SCHOOL_LIFT.rim); }
    await Promise.all([stuffMade(), this.fetch(v, fromAll(g.run.job, g.run.area) ? modelsOfAll(this.hers) : this.behind ? modelsFirst(g.run.area, this.hers, this.home) : modelsOfPlace(g.run.area, this.hers)), this.hero(v, g.ps.cls), g.run.with >= 0 ? this.hero(v, (this.along = g.run.with)) : null,
      // The Night of the Notice: all six are in the abbey, whoever is played, and none of them brings their things.
      g.run.job === JobId.Notice ? this.fetch(v, BODY_OF.filter((_, c) => c !== g.ps.cls)) : null]);
    this.ghost = new Mesh(this.rigs[kitFor(g.ps.cls).model]!.geometry, this.silhouette(v));
    this.ghost.name = 'the player behind others'; this.ghost.frustumCulled = false; this.ghost.matrixAutoUpdate = false; this.ghost.renderOrder = 27; v.fxScene.add(this.ghost);
  }
  /** One of the six and what comes with her: loaded for whoever goes in tonight. The others only while somebody is being picked, before anything moves. What is new has to be drawn once before it is needed (main.ts). */
  hero(v: View, cls: number): Promise<void> { return (this.here[cls] ??= this.fetch(v, modelsWith(cls).filter((id) => !this.meshes[id])).then(() => { this.stands[cls] = this.rigs[kitFor(cls).model] ? 1 : 0; /* Left outside once she had gone in, and sent for after all: from the start. */ if (!this.stands[cls]) this.here[cls] = undefined; }).catch((e: unknown) => { this.here[cls] = undefined; throw e; })); }
  /** Set once she has gone in: whoever of the other five is still on the way is left outside. */
  only = -1;
  /** Whoever comes along (systems/company.ts) is let in as well. */
  along = -1;
  /** Somebody at the long table might come along yet: whoever is on the way is let in (main.ts). */
  guests = false;
  /** Farthing goes along (systems/farthing.ts). */
  private hers = false;
  has(cls: number) { return this.stands[cls] === 1; }
  private readonly stands = new Uint8Array(CLASS_COUNT);

  private async fetch(v: View, who: readonly number[]) {
    const thin: (Uint16Array | null)[] = [], bare: (Uint16Array | null)[] = [], light: (Uint16Array | null)[][] = [];
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    await Promise.all(who.map(async (id) => {
      const file = MODEL_FILES[id];
      let rig: Rig | null = null;
      try {
        const buf = await arrive(`./assets/char/${file}.glb`);
        if (this.only >= 0 && !this.guests && OF_THE_SIX.has(id) && !modelsWith(this.only).includes(id as ModelId) && (this.along < 0 || !modelsWith(this.along).includes(id as ModelId))) return;
        // A dev server answers missing files with its index page, so check for the glTF magic.
        if (buf && buf.byteLength > 20 && new DataView(buf).getUint32(0, true) === 0x46546c67) { const gltf = await loader.parseAsync(buf, ''); rig = rigFromGltf(gltf.scene, gltf.animations, file); }
      } catch (e) { if (e instanceof ForPlayer) throw e; console.warn(`character ${file} could not be read`, e); }
      if (rig && rig.bones > BONES) { console.warn(`${file} has ${rig.bones} bones, more than ${BONES}`); rig = null; }
      // Without a file and without capsules of their own they are not drawn at all; a hero always has the Mourner's.
      if (!rig && !hasStandIn(id) && !HEROES.has(id)) return;
      rig ??= placeholderRig(id);
      this.rigs[id] = rig;
      if (!rig.geometry.getAttribute('more')) rig.geometry.setAttribute('more', new BufferAttribute(new Uint8Array(rig.geometry.getAttribute('position').count * 4), 4, true));
      if (rig.painted) {
        if (HEROES.has(id)) { const values = Array.from({ length: PARTS.length + 4 }, () => new Vector4(0, 0, 0, 0)); this.dyes[id] = { cls: [...HEROES].indexOf(id), now: uniforms(values, 'vec4'), values, metres: rig.metres ?? [1, 0, 0, 0] }; }
        const paint = await loadPaint(v.renderer, file!, v.quality.anisotropy);
        this.painted[id] = this.material(solid(v.quality), paint, this.dyes[id], this.lifted ? SCHOOL_LIFT.own[file!] ?? 1 : 0); if (APART_BODIES.has(file!)) this.rough.push({ file: file!, paint, hero: HEROES.has(id) });
      }
      dye(rig.geometry, id); this.bodies.lies[id] = liesOf(rig);
      if (id === ModelId.FerryDog && rig.socket.has('bowl')) this.dog = new DogParts(rig);
      if (HEROES.has(id) && rig.socket.has('foreL')) this.petting[id] = new Petting(rig);
      if (rig.painted) { light[id] = [await fewer(rig.geometry, LIGHTER[0], STRAY[0]), await fewer(rig.geometry, LIGHTER[1], STRAY[1])]; bare[id] = await shapeOnly(rig.geometry, rig.geometry.index!.array as Uint16Array, SHAPE.keep, SHAPE.stray); if (Limbs.fits(rig) && HABITS[id]) this.limbs[id] = new Limbs(rig); }
      else if (v.quality.lightModels) { const less = await fewer(rig.geometry); if (less) rig.geometry.setIndex(new BufferAttribute(less, 1)); } else thin[id] = await fewer(rig.geometry, FALLEN_SHARE);
    }));
    const { wax, line } = this;
    for (const id of who) {
      const rig = this.rigs[id];
      if (!rig) continue;
      for (let c = 0; c < rig.clips.length; c++) clipLength[id]![c] = rig.clips[c]!.seconds;
      const g = rig.geometry, whole = g.index!, less = thin[id] ? new BufferAttribute(thin[id]!, 1) : null, less1 = light[id]?.[0] ?? null, less2 = light[id]?.[1] ?? less1;
      // Everything lies one after the other in one index: as it was made, the lighter ones, and the coarse triangles for the shadow.
      const start = less2 ? new BufferAttribute(less2, 1) : less ?? whole, few = coarser(g, SHADOW_CELL, false, start), one = less1?.length ?? 0, two = less2 && less2 !== less1 ? less2.length : 0, shape = bare[id], first = whole.count + one + two + few.length, all = first + (shape?.length ?? 0);
      const both = whole.array instanceof Uint32Array ? new Uint32Array(all) : new Uint16Array(all);
      both.set(whole.array); if (less1) both.set(less1, whole.count); if (two) both.set(less2!, whole.count + one); both.set(few, whole.count + one + two); if (shape) both.set(shape, first);
      const at1 = one ? whole.count : 0, many1 = one || whole.count, at2 = two ? whole.count + one : at1, many2 = two || many1;
      const levels = (rig.levels = Uint32Array.of(0, whole.count, at1, many1, at2, many2, whole.count + one + two, few.length)), index = new BufferAttribute(both, 1);
      g.setIndex(index); g.setDrawRange(0, whole.count);
      const mesh = (this.meshes[id] = new Crowd(g, this.painted[id] ?? wax));
      mesh.name = `crowd ${MODEL_FILES[id]}`; mesh.castShadow = true;
      const flat = new BufferGeometry();
      for (const k of Object.keys(g.attributes)) flat.setAttribute(k, g.attributes[k]!);
      const low = (this.lying[id] = new Crowd(flat, this.painted[id] ?? wax));
      low.name = `fallen ${MODEL_FILES[id]}`; low.castShadow = false;
      const lies = one ? null : less ?? new BufferAttribute(coarser(flat, FALLEN_CELL, true, whole), 1);
      flat.setIndex(lies ?? index); low.levels = lies ? Uint32Array.of(0, lies.count, 0, lies.count, 0, lies.count, 0, lies.count) : levels; mesh.levels = levels; low.use(2);
      const m0 = rig.metres ?? [1, 0, 0, 0], wick = rig.socket.get('flame');
      const across = rig.painted ? tilesAcross(g, m0[0]) : 8;
      for (const m of [mesh, low]) { m.across = across; m.metres.set(m0[0], m0[1], m0[2], m0[3]); if (wick) m.wick.set(wick.x * m0[0] + m0[1], wick.y * m0[0] + m0[2], wick.z * m0[0] + m0[3]); }
      for (const m of [mesh, low]) { m.tall = rig.height; m.clean = id === ModelId.Osmer ? 0.92 : 1; m.frustumCulled = false; m.receiveShadow = true; m.count = m.casters = 1; m.matrixAutoUpdate = false; v.scene.add(m); }
      // The same body once more, for its way since the last picture.
      const own = new BufferGeometry(); for (const k of Object.keys(g.attributes)) own.setAttribute(k, g.attributes[k]!); own.setIndex(index); own.setDrawRange(0, whole.count);
      const way = (this.moving[id] = new Crowd(own, this.trail)); way.levels = levels; if (shape) { way.shape = first; way.shapes = shape.length; } way.name = `way of ${MODEL_FILES[id]}`; way.frustumCulled = false; way.matrixAutoUpdate = false; way.count = 1; v.pipeline.moving.add(way);
      if (!HEROES.has(id)) {
        const o = (this.outlines[id] = new Mesh(g, line));
        o.name = `outline ${MODEL_FILES[id]}`; o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 28; v.fxScene.add(o);
      }
    }
    this.inOrder(v);
  }

  /** Whoever is played comes last: the lighter shapes stand a little before their bodies, and in a press that is before her too. */
  private inOrder(v: View) { v.pipeline.moving.children.sort((a, b) => Number(this.isHero(a)) - Number(this.isHero(b))); }
  private isHero(o: unknown) { for (const id of HEROES) if (this.moving[id] === o) return true; return false; }

  /** Reads one row of the texture: where a point of the model is now, and which way a direction points. */
  private posing(row: N, layer: N = this.layer, clock: N = this.clock) {
    const at = (x: N): N => textureLoad(this.tex, ivec2(x, row)).depth(layer);
    const skin: N = attribute('skin', 'vec4'), more: N = attribute('more', 'vec4');
    // Where it lies by its two bones, and then where it stands in the world: three rows, read once for the place and for every direction. Nine readings; one bone after the other for each of them were 36.
    const of = (index: N, k: number): N => at(int(index).mul(3).add(HEAD + k)), by = (k: number): N => of(skin.x, k).mul(skin.z).add(of(skin.y, k).mul(skin.w)).toVar(), b0: N = by(0), b1: N = by(1), b2: N = by(2);
    const row3 = (k: number): N => { const w: N = at(int(k)).toVar(); return b0.mul(w.x).add(b1.mul(w.y)).add(b2.mul(w.z)).add(vec4(0, 0, 0, w.w)).toVar(); }, r0: N = row3(0), r1: N = row3(1), r2: N = row3(2);
    /** Which way the three axes of the pose it was modelled in point now, for normals out of a texture. */
    const axis = (x: number, y: number, z: number): N => { const d: N = vec4(x, y, z, 0); return vec3(dot(r0, d), dot(r1, d), dot(r2, d)); };
    const position: N = Fn(() => {
      const on: N = vec4(positionGeometry, 1), p: N = vec3(dot(r0, on), dot(r1, on), dot(r2, on)).toVar(), hang: N = at(int(7)).toVar(), loose: N = more.y.toVar();
      // What hangs trails behind the body (gait.ts), its end furthest, and is never quite still.
      const stir: N = vec2(sin(clock.mul(2.3).add(hang.w).add(p.y.mul(6))), sin(clock.mul(1.7).add(hang.w.mul(1.7)).add(p.y.mul(5)))).mul(hang.z), far: N = hang.xy.add(stir).mul(loose.mul(loose)).toVar();
      p.assign(p.add(vec3(far.x, dot(far, far).mul(0.9), far.y)));
      // A part this one has not got: all its corners in one place far under the floor, where a triangle has no size and nothing is drawn.
      const there: N = float(uint(at(int(5)).w).shiftRight(uint(more.x.mul(255).add(0.5))).bitAnd(uint(1)));
      return p.mul(there).sub(vec3(0, there.oneMinus().mul(60), 0));
    })();
    const n: N = vec4(attribute('normal', 'vec3'), 0);
    return { at, axis, position, normal: vec3(dot(r0, n), dot(r1, n), dot(r2, n)) };
  }

  /** Every point of a body where it is now, and how far that is from where the last picture had it (temporal.ts). Whoever melts leaves it to the floor behind them. */
  private ways(v: View): NodeMaterial {
    const base: N = (uniform(0, 'int') as N).onObjectUpdate((f: { object: Crowd }) => f.object.base), row: N = int(instanceIndex).add(base), told: N = textureLoad(this.tex, ivec2(int(8), row)).depth(this.layer), fresh: N = told.x.lessThan(0);
    const now = this.posing(row), was = this.posing(fresh.select(row, int(told.x)), fresh.select(this.layer, this.layer.oneMinus()), this.clockWas);
    // The lighter shape strays from the body by a few centimetres: it is drawn that much nearer to the eye, along the ray, so its place in the picture stays; and a little stouter, so that no edge of the body is left without a way.
    const before: N = (uniform(0) as N).onObjectUpdate((f: { object: Crowd }) => f.object.before), eye: N = cameraPosition.sub(now.position).toVar(), near: N = now.position.add(eye.mul(before.div(max(eye.length(), 1)))).add(now.normal.div(max(now.normal.length(), 1e-4)).mul(before.mul(0.5)));
    return v.pipeline.trail('way of bodies', now.position, was.position, now.at(int(4)).y.equal(1), fresh, undefined, now.at(int(3)).y.greaterThan(0.03).select(vec3(0, -60, 0), near));
  }

  /** Laid over the finished picture. `light` gives colour, already multiplied, and how much of what is there it covers. */
  private overlay(name: string, grow: number, row: N, light: (behind: N, facing: N) => N, v: View): NodeMaterial {
    const m = new NodeMaterial();
    m.name = name; m.transparent = true; m.depthTest = false; m.depthWrite = false; m.blending = CustomBlending; m.blendEquation = AddEquation; m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor;
    const { position, normal } = this.posing(row), vInfo: N = varyingProperty('vec4', `v${name.replace(/\W/g, '')}`);
    m.vertexNode = Fn(() => {
      const n: N = normal.toVar(), unit: N = n.div(max(n.length(), 1e-5)).toVar(), p: N = position.add(unit.mul(grow)).toVar(), view: N = cameraViewMatrix.mul(vec4(p, 1)).toVar();
      vInfo.assign(vec4(cameraViewMatrix.mul(vec4(unit, 0)).xyz, view.z.negate()));
      return cameraProjectionMatrix.mul(view);
    })();
    // How far behind this body the drawn world lies (negative: in front of it), and how much the surface looks at the camera.
    m.fragmentNode = Fn(() => max(light(v.pipeline.sceneDistance().sub(vInfo.w), saturate(vInfo.z.div(max(vInfo.xyz.length(), 1e-5)))), vec4(0)))();
    return m;
  }
  /** A pale line round whoever the pointer is on. */
  private outline(v: View) { return this.overlay('outline', 0.03, this.outlineRow, (behind) => vec4(vec3(1.5, 1.05, 0.62).mul(smoothstep(0.07, 0.2, behind)).mul(this.outlineOn), 0), v); }
  /** What others hide of the hero shows through them in the hero's own colour (OWN), with a thin bright edge. */
  private silhouette(v: View) {
    return this.overlay('hidden', 0, this.ghostRow, (behind, facing) => {
      const rim: N = saturate(facing.oneMinus()).toVar(), on: N = smoothstep(0.1, 0.35, behind.negate()).mul(smoothstep(0.5, 0.9, v.pipeline.notHero()));
      return vec4(this.ghostFill.add(this.ghostRim.mul(rim.mul(rim).mul(rim))), 0.34).mul(on);
    }, v);
  }

  private material(m: MeshStandardNodeMaterial, paint?: Paint, dyes?: Dyes, share = 0): MeshStandardNodeMaterial {
    m.userData['character'] = true; m.name = paint ? 'body' : 'body without pictures';
    const base: N = (uniform(0, 'int') as N).onObjectUpdate((f: { object: Crowd }) => f.object.base), height: N = (uniform(1) as N).onObjectUpdate((f: { object: Crowd }) => f.object.tall);
    const { at, axis, position, normal } = this.posing(int(instanceIndex).add(base));
    m.positionNode = position;
    const uv: N = paint ? varying(attribute('uv', 'vec2'), 'vCrowdUv') : null, seen: N = paint ? (texture(paint.normal, uv) as N).toVar() : null, told: N = paint ? (texture(paint.surface, uv) as N).toVar() : null;
    const from: N = paint ? seen.xyz.mul(2).sub(1).toVar() : null;
    const color: N = paint ? (texture(paint.color, uv) as N).toVar() : attribute('color', 'vec4');
    const bright: N = paint ? dot(color.rgb, vec3(0.3, 0.4, 0.3)).toVar() : null;
    // Where a pixel lies on the body as it was modelled, in metres, feet at 0.
    const bind: N = varying(positionGeometry, 'vCrowdBind'), size: N = paint ? (uniform(new Vector4(1, 0, 0, 0)) as N).onObjectUpdate((f: { object: Crowd }) => f.object.metres) : null, on: N = paint ? bind.mul(size.x).add(size.yzw).toVar() : bind;
    // From close by: threads, grain, pores and dents of whatever it is made of (stuff.ts).
    const stuff = paint && this.sheet ? stuffOn(this.sheet, uv, (uniform(8) as N).onObjectUpdate((f: { object: Crowd }) => f.object.across), on, from.length(), { rough: told.x, metal: told.y, thin: told.z, bright }) : null, bent: N = stuff ? from.add(stuff.turn).toVar() : from;
    const nWorld: N = paint ? varying(axis(1, 0, 0), 'vAxisX').mul(bent.x).add(varying(axis(0, 1, 0), 'vAxisY').mul(bent.y)).add(varying(axis(0, 0, 1), 'vAxisZ').mul(bent.z)).toVar() : varying(normal, 'vCrowdNormal');
    const nv: N = cameraViewMatrix.mul(vec4(nWorld, 0)).xyz;
    m.normalNode = nv.div(max(nv.length(), 1e-5));

    // Every step makes a new value: outside a function of the shader nothing can be assigned to.
    let own: N = color.rgb, loved: N = float(0);
    if (paint && dyes) {
      // What she has on: her second coat takes the place of madder wherever it is, and what is dyed takes that of its own part; folds, seams and dirt are the picture's.
      const more: N = attribute('more', 'vec4'), part: N = int(more.x.mul(255).add(0.5)), hem: N = smoothstep(...hemOf(dyes.cls), positionGeometry.y.mul(dyes.metres[0]).add(dyes.metres[2])).oneMinus();
      const dye: N = varying(Fn(() => { const d: N = (dyes.now as N).element(part).toVar(), some: N = part.greaterThan(0).select(1, 0), low: N = part.equal(2).select(hem, 1); return vec4(d.rgb, min(d.a, 1).mul(some).mul(low)); })(), 'vDye'), cloth: N = varying(clothOf(dyes.cls, part), 'vDyeCloth');
      loved = varying(Fn(() => saturate((dyes.now as N).element(part).a.sub(1)).mul(part.greaterThan(0).select(1, 0)))(), 'vLoved');
      const madder: N = ownCloth(dyes.cls, color, bright, cloth).toVar(), coat: N = (dyes.now as N).element(int(0));
      own = mix(own, coat.rgb.mul(bright), madder.mul(coat.a)); if (dyes.cls === ClassId.Eater) own = mix(own, (dyes.now as N).element(int(8)).rgb.mul(bright), ownPlum(color).mul(coat.a)); own = mix(own, dye.rgb.mul(bright), dye.a.mul(mix(float(1), madder, smoothstep(0.6, 0.9, cloth)))).toVar();
    }
    const surface: N = paint ? vec4(told.x, told.y, seen.w, told.z).toVar() : attribute('surface', 'vec4');
    const state: N = varying(at(int(3)), 'vCrowdState'), state2: N = varying(at(int(4)), 'vCrowdState2');
    const flash: N = state.x, dissolve: N = state.y, flame: N = state.z, seed: N = state.w, glow: N = state2.x;
    // Cheap solid noise in bind space: it sticks to the body while the body moves.
    const n1: N = sin(bind.x.mul(23.1).add(seed.mul(40))).mul(sin(bind.y.mul(19.7).add(seed.mul(17)))).mul(sin(bind.z.mul(21.3).add(2.1)));
    const n2: N = sin(bind.x.mul(61).add(bind.y.mul(37))).mul(sin(bind.z.mul(53).sub(bind.y.mul(47))));
    const noise: N = saturate(n1.mul(0.35).add(n2.mul(0.15)).add(0.5)).toVar();
    // Whoever is finished melts in patches a hand wide, not in dust.
    const patch: N = saturate(n1.mul(0.46).add(n2.mul(0.05)).add(0.5)).toVar();
    m.maskNode = patch.greaterThan(dissolve.mul(1.02).sub(0.01));
    const shade: N = mix(float(0.78), float(1.18), fract(seed.mul(7.31))).mul(paint ? float(1) : noise.mul(0.35).add(0.82));
    const warm: N = mix(vec3(0.94, 1.0, 1.06), vec3(1.08, 1.0, 0.9), fract(seed.mul(3.77)));
    const wax: N = saturate(surface.w), hero: N = state2.y, back: N = state2.z.mul(0.55).oneMinus().mul(state2.w.mul(0.34).oneMinus()).toVar();
    let grey: N = float(0);
    if (paint) {
      // The same picture on everybody, and nobody the same (looks.ts): wax and cloth have each gone a colour of their own; some have waded, some have burnt.
      const waxen: N = varying(at(int(5)), 'vCoatWax'), rest: N = varying(at(int(6)), 'vCoatRest'), up: N = on.y.div(max(height, 0.1)), rough: N = patch.sub(0.5).toVar();
      own = own.mul(mix(rest.rgb, waxen.rgb, smoothstep(0.06, 0.32, surface.w)));
      const mud: N = saturate(rest.w).mul(smoothstep(0.02, 0.62, up.add(rough.mul(0.5))).oneMinus()).toVar(), soot: N = saturate(rest.w.negate()).mul(smoothstep(0.28, 0.95, up.add(rough.mul(0.8)))).toVar();
      own = mix(own, own.mul(vec3(0.32, 0.20, 0.14)).add(vec3(0.004, 0.0025, 0.002)), mud.mul(0.9)).toVar();
      own = mix(own, own.mul(0.10).add(vec3(0.006, 0.0055, 0.0055)), soot.mul(0.92)).toVar();
      grey = soot;
    }
    // Living wax is paler and colder than the stone and the flames around it.
    const skinColor: N = (stuff ? own.mul(stuff.light) : own).mul(shade).mul(warm).mul(mix(vec3(1), vec3(0.98, 1.12, 1.34), wax)).mul(back).toVar();
    m.colorNode = skinColor;
    m.aoNode = color.a;
    // Far off, many small slopes share one pixel: how much they differ is what the averaged normal has lost of its length. It makes the pixel rougher, and steel and wet wax shine without a flicker.
    const spread: N = paint ? max(from.length().oneMinus().sub(0.03), 0).mul(0.8) : null, still: N = paint ? (stuff ? surface.x.add(stuff.rough) : surface.x).add(grey.mul(0.3)).clamp(0.12, 1).toVar() : null;
    m.roughnessNode = paint ? still.mul(still).mul(still).mul(still).add(min(spread, 0.3)).max(0.0002).sqrt().sqrt().clamp(0.12, 1) : saturate(surface.x.add(noise.sub(0.5).mul(0.25))).clamp(0.12, 1);
    m.metalnessNode = surface.y;
    if (stuff) matt(m, stuff.cloth);
    const heat: N = max(max(flame, glow), 0), cold: N = saturate(glow.mul(-4).sub(1));
    const nw: N = nWorld.div(max(nWorld.length(), 1e-5)).toVar();
    const toEye: N = cameraPosition.sub(positionWorld), eye: N = toEye.div(max(toEye.length(), 0.001));
    const rim: N = saturate(float(1).sub(saturate(dot(cameraViewMatrix.mul(vec4(eye, 0)).xyz, normalView)))).toVar();
    const edge: N = smoothstep(0, 0.09, patch.sub(dissolve)).oneMinus().mul(smoothstep(0, 0.12, dissolve));
    // Wax is lit from inside by its own wick: strongest near the top of the body.
    // On a painted body as far as light goes into wax: a hand's breadth from its own flame, and the thinnest most.
    const flameAt: N = paint ? (uniform(new Vector3()) as N).onObjectUpdate((f: { object: Crowd }) => f.object.wick) : null;
    const inner: N = paint ? surface.w.mul(max(flame, 0)).mul(exp(on.sub(flameAt).length().mul(-13))).mul(0.10).mul(back) : surface.w.mul(heat).mul(smoothstep(height.mul(0.5), height, bind.y)).mul(0.07);
    // Two lights only characters see, so they read against any floor: one from beside the camera that
    // shows their own colours, one from behind that draws their outline. No shadow, no texture read.
    const front: N = saturate(dot(nw, vec3(0.74, 0.60, 0.30)).mul(0.75).add(0.25));
    // What share of the School's lift is this body's (looks_school.ts); a number of its own and not a shader of its own.
    const lift: N = share ? uniform(share) : null, crowdKey: N = lift ? this.crowdKey.mul(lift) : this.crowdKey, crowdRim: N = lift ? this.crowdRim.mul(lift) : this.crowdRim;
    const face: N = mix(crowdKey, this.heroKey.mul(this.apart).mul(paint ? smoothstep(0.35, 1.25, on.y).oneMinus().mul(1.0).add(1.55) : 1), hero).mul(color.a).toVar(), key: N = face.mul(front.mul(front)).mul(surface.y.oneMinus());
    // On metal that light is no paint: it is what the metal has to mirror, and wax and wet skin have their glint of it (around.ts).
    m.userData['mirrors'] = face.mul(0.42);
    const behind: N = saturate(dot(nw, vec3(-0.62, 0.50, -0.60)).mul(0.6).add(0.4));
    // A painted hero has edges of her own in every fold: the light behind her takes the colour of what it falls on, or red wool goes tan.
    // The light behind her is blue, and what little of it any wool gives back made madder pink, under every sky. Red gives back red and no blue. Where the night is cold there is less for it to give back (RED).
    const red: N = paint ? saturate(float(1.25).sub(max(skinColor.g, skinColor.b).mul(2.2).div(max(skinColor.r, 0.0005)))).mul(hero).toVar() : null, blue: N = this.heroRim.mul(this.apart);
    const edgeLight: N = mix(crowdRim, paint ? mix(blue, dot(blue, vec3(0.3, 0.55, 0.15)).mul(vec3(0.92, 0.72, 0.70)).mul(this.redRim), red) : blue, hero).mul(rim.mul(rim).mul(behind)).mul(color.a.mul(0.6).add(0.4)).mul(paint ? mix(vec3(1), skinColor.mul(9).add(mix(vec3(0.13), vec3(0.10, 0.012, 0.010), red)).min(1), hero) : 1);
    m.emissiveNode = this.glowColor.mul(mix(vec3(1), this.lamp, hero)).mul(surface.z.add(loved.mul(0.085)).mul(heat.mul(0.85).add(0.15)).add(inner))
      // White gloves and gaiters give back less of it than their colour says, or they burn out beside red wool.
      .add(key.mul(paint ? mix(skinColor, skinColor.div(max(skinColor.mul(2.2).add(1), 1)), hero).mul(mix(float(1), this.redKey, red)) : skinColor)).add(edgeLight.mul(back))
      // A blow lights the edge of the body for a moment, as if the wax were struck like a match. Never the whole of it.
      .add(mix(vec3(1, 0.46, 0.13), vec3(0.5, 0.6, 0.72), cold).mul(flash).mul(rim.mul(rim).mul(paint ? 0.75 : 1.9).add(skinColor.g.mul(0.5))).mul(mix(float(1), 0.4, hero)))
      .add(mix(vec3(1, 0.30, 0.05), vec3(0.24, 0.34, 0.5), cold).mul(edge.mul(edge)).mul(1.5));
    // Thin wax and frayed cloth let through what falls on their far side: every flame, and the moon or the sun.
    if (paint) { letsThrough(m, told.z.mul(0.4)); m.emissiveNode = (m.emissiveNode as N).add(sunThrough(this.sky, told.z, nw, skinColor)); }
    // Marks the Mourner's own pixels, so that what hides them can be told from themselves.
    const clean: N = (uniform(1) as N).onObjectUpdate((f: { object: Crowd }) => f.object.clean);
    m.outputNode = vec4(output.rgb, hero.oneMinus().mul(clean));
    return m;
  }

  frame(v: View, g: Game, alpha: number, dt: number) {
    const q = this.query, { counts, casters, lists, fallen, gone, rigs } = this;
    this.hush = v.lights.hush;
    this.bodies.frame(g, dt); this.manners.frame(g, dt);
    this.turn(v);
    counts.fill(0); casters.fill(0); this.rowOf.fill(-1); this.feet.begin(v.focusX, v.focusZ);
    let total = 0, bodies = 0, down = 0, living = 0, near = 0;
    this.gaits.begin(g, alpha); this.look(v);
    for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (this.wardrobe.dress(e, g.world.ref(e), q.ids, q.count)) this.gaits.clear(e); }
    v.lights.carrier = -1;
    // First everyone who is alive, then, in a pass of their own, whoever is still falling: a blow that finishes
    // fifty at once must not push the living out. Those who can throw a shadow into the moonlight stand at the head of each list.
    for (let falling = 0; falling < 2; falling++) for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!, lying = g.world.has(e, Corpse);
      // Her coat on a chair stands there as somebody like her; what is seen of it is the chair (fx/nights).
      if (Model.hidden[e] || (falling === 1) !== lying || !rigs[Model.id[e]!] || (e !== g.player && HEROES.has(Model.id[e]!) && !isAlong(g.world, e))) continue;
      const dx = Transform.x[e]! - v.focusX, dz = Transform.z[e]! - v.focusZ;
      if (dx * dx + dz * dz > CULL * CULL) continue;
      const shades = !lying && this.sky.shades(Transform.x[e]! | 0, Transform.z[e]! | 0);
      if (!this.inPicture(e, shades) && e !== g.player) { if (!lying) living++; continue; }
      if (lying && Corpse.t[e]! > FALLING) { fallen[down++] = e; continue; }
      if (!lying) { living++; if (dx * dx + dz * dz < 20) near++; }
      // One place is always kept for the Mourner.
      if (total >= MAX_VISIBLE - 1 && e !== g.player) continue;
      const id = Model.id[e]!, list = lists[id]!;
      gone[e] = 0; total++;
      if (shades || (lying && this.sky.shades(Transform.x[e]! | 0, Transform.z[e]! | 0))) { const c = casters[id]!++; list[counts[id]!++] = list[c]!; list[c] = e; } else list[counts[id]!++] = e;
      if (!lying && bodies < 128 && Transform.y[e]! < 1) {
        if (e === g.player) v.lights.carrier = bodies;
        const o = bodies++ * 3;
        v.lights.bodies[o] = Transform.x[e]!; v.lights.bodies[o + 1] = Transform.z[e]!; v.lights.bodies[o + 2] = g.world.has(e, Motion) ? Motion.radius[e]! * 0.75 : 0.3;
      }
    }
    v.lights.bodyCount = bodies; this.living = living;
    this.apart.value = damp(this.apart.value, 1 + 0.75 * clamp01((near - 3) / 14), 3, dt);
    let row = 0;
    for (let id = 0; id < rigs.length; id++) {
      const n = counts[id]!, mesh = this.meshes[id];
      if (!mesh) continue;
      mesh.base = row; mesh.count = Math.max(1, n); mesh.visible = n > 0; mesh.casters = casters[id]!; mesh.castShadow = casters[id]! > 0; mesh.use(this.levelOf(id, n));
      { const way = this.moving[id]!; way.base = row; way.count = mesh.count; way.visible = mesh.visible; const light = mesh.level > 0 && way.shapes > 0 && !HEROES.has(id); way.before = light ? SHAPE.before : 0; if (light) way.geometry.setDrawRange(way.shape, way.shapes); else way.use(mesh.level); }
      for (let k = 0; k < n; k++, row++) { const e = lists[id]![k]!; if (this.limbs[id] || e === g.player) { this.gaits.long[0] = clipLength[id]![Anim.clip[e]!]!; this.gaits.step(g, e); } this.write(g, e, row, alpha); if (e !== g.player && g.world.has(e, Corpse)) this.fall(e, row); }
    }
    // Then those on the floor. The longest dead make room, and fade before their place is gone.
    for (let i = 1; i < down; i++) { const e = fallen[i]!, t = Corpse.t[e]!; let k = i - 1; while (k >= 0 && Corpse.t[fallen[k]!]! > t) { fallen[k + 1] = fallen[k]!; k--; } fallen[k + 1] = e; }
    const room = Math.min(MAX_FALLEN, MAX_VISIBLE - total);
    for (let i = room - FADING < 0 ? 0 : room - FADING; i < down; i++) gone[fallen[i]!] = Math.min(1, gone[fallen[i]!]! + dt * 2.5);
    if (down > room) down = room;
    for (let id = 0; id < rigs.length; id++) {
      const mesh = this.lying[id], from = row;
      if (!mesh) continue;
      for (let i = 0; i < down; i++) { const e = fallen[i]!; if (Model.id[e] === id && gone[e]! < 1 && Model.dissolve[e]! < 1) { if (this.limbs[id]) this.gaits.step(g, e); this.write(g, e, row, alpha); if (e !== g.player) this.fall(e, row); row++; } }
      mesh.base = from; mesh.count = Math.max(1, row - from); mesh.visible = row > from; mesh.casters = 0;
    }
    this.visible = row;
    this.feet.end();
    this.marks(g, dt);
    this.tex.addLayerUpdate(this.side);
    this.tex.needsUpdate = true;
  }
  /** What was drawn is the last picture now, and the other layer is free. If it was never drawn it is only written again. */
  private turn(v: View) {
    if (v.pipeline.drawn === this.drawn) return;
    this.drawn = v.pipeline.drawn; this.side ^= 1; this.layer.value = this.side;
    this.last = this.data; this.data = this.layers[this.side as 0 | 1]; this.refsWas.set(this.refs);
    const r = this.rowWas; this.rowWas = this.rowOf; this.rowOf = r;
    this.clockWas.value = this.shown; this.shown = v.time.value;
  }
  private shown = 0;

  /** What the camera sees this frame: its matrix' first three rows' numbers, the slope of the picture's edges, and how many pixels a metre is, a metre away. */
  private readonly eye = new Float64Array(16); private pixels = 1; private readonly nearest = new Float32Array(MODEL_FILES.length);
  private look(v: View) {
    const m = v.camera.matrixWorldInverse.elements, p = v.camera.projectionMatrix.elements, eye = this.eye;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) eye[r * 4 + c] = m[c * 4 + r]!;
    eye[12] = p[0]!; eye[13] = p[5]!; eye[14] = 1 / Math.sqrt(1 + p[0]! * p[0]!); eye[15] = 1 / Math.sqrt(1 + p[5]! * p[5]!); this.pixels = p[5]! * v.pipeline.sceneBuf.rt.viewport.w * 0.5; this.nearest.fill(1e4);
  }
  /** Whether any of a body, or of the shadow it throws, can be in the picture. Notes how near the nearest of its kind is. */
  private inPicture(e: number, shades: boolean): boolean {
    const m = this.eye, id = Model.id[e]!, s = Model.scale[e]! * Math.max(1.75, this.rigs[id]!.height), x = Transform.x[e]!, y = Transform.y[e]! + s * 0.5, z = Transform.z[e]!;
    const a = m[0]! * x + m[1]! * y + m[2]! * z + m[3]!, b = m[4]! * x + m[5]! * y + m[6]! * z + m[7]!, far = -(m[8]! * x + m[9]! * y + m[10]! * z + m[11]!), wide = s * 0.85 + (shades ? 2.6 : 0.25);
    if ((Math.abs(a) * m[12]! - far) * m[14]! > wide || (Math.abs(b) * m[13]! - far) * m[15]! > wide) return false;
    if (far < this.nearest[id]!) this.nearest[id] = far;
    return true;
  }
  /** How many triangles a kind is drawn with: by how large its nearest one is in the picture, and by how many there are. */
  private levelOf(id: number, n: number): number {
    const tall = this.rigs[id]!.height * this.pixels / Math.max(1, this.nearest[id]!);
    return tall > LEVEL.near ? 0 : tall < LEVEL.far || n > LEVEL.many ? 2 : 1;
  }

  /** For the loading screen: one of everybody, in the shadows too, or what a kind of body needs there is made when the first of them steps into the light. */
  showAll() { for (const m of this.moving) if (m) m.visible = true; for (const m of this.meshes) if (m) { m.count = m.casters = Math.max(1, m.count); m.castShadow = true; } }

  /** The same for one of the six alone, or for whoever else has just come: what has been drawn before need not be drawn again for it. */
  showOf(cls: number) { this.showThese(modelsWith(cls)); }
  showThese(who: readonly number[]) {
    for (const id of who) for (const m of [this.meshes[id], this.lying[id], this.outlines[id], this.moving[id]]) { if (!m) continue; m.visible = true; if (m instanceof Crowd) { m.count = Math.max(1, m.count); if (m === this.meshes[id]) { m.casters = m.count; m.castShadow = true; } } }
  }

  /** The two overlays: whoever the pointer is on, and the hero behind others. */
  private marks(g: Game, dt: number) {
    const at = g.input.hover ? g.world.deref(g.input.hover) : -1, live = at >= 0 && at !== g.player && (g.world.has(at, Fighter) || g.world.has(at, Folk)) && !g.world.has(at, Corpse) && this.rowOf[at]! >= 0;
    if (live) { if (this.pointedAt !== g.input.hover) this.outlineOn.value *= 0.4; this.pointedAt = g.input.hover; }
    const e = this.pointedAt ? g.world.deref(this.pointedAt) : -1, row = e >= 0 ? this.rowOf[e]! : -1;
    this.outlineOn.value = row < 0 ? 0 : damp(this.outlineOn.value, live ? 1 : 0, live ? 22 : 14, dt);
    if (row >= 0) this.outlineRow.value = row;
    for (let id = 0; id < this.outlines.length; id++) { const o = this.outlines[id]; if (o) o.visible = row >= 0 && Model.id[e] === id && this.outlineOn.value > 0.02; }
    const hero = g.player >= 0 ? this.rowOf[g.player]! : -1;
    this.dress(g);
    this.ghost.visible = hero >= 0; if (hero < 0) return;
    this.ghostRow.value = hero;
    const own = OWN[g.ps.cls]!; this.ghostFill.value.setRGB(own[0], own[1], own[2]); this.ghostRim.value.setRGB(own[3], own[4], own[5]);
    // She may have changed coats since: whoever is played has her body here.
    const body = this.rigs[Model.id[g.player]!]!.geometry; if (this.ghost.geometry !== body) this.ghost.geometry = body;
  }

  /** Puts on the coat that was chosen, and what is worn over it. Nothing to do on almost every frame. */
  private dress(g: Game) {
    const cls = g.ps.cls, want = wearsSecond(g, cls) ? 1 : 0;
    if (this.second[cls] === want && this.seen === g.ps.itemsVersion && this.dressed === cls) return;
    this.seen = g.ps.itemsVersion; this.dressed = cls;
    let other = this.second[cls] !== want;
    for (let i = 0; i < PARTS.length; i++) { const look = lookOf(g.ps.equipped[PARTS[i]!]!), at = cls * PARTS.length + i; if (this.looks[at] !== look) { this.looks[at] = look; other = true; } }
    const light = lightOf(this.looks[(cls + 1) * PARTS.length - 1]!); this.lamp.value.setRGB(light[0], light[1], light[2]);
    if (!other) return;
    const rig = this.rigs[kitFor(cls).model];
    const worn = this.looks.subarray(cls * PARTS.length, (cls + 1) * PARTS.length), dyes = this.dyes[kitFor(cls).model]; // alloc-ok: when something is put on
    if (rig && !rig.painted) redress(rig, cls, want === 1, worn);
    else if (dyes) { dyeing(cls, want === 1, worn, this.dyed); for (let i = 0; i < dyes.values.length; i++) dyes.values[i]!.fromArray(this.dyed, i * 4); }
    this.second[cls] = want;
  }
  /** By ClassId and PARTS: how what is worn looks on that body now; and for whom and at which count of changes it was last asked. */
  private readonly looks = new Uint8Array(CLASS_COUNT * PARTS.length); private seen = -1; private dressed = -1;
  /** The light in the hero's lantern, times the ordinary one (engine/worn.ts): for its panes here, and for the light it throws (main.ts). */
  readonly lamp = uniform(new Color(1, 1, 1)) as N;

  private write(g: Game, e: number, row: number, alpha: number) {
    const { data } = this, rig = this.rigs[Model.id[e]!]!, o = row * WIDTH * 4, p = g.player;
    this.rowOf[e] = row;
    const s = Model.scale[e]!, rot = lerpAngle(Transform.prot[e]!, Transform.rot[e]!, alpha), sn = Math.sin(rot) * s, cs = Math.cos(rot) * s;
    data[o] = cs; data[o + 1] = 0; data[o + 2] = sn; data[o + 3] = lerp(Transform.px[e]!, Transform.x[e]!, alpha);
    const high = s * this.wardrobe.tall[e]!;
    data[o + 4] = 0; data[o + 5] = high; data[o + 6] = 0; data[o + 7] = lerp(Transform.py[e]!, Transform.y[e]!, alpha);
    data[o + 8] = -sn; data[o + 9] = 0; data[o + 10] = cs; data[o + 11] = lerp(Transform.pz[e]!, Transform.z[e]!, alpha);
    // A blow bends the body away from the Mourner and lets it swing back, whatever clip is playing.
    const hit = Model.flash[e]!;
    if (hit > 0.01 && e !== p && p >= 0) {
      const ax = Transform.x[e]! - Transform.x[p]!, az = Transform.z[e]! - Transform.z[p]!, d = Math.sqrt(ax * ax + az * az), k = (d > 0.05 ? 0.26 / d : 0) * hit * hit / Math.max(1, Motion.mass[e]!);
      data[o + 1] = ax * k * s; data[o + 9] = az * k * s;
      if (!g.world.has(e, Corpse)) data[o + 7] = data[o + 7]! + this.bodies.heels(e, hit);
    }
    // The hero has weight. For those who are finished see `fall`.
    if (e === p) { data[o + 1] = this.bodies.leanX() * s; data[o + 9] = this.bodies.leanZ() * s; }
    data[o + 12] = hit; data[o + 13] = Math.max(Model.dissolve[e]!, this.gone[e]!); data[o + 14] = Model.flame[e]! * this.hush; data[o + 15] = Model.seed[e]!;
    data[o + 16] = COLD.has(Model.id[e]!) || (Model.id[e] === ModelId.Wickhound && Fighter.side[e] !== Side.Dead) ? -1 : Model.glow[e]!; data[o + 17] = e === p ? 1 : g.world.ref(e) === farthing.ref ? HIS_LIGHT : isAlong(g.world, e) ? THEIR_LIGHT : 0;
    // Whoever stands between the camera and the Mourner steps back into the dark a little.
    let veil = 0;
    if (e !== p && p >= 0) {
      const dx = data[o + 3]! - Transform.x[p]!, dz = data[o + 11]! - Transform.z[p]!, nearer = (dx + dz) * Math.SQRT1_2, side = Math.abs(dx - dz) * Math.SQRT1_2, big = rig.height * s;
      veil = clamp01((big * 0.95 - nearer) * 2) * clamp01(nearer * 2.5) * clamp01((0.35 + big * 0.4 - side) * 2.5);
    }
    data[o + 18] = veil;
    // And the dead round her are a little darker than those further off: she is what the light is for.
    const io = this.pose; io[0] = 0;
    if (e !== p && p >= 0 && Fighter.side[e] === Side.Dead) { const dx = data[o + 3]! - Transform.x[p]!, dz = data[o + 11]! - Transform.z[p]!; io[0] = clamp01((3.4 - Math.sqrt(dx * dx + dz * dz)) / 1.8); }
    this.gaits.dim(e, io); data[o + 19] = io[0]!;
    // Which row it had in the last picture; none for whoever was not in it, or has not walked here.
    const ref = g.world.ref(e), had = this.rowWas[e]!, l = this.last, at0 = Math.max(0, had) * WIDTH * 4, dx = l[at0 + 3]! - data[o + 3]!, dy = l[at0 + 7]! - data[o + 7]!, dz = l[at0 + 11]! - data[o + 11]!; this.refs[e] = ref;
    data[o + 32] = rowBefore(had, this.refsWas[e]!, ref, dx * dx + dy * dy + dz * dz); data[o + 33] = data[o + 34] = data[o + 35] = 0;
    this.wears(g, e, o);
    // The wax goes flat as it melts.
    if (data[o + 13]! > 0 && g.world.has(e, Corpse)) { const flat = 1 - 0.75 * data[o + 13]!; data[o + 5] = high * flat; }
    // Whoever lies there is long and flat; whoever is melting takes their spot with them.
    const f = this.feet.at, lies = g.world.has(e, Corpse);
    f[0] = data[o + 3]!; f[1] = lies ? 0 : Transform.y[e]!; f[2] = data[o + 11]!; f[3] = lies ? 0.95 * s : (g.world.has(e, Motion) ? Motion.radius[e]! : 0.4) * 1.15 + 0.6; f[4] = (lies ? 0.55 : 0.95) * (1 - Math.min(1, data[o + 13]!));
    // Whoever is still lying under the snow or the floor is not given away by it.
    if (Anim.clip[e] === Clip.rise && isSmall(Model.id[e]!)) f[4] = f[4]! * Math.min(1, Anim.time[e]! * 1.6);
    this.feet.put();
    const back = (1 - alpha) * STEP, w = Anim.blend[e]!;
    const at = this.pose, limbs = this.limbs[Model.id[e]!], own = limbs !== undefined && isMine(g, e); at[0] = Anim.time[e]! - back * Anim.rate[e]!; at[1] = 1;
    if (own) this.gaits.clock(e, false, at);
    this.sample(rig.clips[Anim.clip[e]!]!, Anim.loop[e]!, rig.bones, o + HEAD * 4);
    if (w < 1) { at[0] = Anim.prevTime[e]!; if (own) this.gaits.clock(e, true, at); at[1] = 1 - w * w * (3 - 2 * w); this.sample(rig.clips[Anim.prevClip[e]!]!, 0, rig.bones, o + HEAD * 4); }
    if (own) { this.gaits.long[0] = clipLength[Model.id[e]!]![Anim.clip[e]!]!; this.gaits.write(limbs, data, o + HEAD * 4, g, e); }
    else if (Model.id[e] === ModelId.FerryDog) this.dog?.fold(g, e, data, o + HEAD * 4, o + 20);
    else if (e === p && farthing.lean > 0) { const him = g.world.deref(farthing.ref), pet = this.petting[Model.id[e]!]; if (him >= 0 && pet) { headOf(him, e, s, this.his); pet.bend(data, o + HEAD * 4, farthing.lean, g.time, this.his[0]!, this.his[1]!, this.his[2]!); } }
    else if (e === p) { const pet = this.petting[Model.id[e]!]; if (pet) this.manners.write(pet, data, o + HEAD * 4); }
  }

  /** Which look and which coat it has, and where what hangs on it is: three texels. */
  private wears(g: Game, e: number, o: number) {
    const { data } = this, w = this.wardrobe, l = LOOKS[Model.id[e]!];
    data[o + 20] = data[o + 21] = data[o + 22] = data[o + 24] = data[o + 25] = data[o + 26] = 1; data[o + 23] = ALL_PARTS; data[o + 27] = 0;
    if (l) {
      const c = l.coats[w.coat[e]!]!;
      data[o + 20] = c.wax[0]; data[o + 21] = c.wax[1]; data[o + 22] = c.wax[2]; data[o + 23] = l.parts[w.look[e]!]!; data[o + 24] = c.cloth[0]; data[o + 25] = c.cloth[1]; data[o + 26] = c.cloth[2]; data[o + 27] = c.grime;
    }
    // In her second and third swing the lower end of the shaft would come out of her back: her sleeve has it for that moment.
    if (Model.id[e] === ModelId.Mourner) { const c = Anim.clip[e], t = Anim.time[e]!; if ((c === Clip.reap2 && t < 0.4) || (c === Clip.reap3 && t > 0.05 && t < 0.31)) data[o + 23] = ALL_PARTS & ~(1 << BUTT); }
    if (Model.id[e] === ModelId.Osmer && g.level.bossPhase >= 3) data[o + 23] = ALL_PARTS & ~(1 << MASK);
    this.gaits.hang(e, data, o + 28); data[o + 30] = 0.022; data[o + 31] = w.own[e]! * 6.28;
  }

  /**
   * Those who are finished go down by what finished them. By itself, after `write`: the first body that falls in a new way sends whatever it is
   * worked out in back to slow code for a while, and in `write`, for a hundred bodies, that was a peak of 20 KB a frame.
   */
  private fall(e: number, row: number) {
    if (!this.bodies.pose(e, Corpse.t[e]!)) return;
    const { data } = this, how = this.bodies.out, o = row * WIDTH * 4, s = Model.scale[e]!, sn = Math.sin(how[3]!), cs = Math.cos(how[3]!), a = data[o]!, b = data[o + 2]!;
    data[o] = data[o + 10] = a * cs - b * sn; data[o + 2] = b * cs + a * sn; data[o + 8] = -data[o + 2]!;
    data[o + 7] = data[o + 7]! + how[0]!; data[o + 1] = data[o + 1]! + how[1]! * s; data[o + 9] = data[o + 9]! + how[2]! * s;
    data[o + 13] = Math.max(data[o + 13]!, how[5]!); data[o + 18] = Math.max(data[o + 18]!, how[4]! * BLACK);
  }
  /** The dark each of them stands in: for the floor to read. */
  readonly feet = new Feet();
  /** For `sample`: the time in the clip, and how much of it (under 1 mixes it over what is there). Two fractions for each of the hundred, handed over in place. */
  private readonly pose = new Float64Array(2);
  /** Writes a clip's pose into a row. `k` < 1 mixes it over what is there. */
  private sample(c: BakedClip, loop: number, bones: number, o: number) {
    const k = this.pose[1]!; let t = this.pose[0]!;
    if (loop) { t %= c.seconds; if (t < 0) t += c.seconds; } else if (t < 0) t = 0; else if (t > c.seconds) t = c.seconds;
    const f = (t / c.seconds) * (c.frames - 1), f0 = Math.min(c.frames - 1, f | 0), f1 = Math.min(c.frames - 1, f0 + 1), a = f - f0, n = bones * 12, A = f0 * n, B = f1 * n, d = c.data, out = this.data;
    if (k >= 1) for (let i = 0; i < n; i++) { const p = d[A + i]!; out[o + i] = p + (d[B + i]! - p) * a; }
    else for (let i = 0; i < n; i++) { const p = d[A + i]!, q = p + (d[B + i]! - p) * a, was = out[o + i]!; out[o + i] = was + (q - was) * k; }
  }

  /**
   * World position of a named bone as drawn this frame (`weapon`, `lantern`, `flame`, `head`, ...),
   * plus an offset in bind space. Returns false when the character is not on screen or has no such bone.
   */
  socket(e: number, bone: string, out: Float32Array, ox = 0, oy = 0, oz = 0): boolean {
    const row = this.rowOf[e]!;
    if (row < 0) {
      // Just outside the picture nobody is drawn, but the light of his wick still falls into it.
      if (bone !== 'flame' || Model.hidden[e] || !this.rigs[Model.id[e]!]?.socket.has(bone)) return false;
      out[0] = Transform.x[e]!; out[1] = Transform.y[e]! + this.rigs[Model.id[e]!]!.height * Model.scale[e]!; out[2] = Transform.z[e]!; return true;
    }
    const s = this.rigs[Model.id[e]!]!.socket.get(bone);
    if (!s) return false;
    const d = this.data, o = row * WIDTH * 4, b = o + (HEAD + s.bone * 3) * 4, x = s.x + ox, y = s.y + oy, z = s.z + oz;
    const px = d[b]! * x + d[b + 1]! * y + d[b + 2]! * z + d[b + 3]!, py = d[b + 4]! * x + d[b + 5]! * y + d[b + 6]! * z + d[b + 7]!, pz = d[b + 8]! * x + d[b + 9]! * y + d[b + 10]! * z + d[b + 11]!;
    out[0] = d[o]! * px + d[o + 1]! * py + d[o + 2]! * pz + d[o + 3]!;
    out[1] = d[o + 4]! * px + d[o + 5]! * py + d[o + 6]! * pz + d[o + 7]!;
    out[2] = d[o + 8]! * px + d[o + 9]! * py + d[o + 10]! * pz + d[o + 11]!;
    return true;
  }
  onScreen(e: number) { return this.rowOf[e]! >= 0; }
}
