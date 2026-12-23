import { AreaId, type Place } from '../game/ids.ts';
import { INSCRIPTIONS } from '../game/text.ts';
import { frame, inside, MID, SHEET, wr, wx, wz, type Frame, type Masonry, type WallStyle } from './build.ts';
import { PIECE_ID, RIVER, SCHOOL_ALL, type Piece } from './kit.ts';
import { GAP, Generator, HALF, type Lamp, type Size } from './plan.ts';
import { seat } from './schoolcast.ts';
import { Tile, type DungeonData, type PointSpec } from './types.ts';

/**
 * The Ferry School (docs/PLACES-4.md): the abbey's plan, order and numbers, in boards on the river bank, on a November afternoon.
 *
 * Inside the plan the rooms keep the abbey's names, because the plan speaks of them; the last thing is to give them their own (`OWN`).
 */
const OWN: Partial<Record<Place, Place>> = { stair: 'stage', well: 'yard', pouring: 'infants', belfry: 'cloaks', names: 'longroom', ninth: 'causeway', keeping: 'lamphead' };
/** Water, as the Weir numbers it: 1 to 3 run out with that lamp, 4 goes down with each, 5 stays. */
const INFANTS = 1, CLOAKS = 2, LONG = 3, YARD = 4, RIVERSIDE = 5;
/** She rides so high that no water shows in her. */
const AFLOAT = RIVER + 0.14;

/** Where the windows of the other bank are: x, y, z in the piece's own metres and which way the house looks (HOUSES in tools/art/kit_school.py). */
const HOUSES = [[-9.4, -1.8, 3.0, 1.9, 8, 2], [-5.6, -2.6, 3.6, 2.2, -4, 2], [-1.6, -1.7, 2.8, 1.8, 6, 1], [2.2, -2.9, 4.2, 2.3, 0, 3], [6.6, -2.0, 3.0, 1.9, -7, 1], [10.4, -1.2, 2.2, 1.6, 10, 1]] as const;
const WINDOWS = HOUSES.flatMap(([x, z, w, h, turn, n]) => Array.from({ length: n }, (_, i) => {
  const r = turn * Math.PI / 180, u = w * ((i + 1) / (n + 1) - 0.5), v = 1.33;
  return [x + u * Math.cos(r) + v * Math.sin(r), 0.25 + h * 0.55, z - u * Math.sin(r) + v * Math.cos(r), r] as const;
}));

export const MASONRY: Masonry = {
  floor(style, _i, _j, _nx, _nz, _lx, _x0, _x1, rng) {
    if (style === 'court') return rng.chance(0.22) ? 'sett_b' : 'sett_a';
    if (style === 'stage') return rng.chance(0.3) ? 'stage_b' : 'stage_a';
    return rng.chance(0.07) ? 'board_b' : 'board_a';
  },
  wall(style, k, n, rng) {
    if (style === 'shed') return 'shed_wall';
    if (n >= 3 && k % 2 === 1) return 'window_wall';
    return n > 2 && rng.chance(0.12) ? 'lime_wall_b' : 'lime_wall_a';
  },
  low: (style) => (style === 'far' || style === 'shed' ? 'quay_rail' : 'low_wall'),
  // Out on the boards there is no wall, and the yard is open towards the river.
  tall: (style, alongX) => style !== 'far' && (style !== 'open' || alongX),
  pier: 'corner_post', stub: 'stub_post', arch: 'doorway', light: true, rows: /^(board|stage)/,
};

export class School extends Generator {
  override readonly area = AreaId.School;
  override readonly pieceNames = SCHOOL_ALL;
  protected override readonly gatePiece: Piece = 'school_gate';
  protected override readonly onTheWay: Readonly<Record<Lamp, readonly string[]>> = { pouring: ['infants_pegs', 'infants_rule'], belfry: ['cloaks_rule', 'cloaks_names'], names: ['longroom_sum', 'longroom_line'] };
  /** The bell rope of each hall, by the way in, in the order of the lamps. On the sheet until the level is cut out of it. */
  private readonly ropes: PointSpec[] = [];
  private bossAt = { x: 0, z: 0 };
  /** Middle of the last deck, on the sheet. */
  private arenaMid = { x: 0, z: 0 };
  private readonly root0 = frame(0, 0);
  constructor(seed: number) { super(seed, MASONRY); }

