import { BufferAttribute, DataTexture, DoubleSide, DynamicDrawUsage, FrontSide, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter, Mesh, PlaneGeometry, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector2, type Material, type MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, attribute, cameraViewMatrix, float, fract, length, max, min, mix, output, positionWorld, pow, saturate, select, sin, smoothstep, texture, uniform, varying, vec2, vec3, vec4 } from './tsl.ts';
import { Rng, clamp } from '../core/math.ts';
import { SWAYS } from './pipeline.ts';
import type { Query } from '../core/ecs.ts';
import { Corpse, Fighter, Model, Motion, Transform } from '../game/components.ts';
import { CORN, marchAt, Mown } from '../game/corn.ts';
import type { Game } from '../game/game.ts';
import { solid } from './cheap.ts';
import type { KitPiece } from './kit.ts';
import type { View } from './view.ts';
import type { Sky } from './sky.ts';
import { AreaId } from '../game/ids.ts';
import { tonight } from '../game/weather.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** Stalks to a square metre, and how many square metres fit in one draw. */
const STALKS = 112, MOST = 900, TILES = 420;
/** The sheet that says which way the corn is pushed: cells on a side (a power of two), metres to a cell. It wraps round the camera. */
const SHEET = 128, STEP = 0.32;
/** What is left of a push after a sixtieth of a second, and how long a blow takes to lay it flat. */
const BACK = 0.955, FALLS = 0.35;
/** A push too small to see. */
const LEAST = 0.004;
/** What a corner belongs to. */
const STEM = 0, EAR = 1, POPPY = 2, CARD = 3;

/**
 * The corn of the Long Field, and the stubble beyond its hedges: whatever of either is near the camera, gathered from the plan by the
 * metre. A square metre of corn is one copy of the same hundred stalks, each of them shifted round by the copy's own numbers, so no two are
 * alike. Bodies push it aside: they write into a small sheet on the main thread, like the rings in the Weir's water, which the stalks read.
 * In the shadow of the sun a square metre is one jagged card.
 */
export class Crop {
  private readonly mesh: Mesh<InstancedBufferGeometry>;
  private readonly cells: InstancedBufferAttribute; private readonly looks: InstancedBufferAttribute;
  /** What the wind did to it since the last picture: one quad. */ private wind: Mesh | null = null;
  private readonly beyond: InstancedMesh[] = [];
  private readonly sheet = new Uint8Array(SHEET * SHEET * 4).fill(128);
  /** Per cell of the sheet: the push along x and z, and how far down. */
  private readonly push = new Float32Array(SHEET * SHEET * 3);
  private readonly bend: DataTexture;
  private readonly corner = new Int32Array(2);
  /** Time not yet run, how long anything still moves, where it was gathered (x, z), until when it falls, and the numbers it was gathered by. */
  private readonly state = new Float64Array(8);
  /** When a square metre went down, in seconds of the picture; 0 while it stands. */
  private readonly fell: Float32Array;
  private readonly people: Query;
  private readonly eye = uniform(new Vector2(-99, -99)) as N;
  private readonly focus = uniform(new Vector2()) as N;
  private clock = 1;

