/** How the test player does the Top Orchard and the Sea Gate, and a table of how it went: node test/bot/jobs2.ts --job orchard --seeds 8 --who careless,average,good --round 1 */
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { Health } from '../../src/game/components.ts';
import { ORCHARD, SEAGATE } from '../../src/game/data/jobs2.ts';
import { JOB_AREA, JOB_KEYS } from '../../src/game/data/jobs.ts';
import { Apple, coldAt, picking as O } from '../../src/game/jobs/orchard.ts';
import { Lies, sea as G } from '../../src/game/jobs/gate.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, readSave } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { jobSystems } from '../../src/game/systems.ts';
import { CLASS_COUNT } from '../../src/game/ids.ts';
import { classNamed } from './kits.ts';
import { Bot, type Goal } from './player.ts';
import { dress } from './jobs.ts';
import { PROFILES } from './profiles.ts';

const goal = (key: string, x: number, z: number, near: number): Goal => ({ key, x, z, near, stay: 0 });

/** Four in her arms, or all there are near: to the cart. Else the nearest apple, and a dark lantern on the way. The careful one keeps lanterns up. */
/** Whoever has any sense finishes a few of them first when they stand close. */
const pressed = (b: Bot, near: number) => near >= (b.p.skills > 0.9 ? 4 : b.p.skills > 0.6 ? 5 : 9);
export function doOrchard(b: Bot, x: number, z: number, crowd: number): Goal | null {
  if (O.over || pressed(b, crowd)) return null;
  let apple = -1, near = 99, dark = -1, far = 99;
  for (let k = 0; k < O.is.length; k++) if (O.is[k] === Apple.Lies) { const d = Math.hypot(O.ax[k]! - x, O.az[k]! - z) + (coldAt(O.ax[k]!, O.az[k]!) ? 4 : 0); if (d < near) { near = d; apple = k; } }
  for (let i = 0; i < O.lit.length; i++) if (!O.lit[i]) { const d = Math.hypot(O.tx[i]! - x, O.tz[i]! - z); if (d < far) { far = d; dark = i; } }
  const home = Math.hypot(O.cartX - x, O.cartZ - z), care = b.p.skills;
  if (dark >= 0 && far < 1.8) return goal('light it', O.tx[dark]!, O.tz[dark]!, ORCHARD.light.near * 0.7);
  if (O.carried >= ORCHARD.apples.carry || (O.carried > 0 && (home < 4 || near > home + 5 || O.cart + O.carried >= ORCHARD.goal))) return goal('to the cart', O.cartX, O.cartZ, ORCHARD.apples.cart * 0.85);
  if (dark >= 0 && (O.nLit < 4 + care * 6 || near > 8) && far < near + 6 * care) return goal('light it', O.tx[dark]!, O.tz[dark]!, ORCHARD.light.near * 0.7);
  return apple >= 0 ? goal(`apple${apple}`, O.ax[apple]!, O.az[apple]!, 0.6) : null;
}
/** The wheel nearest to done, while the water is out; with it in, she fights. */
export function doGate(b: Bot, x: number, z: number, crowd: number): Goal | null {
  if (G.end === 1 || G.end === 2) return goal('up on the stone', G.stoneX, G.stoneZ, 0.9);
  if (G.end > 1 || pressed(b, crowd)) return null;
  let best = -1, most = -99;
  for (let i = 0; i < 3; i++) if (!G.done[i]) { const v = G.turned[i]! * 14 - Math.hypot(G.wx[i]! - x, G.wz[i]! - z) * 0.5; if (v > most) { most = v; best = i; } }
  if (best < 0) return null;
  if (G.high > 0.5 && b.p.skills < 0.9 && b.rng.chance(0.5)) return null;
  for (let i = 0; i < G.is.length; i++) if (G.is[i] !== Lies.None && G.high < 0.2 && Math.hypot(G.lx[i]! - x, G.lz[i]! - z) < 3) return goal(`thing${i}`, G.lx[i]!, G.lz[i]!, 0.6);
  return goal(`wheel${best}`, G.wx[best]!, G.wz[best]!, SEAGATE.wheel.near * 0.85);
}

