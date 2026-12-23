import { AreaId, ModelId, WEIR_DEAD, type Place } from '../game/ids.ts';
import { INSCRIPTIONS } from '../game/text.ts';
import { inside, MID, SHEET, wr, wx, wz, type Frame, type Masonry, type WallStyle } from './build.ts';
import { ALL_PIECES, RIVER, type Piece } from './kit.ts';
import { GAP, Generator, HALF, type Cast, type Lamp, type Size } from './plan.ts';
import { Tile, type DungeonData, type PointSpec } from './types.ts';

/**
 * The Weir (docs/PLACES.md): the abbey's plan, order and numbers, out of doors and half under water.
 *
 * Inside the plan the rooms keep the abbey's names, because the plan speaks of them; the last thing is to
 * give them their own (`OWN`). Whatever is not floor is river: there is no wall where one can look out over it.
 */
const OWN: Partial<Record<Place, Place>> = { stair: 'landing', well: 'towpath', pouring: 'nets', belfry: 'eels', names: 'lane', ninth: 'race', keeping: 'wheelhouse' };
/** Who stands at the Weir where the abbey's plan speaks of its own dead, once ids.ts says they are there (WEIR_DEAD). The dogs went everywhere. */
export const WEIR_CAST: Cast = { [ModelId.TallowedA]: ModelId.Drowned, [ModelId.TallowedB]: ModelId.Drowned, [ModelId.Chandler]: ModelId.Eelwife, [ModelId.Tollman]: ModelId.Lockman, [ModelId.Osmer]: ModelId.Hester };

/** A punt rides so high that no water shows in it. */
const AFLOAT = RIVER + 0.14;

export const MASONRY: Masonry = {
  floor(style, _i, _j, _nx, _nz, _lx, _x0, _x1, rng) {
    if (style === 'cobble' || style === 'nave') return rng.chance(0.22) ? 'cobble_b' : 'cobble_a';
    if (style === 'shingle' || style === 'worn') return rng.chance(0.3) ? 'shingle_b' : 'shingle_a';
    return rng.chance(0.16) ? 'deck_b' : 'deck_a';
  },
  wall(style, k, n, rng) {
    switch (style) {
      case 'paling': return k % 3 === 2 ? 'log_wall' : rng.chance(0.25) ? 'paling_b' : 'paling_a';
      case 'logs': return rng.chance(0.3) ? 'paling_a' : 'log_wall';
      case 'mill': case 'wheel': return k % 2 === 1 ? 'mill_wall_b' : 'mill_wall_a';
      case 'lane': return n < 2 ? 'cottage_a' : (['cottage_b', 'cottage_c', 'cottage_a'] as const)[(k + (rng.chance(0.2) ? 1 : 0)) % 3]!;
      default: return rng.chance(0.2) ? 'river_wall_b' : 'river_wall_a';
    }
  },
  low: (style) => (style === 'river' || style === 'lane' ? 'quay_stone' : 'quay_rope'),
  tall: (style, alongX) => style !== 'quay' && (alongX ? style !== 'wheel' : style !== 'bank'),
  pier: 'post_tall', stub: 'post_low', arch: 'gateway',
};

export class Weir extends Generator {
  override readonly area = AreaId.Weir;
  override readonly pieceNames = ALL_PIECES;
  override readonly cast = WEIR_DEAD ? WEIR_CAST : null;
  protected override readonly gatePiece: Piece = 'sluice_gate';
  protected override readonly onTheWay: Readonly<Record<Lamp, readonly string[]>> = { pouring: ['nets_long', 'nets_mend'], belfry: ['eels_hatch', 'eels_wind'], names: ['lane_shop', 'lane_sill'] };
  constructor(seed: number) { super(seed, MASONRY); }