  constructor(v: View, g: Game, sky: Sky, kit: (name: string) => KitPiece, ground: Material, /** the ground has been laid by somebody else (fieldfloor.ts) */ laid = false) {
    const d = g.dungeon;
    this.people = g.world.query(Transform, Motion, Fighter, Model);
    this.fell = new Float32Array(d.w * d.h);
    this.bend = new DataTexture(this.sheet, SHEET, SHEET, RGBAFormat, UnsignedByteType);
    this.bend.wrapS = this.bend.wrapT = RepeatWrapping; this.bend.magFilter = this.bend.minFilter = LinearFilter; this.bend.needsUpdate = true;
    const geo = stalks(v.quality.lightModels);
    this.cells = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.looks = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    this.cells.setUsage(DynamicDrawUsage); this.looks.setUsage(DynamicDrawUsage);
    geo.setAttribute('cell', this.cells); geo.setAttribute('look', this.looks); geo.instanceCount = 0;
    const own = geo.userData['own'] as number, all = geo.index!.count, m = (this.mesh = new Mesh(geo, this.material(v, sky)));
    m.name = 'corn'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = true; m.receiveShadow = true;
    m.onBeforeShadow = () => { geo.setDrawRange(own, all - own); };
    m.onAfterShadow = () => { geo.setDrawRange(0, own); };
    v.scene.add(m);
    if (v.pipeline) {
      const w = (this.wind = new Mesh(new PlaneGeometry(2, 2), v.pipeline.swaying('way of corn', CORN.high, (p, share) => vec2(0.84, 0.54).mul(this.sway(p, float(0.5), v.time).sub(this.sway(p, float(0.5), v.pipeline.timeWas))).mul(share)))), { children } = v.pipeline.moving;
      w.name = 'way of corn'; w.frustumCulled = false; w.matrixAutoUpdate = false; v.pipeline.moving.add(w); children.unshift(children.pop()!); // under everybody who walks in it
    }
    if (!laid) for (const name of ['stubble_a', 'stubble_b', 'track_a']) {
      const g2 = kit(name).geometry.clone();
      g2.setAttribute('burn', new InstancedBufferAttribute(new Float32Array(TILES * 2), 2));
      const q = new InstancedMesh(g2, ground, TILES);
      q.name = `beyond ${name}`; q.frustumCulled = false; q.matrixAutoUpdate = false; q.receiveShadow = true; q.count = 0; q.visible = false;
      (q.instanceMatrix.array as Float32Array).fill(0);
      for (let i = 0; i < TILES; i++) for (const k of [0, 5, 10, 15]) (q.instanceMatrix.array as Float32Array)[i * 16 + k] = 1;
      this.beyond.push(q); v.scene.add(q);
    }
    this.state[2] = 1e9;
  }
  get textures() { return [this.bend]; }
  /** Moves the bare ground beyond the hedges to the end of what is drawn. */
  last(v: View) { for (const q of this.beyond) v.scene.add(q); }
  dispose(v: View) {
    if (this.wind) { this.wind.removeFromParent(); this.wind.geometry.dispose(); (this.wind.material as Material).dispose(); }
    v.scene.remove(this.mesh); this.mesh.geometry.dispose(); (this.mesh.material as Material).dispose(); this.bend.dispose();
    for (const q of this.beyond) { v.scene.remove(q); q.geometry.dispose(); q.dispose(); }
  }
  /** For the loading screen: one of everything. */
  showAll() { this.mesh.visible = true; this.mesh.geometry.instanceCount = Math.max(1, this.mesh.geometry.instanceCount); for (const q of this.beyond) { q.visible = true; q.count = Math.max(1, q.count); } this.state[2] = 1e9; }

