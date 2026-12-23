/**
 * Where tonight's happenings are, and which (docs/NIGHTS.md, 9). Worked out once, before the first step she takes: the same for the same
 * abbey and night, so that closing the page changes nothing. Always aside from the way anybody walks from the first stair to the lamps.
 *
 *   tonights(cls, night, letters)   the ids on tonight's list, one or two
 *   layOut(g, list)                 where the things of each of them stand
 */
import { Rng } from '../core/math.ts';
import type { DungeonData } from '../world/types.ts';
import { turnOf } from './almanack.ts';
import { choiceX, choiceZ, HAPPEN as H, Happen, HOPS, hopX, hopZ, LETTERS, NIGHTS_ROUND, OWN, OWN_EVERY, RARE, RARE_FROM, RARE_ROUND, RARE_TWO, TURNS } from './data/happenings.ts';
import type { Game } from './game.ts';
import { roleOf, type Place } from './ids.ts';
import { INSCRIPTIONS } from './text.ts';
import { RIDDLES } from './words/happenings.ts';
import { Tile } from '../world/types.ts';

/** Four nights' worth of all eight, in an order of their own for each class. Every second round brings first what gave way to a letter in the one before. */
function round(cls: number, n: number): number[] {
  const pair = n >> 1, rng = new Rng((Math.imul(pair + 1, 0x9e3779b1) ^ Math.imul(cls + 1, 0x85ebca6b)) >>> 0), all = Array.from({ length: TURNS }, (_, i) => i);
  for (let i = TURNS - 1; i > 0; i--) { const j = rng.int(0, i + 1), q = all[i]!; all[i] = all[j]!; all[j] = q; }
  // What was there on the last night of the round before waits a night.
  if (n > 1) {
    const was = round(cls, pair * 2 - 1).slice(TURNS - 2);
    for (let k = 0; k < 2; k++) if (was.includes(all[k]!)) for (let j = 2; j < TURNS; j++) if (!was.includes(all[j]!)) { const q = all[k]!; all[k] = all[j]!; all[j] = q; break; }
  }
  return n % 2 ? AFTER.map((i) => all[i]!) : all;
}
const AFTER = [3, 0, 4, 1, 7, 5, 2, 6] as const;
/** The first night has none. Never the same on two nights running, and all of them within two rounds. Every other night a letter comes instead of the second, while there are any. */
export function tonights(cls: number, night: number, letters: number): number[] {
  if (night < 2) return [];
  const all = round(cls, Math.floor((night - 2) / NIGHTS_ROUND)), i = (night - 2) % NIGHTS_ROUND;
  return [all[i * 2]!, i % 2 === 1 && letters < LETTERS ? Happen.letter : all[i * 2 + 1]!];
}

/** What belongs to this place alone, from the third night on and every third night. Goes after the two of `tonights`. */
export const ownTonight = (cls: number, night: number, area: number): number[] => (night >= 3 && (night + cls) % OWN_EVERY === 0 && OWN[area] !== undefined ? [OWN[area]!] : []);

/** Which of the four bigger ones tonight has: none on about every second night, now and then two. Each of them once in eight nights. */
export function rareTonight(cls: number, night: number): number[] {
  if (night < RARE_FROM) return [];
  const n = night - RARE_FROM, rng = new Rng((Math.imul(Math.floor(n / RARE_ROUND) + 1, 0x7f4a7c15) ^ Math.imul(cls + 1, 0x94d049bb)) >>> 0), all = RARE.slice();
  for (let i = all.length - 1; i > 0; i--) { const j = rng.int(0, i + 1), q = all[i]!; all[i] = all[j]!; all[j] = q; }
  const out: number[] = [];
  for (let k = 0; k < all.length; k++) {
    const on = k * 2 + rng.int(0, 2), also = rng.chance(RARE_TWO);
    if (on === n % RARE_ROUND) { out.push(all[k]!); if (also) out.push(all[(k + 2) % all.length]!); }
  }
  return out;
}

