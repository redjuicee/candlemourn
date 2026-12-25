/**
 * How a model travels. A plain GLB, whose numbers are told by what can be guessed about them: a corner stands where another one stands already, looks the way
 * its triangles look, and has its place in the picture where the two corners before it say. Only what the guess got wrong is written down, small numbers first,
 * every kind in a row of its own, and gzip does the rest: a third to a half less than the meshopt packing it replaces, and not a bit of the model is lost but what `Rounding`
 * says. The build squeezes (vite.config.ts), the page takes it apart again (arrive.ts). Both halves guess with the same lines below, and with nothing but + - * / and square
 * roots, which every browser rounds alike.
 */
interface Accessor { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string }
interface Gltf { accessors: Accessor[]; bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[]; meshes?: { primitives: { attributes: Record<string, number>; indices?: number }[] }[] }
type Numbers = Int8Array | Uint8Array | Int16Array | Uint16Array | Uint32Array | Float32Array;
/** By accessor: how many steps make 1, for floats that are whole numbers of steps; or, less than nothing, with how many bits a 16-bit one can be said (`longer`). None: as it is. */
export type Rounding = Record<number, number>;

/** A number of 16 bits that was made of `n` and a sign: its first bits come once more behind them. */
export const longer = (q: number, n: number) => { const m = Math.abs(q), x = (m << (15 - n)) | (m >> (2 * n - 15)); return q < 0 ? -x : x; };
export const shorter = (x: number, n: number) => (x < 0 ? -(-x >> (15 - n)) : x >> (15 - n));

const MAGIC = 0x31514d43, GLB = 0x46546c67, KIND = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array } as Record<number, { new (n: number): Numbers; BYTES_PER_ELEMENT: number }>;
const WIDE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** One row of small numbers: written as their low bytes and then their high ones, a number below nothing between its neighbours above. */
class Row {
  low: Uint8Array; high: Uint8Array; at = 0;
  constructor(low: Uint8Array, high: Uint8Array) { this.low = low; this.high = high; }
  put(d: number) { const q = (d << 16) >> 16, z = (q << 1) ^ (q >> 31); this.low[this.at] = z; this.high[this.at++] = z >> 8; }
  get(): number { const z = this.low[this.at]! | (this.high[this.at++]! << 8); return (z >>> 1) ^ -(z & 1); }
}
/** Either way: `next` takes the true number and gives it back, or takes nothing and tells it. */
interface Pen { rows(n: number, many: number): Row[]; /** Whether what is written is being read. */ reads: boolean }
const code = (p: Pen, r: Row, guess: number, truth: number): number => { if (p.reads) return guess + r.get(); r.put(truth - guess); return truth; };

