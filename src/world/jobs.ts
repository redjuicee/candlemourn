/**
 * The ground of the five small jobs: one round piece of it, a way in that is also the way out, and nothing else. Built from the kits of the three
 * places that have one to lend (JOB_AREA in game/data/jobs.ts). No house, no lamps, no packs: who comes and when is the job's own business (game/jobs).
 *
 * What a job needs to know of its ground is in `DungeonData.job`: the middle and the radius, and `marks`, whose order each method says.
 * What burns or can be lit is in `arenaLamps`, and level.arenaLamps[i].lit says whether it does.
 */
import { AreaId, type Place } from '../game/ids.ts';
import { JobId, JOB_AREA } from '../game/data/jobs.ts';
import { wx, wz, type Frame, type Masonry, type WallStyle, type FloorStyle, ABBEY } from './build.ts';
import { MASONRY as FIELD } from './field.ts';
import { MASONRY as WEIR } from './weir.ts';
import { FIELD_ALL, ALL_PIECES, PIECES, type Piece } from './kit.ts';
import { Generator, HALF } from './plan.ts';
import type { DungeonData, PointSpec } from './types.ts';

const OF: readonly Masonry[] = [ABBEY, FIELD, ABBEY, FIELD, WEIR, FIELD];
/** Each stands in the place of its kit that sounds most like it: for the music, the air and the steps. */
const PLACE: readonly Place[] = ['well', 'headland', 'well', 'stackyard', 'race', 'headland'];

export class JobGround extends Generator {
  override readonly area: number;
  override readonly pieceNames: readonly Piece[];
  protected override readonly gatePiece: Piece;
  protected override readonly homeless = true;
  private readonly job: number; private readonly asked: number; private readonly place: Place;
  private readonly marks: PointSpec[] = []; private mid: PointSpec = { x: 0, z: 0, rot: 0, place: 'well' }; private r = 0;
  constructor(seed: number, job: number) {
    super(seed * 7 + job, OF[job]!);
    this.job = job; this.asked = seed; this.area = JOB_AREA[job]!; this.place = PLACE[job]!;
    this.pieceNames = this.area === AreaId.Field ? FIELD_ALL : this.area === AreaId.Weir ? ALL_PIECES : PIECES;
    this.gatePiece = this.area === AreaId.Field ? 'field_gate' : this.area === AreaId.Weir ? 'sluice_gate' : 'gate';
  }

  override build(): DungeonData {
    const f = this.root;
    switch (this.job) { case JobId.Toll: this.toll(f); break; case JobId.Quarry: this.quarry(f); break; case JobId.Orchard: this.orchard(f); break; case JobId.Wake: this.green(f); break; default: this.gateOf(f); }
    const was = { x: this.mid.x, z: this.mid.z };
    this.boss = { ...this.mid }; this.chrism = { ...this.mid };
    const d = this.finish(), dx = d.boss.x - was.x, dz = d.boss.z - was.z;
    for (const m of this.marks) { m.x += dx; m.z += dz; }
    d.job = { id: this.job, x: d.boss.x, z: d.boss.z, r: this.r, marks: this.marks };
    // The seed that was asked for goes into the save, so that this ground comes again.
    d.seed = this.asked;
    return d;
  }