  override build(): DungeonData {
    const d = super.build();
    if (WEIR_DEAD) this.sinkSome(d);
    const own = <T extends { place: Place }>(p: T) => { p.place = OWN[p.place] ?? p.place; };
    for (const list of [d.rooms, d.lamps, d.arenaLamps, d.chests, d.gateBraziers!, d.home!.doors, d.inscriptions, [d.start, d.boss, d.chrism]]) for (const p of list) own(p);
    return d;
  }
  /** Two out of three of the Drowned who would stand about in the water lie under it instead, where nobody sees them. Those who are part of a scene stay as they are. */
  private sinkSome(d: DungeonData) {
    const { water, spawns, w } = d;
    if (!water) return;
    for (const p of d.packs ?? []) for (let i = p.first; i < p.first + p.count; i++) {
      const s = spawns[i]!;
      if (s.model === ModelId.Drowned && s.pose !== 'lying' && s.clip === undefined && p.count > 1 && !this.inScene(p) && water[Math.floor(s.z) * w + Math.floor(s.x)]! > 0 && this.rng.chance(0.66)) s.pose = 'lying';
    }
  }
  private inScene(p: { fixed: boolean; minLamps: number }) { return p.fixed && p.minLamps === 0; }
  override write(f: Frame, place: Place, id: string, x: number, z: number) {
    const own = OWN[place] ?? place, index = INSCRIPTIONS[own].findIndex((i) => i.id === id);
    if (index >= 0) this.inscriptions.push({ x: wx(f, x, z), z: wz(f, x, z), place: own, index });
  }

  // ---------------------------------------------------------------- the same small jobs, with what there is here

  /** A lantern on the wall instead of a torch. */
  override torch(f: Frame, x: number, z: number, rot: 0 | 90, strength = 1) {
    const r = rot ? HALF : 0;
    this.b.add(f, 'wall_lantern', x, z, r);
    this.b.light(f, x + Math.sin(r) * 0.55, 2.05, z + Math.cos(r) * 0.55, 'flame', 'torch', 7.5, strength, 2);
  }
  /** Out of doors a candle would not last: a ferry lantern on its post where one burns, reeds where none does. */
  override candles(f: Frame, x: number, z: number, lit: boolean, strength = 0.6, radius = 4.5) {
    if (!lit) { this.b.add(f, this.rng.chance(0.5) ? 'reeds_a' : 'reeds_b', x, z, this.rng.range(0, 6), { scale: this.rng.range(0.5, 0.75) }); return; }
    this.b.add(f, 'ferry_lantern', x, z, this.rng.range(-0.4, 0.4));
    this.b.light(f, x, 2.05, z, 'flame', 'torch', radius + 2.2, strength * 1.5, 1);
  }
  override drips() {}
  override stores(f: Frame, x: number, z: number, n: number, along: 'x' | 'z') {
    for (let i = 0; i < n; i++) {
      const lx = along === 'x' ? x + i * 1.15 : x, lz = along === 'z' ? z + i * 1.15 : z;
      if (!this.b.open(f, lx - 0.5, lz - 0.5, lx + 0.5, lz + 0.5)) continue;
      const p = this.pick(['crate', 'barrel', 'sacks', 'eel_traps', 'net_floats'] as const);
      this.b.add(f, p, lx, lz, (along === 'z' ? HALF : 0) + this.rng.range(-0.15, 0.15), { scale: p === 'crate' || p === 'barrel' ? this.rng.range(0.85, 1) : 0.75 });
    }
  }
  /** A corner of 4 by 6 off the near side of a hall, boarded. It draws no lots, so that every hall stays as it was before there was one. */
  private boards(f: Frame, room: number, x: number, z: number) {
    const { b } = this;
    b.paint(f, room, x, z, x + 4, z + 6, null);
    for (let k = 0; k < 6; k++) b.add(f, k === 1 ? 'deck_b' : 'deck_a', x + 1 + (k % 2) * 2, z + 1 + (k >> 1) * 2);
    b.bare(f, x, z, x + 4, z + 6);
  }
  protected override wallsOf(p: Lamp): WallStyle { return p === 'names' ? 'lane' : p === 'belfry' ? 'mill' : 'paling'; }
  protected override recess(p: Lamp, f: Frame, z: number) {
    const { b } = this;
    if (p === 'names') { b.add(f, 'bench', -4.4, z - 0.8, HALF); this.candles(f, -4.2, z + 1.3, true); }
    else if (p === 'belfry') { b.add(f, 'eel_traps', -4.2, z - 0.9, HALF); this.candles(f, -4.3, z + 1.3, true, 0.45, 4); }
    else { b.add(f, 'net_floats', -4.3, z - 1.2, 0.1); b.add(f, 'oars', -4.85, z + 0.6, HALF); this.candles(f, -4.3, z + 1.4, true, 0.8, 5); }
  }

