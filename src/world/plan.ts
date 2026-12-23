import { Rng } from '../core/math.ts';
import { VIGNETTES, type Vignette, type VignetteFigure } from '../game/data/vignettes.ts';
import { FIELD_VIGNETTES } from '../game/data/vignettes_field.ts';
import { SCHOOL_VIGNETTES } from '../game/data/vignettes_school.ts';
import { SNOW_VIGNETTES } from '../game/data/vignettes_snow.ts';
import { WEIR_VIGNETTES } from '../game/data/vignettes_weir.ts';
import { EXTRA_VIGNETTES } from '../game/data/vignettes_extras.ts';
import { ROOMY } from '../game/data/extras.ts';
import { ModelId, type Place } from '../game/ids.ts';
import { INSCRIPTIONS } from '../game/text.ts';
import { ABBEY, Builder, frame, inside, SHEET, wr, wx, wz, type Frame, type Masonry, type WallStyle } from './build.ts';
import { layExtras } from './extras.ts';
import { layDoor, layHouse, windows } from './home.ts';
import { PIECES, SUNK, type Piece } from './kit.ts';
import { Tile, type DungeonData, type ExtraSpec, type GateSpec, type HomeSpec, type InscriptionSpec, type LightSpec, type PackSpec, type PointSpec, type SkyHole, type SpawnSpec } from './types.ts';

/**
 * Seed to level. The order of places never changes, the plan does.
 *
 * Everything is drawn in one plan with the gate to the north (-z) and the stair coming in from the
 * south, and then, for half of the seeds, the whole plan is turned over its diagonal. Rooms sit 4 m
 * apart, so that a full wall never hides the floor behind it from the camera. See docs/ROOMS.md for
 * what each room has to say, and world/build.ts for the frames.
 */
/** GAP: stone between two rooms. TURN: the same where a hall stands beside its corridor, whose recesses need some of it. */
export const HALF = Math.PI / 2, GAP = 4, TURN = 6;
const T_A = ModelId.TallowedA, T_B = ModelId.TallowedB, HOUND = ModelId.Wickhound, CHANDLER = ModelId.Chandler, TOLL = ModelId.Tollman;
/** How much room a body needs when it is put down. */
const BODY: Record<number, number> = { [T_A]: 0.5, [T_B]: 0.5, [HOUND]: 0.55, [CHANDLER]: 0.5, [TOLL]: 1.2 };
/** Who stands where one of the abbey's dead would. The plan is made with the abbey's; the last thing before handing over is to look them up here. */
export type Cast = Readonly<Record<number, number>>;
const V = Object.fromEntries([...VIGNETTES, ...WEIR_VIGNETTES, ...FIELD_VIGNETTES, ...SCHOOL_VIGNETTES, ...SNOW_VIGNETTES, ...EXTRA_VIGNETTES].map((v) => [v.id, v])) as Record<string, Vignette>;
export type Lamp = 'pouring' | 'belfry' | 'names';
export interface Mix { t?: number; h?: number; c?: number; b?: number }
export interface PackOpt { minLamps?: number; wave?: number; fixed?: boolean; pose?: SpawnSpec['pose']; face?: number }

export class Generator {
  readonly seed: number; readonly rng: Rng; readonly b: Builder; readonly root: Frame;
  readonly spawns: SpawnSpec[] = []; readonly packs: PackSpec[] = [];
  readonly inscriptions: InscriptionSpec[] = [];
  readonly sky: SkyHole[] = []; readonly gates: { x: number; z: number; rot: number; lamps: number; cells: [number, number][] }[] = [];
  readonly lamps: PointSpec[] = []; readonly arenaLamps: PointSpec[] = []; readonly chests: PointSpec[] = []; readonly braziers: PointSpec[] = [];
  start!: PointSpec; boss!: PointSpec; chrism!: PointSpec;
  /** Work put off until every prop stands: bodies need to know where they fit. */
  protected readonly later: (() => void)[] = [];

  constructor(seed: number, style: Masonry = ABBEY, sheet = SHEET) {
    this.seed = seed; if (seed >= ROOMY && seed < ROOMY * 2) seed -= ROOMY;
    this.rng = new Rng((seed * 2654435761) >>> 0); this.b = new Builder(this.rng, style, sheet);
    this.root = frame(0, 0, this.rng.chance(0.5) ? 1 : 0);
  }
  /** What another area has of its own. */
  readonly area: number = 0;
  readonly pieceNames: readonly Piece[] = PIECES;
  readonly cast: Cast | null = null;
  protected readonly gatePiece: Piece = 'gate';
  /** The ground of a small job (world/jobs.ts) has no Late House. */
  protected readonly homeless: boolean = false;
  /** When every wall stands and nobody does yet. */
  protected dress(_doors: readonly PointSpec[]) {}
  /** When the Late House has its place as well: whatever may only stand where neither of the two is seen from the other. */
  protected housed(_home: HomeSpec) {}
  pick<T>(a: readonly T[]): T { return a[this.rng.int(0, a.length)]!; }
  point(f: Frame, x: number, z: number, rot: number, place: Place): PointSpec { return { x: wx(f, x, z), z: wz(f, x, z), rot: wr(f, rot), place }; }

  // ---------------------------------------------------------------- small jobs shared by the rooms

