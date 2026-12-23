/**
 * The abbey on the Night of the Notice (docs/NOTICE.md): six rooms in a row and a road in the morning, all of it whole. What it says about itself, and how
 * its doors open, is in hallnet.ts. It is laid out of the abbey's own kit; whatever is not broken in it is made in code (fx/places/hallart.ts).
 */
import { ABBEY, wx, wz, type Masonry } from './build.ts';
import { COPING, CROWN, DOWN, HUNG, HALL_ROOMS, HallRoom as R, NICHE, SHELF, STRIDE, type NoticeRoom, type NoticeSpec } from './hallnet.ts';
import { Generator, HALF } from './plan.ts';
import { Rng } from '../core/math.ts';
import type { DungeonData, PointSpec } from './types.ts';
import type { Place } from '../game/ids.ts';

/** Whether the plan is turned over its diagonal just now: then the front of the abbey is the other wall one sees. Set by `build`. */
let turned = false;
/** The same mason, eleven years younger: nothing has cracked yet, and nobody has walked the floor crooked. */
const WHOLE: Masonry = {
  ...ABBEY,
  floor(style, i, j, nx, nz, lx, x0, x1) {
    if (style === 'nave') return Math.abs(lx - (x0 + x1) / 2) <= 2 ? 'floor_b' : 'floor_a';
    if (style === 'court') return Math.min(i, nx - 1 - i, j, nz - 1 - j) % 2 === 0 ? 'floor_b' : 'floor_a';
    return style === 'worn' && (i + j) % 2 ? 'floor_b' : 'floor_a';
  },
  wall: (style, k, n) => ((style === 'arcade' || style === 'far') && n >= 3 && k % 2 === 1 ? 'wall_arch' : 'wall_a'),
  // Out of doors there is a wall only where the abbey itself begins.
  tall: (style, alongX) => (style === 'far' ? alongX !== turned : style !== 'open'),
};
const PLACE: readonly Place[] = ['stair', 'pouring', 'names', 'belfry', 'ninth', 'keeping', 'stair'];
/** Width and length of the six, from the porch on, and the stone between two of them. */
const SIZE = [[20, 18], [20, 28], [16, 36], [22, 22], [12, 10], [26, 26]] as const, GAP = 4, STAIR = 10;
const FULL = 1.75;
const ROAD = { from: 25, to: 57, half: 7 } as const;

export class Notice extends Generator {
  protected override readonly homeless = true;
  private readonly asked: number;
  private readonly spec: NoticeSpec = { rooms: [], spots: { five: [], sit: [], rise: [], monks: [], nun: null!, osmer: [], walk: [] }, niches: [], shelves: [], bells: [], crowns: [], taken: -1, banners: [], candles: new Float32Array(0), out: null! };
  private readonly flames: number[] = [];
  /** Everything of ours that has a place, to be moved along when the sheet is cut to size. */
  private readonly ours: { x: number; z: number }[] = [];
  constructor(seed: number) { super(seed * 13 + 9, WHOLE); this.asked = seed; }

  private at(room: number, x: number, z: number, rot: number): PointSpec { const p = this.point(this.root, x, z, rot, PLACE[room]!); this.ours.push(p); return p; }
  private flame(room: number, x: number, y: number, z: number, tall: number, when = this.rng.range(0.08, 0.97)) { this.flames.push(wx(this.root, x, z), y, wz(this.root, x, z), tall, room, when); }
  private door(x: number, z: number, rot: 0 | 90): number {
    const { root: f, b } = this, cells: [number, number][] = [];
    for (let i = -1.5; i < 2; i++) cells.push(rot ? [wx(f, x - 0.5, z + i), wz(f, x - 0.5, z + i)] : [wx(f, x + i, z - 0.5), wz(f, x + i, z - 0.5)]);
    const g = { ...this.point(f, x, z, rot ? HALF : 0, 'stair'), lamps: -1, cells };
    b.arch(f, x, z, rot); b.add(f, 'gate', x, z, rot ? HALF : 0); this.gates.push(g);
    return this.gates.length - 1;
  }