/** One thing of a happening: `slot` its place on tonight's list, `part` which of its things. */
export interface Lay { of: number; slot: number; part: number; x: number; z: number; rot: number; place: Place }
/** The stones: index into RIDDLES, the three names as they stand, and which of them is right. */
export interface Asked { riddle: number; names: string[]; right: number }

interface Spot { x: number; z: number; place: Place }
const DX = [1, -1, 0, 0], DZ = [0, 0, 1, -1];

class Ground {
  readonly d: DungeonData; readonly g: Game;
  /** Every place aside from the way where somebody could stand, in all three halls and where the ways part. */
  readonly spots: Spot[] = [];
  private readonly from: Int32Array; private readonly far: Int32Array;
  constructor(g: Game) {
    this.g = g; const d = (this.d = g.dungeon), n = d.w * d.h;
    this.from = new Int32Array(n); this.far = new Int32Array(n);
    this.flood(d.start.x, d.start.z);
    // The way to each lamp, and from there to the last stair: it leads through the same rooms.
    const way = new Set<number>(), last = d.gates.find((q) => q.lamps > 0) ?? d.gates[0];
    for (const l of [...d.lamps, ...(last ? [last] : [])]) for (let c = this.cell(l.x, l.z); c >= 0; c = this.from[c]!) way.add(c);
    const near = new Int32Array(n).fill(99), line = [...way];
    for (const c of line) near[c] = 0;
    for (let i = 0; i < line.length; i++) { const c = line[i]!; if (near[c]! >= H.aside + 1) continue; for (let k = 0; k < 4; k++) { const q = c + DX[k]! + DZ[k]! * d.w; if (near[q] === 99) { near[q] = near[c]! + 1; line.push(q); } } }
    for (let c = 0; c < n; c++) {
      if (d.tile[c] !== Tile.Floor || d.blocked[c] || near[c]! < H.aside || this.far[c]! < 0 || (d.corn && d.corn[c]! > 0)) continue;
      const room = d.rooms[d.roomOf[c]! - 1], role = room && roleOf(room.place);
      if (role !== 'hall' && role !== 'hub') continue;
      // A room that is only there tonight has something of its own to do in it.
      if (d.extras?.some((e) => e.room === room!.id)) continue; // alloc-ok: once, when a night is laid out
      const x = (c % d.w) + 0.5, z = Math.floor(c / d.w) + 0.5;
      if (this.close(d.lamps, x, z, H.lamp) || this.close(d.chests, x, z, 3) || this.close(d.inscriptions, x, z, 1.8) || this.close(d.gates, x, z, 4) || (d.home && this.close(d.home.doors, x, z, 4)) || (d.scarecrows && this.close(d.scarecrows, x, z, 1.6))) continue;
      this.spots.push({ x, z, place: room!.place });
    }
  }
  private close(all: readonly { x: number; z: number }[], x: number, z: number, r: number) { return all.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r); }
  /** The free cell nearest to a point: lamps and gates stand on something. */
  cell(x: number, z: number): number {
    const { w, h } = this.d; let best = -1, least = 1e9;
    for (let cz = Math.max(1, Math.floor(z) - 3); cz <= Math.min(h - 2, Math.floor(z) + 3); cz++) for (let cx = Math.max(1, Math.floor(x) - 3); cx <= Math.min(w - 2, Math.floor(x) + 3); cx++) {
      const c = cz * w + cx, d2 = (cx + 0.5 - x) ** 2 + (cz + 0.5 - z) ** 2;
      if (d2 < least && this.walkable(c) && (this.far[c]! >= 0 || this.far[c] === undefined)) { least = d2; best = c; }
    }
    return best;
  }
  private walkable(c: number) { const t = this.d.tile[c]; return t === Tile.Gate || (t === Tile.Floor && !this.d.blocked[c]); }
  /** Steps on foot from a point to everywhere. */
  flood(x: number, z: number) {
    const { w } = this.d, first = Math.floor(z) * w + Math.floor(x), line = [first];
    this.far.fill(-1); this.from.fill(-1); this.far[first] = 0;
    for (let i = 0; i < line.length; i++) { const c = line[i]!; for (let k = 0; k < 4; k++) { const q = c + DX[k]! + DZ[k]! * w; if (q < 0 || q >= this.far.length || this.far[q]! >= 0 || !this.walkable(q)) continue; this.far[q] = this.far[c]! + 1; this.from[q] = c; line.push(q); } }
  }
  /** Metres on foot, about, from where the last flood began. */
  steps(p: { x: number; z: number }) { const n = this.far[Math.floor(p.z) * this.d.w + Math.floor(p.x)]!; return n < 0 ? Infinity : n * 0.85; }
}

