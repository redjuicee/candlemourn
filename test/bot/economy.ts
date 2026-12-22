/**
 * Plays the same Mourner through several nights in a row, with a home that the game does not have yet: money, merchants,
 * strengthening, a stash and things dropped on death. Everything that is new is done here, from outside, by the numbers in ECO.
 * Her level and Flame start over each night. What she wears, how far it is strengthened and her money stay.
 *   node test/bot/economy.ts [--seeds 12] [--nights 5] [--who careless,average,good] [--set home=0,night.hp=0.2] [--out file.json]
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Ev } from '../../src/core/events.ts';
import { Rng } from '../../src/core/math.ts';
import { Fighter, Health, Loot, Transform } from '../../src/game/components.ts';
import { AFFIX_VALUE, EFFECT_SCORE, ROLL, SECOND_AFFIX, SLOT_AFFIXES, SLOT_STAT } from '../../src/game/data/items.ts';
import { spawnEnemy, wakePack } from '../../src/game/enemies/index.ts';
import { spawnOsmer } from '../../src/game/enemies/osmer.ts';
import { STEP, type Affix, type Game, type Item } from '../../src/game/game.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { createLevelSystem } from '../../src/game/systems/level.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';
import { Recorder, type Ending } from './recorder.ts';
import { pct } from './summary.ts';

/** The proposal, in one place. docs/ECONOMY.md is written from this. */
export const ECO = {
  /** 0: no home at all, she only keeps what she wears from night to night. */
  home: 1,
  /** Money from the dead by ModelId, from a chest, and from Osmer. */
  dead: [0, 2, 2, 3, 4, 20, 0], chest: 25, osmer: 150,
  /** Money for a thing, and the price of one like it, per point of its score. */
  sell: 0.5, buy: 5,
  /** Strengthening: each step adds this share to every number on a thing. Cost of step n: first * growth ^ (n - 1). */
  plus: { share: 0.08, most: 5, first: 90, growth: 1.6 },
  /** Each night after the first: health and damage of the dead, health and damage of Osmer, money, and levels added to what is found. */
  night: { hp: 0.12, damage: 0.1, osmerHp: 0.1, osmerDamage: 0.1, money: 0, items: 1 },
  /** Osmer's health on every night, as a share of what the game gives him. */
  tough: 1.2,
  /** Whether loose things are dropped on death, and whether she goes back for them. */
  drop: 1, fetch: 1,
};

type Thing = Item & { plus?: number; bare?: number[] };
export interface Night {
  night: number; ending: Ending; seconds: number; boss: number; tries: number; deaths: number;
  /** Money: from the dead and chests and Osmer, from selling, spent on things, spent on strengthening, left at the end. */
  earned: number; sold: number; bought: number; strengthened: number; purse: number;
  /** On meeting Osmer the last time. */
  power: number; health: number; armour: number; steps: number;
  found: { rarity: number; level: number; score: number }[];
  /** Deaths with something loose: things dropped, fetched, lost, their sale value lost, and seconds from getting up to having them back. */
  dropped: number; droppedRare: number; fetched: number; lost: number; lostScore: number; fetchSeconds: number[]; deathsLoose: number;
  first: number; low: number;
}

const scoreOf = (a: readonly Affix[], effect: string | null) => Math.round(a.reduce((s, q) => s + q.value * AFFIX_VALUE[q.stat as keyof typeof AFFIX_VALUE].weight, 0) + (effect ? EFFECT_SCORE : 0));
function strengthen(it: Thing): Thing {
  const bare = it.bare ?? it.affixes.map((a) => a.value), plus = (it.plus ?? 0) + 1;
  const affixes = it.affixes.map((a, i) => ({ ...a, value: Math.round(bare[i]! * (1 + ECO.plus.share * plus)) }));
  return { ...it, plus, bare, affixes, score: scoreOf(affixes, it.effect) };
}
const stepCost = (it: Thing) => Math.round(ECO.plus.first * ECO.plus.growth ** (it.plus ?? 0));
function roll(rng: Rng, slot: number, level: number): Thing {
  const one = (id: keyof typeof AFFIX_VALUE): Affix => { const v = AFFIX_VALUE[id]; return { stat: id, value: Math.max(1, Math.round((v.base + v.perLevel * (level - 1)) * rng.range(ROLL.low, ROLL.high))), text: '' }; };
  const pool = SLOT_AFFIXES[slot]!, k = rng.int(0, pool.length), affixes = [one(SLOT_STAT[slot]!), one(pool[k]!)];
  if (rng.chance(SECOND_AFFIX)) affixes.push(one(pool[(k + rng.int(1, pool.length)) % pool.length]!));
  return { name: 'From the shop', slot, rarity: 1, level, line: '', affixes, effect: null, effectText: '', score: scoreOf(affixes, null) };
}

