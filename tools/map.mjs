// Draws levels as seen from straight above. node tools/map.mjs <out dir> <seed> [seed...]
// White edges: full walls. Grey edges: low walls. Yellow: light, by reach. Red: the dead (pale red: called by a lamp). Blue: holes in the roof.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { generate } from '../src/world/gen.ts';
import { SOLID } from '../src/world/kit.ts';

const S = 12, [out = 'maps', ...seeds] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
for (const s of seeds.length ? seeds : ['1']) {
  const d = generate(+s), W = d.w * S, H = d.h * S, px = new Float32Array(W * H * 3);
  const mix = (x, y, c, a) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; for (let k = 0; k < 3; k++) px[i + k] = px[i + k] * (1 - a) + c[k] * a; };
  const box = (cx, cz, hx, hz, r, c, a = 1) => { const R = Math.hypot(hx, hz) * S + 1, co = Math.cos(r), si = Math.sin(r); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const u = (x * co - y * si) / S, v = (x * si + y * co) / S; if (Math.abs(u) <= hx && Math.abs(v) <= hz) mix(cx * S + x, cz * S + y, c, a); } };
  const disc = (cx, cz, r, c, a = 1) => { const R = r * S; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R) mix(cx * S + x, cz * S + y, c, a); };
  const place = { stair: [70, 66, 62], well: [58, 66, 78], pouring: [84, 62, 44], belfry: [48, 50, 58], names: [70, 72, 74], ninth: [56, 50, 62], keeping: [84, 58, 54], house: [120, 90, 56] };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = Math.floor(y / S) * d.w + Math.floor(x / S), t = d.tile[c];
    mix(x, y, t === 1 ? place[d.rooms[d.roomOf[c] - 1].place] : t === 3 ? [120, 50, 40] : t === 2 ? (d.opaque[c] ? [22, 22, 24] : [32, 32, 36]) : [8, 8, 10], 1);
  }
  for (const l of d.lights) { const R = l.radius * S; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = 1 - Math.hypot(x, y) / R; if (q <= 0) continue; const X = l.x * S + x, Y = l.z * S + y, c = Math.floor(Y / S) * d.w + Math.floor(X / S); if (d.tile[c] === 1) mix(X, Y, [l.r * 255, l.g * 255, l.b * 255], q * q * 0.6 * (l.kind === 'lamp' ? 0.3 : 1)); } }
  for (const h of d.skyHoles) box(h.x, h.z, h.w / 2, h.d / 2, h.rot, [130, 170, 255], 0.28);
  const P = d.pieces;
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]], x = P.x[i], z = P.z[i], r = P.rot[i], k = P.scale[i], fx = Math.sin(r), fz = Math.cos(r);
    if (n.startsWith('floor_')) { if (n === 'floor_b') box(x, z, 0.97 * k, k < 1 ? 0.42 : 0.97, r, [255, 255, 255], k < 1 ? 0.2 + P.y[i] * 0.4 : 0.05); if (n === 'floor_c') box(x, z, 0.9 * k, 0.9 * k, r, [0, 0, 0], 0.16); if (n === 'floor_grate') box(x, z, 0.9, 0.9, r, [0, 0, 0], 0.7); }
    else if (n.startsWith('wall_') && n !== 'wall_torch') box(x - fx * 0.25, z - fz * 0.25, 0.98, 0.22, r, n === 'wall_low' ? [110, 110, 116] : n === 'wall_arch' ? [255, 235, 190] : n === 'wall_niches' ? [190, 210, 220] : [215, 215, 220]);
    else if (n === 'corner') box(x, z, 0.35, 0.35, r, [240, 240, 240]); else if (n === 'corner_low') box(x, z, 0.35, 0.35, r, [120, 120, 126]);
    else if (n === 'arch') { box(x - fx * 0.25 + fz * 2.2, z - fz * 0.25 - fx * 2.2, 0.3, 0.4, r, [255, 200, 90]); box(x - fx * 0.25 - fz * 2.2, z - fz * 0.25 + fx * 2.2, 0.3, 0.4, r, [255, 200, 90]); }
    else if (n === 'gate') box(x - fx * 0.3, z - fz * 0.3, 2, 0.1, r, [255, 90, 60]);
    else if (n === 'stairs') for (let j = 0; j < 8; j++) box(x + fx * (j * 0.5 - 1.75), z + fz * (j * 0.5 - 1.75), 1.9, 0.2, r, [150 - j * 12, 160 - j * 12, 190 - j * 12]);
    else if (n.startsWith('candle')) disc(x, z, 0.22 * k + 0.08, P.lit[i] ? [255, 200, 80] : [120, 120, 110]);
    else if (n === 'wall_torch') disc(x + fx * 0.2, z + fz * 0.2, 0.25, [255, 140, 30]);
    else if (n === 'vigil_lamp') disc(x, z, 0.6, [255, 240, 120]);
    else if (n === 'pillar') disc(x, z, 0.5, [235, 235, 235]); else if (n === 'pillar_broken') disc(x, z, 0.5, [140, 140, 140]);
    else if (n === 'great_candle') disc(x, z, 1.5, [255, 210, 130]);
    else if (SOLID[n]) { const [hx, hz] = SOLID[n], c = n.startsWith('chest') ? [255, 220, 0] : n.startsWith('sarc') ? [170, 175, 185] : n === 'vat' ? [255, 120, 30] : n.startsWith('rubble') ? [100, 95, 90] : n === 'bell_fallen' ? [150, 130, 70] : [150, 105, 65]; if (hz) box(x, z, hx * k, hz * k, r, c); else disc(x, z, hx * k, c); }
    else if (n === 'drip_a' || n === 'drip_b') box(x + fx * 0.1, z + fz * 0.1, 0.4, 0.1, r, [230, 215, 170]);
    else disc(x, z, 0.2, n === 'shoes' ? [255, 0, 255] : [130, 120, 110]);
  }
  for (const p of d.spawns) { const wave = d.packs[p.pack].wave >= 0, later = d.packs[p.pack].minLamps > 0, r = [0.3, 0.4, 0.4, 0.4, 0.42, 1][p.model], c = wave ? [200, 120, 130] : later ? [200, 80, 160] : p.model === 3 ? [255, 60, 0] : p.model === 4 ? [255, 0, 120] : [230, 30, 30]; disc(p.x, p.z, r, c, wave ? 0.75 : 1); box(p.x + Math.sin(p.rot) * r, p.z + Math.cos(p.rot) * r, 0.08, 0.16, p.rot, [255, 255, 255]); }
  for (const p of d.inscriptions) box(p.x, p.z, 0.15, 0.15, 0.78, [90, 255, 200]);
  disc(d.start.x, d.start.z, 0.5, [80, 255, 80]); disc(d.boss.x, d.boss.z, 1.3, [255, 0, 0], 0.7); disc(d.chrism.x, d.chrism.z, 0.3, [80, 255, 255]);
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W * 3; x++) raw[y * (W * 3 + 1) + 1 + x] = Math.min(255, px[y * W * 3 + x]);
  const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(data.length); b.copy(o, 4); let c = ~0; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); o.writeUInt32BE(~c >>> 0, b.length + 4); return o; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W); ihdr.writeUInt32BE(H, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  writeFileSync(`${out}/seed-${s}.png`, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  console.log(`seed ${s}: ${d.w} x ${d.h} m, ${P.count} pieces, ${d.lights.length} lights, ${d.spawns.length} dead in ${d.packs.length} packs, ${d.chests.length} chests`);
}
