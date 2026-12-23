/**
 * The map: a round of slate in an iron ring, and the same drawing laid large over the game on M.
 *
 * The whole level is drawn once, seen from where the camera stands (up on the screen is up on the map).
 * What she has not seen is masked. Walking uncovers it: each cell that comes into sight stamps one soft
 * dot into the mask, and only that corner of the picture is put together again. A frame is one drawImage
 * of the level and one for each mark.
 */
import { along, alongAt } from '../game/along.ts';
import type { Query } from '../core/ecs.ts';
import { DOOR, LECTERN } from '../world/homespots.ts';
import { clamp, smooth } from '../core/math.ts';
import { Brain, Corpse, Elite, Loot, Model, Transform } from '../game/components.ts';
import { houseOpen } from '../game/almanack.ts';
import { S } from '../game/enemies/mind.ts';
import type { Game } from '../game/game.ts';
import { Happen, onMap } from '../game/data/happenings.ts';
import { ASKED_NAME } from '../game/systems/asked.ts';
import { things as aside } from '../game/systems/happenings.ts';
import { AreaId, ModelId, roleOf, type Place } from '../game/ids.ts';
import { PLACES, UI } from '../game/text.ts';
import { Mend } from '../game/data/house.ts';
import { stands } from '../game/mending.ts';
import { MEND_UI } from '../game/words/mended.ts';
import { NIGHTS_UI } from '../game/words/nights.ts';
import { Tile, type DungeonData } from '../world/types.ts';
import { Flag, Txt, h, num, onResize, ready, replay, screen, svg } from './dom.ts';
import { ICON } from './icons.ts';
import { noise } from './look/forge.ts';
import { CUPS, RING, ROUND } from './look/sizes.ts';
import { hang } from './look/smithy.ts';
import { JOB_WORDS } from '../game/words/jobs.ts';
import { JobId } from '../game/data/jobs.ts';
import { sea } from '../game/jobs/gate.ts';
import { coins } from '../game/jobs/toll.ts';
import { MAP_WORDS } from './say.ts';
import { onSetting, settings } from './settings.ts';
import { pointerOver, uiSound } from './shell.ts';
import { UiSound } from '../game/ids.ts';

/** How far she sees, in cells, and how much flatter the floor looks from the camera's height. */
const SIGHT = 13, FLAT = 0.8, R2 = Math.SQRT1_2;
/** Metres from the middle of the round map to its rim. */
const REACH = 17, REACH_HOME = 10;
/** So near her, one of those who are asked after is on it. */
const CLOSE = 24;

/** Stones the river has left, ten shades of them. */
const DRY = Array.from({ length: 10 }, (_, n) => `rgb(${66 + n * 1.5},${66 + n * 1.4},${54 + n * 1.2})`);
const DRY_BOARDS = Array.from({ length: 10 }, (_, n) => `rgb(${98 + n * 1.5},${97 + n * 1.4},${89 + n * 1.2})`);
const make = (w: number, h_: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h_)); return c; };

/** The level as a picture, and how much of it has been seen. Shared by both maps. */
class Chart {
  d: DungeonData | null = null;
  /** Pixels to a cell. */
  s = 8;
  seen!: HTMLCanvasElement;
  private base!: HTMLCanvasElement; private mask!: HTMLCanvasElement; private sg!: CanvasRenderingContext2D; private mg!: CanvasRenderingContext2D; private stamp!: HTMLCanvasElement;
  known!: Uint8Array; private readonly ebb = new Uint8Array(8); private cell = -1; private house = false;
  /** The largest room of each place, for its name. */
  readonly names: { place: Place; x: number; z: number; cell: number; picture: HTMLCanvasElement | null }[] = [];

  use(d: DungeonData) {
    this.d = d; this.cell = -1; this.house = false; this.ebb.fill(0);
    const s = (this.s = clamp(Math.floor(1500 / Math.max(d.w, d.h)), 4, 9)), W = d.w * s, H = d.h * s;
    this.base = make(W, H); this.seen = make(W, H); this.mask = make(W, H); this.known = new Uint8Array(d.w * d.h);
    this.sg = this.seen.getContext('2d')!; this.mg = this.mask.getContext('2d')!;
    const r = s * 2.6, st = (this.stamp = make(r * 2, r * 2)), g = st.getContext('2d')!, fade = g.createRadialGradient(r, r, r * 0.25, r, r, r);
    fade.addColorStop(0, 'rgba(0,0,0,.85)'); fade.addColorStop(0.55, 'rgba(0,0,0,.4)'); fade.addColorStop(1, 'transparent'); g.fillStyle = fade; g.fillRect(0, 0, r * 2, r * 2);
    this.paint(d, this.base.getContext('2d')!, s);
    this.names.length = 0;
    for (const m of d.rooms) {
      const had = this.names.find((n) => n.place === m.place), size = m.w * m.d;
      const at = { place: m.place, x: m.x + (m.w > 0 ? m.w / 2 : 0), z: m.z + (m.d > 0 ? m.d / 2 : 0), cell: size, picture: null };
      if (!had) this.names.push(at); else if (size > had.cell) Object.assign(had, at);
    }
  }
  floor(x: number, z: number) { const d = this.d!; if (x < 0 || z < 0 || x >= d.w || z >= d.h) return false; const t = d.tile[z * d.w + x]!; return t === Tile.Floor || t === Tile.Gate; }