  scene(f: Frame, room: number, id: string, x: number, z: number, rot = 0, o: { mirror?: boolean; solid?: boolean } = {}) {
    const v = V[id]!, map = this.b.scene(f, v, x, z, rot, o);
    if (v.inscription) {
      // Read from where one would stand to look at it.
      const [ix, iz] = map(0, v.against === 'wall' ? Math.min(v.d / 2, 3.6 - v.d / 2) : v.d / 2, 0);
      this.write(f, v.place, v.inscription, ix, iz);
    }
    if (v.figures?.length) this.later.push(() => {
      const first = this.spawns.length;
      for (const p of v.figures!) { const [fx, fz, r] = map(p.x, p.z, p.rot); this.figure(f, room, p, fx, fz, r); }
      this.closePack(f, room, first, x, z, { fixed: true });
    });
    return map;
  }
  protected figure(f: Frame, room: number, p: VignetteFigure, x: number, z: number, r: number) {
    const model = p.kind === 'hound' ? HOUND : p.kind === 'chandler' ? CHANDLER : p.kind === 'tollman' ? TOLL : this.rng.chance(0.5) ? T_A : T_B;
    const s = this.seatFor(wx(f, x, z), wz(f, x, z), BODY[model]!, false);
    if (!s) return;
    const spec: SpawnSpec = { model, x: s[0], z: s[1], rot: wr(f, r), pack: 0, room, pose: p.clip === 'walk' ? 'wander' : 'idle' };
    if (p.clip === 'attack' || p.clip === 'circle' || p.clip === 'stuck') spec.clip = p.clip;
    if (p.pace !== undefined) spec.pace = p.pace;
    this.spawns.push(spec);
  }
  /** The nearest spot a body of this size fits, within 2 m. */
  protected seatFor(X: number, Z: number, r: number, scenes: boolean): [number, number] | null {
    if (this.b.fitsWorld(X, Z, r, scenes)) return [X, Z];
    for (let d = 0.15; d <= 2; d += 0.15) for (let k = 0; k < 12; k++) {
      const x = X + Math.sin(k * Math.PI / 6) * d, z = Z + Math.cos(k * Math.PI / 6) * d;
      if (this.b.fitsWorld(x, z, r, scenes)) return [x, z];
    }
    return null;
  }
  protected closePack(f: Frame, room: number, first: number, x: number, z: number, o: PackOpt) {
    if (this.spawns.length === first) return;
    const id = this.packs.length;
    for (let i = first; i < this.spawns.length; i++) this.spawns[i]!.pack = id;
    this.packs.push({ id, room, first, count: this.spawns.length - first, x: wx(f, x, z), z: wz(f, x, z), minLamps: o.minLamps ?? 0, wave: o.wave ?? -1, fixed: o.fixed ?? false });
  }
  /** A group standing about, biggest in the middle, 1.3 m apart. The order is a fair mix, so that a part of the pack is still a pack. */
  pack(f: Frame, room: number, x: number, z: number, mix: Mix, o: PackOpt = {}, spots?: [number, number][]) {
    this.later.push(() => {
      const first = this.spawns.length, order = this.deal(mix), placed: number[] = [], rng = this.rng, taken = new Set<number>();
      let k = 0;
      for (const model of order) {
        const r = BODY[model]!;
        for (let tries = 0; tries < 240; tries++) {
          let lx: number, lz: number, last = -1;
          if (spots) {
            // A Tollman gets up in the middle aisle, or he would never find his way out from between the benches.
            const at = spots.findIndex((q, i) => i >= tries && !taken.has(i) && (model !== TOLL || Math.abs(q[0] - x) < 1.4)), s = spots[at];
            if (!s) break;
            tries = at; last = at; lx = s[0] + rng.range(-0.25, 0.25); lz = s[1] + rng.range(-0.25, 0.25); } else {
            const a = k * 2.39996, d = 0.95 * Math.sqrt(k); k++;
            lx = x + Math.sin(a) * d + rng.range(-0.2, 0.2); lz = z + Math.cos(a) * d + rng.range(-0.2, 0.2);
          }
          const X = wx(f, lx, lz), Z = wz(f, lx, lz);
          let ok = this.b.fitsWorld(X, Z, r + 0.05);
          for (let i = 0; ok && i < placed.length; i += 3) ok = Math.hypot(X - placed[i]!, Z - placed[i + 1]!) > r + placed[i + 2]! + 0.15;
          if (!ok) continue;
          placed.push(X, Z, r); taken.add(last);
          this.spawns.push({ model, x: X, z: Z, rot: wr(f, (o.face ?? Math.PI) + rng.range(-0.7, 0.7)), pack: 0, room, pose: o.pose ?? (rng.chance(0.25) ? 'wander' : 'idle') });
          break;
        }
      }
      this.closePack(f, room, first, x, z, o);
    });
  }
  protected deal(mix: Mix): number[] {
    const want = [mix.b ?? 0, mix.c ?? 0, mix.h ?? 0, mix.t ?? 0], model = [TOLL, CHANDLER, HOUND, -1], total = want.reduce((a, n) => a + n, 0), got = [0, 0, 0, 0], out: number[] = [];
    for (let i = 0; i < total; i++) {
      let best = 0, lag = -Infinity;
      for (let k = 0; k < 4; k++) { const l = want[k]! * (i + 1) / total - got[k]!; if (want[k]! > got[k]! && l > lag) { lag = l; best = k; } }
      got[best]!++;
      out.push(best === 3 ? (this.rng.chance(0.55) ? T_A : T_B) : model[best]!);
    }
    return out;
  }
  write(f: Frame, place: Place, id: string, x: number, z: number) {
    const index = INSCRIPTIONS[place].findIndex((i) => i.id === id);
    if (index >= 0) this.inscriptions.push({ x: wx(f, x, z), z: wz(f, x, z), place, index });
  }
  /** A sconce on a far wall: rot 0 on the wall at -z, 90 on the one at -x. */
  torch(f: Frame, x: number, z: number, rot: 0 | 90, strength = 1) {
    const r = rot ? HALF : 0;
    this.b.add(f, 'wall_torch', x, z, r);
    this.b.light(f, x + Math.sin(r) * 0.4, 2.2, z + Math.cos(r) * 0.4, 'flame', 'torch', 7.5, strength, 2);
  }
  drips(f: Frame, spots: [number, number, 0 | 90][], p: number) { for (const [x, z, r] of spots) if (this.rng.chance(p)) this.b.add(f, this.rng.chance(0.5) ? 'drip_a' : 'drip_b', x, z, r ? HALF : 0); }
  candles(f: Frame, x: number, z: number, lit: boolean, strength = 0.6, radius = 4.5) {
    this.b.add(f, this.pick(['candles_a', 'candles_b', 'candles_c'] as const), x, z, this.rng.range(0, 6), { scale: this.rng.range(0.7, 1), lit });
    if (lit) this.b.light(f, x, 0.8, z, 'flame', 'candle', radius, strength, 1);
  }
  /** A pillar, unless a scene needs the place. `broken` is the chance that it did not last. */
  pillar(f: Frame, x: number, z: number, broken: number) {
    if (!this.b.open(f, x - 0.5, z - 0.5, x + 0.5, z + 0.5)) return;
    this.b.add(f, this.rng.chance(broken) ? 'pillar_broken' : 'pillar', x, z, 0);
    this.b.claim(f, x - 0.5, z - 0.5, x + 0.5, z + 0.5);
  }
  chest(f: Frame, x: number, z: number, rot: number, place: Place) {
    this.b.add(f, 'chest', x, z, rot);
    // The open one waits in the same place; the renderer shows whichever is true.
    this.b.add(f, 'chest_open', x, z, rot, { solid: false });
    this.b.claim(f, x - 0.8, z - 0.8, x + 0.8, z + 0.8);
    this.chests.push(this.point(f, x, z, rot, place));
  }
  hole(f: Frame, x: number, z: number, w: number, d: number, shape: SkyHole['shape'], strength: number, rot = 0) {
    this.sky.push({ x: wx(f, x, z), z: wz(f, x, z), w, d, rot: wr(f, rot), shape, strength });
  }
  /** Low things along a near wall, set square to it. Nothing here may be tall. */
  stores(f: Frame, x: number, z: number, n: number, along: 'x' | 'z') {
    for (let i = 0; i < n; i++) {
      const lx = along === 'x' ? x + i * 1.05 : x + this.rng.range(-0.08, 0.08), lz = along === 'z' ? z + i * 1.05 : z + this.rng.range(-0.08, 0.08);
      if (!this.b.open(f, lx - 0.4, lz - 0.4, lx + 0.4, lz + 0.4)) continue;
      const p = this.pick(['crate', 'crate', 'barrel'] as const);
      this.b.add(f, p, lx, lz, this.rng.range(-0.2, 0.2), { scale: this.rng.range(0.85, 1) });
    }
  }
  /** A flight of stairs going up out of the room behind a far wall. Nobody can use it; it says where people came from. */
  flight(f: Frame, room: number, x: number, z: number, cold: number) {
    const { b } = this;
    b.paint(f, room, x - 2, z - 4, x + 2, z, null);
    b.bare(f, x - 2, z - 4, x + 2, z);
    b.add(f, 'stairs', x, z - 2, 0);
    b.arch(f, x, z, 0);
    b.claim(f, x - 2, z - 4, x + 2, z + 1.5, true);
    if (cold > 0) { b.light(f, x, 2.6, z - 1.5, 'night', 'cold', 9, cold, 3); }
    this.shut.push([f, x - 2, z - 4, x + 2, z]);
  }
  protected readonly shut: [Frame, number, number, number, number][] = [];