  // ---------------------------------------------------------------- 1. The Landing

  protected override stair(H: number, door: number) {
    const { b, rng, root } = this, len = this.pick([16, 18, 20]), LA = this.pick([26, 28, 30]);
    const x0 = door - 4, x1 = door + 4, zB = H + GAP, zA = zB + len, xe = x0 + LA;
    const room = b.room(root, 'stair', x0, zB, x1, zA + 8, 'river'), first = b.room(root, 'stair', x1, zA, xe, zA + 8, 'quay');
    b.paint(root, room, x0, zB, x1, zA + 8, 'cobble');
    b.paint(root, first, x1, zA, xe, zA + 8, 'deck');
    b.paint(root, room, door - 2, H, door + 2, zB, 'plain');
    b.arch(root, door, zB, 0);
    // Whoever rowed her here has gone back. The boat has not.
    this.river('punt', wx(root, xe - 4.4, zA - 1.5), wz(root, xe - 4.4, zA - 1.5), wr(root, 0.06), 1);
    this.candles(root, xe - 7, zA + 0.7, true, 0.9, 5);
    this.start = this.point(root, xe - 4, zA + 3.2, 0, 'stair');
    this.write(root, 'stair', 'landing_fares', xe - 6.8, zA + 1.2);
    const wall = xe - 7 - x1, swept = x1 + 3, pay = Math.min(xe - 13, x1 + 6 + (wall - 6) / 2 + 1);
    this.scene(root, first, 'landing_ferry', pay, zA + 1.5);
    this.scene(root, first, 'landing_swept', swept, zA + 2);
    const turned = rng.chance(0.75), zq = zA + 1;
    if (turned) this.scene(root, room, 'landing_left', x0 + 2, zq, 90); else this.candles(root, x0 + 0.9, zq + 2, true);
    this.scene(root, room, 'landing_boots', x0 + 1.5, zB + 4, 90);
    this.torch(root, x0, zB + 9, 90, 0.8);
    this.stores(root, x1 - 0.8, zB + 2, rng.int(1, 4), 'z');
    // The river has come up over the corner where one turns, and lies along the foot of the wall.
    b.flood(root, x1 - 4, zA + 2, x1 + 4, zA + 8, 4); b.flood(root, x1 - 2, zA - 6, x1, zA + 2, 4);
    b.flood(root, xe - 8, zA + 6, xe, zA + 8, 4);
    this.pack(root, room, door + 1.5, zA - 4, { t: 1 }, { fixed: true });
    this.pack(root, room, door - 0.5, zB + 8, { t: 2 }, { fixed: true });
    this.pack(root, room, door + 1, zB + 3, { t: 2 }, { minLamps: 1 });
  }

  // ---------------------------------------------------------------- 2. The Towpath

  protected override hub(H: number, door: number): number {
    const { b, rng, root } = this, room = b.room(root, 'well', -H, -H, H, H, 'bank');
    b.paint(root, room, -H, -H, H, H, 'cobble');
    this.scene(root, room, 'towpath_willow', 0, 0);
    b.solid(root.ox, root.oz, 1.45, 1.45, 0);
    const door3 = this.scene(root, room, 'towpath_last_door', 0, -H + 2.5);
    for (const [x, z] of [[-2.6, -0.6], [0, 0.9], [2.6, -0.6]] as const) { const [bx, bz] = door3(x, z, 0); this.braziers.push(this.point(root, bx, bz, 0, 'well')); }
    if (root.t) this.braziers.reverse();
    const flip = rng.chance(0.5), wide = H - 4;
    if (flip) { this.scene(root, room, 'towpath_supper', 6.6, -H + 2); this.scene(root, room, 'towpath_washing', -H + 1.5, H - 4.6, 90); }
    else { this.scene(root, room, 'towpath_supper', -H + 2, H - 4.4, 90); this.scene(root, room, 'towpath_washing', 4 + wide / 2, -H + 1.5); }
    this.write(root, 'well', 'towpath_marks', -H + 1.2, -H + 2.6);
    this.write(root, 'well', 'towpath_horse', 2.4, 3.2);
    this.candles(root, -H + 0.8, -H + 0.9, true, 0.9, 5);
    this.candles(root, H - 0.8, H - 0.8, true, 0.7, 5);
    this.stores(root, H - 0.8, H - 4.2, 3, 'z');
    // It stands along the near side and in one corner, and goes down a little with every lamp.
    b.flood(root, 2, 4, H, H, 4); b.flood(root, -H, H - 4, -door - 2, H, 4); b.flood(root, H - 4, 2, H, 4, 4);
    if (!flip) b.flood(root, -H, -H + 4, -H + 4, -2, 4);
    for (let i = 1; i <= 3; i++) this.pack(root, room, (i - 2) * 5.5, 5.6 - (i === 2 ? 0.8 : 0), i === 3 ? { t: 4, c: 1 } : { t: 3 }, { minLamps: i, fixed: true, pose: 'idle' });
    return room;
  }

