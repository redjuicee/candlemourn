/**
 * Plays the same Mourner through several nights in a row, with the game's own pennies, shelves, dipping pot, bundle and saves.
 * She goes home at the start of every later night and once after each lamp, sells what she won't wear, buys what is clearly
 * better and spends the rest on making things stronger. She goes in and out by the real doors; the walk from person to person in the house is left out.
 *   node test/bot/economy.ts [--seeds 12] [--nights 5] [--who careless,average,good] [--class mourner] [--sit 14] [--likes smallLights,window,-soup] [--set NIGHT.hp=0.2,TRADE.buy=6] [--out file.json]
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Ev } from '../../src/core/events.ts';
import { Brain, Corpse, Fighter, Health, Loot, Model, Motion, Transform } from '../../src/game/components.ts';
import { CONDITIONS_DO, OSMER_STATS, TRAITS_DO } from '../../src/game/data/enemies.ts';
import { DEEDS } from '../../src/game/data/deeds.ts';
import { CHANGE, DEATH, NIGHT, PENNIES, STRENGTHEN, TRADE } from '../../src/game/data/home.ts';
import { HESTER_MOVES, HESTER_STATS } from '../../src/game/data/hester.ts';
import { HARVEY_MOVES, HARVEY_STATS } from '../../src/game/data/harvey.ts';
import { ALLBRIGHT_MOVES, ALLBRIGHT_STATS } from '../../src/game/data/allbright.ts';
import * as schoolData from '../../src/game/data/schooldead.ts';
import { DROPS } from '../../src/game/data/items.ts';
import { STEP, Where, type Game, type Item } from '../../src/game/game.ts';
import { AreaId, CLASS_KEYS, MODEL_FILES, NpcId, SLOT_COUNT, type Place } from '../../src/game/ids.ts';
import { buyPrice, sellPrice, strengthenPrice } from '../../src/game/keepsakes.ts';
import { Simulation } from '../../src/game/run.ts';
import { Rng } from '../../src/core/math.ts';
import { deeper, newSave, nextNight, readSave, taken, toSave, type Save } from '../../src/game/save.ts';
import { HAPPEN_IDS, Now } from '../../src/game/data/happenings.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { answerAll } from '../../src/game/asked.ts';
import { nextArea } from '../../src/game/areas.ts';
import { CONDITION_IDS, HEAVY, KINDNESS, KINDNESS_IDS, SITTING, TRAIT_IDS, WEIGHT } from '../../src/game/data/nights.ts';
import { openWeights } from '../../src/game/foes.ts';
import { MEND_AT, MEND_COUNT, MEND_COUNTS } from '../../src/game/data/house.ts';
import { DOG } from '../../src/game/data/farthing.ts';
import { WAY_OPEN, WAY_USES } from '../../src/game/data/ways.ts';
import { mend, priceOf } from '../../src/game/mending.ts';
import { AGAIN } from '../../src/game/data/again.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import * as bidderData from '../../src/game/data/bidder.ts';
import * as fieldData from '../../src/game/data/fielddead.ts';
import * as ringerData from '../../src/game/data/ringer.ts';
import * as eaterData from '../../src/game/data/eater.ts';
import * as sextonData from '../../src/game/data/sexton.ts';
import * as tellerData from '../../src/game/data/teller.ts';
import { kitFor } from '../../src/game/player/kits/index.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { points } from '../../src/game/trade.ts';
import { learnAtRandom } from './learn.ts';
import { Bot } from './player.ts';
import { classNamed } from './kits.ts';
import { OUT } from '../../src/game/askedafter.ts';
import { ASKED, ASKED_PAY, QUIRKS } from '../../src/game/data/asked.ts';
import { AskedNews, tonightsOne as ONE } from '../../src/game/systems/asked.ts';
import { PROFILES } from './profiles.ts';
import { Recorder, type Ending } from './recorder.ts';
import { pct } from './summary.ts';

/**
 * What --set can change: the game's own numbers, and what she does with the house.
 * home: 0 never, 1 once after each lamp, 2 also whenever she is under 85% health or out of Chrism and a lit lamp is within 30 m.
 * shop, pot: whether she buys, and strengthens. fetch: whether she goes back for her things. gifts: whether she takes a kindness at each lamp. knacks: whether she spends her years in the trade.
 * weir: every which night, from the second on, is at the Weir (0: none). round: 1 goes round all three in turn, the Weir on the second night. field: from which night on (0 is the first) every one is at the Long Field; school: the same for the Ferry School. round: 4 takes the school in. board: whether she takes one of the three notices, at random, which also says where; 2: she takes it at the board in the house, when she is there. happens: 1, she does the happenings she comes across; 2, she begins them and walks off. deeds: share of the pennies that deeds pay. heavy: how many pennyweights she puts on the scale, as soon as there are so many to be had, from night heavyFrom on. climbs: 1, she puts one more on after a night in which she went out once at most, and takes one off after one with four or more. gives: after going out so often in one night she has had enough of it (0: never).
 */
