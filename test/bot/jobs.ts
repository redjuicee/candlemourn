/**
 * Plays the small jobs (docs/JOBS.md) with every kind of player and prints how it went.
 *   node test/bot/jobs.ts --job toll [--seeds 12] [--round 1] [--who careless,average,good] [--class ringer] [--night 1] [--set jobs.TOLL.radius=2]
 * How each job is played is one line in HOW: where she would like to be now, and whether that is worth leaving a fight for.
 */
import { Ev } from '../../src/core/events.ts';
import { Fighter, Health, Model, Transform } from '../../src/game/components.ts';
import { JOB_AREA, JOB_KEYS, JobId, TOLL } from '../../src/game/data/jobs.ts';
import { STEP, type Game } from '../../src/game/game.ts';
import { Rarity, Side, SLOT_COUNT } from '../../src/game/ids.ts';
import { findsOf, rollItem, slotOf, strengthenItem } from '../../src/game/keepsakes.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { COINS, coins } from '../../src/game/jobs/toll.ts';
import { chooseAtWake, DRIPS, drips, wake } from '../../src/game/jobs/wake.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { jobSystems } from '../../src/game/systems.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { NIGHT } from '../../src/game/data/home.ts';
import { growth } from '../../src/game/data/home.ts';
import { classNamed } from './kits.ts';
import { learnAtRandom } from './learn.ts';
import { Bot } from './player.ts';
import { PROFILES, type Profile } from './profiles.ts';
import { trySettings } from './rig.ts';

export type Wish = { key: string; x: number; z: number; near: number; stay: number; urgent: boolean };
export type How = (g: Game, p: Profile, x: number, z: number) => Wish | null;
/** How many of the dead stand within r of a place. */
export function crowdAt(g: Game, x: number, z: number, r: number) { const q = g.world.query(Fighter, Health); let n = 0; for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Fighter.side[e] === Side.Dead && Health.hp[e]! > 0 && Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z) < r) n++; } return n; }

const toll: How = (g, p, x, z) => {
  const j = g.level.job!, m = g.dungeon.job!.marks[0]!, d = Math.hypot(m.x - x, m.z - z), near = crowdAt(g, x, z, 4);
  // A penny a few steps off, when the gate wants it.
  if (j.danger < 0.92) { let best = -1, least = 2 + 4 * p.skills; for (let i = 0; i < COINS; i++) if (coins.till[i]! > g.time) { const r = Math.hypot(coins.x[i]! - x, coins.z[i]! - z); if (r < least) { least = r; best = i; } } if (best >= 0 && near < 4) return { key: `coin${best}`, x: coins.x[best]!, z: coins.z[best]!, near: 0.8, stay: 0, urgent: true }; }
  // They are at the gate, and she is not.
  if (p.skills > 0.5 && d > 6 && crowdAt(g, m.x, m.z, 3.5) > 0) return { key: 'gate', x: m.x + (x - m.x) / d * 3, z: m.z + (z - m.z) / d * 3, near: 1, stay: 0, urgent: true };
  if (p.skills > 0.5) for (const [i, l] of g.level.arenaLamps.entries()) if (!l.lit && Math.hypot(l.x - x, l.z - z) < 11 && near === 0 && j.seconds > 4) return { key: `fire${i}`, x: l.x, z: l.z, near: TOLL.fire.near - 0.5, stay: 0, urgent: true };
  return { key: 'wait', x: m.x + (g.dungeon.job!.x - m.x) * 0.35, z: m.z + (g.dungeon.job!.z - m.z) * 0.35, near: 1.5, stay: 0, urgent: false };
};
/** Wax a few steps off, when it is not in the thick of them; a lantern when nobody is near; else the open grass between the bier and the lanterns. */
const vigil: How = (g, p, x, z) => {
  const m = g.dungeon.job!, near = crowdAt(g, x, z, 4);
  let best = -1, least = 3 + 7 * p.skills;
  for (let i = 0; i < DRIPS; i++) if (drips.n[i]! > 0) { const r = Math.hypot(drips.x[i]! - x, drips.z[i]! - z); if (r < least && (near < 3 || r < 4)) { least = r; best = i; } }
  if (best >= 0 && least > 2.6) return { key: `wax${best}`, x: drips.x[best]!, z: drips.z[best]!, near: 2, stay: 0, urgent: true };
  if (p.skills > 0.5 && near === 0) for (const [i, l] of g.level.arenaLamps.entries()) if (!l.lit && Math.hypot(l.x - x, l.z - z) < 7) return { key: `lamp${i}`, x: l.x, z: l.z, near: 1.4, stay: 0, urgent: true };
  return { key: 'wait', x: m.x + 3, z: m.z + 4, near: 4, stay: 0, urgent: false };
};
/** By JobId. */
export const HOW: (How | null)[] = [null, toll, null, null, null, vigil];

