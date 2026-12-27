/**
 * What the Night of the Notice looks like beside the abbey's kit (docs/NOTICE.md): a thousand small candles, shelves of them, names in gold over the niches,
 * bells that swing, banners, light in the windows, dusk before the door and a road in the morning behind it. What burns is written in `hall`
 * (game/notice/hall.ts) by the rules; here it takes its time to go out.
 */
import { InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshStandardNodeMaterial, PlaneGeometry, Vector2, type BufferGeometry } from 'three/webgpu';
import { atan, attribute, float, mix, normalView, sin, smoothstep, texture, transformNormalToView, varying, vec2, vec3 } from 'three/tsl';
import { clamp, damp, smooth } from '../../core/math.ts';
import type { View } from '../../engine/view.ts';
import type { Game } from '../../game/game.ts';
import { hall } from '../../game/notice/hall.ts';
import { DOWN, HallRoom, HUNG, NICHE, STRIDE, type NoticeSpec } from '../../world/hallnet.ts';
import { Instances } from '../buffer.ts';
import type { Fx } from '../index.ts';
import type { JobFx } from '../jobs.ts';
import { bare, calm, metal, relief, run } from '../../engine/matter.ts';
import { Props } from '../nights/props.ts';
import type { Rgb } from '../palette.ts';
import { rnd, spread } from '../particles.ts';
import { smoke, wisp } from '../recipes.ts';
import { makeNoise } from '../textures.ts';
import { bannerGeometry, bellGeometry, capGeometry, copingGeometry, crownGeometry, frameGeometry, HANGS, morningGeometry, nicheGeometry, NAME_COLUMNS, NAME_ROWS, namesTexture, runnerGeometry, shelfGeometry, tuftGeometry, tufts, windowGeometry } from './hallart.ts';
import { beyondGeometry, houseGeometry } from './roadart.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const WHITE: Rgb = [1, 1, 1], SLATE: Rgb = [0.12, 0.13, 0.15], HEATH: Rgb = [0.060, 0.066, 0.052];
const DYES: readonly Rgb[] = [[0.36, 0.045, 0.040], [0.055, 0.085, 0.24], [0.40, 0.33, 0.22]];
/** Farther than that nobody sees them; how much of the picture's depth is reached upwards. */
const FAR = 25, TILE = 16;
/** How fast a room follows what is wished of it, a name goes, and the bells come to rest, a second. */
const FOLLOWS = 0.9, GOES = 1.5, RESTS = 0.35;
const F = 8;