  // ---------------------------------------------------------------- 3 to 5. The lamp halls

  protected override halls(): Record<Lamp, Size> {
    return {
      pouring: { W: this.pick([16, 20]), L: this.pick([28, 32]), far: 4, near: 4 },
      belfry: { W: 24, L: 24, far: 0, near: 4 },
      names: { W: 20, L: this.pick([36, 42]), far: 0, near: 4 },
    };
  }

  /** The Net Loft: a long yard of decking, with the nets hung across it in rows. */
  protected override pouring(f: Frame, room: number, s: Size, lamp: number) {
    const { b, rng } = this, h = s.W / 2, L = s.L, wide = s.W === 20;
    b.paint(f, room, -h, -L, h, 0, 'deck');
    const deep = this.pick([2, 4]);
    b.paint(f, room, -4, -L - deep, 4, -L, 'deck');
    this.scene(f, room, 'nets_lamp', 0, -L - deep + 2.5);
    this.lampAt(f, 0, -L - deep + 2.5, 'pouring', lamp);
    const zc = -L / 2 + 1;
    this.scene(f, room, 'nets_long', 0, zc, 90, { mirror: f.t === 1 });
    const zs = -L + 5 + this.pick([0, 2]), chapel = zs % 2 ? zs - 1 : zs;
    b.paint(f, room, -h - 4, chapel - 3, -h, chapel + 3, 'deck');
    this.scene(f, room, 'nets_catch', -h - 2.5, chapel, 90);
    this.scene(f, room, 'nets_floats', -h + 1.2, -7, 90, { mirror: true });
    const left = chapel + 3, room2 = left + 0.4 + 2.5;
    if (room2 + 2.5 < -12.2) this.scene(f, room, 'nets_boats', -h + 2, (room2 + 2.5 > -12.4 ? room2 : (left - 12) / 2), 90);
    else if (h - 4 >= 5) this.scene(f, room, 'nets_boats', h - 2.8, -L + 2);
    const ze = Math.round((-L * this.pick([0.3, 0.5, 0.7])) / 2) * 2;
    b.paint(f, room, h, ze - 3, h + 4, ze + 3, 'deck');
    this.chest(f, h + 2.6, ze, -HALF, 'pouring');
    this.stores(f, h + 0.7, ze - 2.4, 3, 'x');
    this.candles(f, h + 3.3, ze + 2.2, true, 0.6, 4);
    this.torch(f, -h, -13.2 + (left < -14 ? 0.2 : 0), 90, 0.8);
    this.candles(f, h - 0.7, -2.2, true, 0.7, 4.5); this.candles(f, h - 0.8, -L + 7.5, true, 0.6, 4);
    // The nets: rows across the yard with a way through at one end or the other, and some that only hang half way.
    let side = rng.chance(0.5) ? 1 : -1;
    for (let z = -5; z > -L + 5; z -= wide ? 4 : 5) {
      for (let x = -h + 2; x <= h - 4; x += 2) {
        if (side > 0 ? x > h - 6 : x < -h + 4) continue;
        if (!b.open(f, x, z - 1, x + 2, z + 1) || rng.chance(0.14)) continue;
        b.add(f, 'net_curtain', x + 1, z - 0.5, rng.range(-0.05, 0.05)); b.curtain(f, x, z - 1, x + 2, z);
      }
      side = -side;
    }
    b.flood(f, 2, -L, h, -L + 6, 1); b.flood(f, h - 4, ze - 3 > -L + 8 ? -L + 6 : -8, h, 0, 1); b.flood(f, -h, Math.max(-L + 8, chapel + 3), -h + 2, -12 - 2, 1);
    this.pack(f, room, 0, -4.2, { t: 7 });
    this.pack(f, room, h - 3, zc - 1, { t: 8, c: 1 });
    this.pack(f, room, -h + 3.4, zc - 3, { t: 6, c: 1 }, { minLamps: 1 });
    this.pack(f, room, 0, -L + 5.5, { t: 11, c: 2 });
    this.pack(f, room, h + 1.8, ze, { t: 3 });
    this.pack(f, room, 0, -L + 8, { t: 14, c: 3 }, { wave: lamp, pose: 'lying' });
  }

