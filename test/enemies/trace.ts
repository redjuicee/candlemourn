/**
 * Looks at how the dead move, without a renderer: top-down strips of a scripted scene.
 *   node test/enemies/trace.ts <scene> [out.png] [seconds between pictures] [seconds in total]
 * Scenes are at the bottom. Dots are bodies (light: Mourner), the tick is where they face, the tail is the last
 * second of their path, and shapes on the floor are telegraphs filling up until they land.
 */
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { Ev } from '../../src/core/events.ts';
import { Brain, Corpse, Fighter, Health, Motion, Transform, Zone } from '../../src/game/components.ts';
import { ModelId } from '../../src/game/ids.ts';
import { inShape, spawnEnemy, wakePack } from '../../src/game/enemies/index.ts';
import { S } from '../../src/game/enemies/mind.ts';
import { spawnOsmer } from '../../src/game/enemies/osmer.ts';
import { arena, horde, type Puppet } from './util.ts';
import { fightBot } from './bot.ts';

const [scene = 'surround', out = '/tmp/trace.png', gap = '1', total = '12'] = process.argv.slice(2);

const PX = 14, VIEW = 26, W = PX * VIEW;
type Rgb = [number, number, number];
const COLOR: Record<number, Rgb> = { 0: [255, 240, 200], 1: [205, 150, 90], 2: [170, 95, 60], 3: [120, 170, 200], 4: [190, 110, 190], 5: [150, 150, 160], 6: [240, 200, 90] };

class Picture {
  w: number; h: number; d: Uint8Array;
  constructor(w: number, h: number) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 3).fill(14); }
  dot(x: number, y: number, c: Rgb, a = 1) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 3; for (let k = 0; k < 3; k++) this.d[i + k] = this.d[i + k]! * (1 - a) + c[k]! * a; }
  disc(x: number, y: number, r: number, c: Rgb, a = 1) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) this.dot(x + i, y + j, c, a); }
  line(x0: number, y0: number, x1: number, y1: number, c: Rgb, a = 1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1; for (let i = 0; i <= n; i++) this.dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c, a); }
  save(file: string) {
    const raw = Buffer.alloc((this.w * 3 + 1) * this.h);
    for (let y = 0; y < this.h; y++) Buffer.from(this.d.buffer, y * this.w * 3, this.w * 3).copy(raw, y * (this.w * 3 + 1) + 1);
    const crc = (b: Buffer) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
    const chunk = (t: string, b: Buffer) => { const o = Buffer.alloc(12 + b.length); o.writeUInt32BE(b.length, 0); o.write(t, 4); b.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + b.length)), 8 + b.length); return o; };
    const head = Buffer.alloc(13); head.writeUInt32BE(this.w, 0); head.writeUInt32BE(this.h, 4); head[8] = 8; head[9] = 2;
    writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  }
}

