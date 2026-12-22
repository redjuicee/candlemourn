import type { EventReader } from '../core/events.ts';
import { Ev, HitFlag } from '../core/events.ts';
import type { Query } from '../core/ecs.ts';
import { Corpse, Fighter, Motion, Transform, Zone } from './components.ts';
import { PATCHES } from './data/skills.ts';
import type { Game, System } from './game.ts';
import { Tile } from '../world/types.ts';

/**
 * The corn of the Long Field (docs/PLACES.md). Where it stands is `DungeonData.corn`, by zone; how high each zone stands is `level.corn`;
 * which metres of it have gone down is `level.mown`. One walks through it, blows go through it, nobody notices anybody through it.
 */
export const CORN = {
  /** Zones: what stands from the beginning, the last row, what grows up round the Top Field, and what stands outside for looking at. */
  standing: 1, row: 2, ring: 3, beyond: 4,
  /** Metres, when it stands at 1. */
  high: 1.25,
  /** From this height on it hides people. */
  hides: 0.6,
  /** Seconds the ring takes to come up, and to go. */
  grows: 1.6,
  /** How much a heavy blow lays flat round whoever it hits, a big one's blow round where it lands, and a big one's feet. */
  blow: 1.1, slam: 2.2, tread: 0.9, big: 0.8,
} as const;
export const CORN_ZONES = 5;
/** What `level.mown` says: it stands, somebody mowed or trod it down, it burned. */
export const Mown = { No: 0, Flat: 1, Burnt: 2 } as const;

/** How high corn stands at (x, z): 0 none, 1 shoulder high. */
export function cornAt(g: Game, x: number, z: number): number {
  const d = g.dungeon, c = d.corn;
  if (c === undefined) return 0;
  const i = Math.floor(z) * d.w + Math.floor(x), zone = c[i] ?? 0;
  return zone === 0 || g.level.mown[i] !== 0 ? 0 : g.level.corn[zone]!;
}
/** Lays the corn flat within r metres of a spot. Returns how many square metres went down. */
export function fell(g: Game, x: number, z: number, r: number, how: number = Mown.Flat): number {
  const d = g.dungeon, c = d.corn;
  if (c === undefined) return 0;
  const { mown } = g.level, x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(d.w - 1, Math.floor(x + r)), z0 = Math.max(0, Math.floor(z - r)), z1 = Math.min(d.h - 1, Math.floor(z + r));
  let n = 0;
  for (let b = z0; b <= z1; b++) for (let a = x0; a <= x1; a++) {
    const i = b * d.w + a, u = a + 0.5 - x, v = b + 0.5 - z;
    // The row stays until he has put down the scythe.
    if (c[i] === 0 || c[i] === CORN.row || mown[i] !== 0 || g.level.corn[c[i]!]! < 0.3 || u * u + v * v > r * r) continue;
    mown[i] = how; if (d.veil) d.veil[i] = 0;
    n++;
  }
  g.level.felled += n;
  return n;
}
/** For Harvey's second part: how high the corn round the Top Field is to stand, 0..1. It gets there by itself, and what was laid flat in it comes up again with it. */
export function raiseCorn(g: Game, to: number) { g.level.cornTo = to; }
/** For the end: the last row goes down by itself. */
export function endRow(g: Game) { g.level.rowDown = true; }

/**
 * A row that walks: from `start` metres before the middle (x, z) along (ux, uz), `speed` metres a second from the time `from` on, till `until`, on a floor `round`
 * metres about the middle, open for `wide` metres to either side of `gap` across.
 */
export interface March { from: number; until: number; x: number; z: number; ux: number; uz: number; start: number; speed: number; round: number; gap: number; wide: number }
/** How long it takes to stand up before it sets out, and how deep it is, in metres to either side of its middle. */
const STANDS = 0.9, DEEP = 1.9;
/** How high it stands at (px, pz), 0..1. */
export function marchAt(m: March, now: number, px: number, pz: number): number {
  const dx = px - m.x, dz = pz - m.z, side = dx * m.uz - dz * m.ux, off = side - m.gap;
  if (now >= m.until || (off < m.wide && off > -m.wide) || dx * dx + dz * dz > m.round * m.round) return 0;
  const t = now - m.from, along = dx * m.ux + dz * m.uz + m.start - (t > 0 ? t * m.speed : 0), k = 1 - (along < 0 ? -along : along) / DEEP;
  if (k <= 0) return 0;
  const up = Math.min(1, Math.max(0, 1 + (t + 0.3) / STANDS)), down = Math.min(1, (m.until - now) * 4);
  return Math.min(1, k * 1.7) * up * down;
}

let news: EventReader, zones: Query, people: Query;
/** How often the slower half looks, in steps. */
const EVERY = 6;

export const cornSystem: System = {
  name: 'corn',
  init(g) { news = g.events.reader(); zones = g.world.query(Transform, Zone); people = g.world.query(Transform, Motion, Fighter); },
  step(g, dt) {
    if (g.dungeon.corn === undefined) return;
    while (news.next()) {
      const e = g.events, i = news.i, type = e.type[i]!;
      if (type === Ev.Hit) { if ((e.c[i]! & HitFlag.Heavy) !== 0) fell(g, e.x[i]!, e.z[i]!, CORN.blow); }
      else if (type === Ev.Impact && e.a[i]! >= 0 && g.world.has(e.a[i]!, Motion) && Motion.radius[e.a[i]!]! >= CORN.big) fell(g, e.x[i]!, e.z[i]!, Math.min(e.v[i]!, CORN.slam));
    }
    grow(g, dt);
    if (g.tick % EVERY !== 0) return;
    for (let i = 0; i < zones.count; i++) {
      const e = zones.ids[i]!;
      if (!PATCHES[Zone.skill[e]!]!.fire) continue;
      const x = Transform.x[e]!, z = Transform.z[e]!, r = Zone.radius[e]!, len = Zone.len[e]!;
      if (len <= 0) { fell(g, x, z, r, Mown.Burnt); continue; }
      for (let t = 0; t <= len; t += 0.8) fell(g, x + Zone.dx[e]! * t, z + Zone.dz[e]! * t, Math.max(0.75, r), Mown.Burnt);
    }
    // Whoever is as broad as a door leaves a lane.
    for (let i = 0; i < people.count; i++) { const e = people.ids[i]!; if (Motion.radius[e]! >= CORN.big && !g.world.has(e, Corpse)) fell(g, Transform.x[e]!, Transform.z[e]!, CORN.tread); }
  },
};

function grow(g: Game, dt: number) {
  const { level } = g, h = level.corn, by = dt / CORN.grows, was = h[CORN.ring]!, to = level.cornTo;
  if (level.rowDown && h[CORN.row]! > 0) h[CORN.row] = Math.max(0, h[CORN.row]! - by * 0.5);
  if (was === to) return;
  const now = (h[CORN.ring] = was < to ? Math.min(to, was + by) : Math.max(to, was - by)), d = g.dungeon, c = d.corn!, up = was <= 0 && now > 0;
  if (!up && was >= CORN.hides === now >= CORN.hides) return;
  for (let i = 0; i < c.length; i++) if (c[i] === CORN.ring) { if (up) level.mown[i] = 0; if (d.veil && d.tile[i] === Tile.Floor) d.veil[i] = now >= CORN.hides && level.mown[i] === 0 ? 1 : 0; }
  if (up) level.felled++;
}