  override build(): DungeonData {
    const d = super.build(), dx = d.boss.x - this.bossAt.x, dz = d.boss.z - this.bossAt.z;
    const own = <T extends { place: Place }>(p: T) => { p.place = OWN[p.place] ?? p.place; };
    d.ropes = this.ropes.map((r) => ({ ...r, x: r.x + dx, z: r.z + dz }));
    for (const list of [d.rooms, d.lamps, d.arenaLamps, d.chests, d.gateBraziers!, d.home!.doors, d.inscriptions, d.ropes, [d.start, d.boss, d.chrism]]) for (const p of list) own(p);
    return seat(d);
  }
  override write(f: Frame, place: Place, id: string, x: number, z: number) {
    const own = OWN[place] ?? place, index = INSCRIPTIONS[own].findIndex((i) => i.id === id);
    if (index >= 0) this.inscriptions.push({ x: wx(f, x, z), z: wz(f, x, z), place: own, index });
  }

  // ---------------------------------------------------------------- the same small jobs, with what there is here

  override torch(f: Frame, x: number, z: number, rot: 0 | 90, strength = 1) {
    const r = rot ? HALF : 0;
    this.b.add(f, 'hook_lamp', x, z, r);
    this.b.light(f, x + Math.sin(r) * 0.55, 1.95, z + Math.cos(r) * 0.55, 'flame', 'torch', 7, strength, 2);
  }
  override candles(f: Frame, x: number, z: number, lit: boolean, strength = 0.6, radius = 4.5) {
    if (!lit) { if (this.b.open(f, x - 0.3, z - 0.3, x + 0.3, z + 0.3)) this.b.add(f, 'stool', x, z, this.rng.range(0, 6), { scale: 0.9 }); return; }
    this.b.add(f, 'deck_lantern', x, z, this.rng.range(-0.4, 0.4));
    this.b.light(f, x + (f.t ? 0 : 0.3), 1.65, z + (f.t ? 0.3 : 0), 'flame', 'torch', radius + 1.5, strength * 1.4, 1);
  }
  override drips() {}
  protected override wallsOf(): WallStyle { return 'boards'; }
  protected override recess(p: Lamp, f: Frame, z: number) {
    const { b } = this;
    if (p === 'names') { b.add(f, 'bench', -4.4, z - 0.8, HALF); b.add(f, 'school_cap', -4.4, z - 0.9, 0.5, { y: 0.45 }); }
    else if (p === 'belfry') b.add(f, 'low_bench', -4.4, z - 0.9, HALF);
    else b.add(f, 'boot_shelf', -4.55, z - 0.8, HALF);
    this.candles(f, -4.2, z + 1.4, true, 0.7, 4.5);
  }
  private rope(f: Frame, place: Lamp, i: number) {
    this.b.add(f, 'bell_post', 3.1, -1.1, 0);
    this.b.claim(f, 2.5, -1.7, 3.7, -0.4);
    this.ropes[i] = this.point(f, 3.1, -1.1, 0, place);
  }
  /** One bench of a row, its desk in one with it, facing the lamp, where there is room for it. A row with a gap in it is still a row. */
  private bench(f: Frame, x: number, z: number) {
    if (!this.b.open(f, x - 0.8, z - 0.4, x + 0.8, z + 0.4)) return;
    this.b.add(f, 'form_desk', x, z, Math.PI + this.rng.range(-0.04, 0.04));
    this.b.claim(f, x - 0.8, z - 0.4, x + 0.8, z + 0.4);
  }

  // ---------------------------------------------------------------- 1. The Far Landing

