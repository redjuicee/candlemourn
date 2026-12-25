// Takes the finest level out of a KTX2 texture into a file of its own, so that a night can begin with the
// others and get it a moment later (src/engine/surfaces.ts, src/engine/finer.ts): tex/normal.ktx2 stays, 256 across, and tex/normal_fine.ktx2 has the 512.
//   node tools/splitktx.mjs public/assets/tex/normal.ktx2 [...]      tools/art/textures.py does it after encoding
//   node tools/splitktx.mjs --any [--as mid] FILE ...                whatever its size; the level goes into <name>_mid.ktx2
// Both packings: UASTC with zstd, where every level stands by itself, and ETC1S, whose levels share a list of colours and patterns: that goes into both files.
// What is taken apart only for the page (engine/files.ts, APART) is done when the game is built (vite.config.ts): the pictures in the repository stay whole.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const HEAD = 80, up8 = (n) => (n + 7) & ~7;
/** The same file with only the levels `from` to `to`. */
export function levels(b, from, to) {
  const u32 = (o) => b.readUInt32LE(o), n = u32(40), [dfdAt, dfdLen, kvdAt, kvdLen] = [48, 52, 56, 60].map(u32), packed = u32(44), many = Math.max(1, u32(32)) * Math.max(1, u32(36));
  if (b.toString('latin1', 1, 7) !== 'KTX 20' || (packed !== 2 && packed !== 1)) throw new Error('not a KTX2 file packed with zstd or as ETC1S');
  const index = Array.from({ length: n }, (_, i) => [0, 8, 16].map((o) => Number(b.readBigUInt64LE(HEAD + i * 24 + o)))).slice(from, to), dfd = b.subarray(dfdAt, dfdAt + dfdLen), kvd = b.subarray(kvdAt, kvdAt + kvdLen);
  const head = Buffer.from(b.subarray(0, HEAD)), table = Buffer.alloc(index.length * 24), at = HEAD + table.length;
  head.writeUInt32LE(Math.max(1, u32(20) >> from), 20); head.writeUInt32LE(Math.max(1, u32(24) >> from), 24); head.writeUInt32LE(index.length, 40);
  head.writeUInt32LE(at, 48); if (kvdLen) head.writeUInt32LE(at + dfdLen, 56);
  const front = [dfd, kvd]; let o = at + dfdLen + kvdLen;
  if (packed === 1) {
    // What all levels share: a head, a line for each picture of each level, then the lists. Only the lines of the levels that stay are kept.
    const gAt = Number(b.readBigUInt64LE(64)), g = b.subarray(gAt, gAt + Number(b.readBigUInt64LE(72)));
    const mine = Buffer.concat([g.subarray(0, 20), g.subarray(20 + 20 * many * from, 20 + 20 * many * to), g.subarray(20 + 20 * many * n)]), pad = up8(o) - o;
    front.push(Buffer.alloc(pad)); o += pad; head.writeBigUInt64LE(BigInt(o), 64); head.writeBigUInt64LE(BigInt(mine.length), 72); front.push(mine); o += mine.length;
  }
  const body = [];
  // The smallest first, as the format wants it.
  for (let i = index.length - 1; i >= 0; i--) { const [from0, len, whole] = index[i]; table.writeBigUInt64LE(BigInt(o), i * 24); table.writeBigUInt64LE(BigInt(len), i * 24 + 8); table.writeBigUInt64LE(BigInt(whole), i * 24 + 16); body.push(b.subarray(from0, from0 + len)); o += len; }
  return Buffer.concat([head, table, ...front, ...body]);
}
/** In two: all but the finest level, and the finest alone. */
export const inTwo = (b) => [levels(b, 1, b.readUInt32LE(40)), levels(b, 0, 1)];
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), any = args.includes('--any'), as = args.includes('--as') ? args[args.indexOf('--as') + 1] : 'fine';
  for (const f of args.filter((x, i) => !x.startsWith('--') && args[i - 1] !== '--as')) {
    const b = fs.readFileSync(f);
    if (!any && b.readUInt32LE(20) !== 512) { console.log(`${f}: ${b.readUInt32LE(20)} across, left alone`); continue; }
    const [rest, fine] = inTwo(b);
    fs.writeFileSync(f.replace('.ktx2', `_${as}.ktx2`), fine); fs.writeFileSync(f, rest);
    console.log(`${f}: ${(b.length / 1024).toFixed(0)} KB, now ${(rest.length / 1024).toFixed(0)} and ${(fine.length / 1024).toFixed(0)} later`);
  }
}