let last: Game | null = null;
export function campaign(who: string, seed: number, nights: number): Night[] {
  const out: Night[] = [], rng = new Rng(seed * 31 + 5);
  let worn: (Thing | null)[] = [null, null, null, null], purse = 0;
  for (let n = 0; n < nights; n++) {
    last?.world.reset();
    const N = ECO.night, d = generate(seed * 100 + n), g = newGame(d, createLocalNav(d), seed * 100 + n);
    last = g;
    const level = createLevelSystem({
      spawnEnemy(g, ...rest) { const e = spawnEnemy(g, ...rest); if (e >= 0) { Health.max[e] = Health.hp[e] = Health.max[e]! * (1 + N.hp * n); Fighter.power[e] = Fighter.power[e]! * (1 + N.damage * n); } return e; },
      spawnOsmer(g, x, z) { const e = spawnOsmer(g, x, z); if (e >= 0) { Health.max[e] = Health.hp[e] = Health.max[e]! * ECO.tough * (1 + N.osmerHp * n); Fighter.power[e] = Fighter.power[e]! * (1 + N.osmerDamage * n); } return e; },
      dropLoot, wakePack,
    });
    const sim = new Simulation(g, systems.map((s) => (s.name === 'level' ? level : s)));
    sim.init();
    const { ps } = g;
    ps.equipped = worn.slice(); refreshStats(g); Health.hp[g.player] = Health.max[g.player]!;
    const bot = new Bot(g, PROFILES[who]!, seed * 100 + n), rec = new Recorder(g, bot, seed), ev = g.events.reader(), seen = new Set<unknown>();
    const r: Night = { night: n + 1, ending: 'too long', seconds: 0, boss: 0, tries: 0, deaths: 0, earned: 0, sold: 0, bought: 0, strengthened: 0, purse: 0, power: 0, health: 0, armour: 0, steps: 0, found: [], dropped: 0, droppedRare: 0, fetched: 0, lost: 0, lostScore: 0, fetchSeconds: [], deathsLoose: 0, first: 0, low: 1 };
    let pile: { x: number; z: number; things: Thing[] } | null = null, wasDead = false, upAt = 0, visits = 0;

    /** Sells what she won't wear, looks at the shelf, strengthens what she wears, cheapest step first. */
    const atHome = (shop: boolean) => {
      for (const it of ps.bag as Thing[]) if (it.score > (ps.equipped[it.slot]?.score ?? 0)) { const old = ps.equipped[it.slot]; ps.equipped[it.slot] = it; if (old) { purse += old.score * ECO.sell; r.sold += old.score * ECO.sell; } } else { purse += it.score * ECO.sell; r.sold += it.score * ECO.sell; }
      ps.bag.length = 0;
      if (shop) {
        const lv = Math.min(8, ps.level + Math.max(0, g.level.lampsLit - 1)) + N.items * n;
        for (let s = 0; s < 4; s++) {
          const it = roll(rng, s, lv), has = ps.equipped[s], cost = it.score * ECO.buy;
          if (it.score > (has?.score ?? 0) * 1.15 && cost <= purse) { purse -= cost; r.bought += cost; if (has) { purse += has.score * ECO.sell; r.sold += has.score * ECO.sell; } ps.equipped[s] = it; }
        }
        for (;;) {
          let best = -1;
          for (let s = 0; s < 4; s++) { const it = ps.equipped[s] as Thing | null; if (it && (it.plus ?? 0) < ECO.plus.most && (best < 0 || stepCost(it) < stepCost(ps.equipped[best] as Thing))) best = s; }
          if (best < 0) break;
          const it = ps.equipped[best] as Thing, cost = stepCost(it);
          if (cost > purse) break;
          purse -= cost; r.strengthened += cost; ps.equipped[best] = strengthen(it);
        }
      }
      ps.itemsVersion++; refreshStats(g);
    };

    for (let end: Ending | null = null; !end;) {
      bot.step(); sim.step(STEP);
      while (ev.next()) {
        const i = ev.i, e = g.events, t = e.type[i], more = 1 + N.money * n;
        if (t === Ev.Death && e.a[i] !== g.player) { const m = (ECO.dead[e.c[i]!] ?? 0) * more; purse += m; r.earned += m; }
        else if (t === Ev.ChestOpen) { purse += ECO.chest * more; r.earned += ECO.chest * more; }
        else if (t === Ev.BossDead) { purse += ECO.osmer * more; r.earned += ECO.osmer * more; }
        else if (t === Ev.BossSpawn) { r.power = Fighter.power[g.player]!; r.health = Health.max[g.player]!; r.armour = Health.armor[g.player]!; r.steps = ps.equipped.reduce((s, it) => s + ((it as Thing | null)?.plus ?? 0), 0); }
        else if (t === Ev.LootDrop) {
          const it = ps.floorItems[Loot.item[e.a[i]!]!];
          if (!it || seen.has(it)) continue;
          if (N.items * n > 0) { const L = it.level; for (const a of it.affixes) { const v = AFFIX_VALUE[a.stat as keyof typeof AFFIX_VALUE]; a.value = Math.round((a.value * (v.base + v.perLevel * (L - 1 + N.items * n))) / (v.base + v.perLevel * (L - 1))); } it.level = L + N.items * n; it.score = scoreOf(it.affixes, it.effect); }
          seen.add(it); r.found.push({ rarity: it.rarity, level: it.level, score: it.score });
        }
      }
      const x = Transform.x[g.player]!, z = Transform.z[g.player]!;
      if (ps.dead && !wasDead && ECO.drop) {
        if (pile) { r.lost += pile.things.length; r.lostScore += pile.things.reduce((s, q) => s + q.score, 0); pile = null; bot.fetch = null; }
        if (ps.bag.length) {
          // Nobody can pick things up from behind Osmer's shut door, so what falls there is put on the stair before it.
          const inside = g.level.place === 'keeping';
          pile = { x: inside ? d.chrism.x : x, z: inside ? d.chrism.z + 1 : z, things: ps.bag.splice(0) }; ps.itemsVersion++;
          r.dropped += pile.things.length; r.droppedRare += pile.things.filter((q) => q.rarity === 2).length; r.deathsLoose++;
        }
      }
      if (wasDead && !ps.dead) { upAt = rec.r.seconds; if (pile && ECO.fetch) bot.fetch = pile; }
      wasDead = ps.dead;
      if (pile && !ps.dead && Math.hypot(pile.x - x, pile.z - z) < 1.6) { r.fetched += pile.things.length; r.fetchSeconds.push(rec.r.seconds - upAt); ps.bag.push(...pile.things); ps.itemsVersion++; pile = null; bot.fetch = null; }
      // From the first lamp on she can go home. She does, once after each lamp, from the Cloister Well.
      if (ECO.home && g.level.lampsLit > visits && g.level.place === 'well' && !ps.dead && g.time - Health.hurtAt[g.player]! > 2) { visits = g.level.lampsLit; atHome(true); }
      end = rec.step(STEP);
      if (process.env.TRACE && end && end !== 'finished') console.log(who, seed, n + 1, end, 'at', x.toFixed(1), z.toFixed(1), g.level.place, 'lamps', g.level.lampsLit, 'doing', bot.doing, JSON.stringify(bot.goal), 'fetch', JSON.stringify(bot.fetch));
    }
    if (pile) { r.lost += pile.things.length; r.lostScore += pile.things.reduce((s, q) => s + q.score, 0); }
    atHome(ECO.home > 0);
    worn = ps.equipped.slice() as (Thing | null)[];
    const q = rec.r;
    r.ending = q.ending; r.seconds = q.seconds; r.boss = q.boss.seconds; r.tries = q.boss.tries; r.deaths = q.deaths.length; r.purse = purse; r.first = q.halls[0] ? q.time[q.halls[0]] : 0; r.low = q.bossLow;
    out.push(r);
  }
  return out;
}

