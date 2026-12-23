import { Tile, type DungeonData } from './types.ts';
import { solidDistance } from './build.ts';

/**
 * Where a round body fits, how it gets somewhere, and which way everybody else should walk.
 *
 * One field holds the distance to the nearest wall or prop, sampled every 25 cm. Moving, line tests
 * and paths all read it, so they always agree. Paths and the flow field run on every second sample.
 * Everything is allocated in the constructor; no call allocates after that.
 */
const FS = 4, REACH = 2, NODE = 2;
export const UNREACHED = 0xffff;
/** Flow distance units per metre. */
const UNITS = 20;
const DX = [1, 0, -1, 0, 1, -1, -1, 1], DZ = [0, 1, 0, -1, 1, 1, -1, -1];
export const MAX_POINTS = 128;

export class NavCore {
  readonly w: number; readonly h: number;
  private readonly sw: number; private readonly sh: number;
  /** Distance to the nearest obstacle, capped at REACH; negative inside. `open` is the same with every gate open. */
  private readonly field: Float32Array;
  private readonly open: Float32Array;
  private readonly opaque: Uint8Array;
  private readonly veil: Uint8Array | undefined;
  private readonly gateBox: Float32Array;
  private readonly gateOpen: Uint8Array;
  // Path nodes, 50 cm apart.
  readonly gw: number; readonly gh: number;
  private readonly cost: Float32Array; private readonly from: Int32Array; private readonly mark: Uint32Array; private readonly aims: Uint32Array; private run = 0;
  private readonly heap: Int32Array; private readonly heapF: Float32Array; private heapN = 0;
  private readonly trail: Int32Array;
  /** Result of `path`: x, z pairs. */
  readonly points = new Float32Array(MAX_POINTS * 2);
  count = 0;
  /** Result of `flood`: distance to the goal per node, in 1/20 m. May be swapped for a buffer that came from the worker. */
  flow: Uint16Array;
  private readonly bucket = new Int32Array(64);
  private readonly entryNode: Int32Array; private readonly entryNext: Int32Array;
  private readonly tmp = new Float32Array(2);
  /** Numbers on their way into a big function: handed over like this they are not boxed on the heap. */
  private readonly ask = new Float64Array(5);
  /** Step cost to each of the eight neighbours of a node and whether it may be stood on at all, for bodies of 0.5 m. */
  private readonly walk: Uint8Array;