/** Wax only: the flames are everybody's (engine/flames.ts). */
class Wax {
  readonly mesh: Mesh; readonly inst: Instances; readonly n: number;
  constructor(from: Float32Array) {
    const pts = [1.9, 0, 1.75, 0.012, 1.15, 0.03, 1, 0.09, 0.97, 0.9, 0.9, 1, 0.55, 0.985, 0.0001, 0.94], l: Vector2[] = []; for (let i = 0; i < pts.length; i += 2) l.push(new Vector2(pts[i]!, pts[i + 1]!));
    this.n = from.length / STRIDE; this.inst = new Instances(new LatheGeometry(l, 10), this.n, ['c0', 'c1']);
    const d = this.inst.data; for (let i = 0; i < this.n; i++) { const o = i * F, q = i * STRIDE, tall = from[q + 3]!; d[o] = from[q]!; d[o + 1] = from[q + 1]!; d[o + 2] = from[q + 2]!; d[o + 3] = tall; d[o + 4] = 0.026 + 0.045 * Math.min(0.5, tall) + (i * 0.618 % 1) * 0.014; d[o + 5] = 1; d[o + 6] = i * 0.377 % 1; }
    const m = new MeshStandardNodeMaterial(); m.name = 'fx hall wax';
    const c0: N = attribute('c0', 'vec4'), c1: N = attribute('c1', 'vec4'), p: N = attribute('position', 'vec3'), nr: N = attribute('normal', 'vec3');
    // What it stands in has run where the board or the stone let it, and no two alike.
    const out: N = p.x.mul(p.x).add(p.z.mul(p.z)).sqrt(), turn: N = atan(p.z, p.x.add(1e-4)), spilt: N = smoothstep(1.05, 1.9, out).mul(sin(turn.mul(2).add(c1.z.mul(41))).mul(0.17).add(sin(turn.mul(3).add(c1.z.mul(23))).mul(0.08)).sub(0.10)).add(1).mul(c1.x); // shader-ok: a ring of points round an axis, the two on it are moved a hair
    m.positionNode = vec3(p.x.mul(spilt), p.y.mul(c0.w), p.z.mul(spilt)).add(c0.xyz);
    const nw: N = varying(nr, 'hwNormal'), up: N = varying(p.y, 'hwUp'), burns: N = varying(c1.y, 'hwBurns'), own: N = varying(c1.z, 'hwOwn');
    // Each has run in its own way, and is dull where nobody has warmed it since.
    const at: N = varying(p, 'hwAt'), wide: N = varying(c1.x, 'hwWide'), ran: { high: N; rough: N; tone: N } = run(makeNoise(), vec2(at.x.add(at.z.mul(0.8)).mul(wide).mul(3).add(own.mul(5)), up.mul(0.5).add(own.mul(3))));
    m.normalNode = relief(transformNormalToView(nw.div(nw.length().max(1e-4))), ran.high.mul(0.30));
    m.colorNode = mix(vec3(0.66, 0.50, 0.29), vec3(0.80, 0.70, 0.52), own).mul(ran.tone).min(0.8); m.roughnessNode = calm(ran.rough); m.metalnessNode = float(0);
    // Its own light goes a good way down into it.
    m.emissiveNode = vec3(1.0, 0.36, 0.075).mul(up.mul(up).mul(1.0).add(0.10)).mul(burns);
    this.mesh = new Mesh(this.inst.geometry, m); this.mesh.name = m.name; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.receiveShadow = true;
    this.inst.geometry.instanceCount = this.n; this.inst.upload(0, this.n); this.inst.flush();
  }
}
/** A name to every niche, all on one sheet: gold as long as it is there, and then the stone. */
class Names {
  readonly mesh: Mesh; readonly inst: Instances; readonly n: number;
  constructor(spec: NoticeSpec) {
    this.n = spec.niches.length; this.inst = new Instances(new PlaneGeometry(0.94, 0.235), Math.max(1, this.n), ['m0', 'm1']);
    const d = this.inst.data; spec.niches.forEach((q, i) => { const o = i * F, off = NICHE.deep + 0.006; d.set([q.x + Math.sin(q.rot) * off, q.y, q.z + Math.cos(q.rot) * off, 1, i % NAME_COLUMNS, Math.floor(i / NAME_COLUMNS) % NAME_ROWS, Math.sin(q.rot), Math.cos(q.rot)], o); });
    const m = new MeshStandardNodeMaterial(); m.name = 'fx hall names'; m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
    const m0: N = attribute('m0', 'vec4'), m1: N = attribute('m1', 'vec4'), p: N = attribute('position', 'vec3'), at: N = attribute('uv', 'vec2');
    m.positionNode = vec3(p.x.mul(m1.w), p.y, p.x.mul(m1.z).negate()).add(m0.xyz);
    const nw: N = varying(vec3(m1.z, 0, m1.w), 'hnNormal'); m.normalNode = transformNormalToView(nw.div(nw.length().max(1e-4)));
    const cell: N = varying(vec2(at.x.add(m1.x).div(NAME_COLUMNS), at.y.oneMinus().add(m1.y).div(NAME_ROWS)), 'hnCell'), there: N = varying(m0.w, 'hnThere'), t: N = smoothstep(0.28, 0.62, texture(namesTexture(), cell).r); // shader-ok: two numbers that are never zero
    // Leaf laid into a cut letter: it is gold and nothing else, and its edges are where the light catches.
    m.normalNode = relief(m.normalNode as N, t.mul(-0.004)); m.colorNode = vec3(0.95, 0.60, 0.19); m.roughnessNode = calm(float(0.34)); m.metalnessNode = float(1); m.emissiveNode = vec3(1.0, 0.50, 0.12).mul(there.mul(there)).mul(2.1);
    m.opacityNode = t.mul(there);
    this.mesh = new Mesh(this.inst.geometry, m); this.mesh.name = m.name; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
    this.inst.geometry.instanceCount = Math.max(1, this.n); this.inst.upload(0, this.n); this.inst.flush();
  }
}
/** Bronze as Props would have it, but turned about any axis. */
function plain(g: BufferGeometry, name: string, n: number): InstancedMesh {
  const m = new MeshStandardNodeMaterial(); m.name = name; const stuff: N = varying(attribute('stuff', 'vec4'), 'hbStuff'); const at: N = varying(attribute('position', 'vec3'), 'hbAt'), read: N = texture(makeNoise(), vec2(at.x.add(at.z.mul(0.7)), at.y).mul(1.3)).toVar(), green: N = smoothstep(0.52, 0.72, read.x).mul(0.7).toVar();
  // Cast, turned and never polished since: brown where hands have been, green where rain gets in.
  m.colorNode = mix(bare(varying(attribute('dye', 'vec3'), 'hbDye'), stuff.y).mul(read.y.mul(0.5).add(0.72)), vec3(0.055, 0.125, 0.095), green); m.normalNode = relief(normalView, read.y.mul(0.003).add(green.mul(0.002))); m.roughnessNode = calm(stuff.x.add(green.mul(0.35)).add(read.y.sub(0.5).mul(0.2)).clamp(0.2, 1)); m.metalnessNode = metal(stuff.y).mul(green.oneMinus());
  const mesh = new InstancedMesh(g, m, n); mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; return mesh;
}
export class HallFx implements JobFx {
  private readonly fx: Fx; private readonly spec: NoticeSpec | null;
  private readonly props: Props[] = []; private readonly shelf: Props; private readonly niche: Props; private readonly frame_: Props; private readonly banner: Props; private readonly coping: Props; private readonly cap: Props; private readonly window: Props; private readonly crown: Props; private readonly runner: Props; private readonly morning: Props; private readonly house: Props; private readonly beyond: Props; /** The grass by the last road: laid once, and never again asked for. */ private readonly sward: Props;
  private wax: Wax | null = null; private names: Names | null = null; private bells: InstancedMesh | null = null;
  /** Where stone is laid along the low walls: x, z, turn, and 1 for a corner. */
  private stones = new Float32Array(0); private readonly name = new Float32Array(80).fill(1);
  /** Which way the row of rooms runs, and what is across it. */
  private readonly way = new Float32Array(4);
  private ringing = 1; private swing = 0; private beat = 0; private first = true;
  private readonly flame = new Float32Array(6); private readonly m = new Matrix4(); private readonly turn = new Matrix4();

