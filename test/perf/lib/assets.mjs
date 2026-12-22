// Reads only the headers of GLB and KTX2 files: enough for triangles, bones, clips and texture memory.
import fs from 'node:fs';

/** The JSON part of a GLB, or an error that names what is wrong. */
export function readGlb(buf) {
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB file');
  if (buf.readUInt32LE(8) !== buf.length) throw new Error('cut short: the length in its header does not match');
  return JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
}
export const glb = (file) => readGlb(fs.readFileSync(file));

const COMPONENT = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const ITEMS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
export function meshInfo(j, mesh) {
  let triangles = 0, vertices = 0, bytes = 0, influences = 0;
  const attributes = new Set();
  for (const p of mesh.primitives) {
    const pos = j.accessors[p.attributes.POSITION], idx = p.indices === undefined ? null : j.accessors[p.indices];
    if ((p.mode ?? 4) === 4) triangles += (idx ?? pos).count / 3;
    vertices += pos.count;
    if (idx) bytes += idx.count * COMPONENT[idx.componentType];
    for (const a in p.attributes) { const c = j.accessors[p.attributes[a]]; attributes.add(a); bytes += c.count * Math.ceil((COMPONENT[c.componentType] * ITEMS[c.type]) / 4) * 4; if (a.startsWith('JOINTS_')) influences += 4; }
  }
  return { triangles, vertices, bytes, attributes, influences, primitives: mesh.primitives.length };
}

export function readKtx2(b) {
  if (b.length < 80 || b.toString('latin1', 1, 7) !== 'KTX 20') throw new Error('not a KTX2 file');
  const u = (o) => b.readUInt32LE(o);
  const t = { width: u(20), height: u(24), depth: u(28), layers: u(32), faces: u(36), levels: u(40), supercompression: u(44) };
  // Transcoded to BC7 or ASTC 4x4: one byte per pixel, a third more for the mip chain.
  const px = t.width * Math.max(1, t.height) * Math.max(1, t.layers) * Math.max(1, t.faces);
  t.gpuBytes = Math.round(px * (t.levels > 1 ? 4 / 3 : 1));
  return t;
}
export const ktx2 = (file) => readKtx2(fs.readFileSync(file));