  override build(): DungeonData {
    const { root: f, b, spec } = this; turned = f.t === 1;
    let z = 82; const near: number[] = [];
    for (let i = 0; i < 6; i++) {
      const [w, d] = SIZE[i]!, h = w / 2, room = b.room(f, PLACE[i]!, -h, z - d, h, z, i === R.Porch ? 'far' : i === R.Names || i === R.Ninth ? 'plain' : 'arcade');
      near.push(z);
      b.paint(f, room, -h, z - d, h, z, i === R.Names || i === R.Pouring || i === R.Porch ? 'nave' : i === R.Keeping || i === R.Belfry ? 'court' : 'plain');
      if (i < 5) b.paint(f, room, -2, z - d - (i === R.Ninth ? STAIR : GAP), 2, z - d, i === R.Ninth ? null : 'plain');
      const mid = z - d / 2, end = z - d - (i === R.Ninth ? STAIR - 1 : 0);
      if (i < 5) b.claim(f, -2.4, end - 1, 2.4, z - d + 1.6, true);
      b.claim(f, -2.4, z - 1.6, 2.4, z + 0.5, true);
      const r: NoticeRoom = { room, x: wx(f, 0, mid), z: wz(f, 0, mid), w: f.t ? d : w, d: f.t ? w : d, r: Math.min(w, d) / 2 - (i === R.Keeping ? 4 : i === R.Ninth ? 1 : 3), in: i - 1, out: i, enter: this.at(i, 0, z - 1.6, Math.PI), leave: this.at(i, 0, z - d + 1.8, Math.PI) };
      this.ours.push(r); spec.rooms.push(r);
      if (i < 5) this.door(0, end, 0);
      z -= d + (i === R.Ninth ? STAIR : GAP);
    }
    const start = this.start = this.point(f, 0, near[0]! - 2.4, Math.PI, 'stair'), was = { x: start.x, z: start.z };
    this.porch(near[0]!); this.thePouring(near[1]!); this.theNames(near[2]!); this.theBelfry(near[3]!); this.ninth9(near[4]!); this.keep(near[5]!);
    for (let i = 0; i < 6; i++) this.rises(i, near[i]!);
    spec.spots.rise.push([]);
    // Nobody saves on candles tonight.
    for (const l of b.lights) if (l.kind !== 'vat') { l.r *= FULL; l.g *= FULL; l.b *= FULL; }
    const d = this.finish(), dx = d.start.x - was.x, dz = d.start.z - was.z;
    for (const p of this.ours) { p.x += dx; p.z += dz; }
    for (let i = 0; i < this.flames.length; i += STRIDE) { this.flames[i]! += dx; this.flames[i + 2]! += dz; }
    // And along the low walls one looks over, in twos and threes.
    const P = d.pieces, low = d.pieceNames.indexOf('wall_low'), rng = new Rng(this.seed);
    for (let i = 0; i < P.count; i++) if (P.piece[i] === low) {
      const x = P.x[i]!, z = P.z[i]!, a = P.rot[i]!, own = d.roomOf[Math.floor(z + Math.cos(a) * 0.5) * d.w + Math.floor(x + Math.sin(a) * 0.5)]! - 1, room = spec.rooms.findIndex((r) => r.room === own);
      if (room < 0 || room > R.Keeping || !rng.chance(0.72)) continue;
      for (let k = 0, n = rng.int(1, 4), at = rng.range(-0.8, 0.4); k < n; k++) { const u = at + k * 0.17; this.flames.push(x + Math.cos(a) * u - Math.sin(a) * 0.24, COPING, z - Math.sin(a) * u - Math.cos(a) * 0.24, rng.range(0.08, 0.34), room, rng.range(0.08, 0.97)); }
    }
    spec.candles = Float32Array.from(this.flames);
    d.job = { id: 7, x: d.boss.x, z: d.boss.z, r: 9, marks: [] }; d.notice = spec; d.seed = this.asked;
    return d;
  }

  // ---------------------------------------------------------------- what stands in more than one room