/** By JobId. */
export const WORK: readonly (Bot['work'])[] = [null, null, null, doOrchard, doGate];
export interface JobRun { who: string; seed: number; won: boolean; seconds: number; score: number; stubs: number; hurt: number; note: string }
let last: Simulation | null = null;
export function playJob(job: number, round: number, seed: number, who: string, cls = 0, night = 4, watch?: (b: Bot) => void, picks = 3): JobRun {
  last?.g.world.reset();
  const d = generate(seed, JOB_AREA[job]!, job), g = newGame(d, createLocalNav(d), seed, readSave(JSON.stringify({ ...newSave(cls), night, nightsDone: night - 1, job: { id: job, round, seed } }))!), sim = new Simulation(g, jobSystems);
  sim.init(); last = sim; dress(g, night, seed);
  const bot = new Bot(g, PROFILES[who]!, seed); bot.work = WORK[job]!;
  let lost = 0, was = 0;
  // She takes one of three three times over before it begins, as everybody does (`picks`: how often). Until Dec 23 she stood there until it began without her.
  let picked = 0, taken = 0;
  for (let i = 0; i < 60 * 600 && g.level.state !== 'ended'; i++) {
    if (g.level.job!.stage === 0 && taken < picks && g.run.offers.length && g.time > picked) { g.commands.takeKindness(g.rng.int(0, g.run.offers.length)); picked = g.time + 1; taken++; }
    if (g.level.job!.stage < 2) bot.step(); else { g.input.held = g.input.pressed = 0; }
    sim.step(1 / 60); watch?.(bot);
    const hp = Health.hp[g.player]!; if (hp < was) lost += was - hp; was = hp;
  }
  const j = g.level.job!;
  return { who, seed, won: j.stage === 2, seconds: j.seconds, score: j.score, stubs: j.stubs, hurt: lost / Health.max[g.player]!, note: job === 3 ? `cart ${O.cart} left ${O.left.toFixed(0)} lit ${O.nLit}${g.ps.dead ? ' out' : ''}` : job === 4 ? `wheels ${G.nDone} floods ${G.floods} fish ${G.fish}${G.swept ? ' swept' : ''}${g.ps.dead ? ' out' : ''}` : '' };
}

if (import.meta.main) {
  const arg = (n: string, or: string) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1]!; };
  const job = JOB_KEYS.indexOf(arg('job', 'orchard') as 'toll'), seeds = Number(arg('seeds', '6')), named = arg('class', ''), which = named === '' ? -1 : /^\d+$/.test(named) ? Number(named) : classNamed(named), brief = process.argv.includes('--brief');
  for (const round of arg('round', '1').split(',').map(Number)) for (const who of arg('who', 'careless,average,good').split(',')) {
    const all: JobRun[] = [];
    for (let s = 1; s <= seeds; s++) { const r = playJob(job, round, s, who, which < 0 ? (s - 1) % CLASS_COUNT : which, Number(arg('night', '4')), undefined, Number(arg('picks', '3'))); all.push(r); if (!brief) console.log(`  ${who} ${s}: ${r.won ? 'done' : 'LOST'} ${r.seconds.toFixed(0)} s, score ${r.score}, hurt ${r.hurt.toFixed(1)}, ${r.note}`); }
    const won = all.filter((r) => r.won), mean = (f: (r: JobRun) => number, of = won) => (of.reduce((n, r) => n + f(r), 0) / Math.max(1, of.length));
    console.log(`${JOB_KEYS[job]} ${'I'.repeat(round)} ${who}: ${won.length}/${all.length} done, ${mean((r) => r.seconds, all).toFixed(0)} s, stubs ${mean((r) => r.stubs).toFixed(1)}, score ${mean((r) => r.score).toFixed(0)}, hurt ${mean((r) => r.hurt, all).toFixed(1)}`);
  }
}
