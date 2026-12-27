import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, type Color, Mesh, PlaneGeometry, type MeshBasicNodeMaterial, type MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { Fn, bool, int, cameraViewMatrix, cross, dFdx, dFdy, dot, float, interleavedGradientNoise, length, max, min, mix, normalView, output, positionLocal, positionView, positionWorld, roughness, saturate, screenCoordinate, select, sin, smoothstep, sqrt, texture, uniform, attribute, uv, varying, vec2, vec3, vec4 } from './tsl.ts';
import { TURN } from './temporal.ts';
import type { Feet } from './feet.ts';
import { LEAFY, leafOf, sprays } from './spray.ts';
import { KNITTED, STRAWY, bristleOf, cordOf } from './knit.ts';
import { undercroft, undercroftMaterial } from './undercroft.ts';
import type { Game } from '../game/game.ts';
import { JobId } from '../game/data/jobs.ts';
import { AreaId } from '../game/ids.ts';
import { wicks } from '../game/enemies/dark.ts';
import { PEAL } from '../game/data/windows.ts';
import { hall as evening, hallRoomAt } from '../game/notice/hall.ts';
import { HallRoom } from '../world/hallnet.ts';
import type { DungeonData, LightSpec } from '../world/types.ts';
import { damp, lerp } from '../core/math.ts';
import { Transform } from '../game/components.ts';
import { LightFlag } from './lights.ts';
import { allTriangles, lightTriangles, solid } from './cheap.ts';
import { coated } from './shine.ts';
import { loadKit, STILL, type KitPiece } from './kit.ts';
import { loadSurfaces, type Surfaces } from './surfaces.ts';
import type { Presenter, View } from './view.ts';
import type { Quality } from './quality.ts';
import type { Sky } from './sky.ts';
import type { Flames } from './flames.ts';
import { Crop } from './crop.ts';
import { FieldFloor } from './fieldfloor.ts';
import { isTilled } from '../world/tillage.ts';
import { onTheHill } from '../world/paving_jobs.ts';
import { LINE } from './ground.ts';
import { RIVER } from '../world/kit.ts';
import { HallFloor } from './hallfloor.ts';
import { SchoolFloor } from './schoolfloor.ts';
import { HouseFloor, lightHouse, panes, standingAtHome } from './housefloor.ts';
import { isPaved, paveAll } from '../world/paving.ts';
import { lightened } from './lighter.ts';
import { TILLED_HERE, YardView, yardCame } from './yard.ts';
import { paveHouse } from '../world/paving_house.ts';
import { pavingCame, pavingThrough, takePaving } from '../world/paved.ts';
import { clutter } from '../world/clutter.ts';
import { weirClutter } from '../world/clutter_weir.ts';
import { jobClutter } from '../world/clutter_jobs.ts';
import { Winter, drift, glint, trodden } from './snow.ts';
import { finer } from './finer.ts';
import { Snowground, loadSnowGround } from './snowground.ts';
import { shades } from './shades.ts';
import { UNDER, isWhite, takeWhite, whiteCame } from '../world/paving_snow.ts';
import { SWAYS } from './pipeline.ts';
import { Water } from './water.ts';
import { Turned } from './post/turned.ts';
import { WET, WeatherAir } from './weather.ts';
import { sky as air, tonight } from '../game/weather.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** All placed copies of one kit piece. Only the ones near the camera are copied into the draw. */
interface Batch { name: string; /** how far outside the picture its middle can be while some of it is still in */ margin: number; piece: KitPiece; mesh: InstancedMesh; count: number; matrices: Float32Array; x: Float32Array; z: Float32Array; y: Float32Array; shown: Float32Array; /** 1 where the piece can stand in the way of the moon */ casts: Uint8Array; /** the same under the moon and under the morning's sun (dawn.ts); `casts` is one of the two */ byMoon: Uint8Array; bySun: Uint8Array; casters: number; /** per piece: how brightly its own fire burns, and how high it sits */ burns: Float32Array; burn: InstancedBufferAttribute }
interface Wick { x: number; y: number; z: number; size: number; seed: number; lamp: number; batch: Batch; slot: number; /** burns once this many lamps are lit */ after: number; /** the one that goes out at the end */ great: boolean; /** which of the small lights of the lane it is, or -1 */ small: number; /** the vigil lamp of the hall it burns in, or -1 */ hall: number; /** on the Night of the Notice its room there, else -1 */ room: number }

/**
 * The generator says how bright its lights are next to each other; this is how bright that is, and how
 * wide the light starts (LightGrid.soft).
 */
const LIGHT_LOOK: Record<LightSpec['kind'], readonly [gain: number, soft: number]> = { torch: [13, 0.8], candle: [7, 0.5], brazier: [14, 2], lamp: [15, 3], vat: [9, 0.8], cold: [2.6, 3] };
/** What a vat of molten wax throws into the hall it is the one great light of (hallfloor.ts), in place of the common gain. */
const BLAZE = [30, 25, 19] as const;
const CANDLES = /^(candle|heap|skirt|hoop|cap_wax|memorial)/;
/** At the Ferry School lamps burn in the afternoon, and have to be seen all the same. */
const BY_DAY_TOO = 1.75;
/** A wick on the shelf of the hearth. */
const CANDLE = 0.15;
/** What cloth was dipped in: madder, bottle green, indigo, mustard, plum, bleached linen, charcoal. Kit pieces name one in the fraction of their layer number (layer + n / 16). */
const DYES: readonly (readonly [number, number, number])[] = [[0.95, 0.17, 0.14], [0.27, 0.50, 0.32], [0.24, 0.36, 0.74], [1.25, 0.76, 0.24], [0.60, 0.26, 0.46], [1.35, 1.32, 1.25], [0.26, 0.25, 0.28]];
/** How much taller and brighter every small flame of a hall burns once its lamp has caught. */
const STANDS_UP = 0.55;
/** What a vigil lamp is worth on top of the sun. */
const BY_DAY = 0.62;
/** How high a pillar stays when it stands between the camera and her, metres. The same number as STUMP in tools/art/kit_masonry.py. */
const STUMP = 1.45;
/** Pieces that go that way. In the abbey's own nights only: there they have the rubble in them. */
const PILLAR = /^pillar(_broken)?$/;
/** How much of what falls on a square metre of floor comes back up from it. */
const BOUNCE = 0.045;
/** Black iron as it comes from the forge gives back a fifth of the light, not the fourteenth it is painted with. */
const IRON = 1.7;
/** Sky.night while the candle burns. */
const NIGHT = 1.8;
/** The walls of the school: its light comes in through their windows (dawn_school.ts), so they stand in its way nowhere. */
const SCHOOL_WALL = /^(lime_wall|window_wall|shed_wall|doorway|corner_post|stub_post|low_wall)/;
/** Flat on the ground, drawn after everything that may hide it, and never dissolved. */
const FLOOR = /^(floor|tread|house_floor|house_ragrug|rug|deck|cobble|shingle|bed|stubble|track|thresh|board|sett|stage|snowbed|lane_[ab]|yard|ice_|brook|snowfield)/;
/** What the Long Field's own ground (fieldfloor.ts) takes the place of. */
const TILLED = /^(stubble|track|thresh)/;
const FLAME_SIZE: Record<string, number> = { brazier: 0.8, vigil_lamp: 0.95, wall_torch: 0.6, great_candle: 2.3, candelabrum: 0.24, vat: 0.3, hearth: 0.68, dipping_pot: 0.26, hanging_lamp: 0.17, ferry_lantern: 0.2, wall_lantern: 0.18, gateway: 0.2, stake_lantern: 0.2, wall_lamp: 0.19, gateposts: 0.2, doorway: 0.2, stove: 0.34, deck_lantern: 0.2, hook_lamp: 0.19, lamp_post: 0.5, snow_lantern: 0.21, eave_lamp: 0.2, lane_arch: 0.21, forge: 0.42, last_lamp: 0.26 };
const BROAD: Record<string, number> = { great_wheel: 9, far_bank: 16, far_bank_b: 11, landing_stage: 7, snowfield: 12, last_house: 8, far_cottage: 6 };
/** What lets one through: the abbey's grilles go up, Hester's sluices go down into the river. Metres. */
const GATE_WAY: Record<string, number> = { gate: 3.55, sluice_gate: -2.75 };
/** The gates of the Field, the school and the Round swing on their left post instead: where that is from their middle, and how far they open, away from whoever comes. */
const SWINGS = /^(field|school|snow)_gate$/, HINGE = [-1.95, -0.2] as const, OPENS = 1.72;
/** A high wind at the Weir; and how far the wind of a night leans a flame, in shares of its height. */
const blowing = () => tonight.area === AreaId.Weir && tonight.id === 2, leans = () => (blowing() ? 0.75 : tonight.area === AreaId.Snow && tonight.id === 1 ? 0.6 : 0);
/** Reeds, bent over from the foot up. `positionLocal` has been put in its place by then. */
const UPRIGHT = 0.62, blows = (x: N, z: N, t: N): N => { const gust: N = sin(x.mul(0.5).add(z.mul(0.32)).sub(t.mul(2.3))).mul(0.5).add(0.5); return gust.mul(gust).mul(0.55).add(0.16).add(sin(t.mul(7).add(x.mul(3.1)).add(z.mul(2.3))).mul(0.05)); };
const blownAbout = (t: N): N => Fn(() => {
  const p: N = positionLocal.toVar(), up: N = saturate(p.y.sub(RIVER).mul(UPRIGHT)), over: N = up.mul(up).mul(blows(p.x, p.z, t));
  return vec3(p.x.add(over.mul(0.84)), p.y.sub(over.mul(over).mul(0.45)), p.z.add(over.mul(0.54)));
})();
/** How fast a mill wheel turns by itself, and once she has let it go, in radians a second. */
const MILL = 0.16, LET_GO = 0.75;
/** Tobit's clock: what o'clock it is when she goes out, seconds there and back, and how far the pendulum goes. */
const CLOCK_FROM = 9, BEAT = 1.7, SWING = 0.13;
/** The tongues of a fire that is more than one wick: offset across and towards the camera, drop and size as shares of the flame's size. */
const ONE = [0, 0, 0, 1] as const, FIRE = [0, 0, 0.02, 1, 0.13, 0.08, 0.05, 0.58, -0.12, 0.09, 0.04, 0.74, 0.04, 0.2, 0.1, 0.42] as const, PAIR = [0, 0, 0, 1, 0.07, 0.05, 0.02, 0.62, -0.08, 0.04, 0.02, 0.55] as const;
const TONGUES: Record<string, readonly number[]> = { brazier: FIRE, great_candle: PAIR, vigil_lamp: PAIR, hearth: FIRE, lamp_post: PAIR, forge: FIRE };
/** Seconds from the end until somebody lights the first window over there, from one to the next, and how much longer the last one takes. */
const WINDOWS = { first: PEAL.from, each: PEAL.every, last: PEAL.last - PEAL.every } as const;
/** The warm light that falls out of an open door, and how fast the door opens. */
const LATE = -0.78; // it waits 0.7 s, for the lamp to have its moment and for the line of light in fx/house.ts
const DOOR_LIGHT = [15, 7.4, 2.7] as const;