  /** A square of floor with its corners cut back in steps of 2 m until it is round. R even. */
  private round(f: Frame, R: number, floor: FloorStyle, walls: WallStyle): number {
    const { b } = this, room = b.room(f, this.place, -R, -R, R, R, walls);
    b.paint(f, room, -R, -R, R, R, floor);
    for (let z = -R; z < R; z += 2) for (let x = -R; x < R; x += 2) if (Math.hypot(x + 1, z + 1) > R + 0.2) b.erase(f, x, z, x + 2, z + 2);
    this.r = R; this.mid = this.point(f, 0, 0, 0, this.place);
    return room;
  }
  private mark(f: Frame, x: number, z: number, rot = 0) { this.marks.push(this.point(f, x, z, rot, this.place)); }
  /** Something of the kit where there is room for it. */
  protected stand(f: Frame, p: Piece, x: number, z: number, rot: number, r: number, scale = 1) {
    if (!this.b.open(f, x - r, z - r, x + r, z + r)) return false;
    this.b.add(f, p, x, z, rot, { scale }); this.b.claim(f, x - r, z - r, x + r, z + r); return true;
  }
  /** A lamp on the brick, or out of the hedge; and one on a crook. */
  override torch(f: Frame, x: number, z: number, rot: 0 | 90, strength = 1) {
    if (this.area !== AreaId.Field) { super.torch(f, x, z, rot, strength); return; }
    const r = rot ? HALF : 0; this.b.add(f, 'wall_lamp', x, z, r); this.b.light(f, x + Math.sin(r) * 0.55, 1.95, z + Math.cos(r) * 0.55, 'flame', 'torch', 6.5, strength, 3);
  }
  override candles(f: Frame, x: number, z: number, lit: boolean, strength = 0.6, radius = 4.5) {
    if (this.area !== AreaId.Field) { super.candles(f, x, z, lit, strength, radius); return; }
    this.b.add(f, 'stake_lantern', x, z, this.rng.range(-0.4, 0.4)); this.b.light(f, x + (f.t ? 0 : 0.3), 1.65, z + (f.t ? 0.3 : 0), 'flame', 'torch', radius + 1.5, strength * 1.4, 1);
  }
  /** Light over all of it, from a sky with some cloud in it. */
  private moon(f: Frame, n: number, strength: number) {
    for (let i = 0; i < n; i++) { const a = i * 2.4 + this.rng.range(0, 0.6), d = this.r * Math.sqrt((i + 0.4) / n); this.hole(f, Math.sin(a) * d, Math.cos(a) * d, this.rng.range(8, 13), this.rng.range(7, 11), 4, strength * this.rng.range(0.75, 1.1), this.rng.range(0, 3)); }
  }