  /** How far the wind bends the top of a stalk, metres. `own`: its own number; stalks beside each other go nearly together, so that one sum does for the way of all of them (`swaying` in pipeline.ts). */
  private sway(p: N, own: N, t: N): N {
    /** Wind in the corn (game/data/weather.ts). */ const waves = tonight.area === AreaId.Field && tonight.id === 2;
    const along: N = p.x.mul(0.84).add(p.y.mul(0.54)).toVar(), gust: N = sin(along.mul(waves ? 0.36 : 0.30).sub(t.mul(waves ? 2.1 : 1.15)).add(sin(p.y.mul(0.17).add(p.x.mul(0.06))).mul(1.8))).mul(0.5).add(0.5).toVar();
    return gust.mul(gust).mul(waves ? 0.42 : 0.17).add(sin(along.mul(1.7).sub(t.mul(waves ? 5.2 : 3.1)).add(own.mul(1.6))).mul(waves ? 0.05 : 0.028));
  }
  private material(v: View, sky: Sky): MeshStandardNodeMaterial {
    const m = solid(v.quality), t: N = v.time;
    m.name = 'corn'; m.userData['blades'] = 0.65; m.side = FrontSide; m.shadowSide = DoubleSide;
    // cell: where its corner is, how high it stands, how far it has fallen (more than 1: it burned). look: two numbers of its own, and which of its sides are open: 1 the lower along x (and z), 2 the upper, 3 both.
    const at: N = attribute('position', 'vec3'), root: N = attribute('root', 'vec4'), cell: N = attribute('cell', 'vec4'), look: N = attribute('look', 'vec4');
    const kind: N = root.w, own: N = root.z, high: N = saturate(at.y.mul(1 / CORN.high));
    const card: N = kind.greaterThan(CARD - 0.5), poppy: N = kind.sub(POPPY).abs().lessThan(0.5);
    const foot: N = cell.xy.add(select(card, root.xy, fract(root.xy.add(look.xy))));
    const down: N = saturate(cell.w), black: N = saturate(cell.w.sub(1));
    const world: N = Fn(() => {
      const p: N = foot.toVar(), h2: N = high.mul(high).toVar();
      const near: N = smoothstep(16, 19.5, max(p.x.sub(this.focus.x).abs(), p.y.sub(this.focus.y).abs())).oneMinus();
      const b: N = (texture(this.bend, p.div(SHEET * STEP)) as N).level(0).toVar();
      const pushed: N = b.xy.sub(0.502).mul(2).mul(near).toVar(), flat: N = b.z.sub(0.502).mul(2).max(0).mul(near).toVar();
      // The wind comes over the hill in long waves with short ones in them.
      const sway: N = this.sway(p, own, t);
      // Between the camera and her it ducks.
      const to: N = p.sub(this.eye).toVar(), nearer: N = to.x.add(to.y).mul(Math.SQRT1_2), side: N = to.x.sub(to.y).mul(Math.SQRT1_2).abs();
      const ducks: N = smoothstep(-0.3, 0.5, nearer).mul(smoothstep(1.5, 2.6, nearer).oneMinus()).mul(smoothstep(0.55, 1.25, side).oneMinus());
      const a: N = own.mul(37).add(look.x.mul(9)).toVar(), lie: N = vec2(sin(a), sin(a.add(1.571)));
      const y: N = at.y.mul(cell.z).mul(down.mul(0.90).oneMinus()).mul(flat.mul(0.72).oneMinus()).mul(ducks.mul(0.5).oneMinus()).mul(length(pushed).mul(0.22).oneMinus());
      const over: N = pushed.mul(h2).mul(0.95).add(vec2(0.84, 0.54).mul(sway).mul(h2).mul(down.oneMinus())).add(lie.mul(at.y).mul(down).mul(0.75)).mul(cell.z);
      const shown: N = select(poppy, select(fract(look.x.mul(7.31).add(look.y.mul(3.7))).greaterThan(0.74), float(1), float(0)), float(1)).toVar();
      // Where it ends, it ends raggedly.
      const u: N = p.sub(cell.xy).toVar(), low: N = fract(look.zw.mul(0.5)).greaterThan(vec2(0.25)), up: N = look.zw.greaterThan(vec2(1.5));
      const edge: N = min(min(select(low.x, u.x, float(1)), select(low.y, u.y, float(1))), min(select(up.x, u.x.oneMinus(), float(1)), select(up.y, u.y.oneMinus(), float(1))));
      shown.mulAssign(select(card, float(1), select(edge.lessThan(own.mul(own).mul(0.62)), float(0), float(1))));
      return vec3(p.x.add(at.x.mul(shown)).add(over.x), y.mul(shown).sub(shown.oneMinus()), p.y.add(at.z.mul(shown)).add(over.y));
    })();
    m.positionNode = world;
    const bends: N = varying(high.mul(high).mul(down.oneMinus()).mul(cell.z).clamp(0, 1), 'vBends'); m.outputNode = vec4(output.rgb, bends.mul(SWAYS).add(1));
    const vHigh: N = varying(high, 'vHigh'), vOwn: N = varying(own, 'vOwn'), vKind: N = varying(kind, 'vKind'), vBlack: N = varying(black, 'vBlack'), vDown: N = varying(down, 'vDown'), vFoot: N = varying(foot, 'vFoot');
    const patch: N = sin(vFoot.x.mul(0.41).add(sin(vFoot.y.mul(0.33)).mul(1.6))).mul(sin(vFoot.y.mul(0.37).add(vFoot.x.mul(0.11)))).mul(0.5).add(0.5);
    const deep: N = mix(float(0.10), float(1), pow(vHigh.max(0.001), 1.5));
    m.colorNode = Fn(() => {
      const ear: N = vKind.sub(EAR).abs().lessThan(0.5), stem: N = mix(vec3(0.21, 0.15, 0.045), vec3(0.40, 0.26, 0.085), vHigh);
      const c: N = select(ear, mix(vec3(0.46, 0.285, 0.085), vec3(0.62, 0.42, 0.17), vOwn), stem.mul(vOwn.mul(0.5).add(0.72))).toVar();
      c.mulAssign(mix(vec3(0.74, 0.80, 0.70), vec3(1.10, 1.02, 0.92), patch));
      c.assign(select(vKind.sub(POPPY).abs().lessThan(0.5), vec3(0.62, 0.035, 0.018), c));
      return mix(c.mul(mix(deep, float(0.62), vDown)), vec3(0.018, 0.014, 0.012), vBlack.mul(0.92));
    })();
    // Straw is glossy, an ear is all beard; no two stalks the same, and ash is dull.
    m.roughnessNode = mix(select(vKind.sub(EAR).abs().lessThan(0.5), float(0.86), float(0.70)).add(vOwn.sub(0.5).mul(0.16)), float(0.97), vBlack); m.metalnessNode = float(0);
    // It stands for all of itself: lit from above and a little from wherever it leans. The sun comes through the ears.
    const n: N = varying(vec3(sin(own.mul(41)).mul(0.42).add(0.10), 0.86, sin(own.mul(67)).mul(0.42).add(0.10)), 'vCornUp');
    const nv: N = cameraViewMatrix.mul(vec4(n, 0)).xyz;
    m.normalNode = nv.div(max(length(nv), 0.1));
    m.emissiveNode = vec3(0.62, 0.34, 0.095).mul(sky.irradianceAt(positionWorld)).mul(vHigh.mul(vHigh).mul(vHigh)).mul(vBlack.oneMinus()).mul(vDown.oneMinus()).mul(0.055);
    // It throws no shadow on itself, which would only flicker: what counts for it is what stands higher.
    const L: N = sky.direction, lift: N = max(float(CORN.high + 0.15).sub(positionWorld.y), 0).div(max(L.y, 0.2));
    m.receivedShadowPositionNode = positionWorld.add(L.mul(lift));
    return m;
  }

