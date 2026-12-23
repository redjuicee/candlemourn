/**
 * The road of the Long Way Home (docs/LONGWAY.md): nine stretches laid as a net, all of it in one level, out of the kit of any place whose light is out.
 *
 * Everything runs towards -z (or -x, when the plan is turned over): a row of one, two or three rooms side by side, then a lane across with a finger post in it,
 * then the gates of the next row. Whoever has done a room goes out by its `out` gate into the lane, reads the post, and goes in by one of `gates`. From every
 * room of a row one can get to every room of the next one, and to no other. What each kind of room has on its ground is in `RoadRoom`; who comes and what is
 * paid is game/jobs/longway.ts, and what is made in code (posts, cart, houses) stands in fx/places/roadart.ts.
 */
import { Rng } from '../core/math.ts';
import { AreaId, type Place } from '../game/ids.ts';
import { ABBEY, wr, wx, wz, type FloorStyle, type Frame, type Masonry, type WallStyle } from './build.ts';
import { MASONRY as FIELD } from './field.ts';
import { ALL_PIECES, FIELD_ALL, PIECES, SCHOOL_ALL, SNOW_ALL, type Piece } from './kit.ts';
import { Generator } from './plan.ts';
import { MASONRY as SCHOOL } from './school.ts';
import { MASONRY as SNOW } from './snow.ts';
import { ROAD_EDGE } from './roadnet.ts';
import type { DungeonData, PointSpec } from './types.ts';
import { MASONRY as WEIR } from './weir.ts';

/** How many stand side by side, stretch by stretch. */
export const NET: readonly number[] = [1, 2, 2, 3, 2, 2, 3, 2, 1];
export const ROAD_KINDS = ['fight', 'named', 'walker', 'bench', 'cart', 'narrow', 'unknown', 'last'] as const;
export type RoadKind = (typeof ROAD_KINDS)[number];
/** What goes across a narrow place, by the place: barrels rolling down, a flock, a tide over planks. */
export const NARROWS = ['barrels', 'flock', 'tide'] as const;
export type Narrow = (typeof NARROWS)[number];

/** Something goes from the first point to the second, `w` wide. */
export interface RoadLine { x0: number; z0: number; x1: number; z1: number; w: number }
export interface RoadRoom {
  /** Stretch, 0 to 8, and which of those side by side. */
  row: number; col: number; kind: RoadKind;
  /** The middle, the size along x and z, and how far from the middle nothing is in the way. */
  x: number; z: number; w: number; d: number; r: number;
  /** Index into `DungeonData.rooms`, so `roomOf` is this + 1. */
  room: number;
  /** Which rooms (index into `RoadSpec.rooms`) one may go on to, as the arms of the post say it, from the left of the picture to the right; and the gate of each (index into `DungeonData.gates`), in the same order. */
  arms: number[]; gates: number[];
  /** The gate she came in by, -1 at the start, and the one she goes out by when it is done: into the lane with the post, or after the last stretch to the hill. */
  in: number; out: number;
  /** Which lane is behind `out`; -1 after the last. */
  lane: number;
  /** Where she comes in, looking in. */
  enter: PointSpec;
  /** Where somebody waits by the wall, where the bench is, where the cart is, or whatever it is nobody knows. Looks into the room. */
  wait: PointSpec;
  /** Four spots at the edge out of which the dead come. */
  from: PointSpec[];
  /** By a narrow place: what, the lines on which it goes across, and the spots between them where nothing does. */
  narrow?: { what: Narrow; lines: RoadLine[]; safe: PointSpec[] };
}
export interface RoadLane { room: number; x: number; z: number; w: number; d: number; /** The finger post, turned as its arms are read. */ post: PointSpec; /** The rooms its arms point to, and the middle of the gate each points at. */ arms: number[]; to: PointSpec[] }
export interface RoadSpec {
  rooms: RoadRoom[]; lanes: RoadLane[];
  /** After the last gate: the way up, the gate at the top (index into `gates`; it is at the end of everything and only opens to look at), and the doors they go home to, one after another. */
  hill: { room: number; x: number; z: number; w: number; d: number; gate: number; homes: PointSpec[] };
}