/** All corners of one mesh, in the order in which its triangles ask for them. `of` is filled when reading. */
function mesh(p: Pen, index: Numbers, n: number, of: Record<string, { v: Int32Array; wide: number; bits: number; most: number } | undefined>) {
  const T = index.length, [ir] = p.rows(T, 1);
  for (let t = 0, hi = 0; t < T; t++) { const x = (index[t] = hi - code(p, ir!, 0, hi - index[t]!)); if (x >= hi) hi = x + 1; }
  // The first triangle that has it, and which of its corners were there before.
  const a = new Int32Array(n).fill(-1), b = new Int32Array(n).fill(-1), first = new Uint8Array(n);
  for (let t = 0; t < T; t += 3) for (let k = 0; k < 3; k++) { const i = index[t + k]!; if (first[i]) continue; first[i] = 1; for (let m = 0; m < 3; m++) { const o = index[t + m]!; if (o < i) { if (a[i]! < 0) a[i] = o; else if (o !== a[i]) b[i] = o; } } }
  const P = of['POSITION']!, pos = P.v, twin = new Int32Array(n).fill(-1);
  {
    // Where it stands: where one of the places before is, counted back, or somewhere new.
    const [back] = p.rows(n, 1), at = p.rows(n, 3), last = new Int32Array(n), known = p.reads ? null : new Map<number, number>();
    let many = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 3, key = known ? (pos[o]! + 32768) * 4294967296 + (pos[o + 1]! + 32768) * 65536 + (pos[o + 2]! + 32768) : 0, had = known?.get(key), far = code(p, back!, 0, had === undefined ? 0 : many - had > 32000 ? 0 : many - had);
      if (far) { const q = many - far, j = last[q]!; twin[i] = j; pos[o] = pos[j * 3]!; pos[o + 1] = pos[j * 3 + 1]!; pos[o + 2] = pos[j * 3 + 2]!; last[q] = i; continue; }
      const u = a[i]!, w = b[i]!;
      for (let c = 0; c < 3; c++) { const g = w >= 0 ? (pos[u * 3 + c]! + pos[w * 3 + c]!) >> 1 : u >= 0 ? pos[u * 3 + c]! : i ? pos[o - 3 + c]! : 0; pos[o + c] = (code(p, at[c]!, g, pos[o + c]!) << 16) >> 16; }
      known?.set(key, many); last[many++] = i;
    }
  }
  const N = of['NORMAL'];
  if (N) {
    // Which way it looks: as its triangles do, the large ones most. Two of the three say what the third must be.
    const F = new Float64Array(n * 3), v = N.v, rows = p.rows(n, 3), most = N.most;
    for (let t = 0; t < T; t += 3) {
      const x0 = index[t]! * 3, x1 = index[t + 1]! * 3, x2 = index[t + 2]! * 3, ux = pos[x1]! - pos[x0]!, uy = pos[x1 + 1]! - pos[x0 + 1]!, uz = pos[x1 + 2]! - pos[x0 + 2]!, wx = pos[x2]! - pos[x0]!, wy = pos[x2 + 1]! - pos[x0 + 1]!, wz = pos[x2 + 2]! - pos[x0 + 2]!, x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
      for (let k = 0; k < 3; k++) { const o = index[t + k]! * 3; F[o] = F[o]! + x; F[o + 1] = F[o + 1]! + y; F[o + 2] = F[o + 2]! + z; }
    }
    for (let i = 0; i < n; i++) {
      const o = i * 3, l = Math.sqrt(F[o]! * F[o]! + F[o + 1]! * F[o + 1]! + F[o + 2]! * F[o + 2]!) || 1, gx = F[o]! / l * most, gy = F[o + 1]! / l * most, gz = F[o + 2]! / l * most, ax = Math.abs(gx), ay = Math.abs(gy), az = Math.abs(gz), k = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2, k1 = (k + 1) % 3, k2 = (k + 2) % 3, g1 = k === 0 ? gy : k === 1 ? gz : gx, g2 = k === 0 ? gz : k === 1 ? gx : gy, g0 = k === 0 ? gx : k === 1 ? gy : gz;
      const p1 = (v[o + k1] = code(p, rows[0]!, Math.round(g1), v[o + k1]!)), p2 = (v[o + k2] = code(p, rows[1]!, Math.round(g2), v[o + k2]!)), left = Math.sqrt(Math.max(0, most * most - p1 * p1 - p2 * p2));
      v[o + k] = code(p, rows[2]!, Math.round(g0 < 0 ? -left : left), v[o + k]!);
    }
  }
  const U = of['TEXCOORD_0'];
  if (U) {
    // Its place in the picture: most pictures lie flat on what they are on, so two corners say where the third is, but for which side of them.
    const v = U.v, lone = p.rows(n, 2), two = p.rows(n, 2), [side] = p.rows(n, 1), wrap = U.bits === 16 ? 16 : 0, fit = (x: number) => (wrap ? (U.most < 0 ? x & 65535 : (x << 16) >> 16) : x);
    for (let i = 0; i < n; i++) {
      const o = i * 2, x = a[i]! * 2, y = b[i]! * 2; let g0 = 0, g1 = 0, r = lone;
      if (y >= 0 && b[i]! >= 0) {
        const pa = a[i]! * 3, pb = b[i]! * 3, pi = i * 3, ex = pos[pb]! - pos[pa]!, ey = pos[pb + 1]! - pos[pa + 1]!, ez = pos[pb + 2]! - pos[pa + 2]!, vx = pos[pi]! - pos[pa]!, vy = pos[pi + 1]! - pos[pa + 1]!, vz = pos[pi + 2]! - pos[pa + 2]!, ee = ex * ex + ey * ey + ez * ez;
        g0 = v[x]!; g1 = v[x + 1]!; r = two;
        if (ee > 0) {
          const s = (vx * ex + vy * ey + vz * ez) / ee, h = Math.sqrt(Math.max(0, (vx * vx + vy * vy + vz * vz) / ee - s * s)), eu = v[y]! - v[x]!, ev = v[y + 1]! - v[x + 1]!, l0 = Math.round(v[x]! + s * eu - h * ev), l1 = Math.round(v[x + 1]! + s * ev + h * eu), r0 = Math.round(v[x]! + s * eu + h * ev), r1 = Math.round(v[x + 1]! + s * ev - h * eu);
          const right = code(p, side!, 0, p.reads ? 0 : Math.abs(l0 - v[o]!) + Math.abs(l1 - v[o + 1]!) <= Math.abs(r0 - v[o]!) + Math.abs(r1 - v[o + 1]!) ? 0 : 1);
          const q0 = right ? r0 : l0, q1 = right ? r1 : l1; // from two corners that nearly touch the guess may lie miles off
          if (Math.abs(q0 - g0) < 8192 && Math.abs(q1 - g1) < 8192) { g0 = q0; g1 = q1; }
        }
      } else if (a[i]! >= 0) { g0 = v[x]!; g1 = v[x + 1]!; } else if (i) { g0 = v[o - 2]!; g1 = v[o - 1]!; }
      v[o] = fit(code(p, r[0]!, g0, v[o]!)); v[o + 1] = fit(code(p, r[1]!, g1, v[o + 1]!));
    }
  }
  // Everything else it has as whoever stands in the same place, or as its neighbour.
  for (const k of Object.keys(of).sort()) {
    const A = of[k]; if (!A || k === 'POSITION' || k === 'NORMAL' || k === 'TEXCOORD_0') continue;
    const { v, wide } = A, rows = p.rows(n, wide), full = A.bits === 8 ? 255 : 65535;
    for (let i = 0; i < n; i++) { const j = twin[i]! >= 0 ? twin[i]! : a[i]! >= 0 ? a[i]! : i - 1; for (let c = 0; c < wide; c++) { const t = code(p, rows[c]!, j < 0 ? 0 : v[j * wide + c]!, v[i * wide + c]!); v[i * wide + c] = A.most < 0 ? t & full : t; } }
  }
}