  /** Five who came in with her, and where each of them will sit. */
  private people(i: number, five: readonly (readonly [number, number, number])[], sit: readonly (readonly [number, number, number])[]) {
    this.spec.spots.five.push(five.map(([x, z, r]) => this.at(i, x, z, r))); this.spec.spots.sit.push(sit.map(([x, z, r]) => this.at(i, x, z, r)));
  }
  /** Candles on the floor along a line, a hand from the wall, in no order but close together, and never where something stands. */
  private along(i: number, x0: number, z0: number, x1: number, z1: number, step: number, wide = 0.22, tall: readonly [number, number] = [0.12, 0.5]) {
    const { rng, b, root } = this, n = Math.floor(Math.hypot(x1 - x0, z1 - z0) / step);
    for (let k = 0; k <= n; k++) {
      const u = (k + rng.range(-0.3, 0.3)) / Math.max(1, n), x = x0 + (x1 - x0) * u + rng.range(-wide, wide), z = z0 + (z1 - z0) * u + rng.range(-wide, wide);
      if (rng.chance(0.88) && b.open(root, x - 0.1, z - 0.1, x + 0.1, z + 0.1)) this.flame(i, x, 0, z, rng.range(tall[0], tall[1]));
    }
  }
  private ring(i: number, x: number, z: number, r: number, n: number, tall: readonly [number, number] = [0.1, 0.42], y = 0) {
    for (let k = 0; k < n; k++) { const a = (k + this.rng.range(-0.25, 0.25)) / n * Math.PI * 2, q = r + this.rng.range(0, 0.16); this.flame(i, x + Math.sin(a) * q, y, z + Math.cos(a) * q, this.rng.range(tall[0], tall[1])); }
  }
  /** A whole pillar with candles about its foot. */
  private column(i: number, x: number, z: number) { this.b.add(this.root, 'pillar', x, z); this.b.claim(this.root, x - 0.8, z - 0.8, x + 0.8, z + 0.8); this.ring(i, x, z, 0.66, 9); }
  private branch(i: number, x: number, z: number, strength = 1, radius = 7) {
    const { b, root: f } = this; if (!b.open(f, x - 0.3, z - 0.3, x + 0.3, z + 0.3)) return;
    b.add(f, 'candelabrum', x, z, this.rng.range(0, 6)); b.claim(f, x - 0.4, z - 0.4, x + 0.4, z + 0.4); b.light(f, x, 1.95, z, 'flame', 'torch', radius, strength, 5); this.ring(i, x, z, 0.3, 5, [0.08, 0.2]);
  }
  /** Against the wall at -x. The candles on it stand by size, the smallest towards the door; `gap` says how many are missing in the middle. */
  private shelf(i: number, x: number, z: number, gap = 0) {
    const { b, root: f, rng } = this, L = SHELF.long, turn = f.t ? -1 : 1;
    this.spec.shelves.push(this.at(i, x, z, HALF)); b.solid(wx(f, x + 0.24, z), wz(f, x + 0.24, z), f.t ? L / 2 : 0.24, f.t ? 0.24 : L / 2, 0); b.claim(f, x, z - L / 2, x + 0.6, z + L / 2);
    SHELF.boards.forEach((y, k) => { const n = 13; for (let q = 0; q < n; q++) { if (gap && k === 1 && q === 8) continue; if (this.spec.taken < 0 && k === 1 && q === 7) this.spec.taken = this.flames.length / STRIDE; const u = (q + 0.5) / n; this.flame(i, x + 0.22 + rng.range(-0.02, 0.02), y + 0.025, z - turn * (u - 0.5) * (L - 0.24), 0.10 + u * (k === 2 ? 0.52 : 0.36)); } });
  }
  private banner(i: number, x: number, z: number, rot: number) { const q = { ...this.at(i, x, z, rot), dye: this.spec.banners.length % 3 }; this.ours[this.ours.length - 1] = q; this.spec.banners.push(q); this.b.claim(this.root, x - 0.5, z - 0.5, x + 0.5, z + 0.5); }
  private crown(i: number, x: number, z: number, strength = 1, radius = 8.5) {
    this.spec.crowns.push(this.at(i, x, z, 0)); this.b.light(this.root, x, HUNG - 0.5, z, 'flame', 'torch', radius, strength, 5);
    for (let k = 0; k < CROWN.n; k++) { const a = k / CROWN.n * Math.PI * 2; this.flame(i, x + Math.sin(a) * CROWN.r, HUNG, z + Math.cos(a) * CROWN.r, this.rng.range(0.16, 0.28)); }
  }
  private rises(i: number, z: number) {
    const [w, d] = SIZE[i]!, out: { p: PointSpec; far: number }[] = [], { b, root: f, rng } = this;
    if (i !== R.Porch) for (let u = 2.6; u < d - 2; u += 1.55) for (let x = -w / 2 + 1.4; x < w / 2 - 1; x += 1.55) {
      const X = x + rng.range(-0.3, 0.3), Z = z - u + rng.range(-0.3, 0.3); if (b.fits(f, X, Z, 0.62, false)) out.push({ p: this.at(i, X, Z, rng.range(0, 6.28)), far: Math.hypot(X, Z - z + d / 2) });
    }
    out.sort((p, q) => p.far - q.far); this.spec.spots.rise.push(out.map((q) => q.p));
  }

