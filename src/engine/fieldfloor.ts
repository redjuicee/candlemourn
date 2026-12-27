import { BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage, FrontSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, RGBAFormat, UnsignedByteType, Vector2, Vector3, Vector4, type MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { Fn, attribute, cameraViewMatrix, dot, float, floor, fract, length, max, mix, positionWorld, property, saturate, select, sin, smoothstep, texture, uniform, varying, vec2, vec3, vec4 } from './tsl.ts';
import { Rng, clamp } from '../core/math.ts';
import { CORN } from '../game/corn.ts';
import { JobId } from '../game/data/jobs.ts';
import type { Game } from '../game/game.ts';
import { LIE, MUD, WOOD, till } from '../world/tillage.ts';
import { hillOf, WORN } from '../world/paving_jobs.ts';
import { STEP } from '../world/roadnet.ts';
import type { DungeonData } from '../world/types.ts';
import { solid } from './cheap.ts';
import { soil } from './ground.ts';
import type { Sky } from './sky.ts';
import type { Surfaces } from './surfaces.ts';
import type { View } from './view.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** The Field's own ground among its textures (tools/art/tilth.py). */
const TILTH = 12, LITTER = 13, TURF = 14, MIRE = 15, BOARD = 11;
/** A board of the threshing floor: how wide, how long, metres. */
const PLANK = { wide: 0.27, long: 3.4 } as const;
/** Metres from one corner of the ground's net to the next, and how far the net reaches to the sides, ahead and back, at the usual distance. */
const NET = 0.17, SIDE = 16.8, AHEAD = 15.2, BACK = 10.4;
/** Metres that a picture of the ground covers. */
const WIDE = 2.35;
/** What stands on a square metre, how many rows of it, and the most square metres in the picture. */
const STALKS = 104, ROWS = 5, MOST = 1150;
const S = Math.SQRT1_2;

/**
 * The ground of the Long Field, all of it, inside the hedges and past them. A net of corners goes along with the camera and is lifted by the sheet of
 * world/tillage.ts: ruts where carts went, clods, a bank along the hedges. A pixel has two of four grounds: what the soil is there, crumbs or mud, and what lies
 * on it, straw or turf, whichever of the two stands higher at that spot. Their pictures are never turned, so each crumb and stalk brings the shadow it throws in this one sun.
 *
 * On it stand stubble and grass: a square metre is one copy of the same hundred stalks, and each stalk asks the ground at its own foot what it is to be
 * and whether somebody has walked over it. Two draws, and no floor piece of the plan is drawn but the barn's boards.
 */
export class FieldFloor {
  readonly sheet: DataTexture;
  private readonly net: Mesh; private readonly sward: Mesh<InstancedBufferGeometry>; private readonly cells: InstancedBufferAttribute;
  /** Where the net's middle is, and how much wider than usual it is drawn. */
  private readonly at = uniform(new Vector3(0, 0, 1)) as N;
  /** Where the sheet lies on the plan: its corner, and one over its size. */
  private readonly frame = uniform(new Vector4()) as N; private readonly texel = uniform(new Vector2()) as N;
  /** Grass that was never corn: an orchard's, a village green's. */ private readonly lush: boolean; /** A job's roads by night: water stands in their ruts. The Field's own evening is dry. */ private readonly pools: boolean;
  private lastX = 1e9; private lastZ = 1e9; private sum = -1; private lastReach = 0;

  constructor(v: View, d: DungeonData, surfaces: Surfaces, sky: Sky) {
    this.hill = hillOf(d); this.pools = !!d.job; this.lush = d.job?.id === JobId.Orchard || d.job?.id === JobId.Wake;
    const t = till(d, soil(d)), W = Math.round(Math.sqrt(t.data.length / 4 * t.w / t.h)), H = t.data.length / 4 / W;
    this.sheet = new DataTexture(t.data, W, H, RGBAFormat, UnsignedByteType); this.sheet.minFilter = this.sheet.magFilter = LinearFilter; this.sheet.generateMipmaps = false; this.sheet.needsUpdate = true;
    (this.frame.value as Vector4).set(t.x, t.z, 1 / t.w, 1 / t.h); (this.texel.value as Vector2).set(t.w / W, t.h / H);
    this.net = new Mesh(net(), this.ground(v, surfaces, sky)); this.net.name = 'field ground';
    const geo = stalks(v.quality.lightModels); this.cells = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.cells.setUsage(DynamicDrawUsage); geo.setAttribute('cell', this.cells); geo.instanceCount = 0;
    this.sward = new Mesh(geo, this.standing(v, sky)); this.sward.name = 'field sward';
    for (const m of [this.net, this.sward]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = false; }
  }
  /** Behind everything that hides some of it, the ground last. */
  last(v: View) { v.scene.add(this.sward); v.scene.add(this.net); }
  showAll() { this.sward.visible = this.net.visible = true; this.sward.geometry.instanceCount = Math.max(1, this.sward.geometry.instanceCount); this.lastX = 1e9; }
  dispose(v: View) { for (const m of [this.net, this.sward]) { v.scene.remove(m); m.geometry.dispose(); (m.material as MeshStandardNodeMaterial).dispose(); } this.sheet.dispose(); }

  private read(p: N): N { return texture(this.sheet as Texture, p.sub(this.frame.xy).mul(this.frame.zw)).level(0); }
  private height(p: N): N { return this.read(p).r.mul(LIE.span).add(LIE.low).add(this.raised(p)); }
  /** The hill at the end of the long road, as `hillAt` has it (world/paving_jobs.ts); anywhere else nothing. */
  private raised(p: N): N {
    const q = this.hill; if (!q) return float(0);
    const t: N = float(q.top).sub(q.alongX ? p.x : p.y).mul(0.5).toVar(), k: N = floor(t.add(0.5)).toVar(), f: N = t.sub(k); return k.sub(1).add(smoothstep(-WORN, WORN, f)).clamp(0, 9).mul(STEP);
  }
  private readonly hill: ReturnType<typeof hillOf>;

  private ground(v: View, { albedo, normal, orm, soft }: Surfaces, sky: Sky): MeshStandardNodeMaterial {
    const m = solid(v.quality); m.name = 'field ground'; m.side = FrontSide;
    const c: N = attribute('position', 'vec3');
    m.positionNode = Fn(() => {
      const a: N = c.x.mul(this.at.z).toVar(), b: N = c.z.mul(this.at.z).toVar(), p: N = vec2(this.at.x.add(a.sub(b).mul(S)), this.at.y.sub(a.add(b).mul(S))).toVar();
      return vec3(p.x, this.height(p), p.y);
    })();
    const kUp: N = property('vec3', 'fieldUp'), kRough: N = property('float', 'fieldRough'), kOpen: N = property('float', 'fieldOpen'), kSun: N = property('float', 'fieldSun'), kPool: N = property('float', 'fieldPool');
    m.colorNode = Fn(() => {
      const p: N = positionWorld.xz.toVar(), s: N = this.read(p).toVar(), been: N = sky.ground(positionWorld).toVar();
      // Never quite the same place in the picture two metres on, and never turned.
      const uv: N = p.div(WIDE).add(vec2(sin(p.y.mul(0.61).add(sin(p.x.mul(0.23)).mul(2))), sin(p.x.mul(0.53).add(sin(p.y.mul(0.31)).mul(2)))).mul(0.07)).toVar();
      const from = (t: unknown, l: N, at: N): N => (t === albedo ? texture(t as Texture, at).depth(l) : texture(t as Texture, at).depth(l).bias(soft));
      const big: N = sin(p.x.mul(0.37).add(sin(p.y.mul(0.29)).mul(1.9))).mul(sin(p.y.mul(0.43).add(sin(p.x.mul(0.21).add(1)).mul(1.7)))).mul(0.5).add(0.5).toVar(), mid: N = sin(p.x.mul(1.13).add(sin(p.y.mul(0.83)).mul(1.6))).mul(sin(p.y.mul(1.31).add(sin(p.x.mul(0.71)).mul(1.8)))).toVar();
      const mud: N = saturate(s.b.mul(1 / MUD)).toVar(), isWood: N = s.b.greaterThan(WOOD).toVar(), soilL: N = select(isWood, float(BOARD), select(mud.add(mid.mul(0.10)).greaterThan(0.40), float(MIRE), float(TILTH))).toInt().toVar();
      // The threshing floor: boards along x, no two of a length or a colour, black between them. Earth and chaff lie on it as on everything else.
      const row: N = floor(p.y.mul(1 / PLANK.wide)).toVar(), r1: N = fract(sin(row.mul(12.9898)).mul(4375.85)).toVar(), run: N = p.x.mul(1 / PLANK.long).add(r1.mul(7)).toVar(), nth: N = floor(run).toVar(), r2: N = fract(sin(row.mul(39.35).add(nth.mul(78.23))).mul(4375.85)).toVar();
      const ax: N = fract(p.y.mul(1 / PLANK.wide)).toVar(), ay: N = fract(run).toVar(), gapX: N = ax.min(ax.oneMinus()).mul(PLANK.wide), gapY: N = ay.min(ay.oneMinus()).mul(PLANK.long), seam: N = smoothstep(0.002, 0.012, gapX.min(gapY)).toVar();
      const uv0: N = select(isWood, vec2(p.x.mul(0.5).add(r2.mul(3)), ax.mul(PLANK.wide * 0.5).add(floor(r2.mul(7)).mul(0.143))), uv).toVar();
      const green: N = saturate(been.y.mul(1.15).sub(been.x.mul(0.55)).add(mid.mul(0.16)).add(big.sub(0.5).mul(0.16))).toVar(), isTurf: N = green.greaterThan(s.a.mul(0.75)).toVar(), overL: N = select(isTurf, float(TURF), float(LITTER)).toInt().toVar();
      const much: N = select(isTurf, smoothstep(0.16, 0.72, green), s.a.add(mid.mul(0.08))).toVar(), at2: N = uv.mul(1.07).add(0.37).toVar();
      const o0: N = from(orm, soilL, uv0).toVar(), o1: N = from(orm, overL, at2).toVar(), c0: N = from(albedo, soilL, uv0).rgb.toVar(), c1: N = from(albedo, overL, at2).rgb.toVar();
      // A board has its shine where the others keep their sun, and no height.
      const oak: N = select(isWood, float(1), float(0)).toVar(); o0.assign(vec3(o0.r, mix(o0.g, float(1), oak), mix(o0.b, seam.mul(0.42).add(0.04), oak)));
      // What lies on top: the more there is of it the deeper it fills, over the clods last.
      const k: N = smoothstep(-0.10, 0.10, much.mul(1.9).sub(0.95).add(o1.b.sub(0.42).mul(0.95)).sub(o0.b.mul(0.40))).toVar();
      const strip: N = smoothstep(0.30, 0.62, been.z).toVar(), way: N = smoothstep(0.25, 0.85, been.x).toVar(), wet: N = saturate(mud.sub(0.45).mul(1.6)).mul(oak.oneMinus()).mul(saturate(float(0.62).sub(o0.b).mul(1.7))).toVar();
      if (this.lush) c1.mulAssign(select(isTurf, vec3(0.56, 0.90, 0.66), vec3(1)));
      c0.mulAssign(mix(vec3(0.70, 0.76, 0.86), vec3(1.16, 1.18, 1.14), big).mul(way.mul(0.24).add(1)).mul(wet.mul(0.50).oneMinus()));
      c0.mulAssign(mix(vec3(1), mix(vec3(0.50, 0.44, 0.40), vec3(1.22, 1.05, 0.88), r2).mul(seam.mul(0.92).add(0.08)).mul(mid.mul(0.12).add(big.mul(0.25)).add(0.72)), oak));
      c1.assign(select(isTurf, mix(c1.mul(vec3(0.95, 0.92, 0.85)), dot(c1, vec3(0.30, 0.55, 0.15)).mul(vec3(1.75, 1.25, 0.42)), smoothstep(0.25, 0.8, big.add(mid.mul(0.25))).mul(0.55).add(0.12)), c1.mul(mix(vec3(0.74, 0.70, 0.68), vec3(1.12, 1.05, 0.92), strip))));
      const n0: N = from(normal, soilL, uv0).xyz.mul(2).sub(1).toVar(), n1: N = from(normal, overL, at2).xyz.mul(2).sub(1).toVar(), n: N = mix(n0, n1, k).toVar();
      // The lie of the land, out of the sheet: what is steep there leans with it.
      const e: N = this.texel, dx: N = this.height(p.add(vec2(e.x, 0))).sub(this.height(p.sub(vec2(e.x, 0)))).div(e.x.mul(2)), dz: N = this.height(p.add(vec2(0, e.y))).sub(this.height(p.sub(vec2(0, e.y)))).div(e.y.mul(2)); // shader-ok: a texel has a size
      const up: N = vec3(n.x.sub(dx.mul(1.25)), max(n.z, 0.2), n.y.negate().sub(dz.mul(1.25))).toVar(); kUp.assign(up.div(max(length(up), 0.1)));
      const low: N = smoothstep(0.15, 0.62, s.r).toVar();
      // It finds the lowest crumbs first, so its edge is theirs; round it the mud is black, and on it lies what little light the sky has.
      const pool: N = this.pools ? smoothstep(0.84, 0.92, mud.add(float(0.46).sub(o0.b).mul(0.50)).add(mid.mul(0.06))).mul(oak.oneMinus()).toVar() : float(0);
      if (this.pools) { c0.assign(mix(c0.mul(smoothstep(0.32, 0.58, mud).mul(0.45).oneMinus()), vec3(0.010, 0.0105, 0.010), pool)); k.mulAssign(pool.mul(0.92).oneMinus()); const still: N = vec3(sin(p.x.mul(9).add(p.y.mul(4))).mul(0.012), 1, sin(p.y.mul(11).sub(p.x.mul(3))).mul(0.012)); kUp.assign(mix(kUp, still, pool)); }
      kPool.assign(pool.mul(big.mul(0.5).add(mid.mul(0.22)).add(0.5)));
      kSun.assign(mix(o0.g, o1.g, k)); kOpen.assign(mix(o0.r, o1.r, k).mul(low.mul(0.42).add(0.58))); kRough.assign(mix(mix(mix(float(0.93), float(0.42), wet), float(0.62), oak), select(isTurf, float(0.80), float(0.66)), k)); if (this.pools) kRough.assign(mix(kRough, float(0.09), pool));
      return mix(c0, c1, k).mul(mix(low.mul(0.25).add(0.75), float(1), k)).mul(mid.mul(0.06).add(1));
    })();
    m.roughnessNode = kRough; m.metalnessNode = float(0); m.aoNode = kOpen; if (this.pools) m.emissiveNode = vec3(0.010, 0.015, 0.023).mul(kPool);
    (m as N).receivedShadowNode = Fn(([shadow]: N) => shadow.mul(kSun));
    m.normalNode = Fn(() => { const n: N = cameraViewMatrix.mul(vec4(kUp, 0)).xyz.toVar(); return n.div(max(length(n), 0.1)); })();
    return m;
  }

  /** Stubble in its rows, and grass where nobody mowed. */
  private standing(v: View, sky: Sky): MeshStandardNodeMaterial {
    const m = solid(v.quality), t: N = v.time; m.name = 'field sward'; m.userData['blades'] = 0.65; m.side = FrontSide;
    // foot: where in its metre, and two numbers of its own. position: across, how far up, and which way it is turned a little.
    const c: N = attribute('position', 'vec3'), foot: N = attribute('foot', 'vec4'), cell: N = attribute('cell', 'vec4');
    const vCol: N = varying(vec3(0), 'vSward'), vUp: N = varying(vec3(0, 1, 0), 'vSwardUp');
    m.positionNode = Fn(() => {
      const own: N = fract(foot.z.add(cell.z.mul(7.13))).toVar(), two: N = fract(foot.w.add(cell.w.mul(3.71))).toVar();
      const p: N = cell.xy.add(vec2(fract(foot.x.add(cell.z)), foot.y.add(two.sub(0.5).mul(0.05)))).toVar(), s: N = this.read(p).toVar(), been: N = sky.ground(vec3(p.x, 0, p.y)).toVar();
      const mid: N = sin(p.x.mul(1.13).add(sin(p.y.mul(0.83)).mul(1.6))).mul(sin(p.y.mul(1.31).add(sin(p.x.mul(0.71)).mul(1.8)))).toVar(), big: N = sin(p.x.mul(0.37).add(sin(p.y.mul(0.29)).mul(1.9))).mul(sin(p.y.mul(0.43).add(sin(p.x.mul(0.21).add(1)).mul(1.7)))).mul(0.5).add(0.5).toVar();
      const green: N = been.y.mul(1.15).sub(been.x.mul(0.55)).add(mid.mul(0.16)).toVar(), grass: N = green.mul(1.35).sub(0.30).greaterThan(two).toVar();
      const shown: N = s.g.mul(select(grass, float(1.05), mid.mul(0.22).add(0.86))).greaterThan(own).toVar();
      // Nothing comes up through a dish that somebody has set down.
      for (const q of this.set) shown.assign(shown.and(length(p.sub(q.xy)).greaterThan(0.24)).and(length(p.sub(q.zw)).greaterThan(0.24)));
      // Trodden: it leans over, and then it lies.
      const flat: N = saturate(smoothstep(0.10, 0.62, been.x.add(two.sub(0.5).mul(0.5)))).mul(select(grass, float(0.6), float(1))).toVar();
      const high: N = select(grass, own.mul(0.17).add(0.09).mul(green.mul(0.8).add(0.5)), two.mul(0.085).add(0.075)).toVar(), wide: N = select(grass, mix(float(0.0085), float(0.0010), c.y), mix(float(0.0060), float(0.0088), c.y)).toVar();
      const a: N = own.mul(39).add(two.mul(17)).toVar(), lie: N = vec2(sin(a), sin(a.add(1.571))).toVar(), lean: N = select(grass, float(0.62), float(0.20)).add(flat.mul(1.15)).toVar();
      const wind: N = select(grass, sin(t.mul(1.7).add(p.x.mul(0.9)).add(p.y.mul(0.6)).add(own.mul(4))).mul(0.10).add(0.06), float(0)), turn: N = c.z;
      const side: N = vec2(S, -S).add(vec2(S, S).mul(turn)).mul(c.x.mul(wide)), over: N = lie.mul(lean).add(vec2(0.84, 0.54).mul(wind)).mul(high).mul(c.y);
      const pale: N = smoothstep(0.30, 0.62, been.z);
      const straw: N = mix(mix(vec3(0.150, 0.098, 0.045), vec3(0.235, 0.155, 0.068), pale), mix(vec3(0.40, 0.275, 0.115), vec3(0.60, 0.43, 0.20), own), c.y).mul(two.mul(0.4).add(0.75));
      const leaf: N = mix(vec3(0.030, 0.042, 0.010), mix(vec3(0.135, 0.165, 0.038), vec3(0.34, 0.27, 0.095), smoothstep(0.35, 0.9, big.add(own.mul(0.55)).sub(0.1))), c.y).toVar();
      if (this.lush) leaf.assign(leaf.mul(vec3(0.50, 0.92, 0.62)));
      vCol.assign(select(grass, leaf, straw)); vUp.assign(vec3(lie.x.mul(0.35).sub(0.30), 0.86, lie.y.mul(0.35).add(0.10)));
      const y: N = s.r.mul(LIE.span).add(LIE.low).add(this.raised(p)).add(c.y.mul(high).mul(flat.mul(0.86).oneMinus()));
      return select(shown, vec3(p.x.add(side.x).add(over.x), y, p.y.add(side.y).add(over.y)), vec3(p.x, -1, p.y));
    })();
    m.colorNode = vCol; m.roughnessNode = float(0.86).sub(smoothstep(0.06, 0.40, vCol.x).mul(0.24)); m.metalnessNode = float(0); // green is dull, straw has a gloss
    m.normalNode = Fn(() => { const n: N = cameraViewMatrix.mul(vec4(vUp, 0)).xyz.toVar(); return n.div(max(length(n), 0.1)); })();
    return m;
  }

  /** Where the dishes of this lamp stand, two to each. */ private readonly set = [uniform(new Vector4(-99, -99, -99, -99)) as N, uniform(new Vector4(-99, -99, -99, -99)) as N];
  /** Nothing here makes anything. `reach` is the camera's distance over the usual one. */
  follow(v: View, g: Game, reach: number) {
    const x = v.focusX, z = v.focusZ, step = NET * reach, a = Math.round((x - z) * S / step) * step, b = Math.round(-(x + z) * S / step) * step, inside = g.home.inside;
    this.net.visible = !inside; this.at.value.set((a - b) * S, -(a + b) * S, reach);
    { const list = g.run.offers; for (let i = 0; i < 4; i++) { const v = this.set[i >> 1]!.value as Vector4, o = list[i], X = o ? o.x : -99, Z = o ? o.z : -99; if (i & 1) { v.z = X; v.w = Z; } else { v.x = X; v.y = Z; } } }
    const h = g.level.corn, sum = h[1]! + h[2]! * 3 + h[3]! * 7 + g.level.felled * 0.001 + (inside ? 100 : 0);
    if (Math.abs(x - this.lastX) + Math.abs(z - this.lastZ) < 1 && sum === this.sum && reach === this.lastReach) return;
    this.lastX = x; this.lastZ = z; this.sum = sum; this.lastReach = reach;
    this.gather(g, x, z, reach, inside);
  }
  private gather(g: Game, fx: number, fz: number, reach: number, inside: boolean) {
    const { level } = g, d = g.dungeon, { w, h } = d, corn = d.corn, C = this.cells.array as Float32Array, span = Math.ceil(24 * reach), X = Math.floor(fx), Z = Math.floor(fz); let n = 0;
    if (!inside) for (let z = Z + span; z >= Z - span; z--) for (let x = X + span; x >= X - span; x--) {
      const dx = x + 0.5 - fx, dz = z + 0.5 - fz, right = (dx - dz) * S, on = -(dx + dz) * S;
      if (right < -15.5 * reach || right > 15.5 * reach || on < -9.5 * reach || on > 14 * reach || n >= MOST) continue;
      const i = clamp(z, 0, h - 1) * w + clamp(x, 0, w - 1), in_ = x >= 0 && z >= 0 && x < w && z < h, zone = corn ? corn[i]! : 0;
      if (zone && level.corn[zone]! > 0.3 && (in_ ? level.mown[i] === 0 : zone === CORN.beyond)) continue; // nobody sees the ground for the corn
      const o = n * 4, r = hash(x, z); C[o] = x; C[o + 1] = z; C[o + 2] = r; C[o + 3] = (r * 57.31) % 1; n++;
    }
    this.sward.geometry.instanceCount = n; this.sward.visible = n > 0;
    if (n > 0) { this.cells.clearUpdateRanges(); this.cells.addUpdateRange(0, n * 4); this.cells.needsUpdate = true; }
  }
}
/** A number of its own for every metre, 0 to 1. */
function hash(x: number, z: number): number { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }

/** Corners across the picture (x, to the right) and into it (z), metres from its middle. */
function net(): BufferGeometry {
  const nx = Math.ceil(SIDE * 2 / NET), nz = Math.ceil((AHEAD + BACK) / NET), at = new Float32Array((nx + 1) * (nz + 1) * 3), idx = new Uint32Array(nx * nz * 6); let o = 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { at[o++] = (i - Math.round(nx / 2)) * NET; at[o++] = 0; at[o++] = j * NET - Math.round(BACK / NET) * NET; }
  o = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; idx[o++] = a; idx[o++] = b; idx[o++] = c; idx[o++] = b; idx[o++] = e; idx[o++] = c; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(at, 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(at.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(new BufferAttribute(idx, 1)); return g;
}
/** One square metre: stalks in rows, each a narrow ribbon of two triangles. */
function stalks(light: boolean): InstancedBufferGeometry {
  const rng = new Rng(4177), at: number[] = [], foot: number[] = [], idx: number[] = [], n = light ? 48 : STALKS;
  for (let i = 0; i < n; i++) {
    const row = i % ROWS, rx = (Math.floor(i / ROWS) + rng.next()) / Math.ceil(n / ROWS), rz = (row + 0.5) / ROWS + rng.range(-0.018, 0.018), a = rng.next(), b = rng.next(), turn = rng.range(-0.5, 0.5), k = at.length / 3, w = light ? 1.5 : 1;
    for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) { at.push(u * w, v, turn); foot.push(rx, rz, a, b); }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('foot', new BufferAttribute(new Float32Array(foot), 4)); g.setAttribute('normal', new BufferAttribute(new Float32Array(at.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(new BufferAttribute(new Uint16Array(idx), 1)); return g;
}