/** Where something stands about a metre high in the halls of the wax makers, as circles: x, z, radius. For shadows only. */
function standing(d: DungeonData): Float32Array {
  const out: number[] = [], P = d.pieces;
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!, k = P.scale[i] || 1, c = Math.cos(P.rot[i]!), s = Math.sin(P.rot[i]!);
    if (P.y[i]! > 0.1 || P.y[i]! < -0.1) continue;
    if (n === 'mould_rack' || n === 'table') for (const u of [-0.5, 0, 0.5]) out.push(x + c * u * k, z - s * u * k, 0.24 * k); else if (n === 'crate' || n === 'chest') out.push(x, z, 0.42 * k); else if (n === 'barrel') out.push(x, z, 0.33 * k); else if (n === 'lectern') out.push(x, z, 0.2 * k); else if (n === 'vat') out.push(x, z, 0.82);
    else if (n === 'form_desk') for (const u of [-0.5, 0, 0.5]) out.push(x + c * u * k, z - s * u * k, 0.2); else if (n === 'stove') out.push(x, z, 0.42); else if (n === 'cupboard' || n === 'high_desk') out.push(x, z, 0.45);
  }
  return new Float32Array(out);
}

/** What the Late House has a better one of than the place it lies beside (tools/art/kit_joiner.py). The plan says bench and barrel as everywhere; in that one room these are drawn. */
const AT_HOME: Readonly<Record<string, string>> = { bench: 'inn_bench', barrel: 'inn_barrel', crate: 'inn_crate', lectern: 'inn_register', candles_a: 'candles_b' };
function atHome({ pieces: P, pieceNames }: Pick<DungeonData, 'pieces' | 'pieceNames'>, d: DungeonData): { names: string[]; piece: ArrayLike<number> } {
  const r = d.home && !d.notice ? d.rooms[d.home.room] : undefined; if (!r) return { names: pieceNames, piece: P.piece };
  const names = [...pieceNames], piece = Uint16Array.from(P.piece);
  for (let i = 0; i < P.count; i++) { const own = AT_HOME[pieceNames[piece[i]!]!]; if (!own || P.x[i]! < r.x || P.z[i]! < r.z || P.x[i]! > r.x + r.w || P.z[i]! > r.z + r.d) continue; let at = names.indexOf(own); if (at < 0) at = names.push(own) - 1; piece[i] = at; }
  return { names, piece };
}

export class Dungeon implements Presenter {
  readonly name = 'dungeon';
  private batches: Batch[] = [];
  /** The halls' own floors (hallfloor.ts), on a common night in the abbey. */
  private floor: HallFloor | SchoolFloor | null = null;
  /** The Late House's (housefloor.ts), on every night that has one. */
  private boards: HouseFloor | null = null;
  /** What lies round it (yard.ts). */ private yard: YardView | null = null;
  /** The pictures of the Round's ground (snowground.ts). */ private white: Texture | null = null; /** Its houses, for their shadows. */ private houses: Mesh | null = null;
  private wicks: Wick[] = [];
  /** Per wick what `Flames.put` reads: x, y, z, size, seed, brightness. */
  private wickData = new Float32Array(0);
  private readonly gateLift: number[] = [];
  /** The blocks of the Quarry: which pieces make up each, and how high it was drawn last (level.stones). */
  private stoneSlots: { batch: Batch; slot: number; stone: number; y: number }[] = []; private readonly stoneUp = new Float32Array(16);
  private gateSlots: { batch: Batch; slot: number; gate: number; y: number; way: number; /** where it stands and how it is turned, for one that swings */ x: number; z: number; rot: number }[] = [];
  private chestSlots: { batch: Batch; slot: number; chest: number; open: boolean }[] = [];
  private lampLights: { id: number; lamp: number }[] = [];
  /** Whatever else burns in the hall of a lamp: it stands up when that catches. */
  private readonly hallLights: { id: number; lamp: number }[] = [];
  /** The small lights of the lane, which somebody may put out: how far up each one is. */
  private readonly smallLights: { id: number; up: number }[] = [];
  private lampLevel: number[] = [];
  /** The lights of the Night of the Notice, which go down with their rooms. */
  private readonly eveningLights: { id: number; room: number }[] = [];
  private readonly ownLights: number[] = [];
  /** What the pools of moonlight and sunlight on the floor throw back, and by which of the two the shadows were last chosen. */
  private readonly poolLights: { id: number; sun: number; share: number }[] = []; private underSun = false;
  private readonly doorLights: { id: number; after: number }[] = [];
  /** The doors to the Late House: the pane that glows, its light, and how far each is open. */
  private readonly homeDoors: { batch: Batch; slot: number; lamp: number; light: number; open: number }[] = [];
  private water: Water | null = null;
  private crop: Crop | null = null;
  /** The Long Field's ground, stubble and grass, in place of its floor pieces. */ private land: FieldFloor | null = null;
  /** The Round: how deep the snow lies, and what is coming down. */ private readonly winter: Winter | null; /** What tonight's weather has in the air. */ private readonly weather: WeatherAir;
  /** Reeds in a high wind. */ private readonly reeds: MeshStandardNodeMaterial | null; /** What grows in the Long Field and what bristles there, and the nets of the Weir: cards that the shader cuts (spray.ts, knit.ts). */ private readonly leafy: MeshStandardNodeMaterial | null;
  /** The mill wheels: which batch, how far round, and how fast. */
  private wheels: Batch | null = null; /** What moves by itself, once more for its way since the last picture: gates, rising stones, and the wheels. */ private ways: { batch: Batch; turned: Turned; slots: number[] }[] = []; private wheelWay: Turned | null = null; private readonly turned = new Float64Array(2);
  /** Tobit's clock at the Late House: its two hands, its pendulum, and how long that has been swinging. */
  private hands: Batch | null = null; private pendulum: Batch | null = null; private beat = 0;
  /** The other bank of the school's river: its windows, which come on one after the other when everything is over, and for how long it has been. */
  private across: Batch | null = null; private over = 0;
  /** What she dropped, where she dropped it. */
  private bundle: Batch | null = null; private bundleX = NaN; private bundleZ = NaN;
  private great = 1; private greatLight = -1;
  /** Where the great candle stands (x, z), and how brightly it burns. */
  private readonly greatAt = uniform(new Vector3(-99, -99, 1)) as N;
  private lastX = 1e9; private lastZ = 1e9;
  private dirty = true;
  private readonly material: MeshStandardNodeMaterial;
  /** The same for the floor, which never dissolves: without holes the card can skip what bodies and walls already hide. */
  private readonly ground: MeshStandardNodeMaterial;
  private deep: Mesh | null = null; private below: MeshBasicNodeMaterial | null = null;
  private readonly eye = uniform(new Vector3()) as N;
  /** 1 in the Late House, where nothing tall stands between the camera and her: a lamp half gone would leave its flame in the air. */
  private readonly home = uniform(0) as N;
  /** The dark that bodies stand in. Not in the Field: the sun does that there. */
  private readonly feet: Feet | null;
  private readonly surfaces: Surfaces;
  private readonly renderer: View['renderer'];
  private readonly kit: (name: string) => KitPiece;
  private readonly sky: Sky;
  private readonly area: number;
  private readonly flames: Flames;
  visible = 0;
  readonly usesStandIns: boolean;

