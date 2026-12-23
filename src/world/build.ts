import type { Rng } from '../core/math.ts';
import { PLACES, type Place } from '../game/ids.ts';
import type { Vignette } from '../game/data/vignettes.ts';
import { FLOORS, PIECE_ID, SOLID, WICKS, type Piece } from './kit.ts';
import { Tile, type LightSpec, type RoomInfo } from './types.ts';

/**
 * The mason's tools: a big sheet of 1 m cells to paint rooms on, frames to paint them in, and the
 * pass that puts walls round whatever was painted.
 *
 * Rooms are written once, in a frame where the player comes in at +z and the far wall, the one the
 * camera sees, is at -z, with the other far wall at -x. The camera looks towards -x, -z, so the only
 * turn that keeps far walls far is swapping x and z. A frame therefore is an offset and that swap.
 */
export interface Frame { ox: number; oz: number; t: 0 | 1 }
export const frame = (ox: number, oz: number, t: 0 | 1 = 0): Frame => ({ ox, oz, t });
export const inside = (p: Frame, ox: number, oz: number, t: 0 | 1 = 0): Frame => ({ ox: wx(p, ox, oz), oz: wz(p, ox, oz), t: (p.t ^ t) as 0 | 1 });
export const wx = (f: Frame, x: number, z: number) => f.ox + (f.t ? z : x);
export const wz = (f: Frame, x: number, z: number) => f.oz + (f.t ? x : z);
export const wr = (f: Frame, r: number) => (f.t ? Math.PI / 2 - r : r);

export type FloorStyle = 'plain' | 'nave' | 'court' | 'worn' | 'deck' | 'cobble' | 'shingle' | 'stubble' | 'track' | 'thresh' | 'board' | 'stage' | 'snow' | 'trod' | 'smith' | 'ice' | 'brook';
export type WallStyle = 'plain' | 'arcade' | 'niches' | 'rough' | 'quay' | 'bank' | 'river' | 'paling' | 'logs' | 'mill' | 'wheel' | 'lane' | 'hedge' | 'open' | 'far' | 'barn' | 'rick' | 'boards' | 'shed' | 'cottages' | 'round';
/** Which pieces an area builds with. `k` counts along a run of `n` lengths from its nearer end; `lx` runs across a floor from x0 to x1. */
export interface Masonry {
  floor(style: FloorStyle, i: number, j: number, nx: number, nz: number, lx: number, x0: number, x1: number, rng: Rng): Piece;
  wall(style: WallStyle, k: number, n: number, rng: Rng): Piece;
  low(style: WallStyle, rng: Rng): Piece;
  /** Whether a far side of this room has a full wall at all; without one there is a low one, and the river behind it. */
  tall(style: WallStyle, alongX: boolean): boolean;
  pier: Piece; stub: Piece; arch: Piece;
  /** A long wall that stands up by itself: no piers along it, which would come through the boards and stand before the windows. */
  light?: boolean;
  /** Floors that are laid all one way, because their rows run on from piece to piece. */
  rows?: RegExp;
}
export const ABBEY: Masonry = {
  floor(style, i, j, nx, nz, lx, x0, x1, rng) {
    const kx = Math.min(i, nx - 1 - i), kz = Math.min(j, nz - 1 - j);
    let p: Piece = 'floor_a';
    if (style === 'nave') p = Math.abs(lx - (x0 + x1) / 2) <= 2 ? 'floor_b' : 'floor_a';
    else if (style === 'court') p = Math.min(kx, kz) % 2 === 0 ? 'floor_b' : 'floor_a';
    else if (style === 'worn') p = (i + j) % 2 === 0 ? 'floor_a' : 'floor_b';
    return rng.chance(style === 'worn' ? 0.16 : 0.07) ? 'floor_c' : p;
  },
  /** Walls answer each other across the middle of a run: the same piece at the same distance from both ends. */
  wall(style, k, n, rng) {
    if (rng.chance(0.06)) return 'wall_c';
    switch (style) {
      case 'arcade': return n >= 3 && k % 2 === 1 ? 'wall_arch' : 'wall_a';
      case 'niches': return n >= 3 && k % 3 === 1 ? 'wall_arch' : 'wall_niches';
      case 'rough': return k % 3 === 2 ? 'wall_c' : 'wall_b';
      default: return k % 2 === 0 ? 'wall_a' : 'wall_b';
    }
  },
  low: () => 'wall_low', tall: () => true, pier: 'corner', stub: 'corner_low', arch: 'arch',
};
export interface Rect { x0: number; z0: number; x1: number; z1: number }
interface Foot extends Rect { keepClear: boolean }