  protected override stair(H: number, door: number) {
    const { b, rng, root } = this, len = this.pick([16, 18, 20]), LA = this.pick([26, 28, 30]);
    const x0 = door - 4, x1 = door + 4, zB = H + GAP, zA = zB + len, xe = x0 + LA;
    const room = b.room(root, 'stair', x0, zB, x1, zA + 8, 'shed'), first = b.room(root, 'stair', x1, zA, xe, zA + 8, 'far');
    b.paint(root, room, x0, zB, x1, zA + 8, 'stage');
    b.paint(root, first, x1, zA, xe, zA + 8, 'stage');
    b.paint(root, room, door - 2, H, door + 2, zB, 'plain');
    b.arch(root, door, zB, 0);
    this.candles(root, xe - 7, zA + 0.7, true, 0.9, 5);
    this.start = this.point(root, xe - 4, zA + 3.2, 0, 'stair');
    this.write(root, 'stair', 'stage_hours', xe - 6.8, zA + 1.2);
    const wall = xe - 7 - x1, swept = x1 + 3, wait = Math.min(xe - 13, x1 + 6 + (wall - 6) / 2 + 1);
    this.scene(root, first, 'stage_bell', wait, zA + 1.5);
    this.scene(root, first, 'stage_swept', swept, zA + 2);
    const turned = rng.chance(0.75), zq = zA + 1;
    if (turned) this.scene(root, room, 'stage_dinners', x0 + 2, zq, 90); else this.candles(root, x0 + 0.9, zq + 2, true);
    this.scene(root, room, 'stage_boots', x0 + 1.5, zB + 4, 90);
    this.torch(root, x0, zB + 9, 90, 0.8);
    this.stores(root, x1 - 0.8, zB + 2, rng.int(1, 4), 'z');
    // Where she ties up, out over the river on the side one looks towards.
    b.put('landing_stage', wx(root, wait + 5.6, zA), -0.02, wz(root, wait + 5.6, zA), wr(root, 0), 1);
    // The river has come up over the corner where one turns.
    b.flood(root, x1 - 4, zA + 2, x1 + 4, zA + 8, YARD); b.flood(root, xe - 8, zA + 6, xe, zA + 8, YARD);
    this.pack(root, room, door + 1.5, zA - 4, { t: 1 }, { fixed: true });
    this.pack(root, room, door - 0.5, zB + 8, { t: 2 }, { fixed: true });
    this.pack(root, room, door + 1, zB + 3, { t: 2 }, { minLamps: 1 });
  }

  // ---------------------------------------------------------------- 2. The Yard

  protected override hub(H: number, door: number): number {
    const { b, rng, root } = this, room = b.room(root, 'well', -H, -H, H, H, 'open');
    b.paint(root, room, -H, -H, H, H, 'court');
    this.scene(root, room, 'yard_pump', 0, 0);
    b.solid(root.ox, root.oz, 1.45, 1.45, 0);
    const gate = this.scene(root, room, 'yard_gate', 0, -H + 2.5);
    for (const [x, z] of [[-2.6, -0.6], [0, 0.9], [2.6, -0.6]] as const) { const [bx, bz] = gate(x, z, 0); this.braziers.push(this.point(root, bx, bz, 0, 'well')); }
    if (root.t) this.braziers.reverse();
    const flip = rng.chance(0.5), wide = H - 4;
    if (flip) { this.scene(root, room, 'yard_dinner', 6.6, -H + 2); this.scene(root, room, 'yard_towels', -H + 1.5, H - 4.6, 90); }
    else { this.scene(root, room, 'yard_dinner', -H + 2, H - 4.4, 90); this.scene(root, room, 'yard_towels', 4 + wide / 2, -H + 1.5); }
    // One to nine, in chalk, and a tenth square drawn beside it.
    b.add(root, 'hopscotch', H - 3, -1.4, root.t ? HALF : 0);
    this.write(root, 'well', 'yard_score', H - 3, 1.8);
    this.write(root, 'well', 'yard_rope', 2.4, 3.2);
    this.candles(root, -H + 0.8, -H + 0.9, true, 0.9, 5);
    this.candles(root, H - 0.8, H - 0.8, true, 0.7, 5);
    this.stores(root, H - 0.8, H - 4.2, 3, 'z');
    // A puddle in the one corner where there was always a puddle.
    b.flood(root, -H, H - 4, -door - 2, H, YARD); b.flood(root, H - 4, 4, H, H, YARD);
    for (let i = 1; i <= 3; i++) this.pack(root, room, (i - 2) * 5.5, 5.6 - (i === 2 ? 0.8 : 0), i === 3 ? { t: 4, c: 1 } : { t: 3 }, { minLamps: i, fixed: true, pose: 'idle' });
    return room;
  }