  /** The Eel House: causeways to an island, and black water in between. */
  protected override belfry(f: Frame, room: number, _s: Size, lamp: number) {
    const { b, rng } = this, h = 12, L = 24;
    b.paint(f, room, -h, -L, h, 0, 'cobble');
    for (const x of [-h, h - 2]) for (const z of [-L, -2]) b.erase(f, x, z, x + 2, z + 2);
    this.scene(f, room, 'eels_lamp', 0, -12);
    this.lampAt(f, 0, -12, 'belfry', lamp);
    const north = rng.chance(0.5), nz = north ? -18.4 : -5.4;
    this.scene(f, room, 'eels_alderman', 7.8, nz);
    const low = rng.chance(0.5), zp = low ? -5.4 : -18.4, zd = low ? -18.2 : -5.6;
    this.scene(f, room, 'eels_windlass', -h + 2.5, zp, 90);
    this.scene(f, room, 'eels_dogs', -h + 2, zd, 90);
    this.scene(f, room, 'eels_tanks', north ? 0 : 4, -L + 1.5);
    const ze = north ? -6 : -18;
    b.paint(f, room, h, ze - 3, h + 4, ze + 3, 'deck');
    this.chest(f, h + 2.8, ze, -HALF, 'belfry');
    this.candles(f, h + 1.2, ze - 2.3, false); this.candles(f, h + 1, ze + 2.3, true, 0.5, 4);
    this.candles(f, -h + 0.8, -8.9, true, 0.6, 4.5);
    this.write(f, 'belfry', 'eels_hatch', 2.7, -8);
    // The eel man's hut, on the other half of the near side: his door looks at Alderman.
    const zh = -24 - ze;
    this.boards(f, room, h, zh - 3);
    this.scene(f, room, 'eels_hut', h + 2, zh - 0.5, 0, { mirror: f.t === 1 });
    // Four pools. What is between them is the way round.
    for (const [x0, z0, x1, z1] of [[-10, -22, -2, -16], [2, -22, 10, -16], [-10, -8, -2, -2], [2, -8, 10, -2], [-12, -14, -6, -10], [6, -14, 12, -10]] as const) if (rng.chance(0.9)) b.flood(f, x0, z0, x1, z1, 2);
    this.pack(f, room, 6, -12, { h: 3, t: 2 });
    this.pack(f, room, -7, -12, { h: 3 }, { minLamps: 1 });
    this.pack(f, room, 0, -4, { t: 7, h: 1 });
    this.pack(f, room, 1, -20, { t: 7, c: 2 });
    this.pack(f, room, h + 1.6, ze, { h: 2 });
    this.pack(f, room, 0, -12, { h: 8, t: 10, b: 1 }, { wave: lamp, pose: 'lying' });
  }