  // ---------------------------------------------------------------- the rooms, each with its near edge at z

  private porch(z: number) {
    const { b, root: f, rng } = this, i = R.Porch, far = z - 18;
    for (const s of [-1, 1]) {
      b.add(f, 'brazier', s * 3.6, far + 1.7); b.claim(f, s * 3.6 - 0.6, far + 1, s * 3.6 + 0.6, far + 2.4); b.light(f, s * 3.6, 1.5, far + 1.9, 'flame', 'brazier', 10, 1.35, 9);
      for (const u of [5, 9.5, 14]) this.banner(i, s * 3.3, z - u, HALF);
      this.along(i, s * 2.6, z - 3, s * 2.6, far + 3, 0.55, 0.12, [0.1, 0.3]);
      b.add(f, 'bench', s * 7, z - 9, HALF * -s); b.claim(f, s * 7 - 0.5, z - 10, s * 7 + 0.5, z - 8);
      this.torch(f, s * 7, far, 0, 0.9);
    }
    this.along(i, -9.6, far + 0.5, 9.6, far + 0.5, 0.42);
    // The last of the day comes from the left, over the wall.
    for (const [x, u, w, d] of [[-4, 5, 16, 9], [5, 12, 13, 10]] as const) this.hole(f, x, z - u, w, d, 4, 0.9, rng.range(-0.3, 0.3));
    this.people(i, [[-1.9, z - 7, 0.5], [1.7, z - 8.2, -0.5], [-3.9, z - 11.5, 1], [2.2, z - 12.4, -0.4], [-0.6, z - 13.6, 0]], [[-7.6, z - 9, HALF], [-7.6, z - 9.8, HALF], [-7.6, z - 8.2, HALF], [7.4, z - 9.6, -HALF], [7.4, z - 8.4, -HALF]]);
    this.spec.spots.osmer.push(null);
  }

  private thePouring(z: number) {
    const { b, root: f, rng, spec } = this, i = R.Pouring, L = 28, far = z - L, h = 10;
    for (const s of [-1, 1]) for (const u of [5, 11, 17, 23]) this.column(i, s * 6.2, z - u);
    // The shelves with the row of everybody's candles, down the wall one sees.
    for (const u of [20.2, 14, 7.8]) this.shelf(i, -h, z - u, u === 14 ? 1 : 0);
    const S = spec.spots;
    // Two vats by the far end, and the tables with the moulds down the near aisle and between the pillars.
    for (const s of [-1, 1]) {
      const x = s * 4.6, u = far + 2.2; b.add(f, 'vat', x, u); b.claim(f, x - 1.2, u - 1.2, x + 1.2, u + 1.2); b.light(f, x, 1.5, u + 0.4, 'wax', 'vat', 7, 1.2, 9); this.ring(i, x, u, 1.12, 10, [0.08, 0.3]);
      S.monks.push(this.at(i, x + s * 0.2, u + 1.75, Math.PI));
    }
    for (const u of [6, 11, 16, 21.5]) {
      b.add(f, 'table', h - 1.7, z - u, HALF); b.claim(f, h - 2.4, z - u - 1.2, h - 1, z - u + 1.2);
      for (let k = 0; k < 7; k++) this.flame(i, h - 1.7 + rng.range(-0.3, 0.3), 0.8, z - u + (k - 3) * 0.24, rng.range(0.08, 0.34));
      S.monks.push(this.at(i, h - 2.75, z - u + 0.2, HALF)); if (u % 2 < 1) b.light(f, h - 1.9, 1.6, z - u, 'flame', 'candle', 5.5, 1.1, 5);
    }
    for (const u of [3.4, 25.2]) { b.add(f, 'mould_rack', -h + 0.55, z - u, HALF); b.claim(f, -h, z - u - 1, -h + 1.1, z - u + 1); S.monks.push(this.at(i, -h + 1.75, z - u, -HALF)); }
    for (const u of [8, 14, 20]) b.light(f, -h + 1.1, 1.9, z - u, 'flame', 'torch', 7.5, 0.95, 6);
    for (const s of [-1, 1]) this.branch(i, s * 2.9, far + 1, 0.9);
    this.along(i, -h + 0.4, far + 0.45, h - 0.4, far + 0.45, 0.4);
    for (const s of [-8, 8]) this.banner(i, s, far + 0.7, 0);
    for (const [x, u] of [[-3, 8], [3, 8], [-3, 19.5], [3, 19.5]] as const) this.crown(i, x, z - u, 0.95);
    S.nun = this.at(i, -h + 1.7, z - 14.3, -HALF);
    S.osmer.push(this.at(i, -h + 1.5, z - 20.6, -HALF));
    S.walk.push(this.at(i, -h + 1.6, z - 17.6, Math.PI), this.at(i, -h + 1.6, z - 20.6, -HALF), this.at(i, -5.4, far + 4.1, Math.PI));
    this.people(i, [[-1.8, z - 4.4, 2.7], [1.8, z - 4.4, -2.7], [-3.2, z - 6.4, 2.6], [3.2, z - 6.4, -2.6], [0, z - 7.4, Math.PI]], [10.8, 12.4, 15.6, 17, 24].map((u) => [-h + 1.25, z - u, HALF] as const));
  }

