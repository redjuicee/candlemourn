import { AreaId, type Place } from '../game/ids.ts';
import { INSCRIPTIONS } from '../game/text.ts';
import { frame, inside, MID, SHEET, wr, wx, wz, type Frame, type Masonry, type WallStyle } from './build.ts';
import { MENDED_PIECES, PIECE_ID, SNOW_ALL, type Piece } from './kit.ts';
import { GAP, Generator, HALF, type Lamp, type Size } from './plan.ts';
import { outdoors } from './snowcast.ts';
import { Tile, type DungeonData, type HomeSpec, type PointSpec } from './types.ts';

/**
 * The Round (docs/PLACES-5.md): the abbey's plan, order and numbers, as a village up a lane, at night, in the snow. No roof stands before
 * a floor: the cottages are the far walls, the gardens have low ones, and whatever is tall stands outside.
 *
 * Inside the plan the rooms keep the abbey's names, because the plan speaks of them; the last thing is to give them their own (`OWN`).
 */
const OWN: Partial<Record<Place, Place>> = { stair: 'lanetop', well: 'green', pouring: 'smithy', belfry: 'gardens', names: 'row', ninth: 'stones', keeping: 'lastlane' };
const DOORS = ['cot_door_a', 'cot_door_b', 'cot_door_c', 'cot_door_d', 'cot_door_e', 'cot_door_f'] as const;
/** How far from the middle of the last floor its wall goes round, with six gates in it; and up to where the floor is walked on. */
const ROUND = 12.75, WITHIN = 12.52;

const MASONRY: Masonry = {
  floor(style, _i, _j, _nx, _nz, _lx, _x0, _x1, rng) {
    if (style === 'snow') return rng.chance(0.4) ? 'snowbed_b' : 'snowbed_a';
    if (style === 'smith') return rng.chance(0.3) ? 'yard_b' : 'yard_a';
    if (style === 'ice') return 'ice_a';
    if (style === 'brook') return 'brook_a';
    return rng.chance(0.35) ? 'lane_b' : 'lane_a';
  },
  wall(style, k, n, rng) {
    if (style !== 'cottages') return 'holly_hedge';
    if (n >= 3 && k % 3 === 1) return 'cot_wall_b';
    return n > 2 && rng.chance(0.2) ? 'cot_wall_c' : 'cot_wall_a';
  },
  low: () => 'snow_wall',
  // The Green and the last lane are open to the fields.
  tall: (style, alongX) => style !== 'far' && style !== 'round' && (style !== 'open' || alongX),
  pier: 'snow_corner', stub: 'snow_stub', arch: 'lane_arch', light: true, rows: /^(ice|brook)/,
};

export class Snow extends Generator {
  override readonly area = AreaId.Snow;
  override readonly pieceNames = SNOW_ALL;
  protected override readonly gatePiece: Piece = 'snow_gate';
  protected override readonly onTheWay: Readonly<Record<Lamp, readonly string[]>> = { pouring: ['smithy_shut', 'smithy_rule'], belfry: ['gardens_pegs', 'gardens_gate'], names: ['row_wall', 'row_sum'] };
  /** The doors that open and the gates of the last floor. On the sheet until the level is cut out of it. */
  private readonly doors: PointSpec[] = []; private readonly round: PointSpec[] = [];
  private readonly ice = new Uint8Array(SHEET * SHEET);
  private bossAt = { x: 0, z: 0 };
  private arenaMid = { x: 0, z: 0 };
  private readonly root0 = frame(0, 0);
  constructor(seed: number) { super(seed, MASONRY); }

  override build(): DungeonData {
    const d = super.build(), dx = d.boss.x - this.bossAt.x, dz = d.boss.z - this.bossAt.z;
    const own = <T extends { place: Place }>(p: T) => { p.place = OWN[p.place] ?? p.place; };
    d.doors5 = this.doors.map((r) => ({ ...r, x: r.x + dx, z: r.z + dz }));
    d.gates5 = this.round.map((r) => ({ ...r, x: r.x + dx, z: r.z + dz }));
    d.ice = new Uint8Array(d.w * d.h);
    for (let z = 0; z < d.h; z++) for (let x = 0; x < d.w; x++) if (d.tile[z * d.w + x] === Tile.Floor && this.ice[this.b.at(x - dx + 0.5, z - dz + 0.5)]) d.ice[z * d.w + x] = 1;
    // The mended things of the Late House have numbers in between: their names are said only by a level that has them (furnish.ts).
    const mended: ReadonlySet<string> = new Set(MENDED_PIECES);
    d.pieceNames = d.pieceNames.map((n) => (mended.has(n) ? '' : n));
    for (const list of [d.rooms, d.lamps, d.arenaLamps, d.chests, d.gateBraziers!, d.home!.doors, d.inscriptions, d.doors5, d.gates5, [d.start, d.boss, d.chrism]]) for (const p of list) own(p);
    return outdoors(d);
  }
  override write(f: Frame, place: Place, id: string, x: number, z: number) {
    const own = OWN[place] ?? place, index = INSCRIPTIONS[own].findIndex((i) => i.id === id);
    if (index >= 0) this.inscriptions.push({ x: wx(f, x, z), z: wz(f, x, z), place: own, index });
  }