export const PLAY = { home: 1, shop: 1, pot: 1, fetch: 1, gifts: 1, knacks: 1, weir: 0, round: 0, field: 0, school: 0, board: 0, deeds: 1, happens: 0, heavy: 0, heavyFrom: 2, climbs: 0, gives: 10, ways: 0, mended: 0, dog: -1, mends: 0, /** Looks for whoever was asked after: 1 always, 2 only when they hung on the slip. */ asks: 0 };
/** What a kit copies out of its numbers when it is made, by class: KIT.bidder.hp, KIT.bidder.numbers.1.cost. */
const kitsOf = Object.fromEntries(CLASS_KEYS.map((name, cls) => [name, kitFor(cls)]));
const SETTINGS = { QUIRKS, ASKED_PAY, ASKED: Object.fromEntries(ASKED.map((a) => [a.id, a])), ...ringerData, ...sextonData, ...tellerData, ...bidderData, ...eaterData, KIT: kitsOf, KINDNESS, SITTING, HEAVY, WEIGHT, AGAIN, HESTER: HESTER_STATS, HESTER_MOVES, HARVEY: HARVEY_STATS, HARVEY_MOVES, ...fieldData, ALLBRIGHT: ALLBRIGHT_STATS, ALLBRIGHT_MOVES, ...schoolData, DEEDS: Object.fromEntries(DEEDS.map((d) => [d.id, d])), TRAITS_DO, CONDITIONS_DO, PLAY, NIGHT, TRADE, STRENGTHEN, CHANGE, PENNIES, DEATH, OSMER: OSMER_STATS, DROPS };

export interface Night {
  /** AreaId of where it was, the notice she took (its condition, or ''), pennies from deeds (in `earned` too), points she has spent on knacks. */
  area: number; notice: string; deeds: number; knacks: number; heavy: number;
  /** Happenings: those begun, and those done or over with what they paid at once (`dinner done 72`). */
  aside: string[];
  /** Where and by whom she went out; hits nothing announced; seconds in each place; seconds of each part of the boss. */
  died: string[]; sudden: string[]; time: Partial<Record<Place, number>>; parts: number[];
  night: number; ending: Ending; seconds: number; boss: number; tries: number; deaths: number;
  /** Pennies: from the dead and chests and Osmer, from selling, spent on things, spent on strengthening, left at the end. */
  earned: number; sold: number; bought: number; strengthened: number; purse: number;
  /** On meeting Osmer the last time. */
  /** Things made better at the house, and what they cost; ways changed. */ mended: number; mending: number; changed: number;
  power: number; health: number; armour: number; steps: number; crit: number; worn: number; bossMax: number;
  /** Times she went home, and seconds spent in the house, which are not in `seconds`. */
  trips: number; housed: number;
  /** The most health lost within a second, as a share of all of it, and hits over 10% that nothing on the floor announced. */
  worst: number; unannounced: number;
  found: { rarity: number; level: number; score: number; effect: string | null }[];
  /** Things dropped, fetched, lost, and seconds from getting up to having them back. */
  dropped: number; droppedRare: number; fetched: number; lost: number; lostScore: number; fetchSeconds: number[];
  first: number; low: number;
  /** Candles put out in this sitting before this one, her level at the end, every kindness she has then, and the stubs she has left. */
  depth: number; level: number; gifts: string[]; stubs: number;
  /** The well-remembered, one row for each trait of each: how long it stood once met (-1: it still did), the health it cost as a share of all of it, and whether she went out by it. */
  /** Whoever was asked after and is there (systems/asked.ts), or null: seconds from meeting to finding, of those within 18 m, the share of all health it cost, times she went out by them and altogether before it was over, health left to them. */
  asked: { who: number; slip: boolean; met: number; seconds: number; close: number; cost: number; killed: number; outs: number; found: boolean; left: number; sudden: number; news: string } | null;
  elites: { trait: string; model: number; seconds: number; cost: number; killed: number; two: boolean }[];
}