function trySet(list: string[]) {
  for (const s of list) { const [path, v] = s.split('=') as [string, string], keys = path.split('.'), key = keys.pop()!; let at = ECO as unknown as Record<string, unknown>; for (const k of keys) at = at?.[k] as Record<string, unknown>; if (typeof at?.[key] !== 'number') throw new Error(`no number at ${path}`); at[key] = +v!; }
}

if (!isMainThread && workerData?.economy) {
  trySet(workerData.settings as string[]);
  parentPort!.on('message', (j: { who: string; seed: number }) => parentPort!.postMessage({ who: j.who, seed: j.seed, nights: campaign(j.who, j.seed, workerData.nights as number) }));
  parentPort!.postMessage('ready');
} else if (process.argv[1]?.endsWith('economy.ts')) {
  const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
  const settings = arg('set', '').split(',').filter(Boolean), nights = Number(arg('nights', '5')), whos = arg('who', 'careless,average,good').split(',');
  if (settings.length) console.log(`Trying: ${settings.join(', ')}`);
  const jobs = whos.flatMap((who) => Array.from({ length: Number(arg('seeds', '12')) }, (_, i) => ({ who, seed: i + 1 }))), done: { who: string; seed: number; nights: Night[] }[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () => new Promise<void>((ok, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { economy: true, settings, nights } });
    w.on('error', fail);
    w.on('message', (m) => { if (m !== 'ready') done.push(m); if (next < jobs.length) w.postMessage(jobs[next++]); else { void w.terminate(); ok(); } });
  })));
  const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN), f = (v: number, k = 0) => (Number.isFinite(v) ? v.toFixed(k) : '-');
  console.log('who      night  done  run s  hall1  boss s  tries deaths | earned  sold bought  plus$ purse | power health armour steps | found score  loose  rare fetch lost value  secs | least hp');
  for (const who of whos) for (let n = 0; n < nights; n++) {
    const r = done.filter((q) => q.who === who).map((q) => q.nights[n]!), won = r.filter((q) => q.ending === 'finished'), mid = (k: (q: Night) => number) => pct(won.map(k), 0.5);
    console.log(`${who.padEnd(9)}${String(n + 1).padStart(3)} ${`${won.length}/${r.length}`.padStart(7)} ${f(mid((q) => q.seconds)).padStart(5)} ${f(mid((q) => q.first)).padStart(6)} ${f(mid((q) => q.boss)).padStart(6)} ${f(mean(won.map((q) => q.tries)), 2).padStart(6)} ${f(mean(r.map((q) => q.deaths)), 2).padStart(6)} | ${[mean(r.map((q) => q.earned)), mean(r.map((q) => q.sold)), mean(r.map((q) => q.bought)), mean(r.map((q) => q.strengthened)), mean(r.map((q) => q.purse))].map((v) => f(v).padStart(5)).join(' ')} | ${f(mid((q) => q.power), 2)} ${f(mid((q) => q.health)).padStart(5)} ${f(mid((q) => q.armour), 2).padStart(5)} ${f(mean(won.map((q) => q.steps)), 1).padStart(5)} | ${f(mean(r.map((q) => q.found.length)), 1)} ${f(mean(r.flatMap((q) => q.found.map((i) => i.score))))} ${f(mean(r.map((q) => q.dropped)), 1).padStart(6)} ${f(mean(r.map((q) => q.droppedRare)), 1).padStart(5)} ${f(mean(r.map((q) => q.fetched)), 1).padStart(5)} ${f(mean(r.map((q) => q.lost)), 1).padStart(5)} ${f(mean(r.map((q) => q.lostScore * ECO.sell))).padStart(5)} ${f(mean(r.flatMap((q) => q.fetchSeconds))).padStart(5)} | ${f(mean(won.map((q) => q.low)) * 100)}%`);
  }
  const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify({ ECO, done }));
}