  /**
   * A small place of its own off a hall, 4 m wide and 4 deep, its middle at z: off the far side (-1) or the near one (1). The room before
   * it is kept free at once. It is built when all the halls are, so that the plan is the same with it as it was without.
   */
  protected nook(f: Frame, room: number, id: string, side: -1 | 1, h: number, z: number) {
    const { b } = this, x0 = side < 0 ? -h - 4 : h, v = V[id]!;
    b.claim(f, side < 0 ? -h : h - 1.5, z - 2, side < 0 ? -h + 1.5 : h, z + 2);
    this.nooks.push(() => {
      b.paint(f, room, x0, z - 2, x0 + 4, z + 2, 'plain');
      // The wall it is set against is one the camera sees, and so is the one its left hand is on.
      if (side < 0) this.scene(f, room, id, x0 + v.d / 2, z, 90, { mirror: f.t === 0 });
      else this.scene(f, room, id, x0 + 2, z - 2 + v.d / 2);
    });
  }
  protected readonly nooks: (() => void)[] = [];
  /** The rooms that are only there on some nights (world/extras.ts). */
  protected extras: ExtraSpec[] = [];

  // ---------------------------------------------------------------- the plan

  build(): DungeonData {
    const { rng, root, b } = this;
    const order = [['pouring', 'belfry', 'names'], ['pouring', 'names', 'belfry'], ['belfry', 'pouring', 'names'], ['belfry', 'names', 'pouring'], ['names', 'pouring', 'belfry'], ['names', 'belfry', 'pouring']] as const;
    const [west, east, south] = this.pick(order) as readonly [Lamp, Lamp, Lamp];
    const H = this.pick([10, 12]), door = H === 10 ? 6 : 8;
    const size = this.halls();

    // The stair and the court first, so that room ids follow the way in.
    this.stair(H, door);
    const hub = this.hub(H, door);
    // West: straight ahead, or round the corner and north.
    const w = size[west], straightW = rng.chance(0.55) || west === 'belfry';
    let southEdge = H;
    // Some abbeys have a slype: a narrow way round the corner of the court, from one corridor to the other.
    const slype = rng.chance(0.55), out = -(H + GAP) - 6;
    if (straightW) {
      const C = west === 'names' ? 8 : this.pick([8, 10]), x = -(H + GAP), f = inside(root, x - C - GAP, 0, 1);
      this.lead(west, inside(root, x, 0, 1), C, [0], 'end', slype ? 4 : 0);
      this.passage(f, west, GAP);
      this.b.arch(root, x - C, 0, 90);
      this.hall(west, f, size[west]);
      southEdge = w.W / 2 + w.near;
    } else {
      const hx = -(13 + GAP + w.near + w.W / 2), x = -(H + GAP), C = Math.ceil((-hx + 3 + x) / 2) * 2, f = inside(root, hx, -3 - TURN, 0);
      this.lead(west, inside(root, x, 0, 1), C, [hx], 'side', slype ? 4 : 0);
      this.passage(f, west, TURN);
      b.arch(root, hx, -3, 0);
      this.hall(west, f, size[west]);
    }
    // East: the belfry may be entered from the side, the others are round the corner and north.
    const e = size[east], x1 = H + GAP;
    if (east === 'belfry' && !(west === 'names' && w.L > 36) && rng.chance(0.6)) {
      const C = 8, edge = x1 + C + GAP;
      this.lead(east, inside(root, x1 + C, 0, 1), C, [], 'end');
      const room = this.rooms(east);
      b.paint(root, room, edge - GAP, -2, edge, 2, 'plain');
      b.arch(root, edge, 0, 90);
      this.hall(east, inside(root, edge + e.W / 2, e.L / 2, 0), { ...e, side: true });
    } else {
      const hx = 13 + GAP + e.far + e.W / 2, C = Math.ceil((hx + 3 - x1) / 2) * 2, f = inside(root, hx, -3 - TURN, 0);
      this.lead(east, inside(root, x1 + C, 0, 1), C, [hx], 'side');
      this.passage(f, east, TURN);
      b.arch(root, hx, -3, 0);
      this.hall(east, f, size[east]);
    }
    b.arch(root, x1, 0, 90);
    // South: down beside the stair, then west.
    if (slype) southEdge = Math.max(southEdge, H + 9);
    const s = size[south], hz = Math.max(H + GAP, southEdge + GAP) + s.far + s.W / 2, bottom = Math.ceil((hz + 3 - H - GAP) / 2) * 2 + H + GAP;
    this.lead(south, inside(root, -door, bottom, 0), bottom - H - GAP, slype ? [hz, H + 7] : [hz], 'side');
    const sf = inside(root, -door - 3 - TURN, hz, 1);
    this.passage(sf, south, TURN);
    if (slype) this.slype(this.rooms(south), out, 3, H + 5, -door - 3);
    b.arch(root, -door - 3, hz, 90);
    this.hall(south, sf, size[south]);

    // The three ways out of the court are floored as part of the court.
    b.paint(root, hub, -H - GAP, -2, -H, 2, 'plain'); b.arch(root, -H, 0, 90);
    b.paint(root, hub, H, -2, H + GAP, 2, 'plain');
    b.paint(root, hub, -door - 2, H, -door + 2, H + GAP, 'plain'); b.arch(root, -door, H + GAP, 0);
    this.ninth(H);
    for (const n of this.nooks) n();
    this.extras = layExtras(this, 124);
    return this.finish();
  }

  /** Sizes of the three halls: width across, length along, and how far their side chapels stick out on the far and the near side. */
  protected halls(): Record<Lamp, Size> {
    return {
      pouring: { W: this.pick([16, 20]), L: this.pick([28, 32]), far: 4, near: 4 },
      belfry: { W: 24, L: 24, far: 0, near: 4 },
      names: { W: 22, L: this.pick([36, 42]), far: 4, near: 4 },
    };
  }
  protected readonly corridor: Partial<Record<Lamp, number>> = {};
  protected rooms(p: Lamp) { return this.corridor[p]!; }
  /** The 4 m of doorway between a corridor and its hall, on the corridor's side of z = 0. */
  protected passage(f: Frame, p: Lamp, long: number) { this.b.paint(f, this.rooms(p), -2, 0, 2, long, 'plain'); }
  /** Down from the near side of the west corridor at x..x+4, then along to the south one. */
  protected slype(room: number, x: number, z0: number, z1: number, x1: number) {
    const { b, root, rng } = this;
    b.paint(root, room, x, z0, x + 4, z1 + 5, 'worn');
    b.paint(root, room, x + 4, z1, x1, z1 + 4, 'worn');
    b.arch(root, x1, z1 + 2, 90);
    this.candles(root, x + 0.7, z1 + 0.6, true, 0.5, 4.5);
    b.add(root, 'bones', x + 1.2, z1 + 3.6, 1.2);
    if (rng.chance(0.6)) this.chest(root, x + 2, z1 + 4.4, Math.PI, 'well');
    this.pack(root, room, x + 2, z1 - 2, { t: 4 }, { minLamps: 1 });
  }

