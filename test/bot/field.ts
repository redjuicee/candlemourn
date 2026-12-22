/** Walking distances over the dungeon grid, for the test player's sense of direction, the level audit and a simple `Nav`. */
import type { DungeonData, Nav } from '../../src/world/types.ts';

const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/** Distance in metres from every cell to one goal, or -1. `hug` adds cost next to walls, so routes keep to the middle of a passage. */
export class Field {
  readonly d: Float32Array;
  private readonly w: number;
  private readonly h: number;
  private readonly cost: Float32Array;
  private readonly heap: Int32Array;
  private readonly heapAt: Int32Array;
  private n = 0;
  constructor(w: number, h: number) {
    this.w = w; this.h = h;
    this.d = new Float32Array(w * h); this.cost = new Float32Array(w * h);
    this.heap = new Int32Array(w * h + 1); this.heapAt = new Int32Array(w * h);
  }
  build(blocked: Uint8Array, gx: number, gz: number, hug = 0) {
    const { w, h, d, cost, heapAt } = this;
    d.fill(-1); heapAt.fill(-1); cost.fill(Infinity); this.n = 0;
    let s = this.cell(gx, gz);
    if (s < 0) return this;
    if (blocked[s]) { s = this.nearestOpen(blocked, gx, gz); if (s < 0) return this; }
    cost[s] = 0; this.push(s);
    while (this.n > 0) {
      const c = this.pop(), cx = c % w, cz = (c / w) | 0, base = cost[c]!;
      d[c] = base;
      for (let k = 0; k < 8; k++) {
        const x = cx + DX[k]!, z = cz + DZ[k]!;
        if (x < 0 || z < 0 || x >= w || z >= h) continue;
        const t = z * w + x;
        if (blocked[t] || d[t]! >= 0) continue;
        if (k > 3 && (blocked[cz * w + x] || blocked[z * w + cx])) continue;
        const step = (k > 3 ? Math.SQRT2 : 1) * (1 + (hug > 0 && this.beside(blocked, x, z) ? hug : 0));
        if (base + step < cost[t]!) { cost[t] = base + step; this.push(t); }
      }
    }
    return this;
  }
  cell(x: number, z: number) { const cx = Math.floor(x), cz = Math.floor(z); return cx < 0 || cz < 0 || cx >= this.w || cz >= this.h ? -1 : cz * this.w + cx; }
  at(x: number, z: number) { const c = this.cell(x, z); return c < 0 ? -1 : this.d[c]!; }
  /** The distance here, or from the nearest open cell within 2 m: footprints of props are blocked but people stand beside them. */
  near(x: number, z: number) {
    let best = this.at(x, z);
    if (best >= 0) return best;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const v = this.at(x + i, z + j); if (v >= 0 && (best < 0 || v < best)) best = v; }
    return best;
  }
  /** The neighbouring cell that leads to the goal, or -1 at the goal or off the map. */
  next(blocked: Uint8Array, c: number) {
    const { w, h, d } = this, cx = c % w, cz = (c / w) | 0;
    let best = -1, bestD = d[c]! < 0 ? Infinity : d[c]!;
    for (let k = 0; k < 8; k++) {
      const x = cx + DX[k]!, z = cz + DZ[k]!;
      if (x < 0 || z < 0 || x >= w || z >= h) continue;
      const t = z * w + x, v = d[t]!;
      if (v < 0 || v >= bestD) continue;
      if (k > 3 && (blocked[cz * w + x] || blocked[z * w + cx])) continue;
      bestD = v; best = t;
    }
    return best;
  }
  nearestOpen(blocked: Uint8Array, gx: number, gz: number) {
    let best = -1, bestD = Infinity;
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const c = this.cell(gx + i, gz + j), q = i * i + j * j;
      if (c >= 0 && !blocked[c] && q < bestD) { bestD = q; best = c; }
    }
    return best;
  }
  private beside(b: Uint8Array, x: number, z: number) {
    const { w, h } = this;
    return x < 1 || z < 1 || x >= w - 1 || z >= h - 1 || !!(b[z * w + x - 1]! | b[z * w + x + 1]! | b[(z - 1) * w + x]! | b[(z + 1) * w + x]!);
  }
  private push(c: number) {
    const { heap, heapAt, cost } = this;
    let i = heapAt[c]! >= 0 ? heapAt[c]! : this.n++;
    while (i > 0) { const p = (i - 1) >> 1, q = heap[p]!; if (cost[q]! <= cost[c]!) break; heap[i] = q; heapAt[q] = i; i = p; }
    heap[i] = c; heapAt[c] = i;
  }
  private pop() {
    const { heap, heapAt, cost } = this, top = heap[0]!;
    heapAt[top] = -1;
    if (--this.n > 0) {
      const c = heap[this.n]!;
      let i = 0;
      for (;;) {
        let k = i * 2 + 1;
        if (k >= this.n) break;
        if (k + 1 < this.n && cost[heap[k + 1]!]! < cost[heap[k]!]!) k++;
        if (cost[heap[k]!]! >= cost[c]!) break;
        heap[i] = heap[k]!; heapAt[heap[i]!] = i; i = k;
      }
      heap[i] = c; heapAt[c] = i;
    }
    return top;
  }
}

