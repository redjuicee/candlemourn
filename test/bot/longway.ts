/**
 * Walks the Long Way Home (docs/LONGWAY.md) with every kind of player and prints how it went.
 *   node test/bot/longway.ts [--seeds 6] [--round 1] [--who careless,average,good] [--class all] [--area 0] [--night 5] [--tell]
 */
import { Corpse, Health, Transform } from '../../src/game/components.ts';
import { Ev } from '../../src/core/events.ts';
import { ENDING_IDS, Room, ROOM_KINDS, Scene } from '../../src/game/data/longway.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { AREA_KEYS, CLASS_KEYS } from '../../src/game/ids.ts';
import { atBench, buy, canBuy, crossed, lights, road, RoadNews, roomsOf, Stage } from '../../src/game/jobs/longway.ts';
import { everybody } from '../../src/game/jobs/people.ts';
import { CROSSING } from '../../src/game/jobs/road.ts';
import type { Game } from '../../src/game/game.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { jobSystems } from '../../src/game/systems.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { crowdAt, dress, type Wish } from './jobs.ts';
import { classNamed } from './kits.ts';
import { Bot } from './player.ts';
import { PROFILES, type Profile } from './profiles.ts';

const wish = (key: string, x: number, z: number, near: number, urgent = false): Wish => ({ key, x, z, near, stay: 0, urgent });
/** Which arm this one takes: the careless one the first that comes to hand, the good one by what is wanted. */
function arm(g: Game, p: Profile, dice: number): number {
  const C = road.choices, hp = Health.hp[g.player]! / Health.max[g.player]!, n = lights(); let best = 0, most = -99;
  for (let i = 0; i < C.n; i++) {
    const k = C.kind[i]!, dark = road.walkers.who.some((w, s) => w >= 0 && !road.walkers.lit[s]);
    let v = k === Room.Walker ? 6 - n * 0.8 : k === Room.Bench ? (hp < 0.6 || dark ? 5 : 1.5) : k === Room.Cart ? (road.purse > 40 ? 4 : 1) : k === Room.Named ? hp * 3 : k === Room.Fight ? hp * 2.6 : k === Room.Narrow ? 2.2 : 2;
    v = v * p.skills + ((dice * (i + 3) * 7.31) % 1) * 6 * (1 - p.skills);
    if (v > most) { most = v; best = i; }
  }
  return best;
}
function nearest(g: Game, x: number, z: number) { const q = everybody(); let best = -1, d = Infinity; for (let i = 0; i < q.count; i++) { const e = q.ids[i]!, r = Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z); if (!g.world.has(e, Corpse) && r < d) { d = r; best = e; } } return best; }
let took = -1, at = -1;
export const walks = (g: Game, p: Profile, x: number, z: number): Wish | null => {
  const rooms = roomsOf(g), r = rooms[road.room]!, hill = g.dungeon.road!.hill, dx = Math.round(Math.sin(r.enter.rot)), dz = Math.round(Math.cos(r.enter.rot));
  if (road.stage === Stage.Walk || road.stage === Stage.Arrive) return wish('in', r.x, r.z, 1.5, true);
  if (road.stage === Stage.Hill) return wish('up the hill', hill.x, hill.z, 1);
  if (road.stage === Stage.Rest || road.stage === Stage.Choose) {
    if (road.stage === Stage.Rest) {
      if (road.kind === Room.Bench && road.bench === 0) { const dark = road.walkers.who.findIndex((w, i) => w >= 0 && !road.walkers.lit[i]); atBench(dark >= 0 && Health.hp[g.player]! > Health.max[g.player]! * 0.5 ? dark : -1); }
      if (road.kind === Room.Cart) for (const want of [3, 1, 0, 2]) { const i = road.wares.indexOf(want); if (i >= 0 && !road.sold[i] && canBuy(g, i) && (want !== 1 || Health.hp[g.player]! < Health.max[g.player]! * 0.7)) { buy(i); break; } }
      if (road.scene !== Scene.None && !road.touched && road.since < 12) return wish('what is that', road.sceneX, road.sceneZ, 0.8);
    }
    if (at !== road.room) { at = road.room; took = arm(g, p, g.time); }
    const n = rooms[road.choices.room[Math.min(took, road.choices.n - 1)]!]!; return wish(`arm${took}.${road.room}`, n.x, n.z, 1.5);
  }
  if (road.kind === Room.Narrow) {
    // Forward, unless something is about to come over the next few steps.
    const X = road.across, long = dz ? r.d : r.w, past = (x - r.enter.x) * dx + (z - r.enter.z) * dz; let wait = false;
    if (p.skills > 0.5) for (let i = 0; i < CROSSING; i++) if (X.on[i]) { const gone = Math.max(0, crossed(g, i)), qx = X.x[i]! + X.dx[i]! * gone, qz = X.z[i]! + X.dz[i]! * gone, along = (x - qx) * X.dx[i]! + (z - qz) * X.dz[i]!, off = Math.abs((x - qx) * X.dz[i]! - (z - qz) * X.dx[i]!); if (along > -1 && along < 9 && off < 3.2 && off > 1) wait = true; }
    if (wait) return wish('wait', x, z, 0.5, true);
    const to = Math.min(long - 2.6, past + 5), side = r.narrow!.what === 'barrels' ? 1.5 : 0;
    return wish('over', r.enter.x + dx * to + dz * side, r.enter.z + dz * to - dx * side, 0.6, true);
  }
  if (road.kind === Room.Last && road.ending === 2 && (crowdAt(g, x, z, 3) === 0 || (p.skills > 0.5 && road.gust.at > 0 && road.gust.walked < 7))) { const a = g.time * 0.9, w = Math.min(r.w, r.d) / 2 - 4; return wish('keep walking', r.x + Math.sin(a) * w, r.z + Math.cos(a) * w, 0.3, p.skills > 0.5 && road.gust.at > 0); }
  // One of them has gone for a light: whoever has eyes goes back for it. And whoever has ears keeps walking while the wind comes.
  if (road.stage === Stage.Fight) for (let i = 0; i < road.wanted.length; i++) if (road.wanted[i] && ((i * 7.7 + Math.floor(g.time / 6) * 3.31) % 1) < p.skills) return wish('to the light', road.walkers.x[i]!, road.walkers.z[i]!, 1.2, true);
  if (road.stage === Stage.Fight && road.gust.at > 0 && road.gust.walked < 6 && p.skills > 0.5) { const a = g.time * 0.9, w = Math.min(r.w, r.d) / 2 - 4; return wish('keep walking', r.x + Math.sin(a) * w, r.z + Math.cos(a) * w, 0.3, true); }
  // Somebody is still about and does not come: she goes and looks.
  if (road.stage === Stage.Fight && road.since > 20) { const e = nearest(g, x, z); if (e >= 0) return wish('look for them', Transform.x[e]!, Transform.z[e]!, 1.5); }
  return wish('stand', r.x, r.z, 3);
};