  // ---------------------------------------------------------------- the same small jobs, with what there is here

  override torch(f: Frame, x: number, z: number, rot: 0 | 90, strength = 1) {
    const r = rot ? HALF : 0;
    this.b.add(f, 'eave_lamp', x, z, r);
    this.b.light(f, x + Math.sin(r) * 0.6, 1.9, z + Math.cos(r) * 0.6, 'flame', 'torch', 7.5, strength * 1.1, 2);
  }
  override candles(f: Frame, x: number, z: number, lit: boolean, strength = 0.6, radius = 4.5) {
    if (!lit) { if (this.b.open(f, x - 0.4, z - 0.4, x + 0.4, z + 0.4)) this.b.add(f, 'snow_heap', x, z, this.rng.range(0, 6), { scale: 0.8 }); return; }
    this.b.add(f, 'snow_lantern', x, z, this.rng.range(-0.4, 0.4));
    this.b.light(f, x + (f.t ? 0 : 0.3), 1.65, z + (f.t ? 0.3 : 0), 'flame', 'torch', radius + 2, strength * 1.5, 1);
  }
  override drips() {}
  protected override wallsOf(p: Lamp): WallStyle { return p === 'belfry' ? 'hedge' : 'cottages'; }
  protected override recess(p: Lamp, f: Frame, z: number) {
    const { b } = this;
    if (p === 'names') { b.add(f, 'snow_seat', -4.5, z - 0.8, HALF); b.add(f, 'broom', -4.7, z + 0.5, HALF); }
    else if (p === 'belfry') b.add(f, 'holly', -4.2, z - 0.9, 0);
    else b.add(f, 'log_pile', -4.5, z - 0.8, HALF);
    this.candles(f, -4.2, z + 1.4, true, 0.7, 4.5);
  }
  /** A cottage door on the wall at -x (rot 90) or -z. Behind the one in `doors5` there is somebody at home. */
  private door(f: Frame, which: number, x: number, z: number, rot: 0 | 90) { this.b.add(f, DOORS[which % 6]!, x, z, rot ? HALF : 0); }
  private opens(f: Frame, place: Lamp, i: number, which: number, x: number, z: number, rot: 0 | 90) {
    const { b } = this, r = rot ? HALF : 0;
    this.door(f, which, x, z, rot);
    if (rot) b.claim(f, x, z - 1, x + 1.6, z + 1, true); else b.claim(f, x - 1, z, x + 1, z + 1.6, true);
    this.doors[i] = this.point(f, x + Math.sin(r) * 0.3, z + Math.cos(r) * 0.3, r, place);
    b.light(f, x + Math.sin(r) * 0.7, 2.3, z + Math.cos(r) * 0.7, 'flame', 'candle', 4, 0.7, 2);
  }
  private freeze(f: Frame, x0: number, z0: number, x1: number, z1: number) { this.each(f, x0, z0, x1, z1, (c) => { this.ice[c] = 1; }); }
  private low(f: Frame, x: number, z: number, rot = 0) {
    const hx = rot ? 0.3 : 1, hz = rot ? 1 : 0.3;
    if (!this.b.open(f, x - hx, z - hz, x + hx, z + hz)) return;
    this.b.add(f, 'garden_wall', x, z, rot + this.rng.range(-0.02, 0.02)); this.b.claim(f, x - hx, z - hz, x + hx, z + hz);
  }

  // ---------------------------------------------------------------- 1. The Top of the Lane

  protected override stair(H: number, door: number) {
    const { b, rng, root } = this, len = this.pick([16, 18, 20]), LA = this.pick([26, 28, 30]);
    const x0 = door - 4, x1 = door + 4, zB = H + GAP, zA = zB + len, xe = x0 + LA;
    const room = b.room(root, 'stair', x0, zB, x1, zA + 8, 'cottages'), first = b.room(root, 'stair', x1, zA, xe, zA + 8, 'hedge');
    // The lane goes along the middle, and round.
    b.paint(root, room, door - 2, zB, door + 2, zA + 6, 'trod');
    b.paint(root, first, x1, zA + 2, xe - 2, zA + 6, 'trod'); b.paint(root, room, door + 2, zA + 2, x1, zA + 6, 'trod');
    b.paint(root, room, x0, zB, x1, zA + 8, 'snow');
    b.paint(root, first, x1, zA, xe, zA + 8, 'snow');
    b.paint(root, room, door - 2, H, door + 2, zB, 'plain');
    b.arch(root, door, zB, 0);
    this.scene(root, first, 'lanetop_step', xe - 7, zA + 1.5);
    this.start = this.point(root, xe - 3.6, zA + 3.6, 0, 'stair');
    const wall = xe - 9 - x1, swept = x1 + 3, wait = Math.min(xe - 13, x1 + 6 + (wall - 6) / 2 + 1);
    this.scene(root, first, 'lanetop_tracks', wait, zA + 1.5);
    this.scene(root, first, 'lanetop_post', swept, zA + 2);
    const turned = rng.chance(0.75), zq = zA + 1;
    if (turned) this.scene(root, room, 'lanetop_box', x0 + 2, zq, 90); else this.candles(root, x0 + 0.9, zq + 2, true);
    this.door(root, rng.int(0, 6), x0, zB + 4, 90); this.door(root, rng.int(0, 6), x0, zB + 12, 90);
    this.torch(root, x0, zB + 9, 90, 0.8);
    this.candles(root, x1 - 0.9, zB + 7, true, 0.7, 5);
    this.stores(root, x1 - 0.8, zB + 2, rng.int(1, 4), 'z');
    this.gap(root, door, zA - 3); this.gap(root, wait, zA + 4);
    this.pack(root, room, door + 1.5, zA - 4, { t: 1 }, { fixed: true });
    this.pack(root, room, door - 0.5, zB + 8, { t: 2 }, { fixed: true });
    this.pack(root, room, door + 1, zB + 3, { t: 2 }, { minLamps: 1 });
  }
  /** Where the moon gets through. */
  private gap(f: Frame, x: number, z: number, w = 9, d = 7, strength = 0.6) { this.hole(f, x, z, w, d, 4, strength, 0.4); }