/** The level of tonight, in the place it is in, once there is more than one. */
const place = (seed: number, area: number) => (generate as (seed: number, area?: number) => ReturnType<typeof generate>)(seed, area);
/** For measuring one treasure (test/bot/treasures.ts): whatever she wears there does this, all night. null: nothing, undefined: as it is. */
export const wearing: { slot: number; effect: string | null | undefined } = { slot: 0, effect: undefined };
/** The game that was played last, for looking into it. */
export let last: Game | null = null;
/** Who of the dead is up within 14 m, for TRACE: model, state, metres, whether she can see it, hidden. */
function nearby(g: Game): string {
  const x = Transform.x[g.player]!, z = Transform.z[g.player]!, q = g.world.query(Brain, Fighter), out: string[] = [];
  for (let i = 0; i < q.count; i++) { const e = q.ids[i]!, d = Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z); if (d < 14 && !g.world.has(e, Corpse)) out.push(`${MODEL_FILES[Model.id[e]!]} state ${Brain.state[e]} ${d.toFixed(1)}m hp ${Health.hp[e]!.toFixed(0)} sight ${g.nav.sight(x, z, Transform.x[e]!, Transform.z[e]!)} hidden ${Model.hidden[e]} ghost ${Motion.ghost[e]} at ${Transform.x[e]!.toFixed(1)},${Transform.z[e]!.toFixed(1)}`); }
  return out.join(' | ');
}
/** The save as PLAY wants it: `ways` (bits: 2 right, 4 Q, 8 W, 16 E, 32 R, 62 all) done the other way (-1: changed about at every visit to the house), the house mended through and through, Farthing hers (0: never; 1 to 6: and so many things learned). */
export function asked(s: Save | null): Save | null {
  if (!PLAY.ways && !PLAY.mended && PLAY.dog < 0) return s;
  const n = structuredClone(s ?? newSave(0)), c = n.register.counts;
  if (PLAY.ways) for (let at = 1; at < 6; at++) if (PLAY.ways < 0 || PLAY.ways & (1 << at)) { c[WAY_USES[n.cls]![at]!] = 999; c[WAY_OPEN[n.cls]![at]!] = 1; }
  if (PLAY.ways > 0) n.ways = PLAY.ways;
  if (PLAY.mended) MEND_COUNTS.forEach((id, i) => { c[id] = MEND_AT[i]!.prices.length; });
  if (PLAY.dog >= 0) { n.candles[AreaId.School] = PLAY.dog > 0 ? Math.max(1, n.candles[AreaId.School] ?? 0) : 0; if (PLAY.dog > 0) c[DOG.learned] = PLAY.dog; }
  return n;
}
/** One night from this save on, `n` nights after the first. Tells what happened, and what the game keeps of it. */
export function playNight(who: string, seed: number, n: number, save: Save | null, likes: ((kind: number) => number) | null = null, level = seed * 100 + n, most = PLAY.gives): { r: Night; g: Game } {
  save = asked(save);
  last?.world.reset();
  const d = place(level, save?.run.area ?? 0), g: Game = newGame(d, createLocalNav(d), level, save), sim = new Simulation(g, systems);
  last = g;
  sim.init();
  const { ps, home, commands: ask } = g;
  if (PLAY.knacks) learnAtRandom(g, level);
  const bot = new Bot(g, PROFILES[who]!, level), rec = new Recorder(g, bot, seed), ev = g.events.reader(), seen = new Set<unknown>();
  const one = ONE.who < 0 ? null : { who: ONE.who, slip: (home.register.counts[OUT] ?? 0) === ONE.who + 1, met: -1, seconds: 0, close: 0, cost: 0, killed: 0, outs: 0, found: false, left: 1, sudden: 0, news: '' }; let oneHurt = -9;
  const r: Night = { asked: one, area: g.run.area, notice: g.run.notice ? CONDITION_IDS[g.run.notice.condition]! : '', deeds: 0, knacks: points(g).spent, heavy: g.run.heavy, died: [], sudden: [], time: {}, parts: [], night: n + 1, ending: 'too long', seconds: 0, boss: 0, tries: 0, deaths: 0, earned: 0, sold: 0, bought: 0, strengthened: 0, mended: 0, mending: 0, changed: 0, purse: 0, power: 0, health: 0, armour: 0, steps: 0, crit: 0, worn: 0, bossMax: 0, trips: 0, housed: 0, worst: 0, unannounced: 0, found: [], dropped: 0, droppedRare: 0, fetched: 0, lost: 0, lostScore: 0, fetchSeconds: [], first: 0, low: 1, depth: g.run.depth, level: 1, gifts: [], aside: [], stubs: SITTING.stubs, elites: [] };
  bot.gifts = PLAY.gifts > 0; bot.happens = PLAY.happens > 0; bot.leaves = PLAY.happens > 1; bot.likes = likes; bot.asks = PLAY.asks === 1 || (PLAY.asks === 2 && !!one?.slip);
  const met = new Map<number, Night['elites']>(); let byElite: Night['elites'] | null = null, byAt = -9;
  let wasDead = false, upAt = 0, visits = 0, lying: Item[] = [];

  /** One request, answered at once, and what it did to her purse. */
  const now = (what: () => void) => { const had = ps.pennies; what(); answerAll(g); return ps.pennies - had; };
  const wear = (i: number) => { const it = ps.bag[i]!, old = ps.equipped[it.slot] ?? null; ps.equipped[it.slot] = it; if (old) ps.bag[i] = old; else ps.bag.splice(i, 1); ps.itemsVersion++; };
  const atHome = () => {
    home.talking = NpcId.Tobit;
    for (let i = 0; i < ps.bag.length; i++) if (ps.bag[i]!.score > (ps.equipped[ps.bag[i]!.slot]?.score ?? 0)) { wear(i); i--; }
    while (ps.bag.length) r.sold += now(() => ask.sell(0));
    if (PLAY.shop) for (const npc of [NpcId.Bess, NpcId.Tobit]) {
      home.talking = npc;
      for (let i = 0; i < home.shelf[npc]!.length; i++) {
        const it = home.shelf[npc]![i]!, has = ps.equipped[it.slot];
        if (it.score <= (has?.score ?? 0) * 1.15 || buyPrice(it) > ps.pennies) continue;
        r.bought -= now(() => ask.buy(npc, i)); i--;
        wear(ps.bag.length - 1); while (ps.bag.length) r.sold += now(() => ask.sell(0));
      }
    }
    // Two things for the house in an evening, the cheapest first, before the rest goes to Maud.
    for (let k = 0; k < PLAY.mends; k++) {
      let best = -1;
      for (let i = 0; i < MEND_COUNT; i++) { const cost = priceOf(home.register.counts, i); if (cost > 0 && (best < 0 || cost < priceOf(home.register.counts, best))) best = i; }
      if (best < 0 || priceOf(home.register.counts, best) > ps.pennies || r.mended > 1) break;
      const had = ps.pennies; if (!mend(g, best)) break; r.mended++; r.mending += had - ps.pennies;
    }
    home.talking = NpcId.Maud;
    while (PLAY.pot) {
      let best = -1;
      for (let s = 0; s < SLOT_COUNT; s++) { const it = ps.equipped[s], cost = it ? strengthenPrice(it) : 0; if (cost > 0 && (best < 0 || cost < strengthenPrice(ps.equipped[best]!))) best = s; }
      if (best < 0 || strengthenPrice(ps.equipped[best]!) > ps.pennies) break;
      r.strengthened -= now(() => ask.strengthen(Where.Worn, best));
    }
    home.talking = NpcId.Nobody;
    if (PLAY.ways < 0) { const dice = new Rng(level * 31 + g.tick); for (let at = 1; at < 6; at++) if (dice.chance(0.5)) { const was = ps.way[at]; now(() => ask.chooseWay(at, was ? 0 : 1)); if (ps.way[at] !== was) r.changed++; } }
    if (PLAY.board > 1 && home.board.length) { home.reading = true; ask.pickNotice(Math.floor((g.tick * 7 + seed + n) % home.board.length)); home.reading = false; }
  };
  // The first step puts everybody where they belong; every later night begins by the fire.
  sim.step(STEP);
  let within = g.home.inside;
  if (n > 0 && PLAY.home) { atHome(); Health.hp[g.player] = Health.max[g.player]!; }

  for (let end: Ending | null = null; !end;) {
    if (wearing.effect !== undefined) { const it = ps.equipped[wearing.slot]; if (it && it.effect !== wearing.effect) { it.effect = wearing.effect; ps.itemsVersion++; refreshStats(g); } }
    bot.step(); sim.step(STEP);
    while (ev.next()) {
      const i = ev.i, e = g.events, t = e.type[i];
      if (t === Ev.Remembered) {
        const rows = [e.c[i]!, e.b[i]!].filter((q) => q > 0).map((q) => ({ trait: TRAIT_IDS[q]!, model: Model.id[e.a[i]!]!, seconds: -g.time, cost: 0, killed: 0, two: e.b[i]! > 0 }));
        met.set(g.world.ref(e.a[i]!), rows); r.elites.push(...rows);
      } else if (t === Ev.Hit && e.a[i] === g.player && e.b[i]! >= 0) {
        const by = met.get(g.world.ref(e.b[i]!));
        if (by) { for (const q of by) q.cost += e.v[i]! / Health.max[g.player]!; byElite = by; byAt = g.time; }
      } else if (t === Ev.PlayerDead) { if (byElite && g.time - byAt < 1.5) for (const q of byElite) q.killed++; }
      else if (t === Ev.Death && met.has(g.world.ref(e.a[i]!))) { for (const q of met.get(g.world.ref(e.a[i]!))!) if (q.seconds < 0) q.seconds += g.time; }
      if (one) {
        if (t === Ev.Asked) { one.news += e.c[i]; if (e.c[i] === AskedNews.Met && one.met < 0) one.met = g.time; if (e.c[i] === AskedNews.Found) { one.found = true; one.seconds = g.time - one.met; one.left = 0; } }
        else if (t === Ev.Hit && e.a[i] === g.player && !one.found && one.met >= 0 && ((e.b[i] === -1 && ONE.n === 2) || (e.b[i]! >= 0 && [ONE.e, ONE.mate1, ONE.mate2].includes(g.world.ref(e.b[i]!))))) { one.cost += e.v[i]! / Health.max[g.player]!; oneHurt = g.time; }
        else if (t === Ev.PlayerDead && one.met >= 0 && !one.found) { one.outs++; if (g.time - oneHurt < 0.3) one.killed++; if (one.outs >= 4) bot.noAsk = true; }
      }
      if (t === Ev.Deed) { const paid = DEEDS[e.c[i]!]!.pay; if (typeof paid === 'number') r.deeds += paid; }
      if (t === Ev.Happen && e.b[i] !== Now.Step) r.aside.push(`${HAPPEN_IDS[e.c[i]!]} ${e.b[i] === Now.Begins ? 'begun' : e.b[i] === Now.Done ? 'done' : 'over'} ${Math.round(g.time)}`);
      if (t === Ev.Pennies) r.earned += e.v[i]!;
      else if (t === Ev.BossSpawn) { r.power = Fighter.power[g.player]!; r.health = Health.max[g.player]!; r.armour = Health.armor[g.player]!; r.crit = ps.stats[8]!; r.steps = ps.equipped.reduce((s, it) => s + (it?.steps ?? 0), 0); r.worn = ps.equipped.filter(Boolean).length; const b = g.world.deref(g.level.boss); r.bossMax = b >= 0 ? Health.max[b]! : 0; }
      else if (t === Ev.LootDrop) { const it = ps.floorItems[Loot.item[e.a[i]!]!]; if (it && !seen.has(it)) { seen.add(it); r.found.push({ rarity: it.rarity, level: it.level, score: it.score, effect: it.effect }); } }
      else if (t === Ev.Bundle) {
        if (e.c[i] === 0) { r.dropped += e.v[i]!; lying = home.bundle?.items.slice() ?? []; r.droppedRare += lying.filter((q) => q.rarity === 2).length; }
        else if (e.c[i] === 1) { r.fetched += e.v[i]!; r.fetchSeconds.push(rec.r.seconds - upAt); }
        else { r.lost += e.v[i]!; r.lostScore += lying.reduce((s, q) => s + q.score, 0); }
      }
    }
    if (one && one.met >= 0 && !one.found) { const e = ONE.e ? g.world.deref(ONE.e) : -1; if (e >= 0) { one.left = Health.hp[e]! / Health.max[e]!; if (!ps.dead && !home.inside && Math.hypot(Transform.x[e]! - Transform.x[g.player]!, Transform.z[e]! - Transform.z[g.player]!) < 18) one.close += STEP; } }
    if (wasDead && !ps.dead) upAt = rec.r.seconds;
    wasDead = ps.dead;
    bot.fetch = PLAY.fetch && !ps.dead && ps.bag.length < ps.bagMax ? home.bundle : null;
    // From the first lamp on a door stands open beside each lit one.
    const share = Health.hp[g.player]! / Health.max[g.player]!;
    if (home.inside && !within) { r.trips++; visits = g.level.lampsLit; atHome(); }
    within = home.inside;
    if (within) r.housed += STEP;
    let near = Infinity;
    for (const l of g.level.lamps) if (l.lit) near = Math.min(near, Math.hypot(l.x - Transform.x[g.player]!, l.z - Transform.z[g.player]!));
    bot.errand = !within && !ps.dead && ((PLAY.home > 0 && g.level.lampsLit > visits) || (PLAY.home > 1 && near < 30 && (share < 0.85 || ps.chrism === 0)) || (PLAY.home > 1 && bot.errand && near < 50 && share < 0.99));
    end = rec.step(STEP);
    // In a sitting going out costs a stub, and with the last one it is over.
    if (g.run.over) end = rec.end('out of stubs', '');
    if (!end && most > 0 && rec.r.deaths.length >= most) end = rec.end('gave up', '');
    if (process.env.TRACE && end && end !== 'finished') console.log(who, seed, n + 1, end, 'at', Transform.x[g.player]!.toFixed(1), Transform.z[g.player]!.toFixed(1), g.level.place, 'lamps', g.level.lampsLit, 'doing', bot.doing, JSON.stringify(bot.goal), 'fetch', !!bot.fetch, 'near:', nearby(g));
  }
  const q = rec.r;
  r.ending = q.ending; r.seconds = q.seconds - r.housed; r.boss = q.boss.seconds; r.tries = q.boss.tries; r.deaths = q.deaths.length; r.purse = ps.pennies + ps.bag.reduce((s, it) => s + sellPrice(it), 0); r.first = q.halls[0] ? q.time[q.halls[0]] : 0; r.low = q.bossLow; r.worst = q.worstSecond; r.unannounced = q.unannounced;
  r.died = q.deaths.map((d) => `${d.place} ${d.by}`); r.sudden = q.sudden; r.time = q.time; r.parts = [...q.boss.phases]; r.knacks = points(g).spent;
  r.level = ps.level; r.gifts = g.run.order.map((k) => KINDNESS_IDS[k]!); r.stubs = g.run.stubs;
  return { r, g };
}