  /** `dt` in seconds of the picture; `reach` is the camera's distance over the usual one. Nothing here makes anything. */
  frame(v: View, g: Game, dt: number, reach: number) {
    const s = this.state, { level } = g, who = g.player, fx = v.focusX - 2, fz = v.focusZ - 2;
    this.clock += dt;
    (this.focus.value as Vector2).set(fx, fz);
    if (who >= 0) (this.eye.value as Vector2).set(Transform.x[who]!, Transform.z[who]!);
    this.follow(Math.floor(fx / STEP) - SHEET / 2, Math.floor(fz / STEP) - SHEET / 2);
    s[0] = Math.min(0.05, s[0]! + dt);
    let ran = false;
    while (s[0]! >= 1 / 60) { s[0] = s[0]! - 1 / 60; this.tread(g); if (s[1]! > 0) { this.rise(); ran = true; } }
    if (ran) this.bend.needsUpdate = true;
    if (s[5] !== level.felled) { s[5] = level.felled; s[4] = this.clock + FALLS + 0.1; }
    // A row that walks is in another place in every picture, and has to be cleared away after it.
    if (g.time < level.march.until) s[4] = this.clock + 0.1;
    const h = level.corn, sum = h[1]! + h[2]! * 3 + h[3]! * 7 + (g.home.inside ? 100 : 0);
    if (Math.abs(v.focusX - s[2]!) + Math.abs(v.focusZ - s[3]!) > 1 || this.clock < s[4]! || sum !== s[6] || reach !== s[7]) { s[2] = v.focusX; s[3] = v.focusZ; s[6] = sum; s[7] = reach; this.gather(v, g, reach); }
  }