  /**
   * The way to a hall: 6 m wide between two doorways of 4, running from z = 0 to -C in its frame.
   * `doors` are where its far side opens (plan coordinates along it), so nothing is put there.
   */
  protected lead(p: Lamp, f: Frame, C: number, doors: number[], exit: 'end' | 'side', near = 0) {
    const { b, rng } = this, room = b.room(f, p, -3, -C, 3, 0, this.wallsOf(p));
    this.corridor[p] = room;
    b.paint(f, room, -3, -C, 3, 0, 'plain');
    // Where the slype leaves on the near side.
    if (near) b.claim(f, 1.5, -near - 5, 3, -near + 1);
    // Doors on the far side, in this frame's own z.
    const at = exit === 'side' ? doors.map((d) => (f.t !== this.root.t ? d - this.planX(f) : d - this.planZ(f))) : [];
    const free = (z: number, half: number) => z - half >= -C && z + half <= 0 && at.every((d) => Math.abs(d - z) >= half + 2.5);
    // A recess in the far wall, with somebody or something in it.
    const spots = [-C / 2, -C / 4, -C * 3 / 4, -4, -C + 4].map((z) => Math.round(z / 2) * 2);
    const z = spots.find((q) => free(q, 2) && b.open(f, -3, q - 2, 3, q + 2));
    if (z !== undefined) {
      b.paint(f, room, -5, z - 2, -3, z + 2, 'plain');
      this.recess(p, f, z);
    }
    const ends = [-1.5, -C + 1.5, -C / 2 - 4].filter((q) => free(q, 0.5)), extra = this.onTheWay[p];
    if (ends[0] !== undefined) { this.write(f, p, extra[0]!, -2, ends[0]); if (p !== 'belfry') this.torch(f, -3, ends[0], 90, 0.8); }
    if (ends[1] !== undefined && extra[1]) this.write(f, p, extra[1]!, -2, ends[1]);
    this.stores(f, 2.4, -C + 1, rng.int(1, 4), 'z');
    const mix: Record<Lamp, Mix> = { pouring: { t: 6 }, belfry: { t: 4, h: 3 }, names: { t: 7, c: 1 } };
    this.pack(f, room, 0, -C / 2, mix[p]);
    if (C >= 18) this.pack(f, room, 0, -C + 4, { t: 5 });
  }
  protected wallsOf(p: Lamp): WallStyle { return p === 'names' ? 'niches' : p === 'belfry' ? 'rough' : 'plain'; }
  /** What is written on the wall on the way to each hall. */
  protected readonly onTheWay: Readonly<Record<Lamp, readonly string[]>> = { pouring: ['pouring_rich', 'pouring_name'], belfry: ['belfry_margit', 'belfry_hour'], names: ['names_here', 'names_kit'] };
  /** What stands in the recess on the way, whose middle is at z on the far side. */
  protected recess(p: Lamp, f: Frame, z: number) {
    const { b } = this;
    if (p === 'names') { b.add(f, 'sarcophagus', -4, z, HALF / 1); this.candles(f, -3.6, z + 1.6, true); }
    else if (p === 'belfry') { b.add(f, 'chain', -4, z, 0.3); b.add(f, 'bones', -4.2, z + 0.6, 1); this.candles(f, -4.4, z - 1.2, false); this.candles(f, -4.3, z + 1.5, true, 0.45, 4); }
    else { b.add(f, 'crate', -4.4, z - 1.3, 0.1); b.add(f, 'barrel', -4.4, z + 1.3, 0); this.candles(f, -4.3, z, true, 0.8, 5); }
  }
  protected planX(f: Frame) { return this.root.t ? f.oz : f.ox; }
  protected planZ(f: Frame) { return this.root.t ? f.ox : f.oz; }

  // ---------------------------------------------------------------- 1. The Lychgate Stair

  protected stair(H: number, door: number) {
    const { b, rng, root } = this, len = this.pick([16, 18, 20]), LA = this.pick([26, 28, 30]);
    const x0 = door - 4, x1 = door + 4, zB = H + GAP, zA = zB + len, xe = x0 + LA;
    const room = b.room(root, 'stair', x0, zB, x1, zA + 8, 'plain'), first = b.room(root, 'stair', x1, zA, xe, zA + 8, 'plain');
    b.paint(root, room, x0, zB, x1, zA + 8, 'nave');
    b.paint(root, first, x1, zA, xe, zA + 8, 'plain');
    b.paint(root, room, door - 2, H, door + 2, zB, 'plain');
    b.arch(root, door, zB, 0);
    // The door behind you: up a flight, out of the far wall at the end, and the only cold light there is.
    this.flight(root, first, xe - 4, zA, 1.4);
    this.hole(root, xe - 4, zA + 0.5, 3, 5, 0, 0.9);
    this.start = this.point(root, xe - 4, zA + 3.2, 0, 'stair');
    this.write(root, 'stair', 'stair_feet', xe - 6.8, zA + 1.2);
    // Pay table, then the sweeper, both on the wall the camera sees, before the turn.
    const wall = xe - 7 - x1, swept = x1 + 3, pay = Math.min(xe - 13, x1 + 6 + (wall - 6) / 2 + 1);
    this.scene(root, first, 'stair_pay_table', pay, zA + 1.5);
    this.scene(root, first, 'stair_still_swept', swept, zA + 2);
    // Round the corner: the queue on the left hand, the bearers' benches on the landing at the top.
    const turned = rng.chance(0.75), zq = zA + 1;
    if (turned) this.scene(root, room, 'stair_queue', x0 + 2, zq, 90); else this.candles(root, x0 + 0.9, zq + 2, true);
    this.scene(root, room, 'stair_bearers', x0 + 2, zB + 4, 90);
    this.write(root, 'stair', 'stair_wanted', x0 + 1, zB + 8.5);
    this.torch(root, x0, zB + 9, 90, 0.7);
    this.stores(root, x1 - 0.6, zB + 2, rng.int(1, 4), 'z');
    b.add(root, 'rubble_a', x1 + 1, zA + 7.3, 0.4, { scale: 0.7 });
    this.drips(root, [[x0, zB + 1.2, 90], [x0, zA - 3.5, 90], [pay + 2.6, zA, 0], [x0, zA + 6.5, 90]], 0.75);
    // Nobody here is in a group.
    this.pack(root, room, door + 1.5, zA - 4, { t: 1 }, { fixed: true });
    this.pack(root, room, door - 0.5, zB + 8, { t: 2 }, { fixed: true });
    this.pack(root, room, door + 1, zB + 3, { t: 2 }, { minLamps: 1 });
  }