/** All of tonight's, in the order of the list. One that there is no room for is left out. */
export function layOut(g: Game, list: readonly number[]): { lays: Lay[]; asked: Asked | null } {
  const lays: Lay[] = []; let asked: Asked | null = null;
  if (list.length === 0 || !g.dungeon.packs || !g.dungeon.home) return { lays, asked };
  const ground = new Ground(g), { nav } = g, d = g.dungeon;
  const dark = (x: number, z: number) => d.lamps.every((l) => (l.x - x) ** 2 + (l.z - z) ** 2 > 23);
  const clear = (s: Spot) => !lays.some((l) => (l.x - s.x) ** 2 + (l.z - s.z) ** 2 < H.apart * H.apart);
  list.forEach((of, slot) => {
    if (of < 0) return;
    const rng = new Rng((d.seed ^ Math.imul(turnOf(g), 0x2545f491) ^ Math.imul(of + 1, 0x9e3779b1)) >>> 0);
    const find = (r: number, ok: (s: Spot) => boolean = () => true): Spot | null => {
      const all = ground.spots.filter((s) => nav.free(s.x, s.z, r) && clear(s) && ok(s));
      return all.length ? all[rng.int(0, all.length)]! : null;
    };
    const hall = (s: Spot) => roleOf(s.place) === 'hall';
    const put = (part: number, s: Spot, rot = rng.range(-0.6, 0.6) + Math.PI / 4) => { lays.push({ of, slot, part, x: s.x, z: s.z, rot, place: s.place }); };
    if (of === Happen.boot || of === Happen.dog) {
      const N = of === Happen.boot ? H.boot : H.dog;
      // Not every place has another far enough from it on the other side of a door.
      for (let tries = 0; tries < 12; tries++) {
        const a = find(0.9, hall); if (!a) return;
        ground.flood(a.x, a.z);
        const b = find(0.8, (s) => s.place !== a.place && ground.steps(s) > N.from && ground.steps(s) < N.to);
        if (b) { put(0, a); put(1, b); return; }
      }
    } else if (of === Happen.eel) {
      // From somewhere dry to the water that stays longest, if there is a way on foot that is long enough.
      const wet = (s: Spot) => d.water?.[Math.floor(s.z) * d.w + Math.floor(s.x)] ?? 0;
      for (let tries = 0; tries < 12; tries++) {
        const a = find(0.9, (s) => hall(s) && wet(s) === 0); if (!a) return;
        ground.flood(a.x, a.z);
        const far = (s: Spot) => ground.steps(s) > H.eel.from && ground.steps(s) < H.eel.to, b = find(0.8, (s) => wet(s) >= 4 && far(s)) ?? find(0.8, (s) => wet(s) > 0 && far(s));
        if (b) { put(0, a); put(1, b); return; }
      }
    } else if (of === Happen.hiding) {
      for (let tries = 0; tries < 20; tries++) {
        const a = find(0.9, hall); if (!a) return;
        const some = [a];
        while (some.length <= H.hiding.many) {
          const b = find(0.8, (s) => { const m = Math.hypot(s.x - a.x, s.z - a.z); return s.place === a.place && m > H.hiding.from && m < H.hiding.to && some.every((q) => (q.x - s.x) ** 2 + (q.z - s.z) ** 2 > H.apart * H.apart); });
          if (!b) break; some.push(b);
        }
        if (some.length > H.hiding.many) { some.forEach((s, part) => put(part, s)); return; }
      }
    } else if (of === Happen.hopscotch) {
      // Ten squares on one floor with nothing standing on any of them, and a way straight through.
      const same = (s: Spot, x: number, z: number) => { const r = d.roomOf[Math.floor(z) * d.w + Math.floor(x)]!; return r > 0 && d.rooms[r - 1]!.place === s.place; };
      const fits = (s: Spot, rot: number) => HOPS.every((_, k) => { const x = hopX(k, s.x, rot), z = hopZ(k, s.z, rot); return same(s, x, z) && nav.free(x, z, 0.5) && nav.lineClear(s.x, s.z, x, z, 0.4); }) && !d.lamps.some((l) => HOPS.some((_, k) => (hopX(k, s.x, rot) - l.x) ** 2 + (hopZ(k, s.z, rot) - l.z) ** 2 < 9));
      const ways = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2), s = find(0.6, (q) => hall(q) && ways.some((w) => fits(q, w))) ?? find(0.6, (q) => ways.some((w) => fits(q, w)));
      if (s) { const rot = ways.find((w) => fits(s, w))!; put(0, s, rot); put(1, { x: hopX(1, s.x, rot), z: hopZ(1, s.z, rot), place: s.place }, rot); }
    } else if (of === Happen.hat) {
      // From one place to the next straight over the snow, and the first of them in sight of him.
      const H4 = H.hat, off = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
      for (let tries = 0; tries < 60; tries++) {
        const a = find(1, tries < 40 ? hall : undefined); if (!a) return;
        const some = [a];
        while (some.length < 2 + H4.runs) {
          const q = some[some.length - 1]!, lone = some.length === 1;
          const b = find(0.7, (s) => { const m = off(s, q); return m > (lone ? H4.first : H4.from) && m < (lone ? H4.last : H4.to) && some.every((o) => off(o, s) > 4) && nav.lineClear(q.x, q.z, s.x, s.z, 0.45); });
          if (!b) break; some.push(b);
        }
        if (some.length === 2 + H4.runs) { some.forEach((s, part) => put(part, s, part ? undefined : Math.PI / 4)); return; }
      }
    } else if (of === Happen.breath) {
      for (let tries = 0; tries < 40; tries++) {
        const a = find(0.7, hall); if (!a) return;
        const b = find(0.7, (s) => { const m = Math.hypot(s.x - a.x, s.z - a.z); return s.place === a.place && m > H.breath.from && m < H.breath.to && nav.lineClear(a.x, a.z, s.x, s.z, 0.45); });
        if (b) { put(0, a); put(1, b); return; }
      }
    } else if (of === Happen.stones) {
      const here = (p: Place, id: string) => d.inscriptions.some((q) => q.place === p && INSCRIPTIONS[q.place][q.index]?.id === id);
      const could = RIDDLES.map((_, i) => i).filter((i) => RIDDLES[i]!.area === (d.area ?? 0) && d.rooms.some((m) => here(m.place, RIDDLES[i]!.by)));
      for (let i = could.length - 1; i > 0; i--) { const j = rng.int(0, i + 1), q = could[i]!; could[i] = could[j]!; could[j] = q; }
      for (const i of could) {
        // Three in a row, across the picture, so that all of them can be read.
        const R = RIDDLES[i]!, k = H.stones.apart * Math.SQRT1_2, s = find(0.6, (q) => here(q.place, R.by) && nav.free(q.x + k, q.z - k, 0.6) && nav.free(q.x - k, q.z + k, 0.6) && nav.lineClear(q.x + k, q.z - k, q.x - k, q.z + k, 0.4));
        if (!s) continue;
        const wrong = R.wrong.slice(); const first = wrong.splice(rng.int(0, wrong.length), 1)[0]!, right = rng.int(0, 3), names = [first, wrong[rng.int(0, wrong.length)]!]; names.splice(right, 0, R.right);
        asked = { riddle: i, names, right };
        for (let p = 0; p < 3; p++) put(p, { x: s.x + (p - 1) * k, z: s.z - (p - 1) * k, place: s.place }, Math.PI / 4);
        return;
      }
    } else if (of === Happen.cake) {
      // Room to go round it, and at least five ways in for whoever comes.
      const C = H.cake, round = (s: Spot, r: number, n: number, w: number) => { let k = 0; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; if (nav.free(x, z, w) && nav.lineClear(s.x, s.z, x, z, w)) k++; } return k; };
      const s = find(C.room, (q) => hall(q) && round(q, C.ring, C.places, 0.45) === C.places && round(q, C.from * 0.7, 10, 0.4) >= 4) ?? find(1.2, (q) => round(q, C.ring, C.places, 0.4) === C.places);
      if (s) { put(0, s, Math.PI / 4); put(1, s, 0); }
    } else if (of === Happen.cards || of === Happen.well) {
      // Whoever asks sits behind, and three places to stand on lie in front.
      const back = of === Happen.cards ? 1.5 : 0.2, fits = (s: Spot) => [1, 2, 3].every((p) => dark(choiceX(p, s.x), choiceZ(p, s.z)) && nav.free(choiceX(p, s.x), choiceZ(p, s.z), 0.5) && nav.lineClear(s.x, s.z, choiceX(p, s.x), choiceZ(p, s.z), 0.35)) && nav.free(s.x - back * 0.7, s.z - back * 0.7, 0.4) && (back < 1 || (nav.free(s.x - back, s.z + 0.3, 0.4) && nav.free(s.x + 0.3, s.z - back, 0.4)));
      const s = find(1, (q) => hall(q) && fits(q)) ?? find(0.9, fits);
      if (s) { put(0, s, Math.PI / 4); for (let p = 1; p < 4; p++) put(p, { x: choiceX(p, s.x), z: choiceZ(p, s.z), place: s.place }, Math.PI / 4); }
    } else if (of === Happen.likeness) {
      // He sits, and they stand in a row with a wall of dark behind them: the row goes across the picture, he is in front of it.
      const L = H.likeness, row = (s: Spot) => [-1.65, -0.55, 0.55, 1.65].every((o) => { const x = s.x - 2.6 * Math.SQRT1_2 + o * Math.SQRT1_2, z = s.z - 2.6 * Math.SQRT1_2 - o * Math.SQRT1_2; return dark(x, z) && nav.free(x, z, 0.5) && nav.lineClear(s.x, s.z, x, z, 0.35); });
      for (let tries = 0; tries < 20; tries++) {
        const a = find(0.9, (q) => hall(q) && row(q)) ?? find(0.8, row); if (!a) return;
        const some = [a];
        while (some.length <= L.many) { const b = find(0.7, (s) => { const m = Math.hypot(s.x - a.x, s.z - a.z); return s.place === a.place && m > L.from && m < L.to && some.every((q) => (q.x - s.x) ** 2 + (q.z - s.z) ** 2 > 16); }); if (!b) break; some.push(b); }
        if (some.length <= L.many && tries < 19) continue;
        put(0, a, Math.PI / 4 + Math.PI); put(1, { x: a.x - (2.6 - 0.55) * Math.SQRT1_2, z: a.z - (2.6 + 0.55) * Math.SQRT1_2, place: a.place }, Math.PI / 4);
        for (let k = 1; k < some.length; k++) put(k + 1, some[k]!);
        return;
      }
    } else if (of === Happen.dinner) {
      // A table is longer than it is wide: along one wall or the other, with room at both ends to sit down.
      const fits = (s: Spot, ax: number, az: number) => nav.free(s.x + ax * H.dinner.long, s.z + az * H.dinner.long, H.dinner.room) && nav.free(s.x - ax * H.dinner.long, s.z - az * H.dinner.long, H.dinner.room);
      const s = find(H.dinner.room, (q) => hall(q) && (fits(q, 0, 1) || fits(q, 1, 0)));
      if (s) put(0, s, fits(s, 0, 1) ? 0 : Math.PI / 2);
    } else {
      const s = find(of === Happen.draught ? 1.3 : 0.9, of === Happen.letter ? undefined : hall) ?? find(1, hall);
      if (s) put(0, s);
    }
  });
  return { lays, asked };
}