  /** Clears the rows and columns the sheet comes to lie on when it moves along. */
  private follow(x: number, z: number) {
    const c = this.corner, dx = x - c[0]!, dz = z - c[1]!, p = this.push, s = this.sheet, M = SHEET - 1;
    if (dx === 0 && dz === 0) return;
    c[0] = x; c[1] = z;
    if (Math.abs(dx) >= SHEET || Math.abs(dz) >= SHEET) { p.fill(0); s.fill(128); this.state[1] = Math.max(1, this.state[1]!); return; }
    for (let i = 0; i < Math.abs(dx); i++) { const k = (dx > 0 ? x + SHEET - 1 - i : x + i) & M; for (let j = 0; j < SHEET; j++) { const o = j * SHEET + k; p[o * 3] = p[o * 3 + 1] = p[o * 3 + 2] = 0; s[o * 4] = s[o * 4 + 1] = s[o * 4 + 2] = 128; } }
    for (let i = 0; i < Math.abs(dz); i++) { const k = ((dz > 0 ? z + SHEET - 1 - i : z + i) & M) * SHEET; p.fill(0, k * 3, (k + SHEET) * 3); s.fill(128, k * 4, (k + SHEET) * 4); }
  }
  /** Whoever stands in it leans it away from themselves, and wider the faster they go. */
  private tread(g: Game) {
    const { people, push: p, corner } = this, d = g.dungeon, corn = d.corn!, M = SHEET - 1;
    for (let i = 0; i < people.count; i++) {
      const e = people.ids[i]!, x = Transform.x[e]!, z = Transform.z[e]!, cx = Math.round(x / STEP), cz = Math.round(z / STEP);
      if (cx - corner[0]! < 5 || cz - corner[1]! < 5 || cx - corner[0]! > SHEET - 6 || cz - corner[1]! > SHEET - 6) continue;
      if (Model.hidden[e]) continue;
      const zone = corn[Math.floor(z) * d.w + Math.floor(x)]!, X = Math.floor(x), Z = Math.floor(z);
      if (!zone && !corn[Z * d.w + X + 1] && !corn[Z * d.w + X - 1] && !corn[(Z + 1) * d.w + X] && !corn[(Z - 1) * d.w + X]) continue;
      const mx = x - Transform.px[e]!, mz = z - Transform.pz[e]!, v = Math.min(6, Math.sqrt(mx * mx + mz * mz) * 60), lying = g.world.has(e, Corpse) ? 0.35 : 1;
      const r = (0.42 + Motion.radius[e]! * 0.9 + v * 0.045) * (e === g.player ? 1.15 : 1), k = Math.ceil(r / STEP);
      for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) {
        const ux = (cx + a) * STEP - x, uz = (cz + b) * STEP - z, q = Math.sqrt(ux * ux + uz * uz);
        if (q > r) continue;
        const w = (1 - q / r) * lying, o = (((cz + b) & M) * SHEET + ((cx + a) & M)) * 3, far = Math.max(q, 0.05), much = Math.min(1, w * 1.9);
        // Away from the body, and with it.
        const px = (ux / far) * much * 0.8 + mx * 60 * 0.07 * w, pz = (uz / far) * much * 0.8 + mz * 60 * 0.07 * w;
        p[o] = p[o]! + (clamp(px, -1, 1) - p[o]!) * 0.3; p[o + 1] = p[o + 1]! + (clamp(pz, -1, 1) - p[o + 1]!) * 0.3; p[o + 2] = Math.max(p[o + 2]!, Math.min(1, w * 1.5));
      }
      this.state[1] = 200;
    }
  }
  /** Lets everything come up a little, and writes down how it lies now. What stands straight costs a look and no more. */
  private rise() {
    const { push: p, sheet: s } = this;
    for (let a = 0, b = 0; b < s.length; a += 3, b += 4) {
      let x = p[a]!, z = p[a + 1]!, d = p[a + 2]!;
      if (x === 0 && z === 0 && d === 0) continue;
      x *= BACK; z *= BACK; d *= BACK;
      // Less than half a step of the texture is nothing.
      if (x < LEAST && x > -LEAST && z < LEAST && z > -LEAST && d < LEAST) x = z = d = 0;
      p[a] = x; p[a + 1] = z; p[a + 2] = d;
      s[b] = x * 127 + 128; s[b + 1] = z * 127 + 128; s[b + 2] = d * 127 + 128;
    }
    this.state[1] = this.state[1]! - 1;
  }

  /** The camera looks along (-x, -z), so what it sees of the ground is a rectangle turned 45 degrees: every metre in it is asked. */
  private gather(v: View, g: Game, reach: number) {
    const { level } = g, d = g.dungeon, { w, h } = d, corn = d.corn!, mown = level.mown, high = level.corn, C = this.cells.array as Float32Array, K = this.looks.array as Float32Array, tiles = this.beyond;
    const span = Math.ceil(24 * reach), X = Math.floor(v.focusX), Z = Math.floor(v.focusZ), side = 15.5 * reach, ahead = 13.5 * reach, back = 9.5 * reach, home = g.home.inside, marching = g.time < level.march.until;
    let n = 0; const count = this.count; count.fill(0);
    // The camera stands on the side of larger x and z: from there backwards, so that what is near is drawn first and hides the rest before it costs anything.
    if (!home) for (let z = Z + span; z >= Z - span; z--) for (let x = X + span; x >= X - span; x--) {
      const dx = x + 0.5 - v.focusX, dz = z + 0.5 - v.focusZ, right = (dx - dz) * Math.SQRT1_2, on = -(dx + dz) * Math.SQRT1_2;
      // Room to spare only towards the sun, from where shadows still reach into the picture.
      if (right < -side - 1.5 || right > side + 0.5 || on < -back - 0.2 || on > ahead + 1) continue;
      // Past the edge of the plan it goes on as it was at the edge.
      const i = clamp(z, 0, h - 1) * w + clamp(x, 0, w - 1), inside = x >= 0 && z >= 0 && x < w && z < h, zone = corn[i]!;
      const walks = marching && inside ? marchAt(level.march, g.time, x + 0.5, z + 0.5) : 0;
      if (walks > 0.05 && n < MOST && walks >= (mown[i] === 0 ? high[zone]! : 0)) {
        const o = n * 4, r = hash(x, z);
        C[o] = x; C[o + 1] = z; C[o + 2] = walks * (0.9 + 0.2 * r); C[o + 3] = 0; K[o] = r; K[o + 1] = (r * 57.31) % 1; K[o + 2] = K[o + 3] = 0;
        n++;
      } else
      if (zone && high[zone]! > 0.02 && n < MOST && (inside || zone === CORN.beyond)) {
        const o = n * 4, r = hash(x, z), flat = inside ? mown[i]! : 0;
        let f = 0;
        if (flat !== Mown.No) { if (this.fell[i] === 0) this.fell[i] = this.clock; const k = Math.min(1, (this.clock - this.fell[i]!) / FALLS); f = k * k * (flat === Mown.Burnt ? 1.9 : 0.96); if (flat === Mown.Burnt && f < 1) f = Math.min(1, f); } else if (this.fell[i] !== 0) this.fell[i] = 0;
        C[o] = x; C[o + 1] = z; C[o + 2] = high[zone]! * (0.9 + 0.2 * r); C[o + 3] = f;
        K[o] = r; K[o + 1] = (r * 57.31) % 1; K[o + 2] = this.open(corn, high, mown, w, h, x - 1, z) + this.open(corn, high, mown, w, h, x + 1, z) * 2; K[o + 3] = this.open(corn, high, mown, w, h, x, z - 1) + this.open(corn, high, mown, w, h, x, z + 1) * 2;
        n++;
      }
      // Two metres to a tile, on whatever has no floor of its own.
      if ((x & 1) || (z & 1) || tiles.length === 0) continue;
      const bare = inside && x + 1 < w && z + 1 < h ? (d.roomOf[i] ? 0 : 1) + (d.roomOf[i + 1] ? 0 : 1) + (d.roomOf[i + w] ? 0 : 1) + (d.roomOf[i + w + 1] ? 0 : 1) : 4;
      if (bare === 0) continue;
      const which = bare < 4 || zone === CORN.beyond || zone === CORN.standing ? 2 : hash(x + 7, z) < 0.6 ? 0 : 1, q = tiles[which]!, m = count[which]!;
      if (m >= TILES) continue;
      count[which] = m + 1;
      const M = q.instanceMatrix.array as Float32Array, o = m * 16;
      M[o + 12] = x + 1; M[o + 13] = bare < 4 ? -0.035 : -0.012; M[o + 14] = z + 1;
    }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (this.wind) this.wind.visible = n > 0;
    if (n > 0) { this.cells.clearUpdateRanges(); this.cells.addUpdateRange(0, n * 4); this.cells.needsUpdate = true; this.looks.clearUpdateRanges(); this.looks.addUpdateRange(0, n * 4); this.looks.needsUpdate = true; }
    for (let k = 0; k < tiles.length; k++) { const q = tiles[k]!, m = count[k]!; q.count = m; q.visible = m > 0; if (m > 0) { q.instanceMatrix.clearUpdateRanges(); q.instanceMatrix.addUpdateRange(0, m * 16); q.instanceMatrix.needsUpdate = true; } }
  }
  /** 1 where nothing stands. Past the edge of the plan it is as at the edge. */
  private open(corn: Uint8Array, high: Float32Array, mown: Uint8Array, w: number, h: number, x: number, z: number) { const i = clamp(z, 0, h - 1) * w + clamp(x, 0, w - 1); return corn[i] === 0 || high[corn[i]!]! <= 0.02 || mown[i] !== 0 ? 1 : 0; }
  private readonly count = new Int32Array(3);
}
/** A number of its own for every metre, 0 to 1. */
function hash(x: number, z: number): number { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }

