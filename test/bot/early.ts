/**
 * The first minutes of a first night: when each thing happens for the first time, in seconds of the game, for every class.
 *   node test/bot/early.ts [--seeds 6] [--who average] [--minutes 8] [--class all|ringer] [--each]
 * What it means for whoever sits there, and what the page adds to it, is in docs/EYES.md.
 */
import { Ev, HitFlag } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Model, Transform } from '../../src/game/components.ts';
import { STEP } from '../../src/game/game.ts';
import { CLASS_COUNT, CLASS_KEYS, ModelId, Side } from '../../src/game/ids.ts';
import { placeOnBar } from '../../src/game/data/skills.ts';
import { classNamed } from './kits.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';
import { loadRig } from './rig.ts';

const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
const FIRSTS = ['step', 'awake', 'blow', 'sign', 'hurt', 'finished', 'fifth', 'find', 'level2', 'q', 'level3', 'five', 'eight', 'chest', 'twomem', 'dog', 'lamp', 'kindness', 'lamp2', 'died'] as const;
type First = (typeof FIRSTS)[number];
const seeds = Number(arg('seeds', '6')), who = arg('who', 'average'), until = Number(arg('minutes', '8')) * 60, only = arg('class', 'all'), rig = loadRig(false, 0);
const mid = (l: number[]) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1]! : NaN; };
console.log(`${who}, ${seeds} seeds, seconds of the game, the middle one (and in how many it came at all, when not in all)`);
console.log(['class'.padEnd(9), ...FIRSTS.map((f) => f.padStart(9)), '  most awake in the first fight'].join(''));
for (let cls = 0; cls < CLASS_COUNT; cls++) {
  if (only !== 'all' && classNamed(only) !== cls) continue;
  const all = Object.fromEntries(FIRSTS.map((f) => [f, [] as number[]])) as Record<First, number[]>, many: number[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const sim = rig.make(seed, undefined, cls), { g } = sim, bot = new Bot(g, PROFILES[who]!, seed), ev = g.events.reader(), at: Partial<Record<First, number>> = {}, note = (f: First) => { at[f] ??= g.time; };
    const x = Transform.x[g.player]!, z = Transform.z[g.player]!, awake = new Set<number>(), up = new Set<number>(); let kills = 0, most = 0;
    while (g.time < until && (at.lamp2 === undefined || at.kindness === undefined)) {
      bot.step(); sim.step(STEP);
      if (Math.hypot(Transform.x[g.player]! - x, Transform.z[g.player]! - z) > 0.5) note('step');
      if (g.tick % 10 === 0) { let n = 0; const X = Transform.x[g.player]!, Z = Transform.z[g.player]!; for (const e of up) { if (!g.world.has(e, Corpse) && Health.hp[e]! > 0 && Math.hypot(Transform.x[e]! - X, Transform.z[e]! - Z) < 9) n++; } if (n >= 5) note('five'); if (n >= 8) note('eight'); }
      if (g.level.lampsLit >= 1) note('lamp'); if (g.level.lampsLit >= 2) note('lamp2'); if (g.ps.level >= 2) note('level2'); if (g.ps.level >= 3) note('level3');
      while (ev.next()) {
        const i = ev.i, a = g.events.a[i]!, b = g.events.b[i]!, c = g.events.c[i]!;
        switch (g.events.type[i]) {
          case Ev.Alert: note('awake'); if (a >= 0) up.add(a); if (a >= 0 && Model.id[a] === ModelId.Wickhound) note('dog'); if (kills < 5) { awake.add(a); most = Math.max(most, awake.size); } break;
          case Ev.Remembered: note('twomem'); break;
          case Ev.Hit: if (a === g.player) { if (!(c & HitFlag.Burn)) note('hurt'); } else if (a >= 0 && Fighter.side[a] === Side.Dead) note('blow'); break;
          case Ev.Telegraph: if (b !== undefined && a !== g.player) note('sign'); break;
          case Ev.Death: if (a !== g.player) { kills++; up.delete(a); awake.delete(a); note('finished'); if (kills === 5) note('fifth'); } break;
          case Ev.LootPickup: note('find'); break;
          case Ev.Cast: if (a === g.player && placeOnBar(c) === 2) note('q'); break;
          case Ev.ChestOpen: note('chest'); break;
          case Ev.Kindness: note('kindness'); break;
          case Ev.PlayerDead: note('died'); break;
        }
      }
    }
    for (const f of FIRSTS) if (at[f] !== undefined) all[f].push(at[f]!);
    many.push(most); if (process.argv.includes('--each')) console.log(`  seed ${seed}: ${FIRSTS.map((f) => `${f} ${at[f]?.toFixed(0) ?? '-'}`).join(', ')}, ${most} at once`);
  }
  console.log([CLASS_KEYS[cls]!.padEnd(9), ...FIRSTS.map((f) => `${all[f].length ? mid(all[f]).toFixed(0) : '-'}${all[f].length < seeds ? ` (${all[f].length})` : ''}`.padStart(9)), `  ${mid(many)}`].join(''));
}