  // ---------------------------------------------------------------- 2. The Green

  protected override hub(H: number, _door: number): number {
    const { b, rng, root } = this, room = b.room(root, 'well', -H, -H, H, H, 'open');
    for (const [x, z] of [[4, 4], [6, 2]] as const) { b.paint(root, room, -x, -z, x, z, 'ice'); this.freeze(root, -x, -z, x, z); }
    b.paint(root, room, -H, -H, H, H, 'snow');
    const gate = this.scene(root, room, 'green_gate', 0, -H + 2.5);
    for (const [x, z] of [[-2.6, -0.6], [0, 0.9], [2.6, -0.6]] as const) { const [bx, bz] = gate(x, z, 0); this.braziers.push(this.point(root, bx, bz, 0, 'well')); }
    if (root.t) this.braziers.reverse();
    const flip = rng.chance(0.5), wide = H - 4;
    if (flip) { this.scene(root, room, 'green_man', 6.6, -H + 2); this.scene(root, room, 'green_geese', -H + 1.5, H - 4.6, 90); }
    else { this.scene(root, room, 'green_man', -H + 2, H - 4.4, 90); this.scene(root, room, 'green_geese', 4 + wide / 2, -H + 1.5); }
    this.scene(root, room, 'green_bench', 3, 5.4, 180);
    this.write(root, 'well', 'green_ice', -4.4, 3);
    this.candles(root, -H + 0.8, -H + 0.9, true, 0.9, 5);
    this.candles(root, H - 0.8, H - 0.8, true, 0.7, 5);
    this.candles(root, -4.6, 4.7, true, 0.8, 5);
    this.stores(root, H - 0.8, H - 4.2, 3, 'z');
    this.gap(root, 0, 0, 9, 8, 0.9);
    for (let i = 1; i <= 3; i++) this.pack(root, room, (i - 2) * 5.5, 5.6 - (i === 2 ? 0.8 : 0), i === 3 ? { t: 4, c: 1 } : { t: 3 }, { minLamps: i, fixed: true, pose: 'idle' });
    return room;
  }

  // ---------------------------------------------------------------- 3 to 5. The three halls

  protected override halls(): Record<Lamp, Size> {
    return {
      pouring: { W: this.pick([16, 20]), L: this.pick([28, 32]), far: 4, near: 4 },
      belfry: { W: 24, L: 24, far: 0, near: 4 },
      names: { W: 20, L: this.pick([36, 42]), far: 0, near: 4 },
    };
  }