/** One square metre: stalks with a leaf and an ear each, a poppy or two, and behind them the card for the shadows. */
function stalks(light: boolean): InstancedBufferGeometry {
  const rng = new Rng(8121), at: number[] = [], root: number[] = [], idx: number[] = [], n = light ? 44 : STALKS, side = Math.ceil(Math.sqrt(n));
  const corner = (x: number, y: number, z: number, rx: number, rz: number, own: number, kind: number) => { at.push(x, y, z); root.push(rx, rz, own, kind); return at.length / 3 - 1; };
  // The camera never turns: what is thin is laid across its view, a little this way and that.
  for (let i = 0; i < n; i++) {
    const rx = ((i % side) + rng.range(0.1, 0.9)) / side, rz = (Math.floor(i / side) + rng.range(0.1, 0.9)) / side, own = rng.next(), a = -Math.PI / 4 + rng.range(-0.55, 0.55), c = Math.cos(a), s = Math.sin(a);
    const high = CORN.high * rng.range(0.80, 1.06), w = (light ? 0.030 : 0.0125), lx = rng.range(-0.07, 0.07), lz = rng.range(-0.07, 0.07), neck = high - 0.17;
    const p = (u: number, y: number, k: number) => corner(c * u + lx * (y / high), y, s * u + lz * (y / high), rx, rz, own, k);
    // Stem: one long triangle upside down, thickest where it is seen.
    idx.push(p(0, 0, STEM), p(w, neck, STEM), p(-w, neck, STEM));
    // Leaf, hanging over.
    const leaf = light ? 0.05 : 0.026, l = rng.range(0.1, 0.24) * (rng.chance(0.5) ? 1 : -1), ly = high * rng.range(0.42, 0.68);
    if (l > 0) idx.push(p(0, ly - leaf, STEM), p(l, ly - 0.03, STEM), p(0, ly + leaf, STEM)); else idx.push(p(0, ly + leaf, STEM), p(l, ly - 0.03, STEM), p(0, ly - leaf, STEM));
    // Ear: a long lozenge, nodding, and the beard of it.
    const nod = rng.range(-0.075, 0.075), e = light ? 0.038 : 0.0205, lo = p(0, neck - 0.02, EAR), up = p(nod, high + 0.03, EAR), ri = p(e + nod * 0.4, neck + 0.09, EAR), le = p(-e + nod * 0.4, neck + 0.09, EAR);
    idx.push(lo, ri, up, lo, up, le);
    if (!light) for (const q of [-1, 1]) { const y = neck + 0.06 + rng.range(0, 0.04), u = nod * 0.6 + q * 0.012; idx.push(p(u - 0.006, y, EAR), p(u + 0.006, y, EAR), p(nod * 1.5 + q * rng.range(0.002, 0.020), high + rng.range(0.06, 0.15), EAR)); }
  }
  for (let i = 0; i < 3; i++) {
    const rx = rng.next(), rz = rng.next(), own = rng.next(), y = CORN.high * rng.range(0.86, 0.98), r = 0.055, m = corner(0, y - 0.02, 0, rx, rz, own, POPPY), ring: number[] = [];
    for (let k = 0; k < 5; k++) ring.push(corner(Math.sin(k * 1.2566) * r, y + 0.02, Math.cos(k * 1.2566) * r, rx, rz, own, POPPY));
    for (let k = 0; k < 5; k++) idx.push(m, ring[k]!, ring[(k + 1) % 5]!);
  }
  const own = idx.length, X = 0.4, Z = 0.92; // across the light, which comes from the left
  const p = (u: number, y: number) => corner(0, y, 0, 0.5 + X * u * 0.62, 0.5 + Z * u * 0.62, 0.5, CARD);
  const a = p(-1, 0), b = p(1, 0), c = p(1, CORN.high * 0.8), d = p(-1, CORN.high * 0.8);
  idx.push(a, b, c, a, c, d);
  for (let k = 0; k < 5; k++) idx.push(p(-1 + k * 0.4, CORN.high * 0.78), p(-0.6 + k * 0.4, CORN.high * 0.78), p(-0.82 + k * 0.4, CORN.high * rng.range(0.95, 1.08)));
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('root', new BufferAttribute(new Float32Array(root), 4));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(at.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(new BufferAttribute(new Uint16Array(idx), 1)); g.userData['own'] = own; g.setDrawRange(0, own);
  return g;
}