export interface Walked { won: boolean; home: number; seconds: number; stage: number; why: string; purse: number; joined: number; out: number; least: number; stubs: number; ending: number }
/** Where lights went out, and how long each kind took: by Room, the three last gates after it. */
export const tally = { out: new Float64Array(12), took: new Float64Array(12), n: new Float64Array(12), lost: new Float64Array(12), wants: new Float64Array(12) };
const slot = () => (road.kind === Room.Last ? 7 + Math.max(0, road.ending) : road.kind);
let last: Simulation | null = null;
export function walk(seed: number, round = 1, who = 'average', cls = 0, night = 5, area = seed % 5, tell = false, save: Partial<Save> = {}, ready: (g: Game) => void = () => {}): Walked {
  last?.g.world.reset(); at = took = -1;
  const d = generate(seed, area, JobId.Home), g = newGame(d, createLocalNav(d), seed, { ...newSave(cls), night, nightsDone: night - 1, job: { id: JobId.Home, round, seed }, ...save }), sim = new Simulation(g, jobSystems);
  sim.init(); last = sim; dress(g, night, seed); ready(g);
  const p = PROFILES[who]!, bot = new Bot(g, p, seed), news = g.events.reader(), j = g.level.job!; let joined = 0, out = 0, least = 1, since = 0, was = -1;
  bot.job = (x, z) => (j.stage === 1 ? walks(g, p, x, z) : null);
  for (let i = 0; i < 60 * 2400 && g.level.state !== 'ended'; i++) {
    if (j.stage === 1) bot.step(); else g.input.held = g.input.pressed = 0;
    sim.step(1 / 60);
    if (j.stage === 1 && road.stage < Stage.Hill) { tally.took[slot()]! += 1 / 60; if (was !== road.room && road.stage > Stage.Walk) { was = road.room; tally.n[slot()]!++; } }
    if (j.stage === 1) least = Math.min(least, Health.hp[g.player]! / Health.max[g.player]!);
    while (news.next()) if (g.events.type[news.i] === Ev.Job) {
      const c = g.events.c[news.i]!, b = g.events.b[news.i]!, v = g.events.v[news.i]!;
      if (c === RoadNews.Joined) joined++; if (c === RoadNews.Wants) tally.wants[slot()]!++; if (c === RoadNews.Gust && b === 1 && road.gust.walked < 5) tally.lost[9]!++; if (c === RoadNews.WentOut) { out++; tally.out[slot()]!++; }
      if (tell && c === RoadNews.NextStretch) { console.log(`    ${j.seconds.toFixed(0).padStart(4)} s, the last took ${(j.seconds - since).toFixed(0)}  ${b + 1} ${ROOM_KINDS[v]}${road.scene >= 0 ? ' scene ' + road.scene : ''}${road.ending >= 0 ? ' ' + ENDING_IDS[road.ending] : ''}  life ${(Health.hp[g.player]! / Health.max[g.player]! * 100).toFixed(0)}%  behind ${lights()}  drinks ${g.ps.chrism}  purse ${road.purse}`); since = j.seconds; }
      else if (tell && (c === RoadNews.WentOut || c === RoadNews.LitAgain || c === RoadNews.GotUp || c === RoadNews.Bought)) console.log(`           ${Object.entries(RoadNews).find((q) => q[1] === c)![0]} ${b}`);
    }
  }
  const won = j.stage === 2;
  return { won, home: road.home, seconds: j.seconds, stage: road.stretch, why: won ? '' : g.ps.dead ? `went out at ${road.stretch + 1} ${ROOM_KINDS[road.kind]}` : `STUCK at ${road.stretch + 1} ${ROOM_KINDS[road.kind]} stage ${road.stage} ${bot.doing} x ${Transform.x[g.player]!.toFixed(1)} z ${Transform.z[g.player]!.toFixed(1)} up ${crowdAt(g, 0, 0, 999)}`, purse: j.pennies, joined, out, least, stubs: j.stubs, ending: road.ending };
}