  /** The Drowned Lane: a street with a row of doors on the far side. The crown of it is dry, the rest is up to the sills. */
  protected override names(f: Frame, room: number, s: Size, lamp: number) {
    const { b, rng } = this, h = 10, L = s.L, bays = L / 6, bay = (i: number) => -3 - 6 * i;
    b.paint(f, room, -h, -L, h, 0, 'cobble');
    this.scene(f, room, 'lane_lamp', 0, -L + 6.5);
    this.lampAt(f, 0, -L + 2.5, 'names', lamp);
    const mid = Math.floor(bays / 2), flip = rng.chance(0.5);
    this.scene(f, room, 'lane_milk', -h + 1.8, bay(mid), 90);
    const knock = flip ? mid - 1 : mid + 1, dog = flip ? mid + 1 : mid - 1;
    this.scene(f, room, 'lane_door', -h + 1.8, bay(knock), 90);
    this.scene(f, room, 'lane_dog', -h + 1.3, bay(dog) + this.pick([-1, 1]), 90);
    this.scene(f, room, 'lane_chairs', h - 2.4, bay(this.pick([mid, mid - 1])), 90);
    // A yard on the near side, with what was put there to be fetched.
    const zn = bay(mid + 1) - (bay(mid + 1) % 2 ? 1 : 0);
    b.paint(f, room, h, zn - 3, h + 4, zn + 3, 'shingle');
    this.chest(f, h + 2.7, zn, -HALF, 'names');
    b.add(f, 'hull', h + 1.5, zn - 2.1, 0.05, { scale: 0.7 }); this.candles(f, h + 1, zn + 2.3, true, 0.5, 4);
    this.write(f, 'names', 'lane_school', h - 1.4, bay(1));
    // The school porch, by the door with the chalk on it: small coats on a rail, and a cap that drips.
    const zs = bay(1), coats = (this.boards(f, room, h, zs - 3), this.scene(f, room, 'lane_cap', h + 2, zs - 1, 0, { mirror: f.t === 1 }));
    { const [x, z] = coats(1, -1.98, 0); b.add(f, 'coat_pegs', x, z, 0, { scale: 0.72 }); }
    { const [x, z] = coats(-0.45, -1.25, 0); this.hole(f, x, z, 1.1, 1.1, 2, 0.9); }
    for (let i = 0; i < bays; i++) {
      const z = bay(i);
      if (b.open(f, h - 1.2, z - 0.6, h, z + 0.6)) this.candles(f, h - 0.7, z, i % 2 === 0, 0.6, 4.2);
      if (b.open(f, -h, z - 2, -h + 1.2, z - 1)) this.candles(f, -h + 0.6, z - 1.5, i % 3 === 1, 0.5, 4);
    }
    // Two stretches where it has met in the middle.
    const over = this.pick([1, 2]);
    b.flood(f, -h, -L + 10, -4, -2, 3); b.flood(f, 4, -L + 10, h, -2, 3);
    b.flood(f, -4, bay(over) - 3, 4, bay(over) + 1, 3); b.flood(f, -4, bay(mid + 1) - 1, 4, bay(mid + 1) + 1, 3);
    b.light(f, 0, 4.5, -5, 'night', 'cold', 9, 0.45, 1); b.light(f, 0, 4.5, bay(mid), 'night', 'cold', 10, 0.5, 1);

    this.pack(f, room, 0, -5, { t: 9, c: 1 });
    this.pack(f, room, 0, bay(mid), { t: 8, h: 3, b: 1 });
    this.pack(f, room, h - 2.4, -4, { h: 3 }, { minLamps: 1 });
    this.pack(f, room, -h + 3, bay(mid) - 6, { t: 5, c: 1 }, { minLamps: 1 });
    const spots: [number, number][] = [];
    for (let z = -L + 7; z < Math.min(-3, -L + 27); z += 1.8) for (const x of [-8.7, -7.1, -5.4, -3.2, -1.1, 1.1, 3.1, 5.2, 6.9, 8.6]) spots.push([x, z]);
    const cz = -L + 12;
    spots.sort((p, q) => Math.hypot(p[0], p[1] - cz) - Math.hypot(q[0], q[1] - cz) || p[0] - q[0]);
    this.pack(f, room, 0, cz, { t: 68, h: 8, c: 6, b: 3 }, { wave: lamp, pose: 'lying' }, spots);
  }

  // ---------------------------------------------------------------- 6 and 7. The Race, the Wheelhouse

  protected override ninth(H: number) {
    const { b, root } = this, z0 = -H - GAP, D = H === 10 ? this.pick([12, 14]) : 12, z1 = z0 - D, room = b.room(root, 'ninth', -2, z1 - 10, 6, -H, 'bank');
    b.paint(root, room, -2, z0, 2, -H, 'plain');
    this.gates.push({ ...this.gate(0, -H, 0), lamps: 3 });
    b.paint(root, room, -2, z1, 6, z0, 'deck');
    // Along the race, in the order they are met: the Chrism, what she shut, and the cap last, beside the way over.
    this.scene(root, room, 'race_chrism', -0.5, z0 - 2.2, 90);
    this.chrism = this.point(root, -0.6, z0 - 2.2, HALF, 'ninth');
    this.scene(root, room, 'race_shut', -0.5, z0 - 7.2, 90);
    this.scene(root, room, 'race_hat', 4, z1 + 1.5);
    this.write(root, 'ninth', 'race_rule', 1.4, z1 + 0.9);
    this.candles(root, 5.3, z0 - 1, true, 0.7, 5);
    b.flood(root, 2, z1 + 4, 6, z0 - 4, 5);
    this.wheel(root, -5.2, z0 - D / 2, HALF, 1.0, 0.5);
    // A plank way over the tail of it. She has the far end.
    b.paint(root, room, -2, z1 - 10, 2, z1, 'plain');
    b.claim(root, -2, z1 - 10, 2, z1, true);
    b.arch(root, 0, z1 - 9, 0);
    this.gates.push({ ...this.gate(0, z1 - 9, 0), lamps: -1 });
    b.add(root, this.gatePiece, 0, z1 - 9, 0);
    this.keeping(z1 - 10);
  }