  /** The Smithy Yard: the fire in the middle, swept round it, and the cart that has wanted a wheel for some time. */
  protected override pouring(f: Frame, room: number, s: Size, lamp: number) {
    const { b } = this, h = s.W / 2, L = s.L, zc = -L / 2 + 1, zy = Math.round(zc / 2) * 2;
    b.paint(f, room, -4, zy - 4, 4, zy + 4, 'smith'); b.paint(f, room, -2, zy + 4, 2, 0, 'trod'); b.paint(f, room, -2, -L, 2, zy - 4, 'trod');
    b.paint(f, room, -h, -L, h, 0, 'snow');
    const deep = this.pick([2, 4]);
    b.paint(f, room, -4, -L - deep, 4, -L, 'smith');
    this.scene(f, room, 'smithy_lamp', 0, -L - deep + 2.5);
    this.lampAt(f, 0, -L - deep + 2.5, 'pouring', lamp);
    this.opens(f, 'pouring', lamp, 3, -h, -2, 90);
    this.scene(f, room, 'smithy_forge', 0, zc, 90, { mirror: f.t === 1 });
    const zs = -L + 5 + this.pick([0, 2]), nook = zs % 2 ? zs - 1 : zs;
    b.paint(f, room, -h - 4, nook - 3, -h, nook + 3, 'smith');
    this.scene(f, room, 'smithy_shoes', -h - 2.5, nook, 90);
    this.scene(f, room, 'smithy_cart', -h + 1.4, -7, 90, { mirror: true });
    const left = nook + 3, room2 = left + 0.4 + 2.5;
    if (room2 + 2.5 < -12.2) this.scene(f, room, 'smithy_coal', -h + 2, (room2 + 2.5 > -12.4 ? room2 : (left - 12) / 2), 90);
    else if (h - 4 >= 5) this.scene(f, room, 'smithy_coal', h - 2.8, -L + 2);
    const ze = Math.round((-L * this.pick([0.3, 0.5, 0.7])) / 2) * 2;
    b.paint(f, room, h, ze - 3, h + 4, ze + 3, 'snow');
    this.chest(f, h + 2.6, ze, -HALF, 'pouring');
    this.stores(f, h + 0.7, ze - 2.4, 3, 'x');
    this.candles(f, h + 3.3, ze + 2.2, true, 0.6, 4);
    this.torch(f, -h, -13.2 + (left < -14 ? 0.2 : 0), 90, 0.8);
    this.candles(f, h - 0.7, -2.2, true, 0.7, 4.5); this.candles(f, h - 0.8, -L + 7.5, true, 0.6, 4);
    for (const z of [zc - 7.5, zc + 7.5]) for (const x of [-4.4, 4.4]) this.low(f, x, z);
    this.gap(f, h - 3, zc); this.gap(f, -h + 4, -5); this.gap(f, 0, -L + 5);
    this.pack(f, room, 0, -4.2, { t: 7 });
    this.pack(f, room, h - 3, zc - 1, { t: 8, c: 1 });
    this.pack(f, room, -h + 3.4, zc - 3, { t: 6, c: 1 }, { minLamps: 1 });
    this.pack(f, room, 0, -L + 5.5, { t: 11, c: 2 });
    this.pack(f, room, h + 1.8, ze, { t: 3 });
    this.pack(f, room, 0, -L + 8, { t: 14, c: 3 }, { wave: lamp, pose: 'lying' });
  }

  /** The Back Gardens: washing frozen stiff on its lines, which hides whoever is behind it as nets do. A line is open at both ends. */
  protected override belfry(f: Frame, room: number, s: Size, lamp: number) {
    const { b, rng } = this, h = 12, L = 24;
    // The path goes from the way in to the lamp.
    if (s.side) b.paint(f, room, -h, -14, 0, -10, 'trod'); else b.paint(f, room, -2, -12, 2, 0, 'trod');
    b.paint(f, room, -h, -L, h, 0, 'snow');
    for (const x of [-h, h - 2]) for (const z of [-L, -2]) b.erase(f, x, z, x + 2, z + 2);
    this.scene(f, room, 'gardens_lamp', 0, -12);
    this.lampAt(f, 0, -12, 'belfry', lamp);
    const north = rng.chance(0.5), nz = north ? -18.4 : -5.4;
    this.opens(f, 'belfry', lamp, 0, -5.6, -L, 0);
    this.scene(f, room, 'gardens_row', 7.8, nz);
    const low = rng.chance(0.5), zp = low ? -5.4 : -18.4, zd = low ? -18.2 : -5.6;
    this.scene(f, room, 'gardens_shirt', -h + 2.5, zp, 90);
    this.scene(f, room, 'gardens_dog', -h + 2, zd, 90);
    this.scene(f, room, 'gardens_privy', north ? 0 : 4, -L + 1.5);
    const ze = north ? -6 : -18;
    b.paint(f, room, h, ze - 3, h + 4, ze + 3, 'snow');
    this.chest(f, h + 2.8, ze, -HALF, 'belfry');
    this.candles(f, h + 1, ze + 2.3, true, 0.5, 4); this.candles(f, -h + 0.8, -8.9, true, 0.6, 4.5);
    for (const [z, x0, x1] of [[-21, -8, 0], [-20.5, 2, 6], [-16.6, -8, 8], [-7, -8, 8], [-3, -8, -4], [-3, 4, 8]] as const) for (let x = x0; x < x1; x += 4) {
      if (!b.open(f, x, z - 0.4, x + 4, z + 0.4) || rng.chance(0.08)) continue;
      b.add(f, rng.chance(0.5) ? 'wash_row_a' : 'wash_row_b', x + 2, z, rng.range(-0.02, 0.02) + (rng.chance(0.5) ? Math.PI : 0)); b.curtain(f, x, Math.floor(z), x + 4, Math.floor(z) + 1);
    }
    this.gap(f, -6, -12); this.gap(f, 5, -17); this.gap(f, 5, -5);
    this.pack(f, room, 6, -12, { h: 3, t: 2 });
    this.pack(f, room, -7, -12, { h: 3 }, { minLamps: 1 });
    this.pack(f, room, 0, -4, { t: 7, h: 1 });
    this.pack(f, room, 1, -20, { t: 7, c: 2 });
    this.pack(f, room, h + 1.6, ze, { h: 2 });
    this.pack(f, room, 0, -12, { h: 8, t: 10, b: 1 }, { wave: lamp, pose: 'lying' });
  }