  /** The Toll House. marks: 0 the gate, 1 to 3 where the three roads come in. arenaLamps: the two braziers. gates: the one gate, which opens when it is down. */
  private toll(f: Frame) {
    const { b, rng } = this, R = 12, room = this.round(f, R, 'stubble', 'hedge');
    // Three roads, on the near side and to both hands; the fourth goes through the gate.
    b.paint(f, room, -2, R - 2, 2, R + 6, 'track'); b.paint(f, room, R - 2, -2, R + 6, 2, 'track'); b.paint(f, room, -R - 6, -2, -R + 2, 2, 'track');
    // The gate, the road behind it, and the toll house beside it: brick, a lit window, somebody's table.
    const house = b.room(f, this.place, -10, -R - 2, -2, -R + 4, 'barn'), road = b.room(f, this.place, -2, -R - 8, 2, -R, 'open');
    b.paint(f, house, -8, -R, -2, -R + 2, 'thresh');
    b.paint(f, road, -2, -R - 8, 2, -R, 'track');
    b.arch(f, 0, -R, 0); this.gates.push({ ...this.gate(0, -R, 0), lamps: -1 }); b.add(f, this.gatePiece, 0, -R, 0);
    this.torch(f, -3, -R, 0, 1.1); this.torch(f, -7, -R, 0, 0.8);
    b.add(f, 'notice_board', -5, -R, 0); b.add(f, 'table', -5.2, -R + 0.75, 0); b.add(f, 'stool', -4.1, -R + 1.5, 0.4); b.add(f, 'candles_a', -5.5, -R + 0.7, 0, { y: 0.8, scale: 0.7 });
    b.claim(f, -8, -R, -2, -R + 2);
    this.start = this.point(f, 0, -R + 5.4, 0, this.place);
    this.mark(f, 0, -R + 1.3); this.mark(f, R + 4.4, 0); this.mark(f, 0, R + 4.4); this.mark(f, -R - 4.4, 0);
    b.claim(f, -2.5, -R, 2.5, -R + 7, true);
    for (const x of [-5, 5]) { b.add(f, 'brazier', x, -2.5, 0, { lit: true }); b.claim(f, x - 1, -3.5, x + 1, -1.5); this.arenaLamps.push(this.point(f, x, -2.5, 0, this.place)); }
    // The edge of it, where nobody walks: what a road leaves lying.
    for (const [q, x, z, r] of [['cart_wheel', 9.2, -6.4, 0.6], ['corn_sacks', 8.4, -7.2, 0.3], ['cart', -8.3, 7.2, 0.8], ['barrel', 6.2, -9.6, 0], ['crate', 7.1, -8.9, 0.4]] as const) this.stand(f, q, x, z, r, 1);
    for (const [x, z] of [[4, 11.2], [-4, 11.2], [11.2, 4], [11.2, -4], [-11.2, 4]] as const) this.candles(f, x, z, true, 0.7, 4.5);
    for (let i = 0; i < 26; i++) { const a = rng.range(0, 6.28), d = rng.range(8.5, 11.4), x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.abs(x) > 2.6 && Math.abs(z) > 2.6 && b.open(f, x - 0.3, z - 0.3, x + 0.3, z + 0.3)) b.add(f, rng.chance(0.3) ? 'poppies' : 'grass_tuft', x, z, rng.range(0, 6), { scale: rng.range(0.8, 1.2) }); }
    this.moon(f, 7, 0.8);
  }
  /** The Quarry. marks: 0 to 7 the blocks of stone, 8 where each of the three comes in. gates: the same blocks, in the same order; each is made of `corner_low`, which the engine lifts and sinks by level.stones. */
  private quarry(f: Frame) {
    const R = 12, room = this.round(f, R, 'worn', 'rough'), { b, rng } = this;
    b.paint(f, room, -2, R - 2, 2, R + 6, 'worn');
    this.start = this.point(f, 0, R - 2.4, Math.PI, this.place);
    const turn = rng.range(0, 0.5);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + turn, d = i % 2 ? 8 : 5.4, x = Math.round(Math.sin(a) * d), z = Math.round(Math.cos(a) * d);
      // Never on the spot where one of the three gets up, nor where she comes in.
      const X = Math.abs(x) < 3 && Math.abs(z) > 6 ? (x < 0 ? -4 : 4) : x;
      this.mark(f, X, z);
      this.gates.push({ x: wx(f, X, z), z: wz(f, X, z), rot: 0, lamps: -1, cells: [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([u, v]) => [wx(f, X + u!, z + v!), wz(f, X + u!, z + v!)]) });
      for (const [u, v] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]] as const) b.add(f, 'corner_low', X + u, z + v, rng.int(0, 4) * HALF, { scale: rng.range(1.08, 1.16), y: -rng.range(0, 0.08), solid: false });
      b.add(f, 'corner_low', X + rng.range(-0.3, 0.3), z + rng.range(-0.3, 0.3), rng.range(0, 1.5), { y: rng.range(0.7, 0.95), scale: rng.range(0.9, 1.1), solid: false });
      b.claim(f, X - 1.2, z - 1.2, X + 1.2, z + 1.2);
    }
    this.mark(f, 0, -R + 3.4); b.claim(f, -2, -R + 1, 2, -R + 6, true);
    for (const [x, z] of [[-7, -R + 2], [7, -R + 2]] as const) this.torch(f, x, z, 0, 1);
    this.torch(f, -R, -1, 90, 1); this.torch(f, -R, 3.2, 90, 0.7);
    for (const [q, x, z, r] of [['crate', 10.6, 3.2, 0.3], ['crate', 10.4, 4.4, 0.8], ['barrel', 10.9, -3.2, 0], ['bench', -10.3, 1, HALF]] as const) this.stand(f, q, x, z, r, 0.6);
    for (let i = 0; i < 22; i++) { const a = rng.range(0, 6.28), d = rng.range(9.4, 11.2), x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.abs(x) > 2.4 && b.open(f, x - 0.6, z - 0.5, x + 0.6, z + 0.5)) b.add(f, rng.chance(0.5) ? 'rubble_a' : 'rubble_b', x, z, rng.range(0, 6), { scale: rng.range(0.6, 1), solid: false }); }
    for (const [x, z] of [[3.4, 11.2], [-3.4, 11.2], [11.2, 0], [9.2, -7.2]] as const) this.candles(f, x, z, true, 0.7, 4.5);
    this.moon(f, 6, 0.9);
  }
  /** The Top Orchard. marks: 0 the cart, 1 to 12 the trees. arenaLamps: the lantern in each of them, in the same order. */
  private orchard(f: Frame) {
    const { b } = this, R = 14, room = this.round(f, R, 'thresh', 'hedge');
    b.paint(f, room, -2, R - 2, 2, R + 4, 'track');
    this.start = this.point(f, 0, R - 3, Math.PI, this.place);
    b.add(f, 'cart', 0, 1, 0.35); b.claim(f, -2.2, -0.8, 2.2, 2.8, true); this.mark(f, 0, 1, 0.35);
    b.claim(f, -2.5, R - 6, 2.5, R + 4, true);
    // A lantern hangs from each tree, on the side one sees; the tree stands behind it (TRUNK in fx/places/orchardart.ts), out in the world and not in the frame.
    for (let i = 0; i < 12; i++) {
      const outer = i >= 4, n = outer ? 8 : 4, a = (outer ? i - 4 : i) / n * Math.PI * 2 + (outer ? 0.39 : 0.79), d = outer ? 10.6 : 6.3, x = Math.round((Math.sin(a) * d + this.rng.range(-0.4, 0.4)) * 10) / 10, z = Math.round((Math.cos(a) * d + this.rng.range(-0.4, 0.4)) * 10) / 10;
      b.solid(wx(f, x, z) - 1, wz(f, x, z) - 1, 0.32, 0, 0); b.claim(f, x - 1.5, z - 1.5, x + 1.2, z + 1.2);
      b.light(f, x, 1.75, z, 'flame', 'lamp', 6.5, 1.15);
      this.mark(f, x, z); this.arenaLamps.push(this.point(f, x, z, 0, this.place));
    }
    // What they leave lying about while they work.
    const { rng } = this;
    for (const [p, r, scale] of [['ladder', 1.1, 1], ['corn_sacks', 0.8, 0.9], ['trough', 0.9, 0.9], ['straw_hat', 0.3, 1], ['cider', 0.4, 1], ['cart_wheel', 0.6, 1]] as const) for (let k = 0; k < 30; k++) { const a = rng.next() * 6.283, d = rng.range(6.5, 12.5); if (this.stand(f, p, Math.sin(a) * d, Math.cos(a) * d, rng.next() * 6.283, r, scale)) break; }
    for (let k = 0; k < 90; k++) { const a = rng.next() * 6.283, d = rng.range(3, 13.4); b.add(f, 'grass_tuft', Math.sin(a) * d, Math.cos(a) * d, rng.next() * 6.283, { scale: rng.range(0.7, 1.2), solid: false }); }
    this.moon(f, 8, 0.8);
  }
  /**
   * The Sea Gate. marks: 0 to 2 the wheels, 3 the high stone, 4 the middle of the great gate, turned the way the water goes out. The sea is no water of the
   * plan's: it comes and goes over all of it (engine/water.ts, jobs/gate.ts). What is made in code, wheels, stone and gate, stands in fx/places/gateart.ts.
   */
  private gateOf(f: Frame) {
    const { b, rng } = this, R = 14, room = this.round(f, R, 'cobble', 'river');
    b.paint(f, room, -2, R - 2, 2, R + 4, 'cobble');
    // The bed of the river, through the gate and out.
    b.paint(f, room, -6, -R - 8, 6, -R + 2, 'shingle');
    for (const c of [-1, 0, 1]) b.solid(wx(f, c * 4, -R), wz(f, c * 4, -R), f.t ? 0.5 : 2, f.t ? 2 : 0.5, 0);
    b.claim(f, -6, -R - 8, 6, -R + 2, true);
    this.start = this.point(f, 0, R - 3, Math.PI, this.place); b.claim(f, -2.4, R - 5.4, 2.4, R + 4, true);
    for (const [x, z] of [[-9.5, 1], [0, -8.5], [9.5, 1]] as const) { b.solid(wx(f, x, z), wz(f, x, z), 0.62, 0, 0); b.claim(f, x - 2, z - 2, x + 2, z + 2, true); this.mark(f, x, z); }
    // Two steps up, and out of the reach of any tide there has been.
    const sx = 0.5, sz = 3.5;
    for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) if (Math.abs(x) + Math.abs(z) < 4) b.ground[b.at(wx(f, sx + x, sz + z), wz(f, sx + x, sz + z))] = Math.max(Math.abs(x), Math.abs(z)) < 2 ? 0.95 : 0.48;
    b.claim(f, sx - 2.5, sz - 2.5, sx + 2.5, sz + 2.5, true); this.mark(f, sx, sz); this.mark(f, 0, -R + 1.6, Math.PI);
    b.anyWater = true;
    for (const x of [-6.8, 6.8]) this.candles(f, x, -R + 3.2, true, 1.1, 6);
    for (const [x, z] of [[-12.6, 5], [12.6, -4], [-4, 12.6], [4.2, 12.6], [12.4, 6]] as const) this.candles(f, x, z, true, 0.8, 5);
    for (const [p, r, scale] of [['punt', 1.8, 1], ['eel_traps', 0.7, 1], ['net_floats', 0.7, 1], ['oars', 0.8, 1], ['post_low', 0.4, 1], ['post_low', 0.4, 1], ['post_tall', 0.4, 1], ['boot_rack', 0.8, 1]] as const) for (let k = 0; k < 30; k++) { const a = rng.next() * 6.283, d = rng.range(8, 12.2); if (this.stand(f, p, Math.sin(a) * d, Math.cos(a) * d, rng.next() * 6.283, r, scale)) break; }
    this.moon(f, 9, 0.85);
  }
  /**
   * The Wake: the green in Sallow, before the lych gate. marks: 0 the bier with its candle, in the middle, 1 to 4 where the four roads come in.
   * arenaLamps: four lanterns on posts. Bier, candle and gate are made in code (fx/places/wakeart.ts).
   */
  private green(f: Frame) {
    const { b, rng } = this, R = 14, room = this.round(f, R, 'stubble', 'hedge');
    b.paint(f, room, -2, R - 2, 2, R + 6, 'track'); b.paint(f, room, R - 2, -2, R + 6, 2, 'track'); b.paint(f, room, -R - 6, -2, -R + 2, 2, 'track'); b.paint(f, room, -2, -R - 6, 2, -R + 2, 'track');
    b.solid(wx(f, 0, 0), wz(f, 0, 0), f.t ? 1.25 : 0.7, f.t ? 0.7 : 1.25, 0); b.solid(wx(f, 0, -1.6), wz(f, 0, -1.6), 0.45, 0, 0); b.claim(f, -3, -3, 3, 3, true);
    this.start = this.point(f, 0, 5.2, Math.PI, this.place); b.claim(f, -2, 3, 2, 8, true);
    b.light(f, 0, 3.1, -1.6, 'flame', 'lamp', 9, 1.5);
    this.mark(f, 0, 0); this.mark(f, 0, R + 4.4); this.mark(f, R + 4.4, 0); this.mark(f, 0, -R - 4.4); this.mark(f, -R - 4.4, 0);
    for (const [x, z] of [[-7.6, -6.4], [7.6, -6.4], [-7.6, 6.4], [7.6, 6.4]] as const) { b.add(f, 'brazier', x, z, 0, { lit: true }); b.claim(f, x - 1, z - 1, x + 1, z + 1, true); this.arenaLamps.push(this.point(f, x, z, 0, this.place)); }
    // The posts of the lych gate (wakeart.ts), over the road that comes from the churchyard.
    for (const x of [-2.35, 2.35]) for (const z of [-14, -12]) b.solid(wx(f, x, z), wz(f, x, z), 0.26, 0, 0);
    // Whoever was asked brought something: benches along the hedge, a table with what there is to eat, and flowers.
    for (const [q, x, z, r] of [['bench', -4.6, 12.1, 0], ['bench', 4.6, 12.1, 0], ['bench', 12.1, -4.6, HALF], ['table', -11.8, 5, HALF], ['stool', -10.6, 5.9, 0.4], ['cider', -11.7, 4.2, 0.3], ['corn_sacks', 10.6, 8, 0.6], ['cart_wheel', -9.4, -9, 0.6]] as const) this.stand(f, q, x, z, r, 0.6);
    for (const [x, z] of [[3.6, 13.1], [-3.6, 13.1], [13.1, 3.6], [-13.1, -3.6], [3.6, -13.1], [-3.6, -13.1]] as const) this.candles(f, x, z, true, 0.7, 4.5);
    for (let k = 0; k < 170; k++) { const a = rng.next() * 6.283, d = rng.range(2.4, 13.4), x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.abs(x) > 2.2 && Math.abs(z) > 2.2) b.add(f, d > 9 && rng.chance(0.3) ? 'poppies' : 'grass_tuft', x, z, rng.next() * 6.283, { scale: rng.range(0.6, 1.15), solid: false }); }
    this.moon(f, 9, 0.85);
  }
}
