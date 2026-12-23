/**
 * Plays the Night of the Notice (docs/NOTICE.md) with every kind of player and prints how it went.
 *   node test/bot/notice.ts [--seeds 6] [--who careless,average,good] [--class all|mix|ringer] [--night 10] [--tell]
 */
import { Corpse, Fighter, Health, Transform } from '../../src/game/components.ts';
import { Ev } from '../../src/core/events.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { FIVE, Held, HELD_COUNT, isGift, isSkill, Room } from '../../src/game/data/notice.ts';
import { CLASS_KEYS, Side } from '../../src/game/ids.ts';
import type { Game } from '../../src/game/game.ts';
import { notice, NoticeNews, Stage } from '../../src/game/notice/state.ts';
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
/** Where she would like to be. */
export function wants(g: Game, x: number, z: number): Wish | null {
  const spec = g.dungeon.notice!, r = spec.rooms[notice.room]!;
  if (notice.stage === Stage.Gather) return wish('wait for them', r.x, r.z, 3);
  if (notice.stage === Stage.Walk) {
    if (notice.room === Room.Stair && notice.gone < FIVE) { const q = g.dungeon.gates[r.out]!, d = Math.hypot(r.leave.x - q.x, r.leave.z - q.z) || 1; return wish('to the door', q.x + (r.leave.x - q.x) / d * 2, q.z + (r.leave.z - q.z) / d * 2, 1, true); }
    const n = spec.rooms[notice.room + 1]!.enter; return wish(`in${notice.room}`, n.x + Math.sin(n.rot) * 1.6, n.z + Math.cos(n.rot) * 1.6, 0.8, true);
  }
  if (notice.stage === Stage.Down) return wish('out', spec.out.end.x, spec.out.end.z, 0.8, true);
  if (notice.stage === Stage.Fight && notice.since > 12 && crowdAt(g, x, z, 7) === 0) {
    const q = g.world.query(Fighter, Health); let best = -1, least = Infinity; for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Fighter.side[e] !== Side.Dead || g.world.has(e, Corpse)) continue; const d = Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z); if (d < least) { least = d; best = e; } }
    if (best >= 0) return wish('look for them', Transform.x[best]!, Transform.z[best]!, 1.5);
  }
  return wish('stand', r.x, r.z, 3);
}
/** Which of the two goes: the careless one says nothing half of the time, the good one lets the page go first, then what is worth less. */
export function lets(p: Profile, dice: number): 0 | 1 | -1 { const a = notice.offer[0]!, b = notice.offer[1]!; if (dice > 0.3 + p.skills) return -1; const dear = (h: number) => (h < 0 ? 99 : isGift(h) ? 5 : isSkill(h) ? (h === 0 ? 9 : h === 6 && p.skills > 0.9 ? 8 : 6) : 1); return dear(b) < dear(a) ? 1 : 0; }