  /** The Row: six cottages on one side, six doors, six knockers; the lane before them, and low garden walls over the way. */
  protected override names(f: Frame, room: number, s: Size, lamp: number) {
    const { b, rng } = this, h = 10, L = s.L, bays = L / 6, bay = (i: number) => -3 - 6 * i;
    b.paint(f, room, -2, -L, 2, 0, 'trod');
    b.paint(f, room, -h, -L, h, 0, 'snow');
    this.scene(f, room, 'row_end', 0, -L + 6.5);
    this.lampAt(f, 0, -L + 2.5, 'names', lamp);
    const mid = Math.floor(bays / 2), flip = rng.chance(0.5);
    this.opens(f, 'names', lamp, 0, -h, bay(0), 90);
    const letter = this.scene(f, room, 'row_letter', -h + 1.8, bay(mid), 90), book = flip ? mid - 1 : mid + 1, dog = flip ? mid + 1 : mid - 1;
    const six = this.scene(f, room, 'row_six', -h + 1.8, bay(book), 90), boots = this.scene(f, room, 'row_boots', -h + 1.3, bay(dog), 90);
    // One door to a cottage, and the seventh, where there is one, is only a wall.
    for (let i = 1, n = 1; i < bays && n < 6; i++, n++) {
      const z = i === mid ? letter(-1.7, 0, 0)[1] : i === book ? six(0, 0, 0)[1] : i === dog ? boots(1.3, 0, 0)[1] : bay(i);
      this.door(f, n, -h, z, 90);
      if (i !== mid && i !== book && i !== dog && b.open(f, -h, z - 1, -h + 1.2, z + 1)) b.claim(f, -h, z - 1, -h + 1.2, z + 1);
    }
    this.scene(f, room, 'row_thursday', h - 2.2, bay(this.pick([mid, mid - 1])), 90);
    const zn = bay(mid + 1) - (bay(mid + 1) % 2 ? 1 : 0);
    b.paint(f, room, h, zn - 3, h + 4, zn + 3, 'snow');
    this.chest(f, h + 2.7, zn, -HALF, 'names');
    this.candles(f, h + 1, zn + 2.3, true, 0.5, 4);
    // Front gardens on the near side: a wall along the lane with ways through, and one across between two of them.
    for (let z = -L + 15; z < -5; z += 6) { this.low(f, 4.2, z, HALF); this.low(f, 7, z + 3); }
    for (let z = -L + 18; z < -7; z += 12) this.low(f, -4.4, z, HALF);
    for (let i = 0; i < bays; i++) {
      const z = bay(i);
      if (b.open(f, h - 1.2, z - 0.6, h, z + 0.6)) this.candles(f, h - 0.7, z, i % 2 === 0, 0.6, 4.2);
      if (i % 2 === 0 && b.open(f, -h, z - 3, -h + 1.2, z - 2)) this.candles(f, -h + 0.7, z - 2.5, true, 0.6, 4.2);
    }
    for (let i = 0; i < bays; i += 2) this.gap(f, i % 4 ? 5 : -3, bay(i));

    this.pack(f, room, 0, -4, { t: 9, c: 1 });
    this.pack(f, room, 0, bay(mid), { t: 8, h: 3, b: 1 });
    this.pack(f, room, h - 2.4, -4, { h: 3 }, { minLamps: 1 });
    this.pack(f, room, -h + 3, bay(mid) - 6, { t: 5, c: 1 }, { minLamps: 1 });
    // They get up out of the snow the length of the street.
    const spots: [number, number][] = [], cz = -L + 12;
    for (let z = -L + 8; z < Math.min(-2, -L + 31); z += 1.7) for (const x of [-8.4, -6.8, -5.4, -3, -1.2, 1.2, 3, 5.4, 6.8, 8.6]) spots.push([x, z]);
    spots.sort((p, q) => Math.hypot(p[0], p[1] - cz) - Math.hypot(q[0], q[1] - cz) || p[0] - q[0]);
    this.pack(f, room, 0, cz, { t: 68, h: 8, c: 6, b: 3 }, { wave: lamp, pose: 'lying' }, spots);
  }

  // ---------------------------------------------------------------- 6 and 7. The Stepping Stones, the Last House