  private theNames(z: number) {
    const { b, root: f, rng, spec } = this, i = R.Names, L = 36, far = z - L, h = 8;
    // Thirty-two metres of them, two rows, from just inside the door to the end.
    const n = 32, first = z - 2;
    b.claim(f, -h, first - n, -h + 0.5, first);
    for (let k = n - 1; k >= 0; k--) for (const row of [1, 0]) spec.niches.push({ ...this.at(i, -h, first - k - 0.5, HALF), y: NICHE.plate[row]! });
    spec.niches.forEach((q, k) => { this.ours[this.ours.length - spec.niches.length + k] = q; });
    for (const u of [4, 9.5, 15, 20.5, 26, 31.5]) { b.light(f, -h + 1.2, 1.7, z - u, 'flame', 'torch', 7, 0.95, 6); }
    this.along(i, -h + 0.72, first, -h + 0.72, first - n, 0.36, 0.12, [0.1, 0.34]);
    for (const u of [7, 14.5, 22, 29.5]) { b.add(f, 'bench', h - 2, z - u, -HALF); b.claim(f, h - 2.4, z - u - 1, h - 1.6, z - u + 1); this.branch(i, h - 1.4, z - u - 2.6, 0.85, 6.5); }
    this.along(i, -h + 0.4, far + 0.45, h - 0.4, far + 0.45, 0.42);
    for (const s of [-1, 1]) { this.banner(i, s * 4.6, far + 0.8, 0); this.branch(i, s * 3, far + 0.9, 0.9, 6.5); }
    for (const u of [6, 18, 30]) this.crown(i, 1.6, z - u, 0.9, 8);
    this.people(i, [[-1.7, z - 4, 2.8], [1.7, z - 4, -2.8], [-3, z - 6, 2.4], [2.8, z - 6, -2.8], [0.2, z - 7, Math.PI]], [33.2, 31.9, 30.6, 29.3, 28].map((u) => [-h + 1.05, z - u, HALF] as const));
    void rng; this.spec.spots.osmer.push(this.at(i, 0, far + 2.4, 0));
  }