  // ---------------------------------------------------------------- 3 to 5. The three rooms

  protected override halls(): Record<Lamp, Size> {
    return {
      pouring: { W: this.pick([16, 20]), L: this.pick([28, 32]), far: 4, near: 4 },
      belfry: { W: 24, L: 24, far: 0, near: 4 },
      names: { W: 20, L: this.pick([36, 42]), far: 0, near: 4 },
    };
  }

  /** The Little Room: low benches round the stove, more of them towards both ends. */
  protected override pouring(f: Frame, room: number, s: Size, lamp: number) {
    const { b } = this, h = s.W / 2, L = s.L;
    b.paint(f, room, -h, -L, h, 0, 'board');
    const deep = this.pick([2, 4]);
    b.paint(f, room, -4, -L - deep, 4, -L, 'board');
    this.scene(f, room, 'infants_lamp', 0, -L - deep + 2.5);
    this.lampAt(f, 0, -L - deep + 2.5, 'pouring', lamp);
    this.rope(f, 'pouring', lamp);
    const zc = -L / 2 + 1;
    this.scene(f, room, 'infants_stove', 0, zc, 90, { mirror: f.t === 1 });
    const zs = -L + 5 + this.pick([0, 2]), nook = zs % 2 ? zs - 1 : zs;
    b.paint(f, room, -h - 4, nook - 3, -h, nook + 3, 'board');
    this.scene(f, room, 'infants_rest', -h - 2.5, nook, 90);
    this.scene(f, room, 'infants_mittens', -h + 1.2, -7, 90, { mirror: true });
    const left = nook + 3, room2 = left + 0.4 + 2.5;
    if (room2 + 2.5 < -12.2) this.scene(f, room, 'infants_store', -h + 2, (room2 + 2.5 > -12.4 ? room2 : (left - 12) / 2), 90);
    else if (h - 4 >= 5) this.scene(f, room, 'infants_store', h - 2.8, -L + 2);
    const ze = Math.round((-L * this.pick([0.3, 0.5, 0.7])) / 2) * 2;
    b.paint(f, room, h, ze - 3, h + 4, ze + 3, 'board');
    this.chest(f, h + 2.6, ze, -HALF, 'pouring');
    this.stores(f, h + 0.7, ze - 2.4, 3, 'x');
    this.candles(f, h + 3.3, ze + 2.2, true, 0.6, 4);
    this.torch(f, -h, -13.2 + (left < -14 ? 0.2 : 0), 90, 0.8);
    this.candles(f, h - 0.7, -2.2, true, 0.7, 4.5); this.candles(f, h - 0.8, -L + 7.5, true, 0.6, 4);
    for (const z of [zc - 6.5, zc + 6.5]) for (const x of [-3.2, 3.2]) this.bench(f, x, z);
    b.flood(f, h - 4, -L, h, -L + 6, INFANTS); b.flood(f, h - 2, -10, h, -4, INFANTS);
    this.hole(f, -h + 4, zc, 1.5, 5, 1, 0.7, HALF); this.hole(f, -h + 4, -6, 1.5, 5, 1, 0.6, HALF);
    this.pack(f, room, 0, -4.2, { t: 7 });
    this.pack(f, room, h - 3, zc - 1, { t: 8, c: 1 });
    this.pack(f, room, -h + 3.4, zc - 3, { t: 6, c: 1 }, { minLamps: 1 });
    this.pack(f, room, 0, -L + 5.5, { t: 11, c: 2 });
    this.pack(f, room, h + 1.8, ze, { t: 3 });
    this.pack(f, room, 0, -L + 8, { t: 14, c: 3 }, { wave: lamp, pose: 'lying' });
  }

