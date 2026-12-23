import { plainSeed } from '../game/data/extras.ts';
import { Rng } from '../core/math.ts';
import { AreaId, FIELD_DEAD, ModelId, type Place } from '../game/ids.ts';
import { INSCRIPTIONS } from '../game/text.ts';
import { inside, MID, SHEET, wx, wz, type Frame, type Masonry, type WallStyle } from './build.ts';
import { FIELD_ALL, type Piece } from './kit.ts';
import { GAP, Generator, HALF, type Cast, type Lamp, type Size } from './plan.ts';
import { Tile, type DungeonData, type HomeSpec, type PointSpec } from './types.ts';

/**
 * The Long Field (docs/PLACES.md): the abbey's plan, order and numbers, under an evening sky.
 *
 * Inside the plan the rooms keep the abbey's names, because the plan speaks of them; the last thing is to give them their own (`OWN`).
 * Whatever is not floor is more field. Corn is painted per metre like the Weir's water (`Builder.sow`), in the zones of game/corn.ts.
 */
const OWN: Partial<Record<Place, Place>> = { stair: 'gap', well: 'headland', pouring: 'barn', belfry: 'stackyard', names: 'corn', ninth: 'lastrow', keeping: 'topfield' };
/** Who stands in the Field where the abbey's plan speaks of its own dead, once ids.ts says they are there (FIELD_DEAD): Gleaner, Crowman, Mower, Harvey. The dogs went everywhere. */
export const FIELD_CAST: Cast = { [ModelId.TallowedA]: ModelId.Gleaner, [ModelId.TallowedB]: ModelId.Gleaner, [ModelId.Chandler]: ModelId.Crowman, [ModelId.Tollman]: ModelId.Mower, [ModelId.Osmer]: ModelId.Harvey };
/** Corn, as in game/corn.ts, which this side does not load. */
const STANDING = 1, ROW = 2, RING = 3, BEYOND = 4;

export const MASONRY: Masonry = {
  floor(style, _i, _j, _nx, _nz, _lx, _x0, _x1, rng) {
    if (style === 'thresh') return rng.chance(0.4) ? 'thresh_b' : 'thresh_a';
    if (style === 'stubble' || style === 'court' || style === 'nave') { const k = rng.next(); return k < 0.12 ? 'stubble_c' : k < 0.42 ? 'stubble_b' : 'stubble_a'; }
    return rng.chance(0.25) ? 'track_b' : 'track_a';
  },
  wall(style, k, n, rng) {
    switch (style) {
      case 'barn': if (n < 3 || rng.chance(0.24)) return 'barn_wall_d'; return n >= 3 && k % 3 === 1 ? (rng.chance(0.55) ? 'barn_wall_b' : 'barn_wall_c') : 'barn_wall_a';
      case 'rick': return rng.chance(0.25) ? 'rick_wall_b' : 'rick_wall_a';
      default: return n > 2 && rng.chance(0.16) ? 'hedge_b' : 'hedge_a';
    }
  },
  low(style, rng) {
    if (style === 'barn') return 'brick_low';
    if (style === 'open' || style === 'rick') return rng.chance(0.25) ? 'hurdle_b' : 'hurdle_a';
    const k = rng.next();
    return k < 0.12 ? 'hurdle_b' : k < 0.4 ? 'hurdle_a' : 'bank_low';
  },
  // Where there is no hedge one looks out over the rest of it.
  tall: (style, alongX) => style !== 'far' && (style !== 'open' || alongX),
  pier: 'post_corn', stub: 'post_stub', arch: 'gateposts', rows: /^(stubble|thresh)/,
};

export class Field extends Generator {
  override readonly area = AreaId.Field;
  override readonly pieceNames = FIELD_ALL;
  override readonly cast = FIELD_DEAD ? FIELD_CAST : null;
  protected override readonly gatePiece: Piece = 'field_gate';
  protected override readonly onTheWay: Readonly<Record<Lamp, readonly string[]>> = { pouring: ['barn_flail', 'barn_owl'], belfry: ['stack_way', 'stack_smoke'], names: ['corn_ripe', 'corn_hide'] };
  /** Where the last row stands, on the sheet. */
  private row = { x: 0, z: 0, w: 0, d: 0 };
  /** Middle of the Top Field, on the sheet. */
  private top = { x: 0, z: 0 };
  constructor(seed: number) { super(seed, MASONRY); this.more = new Rng(plainSeed(seed) * 31 + 7); }