  private theBelfry(z: number) {
    const { b, root: f, spec } = this, i = R.Belfry, L = 22, far = z - L, h = 11;
    for (const x of [-h, h - 2]) for (const u of [0, L - 2]) b.erase(f, x, z - u - 2, x + 2, z - u);
    for (const [u, size] of [[17, 0.8], [11, 1.15], [5.4, 0.95]] as const) {
      const x = -h + 1.75, p = this.at(i, x, z - u, HALF); const q = { ...p, size }; this.ours[this.ours.length - 1] = q; spec.bells.push(q);
      for (const s of [-1.3, 1.3]) b.solid(wx(f, x, z - u + s * size), wz(f, x, z - u + s * size), 0.22, 0, 0);
      b.claim(f, -h, z - u - 1.7, -h + 3, z - u + 1.7); this.ring(i, x, z - u, 1.0 * size, 14, [0.1, 0.3]); b.light(f, x + 0.9, 1.3, z - u, 'flame', 'torch', 6.5, 1, 6);
    }
    for (const s of [-1, 1]) { this.column(i, s * 6, far + 3.4); this.branch(i, s * 3.2, far + 0.9); this.torch(f, s * 7.5, far, 0, 0.8); this.column(i, 7, z - 11 + s * 5.2); }
    this.along(i, -8.6, far + 0.45, 8.6, far + 0.45, 0.42); this.along(i, h - 0.4, z - 3, h - 0.4, far + 3, 0.5);
    b.light(f, 8.6, 2, z - 11, 'flame', 'torch', 7, 0.9, 5); this.ring(i, 0, z - 11, 3.4, 36, [0.08, 0.2]); this.crown(i, 0, z - 11, 1.15, 9.5);
    this.people(i, [[-1.8, z - 4, 2.8], [1.8, z - 4, -2.8], [-3.6, z - 6, 2.4], [3.6, z - 6, -2.4], [0, z - 6.4, Math.PI]], [[-7.6, z - 8.2, HALF], [-7.6, z - 14, HALF], [-4.4, far + 1.3, 0], [4.8, far + 1.3, 0], [8.4, far + 1.4, 0]]);
    this.spec.spots.osmer.push(this.at(i, 0, far + 2.6, 0));
  }

  /** Eight steps, the gap, and the door. */
  private ninth9(z: number) {
    const { b, root: f, rng } = this, i = R.Ninth, far = z - 10, h = 6;
    b.bare(f, -2, far - STAIR, 2, far);
    for (let k = 0; k < 8; k++) {
      const y = -0.05 * (k + 1), u = far - k - 0.5;
      for (let x = -1.5; x < 2; x++) { b.put('floor_b', wx(f, x, u), y, wz(f, x, u), 0, 0.5); b.ground[b.at(wx(f, x, u), wz(f, x, u))] = y; }
      for (const s of [-1.72, 1.72]) for (let q = 0; q < 2; q++) this.flame(i, s + rng.range(-0.12, 0.12), y, u + rng.range(-0.4, 0.4), rng.range(0.1, 0.36));
    }
    for (let x = -1.5; x < 2; x++) { const u = far - 8.5; b.ground[b.at(wx(f, x, u), wz(f, x, u))] = -0.2; b.put('floor_a', wx(f, x, u - 1), 0, wz(f, x, u - 1), 0, 0.5); }
    for (const s of [-1, 1]) { this.branch(i, s * 2.9, far + 0.8, 1.1); this.torch(f, s * 4.6, far, 0, 0.8); this.banner(i, s * 5.2, z - 1.2, HALF); }
    b.light(f, 0, 2.2, far - 5, 'flame', 'torch', 6.5, 0.8, 5);
    this.torch(f, -h, z - 5, 90, 0.9); this.along(i, -h + 0.4, z - 1, -h + 0.4, far + 0.6, 0.4); this.along(i, -h + 0.4, far + 0.4, h - 0.4, far + 0.4, 0.4); this.along(i, h - 0.4, z - 1, h - 0.4, far + 0.6, 0.5);
    this.people(i, [[-1.6, z - 2.6, 2.8], [1.6, z - 2.6, -2.8], [-3, z - 4.4, 2.4], [3, z - 4.4, -2.4], [0, z - 5.4, Math.PI]], [[-4.9, z - 3.4, HALF], [-4.9, z - 6.6, HALF], [-4.2, far + 1.2, 0], [4.4, far + 1.2, 0], [-1.3, far - 5.5, HALF]]);
    this.spec.spots.osmer.push(null);
  }