/** `nights` ordinary nights, and then on down after the last of them for as long as her stubs of candle last, or `sit` candles more. */
export function campaign(who: string, seed: number, nights: number, cls = 0, sit = 0, likes: ((kind: number) => number) | null = null, keep: (save: Save, night: number) => void = () => {}): Night[] {
  const out: Night[] = [];
  let save: Save | null = cls > 0 ? newSave(cls) : null;
  for (let n = 0; n < nights + sit; n++) {
    const { r, g } = playNight(who, seed, n, save, likes);
    out.push(r);
    if (r.ending !== 'finished' && n >= nights) break;
    const could = openWeights(g.home.register.counts, g.home.candles);
    g.home.heavy = n + 2 < PLAY.heavyFrom ? 0 : Math.min(PLAY.climbs ? (r.ending === 'gave up' || r.deaths > 3 ? Math.max(0, r.heavy - 1) : r.deaths > 1 ? r.heavy : r.heavy + 1) : PLAY.heavy, could);
    // Through the text and back, as the page does it.
    const kept = readSave(JSON.stringify(toSave(g)))!;
    keep(kept, n + 1);
    // SAVES=folder keeps what every night leaves, for playing the jobs and single nights from it (test/bot/work.ts).
    if (process.env.SAVES) writeFileSync(`${process.env.SAVES}/${CLASS_KEYS[cls]}-${who}-${seed}-${n + 1}.json`, JSON.stringify(toSave(g)));
    const three = kept.board, dice = new Rng(seed * 101 + n);
    if (n + 1 < nights) { save = nextNight(kept, PLAY.board > 1 ? taken(kept) : PLAY.board && three.length ? three[dice.int(0, three.length)]! : null); if (save.run.notice) continue; if (PLAY.weir > 0 && (n + 1) % PLAY.weir === 0 && save.candles[0]! > 0) save.run.area = AreaId.Weir; const to = PLAY.school > 0 && n + 1 >= PLAY.school ? AreaId.School : PLAY.field > 0 && n + 1 >= PLAY.field ? AreaId.Field : PLAY.round > 0 ? (n + 1) % (PLAY.round > 1 ? PLAY.round : 3) : -1; if (to === 0 || (to > 0 && save.candles[to - 1]! > 0)) save.run.area = to as AreaId; }
    else save = deeper(kept, nextArea(g), g.ps.level, g.ps.xp);
  }
  return out;
}
/** One of them from a save, in the level of this number (test/bot/scale.ts). `n`: nights before it, `most`: after going out so many times she has had enough of it. */
export function oneNight(who: string, seed: number, n: number, save: Save | null, _gone = 0, most = Infinity): { r: Night; kept: () => Save } {
  const { r, g } = playNight(who, 0, n, save, null, seed, most);
  return { r, kept: () => readSave(JSON.stringify(toSave(g)))! };
}