  // ---------------------------------------------------------------- 2. The Cloister Well

  protected hub(H: number, door: number): number {
    const { b, rng, root } = this, room = b.room(root, 'well', -H, -H, H, H, 'arcade'), ring = H - 4.5;
    b.paint(root, room, -H, -H, H, H, 'court');
    this.scene(root, room, 'well_head', 0, 0);
    b.solid(root.ox, root.oz, 1.45, 1.45, 0);
    this.hole(root, 0, 0, 5, 5, 3, 1.6);
    const door3 = this.scene(root, room, 'well_last_door', 0, -H + 2.5);
    for (const [x, z] of [[-2.6, -0.6], [0, 0.9], [2.6, -0.6]] as const) { const [bx, bz] = door3(x, z, 0); this.braziers.push(this.point(root, bx, bz, 0, 'well')); }
    if (root.t) this.braziers.reverse();
    // Supper beside the door or on the other wall, the washing where it is not.
    const flip = rng.chance(0.5), wide = H - 4;
    if (flip) { this.scene(root, room, 'well_supper', 6.6, -H + 2); this.scene(root, room, 'well_washing', -H + 1.5, H - 4.6, 90); }
    else { this.scene(root, room, 'well_supper', -H + 2, H - 4.4, 90); this.scene(root, room, 'well_washing', 4 + wide / 2, -H + 1.5); }
    // The cloister: a ring of pillars, whole on the far sides, broken on the near ones.
    const mid = 2.75 + (H - 10) * 0.25;
    for (const s of [-ring, ring]) for (const u of [-ring, -mid, mid, ring]) { this.pillar(root, u, s, s > 0 ? 1 : 0.1); if (Math.abs(u) < ring) this.pillar(root, s, u, s > 0 ? 1 : 0.1); }
    this.write(root, 'well', 'well_days', -H + 1.2, -H + 2.6);
    this.write(root, 'well', 'well_rope', 2.4, 3);
    this.candles(root, -H + 0.8, -H + 0.9, true, 0.7, 5);
    this.stores(root, H - 0.6, H - 3.6, 3, 'z');
    this.drips(root, [[-H, -4.2, 90], [-H, 4.2, 90], [-H + 3.2, -H, 0], [H - 0.8, -H, 0]], 0.7);
    // Each lamp brings a few more in. They stand about, facing the door.
    for (let i = 1; i <= 3; i++) this.pack(root, room, (i - 2) * 5.5, 5.6 - (i === 2 ? 0.8 : 0), i === 3 ? { t: 4, c: 1 } : { t: 3 }, { minLamps: i, fixed: true, pose: 'idle' });
    void door;
    return room;
  }

  // ---------------------------------------------------------------- 3 to 5. The lamp halls

  protected hall(p: Lamp, f: Frame, s: Size) {
    const lamp = { pouring: 0, belfry: 1, names: 2 }[p];
    const room = this.b.room(f, p, -s.W / 2, -s.L, s.W / 2, 0, this.wallsOf(p));
    if (p === 'pouring') this.pouring(f, room, s, lamp); else if (p === 'belfry') this.belfry(f, room, s, lamp); else this.names(f, room, s, lamp);
  }
  protected lampAt(f: Frame, x: number, z: number, place: Lamp, i: number) {
    this.lamps[i] = this.point(f, x, z, 0, place);
    this.b.light(f, x, 2.5, z, 'flame', 'lamp', 13, 2.2, 9);
  }

  protected pouring(f: Frame, room: number, s: Size, lamp: number) {
    const { b, rng } = this, h = s.W / 2, L = s.L, wide = s.W === 20;
    b.paint(f, room, -h, -L, h, 0, 'nave');
    // The lamp stands in a chancel, narrower than the hall, so that the room points at it.
    const deep = this.pick([2, 4]);
    b.paint(f, room, -4, -L - deep, 4, -L, 'nave');
    this.scene(f, room, 'pouring_lamp', 0, -L - deep + 2.5);
    this.lampAt(f, 0, -L - deep + 2.5, 'pouring', lamp);
    // The line down the middle, vat towards the door.
    const zc = -L / 2 + 1;
    this.scene(f, room, 'pouring_line', 0, zc, 90, { mirror: f.t === 1 });
    // The low shelf has a small room of its own off the far side, near the lamp.
    const zs = -L + 5 + this.pick([0, 2]), chapel = zs % 2 ? zs - 1 : zs;
    b.paint(f, room, -h - 4, chapel - 3, -h, chapel + 3, 'court');
    this.scene(f, room, 'pouring_low_shelf', -h - 2.5, chapel, 90);
    // The short row by the way out, thinner towards the door.
    this.scene(f, room, 'pouring_short_row', -h + 1.2, -7, 90, { mirror: true });
    const left = chapel + 3, room2 = left + 0.4 + 2.5;
    if (room2 + 2.5 < -12.2) this.scene(f, room, 'pouring_overflow', -h + 2, (room2 + 2.5 > -12.4 ? room2 : (left - 12) / 2), 90);
    else if (h - 4 >= 5) this.scene(f, room, 'pouring_overflow', h - 2.8, -L + 2);
    // Pillars in pairs, about the middle of the line. In the narrow hall only one pair before the chancel.
    const x = wide ? 5.5 : 5;
    for (const d of wide ? [-9, -3, 3, 9] : [9]) { this.pillar(f, -x, zc - d, 0.1); this.pillar(f, x, zc - d, 0.45); }
    // A store on the near side, with the chest.
    const ze = Math.round((-L * this.pick([0.3, 0.5, 0.7])) / 2) * 2;
    b.paint(f, room, h, ze - 3, h + 4, ze + 3, 'plain');
    this.chest(f, h + 2.6, ze, -HALF, 'pouring');
    this.stores(f, h + 0.7, ze - 2.4, 3, 'x'); this.stores(f, h + 1.2, ze + 2.4, 2, 'x');
    this.candles(f, h + 3.4, ze + 1.5, true, 0.55, 4);
    // And a side table at the other end of the same wall, laid for one of them who is not in.
    this.nook(f, room, 'pouring_kept_back', 1, h, ze >= -10 ? -L + 10 : -6);
    this.stores(f, h - 0.6, -L + 1, rng.int(2, 5), 'z');
    this.torch(f, -h, -13.2 + (left < -14 ? 0.2 : 0), 90, 0.7);
    this.candles(f, h - 0.7, -2.2, true, 0.5, 4.5); this.candles(f, h - 0.8, -L + 7.5, true, 0.45, 4);
    this.drips(f, [[-h, -1, 90], [-h, left + 0.8, 90], [-h + 1, -L, 0], [h - 1, -L, 0], [-4, -L - deep + 1, 90], [h - 2.6, -L, 0], [-h + 2.4, -L, 0]], 0.8);
    // The dead: small knots down both lanes, more of them towards the lamp.
    this.pack(f, room, 0, -4.2, { t: 7 });
    this.pack(f, room, h - 3, zc - 1, { t: 8, c: 1 });
    this.pack(f, room, -h + 3.4, zc - 3, { t: 6, c: 1 }, { minLamps: 1 });
    this.pack(f, room, 0, -L + 5.5, { t: 11, c: 2 });
    this.pack(f, room, h + 1.8, ze, { t: 3 });
    this.pack(f, room, 0, -L + 8, { t: 14, c: 3 }, { wave: lamp, pose: 'lying' });
  }