/** Whose dead and whose sounds; what it is built of; the road, what lies beside it, and what edges it. */
interface Look { style: Masonry; names: readonly Piece[]; gate: Piece; place: Place; road: FloorStyle; verge: FloorStyle; walls: WallStyle; lane: WallStyle }
const LOOKS: readonly Look[] = [
  { style: ABBEY, names: PIECES, gate: 'gate', place: 'well', road: 'nave', verge: 'worn', walls: 'rough', lane: 'arcade' },
  { style: WEIR, names: ALL_PIECES, gate: 'sluice_gate', place: 'towpath', road: 'cobble', verge: 'shingle', walls: 'paling', lane: 'logs' },
  { style: FIELD, names: FIELD_ALL, gate: 'field_gate', place: 'headland', road: 'track', verge: 'stubble', walls: 'hedge', lane: 'hedge' },
  { style: SCHOOL, names: SCHOOL_ALL, gate: 'school_gate', place: 'yard', road: 'stage', verge: 'court', walls: 'shed', lane: 'shed' },
  { style: SNOW, names: SNOW_ALL, gate: 'snow_gate', place: 'lanetop', road: 'plain', verge: 'snow', walls: 'hedge', lane: 'hedge' },
];
const WHAT: readonly Narrow[] = ['barrels', 'tide', 'flock', 'tide', 'barrels'];

/** Metres: from the middle of a room to the next one beside it, across a lane, between a room's end and the lane, and between the lane and the next row, where a tall hedge must hide nothing. */
const BESIDE = 24, LANE = 6, OUT = 2, GAP = 4, SHEET = ROAD_EDGE + 16;

/** Which kinds stand where: never the same twice in a row on any way, a bench and a cart once in the middle, somebody to walk early. */
export function dealRoad(rng: Rng): RoadKind[][] {
  const count = (net: RoadKind[][], k: RoadKind) => net.reduce((n, row) => n + row.filter((q) => q === k).length, 0), rowOf = (net: RoadKind[][], k: RoadKind) => net.findIndex((r) => r.includes(k));
  for (let tries = 0; ; tries++) {
    const net: RoadKind[][] = [['walker']];
    for (let row = 1; row < 8; row++) {
      const mid = row >= 3 && row <= 6, before = net[row - 1]!, bag: RoadKind[] = ['fight', 'fight'];
      if (row > 1) bag.push('named', 'named');
      if (row > 1) bag.push('walker', 'walker', 'walker');
      if (mid) bag.push('bench', 'cart');
      bag.push('narrow', 'unknown');
      const got: RoadKind[] = [];
      for (let i = 0; i < 40 && got.length < NET[row]!; i++) { const k = bag[rng.int(0, bag.length)]!; if (!got.includes(k) && !before.includes(k)) got.push(k); }
      net.push(got);
    }
    net.push(['last']);
    const ok = net.every((r, i) => r.length === NET[i]) && net[2]!.includes('walker') && count(net, 'walker') >= 4 && count(net, 'bench') === 1 && count(net, 'cart') === 1 && rowOf(net, 'bench') !== rowOf(net, 'cart')
      && count(net, 'narrow') >= 1 && count(net, 'narrow') <= 2 && count(net, 'unknown') >= 1 && count(net, 'unknown') <= 2 && count(net, 'named') >= 2
      // There is always an arm with somebody on it to earn something by.
      && net.every((r, i) => i === 0 || i === 8 || r.some((k) => k === 'fight' || k === 'named' || k === 'walker'));
    if (ok || tries > 4000) return net;
  }
}

export class Road extends Generator {
  override readonly area: number;
  override readonly pieceNames: readonly Piece[];
  protected override readonly gatePiece: Piece;
  protected override readonly homeless = true;
  private readonly look: Look; private readonly asked: number;
  private readonly road: RoadSpec = { rooms: [], lanes: [], hill: { room: 0, x: 0, z: 0, w: 0, d: 0, gate: -1, homes: [] } };