/** She takes the first of these she is offered, and otherwise anything. With a `-` in front of it she takes that one only when there is nothing else. */
const liking = (ids: string[]) => (ids.length ? (kind: number) => { const id = KINDNESS_IDS[kind]!, at = ids.indexOf(id); return at >= 0 ? ids.length - at : ids.includes('-' + id) ? -1 : 0; } : null);

export function trySet(list: string[]) {
  for (const s of list) { const [path, v] = s.split('=') as [string, string], keys = path.split('.'), key = keys.pop()!; let at = SETTINGS as unknown as Record<string, unknown>; for (const k of keys) at = at?.[k] as Record<string, unknown>; if (typeof at?.[key] !== 'number') throw new Error(`no number at ${path}`); at[key] = +v!; }
  if (PLAY.deeds !== 1) for (const d of DEEDS as unknown as { pay: unknown }[]) if (typeof d.pay === 'number') d.pay = Math.round(d.pay * PLAY.deeds);
}

if (!isMainThread && workerData?.economy === true) {
  trySet(workerData.settings as string[]);
  parentPort!.on('message', (j: { who: string; seed: number }) => parentPort!.postMessage({ who: j.who, seed: j.seed, nights: campaign(j.who, j.seed, workerData.nights as number, workerData.cls as number, workerData.sit as number, liking(workerData.wants as string[])) }));
  parentPort!.postMessage('ready');
} else if (process.argv[1]?.endsWith('economy.ts')) {
  const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
  const settings = arg('set', '').split(',').filter(Boolean), nights = Number(arg('nights', '5')), whos = arg('who', 'careless,average,good').split(','), sit = Number(arg('sit', '0')), cls = classNamed(arg('class', 'mourner')), wants = arg('likes', '').split(',').filter(Boolean);
  if (settings.length) console.log(`Trying: ${settings.join(', ')}`);
  const jobs = Array.from({ length: Number(arg('seeds', '12')) }, (_, i) => whos.map((who) => ({ who, seed: i + Number(arg('from', '1')) }))).flat(), done: { who: string; seed: number; nights: Night[] }[] = [];
  let next = 0;
  // Stopped early, it still tells what it has.
  process.on('SIGTERM', () => { report(); process.exit(0); });
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () => new Promise<void>((ok, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { economy: true, settings, nights, cls, sit, wants } });
    w.on('error', fail);
    w.on('message', (m) => { if (m !== 'ready') done.push(m); if (next < jobs.length) w.postMessage(jobs[next++]); else { void w.terminate(); ok(); } });
  })));
  report();
  const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify({ SETTINGS, done }));

  function report() {
  const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN), f = (v: number, k = 0) => (Number.isFinite(v) ? v.toFixed(k) : '-');
  console.log('who      night  done  run s  hall1  boss s  tries deaths | earned  sold bought  plus$ purse | power health armour  crit worn steps trips | found score  loose  rare fetch lost value  secs | least hp');
  for (const who of whos) for (let n = 0; n < nights; n++) {
    const r = done.filter((q) => q.who === who).flatMap((q) => q.nights[n] ?? []), won = r.filter((q) => q.ending === 'finished'), mid = (k: (q: Night) => number) => pct(won.map(k), 0.5);
    console.log(`${who.padEnd(9)}${String(n + 1).padStart(3)} ${`${won.length}/${r.length}`.padStart(7)} ${f(mid((q) => q.seconds)).padStart(5)} ${f(mid((q) => q.first)).padStart(6)} ${f(mid((q) => q.boss)).padStart(6)} ${f(mean(won.map((q) => q.tries)), 2).padStart(6)} ${f(mean(r.map((q) => q.deaths)), 2).padStart(6)} | ${[mean(r.map((q) => q.earned)), mean(r.map((q) => q.sold)), mean(r.map((q) => q.bought)), mean(r.map((q) => q.strengthened)), mean(r.map((q) => q.purse))].map((v) => f(v).padStart(5)).join(' ')} | ${f(mid((q) => q.power), 2)} ${f(mid((q) => q.health)).padStart(5)} ${f(mid((q) => q.armour), 2).padStart(5)} ${f(mid((q) => q.crit)).padStart(5)} ${f(mid((q) => q.worn)).padStart(4)} ${f(mean(won.map((q) => q.steps)), 1).padStart(5)} ${f(mean(r.map((q) => q.trips)), 1).padStart(5)} | ${f(mean(r.map((q) => q.found.length)), 1)} ${f(mean(r.flatMap((q) => q.found.map((i) => i.score))))} ${f(mean(r.map((q) => q.dropped)), 1).padStart(6)} ${f(mean(r.map((q) => q.droppedRare)), 1).padStart(5)} ${f(mean(r.map((q) => q.fetched)), 1).padStart(5)} ${f(mean(r.map((q) => q.lost)), 1).padStart(5)} ${f(mean(r.map((q) => q.lostScore * TRADE.sell))).padStart(5)} ${f(mean(r.flatMap((q) => q.fetchSeconds))).padStart(5)} | ${f(mean(won.map((q) => q.low)) * 100)}%`);
  }
  if (sit > 0) for (const who of whos) {
    // Candles put out in one go: the one before the first stair down counts, as it does in the game.
    const all = done.filter((q) => q.who === who), put = all.map((q) => q.nights.slice(nights - 1).filter((n) => n.ending === 'finished').length), took = all.map((q) => q.nights.slice(nights - 1).reduce((t, n) => t + n.seconds, 0) / 60);
    console.log(`\n${who}: candles put out in a sitting ${f(pct(put, 0.5), 1)} (${Math.min(...put)} to ${Math.max(...put)}), minutes ${f(pct(took, 0.5))} (${f(Math.min(...took))} to ${f(Math.max(...took))})`);
    console.log('candle  still there  run s  boss s  deaths  level  power health  gifts  least hp  worst second');
    for (let k = 0; k <= sit; k++) {
      const r = all.flatMap((q) => q.nights[nights - 1 + k] ?? []), mid = (v: (q: Night) => number) => f(pct(r.map(v), 0.5), 0);
      if (r.length) console.log(`${String(k + 1).padStart(6)} ${`${r.filter((q) => q.ending === 'finished').length}/${all.length}`.padStart(12)} ${mid((q) => q.seconds).padStart(6)} ${mid((q) => q.boss).padStart(7)} ${f(mean(r.map((q) => q.deaths)), 2).padStart(7)} ${mid((q) => q.level).padStart(6)} ${f(pct(r.map((q) => q.power), 0.5), 2).padStart(6)} ${mid((q) => q.health).padStart(6)} ${mid((q) => q.gifts.length).padStart(6)} ${`${f(mean(r.map((q) => q.low)) * 100)}%`.padStart(9)} ${`${f(mean(r.map((q) => q.worst)) * 100)}%`.padStart(13)}`);
    }
  }
  }
}
