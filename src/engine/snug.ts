import { BufferAttribute, Float16BufferAttribute, type BufferGeometry } from 'three/webgpu';

/**
 * A model of the kit as it lies on the graphics card: 36 bytes a corner in place of 56, or 28. Its files hold shares (occlusion, wear, soot, tone) in 8 bits, and a layer with
 * its dye and glow in numbers that a half float has exactly, so nothing is lost that was there; a normal keeps 16 bits, which no picture can tell from 32. What would lose something stays as it is. Furniture (`near`) has its places in half floats too. Call it last, when nobody writes into it any more.
 */
export function snug(g: BufferGeometry, near = false) {
  const n = g.getAttribute('normal'), c = g.getAttribute('color'), e = g.getAttribute('uv1'), u = g.getAttribute('uv');
  if (n && !(n.array instanceof Int16Array)) {
    const out = new Int16Array(n.count * 4);
    for (let i = 0; i < n.count; i++) for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, n.getComponent(i, k))) * 32767);
    g.setAttribute('normal', new BufferAttribute(out, 4, true));
  }
  if (c && !(c.array instanceof Uint8Array)) {
    const out = new Uint8Array(c.count * 4).fill(255); let fits = true;
    for (let i = 0; i < c.count; i++) for (let k = 0; k < c.itemSize; k++) { const x = c.getComponent(i, k) * 255, q = Math.round(x); if (Math.abs(x - q) > 0.01 || q < 0 || q > 255) fits = false; out[i * 4 + k] = q; }
    if (fits) g.setAttribute('color', new BufferAttribute(out, 4, true));
  }
  if (e && e.array instanceof Float32Array) { const out = new Float16BufferAttribute(e.array, e.itemSize), was = e.array; if (was.every((x, i) => out.array[i] === x)) g.setAttribute('uv1', out); }
  // A half float is near enough where nothing is two metres from its own middle: a millimetre at the far end, a hair where it is small.
  if (near) for (const [key, at, most] of [['uv', u, 4], ['position', g.getAttribute('position'), 2.8]] as const) if (at && at.array instanceof Float32Array && !at.array.some((x) => Math.abs(x) >= most)) {
    const each = key === 'uv' ? 2 : 4, out = new Float16BufferAttribute(new Float32Array(at.count * each), each);
    for (let i = 0; i < at.count; i++) { out.setXY(i, at.getX(i), at.getY(i)); if (each === 4) { out.setZ(i, at.getZ(i)); out.setW(i, 1); } }
    g.setAttribute(key, out);
  }
}