  override build(): DungeonData {
    const d = super.build();
    if (FIELD_DEAD) this.crouch(d);
    const own = <T extends { place: Place }>(p: T) => { p.place = OWN[p.place] ?? p.place; };
    for (const list of [d.rooms, d.lamps, d.arenaLamps, d.chests, d.gateBraziers!, d.home!.doors, d.inscriptions, [d.start, d.boss, d.chrism]]) for (const p of list) own(p);
    d.row = { ...this.row, x: this.row.x + d.boss.x - this.bossAt.x, z: this.row.z + d.boss.z - this.bossAt.z };
    d.scarecrows = this.crows.map((c) => ({ ...c, x: c.x + d.boss.x - this.bossAt.x, z: c.z + d.boss.z - this.bossAt.z, place: OWN[c.place] ?? c.place }));
    return d;
  }
  private bossAt = { x: 0, z: 0 };
  /** Most of the Gleaners who would stand about in the standing corn crouch in it instead, where nobody sees them, and of those who would stand near it one in two has gone in. Those who are part of a scene stay as they are. */
  private crouch(d: DungeonData) {
    const { corn, spawns, w, h, roomOf, blocked } = d, FAR = 5;
    if (!corn) return;
    for (const p of d.packs ?? []) for (let i = p.first; i < p.first + p.count; i++) {
      const s = spawns[i]!, c = Math.floor(s.z) * w + Math.floor(s.x);
      if (s.model !== ModelId.Gleaner || s.pose === 'lying' || s.clip !== undefined || p.count < 2 || (p.fixed && p.minLamps === 0)) continue;
      if (corn[c] === STANDING) { if (this.rng.chance(0.8)) s.pose = 'lying'; continue; }
      if (!this.rng.chance(0.5)) continue;
      const near: number[] = [];
      for (let z = Math.max(0, Math.floor(s.z) - FAR); z <= Math.min(h - 1, Math.floor(s.z) + FAR); z++) for (let x = Math.max(0, Math.floor(s.x) - FAR); x <= Math.min(w - 1, Math.floor(s.x) + FAR); x++) {
        const k = z * w + x;
        if (corn[k] === STANDING && blocked[k] === 0 && roomOf[k] === roomOf[c] && Math.hypot(x + 0.5 - s.x, z + 0.5 - s.z) < FAR && !spawns.some((o) => o !== s && Math.hypot(o.x - x - 0.5, o.z - z - 0.5) < 1.1)) near.push(k);
      }
      if (near.length === 0) continue;
      const k = near[this.rng.int(0, near.length)]!;
      s.x = k % w + 0.5; s.z = Math.floor(k / w) + 0.5; s.pose = 'lying';
    }
  }
  override write(f: Frame, place: Place, id: string, x: number, z: number) {
    const own = OWN[place] ?? place, index = INSCRIPTIONS[own].findIndex((i) => i.id === id);
    if (index >= 0) this.inscriptions.push({ x: wx(f, x, z), z: wz(f, x, z), place: own, index });
  }

  // ---------------------------------------------------------------- the same small jobs, with what there is here

  /** A lamp hung out of the hedge, or on the brick. */
  override torch(f: Frame, x: number, z: number, rot: 0 | 90, strength = 1) {
    const r = rot ? HALF : 0;
    this.b.add(f, 'wall_lamp', x, z, r);
    this.b.light(f, x + Math.sin(r) * 0.55, 1.95, z + Math.cos(r) * 0.55, 'flame', 'torch', 6.5, strength, 2);
  }
  /** A lamp on a crook where one burns, something growing where none does. */
  override candles(f: Frame, x: number, z: number, lit: boolean, strength = 0.6, radius = 4.5) {
    if (!lit) { this.b.add(f, this.rng.chance(0.6) ? 'poppies' : 'grass_tuft', x, z, this.rng.range(0, 6), { scale: this.rng.range(0.8, 1.1) }); return; }
    this.b.add(f, 'stake_lantern', x, z, this.rng.range(-0.4, 0.4));
    this.b.light(f, x + (f.t ? 0 : 0.3), 1.65, z + (f.t ? 0.3 : 0), 'flame', 'torch', radius + 1.5, strength * 1.4, 1);
  }
  /** Two sticks and a coat, up to `most` of them where there is room: harmless, and nobody can tell them from a Crowman by looking. */
  private crows: PointSpec[] = [];
  private posts(f: Frame, at: readonly (readonly [number, number])[], most: number) {
    const { b, rng } = this;
    let n = 0;
    for (const [x, z] of at) {
      if (n >= most || !b.open(f, x - 0.8, z - 0.8, x + 0.8, z + 0.8)) continue;
      this.crows.push(this.point(f, x, z, rng.range(0, 6.28), 'names'));
      b.solid(wx(f, x, z), wz(f, x, z), 0.3, 0, 0); b.claim(f, x - 0.8, z - 0.8, x + 0.8, z + 0.8); n++;
    }
  }
  /** Numbers for what only dresses a room, so that the plan of a seed stays what it was. */
  private readonly more: Rng;
  /** Stooks set up where there is room for them, each a little its own way. */
  private stooks(f: Frame, at: readonly (readonly [number, number])[], rot: number) {
    const { b, more: rng } = this;
    for (const [x, z] of at) if (b.open(f, x - 0.7, z - 0.7, x + 0.7, z + 0.7)) { b.add(f, 'stook', x, z, rot + rng.range(-0.18, 0.18), { scale: rng.range(0.9, 1.08) }); b.claim(f, x - 0.7, z - 0.7, x + 0.7, z + 0.7); }
  }
  /** Poppies never come alone. */
  private bloom(f: Frame, x: number, z: number, n: number) {
    for (let i = 0; i < n; i++) { const a = i * 2.4 + x, r = 0.55 * Math.sqrt(i), X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (this.b.open(f, X - 0.3, Z - 0.3, X + 0.3, Z + 0.3)) this.b.add(f, this.more.chance(0.72) ? 'poppies' : 'grass_tuft', X, Z, this.more.range(0, 6), { scale: this.more.range(0.85, 1.2) }); }
  }
  override drips() {}
  override stores(f: Frame, x: number, z: number, n: number, along: 'x' | 'z') {
    for (let i = 0; i < n; i++) {
      const lx = along === 'x' ? x + i * 1.2 : x, lz = along === 'z' ? z + i * 1.2 : z;
      if (!this.b.open(f, lx - 0.5, lz - 0.5, lx + 0.5, lz + 0.5)) continue;
      const p = this.pick(['crate', 'barrel', 'corn_sacks', 'sheaf', 'stook'] as const);
      this.b.add(f, p, lx, lz, (along === 'z' ? HALF : 0) + this.rng.range(-0.2, 0.2), { scale: p === 'crate' || p === 'barrel' ? this.rng.range(0.85, 1) : 0.8 });
    }
  }
  protected override wallsOf(p: Lamp): WallStyle { return p === 'names' ? 'open' : p === 'belfry' ? 'rick' : 'barn'; }
  protected override recess(p: Lamp, f: Frame, z: number) {
    const { b } = this;
    if (p === 'names') { b.add(f, 'bench', -4.4, z - 0.8, HALF); this.candles(f, -4.2, z + 1.3, true); }
    else if (p === 'belfry') { b.add(f, 'straw_heap', -4.2, z - 0.8, 0, { scale: 0.9 }); this.candles(f, -4.3, z + 1.3, true, 0.45, 4); }
    else { b.add(f, 'corn_sacks', -4.3, z - 1.1, HALF); b.add(f, 'cart_wheel', -4.5, z + 0.3, HALF); this.candles(f, -4.3, z + 1.4, true, 0.8, 5); }
  }