const DEG = Math.PI / 180;
/** Side of the usual drawing sheet in cells, and where its middle is. */
export const SHEET = 208, MID = SHEET / 2;
const LOW = 1, FULL = 2;

/** Warm, wax and cold light at strength 1, which is a wall torch. */
const COLOR = { flame: [1, 0.56, 0.22], wax: [1, 0.42, 0.13], night: [0.4, 0.56, 0.95] } as const;

export class Builder {
  readonly rng: Rng;
  readonly tile: Uint8Array;
  readonly roomOf: Uint8Array;
  readonly ground: Float32Array;
  /** Cells that already have a slab on them, or must stay without one. */
  private readonly paved: Uint8Array;
  /** Per floor cell, whether its wall towards -z / -x was already put there by a scene. */
  private readonly takenN: Uint8Array;
  private readonly takenW: Uint8Array;
  readonly seeThrough: Uint8Array;
  readonly rooms: RoomInfo[] = [];
  readonly styles: WallStyle[] = [];
  readonly piece: number[] = []; readonly px: number[] = []; readonly py: number[] = []; readonly pz: number[] = [];
  readonly prot: number[] = []; readonly pscale: number[] = []; readonly plit: number[] = [];
  readonly solids: number[] = [];
  readonly pillars: number[] = [];
  readonly lights: (LightSpec & { rank: number })[] = [];
  readonly feet: Foot[] = [];
  /** Corners that need no pier, because an arch stands there. */
  private readonly jambs = new Set<number>();
  readonly low: Uint8Array;

  readonly masonry: Masonry;
  /** Water and nets, per cell, as in DungeonData. */
  readonly wet: Uint8Array; readonly veil: Uint8Array;
  anyWater = false; anyVeil = false;
  /** Corn, per cell, as in DungeonData. */
  readonly corn: Uint8Array;
  anyCorn = false;

  /** Side of the drawing sheet in cells, and where its middle is. Only the long road wants a bigger one. */
  readonly sheet: number; readonly mid: number;

  constructor(rng: Rng, masonry: Masonry = ABBEY, sheet = SHEET) {
    this.rng = rng; this.masonry = masonry; this.sheet = sheet; this.mid = sheet / 2;
    const n = sheet * sheet;
    this.tile = new Uint8Array(n); this.roomOf = new Uint8Array(n); this.ground = new Float32Array(n); this.paved = new Uint8Array(n); this.takenN = new Uint8Array(n); this.takenW = new Uint8Array(n); this.seeThrough = new Uint8Array(n); this.low = new Uint8Array(n); this.wet = new Uint8Array(n); this.veil = new Uint8Array(n); this.corn = new Uint8Array(n);
  }

  room(f: Frame, place: Place, x0: number, z0: number, x1: number, z1: number, style: WallStyle): number {
    const r = rect(f, x0, z0, x1, z1), id = this.rooms.length;
    this.rooms.push({ id, place, x: r.x0, z: r.z0, w: r.x1 - r.x0, d: r.z1 - r.z0 });
    this.styles.push(style);
    return id;
  }

