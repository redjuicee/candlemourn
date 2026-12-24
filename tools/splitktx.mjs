// Takes the finest level out of a KTX2 texture array (UASTC, zstd) into a file of its own, so that a night can begin with the
// others and get it a moment later (src/engine/surfaces.ts): tex/normal.ktx2 stays, 256 across, and tex/normal_fine.ktx2 has the 512.
//   node tools/splitktx.mjs public/assets/tex/normal.ktx2 [...]      tools/art/textures.py does it after encoding
import fs from 'node:fs';
const HEAD = 80;
/** The same file with only the levels `from` to `to`. */
export function levels(b, from, to) {
  const u32 = (o) => b.readUInt32LE(o), n = u32(40), [dfdAt, dfdLen, kvdAt, kvdLen] = [48, 52, 56, 60].map(u32);
  if (b.toString('latin1', 1, 7) !== 'KTX 20' || u32(44) !== 2) throw new Error('not a KTX2 file packed with zstd');
  const index = Array.from({ length: n }, (_, i) => [0, 8, 16].map((o) => Number(b.readBigUInt64LE(HEAD + i * 24 + o)))).slice(from, to), dfd = b.subarray(dfdAt, dfdAt + dfdLen), kvd = b.subarray(kvdAt, kvdAt + kvdLen);
  const head = Buffer.from(b.subarray(0, HEAD)), table = Buffer.alloc(index.length * 24), at = HEAD + table.length;
  head.writeUInt32LE(u32(20) >> from, 20); head.writeUInt32LE(u32(24) >> from, 24); head.writeUInt32LE(index.length, 40);
  head.writeUInt32LE(at, 48); head.writeUInt32LE(at + dfdLen, 56);
  const body = []; let o = at + dfdLen + kvdLen;
  // The smallest first, as the format wants it.
  for (let i = index.length - 1; i >= 0; i--) { const [from0, len, whole] = index[i]; table.writeBigUInt64LE(BigInt(o), i * 24); table.writeBigUInt64LE(BigInt(len), i * 24 + 8); table.writeBigUInt64LE(BigInt(whole), i * 24 + 16); body.push(b.subarray(from0, from0 + len)); o += len; }
  return Buffer.concat([head, table, dfd, kvd, ...body]);
}
const any = process.argv.includes('--any'); // whatever its size: the pictures of a body (tools/art/hi/slim.py)
for (const f of process.argv.slice(2).filter((x) => !x.startsWith('--'))) {
  const b = fs.readFileSync(f), n = b.readUInt32LE(40);
  if (!any && b.readUInt32LE(20) !== 512) { console.log(`${f}: ${b.readUInt32LE(20)} across, left alone`); continue; }
  const fine = levels(b, 0, 1), rest = levels(b, 1, n);
  fs.writeFileSync(f.replace('.ktx2', '_fine.ktx2'), fine); fs.writeFileSync(f, rest);
  console.log(`${f}: ${(b.length / 1024).toFixed(0)} KB, now ${(rest.length / 1024).toFixed(0)} and ${(fine.length / 1024).toFixed(0)} later`);
}