  protected override ninth(H: number) {
    const { b, root } = this, z0 = -H - GAP, D = H === 10 ? this.pick([12, 14]) : 12, z1 = z0 - D, room = b.room(root, 'ninth', -6, z1 - 10, 6, -H, 'far');
    b.paint(root, room, -2, z0, 2, -H, 'plain');
    this.gates.push({ ...this.gate(0, -H, 0), lamps: 3 });
    // The brook goes across, 4 m of it, frozen at both edges, with four stones in it.
    b.paint(root, room, -6, z0 - 4, 6, z0, 'snow'); b.paint(root, room, -6, z0 - 8, 6, z0 - 4, 'brook'); b.paint(root, room, -6, z1, 6, z0 - 8, 'snow');
    for (let i = 0; i < b.piece.length; i++) if (b.piece[i] === PIECE_ID.brook_a) for (const k of [5, 7]) if (Math.hypot(b.px[i]! - wx(root, 1, z0 - k), b.pz[i]! - wz(root, 1, z0 - k)) < 0.1) { b.piece[i] = k === 7 ? PIECE_ID.brook_swept : PIECE_ID.brook_step; b.prot[i] = wr(root, 0); }
    for (const [x0, x1] of [[-6, 0], [2, 6]] as const) { this.freeze(root, x0, z0 - 5, x1, z0 - 4); this.freeze(root, x0, z0 - 8, x1, z0 - 7); }
    this.scene(root, room, 'stones_chrism', -4.5, z0 - 2.1, 90);
    this.chrism = this.point(root, -4.6, z0 - 2.1, HALF, 'ninth');
    this.scene(root, room, 'stones_hold', 4, z1 + 1.5);
    this.write(root, 'ninth', 'stones_swept', 1, z0 - 7);
    this.write(root, 'ninth', 'stones_water', -3.4, z0 - 5.6);
    this.candles(root, 5.2, z0 - 1, true, 0.7, 5); this.candles(root, -5.2, z1 + 1, true, 0.6, 5);
    this.gap(root, 0, z0 - 6, 8, 6, 0.9);
    b.paint(root, room, -2, z1 - 10, 2, z1, 'trod');
    b.claim(root, -2, z1 - 10, 2, z1, true);
    b.arch(root, 0, z1 - 9, 0);
    this.gates.push({ ...this.gate(0, z1 - 9, 0), lamps: -1 });
    b.add(root, this.gatePiece, 0, z1 - 9, 0);
    this.keeping(z1 - 10);
  }

