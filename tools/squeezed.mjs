import { longer, shorter } from '../src/engine/squeeze.ts';
// What the build and test/perf/squeeze.test.ts ask of src/engine/squeeze.ts: how a model may be rounded, and whether it came out as it went in.
const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength), JSON_AT = 20;
export function read(b) { const w = view(b), long = w.getUint32(12, true); return { json: JSON.parse(new TextDecoder().decode(b.subarray(JSON_AT, JSON_AT + long))), bin: JSON_AT + long + 8 }; }
/** From the least to the most of a pair of floats. */
function range(b, json, i, bin) { const a = json.accessors[i], w = json.bufferViews[a.bufferView], v = view(b), at = bin + (w.byteOffset ?? 0) + (a.byteOffset ?? 0), step = w.byteStride ?? 8, lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (let n = 0; n < a.count; n++) for (let c = 0; c < 2; c++) { const x = v.getFloat32(at + n * step + c * 4, true); lo[c] = Math.min(lo[c], x); hi[c] = Math.max(hi[c], x); } return Math.max(hi[0] - lo[0], hi[1] - lo[1]); }
/** With how few bits, 8 to 14, each of these 16-bit numbers can be said: tools/pack.mjs makes them so. 0: all of them are needed. */
function bits(b, json, i, bin) {
  const a = json.accessors[i], w = json.bufferViews[a.bufferView], v = view(b), at = bin + (w.byteOffset ?? 0) + (a.byteOffset ?? 0), step = w.byteStride ?? 6;
  some: for (let k = 8; k < 15; k++) { for (let n = 0; n < a.count; n++) for (let c = 0; c < 3; c++) { const x = v.getInt16(at + n * step + c * 2, true); if (longer(shorter(x, k), k) !== x) continue some; } return k; }
  return 0;
}
/** By accessor: the picture's coordinates of stone in half millimetres, which stone it is and its glow in 1024 steps; places and normals in the bits they were made with: nothing is lost. */
export function roundingOf(b) {
  const { json, bin } = read(b), rounding = {};
  for (const m of json.meshes ?? []) for (const p of m.primitives) for (const [k, i] of Object.entries(p.attributes)) {
    if (/^TEXCOORD/.test(k) && json.accessors[i].componentType === 5126) { const { min, max } = json.accessors[i], wide = min && max ? Math.max(...max.map((x, c) => x - min[c])) : range(b, json, i, bin); rounding[i] = k === 'TEXCOORD_0' && wide < 7.9 ? 4096 : wide < 60 ? 1024 : 256; } // the second says which stone, up to 31, and how it glows; and a few pieces are very long, bundles of straw longest: from one corner to the next at most 65536 steps can be said
    if ((k === 'NORMAL' || k === 'POSITION') && json.accessors[i].componentType === 5122) { const n = bits(b, json, i, bin); if (n) rounding[i] = -n; }
  }
  return { rounding };
}
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, GET = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' };
/** Whether every number of `b` is that of `a`, but for what the rounding takes: at most half a step. */
export function alike(a, b, rounding) {
  const A = read(a), B = read(b), x = view(a), y = view(b); if (JSON.stringify(A.json) !== JSON.stringify(B.json)) return false;
  return A.json.accessors.every((c, n) => {
    if (c.bufferView === undefined) return true;
    const w = A.json.bufferViews[c.bufferView], wide = WIDE[c.type], size = SIZE[c.componentType], at = (w.byteOffset ?? 0) + (c.byteOffset ?? 0), step = w.byteStride ?? size * wide, r = rounding[n], slack = r > 0 && c.componentType === 5126 ? 0.501 / r : 0, get = GET[c.componentType];
    for (let i = 0; i < c.count; i++) for (let k = 0; k < wide; k++) { const o = at + i * step + k * size, p = x[get](A.bin + o, true), q = y[get](B.bin + o, true); if (!(Math.abs(p - q) <= slack) && !(Number.isNaN(p) && Number.isNaN(q))) return false; }
    return true;
  });
}