  static async load(v: View, sky: Sky, flames: Flames, area = 0, mended = false) {
    const [surfaces, kit, , white] = await Promise.all([loadSurfaces(v.renderer, v.quality.anisotropy, area), loadKit(v.quality.lightModels, area, mended), (v.quality.lightModels && area === AreaId.Abbey ? pavingThrough(lightened) : pavingCame()).then(whiteCame), area === AreaId.Snow ? loadSnowGround(v.renderer, v.quality.anisotropy) : null, yardCame()]);
    const d = new Dungeon(v, sky, flames, surfaces, kit, area); d.white = white; return d;
  }
  private constructor(v: View, sky: Sky, flames: Flames, surfaces: Surfaces, kit: (n: string) => KitPiece, area: number) {
    this.area = area; this.sky = sky; this.flames = flames; this.surfaces = surfaces; this.kit = kit; this.renderer = v.renderer;
    this.usesStandIns = surfaces.generated; this.winter = area === AreaId.Snow ? new Winter(v) : null; this.weather = new WeatherAir(v, sky);
    this.material = this.makeMaterial(v.quality, false, v.time); this.feet = area === AreaId.Field ? null : v.crowd.feet; this.ground = this.makeMaterial(v.quality, true, v.time); this.reeds = blowing() ? this.makeMaterial(v.quality, false, v.time) : null; if (this.reeds) this.windIn(v, this.reeds); this.leafy = area === AreaId.Field || area === AreaId.Weir || area === AreaId.Snow ? this.makeMaterial(v.quality, false, v.time, true) : null;
  }
  /** What the door did not wait for: the stone's normals and roughness as a picture shows them, and the Round's snow; and later the finest of the stone's colours (surfaces.ts). */
  settle(): Promise<void> { return (this.settling ??= Promise.all([this.surfaces.settle(), this.white ? finer(this.renderer, this.white, 'tex/snow_ground') : null]).then(() => {})); }
  private settling: Promise<void> | null = null;
  tint(when: () => Promise<void>): Promise<void> { return this.surfaces.tint(when); }
  /** Brings the finest level of the stone; with `ifSeen` only when this picture could show it, which is asked again whenever somebody comes nearer. */
  sharpen(ifSeen = false): Promise<void> {
    if (!ifSeen || this.shows) return this.surfaces.sharpen();
    const look = setInterval(() => { if (this.shows) { clearInterval(look); void this.surfaces.sharpen(); } }, 600);
    return Promise.resolve();
  }
  /** Whether the finest level would show in the last picture. */
  private shows = false;
  /** Floor at the lower edge of the picture lies this much nearer than what the camera looks at. */
  private static readonly NEARER = 0.82;
  get textures() { return [...(this.leafy && this.area !== AreaId.Weir ? [sprays()] : []), this.surfaces.albedo, this.surfaces.normal, this.surfaces.orm, ...(this.floor ? [this.floor.sheet, this.floor.near] : []), ...(this.boards ? [this.boards.sheet] : []), ...(this.yard ? this.yard.textures : []), ...(this.water ? this.water.textures : []), ...(this.crop ? this.crop.textures : []), ...(this.land ? [this.land.sheet] : []), ...(this.winter ? [this.winter.tex, ...(this.winter.ground?.textures ?? [])] : []), ...(this.weather.wet ? [this.weather.cover] : []), ...(this.feet ? [this.feet.tex] : [])]; }

  private makeMaterial(quality: Quality, floor: boolean, time: N, leafy = false): MeshStandardNodeMaterial {
    const m = solid(quality), { detail } = quality; m.name = floor ? 'kit floor' : leafy ? 'kit leaves and nets' : 'kit';
    const { albedo, normal, orm, soft } = this.surfaces;
    const st: N = uv(), extra: N = attribute('uv1', 'vec2'), paint: N = attribute('color', 'vec4');
    const layer: N = extra.x.add(0.5).floor().toInt();
    const from = (t: unknown, p: N = st): N => t === albedo ? texture(t, p).depth(layer) : texture(t, p).depth(layer).bias(soft);
    // Which dye is settled per corner, so the pixels only multiply.
    const dyed: N = varying(Fn(() => {
      const n: N = extra.x.sub(extra.x.add(0.5).floor()).mul(16).add(0.5).floor().toVar(), c: N = vec3(1).toVar();
      DYES.forEach((d, i) => { c.assign(select(n.equal(i + 1), vec3(...d), c)); });
      return c;
    })(), 'vDye');
    const rough: N = from(orm).toVar(), been: N = floor ? this.sky.ground(positionWorld).toVar() : null, lies: N = floor && this.winter ? this.winter.depth(positionWorld, rough.r.sub(0.5).mul(0.3)).toVar() : null, white: N = lies ? saturate(extra.x.sub(8).abs().mul(4).oneMinus()).toVar() : null, lane: N = lies ? saturate(extra.x.sub(10).abs().mul(4).oneMinus()).toVar() : null, base: N = lies ? trodden(from(albedo).rgb.mul(dyed), rough.r.sub(0.5).mul(0.3), lies, smoothstep(0.2, 0.8, been.x).mul(0.8), white, lane) : floor ? this.earth(from(albedo).rgb.mul(dyed), rough, been) : from(albedo).rgb.mul(dyed);
    // Broad stains break up the repeat of the tiles, and drag damp and soot across several of them.
    const p: N = positionWorld;
    const stain: N = saturate(sin(p.x.mul(0.61).add(sin(p.z.mul(0.43)).mul(1.7))).mul(sin(p.z.mul(0.53).add(sin(p.x.mul(0.37).add(p.y)).mul(1.9)))).mul(0.5).add(0.5)).toVar();
    const soot: N = saturate(paint.b), wear: N = saturate(paint.g);
    const wax: N = (this.area === AreaId.Abbey ? max(saturate(extra.x.sub(4).abs().mul(4).oneMinus()), saturate(extra.x.sub(10).abs().mul(4).oneMinus())) : saturate(extra.x.sub(4).abs().mul(4).oneMinus())).toVar();
    const tone: N = mix(float(0.62), float(1.12), stain).mul(paint.a.mul(0.3).add(0.85));
    // Whatever stands between the camera and the Mourner dissolves around them, and darkens as it goes,
    // so its grain sinks into the night instead of sparkling.
    // A pillar goes in one piece, down to a stump with its rubble in it (tools/art/kit_masonry.py, heart): the whole of what is over STUMP, by where the pillar stands and not by which pixel it is.
    const column: N = floor ? null : varying(attribute('burn', 'vec2').y.lessThan(-0.5).select(float(1), float(0)), 'vColumn');
    const gone: N = floor ? float(0) : Fn(() => {
      const off: N = p.xz.sub(this.eye.xz).toVar(), ahead: N = off.x.add(off.y).mul(Math.SQRT1_2), aside: N = off.x.sub(off.y).mul(Math.SQRT1_2).abs();
      const low: N = sin(p.x.mul(9.7).add(p.z.mul(4.1))).mul(sin(p.z.mul(11.3).sub(p.x.mul(3.7)))).mul(0.03).add(STUMP - 0.02), over: N = p.y.greaterThan(low).select(float(1), float(0));
      const cutOff: N = over.mul(smoothstep(0.0, 0.7, ahead)).mul(smoothstep(4.4, 5.4, ahead).oneMinus()).mul(smoothstep(1.7, 2.6, aside).oneMinus()).toVar();
      const f: N = cameraViewMatrix.mul(vec4(this.eye, 1)).xyz;
      // On the camera's side of the Mourner, along the floor: what is behind them hides nothing.
      const nearer: N = smoothstep(0.2, 1.5, p.x.sub(this.eye.x).add(p.z.sub(this.eye.z)).mul(Math.SQRT1_2)).mul(smoothstep(0.6, 1.5, p.y));
      // A wide feather with an uneven rim, so it never reads as a circle; the foot of a wall always stays.
      const rim: N = sin(p.x.mul(2.3).add(p.y.mul(1.9))).mul(sin(p.z.mul(2.1).sub(p.y.mul(1.3)))).mul(0.3);
      const near: N = nearer.mul(smoothstep(0.9, 2.9, length(positionView.xy.sub(f.xy).mul(vec2(1, 0.85))).add(rim)).oneMinus());
      return select(column.greaterThan(0.5), cutOff, near).mul(this.home.oneMinus());
    })().toVar();
    // Most of it out of the light that comes from everywhere, a little out of all the rest.
    const stood: N = floor && this.feet ? this.feet.open(p).toVar() : float(1);
    // Rain on it: darker, and it shines, where the rain gets to.
    const wet: N = floor && this.weather.wet ? this.weather.reaches(p).toVar() : null;
    const dim: N = gone.mul(0.8).oneMinus(), fire: N = attribute('burn', 'vec2'), burn: N = vec2(max(fire.x, 0), fire.y), iron: N = saturate(extra.x.sub(5).abs().mul(4).oneMinus());
    m.colorNode = base.mul(iron.mul(IRON).add(1)).mul(tone).mul(wear.mul(0.9).add(1)).mul(soot.mul(0.62).oneMinus()).mul(dim).mul(stood.mul(0.6).add(0.4));
    m.roughnessNode = mix(rough.g.mul(mix(float(0.62), float(1.08), stain)).sub(wear.mul(0.18)).add(soot.mul(0.25)), rough.g.mul(0.5).add(0.16), floor && this.area === AreaId.Abbey ? this.poured(rough, been) : wax).clamp(0.1, 1);
    if (wet) { m.colorNode = (m.colorNode as N).mul(wet.mul(WET.dark).oneMinus()); m.roughnessNode = (m.roughnessNode as N).mul(wet.mul(smoothstep(0.2, 0.75, stain).mul(0.6).add(0.4)).mul(WET.smooth).oneMinus()).clamp(0.12, 1); }
    // Metal is told by the eight layers that all places share. In a place's own the third number is how high the relief stands, and planks and river stone are none.
    m.metalnessNode = rough.b.mul(saturate(extra.x.sub(7.5).mul(4)).oneMinus()).mul(soot.mul(0.5).oneMinus());
    m.aoNode = min(rough.r, paint.r).mul(stood);
    if (floor && this.area !== AreaId.Field && this.area !== AreaId.Snow) m.userData['coat'] = coated(roughness);
    // Molten wax: a skin that has begun to set lies on it in rafts, and between them it is white hot. It turns slowly in its kettle.
    const hot: N = this.area === AreaId.Abbey ? saturate(extra.x.sub(10).abs().mul(4).oneMinus()).mul(smoothstep(0.35, 0.8, extra.y)).toVar() : null; let melt: N = null;
    if (hot) {
      const at: N = p.xz.mul(0.62).add(vec2(time.mul(0.011), time.mul(-0.008))), far: N = p.xz.mul(1.7).add(vec2(time.mul(-0.02), time.mul(0.013))), a: N = texture(orm, at).depth(int(10)).bias(soft).b, b: N = texture(orm, far).depth(int(10)).bias(soft).b;
      const seam: N = smoothstep(0.27, 0.53, a.mul(0.68).add(b.mul(0.32))).oneMinus().toVar();
      melt = hot.mul(mix(vec3(0.20, 0.022, 0.0015), vec3(1.22, 0.31, 0.026), seam));
      m.colorNode = mix(m.colorNode as N, (m.colorNode as N).mul(0.07), saturate(extra.y.mul(1.4).sub(0.3))) as N;
    }
    m.emissiveNode = vec3(1, 0.42, 0.12).mul(extra.y).mul(burn.x).mul(hot ? hot.oneMinus() : 1).mul(sin(p.x.mul(9).add(p.z.mul(7))).mul(0.15).add(0.9)).mul(1.1).add(melt ? melt.mul(burn.x) : 0)
      // Iron that carries a flame is lit by it from close by, closer than any light of the grid.
      .add(vec3(1, 0.44, 0.13).mul(iron).mul(base.mul(1.4).add(0.02)).mul(burn.x).mul(float(0.55).div(burn.y.sub(p.y).mul(1.7).pow2().add(1))).mul(dim))
      // The panes of the Late House: night, with rain running down it, or snow going by. Below zero says window.
      .add(vec3(0.075, 0.16, 0.38).mul(iron).mul(max(fire.x.negate(), 0)).mul(this.area === AreaId.Snow ? this.flakes(p, time).add(paint.a.mul(0.6)).add(0.5) : sin(p.y.mul(21).add(time.mul(5)).add(sin(p.x.add(p.z).mul(29)).mul(3))).mul(0.22).add(paint.a.mul(0.6)).add(0.5)))
      // The great candle's own flame shines down through it.
      .add(vec3(0.85, 0.30, 0.03).mul(wax).mul(smoothstep(0.2, 6.6, p.y).mul(smoothstep(0.4, 4.5, p.y))).mul(base.g.mul(1.6).add(0.35)).mul(saturate(float(2.6).sub(length(p.xz.sub(this.greatAt.xy))))).mul(this.greatAt.z));
    m.normalNode = Fn(() => {
      const t: N = from(normal).xyz.mul(2).sub(1).toVar();
      if (detail) { const d: N = from(normal, st.mul(3.7)).xyz.mul(2).sub(1); t.xy.addAssign(d.xy.mul(0.35)); }
      t.xy.mulAssign(wax.mul(0.3).oneMinus());
      const n: N = normalView.toVar(), q0: N = dFdx(positionView).toVar(), q1: N = dFdy(positionView).toVar(), s0: N = dFdx(st).toVar(), s1: N = dFdy(st).toVar();
      const a: N = cross(q1, n).toVar(), b: N = cross(n, q0).toVar();
      const T: N = a.mul(s0.x).add(b.mul(s1.x)).toVar(), B: N = a.mul(s0.y).add(b.mul(s1.y)).toVar();
      const det: N = max(dot(T, T), dot(B, B)), k: N = select(det.greaterThan(1e-20), float(1).div(sqrt(max(det, 1e-20))), float(0));
      const r: N = T.mul(t.x.mul(k)).add(B.mul(t.y.mul(k))).add(n.mul(max(t.z, 0.05))).toVar();
      // Where it has been trodden the light finds an edge on both sides.
      if (lies) r.addAssign(cameraViewMatrix.mul(vec4(lies.y.negate(), 0, lies.z.negate(), 0)).xyz.mul(white.add(lane)).mul(0.85));
      if (lies && detail) { const w: N = drift(p.xz).mul(this.fresh(lies, white, lane)).toVar(); r.addAssign(cameraViewMatrix.mul(vec4(w.x, 0, w.y, 0)).xyz); }
      return r.div(max(length(r), 1e-5));
    })();
    if (lies && detail) m.outputNode = Fn(() => vec4(output.rgb.mul(glint(p.xz).mul(this.fresh(lies, white, lane)).mul(smoothstep(0.03, 0.40, output.g)).mul(5).add(1)), 1))();
    // A texel of the stone is smaller than a pixel here and there, and then a highlight is a white dot that jumps from one pixel to the next as the
    // camera moves. Where the surface turns much from pixel to pixel the light is spread over as much more of it (Kaplanyan and Hill's rule for it).
    if (detail && this.area !== AreaId.Field) {
      const turn: N = max(dot(dFdx(normalView), dFdx(normalView)), dot(dFdy(normalView), dFdy(normalView))) as N, r: N = (m.roughnessNode as N).toVar();
      m.roughnessNode = sqrt(sqrt(r.mul(r).mul(r).mul(r).add(min(turn.mul(0.5), 0.12)))).min(1); // shader-ok: a sum of fourth powers and squares
    }
    if (!floor) m.maskNode = interleavedGradientNoise(screenCoordinate.xy.add(TURN)).greaterThanEqual(smoothstep(0.3, 0.7, gone).mul(1.02));
    m.maskShadowNode = bool(true);
    if (leafy) {
      m.shadowSide = DoubleSide; // a card has no thickness
      const was = { mask: m.maskNode as N };
      const lay = (cut: { is: N; colour: N; there: N }) => {
        m.colorNode = mix(m.colorNode as N, cut.colour.mul(soot.mul(0.85).oneMinus()).mul(dim), cut.is) as N; m.roughnessNode = mix(m.roughnessNode as N, float(0.62), cut.is); m.metalnessNode = (m.metalnessNode as N).mul(cut.is.oneMinus()); m.aoNode = mix(m.aoNode as N, paint.r.mul(0.6).add(0.4), cut.is);
        m.normalNode = select(cut.is.greaterThan(0.5), normalView, m.normalNode as N) as N;
      };
      if (this.area === AreaId.Weir) { const net = cordOf(extra.x, st, paint.a, dyed); lay(net); m.maskNode = was.mask.and(net.there); m.maskShadowNode = net.there; }
      else { const leaf = leafOf(extra.x, st, paint.a), straw = bristleOf(extra.x, st, paint.a); lay(leaf); lay(straw); m.maskNode = was.mask.and(leaf.there).and(straw.there); m.maskShadowNode = leaf.there.and(straw.there); }
    }
    return m;
  }