  // ---------------------------------------------------------------- 1. The Gap in the Hedge

  protected override stair(H: number, door: number) {
    const { b, rng, root } = this, len = this.pick([16, 18, 20]), LA = this.pick([26, 28, 30]);
    const x0 = door - 4, x1 = door + 4, zB = H + GAP, zA = zB + len, xe = x0 + LA;
    const room = b.room(root, 'stair', x0, zB, x1, zA + 8, 'hedge'), first = b.room(root, 'stair', x1, zA, xe, zA + 8, 'open');
    b.paint(root, room, x0, zB, x1, zA + 8, 'track');
    b.paint(root, first, x1, zA, xe, zA + 8, 'stubble');
    b.paint(root, room, door - 2, H, door + 2, zB, 'plain');
    b.arch(root, door, zB, 0);
    this.candles(root, xe - 7, zA + 0.7, true, 0.9, 5);
    this.start = this.point(root, xe - 4, zA + 3.2, 0, 'stair');
    b.add(root, 'thorn_bush', xe - 1.3, zA + 1.2, 1.2);
    this.write(root, 'stair', 'gap_shut', xe - 6.8, zA + 1.2);
    const wall = xe - 7 - x1, swept = x1 + 3, pay = Math.min(xe - 13, x1 + 6 + (wall - 6) / 2 + 1);
    this.scene(root, first, 'gap_stile', pay, zA + 1.5);
    this.scene(root, first, 'gap_rake', swept, zA + 2);
    const turned = rng.chance(0.75), zq = zA + 1;
    if (turned) this.scene(root, room, 'gap_cart', x0 + 2, zq, 90); else this.candles(root, x0 + 0.9, zq + 2, true);
    this.scene(root, room, 'gap_wages', x0 + 1.5, zB + 4, 90);
    this.scene(root, room, 'gap_dinner', x0 + 1.2, zB + 8.6, 90);
    this.torch(root, x0, zB + 9, 90, 0.8);
    this.stores(root, x1 - 0.8, zB + 2, rng.int(1, 4), 'z');
    // A little of it comes in over the corner, and runs along the near side.
    b.sow(root, x1 - 1, zA + 5, x1 + 5, zA + 8, STANDING); b.sow(root, x1 + 9, zA + 6, xe - 8, zA + 8, STANDING);
    // What was cut last stands in a row along the near side to show the way in, and nobody has weeded it since.
    this.stooks(root, [xe - 8.6, xe - 11.4, xe - 14.2, x1 + 7.4].map((x) => [x, zA + 6.4] as const), 0);
    this.bloom(root, xe - 6.6, zA + 6.2, 5); this.bloom(root, x1 + 2, zA + 6.6, 4); this.bloom(root, x1 - 1.2, zB + 12, 4); this.bloom(root, xe - 9.6, zA + 1, 3);
    if (b.open(root, xe - 2.4, zA + 4.6, xe - 0.4, zA + 6.6)) { b.add(root, 'grindstone', xe - 1.4, zA + 5.6, -0.5); b.claim(root, xe - 2.4, zA + 4.6, xe - 0.4, zA + 6.6); }
    this.pack(root, room, door + 1.5, zA - 4, { t: 1 }, { fixed: true });
    this.pack(root, room, door - 0.5, zB + 8, { t: 2 }, { fixed: true });
    this.pack(root, room, door + 1, zB + 3, { t: 2 }, { minLamps: 1 });
  }