  protected belfry(f: Frame, room: number, s: Size, lamp: number) {
    const { b, rng } = this, h = 12, L = 24;
    b.paint(f, room, -h, -L, h, 0, 'worn');
    for (const x of [-h, h - 2]) for (const z of [-L, -2]) b.erase(f, x, z, x + 2, z + 2);
    this.scene(f, room, 'belfry_hours', 0, -12);
    this.lampAt(f, 0, -12, 'belfry', lamp);
    for (const [x, z] of [[-4.5, -16.5], [4.5, -16.5], [-4.5, -7.5], [4.5, -7.5]] as const) this.pillar(f, x, z, z > -10 && x > 0 ? 1 : 0.12);
    // Noon came down on the near side, through the hole it made.
    const north = rng.chance(0.5), nz = north ? -18.4 : -5.4;
    this.scene(f, room, 'belfry_noon', 7.8, nz);
    this.hole(f, 7.8, nz, 3.4, 3.4, 2, 0.9);
    // Practice on one half of the left wall, the dogs on the other. With a door in the middle there is no room for a sixth rope.
    const low = rng.chance(0.5), zp = low ? -5.4 : -18.4, zd = low ? -18.2 : -5.6;
    this.scene(f, room, 'belfry_practice', -h + 2.5, zp, 90);
    this.scene(f, room, 'belfry_dogs', -h + 2, zd, 90);
    // The three bells on the end wall, and the ringers' stair beside them.
    const stair = rng.chance(0.6), left = low ? -5.4 : -4.8;
    if (stair && !north) { this.scene(f, room, 'belfry_scale', 6, -L + 1.5); this.flight(f, room, left + 3.8 > -2 ? -2 : left + 3.8, -L, 0); }
    else if (stair) { this.scene(f, room, 'belfry_scale', low ? -3 : -2, -L + 1.5); }
    else this.scene(f, room, 'belfry_scale', north ? 0 : 4, -L + 1.5);
    // Ropes and chains out of the dark, on two rings.
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.35, r = i % 2 ? 6.4 : 8.6, x = Math.sin(a) * r, z = -12 + Math.cos(a) * r; if (b.open(f, x - 0.3, z - 0.3, x + 0.3, z + 0.3)) b.add(f, 'chain', x, z, a, { y: rng.range(1.2, 3.2) }); }
    // Near side store.
    const ze = north ? -6 : -18;
    b.paint(f, room, h, ze - 3, h + 4, ze + 3, 'plain');
    this.chest(f, h + 2.8, ze, -HALF, 'belfry');
    this.candles(f, h + 1.2, ze - 2.3, false); b.add(f, 'bones', h + 1.3, ze + 1.9, 2);
    b.add(f, 'rubble_a', h - 2.2, -11, 1, { scale: 1.1 }); b.add(f, 'rubble_b', 2.4, -1.6, 2, { scale: 0.7 });
    this.drips(f, [[-h, -8.9, 90], [-h, -15.2, 90], [h - 3, -L, 0]], 0.5);
    // Hounds outside the ring of light, ringers' dead at the ropes.
    this.pack(f, room, 6, -12, { h: 3, t: 2 });
    this.pack(f, room, -7, -12, { h: 3 }, { minLamps: 1 });
    this.pack(f, room, 0, -4, { t: 7, h: 1 });
    this.pack(f, room, 1, -20, { t: 7, c: 2 });
    this.pack(f, room, h + 1.6, ze, { h: 2 });
    this.pack(f, room, 0, -12, { h: 8, t: 10, b: 1 }, { wave: lamp, pose: 'lying' });
    void s;
  }

  protected names(f: Frame, room: number, s: Size, lamp: number) {
    const { b, rng } = this, h = 11, L = s.L, bays = L / 6;
    b.paint(f, room, -h, -L, h, 0, 'nave');
    this.scene(f, room, 'names_congregation', 0, -L + 6.5);
    this.lampAt(f, 0, -L + 2.5, 'names', lamp);
    // Six metres to a bay. Bay i has its middle at -3 - 6i, and a pillar on either side of it.
    const bay = (i: number) => -3 - 6 * i, wrong = Math.floor(bays / 2), flip = rng.chance(0.5);
    this.scene(f, room, 'names_wrong_niche', -h + 1.8, bay(wrong), 90);
    const mason = flip ? wrong - 1 : wrong + 1, dog = flip ? wrong + 1 : wrong - 1;
    this.scene(f, room, 'names_mason', -h + 1.8, bay(mason), 90);
    this.scene(f, room, 'names_dog', -h + 1.3, bay(dog) + this.pick([-1, 1]), 90);
    this.scene(f, room, 'names_moved_closer', h - 2.2, bay(this.pick([wrong, wrong - 1])), 90);
    // Two chapels off the far aisle, answering each other, each with its stones in a row. One has the chest.
    const chapels = bays >= 7 ? [0, bays - 1] : [0, bays - 1];
    chapels.forEach((i, k) => {
      const z = bay(i);
      b.paint(f, room, -h - 4, z - 3, -h, z + 3, 'court');
      if (k === 0) { for (const d of [-1.7, 0, 1.7]) b.add(f, d === 1.7 ? 'sarcophagus_open' : 'sarcophagus', -h - 2.6, z + d, HALF); this.candles(f, -h - 0.7, z - 2.3, true, 0.6, 4.5); }
      else { this.chest(f, -h - 3, z, HALF, 'names'); b.add(f, 'candelabrum', -h - 3.3, z - 1.8, 0, { lit: false }); b.add(f, 'candelabrum', -h - 3.3, z + 1.8, 0, { lit: false }); this.candles(f, -h - 1, z + 2.2, true, 0.5, 4); }
    });
    // The vestry, in the bay next to the first chapel, which nobody else has asked for.
    this.nook(f, room, 'names_vestry', -1, h, bay(1));
    // One on the near side, half way, for the queue that would not fit.
    const zn = bay(wrong + 1) - (bay(wrong + 1) % 2 ? 1 : 0);
    b.paint(f, room, h, zn - 3, h + 4, zn + 3, 'plain');
    b.add(f, 'sarcophagus', h + 2.6, zn - 1.2, -HALF); b.add(f, 'sarcophagus', h + 2.6, zn + 1.2, -HALF, { scale: 0.9 });
    this.candles(f, h + 1, zn + 2.2, false);
    // Someone still sees to a niche here and there.
    for (let i = 1; i < bays - 1; i++) if (b.open(f, -h, bay(i) - 1, -h + 1.4, bay(i) + 1)) this.candles(f, -h + 0.7, bay(i), i % 2 === 0, 0.45, 3.8);
    for (const i of [1, bays - 2]) this.candles(f, h - 0.7, bay(i) + 2, i === 1, 0.45, 4);
    for (let i = 0; i <= bays; i++) { const z = -6 * i; if (z > -2 || z < -L + 2) continue; this.pillar(f, -6.5, z, 0.08); this.pillar(f, 6.5, z, 0.35); }
    // The dawn that is not one: a row of lancets high on the far side, one to a bay, falling across the nave.
    for (let i = 1; i < bays - 1; i++) this.hole(f, -1.5, bay(i), 1.5, 5, 1, 0.75, HALF);
    b.light(f, 0, 4.5, -5, 'night', 'cold', 9, 0.45, 1); b.light(f, 0, 4.5, bay(wrong), 'night', 'cold', 10, 0.5, 1);
    this.drips(f, [[-3, -L, 0], [-h + 1, -L, 0], [h - 1, -L, 0], [h - 3, -L, 0], [-h, bay(1) - 2.8, 90]], 0.6);
    b.add(f, 'rubble_b', h - 0.9, -1.2, 1, { scale: 0.7 });

    this.pack(f, room, 0, -5, { t: 9, c: 1 });
    this.pack(f, room, 0, bay(wrong), { t: 8, h: 3, b: 1 });
    this.pack(f, room, h - 2.4, -4, { h: 3 }, { minLamps: 1 });
    this.pack(f, room, -h + 2.4, bay(wrong) - 6, { t: 5, c: 1 }, { minLamps: 1 });
    // When the lamp is lit they all turn round, and get up out of the floor the length of the nave. Eighty-five if it is
    // the last lamp, forty-seven if it is the first: she finishes some before the rest arrive, so that is about sixty in the picture at once.
    const spots: [number, number][] = [];
    for (let z = -L + 7; z < Math.min(-3, -L + 27); z += 1.8) for (const x of [-9.4, -7.8, -4.8, -3, -1.1, 1.1, 3, 4.8, 7.9, 9.5]) spots.push([x, z]);
    const cx = 0, cz = -L + 12;
    spots.sort((p, q) => Math.hypot(p[0] - cx, p[1] - cz) - Math.hypot(q[0] - cx, q[1] - cz) || p[0] - q[0]);
    this.pack(f, room, cx, cz, { t: 68, h: 8, c: 6, b: 3 }, { wave: lamp, pose: 'lying' }, spots);
  }

  // ---------------------------------------------------------------- 6 and 7. The Ninth Stair, the Keeping

  protected ninth(H: number) {
    const { b, root } = this, z0 = -H - GAP, D = H === 10 ? this.pick([12, 14]) : 12, z1 = z0 - D, room = b.room(root, 'ninth', -6, z1 - 10, 6, -H, 'plain');
    b.paint(root, room, -2, z0, 2, -H, 'plain');
    this.gates.push({ ...this.gate(0, -H, 0), lamps: 3 });
    b.paint(root, room, -6, z1, 6, z0, 'plain');
    // In the order they are met: the Chrism, where he sat, the step, and the shoes last, beside the way down.
    this.scene(root, room, 'ninth_chrism', -4.5, z0 - 2.2, 90);
    this.chrism = this.point(root, -4.6, z0 - 2.2, HALF, 'ninth');
    this.scene(root, room, 'ninth_tomorrow', -4.5, z0 - 6.8, 90);
    this.scene(root, room, 'ninth_step', -4, z1 + 1.5);
    this.scene(root, room, 'ninth_shoes', 4, z1 + 1.5);
    this.write(root, 'ninth', 'ninth_count', 1.4, z1 + 0.6);
    this.hole(root, 1, z0 - 5, 2.4, 2.4, 3, 0.35);
    // Eight steps, a gap, and the door. The way down is one tread of a metre at a time.
    b.paint(root, room, -2, z1 - 10, 2, z1, null);
    b.bare(root, -2, z1 - 10, 2, z1);
    for (let i = 0; i < 8; i++) {
      const y = -0.05 * (i + 1), z = z1 - i - 0.5;
      for (let x = -1.5; x < 2; x++) { b.put('floor_b', wx(root, x, z), y, wz(root, x, z), 0, 0.5); b.ground[b.at(wx(root, x, z), wz(root, x, z))] = y; }
    }
    for (let x = -1.5; x < 2; x++) { b.ground[b.at(wx(root, x, z1 - 8.5), wz(root, x, z1 - 8.5))] = -0.2; b.put('floor_a', wx(root, x, z1 - 9.5), 0, wz(root, x, z1 - 9.5), 0, 0.5); }
    b.claim(root, -2, z1 - 10, 2, z1, true);
    b.arch(root, 0, z1 - 9, 0);
    this.gates.push({ ...this.gate(0, z1 - 9, 0), lamps: -1 });
    b.add(root, this.gatePiece, 0, z1 - 9, 0);
    this.keeping(z1 - 10);
  }
  /** The metre of doorway behind the wall face at z. */
  protected gate(x: number, z: number, rot: number) {
    const r = this.root, cells: [number, number][] = [];
    for (let i = -1.5; i < 2; i++) cells.push([wx(r, x + i, z - 0.5), wz(r, x + i, z - 0.5)]);
    return { x: wx(r, x, z), z: wz(r, x, z), rot: wr(r, rot), cells };
  }

  protected keeping(south: number) {
    const { b, root } = this, f = inside(root, 0, south - 13, 0), room = b.room(f, 'keeping', -13, -13, 13, 13, 'arcade');
    b.paint(f, room, -13, -13, 13, 13, 'court');
    // Corners cut back in steps until the square feels round.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [w, d] of [[6, 2], [4, 4], [2, 6]] as const) {
      const xa = sx * 13, za = sz * 13; b.erase(f, Math.min(xa, xa - sx * w), Math.min(za, za - sz * d), Math.max(xa, xa - sx * w), Math.max(za, za - sz * d));
    }
    this.scene(f, room, 'keeping_candle', 0, -9);
    this.scene(f, room, 'keeping_east_row', -13 + 1.7, 1.2, 90);
    for (const [x, z, r] of [[-7, -7, 45], [7, -7, -45], [-7, 7, 135], [7, 7, -135]] as const) {
      this.scene(f, room, 'keeping_arena_lamp', x, z, 0);
      this.arenaLamps.push(this.point(f, x, z, r * Math.PI / 180, 'keeping'));
    }
    // The bench is in the way of the fight, and his first sweep takes it. So nobody walks into it.
    this.scene(f, room, 'keeping_bench', 0, -3.3, 0, { solid: false });
    this.boss = this.point(f, 2.9, -2.9, Math.PI, 'keeping');
    for (const [x, z, lit] of [[-12.2, -4.8, 1], [-12.2, 6, 0], [12.2, -5.6, 0], [12.2, 5.8, 1], [-6.4, 12.2, 1], [6.4, 12.2, 0], [-10.4, -7.8, 0], [10.4, 7.9, 0]] as const) this.candles(f, x, z, lit === 1, 0.45, 4);
    this.write(f, 'keeping', 'keeping_rule', 3.4, 11.6);
    this.drips(f, [[-6, -13, 0], [6, -13, 0], [-13, -3.4, 90], [-13, 5.6, 90], [-9, -11, 0], [9, -11, 0]], 0.9);
  }

  // ---------------------------------------------------------------- handing over

  protected finish(): DungeonData {
    const { b } = this, SHEET = b.sheet, MID = b.mid;
    for (const [f, x0, z0, x1, z1] of this.shut) this.each(f, x0, z0, x1, z1, (c) => { b.seeThrough[c] = 1; });
    b.walls();
    for (const g of this.gates) for (const [x, z] of g.cells) b.tile[b.at(x, z)] = Tile.Gate;
    // Flights are for looking at: from here on they are stone to walk into.
    for (let c = 0; c < b.tile.length; c++) if (b.seeThrough[c]) b.tile[c] = Tile.Wall;
    // The doors stand before anybody does, so that nobody stands in one. Bodies follow; the house comes last and touches nothing of the abbey.
    const doors = this.lamps.map((l) => layDoor(b, l));
    this.dress(doors);
    for (const f of this.later) f();
    this.thinLights();
    if (this.cast) for (const p of this.spawns) p.model = this.cast[p.model] ?? p.model;
    const home: HomeSpec | null = this.homeless ? null : { ...layHouse(b), doors };
    if (home) { this.sky.push(...windows(home)); this.housed(home); }

    let x0 = SHEET, z0 = SHEET, x1 = 0, z1 = 0;
    for (let z = 0; z < SHEET; z++) for (let x = 0; x < SHEET; x++) if (b.tile[z * SHEET + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); }
    x0 -= 2; z0 -= 2; x1 += 2; z1 += 2;
    const w = x1 - x0, h = z1 - z0, dx = MID - x0, dz = MID - z0;
    const tile = new Uint8Array(w * h), blocked = new Uint8Array(w * h).fill(1), opaque = new Uint8Array(w * h).fill(1), roomOf = new Uint8Array(w * h), ground = new Float32Array(w * h), wet = b.anyWater ? new Uint8Array(w * h) : null, veil = b.anyVeil || b.anyCorn ? new Uint8Array(w * h) : null, corn = b.anyCorn ? new Uint8Array(w * h) : null;
    if (wet) b.sink(SUNK);
    const floor = (c: number) => b.tile[c] === Tile.Floor || b.tile[c] === Tile.Gate;
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      const c = (z + z0) * SHEET + x + x0, i = z * w + x;
      roomOf[i] = b.roomOf[c]!; ground[i] = b.ground[c]!;
      if (wet && b.wet[c]) { wet[i] = b.wet[c]!; ground[i] = -SUNK; }
      if (veil) veil[i] = b.veil[c]!;
      if (corn) { corn[i] = b.corn[c]!; if (floor(c) && (corn[i] === 1 || corn[i] === 2)) veil![i] = 1; }
      if (floor(c)) { tile[i] = b.tile[c]!; opaque[i] = 0; blocked[i] = b.tile[c] === Tile.Gate ? 1 : 0; continue; }
      if (b.low[c] || b.seeThrough[c]) opaque[i] = 0;
      if (b.tile[c] === Tile.Wall) { tile[i] = Tile.Wall; continue; }
      for (let k = 0; k < 9; k++) if (floor(c + (k % 3 - 1) + (Math.floor(k / 3) - 1) * SHEET)) { tile[i] = Tile.Wall; break; }
    }
    const s = b.solids;
    for (let i = 0; i < s.length; i += 5) {
      s[i]! += dx; s[i + 1]! += dz;
      const cx = s[i]!, cz = s[i + 1]!, hx = s[i + 2]!, hz = s[i + 3]!, r = s[i + 4]!, c = Math.cos(r), n = Math.sin(r), reach = Math.ceil(hx + hz);
      for (let z = Math.floor(cz) - reach; z <= Math.floor(cz) + reach; z++) for (let x = Math.floor(cx) - reach; x <= Math.floor(cx) + reach; x++) {
        const u = x + 0.5 - cx, v = z + 0.5 - cz, inside = hz === 0 ? u * u + v * v < (hx + 0.1) ** 2 : Math.abs(u * c - v * n) < hx + 0.1 && Math.abs(u * n + v * c) < hz + 0.2;
        if (inside && x >= 0 && z >= 0 && x < w && z < h) blocked[z * w + x] = 1;
      }
    }
    const move = <T extends { x: number; z: number }>(a: T[]) => { for (const p of a) { p.x += dx; p.z += dz; } return a; };
    const n = b.piece.length;
    for (const r of b.rooms) { r.x += dx; r.z += dz; }
    for (let i = 0; i < b.pillars.length; i += 3) { b.pillars[i]! += dx; b.pillars[i + 1]! += dz; }
    const gates: GateSpec[] = this.gates.map((g) => ({ x: g.x + dx, z: g.z + dz, rot: g.rot, lamps: g.lamps, cells: Int32Array.from(g.cells, ([x, z]) => Math.floor(z + dz) * w + Math.floor(x + dx)) }));
    const lights: LightSpec[] = move(b.lights).map(({ rank, ...l }) => { void rank; return l; });
    move([this.start, this.boss, this.chrism]); move(this.extras); for (const e of this.extras) move([e.at]);
    if (home) { move([home.mat, home.door, home.hearth, home.pegs, home.coats]); move(home.people); move(home.stand); move(home.doors); }
    return {
      seed: this.seed, ...(this.area ? { area: this.area } : {}), w, h, tile, blocked, opaque, roomOf, rooms: b.rooms, pieceNames: [...this.pieceNames],
      pieces: {
        count: n, piece: Uint16Array.from(b.piece), x: Float32Array.from(b.px, (v) => v + dx), y: Float32Array.from(b.py), z: Float32Array.from(b.pz, (v) => v + dz),
        rot: Float32Array.from(b.prot), scale: Float32Array.from(b.pscale), lit: Uint8Array.from(b.plit),
      },
      solids: Float32Array.from(s), ground, pillars: Float32Array.from(b.pillars), lights, skyHoles: move(this.sky), spawns: move(this.spawns), packs: move(this.packs), gates,
      lamps: move(this.lamps), arenaLamps: move(this.arenaLamps), gateBraziers: move(this.braziers), chests: move(this.chests), inscriptions: move(this.inscriptions),
      start: this.start, boss: this.boss, chrism: this.chrism, ...(home ? { home } : {}), ...(this.extras.length ? { extras: this.extras } : {}), ...(wet ? { water: wet } : {}), ...(veil ? { veil } : {}), ...(corn ? { corn } : {}),
    };
  }
  protected each(f: Frame, x0: number, z0: number, x1: number, z1: number, fn: (c: number) => void) {
    for (let z = z0 + 0.5; z < z1; z++) for (let x = x0 + 0.5; x < x1; x++) fn(this.b.at(wx(f, x, z), wz(f, x, z)));
  }
  /** Darkness is most of the picture: where more than eight lights meet, the least of them goes. */
  protected thinLights() {
    const L = this.b.lights;
    for (let i = 0; i < L.length; i++) {
      const l = L[i]!;
      if (l.rank >= 3) continue;
      let n = 0;
      for (const o of L) if (o !== l && Math.hypot(o.x - l.x, o.z - l.z) < o.radius) n++;
      if (n >= 7) L.splice(i--, 1);
    }
  }
}
export interface Size { W: number; L: number; far: number; near: number; side?: boolean }