  private keep(z: number) {
    const { b, root: f, spec } = this, i = R.Keeping, cz = z - 13, h = 13;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [w, d] of [[6, 2], [4, 4], [2, 6]] as const) {
      const xa = sx * h, za = cz + sz * h; b.erase(f, Math.min(xa, xa - sx * w), Math.min(za, za - sz * d), Math.max(xa, xa - sx * w), Math.max(za, za - sz * d));
    }
    // The way out first, so that nothing stands in it: in the wall on the left, across from nothing.
    const room = b.room(f, 'stair', -ROAD.to, cz - ROAD.half, -ROAD.from + 8, cz + ROAD.half, 'round');
    b.paint(f, spec.rooms[R.Keeping]!.room, -h - 4, cz - 2, -h, cz + 2, 'plain'); b.claim(f, -h - 4, cz - 2.4, -h + 2.4, cz + 2.4, true);
    const gate = this.door(-h, cz, 90); spec.rooms[R.Keeping]!.out = gate;
    b.add(f, 'great_candle', 0, cz - 9); b.claim(f, -2, cz - 11, 2, cz - 7); this.ring(i, 0, cz - 9, 1.75, 30, [0.1, 0.5]); this.ring(i, 0, cz - 9, 2.05, 26, [0.08, 0.3]);
    this.shelf(i, -h, cz + 5); for (const s of [-1, 1]) { this.branch(i, s * 3.6, cz - 11, 0.9); this.banner(i, s * 5.6, cz - 12.2, 0); }
    for (const [x, u] of [[-8.6, -8.6], [8.6, -8.6], [-8.6, 8.6], [8.6, 8.6]] as const) this.branch(i, x, cz + u, 1.1, 8);
    this.along(i, -6.6, cz - h + 0.4, 6.6, cz - h + 0.4, 0.36); this.along(i, -h + 0.4, cz - 6.6, -h + 0.4, cz - 2.8, 0.36); this.along(i, h - 0.4, cz + 6.6, h - 0.4, cz - 6.6, 0.42); this.along(i, -6.6, cz + h - 0.4, -2.8, cz + h - 0.4, 0.4); this.along(i, 2.8, cz + h - 0.4, 6.6, cz + h - 0.4, 0.4);
    this.boss = this.point(f, 0, cz - 5.9, Math.PI, 'keeping'); this.chrism = { ...this.boss };
    spec.spots.osmer.push(this.at(i, 0, cz - 5.9, Math.PI), null);
    this.people(i, [[-1.8, cz + 9, 2.8], [1.8, cz + 9, -2.8], [-3.4, cz + 7.6, 2.4], [3.4, cz + 7.6, -2.4], [0, cz + 7, Math.PI]], [[-11.6, cz + 3.6, HALF], [-11.6, cz - 3.6, HALF], [-9.6, cz - 6, HALF], [6.4, cz - 11.4, 0], [9, cz - 8, 0]]);

    // Eight steps down, and out. The road goes on past the edge of what anybody sees.
    const { from, to, half } = ROAD, low = -8 * DOWN;
    // No piers out here: it is a field.
    b.claim(f, -to - 1, cz - half - 1, -from + 1, cz - half + 0.2); b.claim(f, -to - 1, cz - half - 1, -to + 0.2, cz + half + 1);
    b.paint(f, room, -h - 12, cz - 2, -h - 4, cz + 2, null); b.bare(f, -h - 12, cz - 2, -h - 4, cz + 2); b.paint(f, room, -to, cz - half, -from, cz + half, null);
    for (let k = 0; k < 8; k++) { const x = -h - 4.5 - k; for (let u = -1.5; u < 2; u++) { const X = wx(f, x, cz + u), Z = wz(f, x, cz + u); b.put('floor_b', X, -DOWN * (k + 1), Z, 0, 0.5); b.ground[b.at(X, Z)] = -DOWN * (k + 1); } }
    for (let x = -to + 0.5; x < -from; x++) for (let u = -half + 0.5; u < half; u++) b.ground[b.at(wx(f, x, cz + u), wz(f, x, cz + u))] = low;
    const m = (from + to) / 2, r: NoticeRoom = { room, x: wx(f, -m, cz), z: wz(f, -m, cz), w: f.t ? half * 2 : to - from, d: f.t ? to - from : half * 2, r: 5, in: gate, out: -1, enter: this.at(R.Road, -from - 1, cz, -HALF), leave: this.at(R.Road, -to + 8, cz, -HALF) };
    this.ours.push(r); spec.rooms.push(r); spec.spots.five.push([]); spec.spots.sit.push([]);
    spec.out = { top: this.at(R.Road, -h - 3, cz, -HALF), foot: this.at(R.Road, -h - 12.5, cz, -HALF), end: this.at(R.Road, -to + 10, cz, -HALF), house: this.at(R.Road, -to + 9, cz - half + 0.6, 0) };
    for (let k = 0; k < 3; k++) this.hole(f, -from - 4 - k * 10, cz, 13, 16, 4, 1, 0);
    this.hole(f, -h - 8, cz, 9, 5, 4, 0.8, 0);
  }
}
void HALL_ROOMS;