  // ---------------------------------------------------------------- 2. The Headland

  protected override hub(H: number, door: number): number {
    const { b, rng, root } = this, room = b.room(root, 'well', -H, -H, H, H, 'open');
    b.paint(root, room, -H, -H, H, H, 'stubble');
    this.scene(root, room, 'headland_thorn', 0, 0);
    b.solid(root.ox, root.oz, 1.45, 1.45, 0);
    const door3 = this.scene(root, room, 'headland_last_gate', 0, -H + 2.5);
    for (const [x, z] of [[-2.6, -0.6], [0, 0.9], [2.6, -0.6]] as const) { const [bx, bz] = door3(x, z, 0); this.braziers.push(this.point(root, bx, bz, 0, 'well')); }
    if (root.t) this.braziers.reverse();
    const flip = rng.chance(0.5), wide = H - 4;
    if (flip) { this.scene(root, room, 'headland_table', 6.6, -H + 2); this.scene(root, room, 'headland_tools', -H + 1.5, H - 4.6, 90); }
    else { this.scene(root, room, 'headland_table', -H + 2, H - 4.4, 90); this.scene(root, room, 'headland_tools', 4 + wide / 2, -H + 1.5); }
    this.write(root, 'well', 'headland_weather', -H + 1.2, -H + 2.6);
    this.write(root, 'well', 'headland_birds', 2.4, 3.2);
    this.candles(root, -H + 0.8, -H + 0.9, true, 0.9, 5);
    this.candles(root, H - 0.8, H - 0.8, true, 0.7, 5);
    this.stores(root, H - 0.8, H - 4.2, 3, 'z');
    b.sow(root, H - 3, -H, H, -3, STANDING); b.sow(root, -door + 3, H - 1, H - 8, H, STANDING);
    this.posts(root, [[H - 2.2, 4.4], [-H + 2.2, -4.6], [4.6, H - 2.2]], 2);
    // The one in the good jacket, by the corn if there is room, and never on anybody's way.
    const by = ([[H - 4.4, -5], [H - 4.4, -3.4], [-H + 2.6, -4], [-H + 2.6, -2.4], [H - 4.4, 4.4], [5, H - 3.6]] as const).find(([x, z]) => b.open(root, x - 1.3, z - 1.2, x + 1.3, z + 1.2, 0.4));
    if (by) {
      this.scene(root, room, 'headland_jacket', by[0], by[1]);
      this.crows.push(this.point(root, by[0], by[1] - 0.2, HALF / 2, 'well')); b.solid(wx(root, by[0], by[1] - 0.2), wz(root, by[0], by[1] - 0.2), 0.3, 0, 0);
    }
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

  /** The Threshing Barn: brick along the far sides, a floor of oak down the middle, and the roof gone in. */
  protected override pouring(f: Frame, room: number, s: Size, lamp: number) {
    const { b } = this, h = s.W / 2, L = s.L, wide = s.W === 20;
    b.paint(f, room, -4, -L + 2, 4, -4, 'thresh');
    b.paint(f, room, -h, -L, h, 0, 'track');
    const deep = this.pick([2, 4]);
    b.paint(f, room, -4, -L - deep, 4, -L, 'thresh');
    this.scene(f, room, 'barn_lamp', 0, -L - deep + 2.5);
    this.lampAt(f, 0, -L - deep + 2.5, 'pouring', lamp);
    const zc = -L / 2 + 1;
    this.scene(f, room, 'barn_floor', 0, zc, 90, { mirror: f.t === 1 });
    const zs = -L + 5 + this.pick([0, 2]), chapel = zs % 2 ? zs - 1 : zs;
    b.paint(f, room, -h - 4, chapel - 3, -h, chapel + 3, 'thresh');
    this.scene(f, room, 'barn_plates', -h - 2.5, chapel, 90);
    this.scene(f, room, 'barn_sacks', -h + 1.2, -7, 90, { mirror: true });
    const left = chapel + 3, room2 = left + 0.4 + 2.5;
    if (room2 + 2.5 < -12.2) this.scene(f, room, 'barn_loft', -h + 2, (room2 + 2.5 > -12.4 ? room2 : (left - 12) / 2), 90);
    else if (h - 4 >= 5) this.scene(f, room, 'barn_loft', h - 2.8, -L + 2);
    const ze = Math.round((-L * this.pick([0.3, 0.5, 0.7])) / 2) * 2;
    b.paint(f, room, h, ze - 3, h + 4, ze + 3, 'thresh');
    this.chest(f, h + 2.6, ze, -HALF, 'pouring');
    this.stores(f, h + 0.7, ze - 2.4, 3, 'x');
    this.candles(f, h + 3.3, ze + 2.2, true, 0.6, 4);
    this.torch(f, -h, -13.2 + (left < -14 ? 0.2 : 0), 90, 0.8);
    this.candles(f, h - 0.7, -2.2, true, 0.7, 4.5); this.candles(f, h - 0.8, -L + 7.5, true, 0.6, 4);
    // Straw where the bays were, thicker towards the walls.
    for (const [x, z] of [[-h + 2.2, -L + 2], [h - 2, zc + 4], [h - 1.8, zc - 5], [-h + 1.6, zc + 1], [h - 1.6, -5]] as const) if (b.open(f, x - 1, z - 1, x + 1, z + 1)) b.add(f, 'straw_heap', x, z, this.rng.range(0, 6), { scale: this.rng.range(0.7, 1.2) });
    if (wide) for (const z of [zc - 9, zc + 8]) if (b.open(f, h - 3, z - 1, h - 1, z + 1)) { b.add(f, 'grindstone', h - 2, z, 0.3); b.claim(f, h - 3, z - 1, h - 1, z + 1); }
    this.pack(f, room, 0, -4.2, { t: 7 });
    this.pack(f, room, h - 3, zc - 1, { t: 8, c: 1 });
    this.pack(f, room, -h + 3.4, zc - 3, { t: 6, c: 1 }, { minLamps: 1 });
    this.pack(f, room, 0, -L + 5.5, { t: 11, c: 2 });
    this.pack(f, room, h + 1.8, ze, { t: 3 });
    this.pack(f, room, 0, -L + 8, { t: 14, c: 3 }, { wave: lamp, pose: 'lying' });
  }

  /** The Stackyard: a maze of ricks round a lamp. A big one gets through everywhere. */
  protected override belfry(f: Frame, room: number, _s: Size, lamp: number) {
    const { b, rng } = this, h = 12, L = 24;
    b.paint(f, room, -h, -L, h, 0, 'track');
    for (const x of [-h, h - 2]) for (const z of [-L, -2]) b.erase(f, x, z, x + 2, z + 2);
    this.scene(f, room, 'stack_lamp', 0, -12);
    this.lampAt(f, 0, -12, 'belfry', lamp);
    const north = rng.chance(0.5), nz = north ? -18.4 : -5.4;
    this.scene(f, room, 'stack_tenth', 7.8, nz);
    const low = rng.chance(0.5), zp = low ? -5.4 : -18.4, zd = low ? -18.2 : -5.6;
    this.scene(f, room, 'stack_ladder', -h + 2.5, zp, 90);
    this.scene(f, room, 'stack_dogs', -h + 2, zd, 90);
    this.scene(f, room, 'stack_sheaves', north ? 0 : 4, -L + 1.5);
    const ze = north ? -6 : -18;
    b.paint(f, room, h, ze - 3, h + 4, ze + 3, 'stubble');
    this.chest(f, h + 2.8, ze, -HALF, 'belfry');
    this.candles(f, h + 1.2, ze - 2.3, false); this.candles(f, h + 1, ze + 2.3, true, 0.5, 4);
    this.candles(f, -h + 0.8, -8.9, true, 0.6, 4.5);
    // The ricks: wherever one fits with 2.7 m left to walk round it, the likeliest places first.
    const clear = 2.7, spots: (readonly [number, number, 0 | 1])[] = [[-4.4, -17.4, 0], [4.4, -6.6, 0], [4.4, -17.6, 0], [-4.4, -6.4, 0], [8.4, -12, 1], [-8.2, -12, 1], [0, -5, 0], [h - 1.45, -11.8, 0], [h - 1.45, -20, 0], [h - 1.45, -4, 0], [3.4, -1.5, 0], [-3.4, -1.5, 0], [6.8, -1.5, 0]];
    for (const [x, z, long] of spots) {
      const u = long ? 1.05 : 1.4, v = long ? 2.1 : 1.4;
      if (!b.open(f, x - u, z - v, x + u, z + v) || Math.abs(x) < 3.6 && z > -4.2) continue;
      let ok = true;
      const s = b.solids, X = wx(f, x, z), Z = wz(f, x, z);
      for (let i = 0; ok && i < s.length; i += 5) ok = Math.hypot(s[i]! - X, s[i + 1]! - Z) > Math.max(u, v) + Math.max(s[i + 2]!, s[i + 3]!) + clear || s[i + 2]! < 0.5;
      // Hard against a side, or far enough from it.
      const side = h - Math.abs(x) - u; if (side > 0.35 && side < clear) ok = false;
      if (!ok) continue;
      b.add(f, long ? 'rick_long' : 'rick', x, z, long ? HALF : rng.range(0, 6));
      b.claim(f, x - u, z - v, x + u, z + v);
    }
    this.posts(f, [[-6.4, -1.8], [6.2, -21.6], [-1.8, -21.4], [1.6, -7.6]], 2);
    this.pack(f, room, 6, -12, { h: 3, t: 2 });
    this.pack(f, room, -7, -12, { h: 3 }, { minLamps: 1 });
    this.pack(f, room, 0, -4, { t: 7, h: 1 });
    this.pack(f, room, 1, -20, { t: 7, c: 2 });
    this.pack(f, room, h + 1.6, ze, { h: 2 });
    this.pack(f, room, 0, -12, { h: 8, t: 10, b: 1 }, { wave: lamp, pose: 'lying' });
  }

  /** The Standing Corn: shoulder high from side to side, with a path through it that does not go straight. */
  protected override names(f: Frame, room: number, s: Size, lamp: number) {
    const { b, rng } = this, h = 10, L = s.L, bays = L / 6, bay = (i: number) => -3 - 6 * i;
    b.paint(f, room, -h, -L, h, 0, 'stubble');
    this.scene(f, room, 'corn_lamp', 0, -L + 6.5);
    this.lampAt(f, 0, -L + 2.5, 'names', lamp);
    const mid = Math.floor(bays / 2), flip = rng.chance(0.5);
    this.scene(f, room, 'corn_chair', -h + 1.8, bay(mid), 90);
    const crow = flip ? mid - 1 : mid + 1, dog = flip ? mid + 1 : mid - 1;
    this.scene(f, room, 'corn_crow', -h + 1.8, bay(crow), 90);
    this.scene(f, room, 'corn_dog', -h + 1.3, bay(dog) + this.pick([-1, 1]), 90);
    this.scene(f, room, 'corn_lost', h - 2.4, bay(this.pick([mid, mid - 1])), 90);
    const zn = bay(mid + 1) - (bay(mid + 1) % 2 ? 1 : 0);
    b.paint(f, room, h, zn - 3, h + 4, zn + 3, 'stubble');
    this.chest(f, h + 2.7, zn, -HALF, 'names');
    b.add(f, 'stook', h + 1.2, zn - 2.2, 0.2); this.candles(f, h + 1, zn + 2.3, true, 0.5, 4);
    b.sow(f, -h, -L, h, 0, STANDING);
    // The path: two slow bends, 4 m wide, a place to stand in the middle of it, and a way off to the yard.
    const bend = flip ? 1 : -1, reach = rng.range(3.2, 4.6), way = (z: number) => Math.sin((z / (L - 12)) * Math.PI * 2) * reach * bend;
    for (let z = -0.5; z > -L + 12; z--) { const c = Math.round(way(z)); b.sow(f, c - 2, z - 0.5, c + 2, z + 0.5, 0); }
    const zm = bay(mid), cm = Math.round(way(zm));
    for (let z = -4; z < 4; z++) { const w = Math.round(Math.sqrt(16 - (z + 0.5) ** 2) * 1.1); b.sow(f, cm - w, zm + z, cm + w, zm + z + 1, 0); }
    b.sow(f, Math.round(way(zn)), zn - 1, h, zn + 1, 0);
    for (let i = 0; i < bays; i++) {
      const z = bay(i), x = Math.round(way(z)) + (i % 2 ? 2.4 : -2.4);
      if (z > -L + 13 && b.open(f, x - 0.5, z - 0.5, x + 0.5, z + 0.5)) this.candles(f, x, z, i % 2 === 0, 0.6, 4.2);
    }
    this.posts(f, [[-7.4, bay(0)], [7.2, bay(1) - 1.5], [-6.6, bay(mid) + 2.4], [6.4, bay(mid) - 3], [-7.6, -L + 11.5], [7.4, -L + 9]], 5);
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

  // ---------------------------------------------------------------- 6 and 7. The Last Row, the Top Field

  protected override ninth(H: number) {
    const { b, root } = this, z0 = -H - GAP, D = H === 10 ? this.pick([12, 14]) : 12, z1 = z0 - D, room = b.room(root, 'ninth', -6, z1 - 10, 6, -H, 'far');
    b.paint(root, room, -2, z0, 2, -H, 'plain');
    this.gates.push({ ...this.gate(0, -H, 0), lamps: 3 });
    b.paint(root, room, -6, z1, 6, z0, 'stubble');
    // In the order they are met: the Chrism, the whetstone, and the good hat last, beside the way up.
    this.scene(root, room, 'lastrow_chrism', -4.5, z0 - 2.2, 90);
    this.chrism = this.point(root, -4.6, z0 - 2.2, HALF, 'ninth');
    this.scene(root, room, 'lastrow_stone', -4.5, z0 - 7.2, 90);
    this.scene(root, room, 'lastrow_hat', 4, z1 + 1.5);
    this.write(root, 'ninth', 'lastrow_said', 1.4, z1 + 0.9);
    this.candles(root, 5.3, z0 - 1, true, 0.7, 5);
    b.sow(root, 3, z1 + 3, 6, z0 - 2, STANDING); b.sow(root, -6, z1, -3, z1 + 2, STANDING);
    // The stooks stand on both sides of the way up like people outside a church.
    this.stooks(root, [2.6, 5.0, 7.4, 9.8, 12.2].flatMap((d) => [[-3, z0 - d] as const, [3, z0 - d - 0.5] as const]), HALF);
    this.bloom(root, 4.8, z0 - 1.6, 3); this.bloom(root, -4.6, z1 + 3.2, 4); this.bloom(root, 2.6, z1 + 1.2, 3);
    b.paint(root, room, -2, z1 - 10, 2, z1, 'track');
    b.claim(root, -2, z1 - 10, 2, z1, true);
    b.arch(root, 0, z1 - 9, 0);
    this.gates.push({ ...this.gate(0, z1 - 9, 0), lamps: -1 });
    b.add(root, this.gatePiece, 0, z1 - 9, 0);
    this.keeping(z1 - 10);
  }

  protected override keeping(south: number) {
    const { b, root } = this, f = inside(root, 0, south - 13, 0), room = b.room(f, 'keeping', -13, -13, 13, 13, 'far');
    this.top = { x: f.ox, z: f.oz };
    b.paint(f, room, -13, -13, 13, 13, 'stubble');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [w, d] of [[6, 2], [4, 4], [2, 6]] as const) {
      const xa = sx * 13, za = sz * 13; b.erase(f, Math.min(xa, xa - sx * w), Math.min(za, za - sz * d), Math.max(xa, xa - sx * w), Math.max(za, za - sz * d));
    }
    this.scene(f, room, 'top_row', 0, -11);
    this.scene(f, room, 'top_sheaves', -13 + 1.7, 1.2, 90);
    for (const [x, z, r] of [[-7, -7, 45], [7, -7, -45], [-7, 7, 135], [7, 7, -135]] as const) {
      this.scene(f, room, 'top_arena_lamp', x, z, 0);
      this.arenaLamps.push(this.point(f, x, z, r * Math.PI / 180, 'keeping'));
    }
    this.scene(f, room, 'top_seat', 0, -3.3, 0, { solid: false });
    this.boss = this.point(f, 2.9, -2.9, Math.PI, 'keeping');
    for (const [x, z, lit] of [[-12.2, -4.8, 1], [12.2, -5.6, 0], [12.2, 5.8, 1], [-6.4, 12.2, 1], [6.4, 12.2, 0], [-10.4, -7.8, 0]] as const) this.candles(f, x, z, lit === 1, 0.55, 4);
    // Round the edge it is only stubble, until he wants it.
    for (let z = -13; z < 13; z++) for (let x = -13; x < 13; x++) if (Math.hypot(x + 0.5, z + 0.5) > 10.9) b.sow(f, x, z, x + 1, z + 1, RING);
    // 14 m of it, two wide.
    b.sow(f, -9, -13, 9, -9, 0); b.sow(f, -7, -12, 7, -10, ROW);
    this.row = { x: wx(f, 0, -11), z: wz(f, 0, -11), w: f.t ? 2 : 14, d: f.t ? 14 : 2 };
  }

  // ---------------------------------------------------------------- what stands where, and what lies beyond

  protected override dress(doors: readonly PointSpec[]) {
    const { b } = this, N = SHEET;
    this.bossAt = { x: this.boss.x, z: this.boss.z };
    // Nothing grows through a scene, at a lamp, before a door or a chest, or where one begins.
    const mow = (x0: number, z0: number, x1: number, z1: number) => { for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) { const c = b.at(x, z); if (b.corn[c] !== ROW) b.corn[c] = 0; } };
    for (const q of b.feet) mow(q.x0, q.z0, q.x1, q.z1);
    for (const p of [...doors, ...this.lamps, ...this.chests, this.start, this.chrism]) mow(p.x - 2, p.z - 2, p.x + 2, p.z + 2);
    const s = b.solids;
    for (let i = 0; i < s.length; i += 5) { const r = Math.max(s[i + 2]!, s[i + 3]!); mow(s[i]! - r, s[i + 1]! - r, s[i]! + r, s[i + 1]! + r); }
    for (let c = 0; c < N * N; c++) if (b.corn[c] && b.tile[c] !== Tile.Floor) b.corn[c] = 0;
  }