  protected override keeping(south: number) {
    const { b, root } = this, f = inside(root, 0, south - 13, 0), room = b.room(f, 'keeping', -13, -13, 13, 13, root.t ? 'mill' : 'wheel');
    b.paint(f, room, -13, -13, 13, 13, 'cobble');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [w, d] of [[6, 2], [4, 4], [2, 6]] as const) {
      const xa = sx * 13, za = sz * 13; b.erase(f, Math.min(xa, xa - sx * w), Math.min(za, za - sz * d), Math.max(xa, xa - sx * w), Math.max(za, za - sz * d));
    }
    this.scene(f, room, 'wheel_wheel', 0, -11);
    this.wheel(f, 0, -15.7, 0, 1.36, 1.5);
    this.scene(f, room, 'wheel_sacks', -13 + 1.7, 1.2, 90);
    for (const [x, z, r] of [[-7, -7, 45], [7, -7, -45], [-7, 7, 135], [7, 7, -135]] as const) {
      this.scene(f, room, 'wheel_arena_lamp', x, z, 0);
      this.arenaLamps.push(this.point(f, x, z, r * Math.PI / 180, 'keeping'));
    }
    this.scene(f, room, 'wheel_stone', 0, -3.3, 0, { solid: false });
    this.boss = this.point(f, 2.9, -2.9, Math.PI, 'keeping');
    for (const [x, z, lit] of [[-12.2, -4.8, 1], [12.2, -5.6, 0], [12.2, 5.8, 1], [-6.4, 12.2, 1], [6.4, 12.2, 0], [-10.4, -7.8, 0]] as const) this.candles(f, x, z, lit === 1, 0.55, 4);
    b.flood(f, -13, 7, 13, 13, 5); b.flood(f, 9, -3, 13, 7, 5); b.flood(f, -5, -13, 5, -9, 5);
  }

  // ---------------------------------------------------------------- the river, and what grows in it

  private readonly afloat: [Piece, number, number, number, number, number][] = [];
  /** Something out on the river, world coordinates. */
  private river(p: Piece, X: number, Z: number, rot: number, scale: number, y = AFLOAT) { this.afloat.push([p, X, Z, rot, scale, y]); }
  /** A mill wheel in the river, turning (engine/dungeon.ts). Its axle lies along z at rot 0. */
  private wheel(f: Frame, x: number, z: number, rot: number, scale: number, axle: number) { this.river('great_wheel', wx(f, x, z), wz(f, x, z), wr(f, rot), scale, axle); }

  protected override dress(doors: readonly PointSpec[]) {
    const { b, rng } = this, N = SHEET;
    // Nobody has to wade to a door of the Late House, or stands on wet feet at a lamp.
    for (const p of [...doors, ...this.lamps]) for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) b.wet[b.at(p.x + x, p.z + z)] = 0;
    for (const [p, x, z, r, s, y] of this.afloat) b.put(p, x, y, z, r, s);
    // The dry floor ends in a kerb wherever water begins.
    const kerb = (c: number) => { const style = b.styles[b.roomOf[c]! - 1]; return style === 'paling' || style === 'quay' ? 'kerb_timber' : 'kerb_stone'; };
    for (const [dx, dz, rot] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, HALF], [1, 0, -HALF]] as const) {
      for (let line = 1; line < N - 1; line++) for (let i = 1, len = 0; i < N; i++) {
        const x = dx ? line : i, z = dx ? i : line, c = z * N + x, o = c + dz * N + dx;
        if (i < N - 1 && b.wet[c] && !b.wet[o] && (b.tile[o] === Tile.Floor || b.tile[o] === Tile.Gate)) { len++; continue; }
        for (let k = 0; k < Math.ceil(len / 2); k++) {
          const u = i - len + Math.min(k * 2 + 1, Math.max(1, len - 1)) - MID, e = line + (dx + dz > 0 ? 1 : 0) - MID;
          b.put(kerb(dx ? (i - 1) * N + line : line * N + i - 1), dx ? e : u, 0, dx ? u : e, rot, 1);
        }
        len = 0;
      }
    }
    // Reeds along the outside of everything, willows where they hide nothing, a boat here and there.
    const floor = (x: number, z: number) => { const t = b.tile[b.at(x, z)]; return t === Tile.Floor || t === Tile.Gate; };
    /** Nothing to walk on where something `tall` would stand in front of it. */
    const clear = (x: number, z: number, tall: number, wide: number) => {
      for (let t = 0; t < tall * 0.9; t += 0.8) for (let w = -wide; w <= wide; w += wide / 2) if (floor(x - t * 0.7071 + w * 0.7071, z - t * 0.7071 - w * 0.7071)) return false;
      return true;
    };
    const near = (x: number, z: number, r: number) => { for (let a = 0; a < 8; a++) if (floor(x + Math.sin(a * Math.PI / 4) * r, z + Math.cos(a * Math.PI / 4) * r)) return true; return false; };
    const taken: number[] = this.afloat.flatMap(([p, x, z]) => [x, z, p === 'great_wheel' ? 6.5 : 2.6]);
    const alone = (x: number, z: number, r: number) => { for (let i = 0; i < taken.length; i += 3) if (Math.hypot(x - taken[i]!, z - taken[i + 1]!) < r + taken[i + 2]!) return false; return true; };
    let trees = 0, boats = 0, reeds = 0;
    for (let tries = 0; tries < 5200; tries++) {
      const x = rng.range(3 - MID, MID - 3), z = rng.range(3 - MID, MID - 3);
      if (floor(x, z) || b.ground[b.at(x, z)] !== 0) continue;
      const k = tries % 4;
      if (k === 0 && trees < 16 && !near(x, z, 1.2) && near(x, z, 3.2) && clear(x, z, 5.6, 2) && alone(x, z, 4)) { b.put('willow', x, RIVER, z, rng.range(0, 6.28), rng.range(0.85, 1.15)); taken.push(x, z, 3); trees++; }
      else if (k === 1 && boats < 7 && !near(x, z, 1.9) && near(x, z, 3) && clear(x, z, 0.6, 1.5) && alone(x, z, 2.6)) { b.put('punt', x, AFLOAT, z, this.pick([0, HALF]) + rng.range(-0.25, 0.25), 1); taken.push(x, z, 2.4); boats++; }
      else if (k > 1 && reeds < 150 && !near(x, z, 0.55) && near(x, z, 1.5) && clear(x, z, 1.2, 0.6) && alone(x, z, 0.5)) { b.put(rng.chance(0.5) ? 'reeds_a' : 'reeds_b', x, RIVER, z, rng.range(0, 6.28), rng.range(0.7, 1.15)); taken.push(x, z, 0.35); reeds++; }
    }
    this.moonlight();
  }
  /** The moon comes through broken cloud: soft-edged pools of it, the biggest where there is most to see. */
  private moonlight() {
    const { b, rng } = this;
    // Each wheel stands in one of its own, so that its rim and its wet paddles are seen against the river.
    for (const [p, x, z, , s, y] of this.afloat) if (p === 'great_wheel') this.sky.push({ x: x + 0.5 * (y + 2), z: z + 0.3 * (y + 2), w: 13 * s, d: 13 * s, rot: 0, shape: 4, strength: 0.5 });
    for (const r of b.rooms) {
      const n = Math.max(1, Math.round((r.w * r.d) / 70));
      for (let i = 0; i < n; i++) this.sky.push({ x: rng.range(r.x + 1, r.x + r.w - 1), z: rng.range(r.z + 1, r.z + r.d - 1), w: rng.range(6, 11), d: rng.range(5, 9), rot: rng.range(0, 3), shape: 4, strength: rng.range(0.42, 0.78) });
    }
  }
}