  constructor(seed: number, place: number) {
    super(seed * 11 + 6, LOOKS[place]?.style ?? ABBEY, SHEET);
    this.asked = seed; this.area = place in LOOKS ? place : AreaId.Abbey; this.look = LOOKS[this.area]!; this.pieceNames = this.look.names; this.gatePiece = this.look.gate;
  }

  override build(): DungeonData {
    const { root: f, rng, road } = this, kinds = dealRoad(rng);
    // Their sizes first: a row is as deep as its deepest, and one goes in at the middle and out a little to one side.
    let z = SHEET / 2 - 8, first = 0;
    const deep = NET.map((_, i) => (i === 0 ? 16 : i === 8 ? 20 : rng.int(8, 10) * 2)), rows: { z: number; d: number }[] = [];
    for (let row = 0; row < 9; row++) {
      rows.push({ z, d: deep[row]! });
      const n = NET[row]!;
      for (let col = 0; col < n; col++) {
        const cx = (col - (n - 1) / 2) * BESIDE, w = row === 8 ? 22 : row === 0 ? 16 : rng.int(8, 11) * 2;
        road.rooms.push(this.stretch(f, row, col, kinds[row]![col]!, cx, z, w, deep[row]!, first + n));
      }
      first += n;
      z -= deep[row]! + (row < 8 ? OUT + LANE + GAP : GAP);
    }
    for (let row = 0; row < 8; row++) this.across(f, row, rows[row]!.z - rows[row]!.d - OUT);
    this.uphill(f, z);
    // The ground of a job has a middle, and it is where the last of it happens.
    const last = road.rooms.at(-1)!, was = { x: this.start.x, z: this.start.z };
    this.boss = { x: last.x, z: last.z, rot: 0, place: this.look.place }; this.chrism = { ...this.boss };
    this.dressed(f);
    const d = this.finish(), dx = d.start.x - was.x, dz = d.start.z - was.z, by = (p: { x: number; z: number }) => { p.x += dx; p.z += dz; };
    for (const r of road.rooms) { by(r); by(r.enter); by(r.wait); r.from.forEach(by); r.narrow?.safe.forEach(by); for (const l of r.narrow?.lines ?? []) { l.x0 += dx; l.x1 += dx; l.z0 += dz; l.z1 += dz; } }
    for (const l of road.lanes) { by(l); by(l.post); l.to.forEach(by); }
    by(road.hill); road.hill.homes.forEach(by);
    d.job = { id: 6, x: d.boss.x, z: d.boss.z, r: last.r, marks: road.lanes.map((l) => l.post) };
    d.road = road; d.seed = this.asked;
    return d;
  }

