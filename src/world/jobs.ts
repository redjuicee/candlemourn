/**
 * The ground of the four small jobs: one round piece of it, a way in that is also the way out, and nothing else. Built from the kits of the three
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
import { Generator } from './plan.ts';
import type { DungeonData, PointSpec } from './types.ts';

const OF: readonly Masonry[] = [ABBEY, FIELD, ABBEY, FIELD, WEIR];
/** Each stands in the place of its kit that sounds most like it: for the music, the air and the steps. */
const PLACE: readonly Place[] = ['well', 'headland', 'well', 'stackyard', 'race'];

export class JobGround extends Generator {
  override readonly area: number;
  override readonly pieceNames: readonly Piece[];
  protected override readonly gatePiece: Piece;
  protected override readonly homeless = true;
  private readonly job: number; private readonly place: Place;
  private readonly marks: PointSpec[] = []; private mid: PointSpec = { x: 0, z: 0, rot: 0, place: 'well' }; private r = 0;
  constructor(seed: number, job: number) {
    super(seed * 7 + job, OF[job]!);
    this.job = job; this.area = JOB_AREA[job]!; this.place = PLACE[job]!;
    this.pieceNames = this.area === AreaId.Field ? FIELD_ALL : this.area === AreaId.Weir ? ALL_PIECES : PIECES;
    this.gatePiece = this.area === AreaId.Field ? 'field_gate' : this.area === AreaId.Weir ? 'sluice_gate' : 'gate';
  }

  override build(): DungeonData {
    const f = this.root;
    switch (this.job) { case JobId.Toll: this.toll(f); break; case JobId.Quarry: this.quarry(f); break; case JobId.Orchard: this.orchard(f); break; default: this.gateOf(f); }
    const was = { x: this.mid.x, z: this.mid.z };
    this.boss = { ...this.mid }; this.chrism = { ...this.mid };
    const d = this.finish(), dx = d.boss.x - was.x, dz = d.boss.z - was.z;
    for (const m of this.marks) { m.x += dx; m.z += dz; }
    d.job = { id: this.job, x: d.boss.x, z: d.boss.z, r: this.r, marks: this.marks };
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
  /** Light over all of it, from a sky with some cloud in it. */
  private moon(f: Frame, n: number, strength: number) {
    for (let i = 0; i < n; i++) { const a = i * 2.4 + this.rng.range(0, 0.6), d = this.r * Math.sqrt((i + 0.4) / n); this.hole(f, Math.sin(a) * d, Math.cos(a) * d, this.rng.range(8, 13), this.rng.range(7, 11), 4, strength * this.rng.range(0.75, 1.1), this.rng.range(0, 3)); }
  }

  /** The Toll House. marks: 0 the gate, 1 to 3 where the three roads come in. arenaLamps: the two braziers. */
  private toll(f: Frame) {
    const { b } = this, R = 12, room = this.round(f, R, 'stubble', 'hedge');
    // Three roads, on the near side and to both hands; the fourth goes through the gate.
    b.paint(f, room, -2, R - 2, 2, R + 6, 'track'); b.paint(f, room, R - 2, -2, R + 6, 2, 'track'); b.paint(f, room, -R - 6, -2, -R + 2, 2, 'track');
    this.start = this.point(f, 0, -R + 5, 0, this.place);
    this.mark(f, 0, -R + 1.4); this.mark(f, R + 4, 0); this.mark(f, 0, R + 4); this.mark(f, -R - 4, 0);
    this.b.claim(f, -2.5, -R, 2.5, -R + 7, true);
    for (const x of [-6, 6]) { b.add(f, 'brazier', x, 1.5, 0); b.claim(f, x - 1, 0.5, x + 1, 2.5); this.arenaLamps.push(this.point(f, x, 1.5, 0, this.place)); }
    this.moon(f, 7, 0.8);
  }
  /** The Quarry. marks: 0 to 7 the stones that can be cracked, 8 where each of the three comes in. */
  private quarry(f: Frame) {
    const R = 12, room = this.round(f, R, 'worn', 'rough'), { b } = this;
    b.paint(f, room, -2, R - 2, 2, R + 4, 'worn');
    this.start = this.point(f, 0, R - 2.4, Math.PI, this.place);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.39, d = i % 2 ? 8 : 5.6; this.mark(f, Math.round(Math.sin(a) * d), Math.round(Math.cos(a) * d)); }
    this.mark(f, 0, -R + 3);
    this.moon(f, 6, 0.9);
  }
  /** The Top Orchard. marks: 0 the cart, 1 to 12 the trees. arenaLamps: the lantern in each of them, in the same order. */
  private orchard(f: Frame) {
    const { b } = this, R = 14, room = this.round(f, R, 'stubble', 'hedge');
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
    for (let k = 0; k < 60; k++) { const a = rng.next() * 6.283, d = rng.range(3, 13.4); b.add(f, 'grass_tuft', Math.sin(a) * d, Math.cos(a) * d, rng.next() * 6.283, { scale: rng.range(0.7, 1.2), solid: false }); }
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
}