  protected override housed(home: HomeSpec) {
    const { b, rng } = this, N = SHEET, h = b.rooms[home.room]!;
    const floor = (x: number, z: number) => { const t = b.tile[b.at(x, z)]; return t === Tile.Floor || t === Tile.Gate; };
    /** Metres from the Late House: out of sight of its windows. */
    const away = (x: number, z: number) => Math.hypot(Math.max(h.x - x, 0, x - h.x - h.w), Math.max(h.z - z, 0, z - h.z - h.d)) > 19;
    // How far each metre is from the nearest floor, counted in steps, up to where nobody looks.
    const FAR = 20, off = new Uint8Array(N * N).fill(255), list: number[] = [];
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (floor(x - MID, z - MID) && b.roomOf[z * N + x] !== home.room + 1) { off[z * N + x] = 0; list.push(z * N + x); }
    for (let q = 0; q < list.length; q++) { const c = list[q]!, n = off[c]! + 1, x = c % N; if (n > FAR) continue; for (const [o, ok] of [[1, x < N - 1], [-1, x > 0], [N, c < N * N - N], [-N, c >= N]] as const) if (ok && off[c + o]! > n) { off[c + o] = n; list.push(c + o); } }
    // Beyond the hedges lies the rest of the field, in strips: some still stand, most are down.
    const strips = Array.from({ length: 64 }, () => rng.chance(0.36)), shift = rng.int(0, 8), wide = rng.int(9, 13);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const c = z * N + x;
      if (off[c]! < 3 || off[c]! > FAR || !away(x - MID, z - MID) || Math.hypot(x - MID + 0.5 - this.top.x, z - MID + 0.5 - this.top.z) < 34) continue;
      const u = this.root.t ? z : x, v = this.root.t ? x : z, i = (Math.floor((u + shift) / wide) * 5 + Math.floor((v + shift * 3) / 31) * 3) % 64;
      if (strips[i] && (u + shift) % wide !== 0) b.corn[c] = BEYOND;
    }
    // Round the Top Field there is nothing at all, and later there is nothing else.
    for (let z = -21; z < 21; z++) for (let x = -21; x < 21; x++) { const c = b.at(this.top.x + x, this.top.z + z), r = Math.hypot(x + 0.5, z + 0.5); if (r > 13 && r < 21 && off[c]! >= 2 && off[c]! < 255) b.corn[c] = RING; }