const a = arena(3), { g, p } = a;
interface Tel { e: number; kind: number; x: number; z: number; dx: number; dz: number; r: number; s: number; from: number; at: number }
let tels: Tel[] = [];
const trail = new Map<number, number[]>();
const SCENES: Record<string, () => (t: number) => void> = {
  surround() { horde(g, 24); return () => {}; },
  chase() { horde(g, 24); return (t) => { const w = t < 4 ? 0 : 3.2; Motion.vx[p] = Math.cos(t * 0.9) * w; Motion.vz[p] = Math.sin(t * 0.9) * w; }; },
  sixty() { horde(g, 60, 20, 9, 16); return () => {}; },
  hounds() { for (let i = 0; i < 5; i++) spawnEnemy(g, ModelId.Wickhound, 12 + i * 3, 8, 0, 1, 'wander', 1); g.ps.lanternRadius = 7; return (t) => { Transform.rot[p] = t * 0.5; }; },
  chandlers() { for (let i = 0; i < 3; i++) spawnEnemy(g, ModelId.Chandler, 14 + i * 5, 10, 0, 1, 'idle', 1); return (t) => { Motion.vx[p] = Math.sin(t * 0.8) * 3; Motion.vz[p] = t > 6 && t < 9 ? -4 : 0; }; },
  tollman() { spawnEnemy(g, ModelId.Tollman, 20, 12, 0, 1, 'idle', 1); horde(g, 10, 20, 9, 8); return (t) => { Motion.vx[p] = Math.sin(t * 0.7) * 2; }; },
  osmer() { spawnOsmer(g, 20, 12); return fightBot(a as Puppet, { dps: 45, reaction: 0.25 }); },
  /** Osmer's last phase, from its first flurry on. */
  osmer3() { const b = spawnOsmer(g, 20, 12), f = fightBot(a as Puppet, { dps: 45, reaction: 0.25 }); while (g.level.bossPhase < 3) { f(); a.sim.step(1 / 60); Health.hp[b] = Math.min(Health.hp[b]!, 700); } for (let i = 0; i < 150; i++) { f(); a.sim.step(1 / 60); } while (a.events.next()); return f; },
  sleep() { const k: ('idle' | 'wander' | 'lying' | 'work')[] = ['idle', 'wander', 'lying', 'work']; Transform.x[p] = 35; Transform.z[p] = 35; for (let i = 0; i < 12; i++) spawnEnemy(g, 1 + (i % 5), 26 + (i % 4) * 3, 26 + Math.floor(i / 4) * 3, i, i % 3, k[i % 4]!, 1); return (t) => { if (t > 5) { Motion.vx[p] = -2; Motion.vz[p] = -2; } if (t > 7) Motion.vx[p] = Motion.vz[p] = 0; }; },
};
const drive = SCENES[scene]!();
if (scene !== 'sleep') wakePack(g, 1, 20, 14);
const every = Number(gap), T = Number(total), shots = Math.floor(T / every), cols = 4, rows = Math.ceil(shots / cols);
const pic = new Picture(cols * (W + 4), rows * (W + 4));
const osmer = scene.startsWith('osmer');
let n = 0;
for (let i = 1; i <= T * 60; i++) {
  drive(g.time);
  a.sim.step(1 / 60);
  while (a.events.next()) {
    const k = a.events.i, ev = g.events;
    if (ev.type[k] === Ev.Telegraph) tels.push({ e: ev.a[k]!, kind: ev.c[k]!, x: ev.x[k]!, z: ev.z[k]!, dx: ev.dx[k]!, dz: ev.dz[k]!, r: ev.v[k]!, s: ev.y[k]!, from: g.time, at: g.time + ev.w[k]! });
    if (ev.type[k] === Ev.TelegraphEnd) tels = tels.filter((t) => t.e !== ev.a[k]);
  }
  tels = tels.filter((t) => t.at > g.time);
  const q = g.world.query(Fighter, Transform);
  if (i % 4 === 0) for (let j = 0; j < q.count; j++) { const e = q.ids[j]!, t = trail.get(e) ?? []; t.push(Transform.x[e]!, Transform.z[e]!); if (t.length > 30) t.splice(0, 2); trail.set(e, t); }
  if (i % Math.round(every * 60) !== 0 || n >= shots) continue;
  const ox = (n % cols) * (W + 4), oy = Math.floor(n / cols) * (W + 4), cx = (osmer ? 20 : Transform.x[p]!) - VIEW / 2, cz = (osmer ? 20 : Transform.z[p]!) - VIEW / 2;
  n++;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < W;
  const X = (x: number) => (x - cx) * PX, Z = (z: number) => (z - cz) * PX;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const wx = cx + x / PX, wz = cz + y / PX, d = Math.hypot(wx - Transform.x[p]!, wz - Transform.z[p]!);
    let v = wx < 1 || wz < 1 || wx > 39 || wz > 39 ? 6 : d < g.ps.lanternRadius ? 46 : 26;
    if ((Math.floor(wx) + Math.floor(wz)) % 2) v += 2;
    pic.dot(ox + x, oy + y, [v, v, v + 4]);
    for (const t of tels) if (inShape(t.kind, t.x, t.z, t.dx, t.dz, t.r, t.s, wx, wz)) pic.dot(ox + x, oy + y, [200, 40, 30], 0.15 + (0.4 * (g.time - t.from)) / (t.at - t.from));
  }
  const zones = g.world.query(Zone, Transform);
  for (let j = 0; j < zones.count; j++) { const e = zones.ids[j]!; if (inside(X(Transform.x[e]!), Z(Transform.z[e]!))) pic.disc(ox + X(Transform.x[e]!), oy + Z(Transform.z[e]!), Math.round(Zone.radius[e]! * PX), [230, 120, 30], 0.35); }
  for (const l of g.level.arenaLamps) if (osmer) pic.disc(ox + X(l.x), oy + Z(l.z), 6, l.lit ? [255, 200, 90] : [70, 70, 90]);
  for (let j = 0; j < q.count; j++) {
    const e = q.ids[j]!, x = X(Transform.x[e]!), z = Z(Transform.z[e]!), dead = g.world.has(e, Corpse), t = trail.get(e) ?? [];
    if (!inside(x, z)) continue;
    const c: Rgb = dead ? [60, 50, 50] : COLOR[Brain.kind[e] || (e === p ? 0 : 6)]!, st = Brain.state[e]!;
    for (let k = 2; k < t.length; k += 2) if (inside(X(t[k]!), Z(t[k + 1]!)) && inside(X(t[k - 2]!), Z(t[k - 1]!))) pic.line(ox + X(t[k - 2]!), oy + Z(t[k - 1]!), ox + X(t[k]!), oy + Z(t[k + 1]!), c, 0.45);
    const r = Math.round(Motion.radius[e]! * PX);
    pic.disc(ox + x, oy + z, r, c);
    if (Brain.token[e]) pic.disc(ox + x, oy + z, 2, [255, 40, 40]);
    else if (st < S.Alert && e !== p && Brain.kind[e]) pic.disc(ox + x, oy + z, 2, [0, 0, 0]);
    pic.line(ox + x, oy + z, ox + x + Math.sin(Transform.rot[e]!) * (r + 5), oy + z + Math.cos(Transform.rot[e]!) * (r + 5), [255, 255, 255]);
  }
}
pic.save(out);
const b = g.world.deref(g.level.boss);
console.log(`${out}: ${shots} pictures, ${every} s apart, left to right`, b >= 0 ? `Osmer ${Math.round(Health.hp[b]!)} phase ${g.level.bossPhase} ${g.level.state}, Mourner ${Math.round(Health.hp[p]!)}` : '');