  constructor(fx: Fx, v: View, g: Game) {
    this.fx = fx; const n = makeNoise(), S = (this.spec = g.dungeon.notice ?? null), make = (name: string, geometry: BufferGeometry, cap: number, shadow: boolean) => { const p = new Props(`fx hall ${name}`, geometry, cap, n, shadow); p.add(v.scene); this.props.push(p); return p; };
    this.shelf = make('shelf', shelfGeometry(), 8, true); this.niche = make('niche', nicheGeometry(), 80, false); this.frame_ = make('frame', frameGeometry(), 3, true); this.banner = make('banner', bannerGeometry(), 24, true); this.coping = make('coping', copingGeometry(), 90, false); this.cap = make('cap', capGeometry(), 40, false);
    this.crown = make('crown', crownGeometry(), 12, false); this.window = make('window', windowGeometry(), 6, false); this.runner = make('runner', runnerGeometry(), 40, false); this.morning = make('morning', morningGeometry(), 1, false); this.house = make('house', houseGeometry(), 1, false); this.beyond = make('heath', beyondGeometry(), 16, false);
    this.sward = new Props('fx hall sward', tuftGeometry(), TUFTS, n, false); this.sward.add(v.scene); if (S) this.sow(S);
    if (!S) return;
    this.wax = new Wax(S.candles); this.names = new Names(S); this.bells = plain(bellGeometry(), 'fx hall bells', Math.max(1, S.bells.length)); v.scene.add(this.wax.mesh, this.names.mesh, this.bells);
    const d = g.dungeon, P = d.pieces, low = d.pieceNames.indexOf('wall_low'), stub = d.pieceNames.indexOf('corner_low'), list: number[] = [];
    for (let i = 0; i < P.count; i++) if (P.piece[i] === low || P.piece[i] === stub) list.push(P.x[i]!, P.z[i]!, P.rot[i]!, P.piece[i] === stub ? 1 : 0);
    this.stones = Float32Array.from(list);
    const a = S.rooms[0]!, b = S.rooms[1]!, l = Math.max(1, Math.hypot(b.x - a.x, b.z - a.z)); this.way.set([(b.x - a.x) / l, (b.z - a.z) / l, -(b.z - a.z) / l, (b.x - a.x) / l]);
    this.attach();
  }
  attach() { this.name.fill(1); for (let i = 0; i < this.name.length; i++) this.name[i] = hall.names[i]!; hall.now.set(hall.light); this.ringing = hall.bells; this.beat = 0; this.first = true; }
  event() { return false; }

