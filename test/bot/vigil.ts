/**
 * The Wake in things really earned, and without effort: from saves of nights that were lived (SAVES=folder of economy.ts), by the test player or by somebody who hardly does anything.
 *   node test/bot/vigil.ts /tmp/saves [--classes eater] [--nights 3,12,40] [--play good,idle,stand,spam,run] [--seeds 2] [--likes thread,second] [--ways 62] [--limit 40] [--set wake...] [--out rows.json]
 * idle: no hand on anything. stand: never moves, the left button held on whoever is nearest. spam: the same with every skill as soon as it is ready. run: round and round the bier, no blow.
 * Whoever plays, the kindness is chosen at random, or by --likes. --limit: minutes until it is called endless.
 */
import { readdirSync, readFileSync, writeFileSync, writeSync } from 'node:fs';
import { Corpse, Fighter, Health, Transform } from '../../src/game/components.ts';
import { JOB_AREA, JobId } from '../../src/game/data/jobs.ts';
import { KINDNESS_IDS } from '../../src/game/data/nights.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { Side } from '../../src/game/ids.ts';
import { chooseAtWake, wake } from '../../src/game/jobs/wake.ts';
import { Simulation } from '../../src/game/run.ts';
import { readSave } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { jobSystems } from '../../src/game/systems.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { asked, PLAY } from './economy.ts';
import { HOW } from './jobs.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';
import { trySettings } from './rig.ts';

export interface VigilRow { cls: string; night: number; play: string; seed: number; seconds: number; rings: number; finished: number; stubs: number; ended: boolean; order: string[]; at: number[]; least: number }
const SKILLS = [Button.Second, Button.Q, Button.W, Button.E, Button.R];
/** Whoever of the dead is nearest, or -1. */
function nearest(g: Game, x: number, z: number) { const q = g.world.query(Fighter, Health); let b = -1, l = Infinity; for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Fighter.side[e] !== Side.Dead || g.world.has(e, Corpse)) continue; const d = (Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2; if (d < l) { l = d; b = e; } } return b; }

let last: Simulation | null = null;
export function vigil(text: string, seed: number, play: string, likes: readonly string[] = [], minutes = 40): Omit<VigilRow, 'cls' | 'night' | 'play' | 'seed'> {
  last?.g.world.reset();
  const s = asked(readSave(text)!)!; s.job = { id: JobId.Wake, round: 1, seed };
  const d = generate(seed, JOB_AREA[JobId.Wake]!, JobId.Wake), g = newGame(d, createLocalNav(d), seed, readSave(JSON.stringify(s))!), sim = new Simulation(g, jobSystems);
  sim.init(); last = sim;
  const p = PROFILES[play], bot = p ? new Bot(g, p, seed) : null, how = HOW[JobId.Wake]!, j = g.level.job!, { input } = g, m = d.job!, order: string[] = [], at: number[] = [];
  if (bot) bot.job = (x, z) => (j.stage === 1 ? how(g, p!, x, z) : null);
  const best = (kinds: ArrayLike<number>, n: number) => { let b = g.rng.int(0, n), v = 0; for (let i = 0; i < n; i++) { const k = likes.indexOf(KINDNESS_IDS[kinds[i]!]!), w = k < 0 ? 0 : likes.length - k; if (w > v) { v = w; b = i; } } return b; };
  let picked = 0, least = 1;
  for (let i = 0; i < 60 * 60 * (minutes + 2) && g.level.state !== 'ended' && j.stage < 2 && j.seconds < minutes * 60; i++) {
    if (j.stage === 0 && g.run.offers.length && g.time > picked) { const k = best(g.run.offers.map((o) => o.kind), g.run.offers.length); order.push(KINDNESS_IDS[g.run.offers[k]!.kind]!); g.commands.takeKindness(k); picked = g.time + 1; }
    if (j.asks > 0) { if (j.asks > 0.6) { const k = best(wake.kinds, wake.offered); order.push(KINDNESS_IDS[wake.kinds[k]!]!); at.push(Math.round(j.seconds)); chooseAtWake(k); } sim.step(STEP); continue; }
    if (j.stage > 0) {
      const x = Transform.x[g.player]!, z = Transform.z[g.player]!;
      if (bot) bot.step();
      else if (play === 'run') { const a = Math.atan2(x - m.x, z - m.z) + 0.5, r = 7.5; input.aimX = m.x + Math.sin(a) * r; input.aimZ = m.z + Math.cos(a) * r; input.hover = 0; if (!(input.held & Button.Move)) input.pressed |= Button.Move; input.held = Button.Move; }
      else if (play !== 'idle') {
        const e = nearest(g, x, z); if (e >= 0) { input.aimX = Transform.x[e]!; input.aimZ = Transform.z[e]!; }
        if (!(input.held & Button.Move)) input.pressed |= Button.Move;
        input.held = Button.Move | Button.Stand;
        if (play === 'spam' && i % 20 === 0) input.pressed |= SKILLS[(i / 20) % 5]!;
        if (play === 'spam' && Health.hp[g.player]! < Health.max[g.player]! * 0.4 && i % 60 === 0) input.pressed |= Button.Drink;
      }
    }
    sim.step(STEP);
    if (j.stage === 1) least = Math.min(least, Health.hp[g.player]! / Health.max[g.player]!);
  }
  return { seconds: j.seconds, rings: wake.rings, finished: wake.finished, stubs: j.stubs, ended: j.stage > 1 || g.level.state === 'ended', order, at, least };
}

if (import.meta.main) {
  const dir = process.argv[2]!, arg = (n: string, or: string) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1] ?? or; }, list = (n: string, or: string) => arg(n, or).split(',').filter(Boolean);
  await trySettings(list('set', '')); PLAY.ways = Number(arg('ways', '0')); PLAY.mended = Number(arg('mended', '0'));
  const nights = list('nights', '3,12,40').map(Number), plays = list('play', 'good,idle,stand,spam,run'), seeds = Number(arg('seeds', '2')), rows: VigilRow[] = [], clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  for (const f of readdirSync(dir).sort()) {
    const [cls, who, seed, night] = f.replace('.json', '').split('-') as [string, string, string, string];
    if (!nights.includes(+night) || who !== arg('who', 'good') || !list('classes', cls).includes(cls)) continue;
    const text = readFileSync(`${dir}/${f}`, 'utf8');
    for (const play of plays) for (let k = 0; k < seeds; k++) { const no = +seed * 1000 + +night * 10 + k, r = { cls, night: +night, play, seed: no, ...vigil(text, no, play, list('likes', ''), Number(arg('limit', '40'))) }; rows.push(r); if (!r.ended) writeSync(1, `ENDLESS ${cls} night ${night} ${play} ${no}: rings ${r.rings}, finished ${r.finished}, least ${r.least.toFixed(2)}: ${r.order.join(',')}\n`); }
  }
  for (const play of plays) for (const n of nights) { const a = rows.filter((r) => r.play === play && r.night === n).sort((x, y) => x.seconds - y.seconds); if (a.length) writeSync(1, `${[...new Set(a.map((r) => r.cls))].join(',').slice(0, 9).padEnd(9)} ${play.padEnd(9)} night ${String(n).padStart(2)} ${clock(a[0]!.seconds)} to ${clock(a.at(-1)!.seconds)}, middle ${clock(a[Math.floor(a.length / 2)]!.seconds)}, rings ${a.map((r) => r.rings).join(' ')}\n`); }
  const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify(rows));
}