/** Whether a circle can be swept along a straight line over a blocked grid. */
export function clearLine(b: Uint8Array, w: number, h: number, x0: number, z0: number, x1: number, z1: number, r: number) {
  const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l / 0.25));
  for (let i = 0; i <= n; i++) if (!clearSpot(b, w, h, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, r)) return false;
  return true;
}
export function clearSpot(b: Uint8Array, w: number, h: number, x: number, z: number, r: number) {
  if (x - r < 0 || z - r < 0 || x + r >= w || z + r >= h) return false;
  for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
    if (!b[cz * w + cx]) continue;
    const dx = x - Math.max(cx, Math.min(cx + 1, x)), dz = z - Math.max(cz, Math.min(cz + 1, z));
    if (dx * dx + dz * dz < r * r) return false;
  }
  return true;
}

/** A complete `Nav` without a worker. Used until (or instead of) the game's own one; answers arrive at once instead of a frame later. */
export function gridNav(d: DungeonData): Nav {
  const { w, h } = d, blocked = d.blocked.slice(), opaque = d.opaque.slice();
  const flow = new Field(w, h), one = new Field(w, h);
  let goal = -1, gx = 0, gz = 0, dirty = true;
  const paths = Array.from({ length: 8 }, () => ({ version: 0, count: 0, points: new Float32Array(256) }));
  return {
    free: (x, z, r) => clearSpot(blocked, w, h, x, z, r),
    lineClear: (x0, z0, x1, z1, r) => clearLine(blocked, w, h, x0, z0, x1, z1, r),
    sight: (x0, z0, x1, z1) => clearLine(opaque, w, h, x0, z0, x1, z1, 0.01),
    spies: (x0, z0, x1, z1) => clearLine(opaque, w, h, x0, z0, x1, z1, 0.01),
    resolve(x: number, z: number, _r: number, out: Float32Array) { out[0] = x; out[1] = z; return false; },
    requestPath(slot, x0, z0, x1, z1, r) {
      const p = paths[slot]!; one.build(blocked, x1, z1, 1);
      p.count = 0; p.version++;
      let c = one.cell(x0, z0), ax = x0, az = z0, px = x0, pz = z0;
      if (c < 0) return;
      if (one.d[c]! < 0) { c = one.nearestOpen(blocked, x0, z0); if (c < 0 || one.d[c]! < 0) return; }
      for (let guard = 0; guard < 400 && p.count < 126; guard++) {
        const t = one.next(blocked, c);
        const tx = t < 0 ? x1 : (t % w) + 0.5, tz = t < 0 ? z1 : ((t / w) | 0) + 0.5;
        if (!clearLine(blocked, w, h, ax, az, tx, tz, r) && (px !== ax || pz !== az)) { p.points[p.count * 2] = px; p.points[p.count * 2 + 1] = pz; p.count++; ax = px; az = pz; }
        if (t < 0) break;
        px = tx; pz = tz; c = t;
      }
      const end = one.nearestOpen(blocked, x1, z1), inside = !blocked[one.cell(x1, z1)];
      p.points[p.count * 2] = inside || end < 0 ? x1 : (end % w) + 0.5; p.points[p.count * 2 + 1] = inside || end < 0 ? z1 : ((end / w) | 0) + 0.5; p.count++;
    },
    path: (slot) => paths[slot]!,
    setGoal(x, z) { gx = x; gz = z; const c = flow.cell(x, z); if (c !== goal) { goal = c; dirty = true; } },
    flow(x, z, out) {
      if (dirty) { flow.build(blocked, gx, gz); dirty = false; }
      const c = flow.cell(x, z), v = c < 0 ? -1 : flow.d[c]!;
      out[0] = 0; out[1] = 0;
      if (v < 0) return -1;
      const t = flow.next(blocked, c), tx = t < 0 ? gx : (t % w) + 0.5, tz = t < 0 ? gz : ((t / w) | 0) + 0.5, l = Math.hypot(tx - x, tz - z);
      if (l > 1e-4) { out[0] = (tx - x) / l; out[1] = (tz - z) / l; }
      return v;
    },
    nearestFree(x, z, r, out) {
      if (clearSpot(blocked, w, h, x, z, r)) { out[0] = x; out[1] = z; return true; }
      for (let k = 1; k < 24; k++) for (let a = 0; a < 16; a++) {
        const tx = x + Math.cos((a * Math.PI) / 8) * k * 0.4, tz = z + Math.sin((a * Math.PI) / 8) * k * 0.4;
        if (clearSpot(blocked, w, h, tx, tz, r)) { out[0] = tx; out[1] = tz; return true; }
      }
      return false;
    },
    setGate(i, open) {
      for (const c of d.gates[i]!.cells) { blocked[c] = open ? 0 : 1; opaque[c] = open ? 0 : 1; }
      dirty = true;
    },
  };
}

/** The floor as it will be once these gates are open: everything solid except their cells. */
export function openFloor(d: DungeonData, open: (gate: number) => boolean) {
  const b = d.blocked.slice();
  for (let i = 0; i < d.gates.length; i++) for (const c of d.gates[i]!.cells) b[c] = open(i) ? 0 : 1;
  return b;
}