  protected override keeping(south: number) {
    const { b, root } = this, f = inside(root, 0, south - 13, 0), room = b.room(f, 'keeping', -13, -13, 13, 13, 'round');
    // A garden path to the gate. Two metres, or the slabs of the snow beside it would lie half over it.
    b.paint(f, room, -1, -13, 1, 13, 'trod');
    b.paint(f, room, -13, -13, 13, 13, 'snow');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [w, d] of [[6, 2], [4, 4], [2, 6]] as const) {
      const xa = sx * 13, za = sz * 13; b.erase(f, Math.min(xa, xa - sx * w), Math.min(za, za - sz * d), Math.max(xa, xa - sx * w), Math.max(za, za - sz * d));
    }
    // The wall goes round it, and in it are six gates, evenly; the way in and the house lie between two of them.
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (5 / 6 - i / 3), x = Math.sin(a) * ROUND, z = Math.cos(a) * ROUND, r = a + Math.PI;
      b.add(f, 'garden_gate', x, z, r); b.solid(wx(f, x, z), wz(f, x, z), 1, 0.18, wr(f, r)); b.claim(f, x - 1.2, z - 1.2, x + 1.2, z + 1.2, true);
      this.round.push(this.point(f, x, z, r, 'keeping'));
    }
    this.scene(f, room, 'last_gate', 0, -11.8);
    b.solid(wx(f, 0, -ROUND), wz(f, 0, -ROUND), 1, 0.18, wr(f, 0));
    this.scene(f, room, 'last_seat', -10.1, 3.75, 110);
    this.bend(f);
    this.write(f, 'keeping', 'lastlane_lamp', -1.9, -11.6);
    this.write(f, 'keeping', 'lastlane_chair', 2.1, -11.6);
    for (const [x, z, r] of [[-7, -7, 45], [7, -7, -45], [-7, 7, 135], [7, 7, -135]] as const) {
      this.scene(f, room, 'last_brazier', x, z, 0);
      this.arenaLamps.push(this.point(f, x, z, r * Math.PI / 180, 'keeping'));
    }
    this.arenaMid = { x: wx(f, 0, 0), z: wz(f, 0, 0) };
    this.boss = this.point(f, 2.9, -2.9, Math.PI, 'keeping');
    for (const [x, z] of [[-11.1, -4.3], [10.7, 5.1]] as const) this.candles(f, x, z, true, 0.55, 4);
    for (const [x, z] of [[0, -5], [-6, 3], [6, 4]] as const) this.gap(f, x, z);
    // The house at the back of it, over the wall, with the lamp in its window.
    b.put('last_house', wx(f, 0, -16), 0, wz(f, 0, -16), wr(f, 0), 1);
    b.put('last_lamp', wx(f, 1.5, -15.86), 1.28, wz(f, 1.5, -15.86), wr(f, 0), 1);
    b.light(f, 1.5, 1.9, -14.6, 'flame', 'lamp', 9, 1.4, 9);
  }

  /** The wall of the last floor, two metres at a time from gate to gate, and nothing to walk on behind it. */
  private bend(f: Frame) {
    const { b } = this, deg = Math.PI / 180;
    // From, to and into how many, in degrees from the way in.
    for (const [from, to, n] of [[9.6, 25.6, 2], [34.4, 85.6, 6], [94.4, 145.6, 6], [154.4, 175.4, 3]] as const) for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const a = s * (from + (to - from) * (i + 0.5) / n) * deg, x = Math.sin(a) * ROUND, z = Math.cos(a) * ROUND, r = wr(f, a + Math.PI), in_ = 1 - 0.24 / ROUND;
      b.put('snow_wall', wx(f, x * in_, z * in_), i % 2 ? -0.012 : 0, wz(f, x * in_, z * in_), r, 1); b.solid(wx(f, x, z), wz(f, x, z), 1, 0.2, r);
    }
    // What lies behind it is the field.
    const mx = wx(f, 0, 0), mz = wz(f, 0, 0);
    for (let i = 0; i < b.piece.length; i++) if ((b.piece[i] === PIECE_ID.snowbed_a || b.piece[i] === PIECE_ID.snowbed_b) && Math.max(Math.abs(b.px[i]! - mx), Math.abs(b.pz[i]! - mz)) < 13 && Math.hypot(b.px[i]! - mx, b.pz[i]! - mz) > 13.6) b.py[i] = -0.085;
    for (let z = -12.5; z < 13; z++) for (let x = -12.5; x < 13; x++) {
      if (Math.hypot(x, z) < WITHIN || (z > 0 && Math.abs(x) < 2)) continue;
      const c = b.at(wx(f, x, z), wz(f, x, z)); b.tile[c] = Tile.Void; b.roomOf[c] = 0; b.low[c] = 1;
    }
  }

  // ---------------------------------------------------------------- the fields round it

  protected override dress(doors: readonly PointSpec[]) {
    const { b } = this, N = SHEET;
    this.bossAt = { x: this.boss.x, z: this.boss.z };
    for (const p of [...doors, ...this.lamps, ...this.chests]) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) this.ice[b.at(p.x + x, p.z + z)] = 0;
    // Two roofs meet on a hip round the corner of a house and in a valley in the corner of a yard, or one would stick out of the other.
    const wall = (i: number) => b.piece[i] === PIECE_ID.cot_wall_a || b.piece[i] === PIECE_ID.cot_wall_b || b.piece[i] === PIECE_ID.cot_wall_c;
    for (const hip of [true, false]) for (let i = 0; i < b.piece.length; i++) if (wall(i) && Math.abs(Math.sin(b.prot[i]!)) < 0.01) for (let k = 0; k < b.piece.length; k++) {
      if (!wall(k) || Math.sin(b.prot[k]!) < 0.99) continue;
      const s = hip ? 1 : -1;
      if (Math.abs(b.px[k]! - b.px[i]! - s) > 0.15 || Math.abs(b.pz[i]! - b.pz[k]! - s) > 0.15) continue;
      b.piece[i] = hip ? PIECE_ID.cot_hip_r : PIECE_ID.cot_nook_l; b.piece[k] = hip ? PIECE_ID.cot_hip_l : PIECE_ID.cot_nook_r; break;
    }
    // Snow has blown up along every edge of the ice.
    const wetOrIce = new Uint8Array(N * N);
    for (let i = 0; i < b.piece.length; i++) if (b.piece[i] === PIECE_ID.ice_a || b.piece[i] === PIECE_ID.brook_a || b.piece[i] === PIECE_ID.brook_step || b.piece[i] === PIECE_ID.brook_swept) for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) wetOrIce[b.at(b.px[i]! + x, b.pz[i]! + z)] = 1;
    for (const [dx, dz, rot] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, HALF], [1, 0, -HALF]] as const) for (let line = 1; line < N - 1; line++) for (let i = 1, len = 0; i < N; i++) {
      const x = dx ? line : i, z = dx ? i : line, c = z * N + x, o = c + dz * N + dx;
      if (i < N - 1 && wetOrIce[c] && !wetOrIce[o] && b.tile[o] === Tile.Floor) { len++; continue; }
      for (let k = 0; k < Math.ceil(len / 2); k++) { const u = i - len + Math.min(k * 2 + 1, Math.max(1, len - 1)) - MID, e = line + (dx + dz > 0 ? 1 : 0) - MID; b.put('snow_lip', dx ? e : u, 0, dx ? u : e, rot, 1); }
      len = 0;
    }
    // What is lit behind a window falls a little way out over the snow.
    let lit = 0;
    for (let i = 0; i < b.piece.length && lit < 24; i++) {
      if (b.piece[i] !== PIECE_ID.cot_wall_b) continue;
      const x = b.px[i]! + Math.sin(b.prot[i]!) * 1.2, z = b.pz[i]! + Math.cos(b.prot[i]!) * 1.2;
      let near = false;
      for (const l of b.lights) if (l.kind !== 'cold' && Math.hypot(l.x - x, l.z - z) < 4.5) near = true;
      if (near) continue;
      b.light(this.root0, x, 1.5, z, 'flame', 'candle', 5, 1, 1); lit++;
    }
  }

  protected override housed(home: HomeSpec) {
    const { b, rng } = this, N = SHEET, house = b.rooms[home.room]!, void_ = Tile.Void;
    const near = (x: number, z: number, r: number) => x > house.x - r && x < house.x + house.w + r && z > house.z - r && z < house.z + house.d + r;
    // How far each cell is from a floor that can be walked, up to 18 m.
    const far = new Uint8Array(N * N).fill(99), q: number[] = [];
    for (let c = 0; c < N * N; c++) if ((b.tile[c] === Tile.Floor || b.tile[c] === Tile.Gate) && b.roomOf[c] !== home.room + 1) { far[c] = 0; q.push(c); }
    for (let i = 0; i < q.length; i++) { const c = q[i]!, n = far[c]! + 1; if (n > 18) continue; for (const o of [1, -1, N, -N]) { const e = c + o; if (e >= 0 && e < N * N && far[e]! > n) { far[e] = n; q.push(e); } } }
    // The white fields, wherever the camera can look, and never where it looks at the Late House.
    for (let z = 8; z < N; z += 16) for (let x = 8; x < N; x += 16) {
      let seen = false;
      for (let v = -8; v < 8 && !seen; v += 2) for (let u = -8; u < 8; u += 2) if (far[(z + v) * N + x + u]! <= 16) { seen = true; break; }
      if (seen) b.put('snowfield', x - MID, -0.09, z - MID, rng.int(0, 4) * HALF, 1);
    }
    /** Whether something so high and wide may stand here: on no floor and before none. */
    const stands = (x: number, z: number, r: number, tall: number) => {
      if (near(x, z, 14)) return false;
      for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (Math.max(Math.abs(x + u), Math.abs(z + v)) > MID - 2 || b.tile[b.at(x + u, z + v)] !== void_) return false;
      for (let t = 0; t <= tall; t += 0.7) for (let w = -r; w <= r; w++) { const a = x - (t + r) * 0.7071 + w * 0.7071, e = z - (t + r) * 0.7071 - w * 0.7071; if (Math.max(Math.abs(a), Math.abs(e)) < MID - 1 && far[b.at(a, e)] === 0) return false; }
      return true;
    };
    const taken: number[] = [], clear = (x: number, z: number, r: number) => { for (let i = 0; i < taken.length; i += 3) if (Math.hypot(x - taken[i]!, z - taken[i + 1]!) < r + taken[i + 2]!) return false; return true; };
    // The rest of the village: a few cottages behind, with somebody still up in most of them; none so near the last house that it would not be the last.
    for (let tries = 0, n = 0; tries < 1400 && n < 12; tries++) {
      const r = b.rooms[rng.int(0, b.rooms.length)]!, x = Math.round(rng.range(r.x - 12, r.x + r.w + 6)), z = Math.round(rng.range(r.z - 12, r.z + r.d + 6));
      if (r === house || Math.hypot(x - this.arenaMid.x, z - this.arenaMid.z) < 26 || !stands(x, z, 4, 5) || !clear(x, z, 7)) continue;
      b.put('far_cottage', x, 0, z, rng.range(-0.25, 0.25) + (rng.chance(0.5) ? HALF : 0), 1); taken.push(x, z, 4); n++;
    }
    // Hedges between the fields, in rows, with a gap where somebody's gate was.
    for (let tries = 0, n = 0; tries < 700 && n < 44; tries++) {
      const r = b.rooms[tries % b.rooms.length]!, across = rng.chance(0.5), x = Math.round(rng.range(r.x - 13, r.x + r.w + 4)), z = Math.round(rng.range(r.z - 13, r.z + r.d + 4)), long = rng.int(3, 8), hole = rng.int(1, 7);
      if (r === house) continue;
      for (let i = 0; i < long; i++) {
        const hx = across ? x + i * 2 : x, hz = across ? z : z + i * 2;
        if (i === hole || Math.hypot(hx - this.arenaMid.x, hz - this.arenaMid.z) < 17 || !stands(hx, hz, 1, 2) || !clear(hx, hz, 0.9)) { if (i > hole) break; continue; }
        b.put('holly_hedge', hx, -0.06, hz, across ? 0 : HALF, 1); taken.push(hx, hz, 0.9); n++;
      }
    }
    for (let tries = 0, n = 0; tries < 2400 && n < 90; tries++) {
      const r = b.rooms[tries % b.rooms.length]!, x = rng.range(r.x - 9, r.x + r.w + 7), z = rng.range(r.z - 9, r.z + r.d + 7), tree = rng.chance(0.45);
      if (r === house || Math.hypot(x - this.arenaMid.x, z - this.arenaMid.z) < 14.4 || !stands(x, z, 1, tree ? 3.4 : 0.6) || !clear(x, z, 1.4)) continue;
      const scale = rng.range(0.8, 1.15);
      b.put(tree ? 'snow_tree' : rng.chance(0.4) ? 'holly' : 'snow_heap', x, -0.05, z, rng.range(0, 6.28), scale); taken.push(x, z, 1); n++;
    }
  }
}

/** Metres to a cell of the map of the snow. */
export const SNOW_CELL = 0.4;