  /** Paints floor and lays slabs. Sides should be even, so that slabs and walls meet. */
  paint(f: Frame, room: number, x0: number, z0: number, x1: number, z1: number, style: FloorStyle | null) {
    const r = rect(f, x0, z0, x1, z1), { rng } = this;
    for (let z = r.z0; z < r.z1; z++) for (let x = r.x0; x < r.x1; x++) {
      const c = this.at(x, z);
      if (this.tile[c] !== Tile.Floor) { this.tile[c] = Tile.Floor; this.roomOf[c] = room + 1; }
    }
    if (!style) return;
    const nx = Math.ceil((x1 - x0) / 2), nz = Math.ceil((z1 - z0) / 2);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const lx = Math.min(x0 + i * 2, x1 - 2) + 1, lz = Math.min(z0 + j * 2, z1 - 2) + 1;
      const X = wx(f, lx, lz), Z = wz(f, lx, lz);
      if (this.isPaved(X, Z) === 4) continue;
      const p = this.masonry.floor(style, i, j, nx, nz, lx, x0, x1, rng);
      this.put(p, X, this.isPaved(X, Z) ? -0.012 : 0, Z, rng.int(0, 4) * (this.masonry.rows?.test(p) ? 0 : Math.PI / 2), 1);
      this.pave(X, Z, 1);
    }
  }
  private isPaved(X: number, Z: number) { return this.paved[this.at(X - 1, Z - 1)]! + this.paved[this.at(X, Z - 1)]! + this.paved[this.at(X - 1, Z)]! + this.paved[this.at(X, Z)]!; }
  private pave(X: number, Z: number, half: number) { for (let z = Z - half; z < Z + half; z++) for (let x = X - half; x < X + half; x++) this.paved[this.at(x, z)] = 1; }
  bare(f: Frame, x0: number, z0: number, x1: number, z1: number) { const r = rect(f, x0, z0, x1, z1); for (let z = r.z0; z < r.z1; z++) for (let x = r.x0; x < r.x1; x++) this.paved[this.at(x, z)] = 1; }
  /** Takes floor away again, to cut a corner. */
  erase(f: Frame, x0: number, z0: number, x1: number, z1: number) {
    const r = rect(f, x0, z0, x1, z1);
    for (let z = r.z0; z < r.z1; z++) for (let x = r.x0; x < r.x1; x++) { const c = this.at(x, z); this.tile[c] = Tile.Void; this.roomOf[c] = 0; this.paved[c] = 0; }
    for (let i = this.piece.length - 1; i >= 0; i--) {
      if (FLOORS.has(this.piece[i]!) && this.px[i]! > r.x0 && this.px[i]! < r.x1 && this.pz[i]! > r.z0 && this.pz[i]! < r.z1) this.drop(i);
    }
  }
  private drop(i: number) { for (const a of [this.piece, this.px, this.py, this.pz, this.prot, this.pscale, this.plit]) a.splice(i, 1); }

  at(x: number, z: number) { return (Math.floor(z) + this.mid) * this.sheet + Math.floor(x) + this.mid; }
  isFloor(x: number, z: number) { return this.tile[this.at(x, z)] === Tile.Floor || this.tile[this.at(x, z)] === Tile.Gate; }

  /** World coordinates. */
  put(p: Piece, x: number, y: number, z: number, rot: number, scale: number, lit = true): number {
    this.piece.push(PIECE_ID[p]); this.px.push(x); this.py.push(y); this.pz.push(z);
    this.prot.push(rot); this.pscale.push(scale); this.plit.push(lit || !WICKS.has(p) ? 1 : 0);
    return this.piece.length - 1;
  }
  /** A piece in a frame, solid if its kind is. */
  add(f: Frame, p: Piece, x: number, z: number, rot = 0, o: { y?: number; scale?: number; lit?: boolean; solid?: boolean } = {}) {
    const X = wx(f, x, z), Z = wz(f, x, z), R = wr(f, rot), s = o.scale ?? 1, y = o.y ?? 0;
    const i = this.put(p, X, y, Z, R, s, o.lit ?? true);
    const solid = SOLID[p];
    if (solid && o.solid !== false && y < 0.3 && !((p === 'rubble_a' || p === 'rubble_b') && s < 1.05)) this.solid(X, Z, solid[0] * s, solid[1] * s, R);
    if (p === 'pillar' || p === 'pillar_broken') this.pillars.push(X, Z, 0.5 * s);
    return i;
  }
  solid(X: number, Z: number, hx: number, hz: number, rot: number) { this.solids.push(X, Z, hx, hz, rot); }

  light(f: Frame, x: number, y: number, z: number, tone: 'flame' | 'wax' | 'night', kind: LightSpec['kind'], radius: number, strength: number, rank = 1) {
    const c = COLOR[tone];
    this.lights.push({ x: wx(f, x, z), y, z: wz(f, x, z), r: c[0] * strength, g: c[1] * strength, b: c[2] * strength, radius, kind, rank });
  }

  /** Whether a circle at a frame position is on floor, off every scene that wants to be alone, and clear of props. */
  fits(f: Frame, x: number, z: number, r: number, scenes = true): boolean { return this.fitsWorld(wx(f, x, z), wz(f, x, z), r, scenes); }
  fitsWorld(X: number, Z: number, r: number, scenes = true): boolean {
    for (let z = Math.floor(Z - r); z <= Math.floor(Z + r); z++) for (let x = Math.floor(X - r); x <= Math.floor(X + r); x++) {
      if (this.tile[this.at(x, z)] === Tile.Floor && this.ground[this.at(x, z)] === 0) continue;
      const dx = Math.max(x - X, 0, X - x - 1), dz = Math.max(z - Z, 0, Z - z - 1);
      if (dx * dx + dz * dz < r * r) return false;
    }
    if (scenes) for (const q of this.feet) if (q.keepClear && X > q.x0 - r && X < q.x1 + r && Z > q.z0 - r && Z < q.z1 + r) return false;
    const s = this.solids;
    for (let i = 0; i < s.length; i += 5) if (solidDistance(s, i, X, Z) < r) return false;
    return true;
  }
  /** Whether a rectangle of the frame is on floor and clear of all scenes. */
  open(f: Frame, x0: number, z0: number, x1: number, z1: number, gap = 0): boolean {
    const r = rect(f, x0, z0, x1, z1);
    for (let z = Math.floor(r.z0 + 0.01); z < r.z1 - 0.01; z++) for (let x = Math.floor(r.x0 + 0.01); x < r.x1 - 0.01; x++) if (this.tile[this.at(x, z)] !== Tile.Floor) return false;
    for (const q of this.feet) if (r.x0 < q.x1 + gap && r.x1 > q.x0 - gap && r.z0 < q.z1 + gap && r.z1 > q.z0 - gap) return false;
    return true;
  }
  claim(f: Frame, x0: number, z0: number, x1: number, z1: number, keepClear = false) { this.feet.push({ ...rect(f, x0, z0, x1, z1), keepClear }); }

  /**
   * Puts a scene down with its middle at (cx, cz). rot 0 is against the wall at -z, 90 against the one
   * at -x. A scene is turned but never mirrored, unless `mirror` asks for it.
   */
  scene(f: Frame, v: Vignette, cx: number, cz: number, rot = 0, o: { mirror?: boolean; solid?: boolean } = {}): (x: number, z: number, r: number) => [number, number, number] {
    const a = rot * DEG, c = Math.cos(a), s = Math.sin(a), m = (f.t === 1) !== (o.mirror ?? false);
    const map = (x: number, z: number, r: number): [number, number, number] => {
      if (m) { x = -x; r = -r; }
      return [cx + x * c + z * s, cz - x * s + z * c, a + r * DEG];
    };
    const side = Math.round(rot / 90) % 2 !== 0, hw = (side ? v.d : v.w) / 2, hd = (side ? v.w : v.d) / 2;
    this.claim(f, cx - hw, cz - hd, cx + hw, cz + hd, v.keepClear ?? false);
    for (const p of v.pieces) {
      const [x, z, r] = map(p.x, p.z, p.rot);
      const back = v.against === 'wall' && Math.abs(p.z + v.d / 2) < 0.01;
      const opt: { y?: number; scale?: number; lit?: boolean; solid?: boolean } = { lit: p.lit !== false, solid: o.solid !== false };
      if (p.y !== undefined) opt.y = p.y;
      if (p.scale !== undefined) opt.scale = p.scale;
      this.add(f, p.piece, x, z, r, opt);
      if (back && (p.piece === 'wall_arch' || p.piece === 'wall_niches' || p.piece === 'cottage_a' || p.piece === 'cottage_b' || p.piece === 'cottage_c' || p.piece === 'window_wall' || p.piece === 'lime_wall_b' || p.piece === 'cot_wall_a' || p.piece === 'cot_wall_b' || p.piece === 'cot_wall_c')) this.takeWall(f, x, z, rot, 1);
      if (p.piece === 'arch' || p.piece === 'gateway' || p.piece === 'gateposts' || p.piece === 'doorway' || p.piece === 'lane_arch') this.jamb(f, x, z, rot);
      if (p.piece === 'floor_grate') this.pave(Math.round(wx(f, x, z)), Math.round(wz(f, x, z)), 1);
    }
    const fire = v.pieces.some((p) => (p.piece === 'brazier' || p.piece === 'stove' || p.piece === 'forge') && p.lit !== false);
    for (const l of v.lights ?? []) {
      const [x, z] = map(l.x, l.z, 0);
      this.light(f, x, l.y, z, l.kind, l.kind === 'night' ? 'cold' : l.kind === 'wax' ? 'vat' : fire ? 'brazier' : 'candle', l.radius, l.strength, 3);
    }
    return map;
  }
  /** Lets water in over a stretch of floor, sides even. What stands there already stands in it. */
  flood(f: Frame, x0: number, z0: number, x1: number, z1: number, zone: number) {
    const r = rect(f, x0, z0, x1, z1);
    for (let z = r.z0; z < r.z1; z++) for (let x = r.x0; x < r.x1; x++) { const c = this.at(x, z); if (this.tile[c] === Tile.Floor && this.ground[c] === 0) { this.wet[c] = zone; this.anyWater = true; } }
  }
  /** Hangs something on a line of cells that nobody sees through. */
  curtain(f: Frame, x0: number, z0: number, x1: number, z1: number) { const r = rect(f, x0, z0, x1, z1); for (let z = r.z0; z < r.z1; z++) for (let x = r.x0; x < r.x1; x++) this.veil[this.at(x, z)] = 1; this.anyVeil = true; }
  /** Sows a stretch of floor. Zone 0 takes it away again. */
  sow(f: Frame, x0: number, z0: number, x1: number, z1: number, zone: number) {
    const r = rect(f, x0, z0, x1, z1);
    for (let z = Math.floor(r.z0); z < r.z1; z++) for (let x = Math.floor(r.x0); x < r.x1; x++) { const c = this.at(x, z); if (zone === 0 || this.tile[c] === Tile.Floor) this.corn[c] = zone; }
    this.anyCorn = true;
  }
  /** Lowers whatever stands on a wet cell, walls beside one included, by the depth of the water. */
  sink(depth: number) {
    for (let i = 0; i < this.piece.length; i++) {
      // A wall belongs to the floor before its face, a slab to the cell north-west of its middle.
      const r = this.prot[i]!, x = this.px[i]!, z = this.pz[i]!, y = this.py[i]!;
      if (y < -0.5 || this.piece[i] === PIECE_ID.kerb_stone || this.piece[i] === PIECE_ID.kerb_timber || this.piece[i] === PIECE_ID.kerb_board) continue;
      const c = FLOORS.has(this.piece[i]!) ? this.at(x - 0.5, z - 0.5) : this.at(x + Math.sin(r) * 0.3, z + Math.cos(r) * 0.3);
      if (this.wet[c] || this.wet[this.at(x, z)]) this.py[i] = y - depth;
    }
  }
  /** Marks the room's own wall as already there. */
  private takeWall(f: Frame, x: number, z: number, rot: number, half: number) {
    const X = wx(f, x, z), Z = wz(f, x, z), alongZ = (rot === 90) !== (f.t === 1);
    for (let i = -half; i < half; i++) { if (alongZ) this.takenW[this.at(X, Z + i)] = 1; else this.takenN[this.at(X + i, Z)] = 1; }
  }
  private jamb(f: Frame, x: number, z: number, rot: number) {
    for (const s of [-2, 2]) { const lx = rot === 90 ? x : x + s, lz = rot === 90 ? z + s : z; this.jambs.add(this.at(wx(f, lx, lz), wz(f, lx, lz))); }
  }
  /** A doorway of 4 m in a far wall. rot 0 leads to -z, 90 to -x. */
  arch(f: Frame, x: number, z: number, rot: 0 | 90) { this.add(f, this.masonry.arch, x, z, rot * DEG); this.jamb(f, x, z, rot); }

  /** Walls, piers and light blocking round everything painted. */
  walls() {
    const { rng, tile, sheet: N, mid: MID } = this, floor = (x: number, z: number) => this.isFloor(x, z);
    const hN = new Uint8Array(N * N), hS = new Uint8Array(N * N), hW = new Uint8Array(N * N), hE = new Uint8Array(N * N);
    /** A full wall would stand in front of a floor behind it. */
    const hides = (px: number, pz: number) => { for (let t = 1.1; t < 2.7; t += 0.5) if (floor(px - 0.35 - t * 0.7071, pz - 0.35 - t * 0.7071)) return true; return false; };
    const lay = (room: number, x: number, z: number, len: number, alongX: boolean, far: boolean, h: Uint8Array) => {
      // x, z: the first floor cell of the run. The wall's face is on that cell's far or near edge.
      const n = Math.ceil(len / 2), style = this.styles[room]!, rot = alongX ? (far ? 0 : Math.PI) : (far ? Math.PI / 2 : -Math.PI / 2);
      for (let i = 0; i < n; i++) {
        const lap = i * 2 + 2 > len && len > 1, a = len === 1 ? 0.5 : lap ? len - 1 : i * 2 + 1, back = lap && len % 2 ? 0.02 : 0;
        const X = alongX ? x + a : far ? x - back : x + 1 + back, Z = alongX ? (far ? z - back : z + 1 + back) : z + a;
        const full = far && this.masonry.tall(style, alongX) && !(alongX ? hides(X - 0.6, Z) || hides(X + 0.6, Z) : hides(X, Z - 0.6) || hides(X, Z + 0.6));
        for (let k = 0; k < 2; k++) { const u = Math.min(len - 1, Math.floor(a - 1 + k + 0.01)); h[this.at(alongX ? x + Math.max(0, u) : x, alongX ? z : z + Math.max(0, u))] = full ? FULL : LOW; }
        // Whoever has a round room puts its wall there himself.
        if (style !== 'round') this.put(full ? this.masonry.wall(style, Math.min(i, n - 1 - i), n, rng) : this.masonry.low(style, rng), X, 0, Z, rot, 1);
      }
      // A long wall is held up by piers, 6 m apart, counted from its middle.
      if (far && len >= 10 && !this.masonry.light) for (let u = (len / 2) % 6 || 6; u < len - 2; u += 6) {
        if (u < 3) continue;
        const X = alongX ? x + u : x - 0.12, Z = alongX ? z - 0.12 : z + u;
        if (h[this.at(alongX ? X : x, alongX ? z : Z)] === FULL && !this.feet.some((q) => X > q.x0 - 0.3 && X < q.x1 + 0.3 && Z > q.z0 - 0.3 && Z < q.z1 + 0.3)) this.put(this.masonry.pier, X, 0, Z, 0, 1);
      }
    };
    const taken = (t: Uint8Array | null, c: number) => t !== null && t[c] === 1;
    const scan = (alongX: boolean, far: boolean, h: Uint8Array, t: Uint8Array | null) => {
      const ox = alongX ? 0 : far ? -1 : 1, oz = alongX ? (far ? -1 : 1) : 0;
      for (let line = -MID + 1; line < MID - 1; line++) {
        let start = 0, len = 0, room = 0;
        for (let i = -MID + 1; i < MID; i++) {
          const x = alongX ? i : line, z = alongX ? line : i, c = this.at(x, z);
          const edge = i < MID - 1 && floor(x, z) && !floor(x + ox, z + oz) && !taken(t, c);
          if (edge && len > 0 && this.roomOf[c] === room) { len++; continue; }
          if (len > 0) { lay(room - 1, alongX ? start : line, alongX ? line : start, len, alongX, far, h); len = 0; }
          if (edge) { start = i; len = 1; room = this.roomOf[c]!; }
          if (taken(t, c)) h[c] = FULL;
        }
      }
    };
    scan(true, true, hN, this.takenN); scan(true, false, hS, null); scan(false, true, hW, this.takenW); scan(false, false, hE, null);

    // Piers where walls turn, set back into the stone so that they stand out by a hand.
    for (let z = -MID + 2; z < MID - 2; z++) for (let x = -MID + 2; x < MID - 2; x++) {
      const a = floor(x - 1, z - 1), b = floor(x, z - 1), c = floor(x - 1, z), d = floor(x, z), n = +a + +b + +c + +d;
      if (n !== 1 && n !== 3 && !(n === 2 && a === d)) continue;
      if (this.jambs.has(this.at(x, z))) continue;
      const ca = this.at(x - 1, z - 1), cb = this.at(x, z - 1), cc = this.at(x - 1, z), cd = this.at(x, z);
      let top = 0, round = true;
      for (const q of [ca, cb, cc, cd]) if (this.roomOf[q] && this.styles[this.roomOf[q]! - 1] !== 'round') round = false;
      if (round) continue;
      if (a !== c) top = Math.max(top, c ? hN[cc]! : hS[ca]!);
      if (b !== d) top = Math.max(top, d ? hN[cd]! : hS[cb]!);
      if (a !== b) top = Math.max(top, b ? hW[cb]! : hE[ca]!);
      if (c !== d) top = Math.max(top, d ? hW[cd]! : hE[cc]!);
      // Towards the stone: away from the one floor cell, or towards the one stone cell.
      const one = n === 1, sx = (a === one && n !== 2) || (c === one && n !== 2) ? -1 : 1, sz = (a === one && n !== 2) || (b === one && n !== 2) ? -1 : 1, k = n === 2 ? 0 : one ? -0.2 : 0.2;
      this.put(top === FULL ? this.masonry.pier : this.masonry.stub, x + sx * k, 0, z + sz * k, rng.int(0, 4) * Math.PI / 2, 1);
    }

    // Light passes over low walls, but not on into the next room.
    for (let i = 0; i < N * N; i++) {
      if (tile[i] !== Tile.Floor && tile[i] !== Tile.Gate) continue;
      if (hS[i] === LOW) this.low[i + N] = 1;
      if (hE[i] === LOW) this.low[i + 1] = 1;
      if (hN[i] === LOW) this.low[i - N] = 1;
      if (hW[i] === LOW) this.low[i - 1] = 1;
    }
    for (let i = 0; i < N * N; i++) { if (hN[i] === FULL) this.low[i - N] = 0; if (hW[i] === FULL) this.low[i - 1] = 0; }
  }
}