  constructor(d: DungeonData) {
    const { w, h } = d;
    this.w = w; this.h = h; this.sw = w * FS + 1; this.sh = h * FS + 1;
    this.gw = w * FS / NODE + 1; this.gh = h * FS / NODE + 1;
    const n = this.sw * this.sh, g = this.gw * this.gh;
    this.open = new Float32Array(n); this.field = new Float32Array(n);
    this.opaque = d.opaque.slice(); this.veil = d.veil;
    this.cost = new Float32Array(g); this.from = new Int32Array(g); this.mark = new Uint32Array(g); this.aims = new Uint32Array(g);
    this.heap = new Int32Array(g * 4); this.heapF = new Float32Array(g * 4); this.trail = new Int32Array(g);
    this.flow = new Uint16Array(g).fill(UNREACHED); this.entryNode = new Int32Array(g * 8); this.entryNext = new Int32Array(g * 8);
    this.walk = new Uint8Array(g);
    this.gateBox = new Float32Array(d.gates.length * 5); this.gateOpen = new Uint8Array(d.gates.length);
    this.survey(d);
    for (let i = 0; i < d.gates.length; i++) {
      const cells = d.gates[i]!.cells;
      let x0 = Infinity, x1 = 0, z0 = Infinity, z1 = 0;
      for (const c of cells) { const x = c % w, z = Math.floor(c / w); x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); }
      this.gateBox.set([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0], i * 5);
    }
    this.field.set(this.open);
    for (let i = 0; i < d.gates.length; i++) this.stampGate(i);
    this.footing(0, 0, this.gw, this.gh);
  }

  /** Fills `open` from walls and props. */
  private survey(d: DungeonData) {
    const { sw, sh, w, h, open } = this, hard = new Uint8Array(sw * sh);
    // With props given exactly, whole cells only matter for walls.
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      const c = z * w + x, t = d.tile[c]!;
      if (t === Tile.Gate) continue;
      if (!(d.solids ? t !== Tile.Floor : d.blocked[c] === 1)) continue;
      for (let j = 0; j <= FS; j++) for (let i = 0; i <= FS; i++) hard[(z * FS + j) * sw + x * FS + i] = 1;
    }
    this.distances(hard, 1, open, REACH * FS);
    const inner = new Float32Array(sw * sh);
    this.distances(hard, 0, inner, FS);
    for (let i = 0; i < open.length; i++) open[i] = hard[i] ? -inner[i]! / FS + 0.25 : open[i]! / FS;
    // An edge sample belongs to the stone but lies right on its face.
    if (d.solids) for (let i = 0; i < d.solids.length; i += 5) this.stamp(open, d.solids, i);
  }
  /** Distance in samples from every sample to the nearest one with `hard` equal to `seed`, up to `cap`. */
  private distances(hard: Uint8Array, seed: number, out: Float32Array, cap: number) {
    const { sw, sh } = this, row = new Uint8Array(sw * sh);
    for (let z = 0; z < sh; z++) {
      let d = cap;
      for (let x = 0; x < sw; x++) { const i = z * sw + x; d = hard[i] === seed ? 0 : Math.min(cap, d + 1); row[i] = d; }
      d = cap;
      for (let x = sw - 1; x >= 0; x--) { const i = z * sw + x; d = hard[i] === seed ? 0 : Math.min(cap, d + 1); if (d < row[i]!) row[i] = d; }
    }
    for (let z = 0; z < sh; z++) for (let x = 0; x < sw; x++) {
      const i = z * sw + x;
      let best = row[i]! * row[i]!;
      for (let k = 1; k * k < best; k++) {
        if (z >= k) { const r = row[i - k * sw]!, v = r * r + k * k; if (v < best) best = v; }
        if (z + k < sh) { const r = row[i + k * sw]!, v = r * r + k * k; if (v < best) best = v; }
      }
      out[i] = Math.min(cap, Math.sqrt(best));
    }
  }
  private stamp(field: Float32Array, box: ArrayLike<number>, i: number) {
    const { sw, sh } = this, r = Math.hypot(box[i + 2]!, box[i + 3]!) + REACH;
    const x0 = Math.max(0, Math.floor((box[i]! - r) * FS)), x1 = Math.min(sw - 1, Math.ceil((box[i]! + r) * FS)), z0 = Math.max(0, Math.floor((box[i + 1]! - r) * FS)), z1 = Math.min(sh - 1, Math.ceil((box[i + 1]! + r) * FS));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const c = z * sw + x, v = solidDistance(box, i, x / FS, z / FS); if (v < field[c]!) field[c] = v; }
  }
  private stampGate(i: number) { if (!this.gateOpen[i]) this.stamp(this.field, this.gateBox, i * 5); }

  setGate(index: number, open: boolean) {
    if (index < 0 || index >= this.gateOpen.length || (this.gateOpen[index] === 1) === open) return;
    this.gateOpen[index] = open ? 1 : 0;
    const { sw, sh, gateBox } = this, b = index * 5, r = REACH + Math.max(gateBox[b + 2]!, gateBox[b + 3]!) + 0.5;
    const x0 = Math.max(0, Math.floor((gateBox[b]! - r) * FS)), x1 = Math.min(sw - 1, Math.ceil((gateBox[b]! + r) * FS)), z0 = Math.max(0, Math.floor((gateBox[b + 1]! - r) * FS)), z1 = Math.min(sh - 1, Math.ceil((gateBox[b + 1]! + r) * FS));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const c = z * sw + x; this.field[c] = this.open[c]!; }
    for (let i = 0; i < this.gateOpen.length; i++) this.stampGate(i);
    this.footing(Math.floor(x0 / NODE), Math.floor(z0 / NODE), Math.ceil(x1 / NODE) + 1, Math.ceil(z1 / NODE) + 1);
  }
  private footing(x0: number, z0: number, x1: number, z1: number) {
    for (let z = z0; z < Math.min(z1, this.gh); z++) for (let x = x0; x < Math.min(x1, this.gw); x++) {
      const d = this.field[z * NODE * this.sw + x * NODE]!;
      // 0: not for standing. Otherwise 1 + a small toll near walls, which keeps crowds off the corners.
      this.walk[z * this.gw + x] = d < 0.45 ? 0 : d < 0.7 ? 4 : d < 1 ? 2 : 1;
    }
  }

  /** Distance to the nearest obstacle at any point, at most 2 m. */
  dist(x: number, z: number): number { this.spot[0] = x; this.spot[1] = z; this.feel(); return this.spot[2]!; }
  /** Where `feel` measures, x and z, and what it finds. The crowd asks hundreds of times a frame, and a fraction handed to a function that is not inlined, or back from one, becomes an object. */
  private readonly spot = new Float64Array(3);
  private feel() {
    const fx = this.spot[0]! * FS, fz = this.spot[1]! * FS, ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= this.sw - 1 || iz >= this.sh - 1) { this.spot[2] = -1; return; }
    const i = iz * this.sw + ix, a = fx - ix, b = fz - iz, f = this.field;
    this.spot[2] = (f[i]! * (1 - a) + f[i + 1]! * a) * (1 - b) + (f[i + this.sw]! * (1 - a) + f[i + this.sw + 1]! * a) * b;
  }
  free(x: number, z: number, radius: number) { return this.dist(x, z) >= radius - 0.03; }

  resolve(x: number, z: number, radius: number, out: Float32Array): boolean {
    const q = this.ask;
    q[0] = x; q[1] = z; q[2] = radius;
    return this.pushOut(out);
  }
  private pushOut(out: Float32Array): boolean {
    let x = this.ask[0]!, z = this.ask[1]!, moved = false;
    const radius = this.ask[2]!, at = this.spot;
    for (let i = 0; i < 6; i++) {
      at[0] = x; at[1] = z; this.feel(); const d = at[2]!;
      if (d >= radius - 0.002) break;
      const e = 0.13;
      at[0] = x + e; this.feel(); let gx = at[2]!; at[0] = x - e; this.feel(); gx -= at[2]!;
      at[0] = x; at[1] = z + e; this.feel(); let gz = at[2]!; at[1] = z - e; this.feel(); gz -= at[2]!;
      const l = Math.sqrt(gx * gx + gz * gz);
      if (l < 1e-4) { moved = this.nearestFree(x, z, radius, out) || moved; return moved; }
      gx /= l; gz /= l;
      const step = Math.min(0.5, radius - d);
      x += gx * step; z += gz * step; moved = true;
    }
    out[0] = x; out[1] = z;
    return moved;
  }
  nearestFree(x: number, z: number, radius: number, out: Float32Array): boolean {
    if (this.free(x, z, radius)) { out[0] = x; out[1] = z; return true; }
    for (let r = 0.25; r <= 12; r += r < 3 ? 0.25 : 0.5) {
      const n = Math.min(48, Math.ceil(r * 12));
      for (let k = 0; k < n; k++) {
        const a = k / n * Math.PI * 2, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r;
        if (this.free(X, Z, radius)) { out[0] = X; out[1] = Z; return true; }
      }
    }
    out[0] = x; out[1] = z;
    return false;
  }
  /** Walks along the line, each step as long as the free space allows. */
  lineClear(x0: number, z0: number, x1: number, z1: number, radius: number): boolean {
    const q = this.ask;
    q[0] = x0; q[1] = z0; q[2] = x1; q[3] = z1; q[4] = radius;
    return this.clear();
  }
  private clear(): boolean {
    const q = this.ask, x0 = q[0]!, z0 = q[1]!, x1 = q[2]!, z1 = q[3]!, radius = q[4]!;
    const dx = x1 - x0, dz = z1 - z0, len = Math.sqrt(dx * dx + dz * dz);
    if (len < 1e-5) return this.free(x0, z0, radius);
    const ux = dx / len, uz = dz / len;
    for (let t = 0; ; ) {
      this.spot[0] = x0 + ux * t; this.spot[1] = z0 + uz * t; this.feel(); const d = this.spot[2]!;
      if (d < radius - 0.05) return false;
      if (t >= len) return true;
      t = Math.min(len, t + Math.max(0.12, d - radius));
    }
  }
  sight(x0: number, z0: number, x1: number, z1: number): boolean { return this.look(x0, z0, x1, z1, undefined); }
  /** The same with the nets in the way, but not the one that either of them stands in. */
  spies(x0: number, z0: number, x1: number, z1: number): boolean { return this.look(x0, z0, x1, z1, this.veil); }
  private look(x0: number, z0: number, x1: number, z1: number, veil: Uint8Array | undefined): boolean {
    const { w, h, opaque } = this;
    let x = Math.floor(x0), z = Math.floor(z0);
    const ex = Math.floor(x1), ez = Math.floor(z1), dx = x1 - x0, dz = z1 - z0, sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const ax = dx === 0 ? Infinity : Math.abs(1 / dx), az = dz === 0 ? Infinity : Math.abs(1 / dz);
    let tx = dx === 0 ? Infinity : (dx > 0 ? x + 1 - x0 : x0 - x) * ax, tz = dz === 0 ? Infinity : (dz > 0 ? z + 1 - z0 : z0 - z) * az;
    for (let i = 0; i < 400; i++) {
      if (x < 0 || z < 0 || x >= w || z >= h || opaque[z * w + x]) return false;
      if (x === ex && z === ez) return true;
      if (veil !== undefined && i > 0 && veil[z * w + x] === 1) return false;
      if (tx < tz) { x += sx; tx += ax; } else { z += sz; tz += az; }
    }
    return false;
  }

  // ---------------------------------------------------------------- paths

  private nodeDist(n: number) { const x = n % this.gw, z = (n / this.gw) | 0; return this.field[z * NODE * this.sw + x * NODE]!; }
  /** The node closest to a point on which the body fits; -1 if there is none within 2 m. Whether one can walk there from the point is not asked. */
  private nodeNear(x: number, z: number, radius: number): number {
    const step = NODE / FS, cx = Math.round(x / step), cz = Math.round(z / step);
    let best = -1, far = Infinity;
    for (let r = 0; r <= 4; r++) {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const nx = cx + i, nz = cz + j;
        if (nx < 0 || nz < 0 || nx >= this.gw || nz >= this.gh) continue;
        const n = nz * this.gw + nx, d = (nx * step - x) ** 2 + (nz * step - z) ** 2;
        if (d < far && this.nodeDist(n) >= radius - 0.04) { far = d; best = n; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  /**
   * Every node near a point that the body can walk straight to from there. The nearest one alone is not enough:
   * between two props it may be a pocket with no way on. As starts they all go into the heap; as goals any of them
   * will do. Returns the nearest of them, or by the old rule somewhere close when there is no straight way to any.
   */
  private doors(x: number, z: number, radius: number, starts: boolean): number {
    const step = NODE / FS, cx = Math.round(x / step), cz = Math.round(z / step), { gw, gh, run, cost, from, mark, aims } = this;
    let best = -1, far = Infinity;
    // Two rings of nodes; two more only when those had nothing.
    for (let r = 0; r <= 4 && (r <= 2 || best < 0); r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const nx = cx + i, nz = cz + j;
      if (nx < 0 || nz < 0 || nx >= gw || nz >= gh) continue;
      const n = nz * gw + nx;
      if (this.nodeDist(n) < radius - 0.04 || !this.lineClear(x, z, nx * step, nz * step, radius)) continue;
      const d = Math.sqrt((nx * step - x) ** 2 + (nz * step - z) ** 2);
      if (d < far) { far = d; best = n; }
      if (starts) { cost[n] = d / step; from[n] = -1; mark[n] = run; this.push(n, 0); } else aims[n] = run;
    }
    if (best >= 0) return best;
    best = this.nodeNear(x, z, radius);
    if (best < 0) return best;
    if (starts) { cost[best] = 0; from[best] = -1; mark[best] = run; this.push(best, 0); } else aims[best] = run;
    return best;
  }
  /**
   * A* and then a tight string: fills `points` and `count`. If the goal cannot be reached, leads to the
   * closest place to it that can.
   */
  path(x0: number, z0: number, x1: number, z1: number, radius: number): number {
    this.count = 0;
    const { gw, gh, cost, from, mark, aims, tmp } = this, step = NODE / FS;
    if (!this.nearestFree(x1, z1, radius, tmp)) return 0;
    x1 = tmp[0]!; z1 = tmp[1]!;
    if (this.lineClear(x0, z0, x1, z1, radius)) return this.point(x1, z1);
    const run = (this.run += 2);
    this.heapN = 0;
    const start = this.doors(x0, z0, radius, true), goal = this.doors(x1, z1, radius, false);
    if (start < 0 || goal < 0) return 0;
    const gx = goal % gw, gz = (goal / gw) | 0, open = run, closed = run + 1, need = radius - 0.04;
    let near = start, nearH = Infinity, last = -1;
    while (this.heapN > 0) {
      const n = this.pop();
      if (mark[n] === closed) continue;
      mark[n] = closed;
      if (aims[n] === run) { last = n; break; }
      const nx = n % gw, nz = (n / gw) | 0, c = cost[n]!;
      for (let k = 0; k < 8; k++) {
        const x = nx + DX[k]!, z = nz + DZ[k]!;
        if (x < 0 || z < 0 || x >= gw || z >= gh) continue;
        const m = z * gw + x;
        if (mark[m] === closed) continue;
        const room = this.field[z * NODE * this.sw + x * NODE]!;
        if (room < need) continue;
        if (k > 3 && (this.field[nz * NODE * this.sw + x * NODE]! < need || this.field[z * NODE * this.sw + nx * NODE]! < need)) continue;
        // Where the body only just fits it may stick; such a gap is for when there is no other way.
        const v = c + (k > 3 ? 1.41421 : 1) * (room < radius ? 4 : room < need + 0.25 ? 1.15 : 1);
        if (mark[m] === open && v >= cost[m]!) continue;
        const ax = Math.abs(x - gx), az = Math.abs(z - gz), hh = Math.max(ax, az) + 0.41421 * Math.min(ax, az);
        cost[m] = v; from[m] = n; mark[m] = open;
        if (hh < nearH) { nearH = hh; near = m; }
        this.push(m, v + hh * 1.001);
      }
    }
    // Back along the trail, then pull it tight from the start.
    let len = 0;
    for (let n = last >= 0 ? last : near; n >= 0 && len < this.trail.length; n = from[n]!) this.trail[len++] = n;
    let px = x0, pz = z0, i = len;
    while (i > 0 && this.count < MAX_POINTS - 2) {
      let j = i;
      // The furthest node in a straight walk. Look ahead in growing strides, then close in.
      let stride = 1;
      while (j - stride >= 0 && this.lineClear(px, pz, (this.trail[j - stride]! % gw) * step, ((this.trail[j - stride]! / gw) | 0) * step, radius)) { j -= stride; stride = Math.min(stride * 2, 16); }
      for (; stride > 0; stride >>= 1) if (j - stride >= 0 && this.lineClear(px, pz, (this.trail[j - stride]! % gw) * step, ((this.trail[j - stride]! / gw) | 0) * step, radius)) j -= stride;
      if (j === i) j = i - 1;
      i = j;
      px = (this.trail[i]! % gw) * step; pz = ((this.trail[i]! / gw) | 0) * step;
      this.point(px, pz);
    }
    if (last >= 0) {
      // The last corner may see the goal itself; then the node before it is a detour.
      if (this.count > 1 && this.lineClear(this.points[this.count * 2 - 4]!, this.points[this.count * 2 - 3]!, x1, z1, radius)) this.count--;
      this.point(x1, z1);
    } else if (this.count === 0) this.point((near % gw) * step, ((near / gw) | 0) * step);
    return this.count;
  }
  private point(x: number, z: number) { const i = this.count * 2; this.points[i] = x; this.points[i + 1] = z; return ++this.count; }
  private push(n: number, f: number) {
    const { heap, heapF } = this;
    if (this.heapN >= heap.length) return;
    let i = this.heapN++;
    while (i > 0) { const p = (i - 1) >> 1; if (heapF[p]! <= f) break; heap[i] = heap[p]!; heapF[i] = heapF[p]!; i = p; }
    heap[i] = n; heapF[i] = f;
  }
  private pop(): number {
    const { heap, heapF } = this, top = heap[0]!, n = --this.heapN, last = heap[n]!, f = heapF[n]!;
    let i = 0;
    for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && heapF[c + 1]! < heapF[c]!) c++; if (heapF[c]! >= f) break; heap[i] = heap[c]!; heapF[i] = heapF[c]!; i = c; }
    heap[i] = last; heapF[i] = f;
    return top;
  }

  // ---------------------------------------------------------------- flow

  /** Walking distance to (x, z) from everywhere, into `flow`. Buckets by distance instead of a heap: every step costs under 64 units. */
  flood(x: number, z: number): void {
    const { gw, gh, flow, walk, bucket, entryNode, entryNext } = this;
    flow.fill(UNREACHED); bucket.fill(-1);
    // Starts from every node beside the goal that can be walked to from it, so that a pocket between two props does not cut it off.
    const step = NODE / FS, cx = Math.round(x / step), cz = Math.round(z / step);
    let used = 0, waiting = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const nx = cx + i, nz = cz + j;
      if (nx < 0 || nz < 0 || nx >= gw || nz >= gh) continue;
      const n = nz * gw + nx;
      if (!walk[n] || !this.lineClear(x, z, nx * step, nz * step, 0.42)) continue;
      const v = Math.round(Math.sqrt((nx * step - x) ** 2 + (nz * step - z) ** 2) * UNITS);
      flow[n] = v; entryNode[used] = n; entryNext[used] = bucket[v]!; bucket[v] = used++; waiting++;
    }
    if (used === 0) {
      const goal = this.nodeNear(x, z, 0.45);
      if (goal < 0) return;
      flow[goal] = 0; entryNode[0] = goal; entryNext[0] = -1; bucket[0] = 0; used = waiting = 1;
    }
    const cap = entryNode.length;
    for (let d = 0; waiting > 0 && d < UNREACHED - 64; d++) {
      const b = d & 63;
      for (let e = bucket[b]!; e >= 0; e = bucket[b]!) {
        bucket[b] = entryNext[e]!; waiting--;
        const n = entryNode[e]!;
        if (flow[n] !== d) continue;
        for (let k = 0; k < 8; k++) {
          const m = n + DX[k]! + DZ[k]! * gw, w = walk[m];
          if (!w) continue;
          if (k > 3 && (!walk[n + DX[k]!] || !walk[n + DZ[k]! * gw])) continue;
          const v = d + (k > 3 ? 14 : 10) + w - 1;
          if (v >= flow[m]! || used >= cap) continue;
          flow[m] = v;
          entryNode[used] = m; entryNext[used] = bucket[v & 63]!; bucket[v & 63] = used++; waiting++;
        }
      }
    }
  }
  /** Reads `flow` at a point: writes the unit direction, returns the distance in metres or -1. */
  follow(x: number, z: number, out: Float32Array): number {
    const { gw, gh, flow } = this, step = NODE / FS, cx = Math.min(gw - 2, Math.max(1, Math.round(x / step))), cz = Math.min(gh - 2, Math.max(1, Math.round(z / step)));
    out[0] = 0; out[1] = 0;
    let n = cz * gw + cx, best = flow[n]!;
    if (best === UNREACHED) for (let r = 1; r <= 2 && best === UNREACHED; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const X = cx + i, Z = cz + j;
      if (X < 0 || Z < 0 || X >= gw || Z >= gh) continue;
      if (flow[Z * gw + X]! < best) { best = flow[Z * gw + X]!; n = Z * gw + X; }
    }
    if (best === UNREACHED) return -1;
    // Down the slope for up to 3 m, and head for the last node that is a straight walk away.
    let tx = (n % gw) * step, tz = ((n / gw) | 0) * step;
    const total = best;
    for (let i = 0; i < 6 && best > 0; i++) {
      let to = -1;
      for (let k = 0; k < 8; k++) { const m = n + DX[k]! + DZ[k]! * gw; if (flow[m]! < best && (k < 4 || (flow[n + DX[k]!] !== UNREACHED && flow[n + DZ[k]! * gw] !== UNREACHED))) { best = flow[m]!; to = m; } }
      if (to < 0) break;
      n = to;
      const X = (n % gw) * step, Z = ((n / gw) | 0) * step;
      if (i > 0) { const q = this.ask; q[0] = x; q[1] = z; q[2] = X; q[3] = Z; q[4] = 0.42; if (!this.clear()) break; }
      tx = X; tz = Z;
    }
    const dx = tx - x, dz = tz - z, l = Math.sqrt(dx * dx + dz * dz);
    if (l > 0.05) { out[0] = dx / l; out[1] = dz / l; }
    return total / UNITS;
  }
}