  /** The Coat Room: rows of old coats, which hide whoever is behind them as nets do. A row is open at both ends. */
  protected override belfry(f: Frame, room: number, _s: Size, lamp: number) {
    const { b, rng } = this, h = 12, L = 24;
    b.paint(f, room, -h, -L, h, 0, 'board');
    for (const x of [-h, h - 2]) for (const z of [-L, -2]) b.erase(f, x, z, x + 2, z + 2);
    this.scene(f, room, 'cloaks_lamp', 0, -12);
    this.lampAt(f, 0, -12, 'belfry', lamp);
    this.rope(f, 'belfry', lamp);
    const north = rng.chance(0.5), nz = north ? -18.4 : -5.4;
    this.scene(f, room, 'cloaks_lost', 7.8, nz);
    const low = rng.chance(0.5), zp = low ? -5.4 : -18.4, zd = low ? -18.2 : -5.6;
    this.scene(f, room, 'cloaks_pegs', -h + 2.5, zp, 90);
    this.scene(f, room, 'cloaks_dogs', -h + 2, zd, 90);
    this.scene(f, room, 'cloaks_boots', north ? 0 : 4, -L + 1.5);
    const ze = north ? -6 : -18;
    b.paint(f, room, h, ze - 3, h + 4, ze + 3, 'board');
    this.chest(f, h + 2.8, ze, -HALF, 'belfry');
    this.candles(f, h + 1, ze + 2.3, true, 0.5, 4); this.candles(f, -h + 0.8, -8.9, true, 0.6, 4.5);
    for (const [z, x0, x1] of [[-21, -8, 0], [-20.5, 2, 6], [-16.6, -8, 8], [-7, -8, 8], [-3, -8, -4], [-3, 4, 8]] as const) for (let x = x0; x < x1; x += 4) {
      if (!b.open(f, x, z - 0.4, x + 4, z + 0.4) || rng.chance(0.08)) continue;
      b.add(f, rng.chance(0.5) ? 'coat_row_a' : 'coat_row_b', x + 2, z, rng.range(-0.02, 0.02) + (rng.chance(0.5) ? Math.PI : 0)); b.curtain(f, x, Math.floor(z), x + 4, Math.floor(z) + 1);
    }
    b.flood(f, 4, -22, 10, -16, CLOAKS); b.flood(f, -10, -22, -4, -16, CLOAKS); b.flood(f, 6, -14, 12, -10, CLOAKS);
    this.hole(f, -6, -12, 1.5, 5, 1, 0.7, HALF); this.hole(f, 5, -17, 1.5, 5, 1, 0.6, HALF);
    this.pack(f, room, 6, -12, { h: 3, t: 2 });
    this.pack(f, room, -7, -12, { h: 3 }, { minLamps: 1 });
    this.pack(f, room, 0, -4, { t: 7, h: 1 });
    this.pack(f, room, 1, -20, { t: 7, c: 2 });
    this.pack(f, room, h + 1.6, ze, { h: 2 });
    this.pack(f, room, 0, -12, { h: 8, t: 10, b: 1 }, { wave: lamp, pose: 'lying' });
  }

