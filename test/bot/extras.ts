/**
 * The rooms that are only there on some nights, walked by the bot: from its hall in through the doorway, to what is to be done there, does it, and out again, with everybody in the room against her.
 *   node test/bot/extras.ts [--seeds 40] [--on 0,1,2,3,4] [--who average] [--class mourner]
 */
import { Health, Transform } from '../../src/game/components.ts';
import { EXTRA_SCENES, EVERY, Extra, MARKS, ROOMY } from '../../src/game/data/extras.ts';
import { STEP } from '../../src/game/game.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { extras as X } from '../../src/game/systems/extras.ts';
import { classNamed } from './kits.ts';
import { dress } from './jobs.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';
import { loadRig } from './rig.ts';

const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
const seeds = Number(arg('seeds', '40')), who = arg('who', 'average'), cls = classNamed(arg('class', 'mourner')), MOST = 100;
for (const area of arg('on', '0,1,2,3,4').split(',').map(Number)) {
  const rig = loadRig(false, area), rows = [0, 1].map(() => ({ walks: 0, stuck: [] as number[], seconds: 0, outs: 0, lost: 0 }));
  for (let s = 1; s <= seeds; s++) {
    const d = rig.dungeon(EVERY + ROOMY + s);
    for (let i = 0; i < (d.extras?.length ?? 0); i++) {
      const sim = rig.make(EVERY + ROOMY + s, d, cls, 4), { g } = sim, e = d.extras![i]!, row = rows[e.kind & 1]!, p = g.player, bot = new Bot(g, PROFILES[who]!, s);
      dress(g, 4, s); sim.step(STEP); g.home.inside = false; g.ps.level = 4; refreshStats(g);
      const at = (x: number, z: number) => ({ x: e.x + (1 - e.t) * x + e.t * z, z: e.z + e.t * x + (1 - e.t) * z }), out = at(0, 9.2), spot = new Float32Array(2);
      g.nav.nearestFree(out.x, out.z, 0.6, spot); Transform.x[p] = Transform.px[p] = spot[0]!; Transform.z[p] = Transform.pz[p] = spot[1]!;
      Health.hp[p] = Health.max[p]!; g.ps.flame = g.ps.flameMax;
      let part = 0, t = 0; const outside = { x: spot[0]!, z: spot[1]! };
      bot.job = () => {
        if (part === 0) {
          if (X.at[i]! >= 0) part = 1;
          else if (e.kind === Extra.Maps) { const k = MARKS.findIndex((_, n) => !(X.marks[i]! & (1 << n))), m = at(MARKS[k]![0], MARKS[k]![1]); return { key: `mark${k}`, ...m, near: 0.4, stay: 0, urgent: false }; }
          else { if (Math.hypot(Transform.x[p]! - e.at.x, Transform.z[p]! - e.at.z) < 1.5) g.commands.doExtra(); return { key: 'there', ...e.at, near: 0.9, stay: 0, urgent: false }; }
        }
        return { key: 'out', ...outside, near: 0.8, stay: 0, urgent: false };
      };
      for (; t < MOST; t += STEP) { bot.step(); sim.step(STEP); if (g.ps.dead) { row.outs++; break; } if (part === 1 && Math.hypot(Transform.x[p]! - outside.x, Transform.z[p]! - outside.z) < 1.4) break; }
      row.walks++; row.seconds += t; row.lost += 1 - Math.max(0, Health.hp[p]!) / Health.max[p]!; if (t >= MOST) row.stuck.push(s);
    }
  }
  rows.forEach((r, k) => console.log(`${EXTRA_SCENES[area * 2 + k]!.padEnd(10)} walked ${r.walks}, ${(r.seconds / Math.max(1, r.walks)).toFixed(0)} s each, life lost ${(r.lost / Math.max(1, r.walks)).toFixed(2)}, went out ${r.outs}, never came back out ${r.stuck.length ? r.stuck.join(' ') : 'none'}`));
}