/** Goes through a model from front to back; `at` is its numbers, which are read there or put there. */
function walk(p: Pen, json: Gltf, at: DataView, rounding: Rounding) {
  const done = new Set<number>();
  const where = (n: number) => { const a = json.accessors[n]!, w = json.bufferViews[a.bufferView!]!, K = KIND[a.componentType]!, wide = WIDE[a.type]!; return { a, K, wide, o: (w.byteOffset ?? 0) + (a.byteOffset ?? 0), step: w.byteStride ?? K.BYTES_PER_ELEMENT * wide }; };
  /** The accessor's numbers as they lie there, and how many places on the next corner's begin. Every one begins at a multiple of its own size, as the format wants. */
  const lies = (n: number) => { const { a, K, wide, o, step } = where(n), z = K.BYTES_PER_ELEMENT, A = K as unknown as { new (b: ArrayBufferLike, o: number, n: number): Numbers }; return { there: new A(at.buffer, at.byteOffset + o, a.count ? (a.count - 1) * (step / z) + wide : 0), on: step / z, wide, count: a.count, K }; };
  const get = (n: number): Numbers => { const { there, on, wide, count, K } = lies(n), out = new K(count * wide); for (let i = 0, q = 0, o = 0; i < count; i++, q += on) for (let c = 0; c < wide; c++) out[o++] = there[q + c]!; return out; };
  const put = (n: number, v: ArrayLike<number>, r = 0) => { const { there, on, wide, count } = lies(n); for (let i = 0, q = 0, o = 0; i < count; i++, q += on) for (let c = 0; c < wide; c++) { const x = v[o++]!; there[q + c] = r > 0 ? x / r : r < 0 ? longer(x, -r) : x; } };
  for (const m of json.meshes ?? []) for (const q of m.primitives) {
    const { attributes, indices } = q; if (indices === undefined || attributes['POSITION'] === undefined || done.has(indices)) continue;
    const mine = Object.entries(attributes).filter(([, n]) => !done.has(n) && (json.accessors[n]!.componentType !== 5126 || rounding[n]));
    if (!mine.some(([k]) => k === 'POSITION') || json.accessors[attributes['POSITION']]!.componentType !== 5122) continue;
    const idx = p.reads ? new Uint32Array(json.accessors[indices]!.count) : Uint32Array.from(get(indices)), n = json.accessors[attributes['POSITION']]!.count, of: Parameters<typeof mesh>[3] = {};
    for (const [k, i] of mine) { const a = json.accessors[i]!, wide = WIDE[a.type]!, r = rounding[i] ?? 0, signed = a.componentType === 5120 || a.componentType === 5122 || a.componentType === 5126; of[k] = { v: p.reads ? new Int32Array(n * wide) : Int32Array.from(get(i), (x) => (r > 0 ? Math.round(x * r) : r < 0 ? shorter(x, -r) : x)), wide, bits: a.componentType === 5120 || a.componentType === 5121 ? 8 : a.componentType === 5126 ? 32 : 16, most: !signed ? -1 : k === 'NORMAL' ? (r < 0 ? (1 << -r) - 1 : a.componentType === 5120 ? 127 : 32767) : 0 }; }
    mesh(p, idx, n, of);
    // The one that squeezes puts them back as well: what is rounded is rounded in both.
    done.add(indices); if (p.reads) put(indices, idx);
    for (const [k, i] of mine) { done.add(i); put(i, of[k]!.v, rounding[i]); }
  }
  // What is no corner of anything: how bones move. Each number after the one before it; a float as the four bytes it is.
  for (let n = 0; n < json.accessors.length; n++) {
    if (done.has(n) || json.accessors[n]!.bufferView === undefined) continue; done.add(n);
    const { a, wide } = where(n), long = a.componentType === 5126 || a.componentType === 5125, v = p.reads ? null : get(n), k = long ? wide * 2 : wide, half = !long || !v ? null : new Uint16Array(v.buffer), now = half ?? v, out = p.reads ? (long ? new Uint16Array(a.count * k) : new Int32Array(a.count * k)) : null, rows = p.rows(a.count, k), full = long || a.componentType === 5123 ? 65535 : a.componentType === 5121 ? 255 : 0;
    for (let c = 0; c < k; c++) for (let i = 0, l = 0; i < a.count; i++) { const t = code(p, rows[c]!, l, now ? now[i * k + c]! : 0); l = full ? t & full : a.componentType === 5122 ? (t << 16) >> 16 : (t << 24) >> 24; if (out) out[i * k + c] = l; }
    if (out) put(n, a.componentType === 5126 ? new Float32Array(out.buffer) : a.componentType === 5125 ? new Uint32Array(out.buffer) : out);
  }
}