  /** The Long Room: benches in rows from the door to the desk, an aisle up the middle and one along each wall. */
  protected override names(f: Frame, room: number, s: Size, lamp: number) {
    const { b, rng } = this, h = 10, L = s.L, bays = L / 6, bay = (i: number) => -3 - 6 * i;
    b.paint(f, room, -h, -L, h, 0, 'board');
    this.scene(f, room, 'longroom_desk', 0, -L + 6.5);
    this.lampAt(f, 0, -L + 2.5, 'names', lamp);
    this.rope(f, 'names', lamp);
    const mid = Math.floor(bays / 2), flip = rng.chance(0.5);
    this.scene(f, room, 'longroom_window', -h + 1.8, bay(mid), 90);
    const book = flip ? mid - 1 : mid + 1, dog = flip ? mid + 1 : mid - 1;
    this.scene(f, room, 'longroom_board', -h + 1.8, bay(book), 90);
    this.scene(f, room, 'longroom_dog', -h + 1.3, bay(dog) + this.pick([-1, 1]), 90);
    this.scene(f, room, 'longroom_apart', h - 2.2, bay(this.pick([mid, mid - 1])), 90);
    const zn = bay(mid + 1) - (bay(mid + 1) % 2 ? 1 : 0);
    b.paint(f, room, h, zn - 3, h + 4, zn + 3, 'board');
    this.chest(f, h + 2.7, zn, -HALF, 'names');
    this.candles(f, h + 1, zn + 2.3, true, 0.5, 4);
    // The desk's own two rows are the first; the rest follow every 3 m to the door.
    for (let z = -L + 13.5; z < -5; z += 3) for (const x of [-4.7, -3.1, 3.1, 4.7]) this.bench(f, x, z);
    for (let i = 0; i < bays; i++) {
      const z = bay(i);
      if (b.open(f, h - 1.2, z - 0.6, h, z + 0.6)) this.candles(f, h - 0.7, z, i % 2 === 0, 0.6, 4.2);
      if (b.open(f, -h, z - 2, -h + 1.2, z - 1)) this.candles(f, -h + 0.6, z - 1.5, i % 3 === 1, 0.5, 4);
    }
    // It has come in at the near side, as far as the end of the second bench.
    b.flood(f, 6, -L + 10, h, -2, LONG); b.flood(f, 2, -16, 6, -10, LONG);
    for (let i = 1; i < bays - 1; i++) this.hole(f, -3, bay(i), 1.5, 5, 1, 0.75, HALF);
    b.light(f, 0, 4.5, -5, 'night', 'cold', 9, 0.45, 1); b.light(f, 0, 4.5, bay(mid), 'night', 'cold', 10, 0.5, 1);

    this.pack(f, room, 0, -4, { t: 9, c: 1 });
    this.pack(f, room, 0, bay(mid), { t: 8, h: 3, b: 1 });
    this.pack(f, room, h - 2.4, -4, { h: 3 }, { minLamps: 1 });
    this.pack(f, room, -h + 3, bay(mid) - 6, { t: 5, c: 1 }, { minLamps: 1 });
    // They get up from between the benches, two lines to a row.
    const spots: [number, number][] = [], cz = -L + 12;
    for (let z = -L + 9; z < Math.min(-2, -L + 31); z += 3) for (const o of [-0.65, 0.65]) for (const x of [-8.7, -7.2, -5.3, -3.7, -1.2, 1.2, 3.7, 5.3, 7.2, 8.7]) spots.push([x, z + o]);
    spots.sort((p, q) => Math.hypot(p[0], p[1] - cz) - Math.hypot(q[0], q[1] - cz) || p[0] - q[0]);
    this.pack(f, room, 0, cz, { t: 68, h: 8, c: 6, b: 3 }, { wave: lamp, pose: 'lying' }, spots);
  }

  // ---------------------------------------------------------------- 6 and 7. The Boards, the Lamp

  protected override ninth(H: number) {
    const { b, root } = this, z0 = -H - GAP, D = H === 10 ? this.pick([12, 14]) : 12, z1 = z0 - D, room = b.room(root, 'ninth', -6, z1 - 10, 6, -H, 'far');
    b.paint(root, room, -2, z0, 2, -H, 'plain');
    this.gates.push({ ...this.gate(0, -H, 0), lamps: 3 });
    b.paint(root, room, -6, z1, 6, z0, 'stage');
    // In the order they are met: the Chrism, what the lamp wants, and the cap last, beside the way out over the water.
    this.scene(root, room, 'causeway_chrism', -4.5, z0 - 2.2, 90);
    this.chrism = this.point(root, -4.6, z0 - 2.2, HALF, 'ninth');
    this.scene(root, room, 'causeway_oil', -4.5, z0 - 7.2, 90);
    this.scene(root, room, 'causeway_cap', 4, z1 + 1.5);
    this.write(root, 'ninth', 'causeway_count', 1.4, z1 + 0.9);
    // The plank she is told about is there.
    for (let i = 0; i < b.piece.length; i++) if ((b.piece[i] === PIECE_ID.stage_a || b.piece[i] === PIECE_ID.stage_b) && Math.hypot(b.px[i]! - wx(root, 1, z1 + 1), b.pz[i]! - wz(root, 1, z1 + 1)) < 0.1) b.piece[i] = PIECE_ID.stage_new;
    this.candles(root, 5.3, z0 - 1, true, 0.7, 5);
    b.flood(root, 2, z1 + 4, 6, z0 - 4, RIVERSIDE);
    b.paint(root, room, -2, z1 - 10, 2, z1, 'stage');
    b.claim(root, -2, z1 - 10, 2, z1, true);
    b.arch(root, 0, z1 - 9, 0);
    this.gates.push({ ...this.gate(0, z1 - 9, 0), lamps: -1 });
    b.add(root, this.gatePiece, 0, z1 - 9, 0);
    this.keeping(z1 - 10);
  }