  /** Snow behind the panes of the Late House: big soft flakes, slowly, and frost in the lower corners. */
  private flakes(p: N, t: N): N {
    const u: N = p.x.add(p.z), one = (wide: number, fast: number, sway: number): N => smoothstep(0.55, 0.95, sin(u.mul(wide).add(sin(p.y.mul(3.1).add(t.mul(sway))).mul(1.4))).mul(sin(p.y.mul(wide * 0.9).add(t.mul(fast)).add(sin(u.mul(wide * 0.5)).mul(2.6)))));
    return one(19, 2.6, 0.7).mul(2.6).add(one(33, 2.1, 0.5).mul(1.4)).add(smoothstep(1.25, 1.95, p.y).oneMinus().mul(sin(u.mul(47).add(p.y.mul(31))).mul(0.3).add(0.7)).mul(1.5));
  }
  /** How much of the snow at a point is as it fell, 0..1. */
  private fresh(lies: N, white: N, lane: N): N { return smoothstep(0.45, 0.85, lies.x).mul(saturate(white.add(lane.mul(0.7)))); }

  /** What a floor has been through (ground.ts): the ways people went, what grows along the edges, and in the Field the strips it was cut in. */
  private earth(bare: N, rough: N, s: N): N {
    return Fn(() => {
      const c: N = bare.toVar(), light: N = dot(c, vec3(0.30, 0.55, 0.15)).toVar(), grain: N = rough.r.sub(0.5).mul(0.25);
      const way: N = smoothstep(0.18, 0.75, s.x.add(grain)).toVar(), wild: N = smoothstep(0.30, 0.80, s.y.sub(way.mul(0.5)).add(grain)).toVar();
      if (this.area === AreaId.Field) {
        // Under a red sun only what is very green looks green, and only what is nearly white looks pale.
        c.assign(mix(c, vec3(light), 0.10).mul(mix(vec3(0.92, 0.92, 0.88), vec3(1.72, 1.62, 1.22), smoothstep(0.36, 0.60, s.z.add(grain)))));
        c.assign(mix(c, vec3(0.66, 1.12, 0.20).mul(light.mul(0.92).add(0.012)), wild.mul(0.74)));
        return mix(c, vec3(0.88, 0.72, 0.56).mul(light), way.mul(0.78));
      }
      // Stone and timber: dry and pale where feet went, something damp and green along the foot of the walls.
      c.assign(mix(c, vec3(0.52, 0.80, 0.46).mul(light), wild.mul(this.area === AreaId.Weir ? 0.55 : 0.34)));
      c.mulAssign(way.mul(0.26).add(0.94));
      if (this.area !== AreaId.Abbey) return c;
      // Wax that ran out over the flags and set there (ground.ts): thick in the middle, a rim where it stopped, and dulled where they walk through it.
      const wax: N = this.poured(rough, s).toVar(), rim: N = smoothstep(0.50, 0.62, s.z).oneMinus().mul(wax);
      return mix(c, mix(vec3(0.36, 0.255, 0.14), vec3(0.50, 0.39, 0.24), rim).mul(rough.r.mul(0.5).add(0.5)).mul(light.mul(2.2).add(0.72)).mul(way.mul(0.45).oneMinus()), wax.mul(0.9));
    })().toVar();
  }
  private poured(rough: N, s: N): N {
    const p: N = positionWorld.xz, q: N = this.sky.page, on: N = p.x.greaterThan(q.x).and(p.y.greaterThan(q.y)).and(p.x.lessThan(q.z)).and(p.y.lessThan(q.w));
    // Names in a running hand, a line to each: up and down strokes that never settle, a gap after every word.
    const u: N = mix(p.x, p.y, this.sky.across), v: N = mix(p.y, p.x, this.sky.across).mul(1 / LINE), line: N = v.floor(), f: N = v.sub(line);
    const hand: N = sin(u.mul(24).add(line.mul(7.3)).add(sin(u.mul(8.3).add(line.mul(3.7))).mul(1.9))).mul(sin(u.mul(9.7).add(line.mul(5.1))).mul(0.075).add(0.125));
    const stroke: N = smoothstep(0.045, 0.10, f.sub(0.5).add(hand).abs()).oneMinus(), word: N = smoothstep(-0.70, -0.58, sin(u.mul(3.1).add(line.mul(11.7)).add(sin(u.mul(1.7).add(line.mul(2.3))).mul(1.4))));
    const worn: N = smoothstep(0.35, 0.60, rough.r.add(sin(p.x.mul(0.9).add(p.y.mul(1.3))).mul(0.12)));
    return select(on, stroke.mul(0.8).mul(word).mul(worn).mul(smoothstep(0.4, 0.6, s.z)), smoothstep(0.34, 0.50, s.z.add(rough.r.sub(0.5).mul(0.15))));
  }