export interface Told { over: boolean; why: string; kept: number; feast: number; before: number; helped: number; beats: number; whole: number; wentOut: boolean; rooms: number[]; longest: number; most: number }
let last: Simulation | null = null;
export function tell(seed: number, who = 'average', cls = 0, night = 10, aloud = false, save: Partial<Save> = {}, ready: (g: Game) => void = () => {}): Told {
  last?.g.world.reset();
  const d = generate(seed, 0, JobId.Notice), g = newGame(d, createLocalNav(d), seed, { ...newSave(cls), night, nightsDone: night - 1, job: { id: JobId.Notice, round: 1, seed }, ...save }), sim = new Simulation(g, jobSystems);
  sim.init(); last = sim; dress(g, night, seed); ready(g);
  const p = PROFILES[who]!, bot = new Bot(g, p, seed), news = g.events.reader(), j = g.level.job!, rooms: number[] = []; let helped = 0, from = 0, feast = 0, said = -1, most = 0;
  bot.job = (x, z) => (j.stage === 1 ? wants(g, x, z) : null);
  for (let i = 0; i < 60 * 1500 && g.level.state !== 'ended'; i++) {
    if (j.stage === 1 && notice.stage !== Stage.Dark) bot.step(); else g.input.held = g.input.pressed = 0;
    if (notice.offer[0]! >= 0 && said !== notice.beats) { said = notice.beats; const w = lets(p, bot.rng.next()); if (w !== -1) g.commands.letGo(w); }
    sim.step(1 / 60); if (i % 60 === 0) most = Math.max(most, sim.countEnemies());
    while (news.next()) if (g.events.type[news.i] === Ev.Notice) {
      const c = g.events.c[news.i]!, b = g.events.b[news.i]!, v = g.events.v[news.i]!;
      if (c === NoticeNews.HelpedUp) helped++; if (c === NoticeNews.Fight) from = notice.seconds; if (c === NoticeNews.Quiet) { rooms[b] = notice.seconds - from; if (b === Room.Hall) feast = rooms[b]!; }
      if (aloud && c !== NoticeNews.Does && c !== NoticeNews.Name && c !== NoticeNews.Step) console.log(`    ${notice.seconds.toFixed(0).padStart(4)} s  ${Object.entries(NoticeNews).find((q) => q[1] === c)![0]} ${b} ${v.toFixed(1)}  life ${(Health.hp[g.player]! / Health.max[g.player]! * 100).toFixed(0)}%  up ${sim.countEnemies()}`);
    }
  }
  const over = j.stage === 2, x = Transform.x[g.player]!, z = Transform.z[g.player]!;
  return { over, why: over ? '' : `STUCK room ${notice.room} stage ${notice.stage} for ${notice.since.toFixed(0)} s, ${bot.doing}, at ${x.toFixed(1)} ${z.toFixed(1)}, up ${sim.countEnemies()}`, kept: notice.kept, feast, before: notice.seconds - notice.kept, helped, beats: notice.beats, whole: notice.seconds, wentOut: notice.wentOut, rooms, longest: notice.longest, most };
}
export const nameOf = (h: number) => (h < 0 ? 'nothing' : isSkill(h) ? ['main', 'second', 'Q', 'W', 'E', 'R', 'step'][h]! : h >= Held.Gift && h < HELD_COUNT ? `${CLASS_KEYS[h - Held.Gift]}'s` : ['numbers', 'map', 'names', 'bar'][h - Held.Numbers]!);

if (import.meta.main) {
  const arg = (n: string, or: string) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1] ?? or; }, aloud = process.argv.includes('--tell');
  const seeds = +arg('seeds', '6'), from = +arg('from', '1'), night = +arg('night', '10');
  for (const c of arg('class', 'mix') === 'all' ? CLASS_KEYS : [arg('class', 'mix')]) for (const who of arg('who', 'careless,average,good').split(',')) {
    const all = Array.from({ length: seeds }, (_, i) => { const seed = from + i, k = c === 'mix' ? i % 6 : classNamed(c), r = tell(seed, who, k, night, aloud); if (aloud || r.why) console.log(`  ${who} ${seed} ${CLASS_KEYS[k]}: ${r.why || `held ${r.kept.toFixed(0)} s, ${r.beats} beats, ${r.wentOut ? 'went out' : 'let go of the last'}, longest ${nameOf(r.longest)}`}`); return r; });
    const mean = (f: (r: Told) => number) => all.reduce((n, r) => n + f(r), 0) / all.length;
    console.log(`${c.padEnd(8)} ${who.padEnd(9)} held ${mean((r) => r.kept).toFixed(0)} s (${all.map((r) => r.kept.toFixed(0)).join(' ')})  beats ${mean((r) => r.beats).toFixed(1)}  let go of the last ${all.filter((r) => !r.wentOut).length}/${all.length}  feast ${mean((r) => r.feast).toFixed(0)} s  rooms ${[1, 2, 3, 4].map((k) => mean((r) => r.rooms[k] ?? 0).toFixed(0)).join('/')}  before ${mean((r) => r.before / 60).toFixed(1)} min  helped up ${mean((r) => r.helped).toFixed(1)}  most ${mean((r) => r.most).toFixed(0)}  whole ${mean((r) => r.whole / 60).toFixed(1)} min`);
  }
}