if (import.meta.main) {
  const arg = (n: string, or: string) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1] ?? or; }, tell = process.argv.includes('--tell');
  const seeds = +arg('seeds', '6'), from = +arg('from', '1'), night = +arg('night', '5'), area = +arg('area', '-1');
  for (const round of arg('round', '1').split(',').map(Number)) for (const c of arg('class', 'mix') === 'all' ? CLASS_KEYS : [arg('class', 'mix')]) for (const who of arg('who', 'careless,average,good').split(',')) {
    const all = Array.from({ length: seeds }, (_, i) => { const seed = from + i, r = walk(seed, round, who, c === 'mix' ? i % 6 : classNamed(c), night, area >= 0 ? area : seed % 5, tell); if (tell || r.why.startsWith('STUCK')) console.log(`  ${who} ${seed} ${AREA_KEYS[area >= 0 ? area : seed % 5]}: ${r.won ? `home with ${r.home}` : r.why}, ${(r.seconds / 60).toFixed(1)} min`); return r; });
    console.log('  ' + [...ROOM_KINDS.slice(0, 7), ...ENDING_IDS].map((k, i) => `${k} ${tally.n[i]}: ${(tally.took[i]! / Math.max(1, tally.n[i]!)).toFixed(0)}s out ${tally.out[i]} of ${tally.wants[i]}`).join(', ')); if (tell) console.log(`  gusts that found her standing ${tally.lost[9]}`); tally.out.fill(0); tally.took.fill(0); tally.n.fill(0); tally.wants.fill(0);
    const won = all.filter((r) => r.won), mean = (f: (r: Walked) => number, of = all) => of.reduce((n, r) => n + f(r), 0) / Math.max(1, of.length);
    console.log(`${round} ${c.padEnd(8)} ${who.padEnd(9)} home ${won.length}/${all.length}  lights ${won.map((r) => r.home).sort().join('')}  ${mean((r) => r.seconds / 60, won).toFixed(1)} min  joined ${mean((r) => r.joined).toFixed(1)}  went out ${mean((r) => r.out).toFixed(1)}  least life ${(mean((r) => r.least) * 100).toFixed(0)}%  pennies ${mean((r) => r.purse).toFixed(0)}  ${all.filter((r) => !r.won).map((r) => r.why.slice(0, 40)).join('; ')}`);
  }
}