  init(v: View, g: Game) { this.build(v, g.dungeon); this.flood(v, g); }
  reset(v: View, g: Game) { this.build(v, g.dungeon); this.flood(v, g); }
  private flood(v: View, g: Game) {
    this.weather.lay(g.dungeon);
    const tilled = isTilled(g.dungeon, this.area) && !this.surfaces.generated; this.land?.dispose(v); this.land = tilled ? new FieldFloor(v, g.dungeon, this.surfaces, this.sky) : null;
    this.winter?.lay();
    this.water?.dispose(v); this.water = g.dungeon.water ? new Water(v, g, this.sky, g.dungeon) : null; this.crop?.dispose(v); this.crop = g.dungeon.corn ? new Crop(v, g, this.sky, this.kit, this.ground, tilled) : null;
    // The corn hides most of the ground it stands on, so the floor goes to the end again, behind it.
    if (this.crop) { for (const b of this.batches) if (FLOOR.test(b.name)) v.scene.add(b.mesh); this.crop.last(v); this.land?.last(v); } else this.land?.last(v);
  }

  private build(v: View, d: DungeonData) {
    for (const b of this.batches) { v.scene.remove(b.mesh); b.mesh.dispose(); }
    this.batches = []; this.wicks = []; this.gateSlots = []; this.stoneSlots = []; this.stoneUp.fill(0); this.chestSlots = []; this.homeDoors.length = 0; this.lampLights = []; this.smallLights.length = 0; this.hallLights.length = 0; this.dirty = true;
    if (this.floor) { v.scene.remove(this.floor.group); this.floor.dispose(); this.floor = null; }
    const tilled = isTilled(d, this.area) && !this.surfaces.generated, paved = isPaved(d, this.area) && !this.surfaces.generated ? takePaving(d) ?? paveAll(d) : null, more = paved || (tilled || isWhite(d)) && d.job ? (d.job || d.notice ? jobClutter(d) : this.area === AreaId.Weir ? weirClutter(d) : this.area === AreaId.Abbey ? clutter(d) : null) : null;
    if (this.boards) { v.scene.remove(this.boards.mesh); this.boards.dispose(); this.boards = null; }
    const oak = this.surfaces.generated ? null : paveHouse(d); if (oak) this.boards = new HouseFloor(oak, v.quality, this.surfaces, this.feet);
    if (this.yard) { v.scene.remove(this.yard.group); this.yard.dispose(); } this.yard = YardView.of(d, v, this.surfaces, this.area, this.sky.around);
    if (paved) this.floor = new (this.area === AreaId.School ? SchoolFloor : HallFloor)(paved, v.quality, this.surfaces, this.sky, this.feet, this.weather);
    // The Round's is one net over all of it, and what the plan laid there is not drawn.
    const W = this.winter; if (W?.ground) { v.scene.remove(W.ground.mesh); W.ground.dispose(); W.ground = null; } if (this.houses) { v.scene.remove(this.houses); this.houses.geometry.dispose(); this.houses = null; }
    const white = W && this.white && isWhite(d); W?.stood(null); if (white) { const s = takeWhite(d); W.stood(s); W.ground = new Snowground(s, this.white!, v.quality, W, this.feet); }
    const { pieces: P } = more ?? d, { names: pieceNames, piece: kind } = atHome(more ?? d, d), per = pieceNames.map(() => 0), slotOf = new Int32Array(P.count);
    for (let i = 0; i < P.count; i++) slotOf[i] = per[kind[i]!]!++;
    const batchOf: Batch[] = pieceNames.map((name, id) => {
      const n = Math.max(1, per[id]!), piece = this.kit(name), burns = new Float32Array(n * 2), burn = new InstancedBufferAttribute(new Float32Array(n * 2), 2);
      // Hot wax and the like glow by themselves; whatever holds a flame glows only while that burns.
      if (!piece.flames.length) for (let k = 0; k < n; k++) burns[k * 2] = name === 'house_wall_window' ? -1 : 1;
      piece.geometry.setAttribute('burn', burn);
      const mesh = new InstancedMesh(piece.geometry, FLOOR.test(name) ? this.ground : this.reeds && name.startsWith('reeds') ? this.reeds : this.leafy && (this.area === AreaId.Weir ? KNITTED.test(name) : LEAFY.test(name) || STRAWY.test(name)) ? this.leafy : this.material, n);
      mesh.name = `kit ${name}`; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.castShadow = !STILL.test(name) && !(this.area === AreaId.School && SCHOOL_WALL.test(name)); mesh.count = 0; mesh.visible = false;
      return { name, margin: BROAD[name] ?? 5, piece, mesh, count: per[id]!, matrices: new Float32Array(n * 16), x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), shown: new Float32Array(n).fill(1), casts: new Uint8Array(n), byMoon: new Uint8Array(n), bySun: new Uint8Array(n), casters: 0, burns, burn };
    });
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), pos = new Vector3(), s = new Vector3();
    const nearest = (list: { x: number; z: number }[], x: number, z: number, r: number) => { let best = -1, bd = r * r; list.forEach((p, i) => { const k = (p.x - x) ** 2 + (p.z - z) ** 2; if (k < bd) { bd = k; best = i; } }); return best; };
    const lamps = [...d.lamps, ...d.arenaLamps];
    /** Whose hall this is, the way to it counted in. */
    const hallOf = (x: number, z: number) => { for (let k = 0; k < 9; k++) { const at = d.roomOf[Math.floor(z + (k % 3 - 1) * 0.7) * d.w + Math.floor(x + (((k / 3) | 0) - 1) * 0.7)], room = at ? d.rooms[at - 1] : undefined; if (room) return d.lamps.findIndex((l) => l.place === room.place); } return -1; };
    /** On the Night of the Notice: the room of whatever stands there, or against its wall. */
    const roomBy = (x: number, z: number) => { for (let k = 0; k < 9; k++) { const r = hallRoomAt(d, x + (k % 3 - 1) * 0.7, z + (((k / 3) | 0) - 1) * 0.7); if (r >= 0) return r; } return -1; };
    this.eveningLights.length = 0;
    for (let i = 0; i < P.count; i++) {
      const b = batchOf[kind[i]!]!, k = slotOf[i]!, x = P.x[i]!, y = P.y[i]!, z = P.z[i]!, rot = P.rot[i]!, sc = P.scale[i] || 1;
      m.compose(pos.set(x, y, z), q.setFromAxisAngle(up, rot), s.set(sc, sc, sc)).toArray(b.matrices, k * 16);
      b.x[k] = x; b.y[k] = y; b.z[k] = z; if (paved && i < d.pieces.count && paved.some((q) => q.instead[i])) b.shown[k] = 0; if (tilled && TILLED.test(b.name)) b.shown[k] = 0; if (white && UNDER.test(b.name) && !onTheHill(d, y)) b.shown[k] = 0; if (oak && b.name === 'house_floor' || this.yard && TILLED_HERE.test(b.name)) b.shown[k] = 0;
      for (let f = 0; f + 2 < b.piece.flames.length; f += 3) {
        pos.fromArray(b.piece.flames, f).applyMatrix4(m);
        const lamp = b.name === 'vigil_lamp' || b.name === 'brazier' ? nearest(lamps, x, z, 1.2) : -1;
        const door = d.gateBraziers ? nearest(d.gateBraziers, x, z, 1.2) : -1;
        // Nobody has lit these, and only the three braziers by the last door ever will be.
        if (P.lit && P.lit[i] === 0 && lamp < 0 && door < 0) continue;
        const size = (b.name === 'hearth' && b.piece.flames[f + 1]! > 1 ? CANDLE : FLAME_SIZE[b.name] ?? 0.2) * sc, tongues = size < 0.3 ? ONE : TONGUES[b.name] ?? ONE;
        for (let t = 0; t < tongues.length; t += 4) {
          const side = tongues[t]! * size * Math.SQRT1_2, near = tongues[t + 1]! * size * Math.SQRT1_2;
          this.wicks.push({ x: pos.x + side + near, y: pos.y - tongues[t + 2]! * size, z: pos.z - side + near, size: size * tongues[t + 3]!, seed: (x * 12.9898 + z * 78.233 + f + t * 0.37) % 1, lamp, batch: b, slot: k, after: door + 1, great: b.name === 'great_candle' || b.name === 'lamp_post' || b.name === 'last_lamp', small: -1, hall: lamp >= 0 || door >= 0 ? -1 : hallOf(x, z), room: d.notice ? roomBy(x, z) : -1 });
        }
      }
      if (d.job?.id === JobId.Quarry && b.name === 'corner_low') { const stone = nearest(d.gates, x, z, 1.7); if (stone >= 0) this.stoneSlots.push({ batch: b, slot: k, stone, y }); }
      if (GATE_WAY[b.name] !== undefined || SWINGS.test(b.name)) { const gate = nearest(d.gates, x, z, 3); if (gate >= 0) this.gateSlots.push({ batch: b, slot: k, gate, y, way: GATE_WAY[b.name] ?? 0, x, z, rot }); }
      if (b.name === 'door_light' && d.home) { const lamp = nearest(d.home.doors, x, z, 0.5); if (lamp >= 0) { b.shown[k] = 0; b.burns[k * 2] = 0; this.homeDoors.push({ batch: b, slot: k, lamp, light: -1, open: LATE }); } }
      if (b.name === 'chest' || b.name === 'chest_open') { const chest = nearest(d.chests, x, z, 1.5); if (chest >= 0) this.chestSlots.push({ batch: b, slot: k, chest, open: b.name === 'chest_open' }); }
    }
    // Drawn in this order (see Pipeline.render): the floor last, because walls and bodies hide so much of it.
    this.batches = [...batchOf.filter((b) => b.count > 0 && !FLOOR.test(b.name)), ...batchOf.filter((b) => b.count > 0 && FLOOR.test(b.name))];
    for (const b of this.batches) v.scene.add(b.mesh);
    if (this.floor) v.scene.add(this.floor.group);
    if (this.boards) v.scene.add(this.boards.mesh);
    if (this.yard) v.scene.add(this.yard.group);
    if (white) { v.scene.add(W.ground!.mesh); this.houses = shades(d); if (this.houses) v.scene.add(this.houses); }
    // And under the abbey what it stands on, behind all of it.
    if (this.deep) { v.scene.remove(this.deep); this.deep.geometry.dispose(); this.deep = null; }
    if (this.area === AreaId.Abbey && !d.job && d.seed !== 0) { this.deep = undercroft(d, this.below ??= undercroftMaterial(this.surfaces.albedo, this.sky, v.time, this.surfaces.generated ? 1 : 12, this.surfaces.generated ? 3 : 8)); if (this.deep) v.scene.add(this.deep); }
    this.bundle = batchOf.find((b) => b.name === 'bundle' && b.count > 0) ?? null; this.bundleX = NaN;
    if (this.bundle) this.bundle.shown[0] = 0;
    this.across = batchOf.find((b) => b.name === 'far_window' && b.count > 0) ?? null; this.over = 0; if (this.across) this.across.burns.fill(0);
    this.wheels = batchOf.find((b) => b.name === 'great_wheel' && b.count > 0) ?? null;
    for (const w of this.ways) w.turned.dispose(); this.ways = []; this.wheelWay?.dispose(); this.wheelWay = null;
    if (v.pipeline) {
      for (const s of [...this.gateSlots, ...this.stoneSlots]) { const w = this.ways.find((q) => q.batch === s.batch); if (w) w.slots.push(s.slot); else this.ways.push({ batch: s.batch, slots: [s.slot], turned: new Turned(v.pipeline, s.batch.name, s.batch.mesh.geometry, s.batch.count) }); }
      if (this.wheels) this.wheelWay = new Turned(v.pipeline, 'wheels', this.wheels.mesh.geometry, this.wheels.count);
    }
    this.hands = batchOf.find((b) => b.name === 'house_hand' && b.count > 0) ?? null; this.pendulum = batchOf.find((b) => b.name === 'house_pendulum' && b.count > 0) ?? null;
    this.gateLift.length = 0; d.gates.forEach(() => this.gateLift.push(0));
    this.lampLevel = lamps.map(() => 0);

    for (const id of this.ownLights) v.lights.free(id);
    this.ownLights.length = 0;
    v.lights.setOccluders(d.opaque, d.w, d.h, d.pillars, this.floor || oak ? new Float32Array([...(this.floor ? standing(d) : []), ...standingAtHome(d)]) : undefined);
    const H = oak ? d.rooms[d.home!.room]! : null;
    for (const l of d.lights) {
      const id = v.lights.add(l.x, l.y, l.z, l.r, l.g, l.b, l.radius, this.flagsFor(l));
      if (id >= 0) this.ownLights.push(id); else console.warn('too many lights in the level');
      // The built-in hall (seed 0) already speaks in final brightness.
      if (id >= 0 && d.seed !== 0) { const [much, soft] = LIGHT_LOOK[l.kind], gain = this.area === AreaId.School && l.kind !== 'cold' ? much * BY_DAY_TOO : much; v.lights.r[id] = l.r * gain; v.lights.g[id] = l.g * gain; v.lights.b[id] = l.b * gain; v.lights.soft[id] = soft; }
      if (id >= 0 && this.floor && l.kind === 'vat') { v.lights.r[id] = l.r * BLAZE[0]; v.lights.g[id] = l.g * BLAZE[1]; v.lights.b[id] = l.b * BLAZE[2]; v.lights.radius[id] = 11.5; v.lights.soft[id] = 1.7; v.lights.y[id] = 1.65; v.lights.flags[id] = LightFlag.Flicker | LightFlag.CharacterShadows; }
      if (id >= 0 && H && l.x > H.x - 1 && l.x < H.x + H.w && l.z > H.z - 1 && l.z < H.z + H.d) lightHouse(v.lights, id, l.kind);
      if (id >= 0 && d.notice) this.eveningLights.push({ id, room: roomBy(l.x, l.z) });
      const lamp = l.kind === 'lamp' || l.kind === 'brazier' ? nearest(lamps, l.x, l.z, 1.6) : -1;
      if (l.kind === 'torch' && d.area === AreaId.Snow && !d.job) {
        // In the order enemies/dark.ts counts them.
        for (const w of this.wicks) if (w.lamp < 0 && !w.after && !w.great && (w.x - l.x) ** 2 + (w.z - l.z) ** 2 < 1.2) w.small = this.smallLights.length;
        this.smallLights.push({ id, up: 1 });
      }
      if (id >= 0 && lamp >= 0) this.lampLights.push({ id, lamp }); else if (id >= 0 && l.kind !== 'cold') { const hall = hallOf(l.x, l.z); if (hall >= 0) this.hallLights.push({ id, lamp: hall }); }
    }
    // A candle that burns lights what it stands on, whether or not the plan gave it a light.
    for (const b of this.batches) if (CANDLES.test(b.name)) for (let k = 0; k < b.count; k++) {
      const w = this.wicks.find((q) => q.batch === b && q.slot === k);
      if (!w || nearest(d.lights, w.x, w.z, 1.5) >= 0) continue;
      const id = v.lights.add(w.x, w.y + 0.45, w.z, 3.4, 1.75, 0.62, 3.6, LightFlag.Flicker);
      if (id >= 0) { v.lights.soft[id] = 0.5; this.ownLights.push(id); }
    }
    if (this.area === AreaId.Abbey && !this.surfaces.generated) for (const b of this.batches) if (PILLAR.test(b.name)) for (let k = 0; k < b.count; k++) b.burns[k * 2 + 1] = -1;
    for (const w of this.wicks) { const o = w.slot * 2; w.batch.burns[o] = w.lamp >= 0 || w.after ? 0 : 1; w.batch.burns[o + 1] = Math.max(w.batch.burns[o + 1]!, w.y - w.batch.y[w.slot]!); }
    this.wickData = new Float32Array(this.wicks.length * 6);
    this.wicks.forEach((w, i) => this.wickData.set([w.x, w.y, w.z, w.size, w.seed, 1], i * 6));
    // The great candle hangs its own light over the whole Keeping.
    this.greatLight = -1; this.greatAt.value.set(-99, -99, 0);
    // The landing lamp has the light the plan gave it.
    const post = this.wicks.find((w) => w.batch.name === 'lamp_post' || w.batch.name === 'last_lamp'), its = post ? nearest(d.lights, post.x, post.z, 1.5) : -1;
    if (its >= 0) this.greatLight = this.ownLights[its] ?? -1;
    for (const w of this.wicks) if (w.great && !post && this.greatLight < 0) {
      const id = this.greatLight = v.lights.add(w.x, w.y - 0.6, w.z, 85, 40, 12, 19, LightFlag.Flicker);
      this.greatAt.value.set(w.x, w.z, 1);
      if (id >= 0) { v.lights.soft[id] = 6; this.ownLights.push(id); }
    }
    this.doorLights.length = 0;
    for (const [n, p] of (d.gateBraziers ?? []).entries()) { const id = v.lights.add(p.x, 1.7, p.z, 15, 6.6, 1.9, 8, LightFlag.Flicker | LightFlag.CharacterShadows); if (id >= 0) { v.lights.level[id] = 0; this.ownLights.push(id); this.doorLights.push({ id, after: n + 1 }); } }
    for (const q of this.homeDoors) {
      const p = d.home!.doors[q.lamp]!, id = (q.light = v.lights.add(p.x + Math.sin(p.rot) * 0.55, 1.25, p.z + Math.cos(p.rot) * 0.55, ...DOOR_LIGHT, 6.5, LightFlag.CharacterShadows));
      if (id >= 0) { v.lights.level[id] = 0; v.lights.soft[id] = 1; this.ownLights.push(id); }
    }
    this.sky.paint(panes((more ? [...d.skyHoles, ...more.holes] : d.skyHoles).filter((h) => !this.yard || h.w !== 3.6 || h.d !== 4.6 || h.strength !== 0.3), d), d); // the yard has a moon of its own
    // The moon only reaches the floor through a few holes, so only what stands around those pools has a shadow to throw. In the abbey the morning's sun has others.
    const was = this.sky.bySun.value > 0.5;
    for (const sun of this.sky.vault ? [true, false] : [was]) { this.sky.turn(sun); for (const b of this.batches) { const to = sun ? b.bySun : b.byMoon; if (b.mesh.castShadow) for (let k = 0; k < b.count; k++) to[k] = this.sky.reaches(b.x[k]!, b.z[k]!, 1.4, 5) ? 1 : 0; } }
    this.sky.turn(was); for (const b of this.batches) b.casts = was ? b.bySun : b.byMoon; this.underSun = was;
    // What the light paints on the floor lights what stands round it from below.
    this.poolLights.length = 0;
    for (const [sun, list] of [[0, this.sky.moonPools], [1, this.sky.sunPools]] as const) for (const p of list) {
      const id = v.lights.add(p.x, 0.35, p.z, 0, 0, 0, Math.min(6.5, 2.6 + p.size * 0.6), LightFlag.NoShadow);
      if (id >= 0) { v.lights.soft[id] = 1.1 + p.size * 0.22; v.lights.level[id] = 0; this.ownLights.push(id); this.poolLights.push({ id, sun, share: p.share }); }
    }
    for (const b of this.batches) {
      let all = 0;
      b.mesh.onBeforeShadow = () => { all = b.mesh.count; b.mesh.count = b.casters; lightTriangles(b.mesh.geometry); };
      b.mesh.onAfterShadow = () => { b.mesh.count = all; allTriangles(b.mesh.geometry, v.quality.lightModels); };
    }
  }
  private flagsFor(l: LightSpec) { return l.kind === 'cold' ? 0 : l.kind === 'torch' || l.kind === 'brazier' || l.kind === 'lamp' ? LightFlag.Flicker | LightFlag.CharacterShadows : LightFlag.Flicker; }

  frame(v: View, g: Game, alpha: number, dt: number) {
    this.shows = this.surfaces.seenFrom(v.pipeline.sceneBuf.rt.height * 0.5 / Math.tan(v.camera.fov * Math.PI / 360) / (v.rig.distance * v.rig.eye * Dungeon.NEARER));
    const { level } = g, lampCount = level.lamps.length;
    const who = g.player;
    if (who >= 0) this.eye.value.set(lerp(Transform.px[who]!, Transform.x[who]!, alpha), 1, lerp(Transform.pz[who]!, Transform.z[who]!, alpha)); else this.eye.value.set(v.focusX, 1, v.focusZ);
    this.sky.focus.value.set(v.focusX, v.focusZ); this.home.value = g.home.inside ? 1 : 0; if (this.boards && !this.showing) this.boards.mesh.visible = g.home.inside; if (this.yard) { if (!this.showing) this.yard.show(g.home.inside); if (g.home.inside) this.yard.frame(v); } if (this.deep) this.deep.visible = !g.home.inside;
    for (let i = 0; i < this.lampLevel.length; i++) {
      const s = i < lampCount ? level.lamps[i]! : level.arenaLamps[i - lampCount]!;
      this.lampLevel[i] = damp(this.lampLevel[i]!, s.lit ? 1 : s.progress * 0.3, s.lit ? 4 : 7, dt);
    }
    for (let i = 0; i < this.lampLights.length; i++) { const l = this.lampLights[i]!; v.lights.level[l.id] = this.lampLevel[l.lamp]! * (this.area === AreaId.Field && !g.run.job ? BY_DAY : 1); }
    for (let i = 0; i < this.hallLights.length; i++) { const l = this.hallLights[i]!; if (level.lamps[l.lamp]!.lit) v.lights.level[l.id] = 1 + this.lampLevel[l.lamp]! * STANDS_UP; }
    // What the Lamplighter has put out as he came by (enemies/dark.ts), after the hall's lamp has had its say.
    for (let i = 0; i < this.smallLights.length; i++) {
      const l = this.smallLights[i]!, to = wicks.out[i] ? 0 : 1;
      if (l.up === 1 && to === 1) continue;
      l.up = Math.abs(l.up - to) < 0.01 ? to : damp(l.up, to, 7, dt); if (l.id >= 0) v.lights.level[l.id] = l.up;
    }
    { const by = this.sky.bySun.value as number, c = this.sky.color.value as Color; if (by > 0.5 !== this.underSun) { this.underSun = by > 0.5; this.dirty = true; for (let i = 0; i < this.batches.length; i++) { const b = this.batches[i]!; b.casts = this.underSun ? b.bySun : b.byMoon; } }
      for (let i = 0; i < this.poolLights.length; i++) { const p = this.poolLights[i]!, k = p.share * BOUNCE; v.lights.level[p.id] = p.sun === by ? 1 : 0; if (p.sun === by) { v.lights.r[p.id] = c.r * k; v.lights.g[p.id] = c.g * k; v.lights.b[p.id] = c.b * k; } } }
    for (let i = 0; i < this.doorLights.length; i++) { const l = this.doorLights[i]!; v.lights.level[l.id] = damp(v.lights.level[l.id]!, level.lampsLit >= l.after ? 1 : 0, 3, dt); }
    if (level.stones) for (let k = 0; k < level.stones.length; k++) {
      const up = level.stones[k]!; if (up === this.stoneUp[k]) continue;
      this.stoneUp[k] = up; this.dirty = true;
      for (let i = 0; i < this.stoneSlots.length; i++) { const s = this.stoneSlots[i]!; if (s.stone === k) s.batch.matrices[s.slot * 16 + 13] = s.y + up; }
      if (up <= 0) v.lights.invalidateShadows(g.dungeon.gates[k]!.x, g.dungeon.gates[k]!.z);
    }
    for (let i = 0; i < this.gateSlots.length; i++) {
      const s = this.gateSlots[i]!, open = level.gatesOpen[s.gate] ? 1 : 0, was = this.gateLift[s.gate]!;
      if (was === open) continue;
      const now = open ? Math.min(1, was + dt / 1.6) : Math.max(0, was - dt / 0.5);
      this.gateLift[s.gate] = now;
      const eased = now * now * (3 - 2 * now);
      if (s.way === 0) this.swing(s.batch.matrices, s.slot * 16, s.x, s.z, s.rot, eased * OPENS); else s.batch.matrices[s.slot * 16 + 13] = s.y + eased * s.way;
      if (now === open) v.lights.invalidateShadows(s.batch.x[s.slot]!, s.batch.z[s.slot]!);
      this.dirty = true;
    }
    for (let i = 0; i < this.ways.length; i++) { const w = this.ways[i]!; w.turned.begin(); for (let k = 0; k < w.slots.length; k++) w.turned.put(w.slots[k]!, w.batch.matrices, w.slots[k]! * 16); w.turned.end(); }
    for (let i = 0; i < this.chestSlots.length; i++) { const s = this.chestSlots[i]!, show = (level.chestsOpen[s.chest] === 1) === s.open ? 1 : 0; if (s.batch.shown[s.slot] !== show) { s.batch.shown[s.slot] = show; this.dirty = true; } }

    const lost = g.home.bundle, sack = this.bundle;
    if (sack && (lost ? lost.x !== this.bundleX || lost.z !== this.bundleZ : sack.shown[0] === 1)) {
      sack.shown[0] = lost ? 1 : 0; this.dirty = true;
      this.bundleX = lost ? lost.x : NaN; this.bundleZ = lost ? lost.z : NaN;
      if (lost) { sack.x[0] = sack.matrices[12] = lost.x; sack.z[0] = sack.matrices[14] = lost.z; }
    }
    for (let i = 0; i < this.homeDoors.length; i++) {
      const q = this.homeDoors[i]!, want = level.lamps[q.lamp]!.lit && g.run.leaf === null ? 1 : LATE;
      if (q.open === want) continue;
      q.open += Math.min(1, dt / 0.9) * (want - q.open > 0 ? 1 : -1); q.open = Math.max(LATE, Math.min(1, q.open));
      const o = Math.max(0, q.open), k = o * o * (3 - 2 * o);
      q.batch.shown[q.slot] = q.open > 0 ? 1 : 0; q.batch.burns[q.slot * 2] = k * 0.6;
      if (q.light >= 0) v.lights.level[q.light] = k;
      this.dirty = true;
    }

    // The landing lamp of the Ferry School is off its post for as long as she has it in her hand (enemies/allbright.ts).
    this.great = damp(this.great, level.state === 'ended' || level.lamp.held ? 0 : 1, level.state === 'ended' ? 2.4 : 4, dt);
    // First the great flame, then the hall after it. At the Weir nothing goes dark: the river goes by, and every lamp burns up.
    v.lights.hush = level.state === 'ended' ? damp(v.lights.hush, g.run.area === AreaId.Weir ? 1.3 : this.great < 0.25 ? 0.1 : 1, 1.1, dt) : 1;
    this.sky.night.value = NIGHT * (1.3 - 0.3 * v.lights.hush);
    for (let i = 0; i < this.eveningLights.length; i++) { const l = this.eveningLights[i]!; if (l.room >= 0) v.lights.level[l.id] = evening.now[l.room]!; }
    for (let i = 0; i < this.wicks.length; i++) {
      const w = this.wicks[i]!, k = w.room >= 0 ? evening.now[w.room]! : w.lamp >= 0 ? this.lampLevel[w.lamp]! : w.small >= 0 && this.smallLights[w.small]!.up < 1 ? this.smallLights[w.small]!.up : w.after > level.lampsLit ? 0 : w.great ? this.great : v.lights.hush < 1 ? v.lights.hush : 1, o = w.slot * 2, B = w.batch.burns;
      if (Math.abs(B[o]! - k) > 0.03 || (k === 0 && B[o]! > 0)) { B[o] = k < 0.02 ? 0 : k; this.dirty = true; }
    }
    if (this.dirty || Math.abs(v.focusX - this.lastX) + Math.abs(v.focusZ - this.lastZ) > 1) { this.gather(v); this.lastX = v.focusX; this.lastZ = v.focusZ; this.dirty = false; }

    if (this.across && level.state === 'ended') this.homecoming(this.across, dt);
    if (this.hands && this.pendulum && g.home.inside) {
      // It says how long she has been out, from nine o'clock on, which is when mourners go.
      const t = CLOCK_FROM + level.seconds / 3600; this.beat = (this.beat + dt / BEAT) % 1;
      this.tilt(this.hands, t * Math.PI * 2, (t / 12) * Math.PI * 2); const a = SWING * Math.sin(this.beat * Math.PI * 2); this.tilt(this.pendulum, a, a);
    }
    if (this.wheels) this.turn(this.wheels, level.state === 'ended' ? 0 : level.bossPhase >= 2 ? LET_GO : MILL, dt);
    if (this.water) this.water.frame(v, g, dt);
    if (this.crop) this.crop.frame(v, g, dt, this.reach);
    if (this.land) this.land.follow(v, g, this.reach);
    if (this.winter) this.winter.frame(v, g, dt);
    this.weather.frame(v, g, dt); this.sky.clock.value = v.time.value;
    // The flames bend with the gusts, all of them the same way.
    const lean = g.home.inside ? 0 : leans() * (0.35 + 0.65 * air.gust); this.flames.wind[0] = lean * 0.84; this.flames.wind[1] = lean * 0.54;
    const stands = g.dungeon.notice ? evening.now[HallRoom.Keeping]! : this.great;
    this.greatAt.value.z = stands;
    if (this.greatLight >= 0) v.lights.level[this.greatLight] = stands;
    const W = this.wickData, hush = v.lights.hush;
    for (let i = 0, o = 0; i < this.wicks.length; i++, o += 6) {
      const w = this.wicks[i]!;
      if (!this.wickInView(v, o)) continue;
      W[o + 5] = w.lamp >= 0 ? this.lampLevel[w.lamp]! : w.after > level.lampsLit ? 0 : w.great ? this.great : w.hall >= 0 && level.lamps[w.hall]!.lit ? 1 + this.lampLevel[w.hall]! * STANDS_UP : 1;
      if (w.small >= 0) W[o + 5] = W[o + 5]! * this.smallLights[w.small]!.up;
      if (w.room >= 0) W[o + 5] = W[o + 5]! * evening.now[w.room]!;
      if (!w.great) W[o + 5] = W[o + 5]! * hush;
      this.flames.put(W, o);
    }
  }

  /** Nine windows, one after the other, and after a while the one at the ferry house. */
  private homecoming(b: Batch, dt: number) {
    this.over += dt;
    for (let k = 0; k < b.count; k++) {
      const since = this.over - WINDOWS.first - k * WINDOWS.each - (k === b.count - 1 ? WINDOWS.last : 0), to = Math.max(0, Math.min(1, since / 0.5));
      if (b.burns[k * 2] !== to) { b.burns[k * 2] = to; this.dirty = true; }
    }
  }
  /** Reeds in the wind, and one quad for their way since the last picture (`swaying` in pipeline.ts). */
  private windIn(v: View, m: MeshStandardNodeMaterial) {
    m.positionNode = blownAbout(v.time); if (!v.pipeline) return; const up: N = saturate(positionWorld.y.sub(RIVER).mul(UPRIGHT)); m.outputNode = vec4(output.rgb, up.mul(up).mul(SWAYS).add(1));
    const q = new Mesh(new PlaneGeometry(2, 2), v.pipeline.swaying('way of reeds', 1 / UPRIGHT, (p, share) => vec2(0.84, 0.54).mul(blows(p.x, p.y, v.time).sub(blows(p.x, p.y, v.pipeline.timeWas))).mul(share), RIVER)), { children } = v.pipeline.moving;
    q.name = 'way of reeds'; q.frustumCulled = false; q.matrixAutoUpdate = false; v.pipeline.moving.add(q); children.unshift(children.pop()!);
  }
  /** Turns a gate by `a` round its hinge, in the matrix at `o`. */
  private swing(M: Float32Array, o: number, x: number, z: number, rot: number, a: number) {
    const hx = HINGE[0], hz = HINGE[1], c = Math.cos(a), s = Math.sin(a), dx = hx - (hx * c + hz * s), dz = hz - (hz * c - hx * s), C = Math.cos(rot), S = Math.sin(rot), ct = Math.cos(rot + a), st = Math.sin(rot + a);
    M[o] = ct; M[o + 2] = -st; M[o + 8] = st; M[o + 10] = ct; M[o + 12] = x + dx * C + dz * S; M[o + 14] = z + dz * C - dx * S;
  }
  /** Turns the wheels round their axles (their own z), in what is drawn: where they stand in `matrices` stays as it was laid. */
  private turn(b: Batch, speed: number, dt: number) {
    const t = this.turned; t[1] = damp(t[1]!, speed, 0.8, dt); t[0] = (t[0]! + t[1]! * dt) % (Math.PI * 2);
    const way = this.wheelWay; way?.begin();
    if (b.mesh.count === 0) { way?.end(); return; }
    const out = b.mesh.instanceMatrix.array as Float32Array, src = b.matrices, c = Math.cos(t[0]!), s = Math.sin(t[0]!);
    let n = 0;
    for (let casts = 1; casts >= 0; casts--) for (let k = 0; k < b.count && n < b.mesh.count; k++) {
      if (b.casts[k] !== casts || !this.near[k]) continue;
      const o = n++ * 16, q = k * 16;
      for (let j = 0; j < 3; j++) { const X = src[q + j]!, Y = src[q + 4 + j]!; out[o + j] = X * c + Y * s; out[o + 4 + j] = Y * c - X * s; }
      way?.put(k, out, o);
    }
    way?.end();
    b.mesh.instanceMatrix.clearUpdateRanges(); b.mesh.instanceMatrix.addUpdateRange(0, n * 16); b.mesh.instanceMatrix.needsUpdate = true;
  }
  /** Turns the pieces of a batch clockwise about their own z, the first by `a` and any other by `b`. Only for what is all in the picture or none of it. */
  private tilt(q: Batch, a: number, b: number) {
    if (q.mesh.count !== q.count) return;
    const out = q.mesh.instanceMatrix.array as Float32Array, src = q.matrices;
    for (let k = 0; k < q.count; k++) {
      const o = k * 16, c = Math.cos(k ? b : a), s = Math.sin(k ? b : a);
      for (let j = 0; j < 3; j++) { const X = src[o + j]!, Y = src[o + 4 + j]!; out[o + j] = X * c - Y * s; out[o + 4 + j] = Y * c + X * s; }
    }
    q.mesh.instanceMatrix.clearUpdateRanges(); q.mesh.instanceMatrix.addUpdateRange(0, q.count * 16); q.mesh.instanceMatrix.needsUpdate = true;
  }
  /** Which mill wheels are in the picture. */
  private readonly near = new Uint8Array(16);
  /** The camera looks along (-x, -z), so the visible floor is a rectangle turned 45 degrees. */
  private inView(v: View, x: number, z: number, margin: number) {
    const dx = x - v.focusX, dz = z - v.focusZ, right = (dx - dz) * Math.SQRT1_2, ahead = -(dx + dz) * Math.SQRT1_2, k = this.reach;
    return right > -15 * k - margin && right < 15 * k + margin && ahead > -8.5 * k - margin && ahead < 13 * k + margin;
  }
  /** The same for a wick, every one of them in every frame: by its place in `wickData`, so that no fraction is handed over. */
  private wickInView(v: View, o: number) {
    const dx = this.wickData[o]! - v.focusX, dz = this.wickData[o + 2]! - v.focusZ, right = (dx - dz) * Math.SQRT1_2, ahead = -(dx + dz) * Math.SQRT1_2, k = this.reach;
    return right > -15 * k - 1 && right < 15 * k + 1 && ahead > -8.5 * k - 1 && ahead < 13 * k + 1;
  }
  /** Camera distance over the default one, set by the camera when zooming. */
  reach = 1;

  private gather(v: View) {
    this.visible = 0; this.floor?.show(false); if (this.showing && this.boards) this.boards.mesh.frustumCulled = true; this.showing = false;
    for (let i = 0; i < this.batches.length; i++) {
      const b = this.batches[i]!, out = b.mesh.instanceMatrix.array as Float32Array, src = b.matrices, burn = b.burn.array as Float32Array;
      let n = 0;
      if (b === this.wheels) this.near.fill(0);
      // Those with a shadow come first, so that the shadow pass can stop after them.
      for (let casts = 1; casts >= 0; casts--) {
        for (let k = 0; k < b.count; k++) {
          if (!b.shown[k] || b.casts[k] !== casts || !this.inView(v, b.x[k]!, b.z[k]!, b.margin)) continue;
          if (b === this.wheels) this.near[k] = 1;
          const o = n++ * 16, s = k * 16;
          for (let j = 0; j < 16; j++) out[o + j] = src[s + j]!;
          burn[(n - 1) * 2] = b.burns[k * 2]!; burn[(n - 1) * 2 + 1] = b.burns[k * 2 + 1]!;
        }
        if (casts) b.casters = n;
      }
      if (!STILL.test(b.name)) b.mesh.castShadow = b.casters > 0;
      b.mesh.count = n; b.mesh.visible = n > 0; this.visible += n;
      if (n > 0) { b.mesh.instanceMatrix.clearUpdateRanges(); b.mesh.instanceMatrix.addUpdateRange(0, n * 16); b.mesh.instanceMatrix.needsUpdate = true; b.burn.clearUpdateRanges(); b.burn.addUpdateRange(0, n * 2); b.burn.needsUpdate = true; }
    }
  }
  /** Shows at least one of everything, so the loading screen can compile and upload it all. */
  private showing = false;
  showAll() { this.showing = true; this.yard?.show(true); if (this.boards) { this.boards.mesh.visible = true; this.boards.mesh.frustumCulled = false; } for (const b of this.batches) { (b.mesh.instanceMatrix.array as Float32Array).set(b.matrices.subarray(0, 16)); b.mesh.count = b.casters = 1; b.mesh.castShadow = !STILL.test(b.name) && !(this.area === AreaId.School && SCHOOL_WALL.test(b.name)); b.mesh.visible = true; b.mesh.instanceMatrix.needsUpdate = true; } this.crop?.showAll(); this.land?.showAll(); this.floor?.show(true); this.dirty = true; }
}