  protected override keeping(south: number) {
    const { b, root } = this, f = inside(root, 0, south - 13, 0), room = b.room(f, 'keeping', -13, -13, 13, 13, 'far');
    b.paint(f, room, -13, -13, 13, 13, 'stage');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [w, d] of [[6, 2], [4, 4], [2, 6]] as const) {
      const xa = sx * 13, za = sz * 13; b.erase(f, Math.min(xa, xa - sx * w), Math.min(za, za - sz * d), Math.max(xa, xa - sx * w), Math.max(za, za - sz * d));
    }
    this.scene(f, room, 'lamp_register', 0, -11);
    this.scene(f, room, 'lamp_post', 0, 0.2);
    this.scene(f, room, 'lamp_dry', -13 + 1.7, 1.2, 90);
    for (const [x, z, r] of [[-7, -7, 45], [7, -7, -45], [-7, 7, 135], [7, 7, -135]] as const) {
      this.scene(f, room, 'lamp_brazier', x, z, 0);
      this.arenaLamps.push(this.point(f, x, z, r * Math.PI / 180, 'keeping'));
    }
    this.scene(f, room, 'lamp_line', 0, -3.3, 0, { solid: false });
    this.arenaMid = { x: wx(f, 0, 0), z: wz(f, 0, 0) };
    this.boss = this.point(f, 2.9, -2.9, Math.PI, 'keeping');
    for (const [x, z] of [[-12.2, -4.8], [12.2, 5.8], [-6.4, 12.2]] as const) this.candles(f, x, z, true, 0.55, 4);
    b.flood(f, -13, 9, 13, 13, RIVERSIDE); b.flood(f, 9, -5, 13, 5, RIVERSIDE);
    for (const [x, z] of [[0, -8], [-6, 3], [6, 4]] as const) this.hole(f, x, z, 9, 7, 4, 0.6, 0.4);
    // The boat, half way over, where it can be seen from the lamp and not reached.
    b.put('ferry_boat', wx(f, -17.2, -1.5), AFLOAT, wz(f, -17.2, -1.5), wr(f, 1.0), 1);
  }

  // ---------------------------------------------------------------- the bank

  private readonly banks: { x: number; z: number; half: number }[] = [];
  /** The other side of the river, `far` metres behind a lamp, square to whoever looks at it from there, if nothing of the school is in between. */
  private bank(x: number, z: number, far: number, half = 14, along = 0): { x: number; z: number } | null {
    const X = x + (along - far) * Math.SQRT1_2, Z = z - (along + far) * Math.SQRT1_2;
    for (let v = half > 9 ? -26 : -11; v <= 3; v++) for (let u = Math.floor(-half * (1 - Math.min(0, v) / 20)); u <= half * (1 - Math.min(0, v) / 20); u++) {
      const a = X + (v + u) * Math.SQRT1_2, b = Z + (v - u) * Math.SQRT1_2;
      if (Math.max(Math.abs(a), Math.abs(b)) < MID - 1 && this.b.tile[this.b.at(a, b)] !== Tile.Void) return null;
    }
    for (const o of this.banks) if (Math.hypot(o.x - X, o.z - Z) < half + o.half) return null;
    this.banks.push({ x: X, z: Z, half });
    this.b.put(half > 9 ? 'far_bank' : 'far_bank_b', X, RIVER, Z, Math.PI / 4, 1);
    return { x: X, z: Z };
  }
  /** Nine windows on it, and the one at the ferry house last. The game lights them in this order, when everything is over. */
  private windows(at: { x: number; z: number }) {
    for (const [x, y, z, r] of WINDOWS) this.b.put('far_window', at.x + (x + z) * Math.SQRT1_2, RIVER + y, at.z + (z - x) * Math.SQRT1_2, Math.PI / 4 + r, 1);
  }

  protected override dress(doors: readonly PointSpec[]) {
    const { b, rng } = this, N = SHEET;
    this.bossAt = { x: this.boss.x, z: this.boss.z };
    // Nobody has to wade to a door of the Late House, or stands on wet feet at a lamp.
    for (const p of [...doors, ...this.lamps, ...this.chests]) for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) b.wet[b.at(p.x + x, p.z + z)] = 0;
    // The dry floor ends in a kerb wherever water begins.
    for (const [dx, dz, rot] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, HALF], [1, 0, -HALF]] as const) for (let line = 1; line < N - 1; line++) for (let i = 1, len = 0; i < N; i++) {
      const x = dx ? line : i, z = dx ? i : line, c = z * N + x, o = c + dz * N + dx;
      if (i < N - 1 && b.wet[c] && !b.wet[o] && (b.tile[o] === Tile.Floor || b.tile[o] === Tile.Gate)) { len++; continue; }
      for (let k = 0; k < Math.ceil(len / 2); k++) { const u = i - len + Math.min(k * 2 + 1, Math.max(1, len - 1)) - MID, e = line + (dx + dz > 0 ? 1 : 0) - MID; b.put('kerb_board', dx ? e : u, 0, dx ? u : e, rot, 1); }
      len = 0;
    }
    // What is lit behind a tall window falls a little way into the room.
    const lit: number[] = [];
    for (let i = 0; i < b.piece.length && lit.length < 40; i++) {
      if (b.piece[i] !== PIECE_ID.window_wall) continue;
      const x = b.px[i]! + Math.sin(b.prot[i]!) * 1.1, z = b.pz[i]! + Math.cos(b.prot[i]!) * 1.1;
      let near = false;
      for (const l of b.lights) if (l.kind !== 'cold' && Math.hypot(l.x - x, l.z - z) < 4.5) near = true;
      for (const g of [...this.lamps, ...this.chests]) if (Math.hypot(g.x - x, g.z - z) < 3) near = true;
      if (near) continue;
      b.light(this.root0, x, 1.7, z, 'flame', 'candle', 4.6, 0.9, 1); lit.push(x, z);
    }
    // The other bank: behind the lamp at the end, and behind each hall where there is only river.
    for (let far = 15; far < 30; far++) { const at = this.bank(this.arenaMid.x, this.arenaMid.z, far); if (at) { this.windows(at); break; } }
    for (const l of this.lamps) { let done = false; for (let far = 11; !done && far < 15; far++) for (const along of [0, 4, -4, 8, -8, 11, -11]) if (!done) done = this.bank(l.x, l.z, far, 8, along) !== null; }
    // Reeds round the boards and the stage only: further up there is a school, and children pull them out.
    const wild = b.rooms.filter((r) => r.place === 'ninth' || r.place === 'keeping'), taken: number[] = [];
    const floor = (x: number, z: number) => { const t = b.tile[b.at(x, z)]; return t === Tile.Floor || t === Tile.Gate; };
    for (let tries = 0; tries < 1400 && taken.length < 180; tries++) {
      const r = wild[tries % wild.length]!, x = rng.range(r.x - 2, r.x + r.w + 2), z = rng.range(r.z - 2, r.z + r.d + 2);
      let free = true, near = false;
      for (let a = 0; a < 8; a++) { const u = Math.sin(a * Math.PI / 4), v = Math.cos(a * Math.PI / 4); if (floor(x + u * 0.55, z + v * 0.55)) free = false; if (floor(x + u * 1.5, z + v * 1.5)) near = true; }
      for (let t = 0; free && t < 1.1; t += 0.5) if (floor(x - t * 0.7071, z - t * 0.7071)) free = false;
      for (let i = 0; free && i < taken.length; i += 2) if (Math.hypot(x - taken[i]!, z - taken[i + 1]!) < 0.7) free = false;
      if (free && near) { b.put('rushes', x, RIVER, z, rng.range(0, 6.28), rng.range(0.7, 1.1)); taken.push(x, z); }
    }
  }
}