export function rect(f: Frame, x0: number, z0: number, x1: number, z1: number): Rect {
  const a = wx(f, x0, z0), b = wx(f, x1, z1), c = wz(f, x0, z0), d = wz(f, x1, z1);
  return { x0: Math.min(a, b), x1: Math.max(a, b), z0: Math.min(c, d), z1: Math.max(c, d) };
}

/** Signed distance from a point to the i-th solid (stride 5). Negative inside. */
export function solidDistance(s: ArrayLike<number>, i: number, x: number, z: number): number {
  const dx = x - s[i]!, dz = z - s[i + 1]!, hx = s[i + 2]!, hz = s[i + 3]!;
  if (hz === 0) return Math.sqrt(dx * dx + dz * dz) - hx;
  const r = s[i + 4]!, c = Math.cos(r), n = Math.sin(r);
  const u = Math.abs(dx * c - dz * n) - hx, v = Math.abs(dx * n + dz * c) - hz;
  if (u <= 0 && v <= 0) return Math.max(u, v);
  const a = Math.max(u, 0), b = Math.max(v, 0);
  return Math.sqrt(a * a + b * b);
}
/** Radius of the widest circle about (x, z), up to `most`, that keeps a hand's breadth clear of every solid prop. */
export function clearOf(solids: ArrayLike<number> | undefined, x: number, z: number, most: number): number {
  let clear = most;
  if (solids) for (let i = 0; i < solids.length; i += 5) { const d = solidDistance(solids, i, x, z) - 0.12; if (d < clear) clear = d; }
  return Math.max(0, clear);
}

export const placeIndex = (p: Place) => PLACES.indexOf(p);