    /** Nothing to walk on where something `tall` would stand in front of it. */
    const clear = (x: number, z: number, tall: number, w: number) => { for (let t = 0; t < tall * 1.05; t += 0.8) for (let k = -w; k <= w; k += w / 2) if (floor(x - t * 0.7071 + k * 0.7071, z - t * 0.7071 - k * 0.7071)) return false; return true; };
    const at = (x: number, z: number) => off[b.at(x, z)]!, taken: number[] = [];
    const alone = (x: number, z: number, r: number) => { for (let i = 0; i < taken.length; i += 3) if (Math.hypot(x - taken[i]!, z - taken[i + 1]!) < r + taken[i + 2]!) return false; return true; };
    const mown = (x: number, z: number, r: number) => { for (let k = 0; k < 9; k++) if (b.corn[b.at(x + (k % 3 - 1) * r, z + (Math.floor(k / 3) - 1) * r)]) return false; return true; };
    const kinds = [
      { p: 'hawthorn', most: 14, from: 3, to: 9, tall: 4.2, wide: 1.8, r: 4 }, { p: 'thorn_bush', most: 22, from: 2, to: 9, tall: 1.6, wide: 0.9, r: 1.6 }, { p: 'rick', most: 9, from: 4, to: 13, tall: 2.7, wide: 1.5, r: 3.4 },
      { p: 'stook', most: 130, from: 2, to: 15, tall: 1.1, wide: 0.6, r: 1.5 }, { p: 'poppies', most: 60, from: 2, to: 9, tall: 0.4, wide: 0.4, r: 0.6 }, { p: 'sheaf', most: 26, from: 2, to: 10, tall: 0.4, wide: 0.6, r: 1.1 },
    ] as const, count = kinds.map(() => 0);
    for (let tries = 0; tries < 12000; tries++) {
      const i = tries % kinds.length, k = kinds[i]!;
      if (count[i]! >= k.most) continue;
      let x = rng.range(4 - MID, MID - 4), z = rng.range(4 - MID, MID - 4);
      // Stooks were set in rows, as they were tied.
      if (k.p === 'stook') { if (this.root.t) { z = Math.round(z / 5.5) * 5.5 + rng.range(-0.25, 0.25); x = Math.round(x / 3.2) * 3.2 + rng.range(-0.4, 0.4); } else { x = Math.round(x / 5.5) * 5.5 + rng.range(-0.25, 0.25); z = Math.round(z / 3.2) * 3.2 + rng.range(-0.4, 0.4); } }
      const o = at(x, z);
      if (o < k.from || o > k.to || !away(x, z) || !mown(x, z, k.p === 'poppies' ? 0 : 0.9) || !alone(x, z, k.r * 0.5) || !clear(x, z, k.tall, k.wide)) continue;
      b.put(k.p, x, 0, z, k.p === 'stook' ? (this.root.t ? 0 : HALF) + rng.range(-0.2, 0.2) : rng.range(0, 6.28), rng.range(0.88, 1.12));
      if (k.p === 'poppies') for (let j = rng.int(1, 5); j > 0; j--) { const X = x + rng.range(-1.6, 1.6), Z = z + rng.range(-1.6, 1.6); if (at(X, Z) >= 1 && mown(X, Z, 0)) b.put(rng.chance(0.75) ? 'poppies' : 'grass_tuft', X, 0, Z, rng.range(0, 6.28), rng.range(0.8, 1.2)); }
      taken.push(x, z, k.r * 0.5); count[i] = count[i]! + 1;
    }
    this.sunlight(home.room);
  }
  /** The sun is over all of it. The Late House, and whatever is seen from there, has its own weather. */
  private sunlight(house: number) {
    const out = 21;
    for (const r of this.b.rooms) if (r.id !== house) this.sky.push({ x: r.x + r.w / 2, z: r.z + r.d / 2, w: r.w + out * 2, d: r.d + out * 2, rot: 0, shape: 0, strength: 1 });
  }
}