  private put(p: Props, x: number, y: number, z: number, rot: number, own: Rgb, glow = 0, size = 1) { const q = p.q; q[0] = x; q[1] = y; q[2] = z; q[3] = size; q[4] = ((rot % 6.28319) + 6.28319) % 6.28319; q[5] = glow; p.put(own); }
  private near(x: number, z: number, more: number, warm: boolean) { return warm || Math.max(Math.abs(x - this.fx.px), Math.abs(z - this.fx.pz)) < FAR + more; }

  frame(v: View, g: Game, _alpha: number, warm: boolean) {
    const S = this.spec, { fx, props, flame: f } = this, dt = fx.dt, t = fx.time; if (!S || !this.wax || !this.names || !this.bells) return;
    for (let i = 0; i < hall.now.length; i++) { const to = hall.light[i]!, was = hall.now[i]!; hall.now[i] = Math.abs(to - was) < 0.002 ? to : was + clamp(to - was, -dt * FOLLOWS, dt * FOLLOWS) * 0.6 + (to - was) * Math.min(1, dt * 0.8); }
    if (hall.beat > 0) { this.beat = hall.beat; hall.beat = 0; } this.beat = damp(this.beat, 0, 2.2, dt);
    for (let i = 0; i < props.length; i++) props[i]!.begin();

    for (let i = 0; i < S.shelves.length; i++) { const q = S.shelves[i]!; if (this.near(q.x, q.z, 2, warm)) this.put(this.shelf, q.x, 0, q.z, q.rot, WHITE); }
    for (let i = 0; i < S.banners.length; i++) { const q = S.banners[i]!; if (this.near(q.x, q.z, 1, warm)) this.put(this.banner, q.x, 0, q.z, q.rot, DYES[q.dye]!); }
    for (let i = 0; i < this.stones.length; i += 4) { const x = this.stones[i]!, z = this.stones[i + 1]!; if (this.near(x, z, 0, warm)) this.put(this.stones[i + 3] ? this.cap : this.coping, x, 0, z, this.stones[i + 2]!, WHITE); }
    for (let i = 0; i < S.crowns.length; i++) { const q = S.crowns[i]!; if (this.near(q.x, q.z, 2, warm)) this.put(this.crown, q.x, HUNG, q.z, q.rot, WHITE); }
    this.dying(S, dt);
    for (let i = 0; i < S.niches.length; i++) {
      const q = S.niches[i]!, k = this.name[i]! * hall.now[HallRoom.Names]!; if (!this.near(q.x, q.z, 0, warm)) continue;
      this.put(this.niche, q.x, q.y - 0.14, q.z, q.rot, WHITE, k * (0.92 + 0.08 * Math.sin(t * 5.3 + i * 1.7)));
      const s = Math.sin(q.rot), c = Math.cos(q.rot); f[0] = q.x + s * NICHE.deep * 0.6 + c * 0.17; f[1] = q.y + 0.27; f[2] = q.z + c * NICHE.deep * 0.6 - s * 0.17; f[3] = 0.2; f[4] = i * 0.37 % 1; f[5] = k; v.flames.put(f, 0);
    }
    // The middle of the Row has a carpet, and so has the way up to the great candle.
    const ax = this.way[0]!, az = this.way[1]!, bx = this.way[2]!, bz = this.way[3]!, turned = Math.atan2(ax, az);
    for (let r = HallRoom.Names as number; r <= HallRoom.Keeping; r += 3) { const R = S.rooms[r]!, long = Math.max(R.w, R.d); for (let u = -long / 2 + 1; u < (r === HallRoom.Keeping ? long * 0.5 - 7 : long / 2); u += 2) { const x = R.x + ax * u, z = R.z + az * u; if (this.near(x, z, 1, warm)) this.put(this.runner, x, 0, z, turned, WHITE); } }
    this.bell(S, g, dt, warm);
    this.outside(v, S, warm, ax, az, bx, bz);
    for (let i = 0; i < props.length; i++) props[i]!.end(warm);
    this.burn(v, S, t, warm); this.first = false;
  }
  /** Names go over a second or so, the last of the light in the letters with them. */
  private dying(S: NoticeSpec, dt: number) {
    const N = this.names!, d = N.inst.data; let any = this.first;
    for (let i = 0; i < S.niches.length; i++) {
      const to = hall.names[i]!, was = this.name[i]!; if (to === was && !this.first) continue;
      const now = to > was ? 1 : Math.max(to, was - dt * GOES); this.name[i] = now; d[i * F + 3] = now * now * (3 - 2 * now); any = true;
      if (was > 0.5 && now <= 0.5) { const q = S.niches[i]!; for (let k = 0; k < 2; k++) this.fx.parts.spawn(wisp, q.x + Math.sin(q.rot) * 0.2 + spread(0.04), q.y + 0.4, q.z + Math.cos(q.rot) * 0.2 + spread(0.04), 0, 0.4, 0, 1.1, k * 0.15); }
    }
    if (any) { N.inst.upload(0, N.n); N.inst.flush(); }
  }
  private sow(S: NoticeSpec) {
    const o = S.out, dx = o.foot.x - o.top.x, dz = o.foot.z - o.top.z, l = Math.max(1, Math.hypot(dx, dz)), ex = dx / l, ez = dz / l, turn = Math.atan2(ex, ez), s = Math.sin(turn), c = Math.cos(turn), q = this.sward.q; this.sward.begin();
    for (const [x, y, z, size, own, r, g, b] of tufts(TUFTS)) { q[0] = o.top.x + ex + x * c + z * s; q[1] = y; q[2] = o.top.z + ez + z * c - x * s; q[3] = size; q[4] = own; q[5] = 0; this.sward.put([r, g, b]); }
    this.sward.end(true);
  }
  private bell(S: NoticeSpec, _g: Game, dt: number, warm: boolean) {
    this.ringing = hall.bells > this.ringing ? hall.bells : damp(this.ringing, hall.bells, RESTS, dt); this.swing += dt;
    const { m, turn } = this, B = this.bells!; let seen = warm;
    for (let i = 0; i < S.bells.length; i++) {
      const q = S.bells[i]!, k = q.size; if (this.near(q.x, q.z, 3, warm)) { seen = true; this.put(this.frame_, q.x, 0, q.z, q.rot, WHITE, 0, k); }
      const a = 0.52 * this.ringing * Math.sin(this.swing * (2.6 / Math.sqrt(k)) + i * 1.9);
      m.makeRotationY(q.rot).multiply(turn.makeRotationX(a)); const e = m.elements; for (let j = 0; j < 11; j++) e[j] = e[j]! * k; e[12] = q.x; e[13] = HANGS * k; e[14] = q.z; B.setMatrixAt(i, m);
    }
    B.instanceMatrix.needsUpdate = seen; B.visible = seen;
  }
  /** Heath in the dusk before the door, windows with light in them; and after the eight steps a road, and a house where somebody is up. */
  private outside(_v: View, S: NoticeSpec, warm: boolean, ax: number, az: number, bx: number, bz: number) {
    const P = S.rooms[0]!, fx = this.fx, long = Math.max(ax * ax * P.w, az * az * P.d);
    if (this.near(P.x, P.z, 14, warm)) {
      for (let i = -2; i < 2; i++) for (let k = -2; k < 1; k++) { const u = long / 2 + 1 + (k + 0.5) * TILE, s = (i + 0.5) * TILE; this.put(this.beyond, P.x + ax * (u - TILE * 0.5 + 6) + bx * s, -0.24, P.z + az * (u - TILE * 0.5 + 6) + bz * s, 0, HEATH); }
      const rot = Math.atan2(-ax, -az); for (let i = 0; i < WINDOWS.length; i++) { const s = WINDOWS[i]!; this.put(this.window, P.x + ax * (long / 2 - 0.005) + bx * s, 0, P.z + az * (long / 2 - 0.005) + bz * s, rot, WHITE, hall.now[HallRoom.Pouring]!); }
    }
    const o = S.out, dx = o.foot.x - o.top.x, dz = o.foot.z - o.top.z, l = Math.max(1, Math.hypot(dx, dz)), ex = dx / l, ez = dz / l;
    const road = this.near(o.top.x + ex * 20, o.top.z + ez * 20, 34, warm), ux = fx.px - o.top.x, uz = fx.pz - o.top.z, on = ux * ex + uz * ez, off = Math.abs(ux * ez - uz * ex);
    this.sward.mesh.visible = road && (warm || (on > 9 - FAR && on < 47 + FAR && off < 12 + FAR)); // a quarter of a million triangles: only from where they are in sight
    if (road) {
      this.put(this.morning, o.top.x + ex, 0, o.top.z + ez, Math.atan2(ex, ez), WHITE);
      const h = o.house, y = -8 * DOWN; this.put(this.house, h.x, y, h.z, h.rot, SLATE, 0.62 + 0.05 * Math.sin(fx.time * 4.1));
      if (rnd() < fx.dt * 3.2) fx.parts.spawn(smoke, h.x + Math.cos(h.rot) * 1.25 - Math.sin(h.rot) * 1.7 + spread(0.05), y + 5.2, h.z - Math.sin(h.rot) * 1.25 - Math.cos(h.rot) * 1.7 + spread(0.05), 0.18, 0.7, 0.05, 1.5);
    }
  }
  /** Which of them still burn, one by one as the light of their room goes down. */
  private burn(v: View, S: NoticeSpec, t: number, warm: boolean) {
    const C = S.candles, W = this.wax!, d = W.inst.data, f = this.flame, { px, pz } = this.fx; let any = this.first;
    for (let i = 0, o = 0, k = 0; i < C.length; i += STRIDE, o += F, k++) {
      const room = C[i + 4]!, when = C[i + 5]!, L = hall.now[room]!, on = k === S.taken && hall.taken ? 0 : L >= 1 ? 1 : smooth(when - 0.03, when + 0.03, L);
      if (d[o + 5] !== on) { d[o + 5] = on; any = true; if (k === S.taken) d[o + 3] = hall.taken ? 0 : C[i + 3]!; }
      if (on <= 0.02 || Math.abs(C[i]! - px) > FAR || Math.abs(C[i + 2]! - pz) > FAR) continue;
      f[0] = C[i]!; f[1] = C[i + 1]! + C[i + 3]! + 0.012; f[2] = C[i + 2]!; f[3] = 0.19 + d[o + 4]! * 0.7; f[4] = k * 0.618 % 1; f[5] = on * (room === HallRoom.Keeping ? 1 + 0.5 * this.beat : 1); v.flames.put(f, 0);
    }
    if (any || warm) { W.inst.upload(0, W.n); W.inst.flush(); } void t;
  }
}
const TUFTS = 5600, WINDOWS = [-8.4, -5.4, 5.4, 8.4] as const;
