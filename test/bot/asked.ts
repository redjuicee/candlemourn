/**
 * The fifteen who were asked after, each on a night of their own: how long the fight is, what it costs, whether she wins it.
 *   node test/bot/asked.ts [--who careless,average,good] [--class mourner,ringer] [--asked 0,1,2] [--night 8] [--seeds 2]
 * She begins beside their hall in the things of that night (kept ones, with coats of wax), and is not healed by any lamp on the way.
 */
import { Ev } from '../../src/core/events.ts';
import { Health, Motion, Transform } from '../../src/game/components.ts';
import { forced, placeOf } from '../../src/game/askedafter.ts';
import { ASKED } from '../../src/game/data/asked.ts';
import { STEP } from '../../src/game/game.ts';
import { CLASS_KEYS } from '../../src/game/ids.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { AskedNews, tonightsOne as ONE } from '../../src/game/systems/asked.ts';
import { Bot } from './player.ts';
import { dress } from './jobs.ts';
import { PROFILES } from './profiles.ts';
import { loadRig } from './rig.ts';

export interface Met { found: boolean; seconds: number; outs: number; lost: number; at: number }
export function meet(who: number, profile: string, cls: number, night: number, seed: number, most = 240): Met {
  forced.who = who;
  const rig = loadRig(false, placeOf(who)), sim = rig.make(seed, undefined, cls, night), { g } = sim, { ps } = g, bot = new Bot(g, PROFILES[profile]!, seed), news = g.events.reader();
  forced.who = -1;
  dress(g, night, seed);
  sim.step(STEP); g.home.inside = false; ps.level = 4; refreshStats(g);
  const spot = new Float32Array(2), out: Met = { found: false, seconds: 0, outs: 0, lost: 0, at: -1 }, p = g.player;
  // Ten steps off, where the floor lets her stand.
  for (let i = 0; i < 24; i++) { const a = i * 2.399, d = 12 - i * 0.2, x = ONE.x + Math.sin(a) * d, z = ONE.z + Math.cos(a) * d; if (!g.nav.nearestFree(x, z, 0.6, spot) || !g.nav.lineClear(ONE.x, ONE.z, spot[0]!, spot[1]!, 0.3)) continue; Transform.x[p] = Transform.px[p] = spot[0]!; Transform.z[p] = Transform.pz[p] = spot[1]!; Motion.vx[p] = Motion.vz[p] = 0; break; }
  Health.hp[p] = Health.max[p]!; ps.flame = ps.flameMax; bot.asks = true;
  let met = 0;
  for (let t = 0; t < most / STEP && !out.found; t++) {
    bot.step(); sim.step(STEP);
    while (news.next()) {
      const i = news.i, type = g.events.type[i];
      if (type === Ev.Asked && g.events.c[i] === AskedNews.Met) met = g.time;
      else if (type === Ev.Asked && g.events.c[i] === AskedNews.Found) { out.found = true; out.seconds = g.time - (met || g.time); }
      else if (type === Ev.PlayerDead) out.outs++;
      else if (type === Ev.Hit && g.events.a[i] === p) out.lost += g.events.v[i]! / Health.max[p]!;
    }
  }
  if (!out.found) out.at = ONE.e ? Health.hp[g.world.deref(ONE.e)]! / Health.max[g.world.deref(ONE.e)]! : 1;
  return out;
}

if (process.argv[1]?.endsWith('bot/asked.ts')) {
  const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
  const who = arg('asked', ASKED.map((_, i) => i).join(',')).split(',').map(Number), night = Number(arg('night', '8')), seeds = Number(arg('seeds', '2'));
  for (const w of who) {
    const row: string[] = [];
    for (const c of arg('class', 'mourner,ringer').split(',')) for (const profile of arg('who', 'careless,average,good').split(',')) {
      let found = 0, seconds = 0, outs = 0, lost = 0, left = 0;
      for (let s = 1; s <= seeds; s++) { const m = meet(w, profile, (CLASS_KEYS as readonly string[]).indexOf(c), night, s); if (m.found) { found++; seconds += m.seconds; } else left += m.at; outs += m.outs; lost += m.lost; }
      row.push(`${c.slice(0, 3)} ${profile.slice(0, 4)} ${found}/${seeds} ${found ? Math.round(seconds / found) + 's' : `left ${(left / seeds).toFixed(2)}`} out ${(outs / seeds).toFixed(1)} lost ${(lost / seeds).toFixed(1)}`);
    }
    console.log(ASKED[w]!.id.padEnd(10), row.join(' | '));
  }
}