  private paint(d: DungeonData, g: CanvasRenderingContext2D, s: number) {
    const { w, h: hh, tile } = d, field = d.corn !== undefined || (d.road !== undefined && d.area === AreaId.Field), weir = d.water !== undefined, school = d.area === AreaId.School, snowy = d.area === AreaId.Snow, house = d.home ? d.home.room + 1 : -1;
    for (let z = 0; z < hh; z++) for (let x = 0; x < w; x++) {
      const t = tile[z * w + x]!; if (t !== Tile.Floor && t !== Tile.Gate && t !== Tile.Pit) continue;
      const n = noise(x * 0.31, z * 0.31) * 5 + noise(x * 1.7, z * 1.7) * 4 + (((x >> 1) + (z >> 1)) & 1) * 2.5, up = (d.ground?.[z * w + x] ?? 0) * 3;
      // The Long Field is stubble, and paler where it still stands.
      if (field && t !== Tile.Pit && d.roomOf[z * w + x] !== house) { const c = d.corn?.[z * w + x] ?? 0, k = c === 1 || c === 2 ? 1 : 0; g.fillStyle = `rgb(${92 + k * 62 + n * 1.5},${76 + k * 46 + n * 1.3},${50 + k * 8 + n})`; }
      // The school is boards walked pale, and a grey river.
      else if (school && t !== Tile.Pit && d.roomOf[z * w + x] !== house) { const wet = d.water![z * w + x]! > 0; g.fillStyle = wet ? `rgb(${64 + n},${82 + n * 1.4},${94 + n * 1.6})` : `rgb(${116 + n * 1.6},${114 + n * 1.6},${104 + n * 1.5})`; }
      // The Round is snow, bluer where it has drifted, and the ice on it is darker and has lines in it. The brook is nearly black.
      else if (snowy && t !== Tile.Pit && d.roomOf[z * w + x] !== house) { const wet = d.water !== undefined && d.water[z * w + x]! > 0, ice = d.ice?.[z * w + x] === 1; g.fillStyle = wet ? `rgb(${40 + n},${58 + n * 1.3},${78 + n * 1.6})` : ice ? `rgb(${58 + n * 1.6},${84 + n * 1.8},${112 + n * 2})` : `rgb(${124 + n * 1.8},${137 + n * 1.8},${163 + n * 1.7})`; }
      // The Weir is wet boards and cobbles, and the river comes up between them.
      else if (weir && t !== Tile.Pit && d.roomOf[z * w + x] !== house) { const wet = d.water![z * w + x]! > 0; g.fillStyle = wet ? `rgb(${30 + n},${82 + n * 1.6},${88 + n * 1.8})` : `rgb(${72 + n * 1.5},${78 + n * 1.4},${64 + n * 1.2})`; }
      else g.fillStyle = t === Tile.Pit ? '#07090c' : `rgb(${62 + n * 1.3 + up},${70 + n * 1.3 + up},${80 + n * 1.3 + up})`;
      g.fillRect(x * s, z * s, s + 0.5, s + 0.5);
    }
    // A paler line where the water stops.
    if (weir) {
      g.strokeStyle = snowy ? 'rgba(238,243,250,.75)' : school ? 'rgba(206,216,218,.6)' : 'rgba(150,205,196,.5)'; g.lineWidth = Math.max(0.8, s * 0.14); g.beginPath();
      const wet = (x: number, z: number) => d.water![z * w + x]! > 0;
      for (let z = 1; z < hh; z++) for (let x = 1; x < w; x++) if (this.floor(x, z)) {
        if (this.floor(x - 1, z) && wet(x, z) !== wet(x - 1, z)) { g.moveTo(x * s, z * s); g.lineTo(x * s, (z + 1) * s); }
        if (this.floor(x, z - 1) && wet(x, z) !== wet(x, z - 1)) { g.moveTo(x * s, z * s); g.lineTo((x + 1) * s, z * s); }
      }
      g.stroke();
    }
    // Flagstones, only just: but nobody has seen the flags up the lane since it began.
    if (!snowy) {
    g.strokeStyle = 'rgba(6,8,10,.28)'; g.lineWidth = Math.max(0.6, s * 0.09); g.beginPath();
    for (let z = 0; z < hh; z += 2) for (let x = 0; x < w; x += 2) if (this.floor(x, z)) { g.moveTo((x + 2) * s, z * s); g.lineTo(x * s, z * s); g.lineTo(x * s, (z + 2) * s); }
    g.stroke();
    }
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i + 2 < d.pillars.length; i += 3) {
      const x = d.pillars[i]! * s, z = d.pillars[i + 1]! * s, r = Math.max(0.5, d.pillars[i + 2]!) * s;
      g.fillStyle = 'rgba(4,5,7,.6)'; g.beginPath(); g.ellipse(x + r * 0.5, z + r * 0.5, r * 1.15, r * 1.15, 0, 0, 7); g.fill();
      g.fillStyle = '#77828d'; g.beginPath(); g.ellipse(x, z, r, r, 0, 0, 7); g.fill(); g.fillStyle = '#a9b3bb'; g.beginPath(); g.ellipse(x - r * 0.3, z - r * 0.3, r * 0.5, r * 0.5, 0, 0, 7); g.fill();
    }
    // The candles that burn there, as warmth on the floor.
    for (const l of d.lights) {
      if (l.kind === 'cold') continue;
      const r = Math.min(9, l.radius) * s * 0.8, x = l.x * s, z = l.z * s, a = g.createRadialGradient(x, z, 0, x, z, r); a.addColorStop(0, 'rgba(255,150,64,.34)'); a.addColorStop(0.4, 'rgba(220,110,40,.13)'); a.addColorStop(1, 'transparent');
      g.fillStyle = a; g.fillRect(x - r, z - r, r * 2, r * 2);
    }
    // Shade along the foot of the near walls, then the far walls standing up behind the floor.
    g.globalCompositeOperation = 'source-over';
    const tall = 1.05 * s;
    for (let z = 0; z < hh; z++) for (let x = 0; x < w; x++) {
      if (!this.floor(x, z)) continue;
      const X = x * s, Z = z * s, north = !this.floor(x, z - 1), west = !this.floor(x - 1, z);
      if (north) { g.fillStyle = field ? '#6f7850' : school ? '#d3d2c6' : snowy ? '#eef1f4' : weir ? '#8a7a60' : '#83909c'; g.beginPath(); g.moveTo(X, Z); g.lineTo(X + s + 0.4, Z); g.lineTo(X + s + 0.4 - tall, Z - tall); g.lineTo(X - tall, Z - tall); g.fill(); }
      if (west) { g.fillStyle = field ? '#3a4229' : school ? '#5a5c5c' : snowy ? '#4a5870' : weir ? '#443a2c' : '#3f4a56'; g.beginPath(); g.moveTo(X, Z); g.lineTo(X, Z + s + 0.4); g.lineTo(X - tall, Z + s + 0.4 - tall); g.lineTo(X - tall, Z - tall); g.fill(); }
    }
    g.lineCap = 'round'; g.lineWidth = Math.max(1, s * 0.2);
    for (let z = 0; z < hh; z++) for (let x = 0; x < w; x++) {
      if (!this.floor(x, z)) continue;
      const X = x * s, Z = z * s;
      g.strokeStyle = '#e6dab4'; g.beginPath();
      if (!this.floor(x, z - 1)) { g.moveTo(X - tall, Z - tall); g.lineTo(X + s - tall, Z - tall); }
      if (!this.floor(x - 1, z)) { g.moveTo(X - tall, Z - tall); g.lineTo(X - tall, Z + s - tall); }
      g.stroke();
      g.strokeStyle = '#a89c7e'; g.beginPath();
      if (!this.floor(x, z + 1)) { g.moveTo(X, Z + s); g.lineTo(X + s, Z + s); }
      if (!this.floor(x + 1, z)) { g.moveTo(X + s, Z); g.lineTo(X + s, Z + s); }
      g.stroke();
    }
  }

  /** What has run out runs out here too, in three goes, and leaves the line where it stood. `level` is `level.water`. */
  tide(level: Float32Array) {
    const d = this.d!, wet = d.water;
    if (!wet) return;
    for (let k = 1; k < level.length; k++) {
      const to = Math.floor((1 - level[k]!) * 3 + 0.05);
      if (to <= this.ebb[k]!) continue;
      this.ebb[k] = this.ebb[k]! + 1;
      const g = this.base.getContext('2d')!, s = this.s, last = this.ebb[k] === 3; let x0 = 1e9, z0 = 1e9, x1 = -1, z1 = -1;
      g.globalAlpha = last ? 0.88 : this.ebb[k] === 2 ? 0.5 : 0.34;
      for (let z = 0; z < d.h; z++) for (let x = 0; x < d.w; x++) {
        if (wet[z * d.w + x] !== k) continue;
        const n = noise(x * 0.31, z * 0.31) * 5 + noise(x * 1.7, z * 1.7) * 4; g.fillStyle = (d.area === AreaId.School ? DRY_BOARDS : DRY)[Math.max(0, Math.min(9, n | 0))]!; g.fillRect(x * s, z * s, s, s);
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      g.globalAlpha = 1;
      if (x1 >= 0) this.lay(x0 - 1, z0 - 1, x1 + 2, z1 + 2);
      return;
    }
  }
  /** Uncovers what can be seen from here. Does nothing until she stands on another cell. */
  look(px: number, pz: number) {
    const d = this.d!, cx = Math.floor(px), cz = Math.floor(pz), at = cz * d.w + cx;
    if (at === this.cell || cx < 0 || cz < 0 || cx >= d.w || cz >= d.h) return;
    this.cell = at;
    const home = d.home;
    if (home && !this.house && d.roomOf[at] === home.room + 1) { this.house = true; this.all(home.room + 1); return; }
    let x0 = 1e9, z0 = 1e9, x1 = -1, z1 = -1;
    for (let dz = -SIGHT; dz <= SIGHT; dz++) for (let dx = -SIGHT; dx <= SIGHT; dx++) {
      const x = cx + dx, z = cz + dz; if (dx * dx + dz * dz > SIGHT * SIGHT || x < 0 || z < 0 || x >= d.w || z >= d.h) continue;
      const c = z * d.w + x; if (this.known[c] || !this.floor(x, z) || !this.clear(cx, cz, x, z)) continue;
      this.known[c] = 1; this.dot(x, z);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    if (x1 >= 0) this.lay(x0 - 4, z0 - 4, x1 + 5, z1 + 5);
  }
  /** A straight look from cell to cell. Only full walls stop it. */
  private clear(x0: number, z0: number, x1: number, z1: number) {
    const d = this.d!, n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    for (let i = 1; i < n; i++) { const c = Math.round(z0 + ((z1 - z0) * i) / n) * d.w + Math.round(x0 + ((x1 - x0) * i) / n); if (d.opaque[c] || (d.tile[c] === Tile.Gate && d.blocked[c])) return false; }
    return true;
  }
  private dot(x: number, z: number) { const s = this.s, r = this.stamp.width / 2; this.mg.drawImage(this.stamp, (x + 0.5) * s - r, (z + 0.5) * s - r); this.mg.drawImage(this.stamp, (x + 0.5) * s - r, (z + 0.5) * s - r); }
  private lay(x0: number, z0: number, x1: number, z1: number) {
    const s = this.s, g = this.sg; x0 = Math.max(0, x0) * s; z0 = Math.max(0, z0) * s; const w = Math.min(this.seen.width, x1 * s) - x0, h_ = Math.min(this.seen.height, z1 * s) - z0;
    g.globalCompositeOperation = 'copy'; g.save(); g.beginPath(); g.rect(x0, z0, w, h_); g.clip();
    g.drawImage(this.base, x0, z0, w, h_, x0, z0, w, h_); g.globalCompositeOperation = 'destination-in'; g.drawImage(this.mask, x0, z0, w, h_, x0, z0, w, h_); g.restore();
  }
  /** Shows a whole room, or everything (0). For the house, and for pictures. */
  all(room = 0) {
    const d = this.d!; for (let z = 0; z < d.h; z++) for (let x = 0; x < d.w; x++) if (this.floor(x, z) && (!room || d.roomOf[z * d.w + x] === room)) { this.known[z * d.w + x] = 1; this.dot(x, z); }
    this.lay(0, 0, d.w, d.h);
  }
}

type Mark = 'her' | 'dark' | 'lit' | 'shut' | 'open' | 'chest' | 'kept' | 'cherished' | 'bundle' | 'osmer' | 'dead' | 'remembered' | 'ida' | 'bess' | 'tobit' | 'maud' | 'board' | 'book' | 'with0' | 'with1' | 'with2' | 'with3' | 'with4' | 'with5' | 'arrow' | 'glow' | 'goal' | 'aside' | 'sought';
/** Whoever comes along (systems/company.ts), by ClassId: a round dot in a ring, in their own colour. */
const WITH_MARK = ['with0', 'with1', 'with2', 'with3', 'with4', 'with5'] as const, WITH_COLOR = ['#e0523a', '#5fbf9a', '#9fbf5a', '#f0b83a', '#dfe6f2', '#b878b4'] as const;
const WITH = Object.fromEntries(WITH_MARK.map((m, c) => [m, [18, (g: CanvasRenderingContext2D) => { ink(g, 'M0 -7.5 A7.5 7.5 0 1 1 0 7.5 A7.5 7.5 0 1 1 0 -7.5 Z', WITH_COLOR[c]!, 3); g.fillStyle = '#1a120a'; g.beginPath(); g.arc(0, 0, 2.2, 0, 7); g.fill(); }]])) as unknown as Record<(typeof WITH_MARK)[number], [number, (g: CanvasRenderingContext2D) => void]>;
/** Marks tell themselves apart by shape as well as by colour. In units of a 24 square, middle at 0. */
const MARKS: Record<Mark, [size: number, draw: (g: CanvasRenderingContext2D) => void]> = {
  // Her: a snuffer's cone seen from above, point first.
  her: [24, (g) => { ink(g, 'M0 -10 L7.5 8 L0 4 L-7.5 8 Z', '#fff3d6', 3); }],
  dark: [22, (g) => { ink(g, 'M-7 -1 H7 C7 4 4 6 1.6 6.5 V9 H4 V11 H-4 V9 H-1.6 V6.5 C-4 6 -7 4 -7 -1 Z', '#8d99a5', 2.6); g.strokeStyle = '#8d99a5'; g.lineWidth = 1.4; g.stroke(new Path2D('M0 -10 C3 -6 3 -3 0 -3 C-3 -3 -3 -6 0 -10 Z')); }],
  lit: [26, (g) => { halo(g, 12, '255,150,50', 0.75); ink(g, 'M-7 -1 H7 C7 4 4 6 1.6 6.5 V9 H4 V11 H-4 V9 H-1.6 V6.5 C-4 6 -7 4 -7 -1 Z', '#f0dcae', 2.6); ink(g, 'M0 -12 C5 -6 4 -2 0 -2 C-4 -2 -5 -6 0 -12 Z', '#ffa840', 1.4); }],
  shut: [18, (g) => ink(g, 'M-6 10 V-3 C-6 -8 -2 -10 0 -11 C2 -10 6 -8 6 -3 V10 Z', '#46505b', 2.6)],
  open: [22, (g) => { halo(g, 12, '255,190,100', 0.6); ink(g, 'M-6 10 V-3 C-6 -8 -2 -10 0 -11 C2 -10 6 -8 6 -3 V10 Z', '#ffd892', 2.6); }],
  chest: [18, (g) => { ink(g, 'M-9 -1 C-9 -7 9 -7 9 -1 V8 H-9 Z', '#d1a052', 2.6); g.fillStyle = '#2a1a08'; g.fillRect(-9, -0.6, 18, 1.8); g.fillRect(-1.6, -1.4, 3.2, 4.4); }],
  ...WITH,
  kept: [14, (g) => ink(g, 'M0 -9 L8 0 L0 9 L-8 0 Z', '#edc367', 3)],
  cherished: [22, (g) => { halo(g, 12, '255,130,40', 0.9); ink(g, 'M0 -11 L2.6 -3 L11 0 L2.6 3 L0 11 L-2.6 3 L-11 0 L-2.6 -3 Z', '#ffb067', 2.4); }],
  bundle: [22, (g) => { halo(g, 12, '160,200,240', 0.5); ink(g, 'M-3 -5 L-6 -10 L0 -8 L6 -10 L3 -5 C9 -1 10 9 0 9 C-10 9 -9 -1 -3 -5 Z', '#d6e4f0', 2.8); }],
  osmer: [28, (g) => { halo(g, 12, '255,90,40', 0.7); ink(g, 'M-9 7 L-10 -5 L-5 0 L-3 -9 L0 -2 L3 -9 L5 0 L10 -5 L9 7 Z', '#ffc890', 2.8); }],
  dead: [14, (g) => { halo(g, 11, '255,110,60', 0.85); g.fillStyle = '#ffb183'; g.beginPath(); g.arc(0, 0, 2.6, 0, 7); g.fill(); }],
  // One with two memories: a ring of small flames.
  remembered: [24, (g) => { halo(g, 12, '255,120,40', 0.8); for (let i = 0; i < 5; i++) { g.save(); g.rotate((i / 5) * Math.PI * 2); ink(g, 'M0 -11.5 C2.6 -8 2.6 -5.5 0 -5.5 C-2.6 -5.5 -2.6 -8 0 -11.5 Z', '#ffcf7a', 1.8); g.restore(); } g.fillStyle = '#ffe9c0'; g.beginPath(); g.arc(0, 0, 2.6, 0, 7); g.fill(); }],
  // The four at home, each by their trade: a cupboard, a shirt, a ring, the pot.
  ida: [22, (g) => { ink(g, 'M-8 -10 H8 V9 H-8 Z', '#f3cf86', 2.6); g.strokeStyle = '#2a1a08'; g.lineWidth = 1.8; g.stroke(new Path2D('M0 -8 V7 M-3 -1 V1.5 M3 -1 V1.5')); }],
  bess: [22, (g) => ink(g, 'M-4 -9 L-11 -4 L-8 1.5 L-5.5 0 V10 H5.5 V0 L8 1.5 L11 -4 L4 -9 C2 -6 -2 -6 -4 -9 Z', '#f3cf86', 2.6)],
  tobit: [22, (g) => { g.lineWidth = 6; g.strokeStyle = '#0a0807'; g.beginPath(); g.arc(0, 3.5, 6, 0, 7); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#f3cf86'; g.stroke(); ink(g, 'M0 -11 L4.5 -6.5 L0 -1.5 L-4.5 -6.5 Z', '#ffe9b8', 2.2); }],
  maud: [22, (g) => { ink(g, 'M-10 -1 H10 C10 7 6 10 0 10 C-6 10 -10 7 -10 -1 Z', '#f3cf86', 2.6); ink(g, 'M0 -12 C4 -7 4 -4 0 -4 C-4 -4 -4 -7 0 -12 Z', '#ffa840', 1.8); }],
  // What hangs and lies there to be read: papers on a board, an open book.
  board: [20, (g) => { ink(g, 'M-10 -8 H10 V8 H-10 Z', '#8a6233', 2.6); g.fillStyle = '#f3e2b8'; g.fillRect(-7.5, -5, 4.4, 7); g.fillRect(-1.8, -6, 4, 7.5); g.fillRect(3.8, -4.5, 4, 7); }],
  book: [21, (g) => { ink(g, 'M0 -6 C-3 -8.5 -8 -8.5 -11 -7 V7 C-8 5.5 -3 5.5 0 8 C3 5.5 8 5.5 11 7 V-7 C8 -8.5 3 -8.5 0 -6 Z', '#f3e2b8', 2.6); g.strokeStyle = '#2a1a08'; g.lineWidth = 1.6; g.stroke(new Path2D('M0 -5 V7 M-8 -3 H-3.5 M-8 0.5 H-3.5 M3.5 -3 H8 M3.5 0.5 H8')); }],
  arrow: [22, (g) => { halo(g, 12, '255,150,50', 0.55); ink(g, 'M0 -11 L9 3 L0 -1 L-9 3 Z', '#ffb04f', 2.8); }],
  // Something aside from the way: a small pale light with nobody's name on it.
  /** Somebody who is asked after: a small light held up, and three more round it. */
  sought: [26, (g) => { halo(g, 13, '160,205,255', 0.75); for (let i = 0; i < 3; i++) { g.save(); g.rotate((i / 3) * Math.PI * 2); g.beginPath(); g.arc(0, -9.5, 2.3, 0, 7); g.lineWidth = 2.6; g.strokeStyle = '#0a0807'; g.stroke(); g.fillStyle = '#dcecff'; g.fill(); g.restore(); } ink(g, 'M0 -6.5 C4 -2 4.6 0.6 4.6 2 A4.6 4.6 0 0 1 -4.6 2 C-4.6 0.6 -4 -2 0 -6.5 Z', '#ffe2a6', 2.4); }],
  aside: [18, (g) => { halo(g, 12, '175,220,160', 0.55); g.beginPath(); g.arc(0, 0, 6, 0, 7); g.strokeStyle = '#0a0807'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#cfe6b8'; g.lineWidth = 2.4; g.stroke(); g.fillStyle = '#eef7dc'; g.beginPath(); g.arc(0, 0, 2, 0, 7); g.fill(); }],
  glow: [128, (g) => halo(g, 12, '255,176,92', 0.34)],
  goal: [34, (g) => { g.strokeStyle = '#0a0705'; g.lineWidth = 2.6; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.stroke(); g.strokeStyle = '#ffb04f'; g.lineWidth = 1.3; g.stroke(); }],
};
/** Eighths, as objects made once. */
const CLEAR = [0, 1 / 8, 2 / 8, 3 / 8, 4 / 8, 5 / 8, 6 / 8, 7 / 8, 1];
/** By NpcId. */
const FOLK: readonly Mark[] = ['ida', 'ida', 'bess', 'tobit', 'maud'];
function ink(g: CanvasRenderingContext2D, path: string, fill: string, edge: number) { const p = new Path2D(path); g.lineJoin = 'round'; g.strokeStyle = '#0a0807'; g.lineWidth = edge; g.stroke(p); g.fillStyle = fill; g.fill(p); }
function halo(g: CanvasRenderingContext2D, r: number, rgb: string, a: number) { const c = g.createRadialGradient(0, 0, 0, 0, 0, r); c.addColorStop(0, `rgba(${rgb},${a})`); c.addColorStop(0.5, `rgba(${rgb},${a * 0.3})`); c.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = c; g.fillRect(-r, -r, r * 2, r * 2); }

/** One canvas that shows the chart. */
class Face {
  readonly el = document.createElement('canvas');
  private readonly g = this.el.getContext('2d')!;
  private readonly marks = {} as Record<Mark, HTMLCanvasElement>;
  private k = 1; private cx = 0; private cz = 0; private a = 1; private halfW = 1; private halfH = 1;
  constructor() { this.el.setAttribute('aria-hidden', 'true'); }
  /** w, h in CSS pixels; k device pixels for each; marks grow with `size`. */
  resize(w: number, h_: number, k: number, size: number) {
    this.k = k; this.el.width = Math.round(w * k); this.el.height = Math.round(h_ * k);
    for (const name of Object.keys(MARKS) as Mark[]) { const [n, draw] = MARKS[name], px = Math.max(4, Math.round(n * size * k)), c = make(px, px), g = c.getContext('2d')!; g.translate(px / 2, px / 2); g.scale(px / 24, px / 24); draw(g); this.marks[name] = c; }
  }
  begin(c: Chart, x: number, z: number, perMetre: number) {
    const g = this.g, W = this.el.width, H = this.el.height, m = perMetre * this.k; this.halfW = W / 2; this.halfH = H / 2; this.cx = x; this.cz = z; this.a = m * R2;
    this.eighths = 0; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = this.shade = 1; g.clearRect(0, 0, W, H);
    const a = this.a, q = a * FLAT, s = c.s;
    g.setTransform(a / s, q / s, -a / s, q / s, this.halfW - (x - z) * a, this.halfH - (x + z) * q); g.imageSmoothingQuality = 'medium';
    g.drawImage(c.seen, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  sx(x: number, z: number) { return (x - this.cx - (z - this.cz)) * this.a; }
  sy(x: number, z: number) { return (x - this.cx + (z - this.cz)) * this.a * FLAT; }
  /** Where the next mark goes, how clear and how large. Numbers go through here because a fraction handed to a function becomes an object, and sixty of the dead have one mark each. */
  readonly q = new Float32Array(4);
  /**
   * Marks of the crowd, one after another: `q` holds where and how clear (0..1). Whole pixels and eighths of clearness, because the canvas makes an
   * object of every fraction it is handed, and at twenty pictures a second nobody sees half a pixel.
   */
  crowd(m: Mark) {
    const q = this.q, g = this.g, p = this.marks[m], x = q[0]! - this.cx, z = q[1]! - this.cz, clear = Math.ceil(q[2]! * 8) | 0;
    if (clear <= 0) return;
    if (clear !== this.eighths) { this.eighths = clear; this.shade = -1; g.globalAlpha = CLEAR[clear]!; }
    g.drawImage(p, (this.halfW + (x - z) * this.a - p.width / 2 + 0.5) | 0, (this.halfH + (x + z) * this.a * FLAT - p.height / 2 + 0.5) | 0);
  }
  /** How clear the crowd's marks are being drawn, in eighths; 0 when the canvas was told something else since. */
  private eighths = 0;
  put(m: Mark, x: number, z: number, alpha = 1, grow = 1) { const q = this.q; q[0] = x; q[1] = z; q[2] = alpha; q[3] = grow; this.press(this.marks[m]); }
  private press(p: HTMLCanvasElement) {
    const q = this.q, g = this.g, x = q[0]! - this.cx, z = q[1]! - this.cz, w = p.width * q[3]!;
    this.eighths = 0; if (q[2]! !== this.shade) { this.shade = q[2]!; g.globalAlpha = this.shade; }
    g.drawImage(p, this.halfW + (x - z) * this.a - w / 2, this.halfH + (x + z) * this.a * FLAT - w / 2, w, w);
  }
  /** What the canvas was last told about seeing through marks; -1 when somebody else told it. */
  private shade = -1;
  /** At a place on the canvas, turned to point along (dx, dy). */
  turned(m: Mark, X: number, Y: number, dx: number, dy: number, alpha = 1) {
    const n = Math.sqrt(dx * dx + dy * dy); if (n < 1e-5) return; const s = dx / n, c = -dy / n, p = this.marks[m], g = this.g;
    this.eighths = 0; g.globalAlpha = alpha; this.shade = -1; g.setTransform(c, s, -s, c, this.halfW + X, this.halfH + Y); g.drawImage(p, -p.width / 2, -p.height / 2); g.setTransform(1, 0, 0, 1, 0, 0);
  }
  /** A gate: its bars across the way, or two stubs when it stands open. */
  gate(x0: number, z0: number, x1: number, z1: number, open: boolean) {
    const g = this.g, X0 = this.halfW + this.sx(x0, z0), Y0 = this.halfH + this.sy(x0, z0), X1 = this.halfW + this.sx(x1, z1), Y1 = this.halfH + this.sy(x1, z1), e = open ? 0.22 : 0.5;
    this.eighths = 0; g.globalAlpha = this.shade = 1; g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? (open ? '#a39a84' : '#ff9a62') : '#0a0807'; g.lineWidth = (pass ? 2.4 : 5) * this.k * Math.min(1.6, screen.unit); g.beginPath();
      g.moveTo(X0, Y0); g.lineTo(X0 + (X1 - X0) * e, Y0 + (Y1 - Y0) * e); g.moveTo(X1, Y1); g.lineTo(X1 + (X0 - X1) * e, Y1 + (Y0 - Y1) * e); g.stroke();
    }
  }
  picture(p: HTMLCanvasElement, x: number, z: number, dy: number) { const g = this.g; this.eighths = 0; g.globalAlpha = this.shade = 1; g.drawImage(p, Math.round(this.halfW + this.sx(x, z) - p.width / 2), Math.round(this.halfH + this.sy(x, z) + dy * this.k - p.height / 2)); }
  get width() { return this.el.width; }
  get height() { return this.el.height; }
}

export class MapView {
  private readonly chart = new Chart(); private readonly small = new Face(); private readonly large = new Face();
  readonly el: HTMLElement; private readonly ringEl: HTMLElement; private readonly sheet: HTMLElement; private readonly on: Flag;
  private readonly lamps: Flag[] = []; private readonly place: Txt; private readonly goal: Txt; private readonly night: Txt; private readonly litUp: Animation[] = []; private readonly found: Animation;
  private readonly sheetPlace: Txt; private readonly sheetGoal: Txt; private readonly bigPlaces: Flag;
  private lampsLit = -1; private placeNow = ''; private nightNow = 0;
  private dead: Query | null = null; private loot: Query | null = null; private world: Game['world'] | null = null;
  private tick = 0; private zoom = 11; private zoomTo = 11; private time = 0; private panes = 0; private reach = REACH; private built = 0;
  private gates: Float32Array = new Float32Array(0);
  private gx = 0; private gz = 0; private has = false;
  open = false;
  /** Settles when the ring is there. */
  painted: Promise<void> = Promise.resolve();

  constructor(root: HTMLElement) {
    const place = h('b'), goal = h('span'), night = h('b', 'night'), cupsEl = h('div', 'cups');
    this.ringEl = h('div', 'ring');
    for (let i = 0; i < 3; i++) { const s = svg(ICON.lamp), c = h('i', '', s); c.style.left = `${50 + (Math.cos(CUPS[i]!) * (ROUND + 9)) / RING * 100}%`; c.style.top = `${50 + (Math.sin(CUPS[i]!) * (ROUND + 9)) / RING * 100}%`; cupsEl.append(c); this.lamps.push(new Flag(c, 'lit')); this.litUp.push(ready(s, [{ transform: 'scale(2.6)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' })); }
    const round = h('button', 'round', this.small.el); round.type = 'button'; round.tabIndex = -1; round.setAttribute('aria-label', MAP_WORDS.open);
    this.el = h('div', 'mini', h('div', 'dial', round, this.ringEl, cupsEl, night, h('kbd', 'lk-key', 'M')), h('div', 'where', place, goal));
    round.addEventListener('click', () => this.toggle());
    round.addEventListener('pointerenter', () => pointerOver(4, true)); round.addEventListener('pointerleave', () => pointerOver(4, false));
    const sp = h('h2'), sg = h('p');
    this.sheet = h('div', 'chart', this.large.el, h('div', 'cartouche', sp, sg), h('p', 'legend', ...MAP_WORDS.keys.map(([k, t]) => h('span', '', h('kbd', 'lk-key', k), t))));
    root.append(this.sheet, this.el);
    this.on = new Flag(this.sheet, 'on'); this.bigPlaces = new Flag(this.el, 'under');
    this.place = new Txt(place); this.goal = new Txt(goal); this.night = new Txt(night); this.sheetPlace = new Txt(sp); this.sheetGoal = new Txt(sg);
    this.found = ready(place, [{ opacity: 0, transform: 'translateY(.5rem)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'ease-out' });
    window.addEventListener('wheel', (e) => { if (this.open) { this.scale(e.deltaY < 0 ? 1.15 : 1 / 1.15); e.stopPropagation(); } }, { capture: true, passive: true });
    const size = () => this.resize();
    size(); onResize(size); onSetting((k) => { if (k === 'minimap' || k === 'mapSize') size(); });
  }
  private resize() {
    const s = settings.mapSize, cs = getComputedStyle(document.documentElement);
    this.el.classList.toggle('bare', !settings.minimap); this.el.style.setProperty('--m', String(s));
    // The dial is 28 of the page's own units across, and its round window follows the ring.
    const dial = Math.min(28 * parseFloat(cs.fontSize), 0.26 * screen.h, 0.19 * screen.w) * s, k = Math.min(2, devicePixelRatio || 1), round = (dial * ROUND * 2) / RING;
    this.panes = round; this.small.resize(round, round, k, 0.86 * Math.min(1.5, (dial / 280) * 0.6 + 0.4));
    this.large.resize(screen.w, screen.h, Math.min(1.5, k), 1.25 * Math.min(1.6, screen.unit));
    const want = Math.round((dial / RING) * k * 20) / 20;
    if (Math.abs(want - this.built) > 0.04) { this.built = want; this.painted = hang(this.ringEl, 'ring', want); }
    this.letter();
    this.tick = 0;
  }
  scale(by: number) { this.zoomTo = clamp(this.zoomTo * by, 4, 34); }
  toggle(want = !this.open) { if (want === this.open) return; this.open = want; this.on.set(want); this.tick = 0; pointerOver(4, false); uiSound(want ? UiSound.Open : UiSound.Close); }
  /** Returns true when the key was ours. */
  key(e: KeyboardEvent) {
    if (e.code === 'KeyM') { if (!e.repeat) this.toggle(); return true; }
    if (!this.open) return false;
    if (e.code === 'Equal' || e.code === 'NumpadAdd') { this.scale(1.25); return true; }
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') { this.scale(0.8); return true; }
    return false;
  }
  /** Forget what has been seen: another night, another plan. */
  reset() { this.chart.d = null; this.toggle(false); }
  /** Draws the level behind the loading bar, so that the first step does not wait for it. */
  prepare(g: Game) { if (this.chart.d !== g.dungeon) this.load(g); }
  /** For pictures. */
  showAll() { this.chart.all(); }
  /** As if she had been through the first part of the level. */
  walk(share: number) { const d = this.chart.d!, n = Math.round(d.rooms.length * share); for (let i = 0; i < n; i++) { const r = d.rooms[i]!; if (r.place === 'house') continue; for (let z = r.z + 2; z < r.z + r.d; z += 5) for (let x = r.x + 2; x < r.x + r.w; x += 5) this.chart.look(x, z); this.met.add(r.place); } }

  /** The names of the rooms as pictures, for this size of window. */
  private letter() { for (const n of this.chart.names) n.picture = lettering(PLACES[n.place].title, 21 * screen.unit * Math.min(1.5, devicePixelRatio || 1)); }
  private load(g: Game) {
    const d = g.dungeon; this.chart.use(d); this.met.clear(); this.letter();
    // Each gate as the line its cells make.
    this.gates = new Float32Array(d.gates.length * 4);
    d.gates.forEach((q, i) => {
      let x0 = 1e9, z0 = 1e9, x1 = -1, z1 = -1; for (const c of q.cells) { const x = c % d.w, z = Math.floor(c / d.w); x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); }
      if (x1 - x0 > z1 - z0) z0 = z1 = (z0 + z1) / 2; else x0 = x1 = (x0 + x1) / 2; this.gates.set([x0, z0, x1, z1], i * 4);
    });
  }
  /** Where she ought to go next. Fills gx, gz. */
  private seek(g: Game, x: number, z: number) {
    const { level: lv, home, dungeon: d } = g; this.has = false;
    if (home.inside) return;
    if (home.bundle) { this.gx = home.bundle.x; this.gz = home.bundle.z; this.has = true; return; }
    let best = 1e9;
    for (let i = 0; i < lv.lamps.length; i++) { const l = lv.lamps[i]!, dx = l.x - x, dz = l.z - z, r = Math.sqrt(dx * dx + dz * dz); if (!l.lit && r < best) { best = r; this.gx = l.x; this.gz = l.z; this.has = true; } }
    if (this.has || g.run.job) return;
    if (roleOf(lv.place) === 'way' || roleOf(lv.place) === 'keep') { this.gx = d.boss.x; this.gz = d.boss.z; this.has = lv.state === 'playing'; if (lv.boss) { const e = g.world.deref(lv.boss); if (e >= 0) { this.gx = Transform.x[e]!; this.gz = Transform.z[e]!; } } return; }
    for (let i = 0; i < d.rooms.length; i++) if (roleOf(d.rooms[i]!.place) === 'way') { for (let j = 0; j < this.chart.names.length; j++) { const n = this.chart.names[j]!; if (roleOf(n.place) === 'way') { this.gx = n.x; this.gz = n.z; this.has = true; } } return; }
  }

  frame(g: Game, dt: number) {
    const e = g.player; if (e < 0) return;
    if (this.chart.d !== g.dungeon) this.load(g);
    if (this.world !== g.world) { this.world = g.world; this.dead = g.world.query(Brain, Transform); this.loot = g.world.query(Loot, Transform); } // alloc-ok: once in a night
    const lv = g.level, x = Transform.x[e]!, z = Transform.z[e]!;
    if (lv.lampsLit !== this.lampsLit) {
      for (let i = 0; i < 3; i++) { this.lamps[i]!.set(i < lv.lampsLit); if (this.lampsLit >= 0 && i < lv.lampsLit && i >= this.lampsLit) replay(this.litUp[i]!); }
      this.lampsLit = lv.lampsLit; this.placeNow = '';
    }
    if (lv.place !== this.placeNow) {
      this.placeNow = lv.place; const title = g.run.job ? JOB_WORDS[g.run.job]!.name : PLACES[lv.place].title; this.place.set(title); this.sheetPlace.set(title); replay(this.found);
      const text = g.run.job ? '' : lv.place === 'house' ? (stands(g, Mend.clock) > 0 && lv.seconds >= 1 ? `${MEND_UI.clock} ${Math.floor(lv.seconds / 60)}:${String(Math.floor(lv.seconds % 60)).padStart(2, '0')}` : PLACES.house.under) : roleOf(lv.place) === 'keep' ? PLACES[lv.place].under : lv.lampsLit <= 0 ? UI.lampsLeft3 : lv.lampsLit === 1 ? UI.lampsLeft2 : lv.lampsLit === 2 ? UI.lampsLeft1 : NIGHTS_UI.wayOpen[g.run.area] ?? UI.lampsLeft0; // alloc-ok: when she goes from one place to another
      this.goal.set(text); this.sheetGoal.set(text);
    }
    if (g.home.night !== this.nightNow) { this.nightNow = g.home.night; this.night.set(num(this.nightNow)); }
    this.chart.look(x, z); this.chart.tide(g.level.water);
    this.time += dt;
    // Thirty pictures a second are plenty for a map, and twenty for the small one, on which she walks less than two pixels in that time.
    if ((this.tick -= dt) > 0) return; this.tick = this.open ? 0.03 : 0.046;
    this.zoom += (this.zoomTo - this.zoom) * (this.open ? 0.35 : 0.48); this.reach += ((g.home.inside || lv.place === 'house' ? REACH_HOME : REACH) - this.reach) * 0.28;
    this.seek(g, x, z);
    if (settings.minimap && !this.open) this.draw(this.small, g, x, z, this.panes / 2 / this.reach, false);
    this.bigPlaces.set(this.open);
    if (this.open) this.draw(this.large, g, x, z, this.zoom * screen.unit, true);
  }

  private draw(f: Face, g: Game, x: number, z: number, perMetre: number, big: boolean) {
    const lv = g.level, d = g.dungeon, home = d.home, beat = settings.reducedFlashes ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 4);
    // The house stands still and she walks about in it; everywhere else she is the middle.
    const room = home && (g.home.inside || lv.place === 'house') ? d.rooms[home.room] : undefined;
    if (room) f.begin(this.chart, room.x + room.w / 2, room.z + room.d / 2, perMetre); else f.begin(this.chart, x, z, perMetre);
    const reach = (g.ps.lanternRadius * perMetre * 2) / 128 / (big ? 1.25 : 0.86) * 1.6; f.put('glow', x, z, 1, clamp(reach, 0.2, 4));
    for (let i = 0; i < d.gates.length; i++) { const j = i * 4, q = this.gates; if (this.near(q[j]!, q[j + 1]!)) f.gate(q[j]!, q[j + 1]!, q[j + 2]!, q[j + 3]!, lv.gatesOpen[i] === 1); }
    for (let i = 0; i < d.chests.length; i++) { const c = d.chests[i]!; if (!lv.chestsOpen[i] && this.near(c.x, c.z)) f.put('chest', c.x, c.z); }
    if (home) {
      for (let i = 0; i < home.doors.length; i++) { const p = home.doors[i]!; if (this.near(p.x, p.z)) f.put(houseOpen(g, i) ? 'open' : 'shut', p.x, p.z); }
      if (g.home.inside || lv.place === 'house') f.put('open', home.door.x, home.door.z);
    }
    for (let i = 0; i < lv.lamps.length; i++) { const l = lv.lamps[i]!; if (l.lit || this.near(l.x, l.z)) f.put(l.lit ? 'lit' : 'dark', l.x, l.z); }
    if (g.run.job === JobId.Toll && lv.job) {
      const m = d.job!.marks[0]!, how = lv.job.danger; if (how < 0.35) f.put('goal', m.x, m.z, 1, 0.8 + 0.3 * beat); f.put(how > 0 ? 'open' : 'shut', m.x, m.z, 1, 1.15);
      for (let i = 0; i < coins.till.length; i++) if (coins.till[i]! > g.time) f.put('kept', coins.x[i]!, coins.z[i]!, 1, 0.6);
    }
    if (g.run.job === JobId.Gate) for (let i = 0; i < 3; i++) f.put(sea.done[i] ? 'lit' : 'dark', sea.wx[i]!, sea.wz[i]!);
    if (lv.bossPhase > 0 || g.run.job > 0) for (let i = 0; i < lv.arenaLamps.length; i++) { const l = lv.arenaLamps[i]!; f.put(l.lit ? 'lit' : 'dark', l.x, l.z); }
    const loot = this.loot!, dead = this.dead!;
    const keeper = lv.boss ? g.world.deref(lv.boss) : -1, q = f.q, w = d.w;
    for (let i = 0; i < loot.count; i++) {
      const e = loot.ids[i]!, r = Loot.rarity[e]!, ex = Transform.x[e]!, ez = Transform.z[e]!; if (r <= 0 || (!big && Math.abs(ex - x) + Math.abs(ez - z) > REACH * 2)) continue;
      if (r >= 2) f.put('cherished', ex, ez, 1, 0.9 + 0.2 * beat); else { q[0] = ex; q[1] = ez; q[2] = 1; f.crowd('kept'); }
    }
    for (let i = 0; i < dead.count; i++) {
      const e = dead.ids[i]!, id = Model.id[e]!, ex = Transform.x[e]!, ez = Transform.z[e]!; if (e === keeper || Model.hidden[e] || (id === ModelId.Crowman && Model.flame[e] === 0) || g.world.has(e, Corpse)) continue;
      // One of the twelve is on it as soon as she is close, walls or not: she hears them, too.
      if (g.world.has(e, Elite) && Elite.name[e]! <= ASKED_NAME) { if ((ex - x) ** 2 + (ez - z) ** 2 < CLOSE * CLOSE) f.put('sought', ex, ez, 1, 0.92 + 0.16 * beat); continue; }
      if (g.world.has(e, Elite)) { if (this.near(ex, ez)) f.put('remembered', ex, ez, 1, 0.94 + 0.12 * beat); continue; }
      const dx = ex - x, dz = ez - z, far = dx * dx + dz * dz; if (far > 225 || Brain.state[e]! < S.Alert || Brain.state[e] === S.Return || !this.cell(Math.floor(ez) * w + Math.floor(ex), w)) continue;
      q[0] = ex; q[1] = ez; q[2] = 0.9 * smooth(15, 9, Math.sqrt(far)); f.crowd('dead');
    }
    for (let i = 0; i < aside.count; i++) if (aside.seen[i] === 1 && onMap(aside.of[i]!, aside.part[i]!, aside.is[i]!)) f.put('aside', aside.x[i]!, aside.z[i]!, 1, aside.part[i] === 1 && aside.of[i] !== Happen.stones ? 0.95 + 0.25 * beat : 1);
    if (home && (g.home.inside || lv.place === 'house')) for (let i = 1; i < home.people.length; i++) { const p = home.people[i]; if (p) f.put(FOLK[i]!, p.x, p.z); }
    if (home && (g.home.inside || lv.place === 'house')) { if (g.home.board.length > 0) f.put('board', home.door.x - 1.15, home.door.z + 0.12); f.put('book', home.door.x + LECTERN.x - DOOR.x, home.door.z + LECTERN.z - DOOR.z); }
    if (keeper >= 0) f.put('osmer', Transform.x[keeper]!, Transform.z[keeper]!);
    const b = g.home.bundle; if (b) f.put('bundle', b.x, b.z, 1, 0.95 + 0.15 * beat);
    if (big) this.words(f);
    const mate = g.run.with < 0 ? -1 : alongAt(g.world); if (mate >= 0) f.put(WITH_MARK[g.run.with]!, Transform.x[mate]!, Transform.z[mate]!, along.down ? 0.4 + 0.6 * beat : 1);
    const r = Transform.rot[g.player]!, s = Math.sin(r), c = Math.cos(r);
    f.turned('her', f.sx(x, z), f.sy(x, z), s - c, (s + c) * FLAT);
    if (this.has) {
      const X = f.sx(this.gx, this.gz), Y = f.sy(this.gx, this.gz);
      if (big) { const hx = f.width / 2 - 60, hy = f.height / 2 - 60, t = Math.max(Math.abs(X) / hx, Math.abs(Y) / hy); if (t > 1) f.turned('arrow', X / t, Y / t, X, Y); else f.put('goal', this.gx, this.gz, 1 - beat * 0.5, 0.9 + 0.3 * beat); }
      // A little way in from the rim, clear of the wax that hangs over it.
      else { const rim = f.width / 2 * 0.84, far = Math.sqrt(X * X + Y * Y); if (far > rim) f.turned('arrow', (X / far) * rim * 0.86, (Y / far) * rim * 0.86, X, Y, 0.85 + 0.15 * beat); else f.put('goal', this.gx, this.gz, 1 - beat * 0.5, 0.85 + 0.3 * beat); }
    }
  }
  /** Whether a mark's place, or the floor beside it, has been seen. Lamps and doors stand against walls. */
  private near(x: number, z: number) { const w = this.chart.d!.w; return this.cell(Math.floor(z) * w + Math.floor(x), w); }
  private cell(at: number, w: number) { const k = this.chart.known; return k[at] === 1 || k[at + 1] === 1 || k[at - 1] === 1 || k[at + w] === 1 || k[at - w] === 1; }
  private words(f: Face) {
    for (let i = 0; i < this.chart.names.length; i++) {
      const n = this.chart.names[i]!; if (!this.room(n.place)) continue;
      if (n.picture) f.picture(n.picture, n.x, n.z, 34 * Math.min(1.6, screen.unit));
    }
  }
  private readonly met = new Set<Place>();
  private room(p: Place) { if (this.placeNow === p) this.met.add(p); return this.met.has(p); }
}

function lettering(s: string, px: number) {
  const font = `italic ${Math.round(px)}px ${getComputedStyle(document.documentElement).getPropertyValue('--serif')}`, c = make(8, 8); let g = c.getContext('2d')!; g.font = font;
  c.width = Math.ceil(g.measureText(s).width + px * 1.6); c.height = Math.ceil(px * 1.9); g = c.getContext('2d')!; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#000'; g.shadowBlur = px * 0.35; g.fillStyle = '#f3e7c8'; for (let i = 0; i < 3; i++) g.fillText(s, c.width / 2, c.height / 2);
  return c;
}