/** Nobody asks her before she has been out for a night: she wears what so many nights leave (docs/ECONOMY.md), strengthened a little by Maud, with a year in the trade for each. */
export function dress(g: Game, night: number, seed: number) {
  const { ps } = g, level = 4 + NIGHT.items * growth(night);
  for (let s = 0; s < SLOT_COUNT; s++) { const own = findsOf(ps.cls).filter((b) => slotOf(b) === s); if (own.length) ps.equipped[s] = rollItem(g.rng, own[g.rng.int(0, own.length)]!, s < 5 || night > 2 ? Rarity.Kept : Rarity.Plain, level); }
  for (const it of ps.equipped) if (it) for (let i = 0; i < Math.min(4, Math.floor(night * 0.7)); i++) strengthenItem(it);
  if (night > 1) learnAtRandom(g, seed, night);
  ps.itemsVersion++; refreshStats(g); Health.hp[g.player] = Health.max[g.player]!;
}
export interface Played { won: boolean; seconds: number; score: number; stubs: number; least: number; why: string }
/** What the Wake came to, the last time it was played. */
export const tale = { rings: 0, finished: 0, at: [] as number[], /** What hurt her, by ModelId; the last is whoever is gone by then. */ by: new Float64Array(64) };
let last: Simulation | null = null;
export function playJob(job: number, round: number, seed: number, who: string, cls = 0, night = 1, ready: (g: Game) => void = () => {}): Played {
  last?.g.world.reset();
  const d = generate(seed, JOB_AREA[job]!, job), g = newGame(d, createLocalNav(d), seed, { ...newSave(cls), night, nightsDone: night - 1, job: { id: job, round, seed } }), sim = new Simulation(g, jobSystems);
  sim.init(); last = sim;
  dress(g, night, seed); ready(g);
  const p = PROFILES[who]!, bot = new Bot(g, p, seed), how = HOW[job], j = g.level.job!;
  bot.job = (x, z) => (j.stage === 1 && how ? how(g, p, x, z) : null);
  let least = 1, picked = 0; tale.at = []; tale.by.fill(0); const news = g.events.reader();
  for (let i = 0; i < 60 * (job === JobId.Wake ? 1500 : 480) && g.level.state !== 'ended'; i++) {
    if (j.stage === 0 && g.run.offers.length && g.time > picked) { g.commands.takeKindness(g.rng.int(0, g.run.offers.length)); picked = g.time + 1; }
    if (job === JobId.Wake && wake.rings > tale.at.length) tale.at.push(Math.round(j.seconds));
    if (j.asks > 0) { if (j.asks > 0.6) chooseAtWake(g.rng.int(0, wake.offered)); sim.step(STEP); continue; }
    if (j.stage > 0) bot.step();
    sim.step(STEP);
    if (job === JobId.Wake) while (news.next()) { const i = news.i, ev = g.events; if (ev.type[i] === Ev.Hit && ev.a[i] === g.player) { const by = ev.b[i]!; tale.by[by >= 0 ? Model.id[by]! : 63] = tale.by[by >= 0 ? Model.id[by]! : 63]! + ev.v[i]!; } }
    if (j.stage === 1) least = Math.min(least, Health.hp[g.player]! / Health.max[g.player]!);
  }
  tale.rings = wake.rings; tale.finished = wake.finished;
  return { won: j.stage === 2, seconds: j.seconds, score: j.score, stubs: j.stubs, least, why: j.stage === 2 ? '' : g.ps.dead ? 'went out' : 'lost' };
}

if (import.meta.main) {
  const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
  const job = JOB_KEYS.indexOf(arg('job', 'toll') as 'toll'), round = +arg('round', '1'), seeds = +arg('seeds', '12');
  if (job < 1) throw new Error(`no job called ${arg('job', '')}`);
  await trySettings(arg('set', '').split(',').filter(Boolean));
  for (const who of arg('who', 'careless,average,good').split(',')) {
    const all = Array.from({ length: seeds }, (_, i) => playJob(job, round, i + 1, who, classNamed(arg('class', 'mourner')), +arg('night', '1'))), won = all.filter((r) => r.won), mid = (l: number[]) => (l.length ? l.sort((a, b) => a - b)[Math.floor(l.length / 2)]! : 0);
    console.log(`${JOB_KEYS[job]} ${round} ${who.padEnd(9)} done ${won.length}/${seeds}  stubs ${[1, 2, 3].map((s) => won.filter((r) => r.stubs === s).length).join('/')}  score ${mid(won.map((r) => r.score))}  seconds ${mid(all.map((r) => r.seconds)).toFixed(0)}  least health ${(mid(all.map((r) => r.least)) * 100).toFixed(0)}%  ${['went out', 'lost'].map((w) => `${w} ${all.filter((r) => r.why === w).length}`).join(', ')}`);
  }
}