const words = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
/** A plain GLB, squeezed. */
export function squeeze(glb: Uint8Array, rounding: Rounding = {}): Uint8Array {
  const w = words(glb), long = w.getUint32(12, true), text = glb.subarray(20, 20 + long), json = JSON.parse(new TextDecoder().decode(text)) as Gltf, size = w.getUint32(20 + long, true), rows: Uint8Array[] = [];
  const bin = glb.slice(28 + long, 28 + long + size), all: Row[] = [];
  walk({ reads: false, rows: (n, many) => Array.from({ length: many }, () => { const r = new Row(new Uint8Array(n), new Uint8Array(n)); all.push(r); return r; }) }, json, words(bin), rounding);
  for (const r of all) rows.push(r.low.subarray(0, r.at)); for (const r of all) rows.push(r.high.subarray(0, r.at));
  // How long each row came out, for the reader, who makes them as long as they can be.
  const lengths = Uint32Array.from(all, (r) => r.at), extra = new TextEncoder().encode(JSON.stringify(rounding)), pad = (4 - ((24 + long + extra.length) & 3)) & 3, head = new Uint8Array(24 + long + extra.length + pad), h = words(head);
  [MAGIC, long, size, extra.length, lengths.length, 0].forEach((x, i) => h.setUint32(i * 4, x, true)); head.set(text, 24); head.set(extra, 24 + long);
  const out = [head, new Uint8Array(lengths.buffer), ...rows], total = new Uint8Array(out.reduce((s, b) => s + b.length, 0)); let o = 0; for (const b of out) { total.set(b, o); o += b.length; }
  return total;
}
export const isSqueezed = (b: ArrayBuffer) => b.byteLength > 24 && new DataView(b).getUint32(0, true) === MAGIC;
/** And back: a plain GLB, for whoever reads those. */
export function unsqueeze(b: ArrayBuffer): ArrayBuffer {
  const w = new DataView(b), [, long, size, extra, many] = [0, 4, 8, 12, 16].map((o) => w.getUint32(o, true)) as [number, number, number, number, number], text = new Uint8Array(b, 24, long), say = new TextDecoder(), json = JSON.parse(say.decode(text)) as Gltf, rounding = JSON.parse(say.decode(new Uint8Array(b, 24 + long, extra))) as Rounding;
  const start = (24 + long + extra + 3) & ~3, lengths = new Uint32Array(b, start, many); let low = start + many * 4, high = low, at = 0; for (const n of lengths) high += n;
  const jsonLong = (long + 3) & ~3, out = new ArrayBuffer(28 + jsonLong + size), o = new DataView(out);
  [GLB, 2, out.byteLength, jsonLong, 0x4e4f534a].forEach((x, i) => o.setUint32(i * 4, x, true)); new Uint8Array(out, 20, jsonLong).fill(32); new Uint8Array(out, 20, long).set(text); o.setUint32(20 + jsonLong, size, true); o.setUint32(24 + jsonLong, 0x004e4942, true);
  walk({ reads: true, rows: (_, k) => Array.from({ length: k }, () => { const n = lengths[at++]!, r = new Row(new Uint8Array(b, low, n), new Uint8Array(b, high, n)); low += n; high += n; return r; }) }, json, new DataView(out, 28 + jsonLong, size), rounding);
  return out;
}