  /** One room, its near edge at z, and the floor of its way in and its way out. Lane and gates follow when the whole row stands. */
  private stretch(f: Frame, row: number, col: number, kind: RoadKind, cx: number, z: number, w: number, d: number, next: number): RoadRoom {
    const { b, rng, look } = this, h = w / 2, room = b.room(f, look.place, cx - h, z - d, cx + h, z, look.walls);
    // The road bends a little on its way through, and is laid before what lies beside it.
    const bend = row === 8 ? 0 : rng.int(-1, 2) * 2;
    let px = cx;
    if (row > 0) b.paint(f, room, cx - 2, z, cx + 2, z + GAP, look.road);
    for (let u = 0; u < d; u += 2) {
      const want = u < d * 0.35 ? cx : cx + bend, to = px + Math.sign(want - px) * 2;
      b.paint(f, room, Math.min(px, to) - 2, z - u - 2, Math.max(px, to) + 2, z - u, look.road); px = to;
    }
    b.paint(f, room, cx - h, z - d, cx + h, z, look.verge);
    // Nothing on a road is square: the corners are cut, each its own way.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cut = this.pick([[2, 2], [4, 2], [2, 4]] as const), x0 = sx < 0 ? cx - h : cx + h - cut[0], z0 = sz < 0 ? z - d : z - cut[1];
      b.erase(f, x0, z0, x0 + cut[0], z0 + cut[1]);
      if (cut[0] + cut[1] === 6) b.erase(f, sx < 0 ? cx - h : cx + h - 2, sz < 0 ? z - d : z - 2, sx < 0 ? cx - h + 2 : cx + h, sz < 0 ? z - d + 2 : z);
    }
    const n = row < 8 ? NET[row + 1]! : 0, X = wx(f, cx, z - d / 2), Z = wz(f, cx, z - d / 2), P = (x: number, zz: number, rot: number) => this.point(f, x, zz, rot, look.place);
    if (row === 0) this.start = P(cx, z - 3, Math.PI);
    b.claim(f, cx - 2.5, z - 4, cx + 2.5, z + GAP, true); b.claim(f, cx + bend - 2.5, z - d - OUT, cx + bend + 2.5, z - d + 3.5, true);
    this.exits.push(cx + bend); this.entries.push(cx);
    const narrow = kind === 'narrow' ? this.narrowed(f, cx, z, w, d) : undefined;
    return {
      ...(narrow ? { narrow } : {}), row, col, kind, x: X, z: Z, w: f.t ? d : w, d: f.t ? w : d, r: Math.min(w, d) / 2 - 2.2, room, arms: Array.from({ length: n }, (_, i) => next + i), gates: [], in: -1, out: -1, lane: row < 8 ? row : -1,
      enter: P(cx, z - 1.5, Math.PI), wait: P(cx - h + 2.2, z - d * 0.55, Math.PI / 2),
      from: [P(cx - h + 1.8, z - d + 5, Math.PI / 2), P(cx + h - 1.8, z - d + 5, -Math.PI / 2), P(cx - h + 1.8, z - 5, Math.PI / 2), P(cx + h - 1.8, z - 5, -Math.PI / 2)],
    };
  }
  /** Three lines across the way, and a spot before, between and after them where one can stand. Barrels come down the road itself, one side of it and then the other; a flock and a tide cross it. */
  private narrowed(f: Frame, cx: number, z: number, w: number, d: number): RoadRoom['narrow'] {
    const what = WHAT[this.area]!, h = w / 2, lines: RoadLine[] = [], P = (x: number, u: number) => this.point(f, x, u, Math.PI, this.look.place);
    const line = (ax: number, az: number, bx: number, bz: number, wide: number) => lines.push({ x0: wx(f, ax, az), z0: wz(f, ax, az), x1: wx(f, bx, bz), z1: wz(f, bx, bz), w: wide });
    if (what === 'barrels') { for (const x of [-3, 0, 3]) line(cx + x, z - d + 1.5, cx + x, z - 1.5, 1.6); return { what, lines, safe: [P(cx - h + 1.8, z - d * 0.35), P(cx + h - 1.8, z - d * 0.5), P(cx - h + 1.8, z - d * 0.7)] }; }
    for (let i = 0; i < 3; i++) { const u = z - d * (0.27 + i * 0.23), s = i % 2 ? -1 : 1; line(cx - s * (h - 0.6), u, cx + s * (h - 0.6), u, what === 'tide' ? 3 : 2.6); }
    return { what, lines, safe: [P(cx, z - d * 0.12), P(cx, z - d * 0.385), P(cx, z - d * 0.615), P(cx, z - d * 0.88)] };
  }
  /** Where each room is left and entered, in the plan's own x, in the order of `road.rooms`. */
  private readonly exits: number[] = []; private readonly entries: number[] = [];

  private shutGate(f: Frame, x: number, z: number): number {
    this.b.arch(f, x, z, 0); this.gates.push({ ...this.gate(x, z, 0), lamps: -1 }); this.b.add(f, this.gatePiece, x, z, 0);
    return this.gates.length - 1;
  }
  /** The lane after a row, its near edge at z: a way out of each room before it, a gate to each room after it, and the post between. */
  private across(f: Frame, row: number, z: number) {
    const { b, look, road } = this, mine = road.rooms.filter((r) => r.row === row), next = road.rooms.filter((r) => r.row === row + 1), at = (r: RoadRoom, l: number[]) => l[road.rooms.indexOf(r)]!;
    const xs = [...mine.map((r) => at(r, this.exits)), ...next.map((r) => at(r, this.entries))], x0 = Math.min(...xs) - 4, x1 = Math.max(...xs) + 4, room = b.room(f, look.place, x0, z - LANE, x1, z, look.lane);
    for (const r of mine) b.paint(f, room, at(r, this.exits) - 2, z, at(r, this.exits) + 2, z + OUT, look.road);
    b.paint(f, room, x0, z - 4, x1, z, look.road); b.paint(f, room, x0, z - LANE, x1, z - 4, look.road);
    for (const r of mine) r.out = this.shutGate(f, at(r, this.exits), z + OUT);
    const gates = next.map((r) => (r.in = this.shutGate(f, at(r, this.entries), z - LANE)));
    // From left to right in the picture, which is the plan's own x, or the other way round when it is turned over.
    const order = next.map((_, i) => i); if (f.t) order.reverse();
    for (const r of mine) { r.gates = order.map((i) => gates[i]!); r.arms = order.map((i) => road.rooms.indexOf(next[i]!)); }
    // The post stands where the ways part: off the line from any gate to any other.
    const px = this.postAt(xs, (x0 + x1) / 2), post = this.point(f, px, z - LANE / 2 - 0.4, 0, look.place);
    b.solid(post.x, post.z, 0.2, 0, 0); b.claim(f, px - 0.8, z - LANE / 2 - 1.2, px + 0.8, z - LANE / 2 + 0.4);
    road.lanes.push({ room, x: wx(f, (x0 + x1) / 2, z - LANE / 2), z: wz(f, (x0 + x1) / 2, z - LANE / 2), w: f.t ? LANE : x1 - x0, d: f.t ? x1 - x0 : LANE, post, arms: order.map((i) => road.rooms.indexOf(next[i]!)), to: order.map((i) => this.point(f, at(next[i]!, this.entries), z - LANE, 0, look.place)) });
  }
  /** The spot nearest the middle of the lane that is before no gate. */
  private postAt(xs: number[], mid: number) { for (let d = 0; d < 20; d += 1) for (const s of [1, -1]) if (xs.every((x) => Math.abs(mid + d * s - x) >= 2.8)) return mid + d * s; return mid; }

  /** After the last gate: up a hill between two hedges to a gate that is open to look through, and the houses beside it. Its near edge at z. */
  private uphill(f: Frame, z: number) {
    const { b, look, road } = this, last = road.rooms.at(-1)!, L = 18, room = b.room(f, look.place, -8, z - L, 8, z, look.walls);
    last.out = this.shutGate(f, 0, z + GAP);
    b.paint(f, room, -2, z, 2, z + GAP, look.road); b.paint(f, room, -2, z - L, 2, z, look.road); b.paint(f, room, -8, z - L, 8, z, look.verge);
    for (const s of [-1, 1]) b.erase(f, s < 0 ? -8 : 4, z - 4, s < 0 ? -4 : 8, z);
    b.claim(f, -2.5, z - L, 2.5, z + GAP, true);
    const homes = [[-6.6, -7], [6.6, -9.5], [-6.6, -12.5], [6.6, -14.5], [0, -L + 1.4]].map(([x, u], i) => this.point(f, x!, z + u!, i === 4 ? 0 : x! < 0 ? Math.PI / 2 : -Math.PI / 2, look.place));
    road.hill = { room, x: wx(f, 0, z - L / 2), z: wz(f, 0, z - L / 2), w: f.t ? L : 16, d: f.t ? 16 : L, gate: this.shutGate(f, 0, z - L), homes };
    b.paint(f, room, -2, z - L - 2, 2, z - L, look.road);
  }
  /** Light and whatever lies about. */
  private dressed(f: Frame) { void f; void wr; }
}
