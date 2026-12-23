/**
 * A whole life of it: somebody who lives from the first night to about the twenty-fifth without a page to look at, one save carried through. Every
 * evening goes through the real keeper of the save (engine/keep.ts, with a browser's storage that is only pretended) as text, both ways; now and then
 * the page is closed in the middle of a night, on a small job, or on the last page. In between she buys, sells, ties, dips, mends the house, learns, changes
 * her ways and her coat, asks somebody along, takes notices and leaves of the almanack, and goes out on every small job.
 *   node test/bot/campaign.ts [--seeds 1] [--from 1] [--class all|mix|ringer] [--nights 25] [--who mix|average] [--quick] [--down] [--tell] [--begin save.json] [--pool folder for the saves of every fifth page]
 * It looks for what must never be: a crash, being stuck, NaN, less than nothing, things lost or doubled, a save that is another one after being read.
 * --quick: she is stronger than she ought to be, for more evenings in the same time.
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { Rng } from '../../src/core/math.ts';
import { Ev } from '../../src/core/events.ts';
import * as components from '../../src/game/components.ts';
import { Corpse, Fighter, Health, Loot, Motion, Status, Transform } from '../../src/game/components.ts';
import { looksIn, visited, visitOf } from '../../src/game/visitors.ts';
import { isNew, nextArea, jobOpen } from '../../src/game/areas.ts';
import { along, hasToSay, mayCome, offersCompany } from '../../src/game/along.ts';
import { canChangeHere, otherCoat, everybody as coatsOf } from '../../src/game/coats.ts';
import { houseOpen } from '../../src/game/almanack.ts';
import { LEAF } from '../../src/game/data/almanack.ts';
import { MEND_COUNT } from '../../src/game/data/house.ts';
import { jobArea, JobId, JOB_KEYS, JOB_ROUNDS } from '../../src/game/data/jobs.ts';
import { roomySeed } from '../../src/game/data/extras.ts';
import { TURNS, type FindId } from '../../src/game/data/finds.ts';
import { lampShare, openWeights } from '../../src/game/foes.ts';
import { STEP, Where, type Game, type Item } from '../../src/game/game.ts';
import { AREA_KEYS, CLASS_COUNT, CLASS_KEYS, NpcId, Rarity, Side, SLOT_COUNT } from '../../src/game/ids.ts';
import { chooseAtWake, wake } from '../../src/game/jobs/wake.ts';
import { road, Stage as RoadStage } from '../../src/game/jobs/longway.ts';
import { buyPrice, canChange, changePrice, fits, strengthenPrice } from '../../src/game/keepsakes.ts';
import { mayChoose, wayOpen } from '../../src/game/ways.ts';
import { notice, pinned, Stage as NoticeStage } from '../../src/game/notice/state.ts';
import { P } from '../../src/game/player/state.ts';
import { priceOf, roomOf } from '../../src/game/mending.ts';
import { remarkOf, talkOf, threadOf } from '../../src/game/remarks.ts';
import { Simulation } from '../../src/game/run.ts';
import { isDone, newSave, nightsBegun, readSave, SAVE_KEY, toSave, type Save, type SavedItem } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { AskedNews } from '../../src/game/systems/asked.ts';
import { extras as X } from '../../src/game/systems/extras.ts';
import { things } from '../../src/game/systems/happenings.ts';
import { doors } from '../../src/game/systems/knock.ts';
import { ropes } from '../../src/game/systems/ropes.ts';
import { roundAfter, roundOpen } from '../../src/game/systems/jobs.ts';
import { jobSystems, systems } from '../../src/game/systems.ts';
import { canLearn, forgetPrice, points } from '../../src/game/trade.ts';
import { KNACK_COUNT } from '../../src/game/data/trade.ts';
import { Condition } from '../../src/game/data/nights.ts';
import { settle } from '../../src/game/weather.ts';
import { furnish } from '../../src/world/furnish.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { Extra, MARKS } from '../../src/game/data/extras.ts';
import { HOW } from './jobs.ts';
import { WORK } from './jobs2.ts';
import { walks } from './longway.ts';
import { lets, wants } from './notice.ts';
import { classNamed } from './kits.ts';
import { Bot, type Goal } from './player.ts';
import { PROFILES } from './profiles.ts';
import { Recorder } from './recorder.ts';

// ------------------------------------------------------------------------------------------ a browser

const store = new Map<string, string>(), tab = new Map<string, string>(), leaves: (() => void)[] = [];
const storage = (m: Map<string, string>) => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (m === store && k === SAVE_KEY) wrote(v); m.set(k, String(v)); }, removeItem: (k: string) => { m.delete(k); } });
/** Whether the page has asked to be loaded again. */
let reloads = false, pages = 0, days = 0;
/** Called with every text that is written down. */
let wrote: (text: string) => void = () => {};
const RealDate = Date;
let started = false;
/** Puts up what engine/keep.ts asks of a browser. Only for this process. */
export function pretend() {
  if (started) return; started = true;
  const w = globalThis as unknown as Record<string, unknown>;
  w.localStorage = storage(store); w.sessionStorage = storage(tab);
  w.location = { href: 'http://localhost/', reload() { reloads = true; }, replace() { reloads = true; } };
  w.history = { state: null as unknown, replaceState(s: unknown) { (w.history as { state: unknown }).state = s; } };
  w.document = { hidden: false, addEventListener() {} };
  w.addEventListener = (what: string, f: () => void) => { if (what === 'pagehide') leaves.push(f); };
  w.window = { addEventListener() {} };
  w.Date = class extends RealDate { constructor(...a: unknown[]) { if (a.length) super(...(a as [number])); else super(RealDate.UTC(2026, 11, 20, 12) + days * 864e5); } };
}

// --------------------------------------------------------------------------------------- what is wrong

export interface Wrong { what: string; where: string; detail: string; n: number }
const flat = (v: unknown): string => JSON.stringify(v, (_, q: unknown) => (typeof q === 'object' && q !== null && !Array.isArray(q) ? Object.fromEntries(Object.entries(q).filter((e) => e[1] !== undefined).sort((a, b) => (a[0] < b[0] ? -1 : 1))) : q));
/** Every place where two saves differ, as `run.gifts: [..] / [..]`. */
export function differ(a: unknown, b: unknown, at = '', out: string[] = []): string[] {
  if (flat(a ?? null) === flat(b ?? null)) return out;
  if (typeof a === 'object' && a && typeof b === 'object' && b && !Array.isArray(a) && !Array.isArray(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differ((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], at ? `${at}.${k}` : k, out); return out; }
  out.push(`${at}: ${(flat(a ?? null) ?? '').slice(0, 160)} / ${(flat(b ?? null) ?? '').slice(0, 160)}`);
  return out;
}
/** Everything that is somebody's in a save, whoever is out, without what the almanack has lent. */
export function belongings(s: Save): string[] {
  const all: SavedItem[] = [...s.stash];
  for (const o of [s, ...s.others]) if (o) { all.push(...(o.worn.filter(Boolean) as SavedItem[]), ...o.bag, ...o.bundle, ...o.soldBack); const own = o.run.leaf?.own; if (own) all.push(...(own.worn.filter(Boolean) as SavedItem[]), ...own.bag, ...own.bundle); }
  return all.filter((i) => i.o !== 1).map(flat).sort();
}
const minus = (a: string[], b: string[]) => { const left = b.slice(); return a.filter((x) => { const i = left.indexOf(x); if (i >= 0) left.splice(i, 1); return i < 0; }); };
/** Every number of every body, and hers. */
const FIELDS = Object.entries(components).flatMap(([name, c]) => Object.entries(c as unknown as Record<string, unknown>).filter((e) => e[1] instanceof Float32Array).map(([f, a]) => [`${name}.${f}`, a as Float32Array] as const));
export function badNumbers(g: Game): string[] {
  const out: string[] = [], { ps, home, run, level } = g;
  for (const [name, a] of FIELDS) for (let i = 0; i < a.length; i++) if (a[i] !== a[i]) { out.push(`${name}[${i}] is NaN`); a[i] = 0; break; }
  const one = (name: string, v: number, least = 0, most = Infinity, integer = false) => { if (!(v >= least && v <= most) || (integer && !Number.isInteger(v))) out.push(`${name} is ${v}`); };
  one('pennies', ps.pennies, 0, 1e7, true); one('flame', ps.flame, 0, ps.flameMax + 0.01); one('chrism', ps.chrism, 0, 20); one('xp', ps.xp); one('level', ps.level, 1, 99, true); one('lantern', ps.lanternRadius, 0, 60); one('steps', ps.stepCharges, 0, ps.stepChargesMax);
  one('life', Health.hp[g.player]!, 0, Health.max[g.player]! + 0.01); one('most life', Health.max[g.player]!, 1, 1e5); one('power', Fighter.power[g.player]!, 0.01, 1e4);
  one('bag', ps.bag.length, 0, ps.bagMax); one('stash', ps.stash.length, 0, ps.stashMax); one('stubs', run.stubs, 0, 12, true); one('earned', home.trade.earned); one('depth', run.depth, 0, 999, true); one('seconds', level.seconds);
  for (const l of [ps.stats, ps.cost, ps.cooldown, ps.finds]) for (const v of l) if (v !== v) { out.push('a number of hers is NaN'); break; }
  for (const [k, n] of Object.entries(home.register.counts)) if (!(n >= 0) || n > 1e9 || !Number.isInteger(n)) out.push(`register ${k} is ${n}`);
  if (home.soldBack.length !== home.soldFor.length) out.push('sold and paid for are not as many');
  return out;
}

// --------------------------------------------------------------------------------------------- a life

/** What is told of one life. */
export interface Told { nights: number; pages: number; jobs: Record<string, number>; asked: number; rooms: number; coats: number; closed: number; helped: number; wrong: Wrong[]; seen: Set<string>; save: string }
export interface Wants { nights: number; who: string; quick: boolean; tell: boolean; /** Begins with this text instead of nothing. */ text?: string; /** Ten seconds of everything, and on. */ brief?: boolean; /** On down the next stair whenever there is one, as a rule. */ down?: boolean; /** Hears of every text a page is opened with. */ keep?: (text: string) => void }

let last: Simulation | null = null;
export async function life(cls: number, seed: number, w: Wants): Promise<Told> {
  pretend(); store.clear(); tab.clear(); (globalThis as unknown as { history: { state: unknown } }).history.state = null; days = seed * 40;
  const dice = new Rng(seed * 9973 + cls * 131 + 7), maths = new Rng(seed * 31 + cls);
  Math.random = () => maths.next();
  const told: Told = { nights: 0, pages: 0, jobs: {}, asked: 0, rooms: 0, coats: 0, closed: 0, helped: 0, wrong: [], seen: new Set(), save: '' };
  let where = 'start', begunWith = '';
  const wrong = (what: string, detail: string) => { /* Numbers that somebody has written in by hand go up to a limit, and the look back fills in what is missing. */ if (w.brief && /register|trade\.earned/.test(what)) return; const had = told.wrong.find((q) => q.what === what); if (had) { had.n++; return; } told.wrong.push({ what, where, detail, n: 1 }); if (w.tell) console.log(`  !! ${what} | ${where} | ${detail}`); };
  /** Whatever the game writes has to come back as it was. */
  wrote = (text) => { const back = readSave(text); if (!back) { wrong('a save that cannot be read', text.slice(0, 200)); return; } for (const d of differ(JSON.parse(text), back)) if (!/^(others\.\d+\.)?trade\.knacks: \[\]/.test(d)) wrong(`reading changes ${d.split(':')[0]!.replace(/\d+/g, '#')}`, d); };
  const pick = <T,>(l: readonly T[]) => l[dice.int(0, l.length)]!;
  if (w.text !== undefined) store.set(SAVE_KEY, w.text);
  /** The night she left for a small job, to be found as it was. */
  let waits: { s: Save; job: number } | null = null, post = '', fails = 0, jobsTonight = 0, lastNight = '';

  while (told.nights < w.nights && told.pages < w.nights * 14 && fails < 6) {
    // ------------------------------------------------------------------------------- the page is opened
    const K = (await import(`../../src/engine/keep.ts?page=${++pages}`)) as typeof import('../../src/engine/keep.ts');
    reloads = false; leaves.length = 0; told.pages++;
    begunWith = store.get(SAVE_KEY) ?? ''; if (begunWith) w.keep?.(begunWith);
    let g!: Game, sim!: Simulation, keeper!: InstanceType<typeof K.Keeper>, bot!: Bot;
    const old = begunWith ? readSave(begunWith) : null;
    try {
      const kept = K.load(false); K.skipsTitle();
      const job = kept?.job ?? null, jobSeed = job ? job.seed || Math.floor(Math.random() * 1e6) + 1 : 0, area = job ? jobArea(job.id, jobSeed, kept?.candles) : kept?.run.area ?? 0, night = kept?.seed || roomySeed(Math.floor(Math.random() * 1e6) + 1, kept?.candles[area] ?? 0);
      const changes = (c: number | undefined) => c === Condition.noMoon || c === Condition.fog, on = kept?.run.notice;
      settle(night, area, { candles: kept?.candles ?? [], done: kept !== null && isDone(kept), busy: job !== null || changes(on?.condition) || changes(on?.with) });
      where = `night ${kept?.night ?? 1} ${CLASS_KEYS[kept?.cls ?? cls]} ${job ? `${JOB_KEYS[job.id]} ${job.round}` : AREA_KEYS[area]} seed ${job ? jobSeed : night}`;
      const d = furnish(generate(job ? jobSeed : night, area, job?.id ?? 0), roomOf(kept ?? newSave(0)));
      last?.g.world.reset();
      ropes.count = doors.count = X.count = things.count = 0; // A page that is loaded anew knows of none.
      g = newGame(d, createLocalNav(d), night, kept); sim = new Simulation(g, job ? jobSystems : systems); last = sim;
      g.run.area = area; sim.init(); keeper = new K.Keeper(g); keeper.enter();
      if (reloads) continue;
      if (told.pages === 1 && w.text === undefined && cls !== g.ps.cls) { keeper.becomes(cls); if (reloads) continue; }
      if (kept) {
        const now = toSave(g), fresh = kept.seed === 0, may = /^(seed|shelf|board|picked|register\.counts\.(asked\.slip|house\.|years|deeds|night|evenings)|job\.seed|run\.(with|level|xp))/;
        for (const q of differ(kept, now)) if (!may.test(q) && !(job && /^job/.test(q))) wrong(`opening changes ${q.split(':')[0]!.replace(/\d+/g, '#')}`, `${fresh ? 'new night, ' : ''}${q}`);
        const lost = old ? minus(belongings(old), belongings(now)) : [], more = old ? minus(belongings(now), belongings(old)) : [];
        if (lost.length) wrong('things lost between two pages', lost.join(' ')); if (more.length) wrong('things from nowhere between two pages', more.join(' '));
      }
      if (waits && !job) {
        // Home from a small job: the night is as she left it.
        const now = toSave(g), was = waits.s; waits = null;
        for (const q of [...differ(was.run, now.run, 'run'), ...differ(was.tonight, now.tonight, 'tonight'), ...(was.seed !== now.seed ? [`seed: ${was.seed} / ${now.seed}`] : []), ...differ(was.night, now.night, 'night')]) wrong(`a small job changes ${q.split(':')[0]}`, q);
      }
      if (kept && dice.chance(0.1)) {
        // "Somebody else tonight", on the title page: whatever the page is.
        const c = dice.int(0, CLASS_COUNT), all = belongings(toSave(g)), kind = canChangeHere(g, c) ? 'on the spot' : 'by a new page', from = g.ps.cls;
        if (c !== from) {
          told.coats++; waits = null; if (w.tell) console.log(`  the ${CLASS_KEYS[c]} goes in instead, ${kind}${job ? `, on ${JOB_KEYS[job.id]}` : ''}`);
          keeper.becomes(c); const now = readSave(store.get(SAVE_KEY)!)!, after = belongings(now);
          if (minus(all, after).length || minus(after, all).length) wrong(`another coat at the title, ${kind}: not the same things`, `${JSON.stringify(minus(all, after))} / ${JSON.stringify(minus(after, all))}`);
          const left = now.others[from]; if (now.cls !== c || (left && (left.night !== kept.night || flat(left.run) !== flat(kept.run)))) wrong(`another coat at the title, ${kind}: her night is not kept`, left ? differ(kept.run, left.run).join(' ') + ` night ${kept.night}/${left.night}` : `class ${now.cls}`);
          if (reloads) continue;
        }
      }
    } catch (e) { wrong('crash as the page opens', String((e as Error).stack).split('\n').slice(0, 5).join(' | ')); fails++; break; }

    const { ps, home, run, commands: ask } = g, p = g.player, profile = PROFILES[w.who === 'mix' ? pick(['careless', 'average', 'good']) : w.who]!, job = run.job, news = g.events.reader();
    bot = new Bot(g, profile, seed * 100 + told.pages); bot.happens = true; bot.asks = dice.chance(0.8); bot.rests = lampShare(g) >= 1 ? 0.5 : 0;
    if (w.tell) console.log(`${where}${g.level.state === 'ended' ? ', the last page' : ''}${run.leaf ? `, leaf of ${run.leaf.date}` : ''}${run.depth ? `, ${run.depth} down` : ''}${run.with >= 0 ? `, with the ${CLASS_KEYS[run.with]}` : ''}, ${ps.pennies} pennies, bag ${ps.bag.length}, cupboard ${ps.stash.length}${home.bundle ? ', a bundle' : ''}, on the scale ${run.heavy}`);
    const step = () => { sim.step(STEP); keeper.frame(g.time * 1000); };
    let power = -1; const strong = () => { if (w.quick && Fighter.power[p] !== power) Fighter.power[p] = power = Math.fround(Fighter.power[p]! * 2.5); };
    /** Who had what, a second ago, by uid. */
    let had = new Map<number, Item>(), sold = home.soldBack.length;
    const everything = () => { const m = new Map<number, Item>(); for (const [name, l] of [['worn', ps.equipped], ['bag', ps.bag], ['cupboard', ps.stash], ['bundle', home.bundle?.items ?? []], ['sold', home.soldBack], ['floor', ps.floorItems], ...home.shelf.map((s, i) => [`shelf ${i}`, s])] as [string, (Item | null)[]][]) for (const it of l) if (it) { if (m.has(it.uid)) wrong('a thing is in two places', `${it.name} ${name}`); m.set(it.uid, it); if (it.affixes.some((a) => !Number.isFinite(a.value)) || !Number.isFinite(it.score) || /NaN|undefined/.test(it.line + it.effectText + it.affixes.map((a) => a.text).join())) wrong('a thing with no numbers', `${it.name} ${JSON.stringify(it.affixes)}`); if (l === ps.equipped && !fits(it, ps.cls)) wrong('wears what is not for this class', it.name); } return m; };
    const look = (why = '') => { for (const b of badNumbers(g)) wrong(b.replace(/[\d.-]+(?=$)/, '#').replace(/\[\d+\]/, ''), `${b} while ${bot.doing} ${why} at ${g.time.toFixed(0)} s`); const now = everything(); for (const [u, it] of had) if (!now.has(u) && (it.rarity >= Rarity.Cherished || it.tied) && !it.lent && home.soldBack.length < 10) wrong('something dear is gone', `${it.name} (${it.base}) while ${bot.doing} ${why} at ${g.time.toFixed(0)} s, sold ${sold}/${home.soldBack.length}`); had = now; sold = home.soldBack.length; };
    const note = () => { while (news.next()) { const i = news.i, e = g.events, t = e.type[i]!; told.seen.add(`${t}.${t === Ev.Hit || t === Ev.Heal || t === Ev.Pennies || t === Ev.LevelUp || t === Ev.Year ? 0 : e.c[i]}`); if (!(Number.isFinite(e.x[i]!) && Number.isFinite(e.z[i]!) && Number.isFinite(e.v[i]!) && Number.isFinite(e.w[i]!) && Number.isFinite(e.dx[i]!) && Number.isFinite(e.dz[i]!))) wrong(`event ${t} has no numbers`, `c ${e.c[i]} x ${e.x[i]} v ${e.v[i]} w ${e.w[i]} dx ${e.dx[i]}`); if (t === Ev.Asked && e.c[i] === AskedNews.Found) told.asked++; } };
    /** Closed as a browser closes it: it is written down, and that was that. */
    const close = (why: string) => { if (w.tell) console.log(`  closed ${why}`); told.closed++; for (const f of leaves) f(); reloads = true; };

    // -------------------------------------------------------------------------------------- at home
    /** She stands with somebody, or at something. */
    const stand = (n: number) => { const h = g.dungeon.home!, s = h.stand[n]!; Transform.x[p] = Transform.px[p] = s.x; Transform.z[p] = Transform.pz[p] = s.z; home.talking = n; home.reading = home.asking = home.coats = home.booking = false; };
    const at = (what: 'reading' | 'asking' | 'coats') => { home.talking = 0; home.reading = home.asking = home.coats = false; home[what] = true; };
    /** Which notice: the one about a place nobody has been to, as a rule; else any, or none. */
    const news0 = () => { const i = home.board.findIndex((n) => isNew(home.candles, n.area)); return i >= 0 && dice.chance(0.8) ? i : dice.int(-1, home.board.length); };
    const visit = () => {
      const h = g.dungeon.home; if (!h || !home.inside) return;
      const s = { x: Transform.x[p]!, z: Transform.z[p]! };
      bot.doing = 'at home'; g.input.held = g.input.pressed = 0; had = everything();
      for (const n of [NpcId.Tobit, NpcId.Bess, NpcId.Maud, NpcId.Ida]) {
        stand(n);
        for (const r of [remarkOf(g, n), talkOf(g, n), threadOf(g, n)]) if (r) { if (/undefined|NaN|\[object/.test(r.line)) wrong('a remark with no words', r.line); ask.said(r.key, r.mark); }
        for (let i = 0; i < ps.bag.length; i++) { const it = ps.bag[i]!, was = ps.equipped[it.slot]; if (fits(it, ps.cls) && !it.lent && (it.score > (was?.score ?? 0) || (it.rarity >= Rarity.Cherished && dice.chance(TURNS.includes(it.effect as FindId) || it.of ? 0.6 : 0.2)))) { ask.equip(i, it.uid); break; } }
        if (dice.chance(0.1)) ask.takeOff(dice.int(0, SLOT_COUNT));
        step();
        if (ps.bag.length && dice.chance(0.3)) { const i = dice.int(0, ps.bag.length), it = ps.bag[i]!; if (it.rarity >= Rarity.Cherished || it.tied) ask.tie(Where.Bag, i, it.uid); step(); }
        if (n === NpcId.Tobit || n === NpcId.Bess) {
          const purse = ps.pennies, bag = ps.bag.length, was = home.soldBack.length;
          // The heap goes, and comes back.
          ask.sellPlain(dice.int(0, 3)); step();
          const many = bag - ps.bag.length;
          if (many > 0 && dice.chance(0.5)) { const all = home.soldFor.slice(0, many).reduce((a, b) => a + b, 0); if (many > home.soldBack.length) { if (home.soldBack.length < 12) wrong('sold and not to be had back', `${many} of ${home.soldBack.length}`); } else { ask.buyBackAll(many, all); step(); // (The register pays 50 for thirty things sold, and 400 for three hundred.)
 if (ps.bag.length !== bag || (ps.pennies !== purse && purse < 99_000 && ps.pennies - purse !== 400 && ps.pennies - purse !== 50)) wrong('buying the heap back is not the same', `bag ${bag} then ${ps.bag.length}, pennies ${purse} then ${ps.pennies}, ${was}`); ask.sellPlain(1); step(); } }
          for (let i = ps.bag.length - 1; i >= 0; i--) { const it = ps.bag[i]!; if (!it.tied && !it.lent && (it.rarity < Rarity.Cherished || (ps.stash.length > 28 && dice.chance(0.5)))) ask.sell(i, it.uid); }
          step();
          if (home.soldBack.length && dice.chance(0.3)) { const i = dice.int(0, home.soldBack.length), it = home.soldBack[i]!; ask.buyBack(i, it.uid, home.soldFor[i]); step(); }
          for (const it of home.shelf[n]!.slice()) if (it.score > (ps.equipped[it.slot]?.score ?? 0) && buyPrice(it) <= ps.pennies * 0.7 && ps.bag.length < ps.bagMax) { ask.buy(n, home.shelf[n]!.indexOf(it), it.uid, buyPrice(it)); step(); const i = ps.bag.indexOf(it); if (i >= 0) ask.equip(i, it.uid); step(); }
        } else if (n === NpcId.Maud) {
          for (let k = 0; k < 6; k++) { const s1 = dice.int(0, SLOT_COUNT), it = ps.equipped[s1]; if (it && strengthenPrice(it) > 0 && strengthenPrice(it) <= ps.pennies * 0.6) ask.strengthen(Where.Worn, s1, it.uid, strengthenPrice(it)); step(); }
          const s2 = dice.int(0, SLOT_COUNT), it = ps.equipped[s2]; if (it && canChange(it, 1) && changePrice(it) <= ps.pennies * 0.3) { ask.change(Where.Worn, s2, 1, it.uid, changePrice(it)); step(); }
          if (dice.chance(0.08) && forgetPrice(g) <= ps.pennies * 0.5) { ask.forgetAll(); step(); }
        } else {
          for (let i = ps.bag.length - 1; i >= 0; i--) { const q = ps.bag[i]!; if (q.rarity >= Rarity.Cherished && dice.chance(0.8)) ask.stashPut(i, q.uid); }
          step(); if (ps.stash.length && dice.chance(0.4)) { ask.stashTake(dice.int(0, ps.stash.length)); step(); }
          if (dice.chance(0.3)) { ask.sort(Where.Bag); ask.sort(Where.Stash); step(); }
          if (home.told < nightsBegun(home) && dice.chance(0.8)) { ask.heard(); step(); }
        }
      }
      home.talking = 0;
      for (let k = 0; k < 40 && points(g).free > 0; k++) { const i = dice.int(0, KNACK_COUNT); if (canLearn(g, i)) { ask.learn(i); step(); } }
      for (let b = 1; b < 6; b++) if (wayOpen(g, b) && mayChoose(g) && dice.chance(0.35)) { ask.chooseWay(b, dice.int(0, 2)); step(); }
      for (let k = 0; k < 3; k++) { const i = dice.int(0, MEND_COUNT), c = priceOf(home.register.counts, i); if (c > 0 && c <= ps.pennies * 0.7) ask.mend(i, c); else if (c > 0 && dice.chance(0.2)) ask.saveFor(i); step(); }
      if (dice.chance(0.1)) otherCoat(g, ps.cls);
      const v = visitOf(g); if (v >= 0) { if (!looksIn(ps.cls, home.night, 1)) wrong('a visit on no night for one', String(v)); visited(g, v); }
      coatsOf(g);
      if (offersCompany(g)) { at('asking'); for (let c = 0; c < CLASS_COUNT; c++) if (hasToSay(g, c)) ask.hearOut(c); if (run.with < 0 && run.depth === 0 && dice.chance(0.4)) { const c = dice.int(0, CLASS_COUNT); if (mayCome(g, c)) { ask.askAlong(c); step(); if (run.with !== c) wrong('asked, and does not come', `${CLASS_KEYS[c]}`); } } }
      at('reading'); if (dice.chance(0.6)) ask.pickNotice(news0()); if (home.nightsDone > 0 && dice.chance(0.15)) ask.pickNotice(LEAF);
      if (dice.chance(0.4)) ask.weigh(dice.int(0, Math.min(3, openWeights(home.register.counts, home.candles)) + 1));
      home.reading = home.asking = home.coats = false; home.talking = 0;
      Transform.x[p] = Transform.px[p] = s.x; Transform.z[p] = Transform.pz[p] = s.z;
      Health.hp[p] = Math.min(Health.hp[p]!, Health.max[p]!); step(); look('after the visit');
    };
    /** Off to a small job, if anybody asks. */
    const work = (): boolean => {
      if (run.leaf || jobsTonight > 2) return false;
      const open: number[] = []; for (let j = 1; j <= 6; j++) if (jobOpen(home.candles, j)) open.push(j);
      if (home.inside && pinned(g) && dice.chance(0.25)) { waits = { s: toSave(g), job: JobId.Notice }; jobsTonight++; ask.readNotice(); return true; }
      if (!open.length || !dice.chance(0.45)) return false;
      const j = pick(open); let r = 1; while (r < JOB_ROUNDS[j]! && roundOpen(home.register.counts, j, r + 1) && dice.chance(0.6)) r++;
      waits = { s: toSave(g), job: j }; jobsTonight++; ask.toJob(j, r); return true;
    };
    /** The candle is out, or it is morning: what next. */
    const onward = () => {
      told.nights++; jobsTonight = 0; days++; at('reading');
      if (dice.chance(0.3)) ask.weigh(dice.int(0, Math.min(3, openWeights(home.register.counts, home.candles)) + 1));
      home.reading = false;
      const s = toSave(g), q = dice.next(), key = `${s.cls}.${s.night}.${s.run.depth}.${s.run.leaf?.date ?? ''}`;
      if (key === lastNight && !run.over && !run.leaf) { /* the same night once more */ } lastNight = key;
      if (q < 0.12) { const c = dice.int(0, CLASS_COUNT); if (c !== ps.cls) { told.coats++; const all = belongings(s); if (!keeper.becomes(c)) wrong('the coat does not change', ''); const after = belongings(readSave(store.get(SAVE_KEY)!)!), gone = minus(all, after), more = minus(after, all); if (gone.length) wrong('things lost with the coat', gone.join(' ')); if (more.length > ps.floorItems.filter(Boolean).length) wrong('things from nowhere with the coat', more.join(' ')); return; } }
      if (q < 0.2) { close('on the last page'); return; }
      if (q < 0.27) { ask.restart(); if (reloads) return; }
      if (q < (w.down ? 0.95 : 0.4) && !run.over && !run.leaf) { ask.goDown(); if (reloads) return; if (nextArea(g) < 0) wrong('no way down', ''); }
      if (q < 0.48 && home.nightsDone > 0) { ask.nextNight(LEAF); return; }
      if (q < 0.55 + 0.45 * 0.6) ask.nextNight(news0()); else ask.nextNight();
      if (!reloads) wrong('no next night', JSON.stringify({ over: run.over, night: home.night, done: home.nightsDone }));
    };

    // ----------------------------------------------------------------------------------------- she plays
    try {
      if (job) {
        const j = g.level.job!, name = JOB_KEYS[job]!, how = HOW[job], shuts = dice.chance(0.25) ? dice.range(20, 160) : Infinity, home1 = job === JobId.Wake ? (dice.chance(0.4) ? dice.range(30, 400) : 880) : dice.chance(0.05) ? dice.range(10, 90) : Infinity;
        let picked = 0, beat = -1, seconds = -1, still = 0; const roadShuts = job === JobId.Home && dice.chance(0.5) ? dice.int(2, 8) : 99;
        bot.work = WORK[job] ?? null;
        bot.job = job === JobId.Home ? (x, z) => (j.stage === 1 ? walks(g, profile, x, z) : null) : job === JobId.Notice ? (x, z) => (j.stage === 1 ? wants(g, x, z) : null) : how ? (x, z) => (j.stage === 1 ? how(g, profile, x, z) : null) : job === JobId.Quarry || job === JobId.Wake ? (x, z) => { const e = nearest(g, x, z), m = g.dungeon.job!; return e >= 0 && Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z) > 4 ? { key: `them${e}`, x: Transform.x[e]!, z: Transform.z[e]!, near: 2, stay: 0, urgent: false } : { key: 'wait', x: m.x + 2, z: m.z + 3, near: 4, stay: 0, urgent: false }; } : null;
        told.jobs[name] = (told.jobs[name] ?? 0) + 1;
        const most = job === JobId.Wake ? 900 : job === JobId.Home || job === JobId.Notice ? 2400 : 600;
        for (let i = 0; !reloads && g.level.state !== 'ended' && g.level.state !== 'dead'; i++) {
          if (w.brief && g.time > 10) { ask.toJob(0); break; }
          if (g.time > most) { wrong(`${name} has no end`, `stage ${j.stage} ${bot.doing} for ${j.seconds.toFixed(0)} s, ${job === JobId.Home ? `room ${road.stretch} kind ${road.kind} stage ${road.stage} since ${road.since.toFixed(0)}` : job === JobId.Notice ? `room ${notice.room} stage ${notice.stage}` : ''}`); break; }
          if (j.stage === 0 && run.offers.length && g.time > picked) { ask.takeKindness(dice.int(0, run.offers.length)); picked = g.time + 1; }
          if (j.asks > 0) { if (j.asks > 0.6) chooseAtWake(dice.int(0, wake.offered)); step(); still = j.seconds === seconds ? still + 1 : 0; seconds = j.seconds; if (still > 3600) { wrong('the Wake asks for ever', ''); break; } continue; }
          if (job === JobId.Notice && notice.offer[0]! >= 0 && beat !== notice.beats) { beat = notice.beats; const q = lets(profile, dice.next()); if (q !== -1) ask.letGo(q); }
          if (j.stage > 0 && j.stage < 2 && !(job === JobId.Notice && notice.stage === NoticeStage.Dark)) bot.step(); else g.input.held = g.input.pressed = 0;
          strong(); step(); note();
          if (post && i === 5 && job === JobId.Home) { const now = flat({ at: road.stretch, room: road.room, who: road.kept?.who, lit: road.kept?.lit, purse: road.kept?.purse, met: road.kept?.met }); if (now !== post) wrong('the road is not taken up where it was left', `${post} / ${now}`); post = ''; }
          if (i % 30 === 0) look(name);
          if (job === JobId.Home && road.stretch === roadShuts && road.stage === RoadStage.Rest && road.kept) { post = flat({ at: road.stretch, room: road.room, who: road.kept.who, lit: road.kept.lit, purse: road.kept.purse, met: road.kept.met }); close(`at the post of stretch ${road.stretch + 1}, ${road.kept.who.filter((q) => q >= 0).length} behind her`); break; }
          if (j.stage === 1 && j.seconds > shuts && job !== JobId.Home) { close(`on ${name}`); break; }
          if (j.stage === 1 && j.seconds > home1) { if (w.tell) console.log('  turns round'); ask.toJob(0); break; }
        }
        look(name);
        if (w.tell) console.log(`  ${name}: ${['chose', 'went on', 'done', 'lost'][j.stage]}, ${j.seconds.toFixed(0)} s, stubs ${j.stubs}, ${j.pennies} pennies${j.gift ? `, ${j.gift.name}` : ''}`);
        if (!reloads) { const r = roundAfter(g), q = dice.next(); if (q < 0.15) close(`after ${name}`); else if (q < 0.3 && job !== JobId.Notice) ask.restart(); else if (q < 0.45 && r > 0 && job !== JobId.Notice) ask.toJob(job, r); else ask.toJob(0); }
        if (!reloads) { wrong('no way home from a small job', name); break; }
        continue;
      }

      // An ordinary night, a sitting, or the almanack's; or the last page of one.
      step(); look('as the page opens');
      if (g.level.state === 'ended') { for (let i = 0; i < 90; i++) step(); if (home.inside && dice.chance(0.5)) at('reading'); if (work()) continue; onward(); continue; }
      if (home.inside) { visit(); if (work()) continue; }
      const rec = new Recorder(g, bot, seed), shuts = dice.chance(0.4) ? dice.range(30, 420) : Infinity;
      let visits = g.level.lampsLit, within = home.inside, fetched = 0, room = -1, part = 0, roomAt = 0, deaths = 0, was = false; const roomsDone = new Set<number>(), go = dice.chance(0.8);
      /** Closed the moment she goes out, or while the names are read. */
      const atOut = dice.chance(0.25), atNaming = dice.chance(0.12); let since = 0, sx = 0, sz = 0, kills = -1;
      for (let i = 0; !reloads; i++) {
        bot.step(); strong();
        if (along.down && along.world === g.world) { const a = g.world.deref(along.ref); if (a >= 0 && Math.hypot(Transform.x[a]! - Transform.x[p]!, Transform.z[a]! - Transform.z[p]!) < 1.8 && dice.chance(0.05)) { ask.helpUp(); told.helped++; } }
        step(); note();
        if (i % 60 === 0) look();
        if ((atOut && ps.dead && !was) || (atNaming && g.level.state === 'naming')) { close(ps.dead ? `as she goes out, ${run.stubs} stubs` : 'while the names are read'); break; }
        // A minute in one place, with nobody to fight: somebody would call that stuck.
        if (Math.hypot(Transform.x[p]! - sx, Transform.z[p]! - sz) > 1.5 || home.inside || ps.dead || g.level.state !== 'playing' || Health.hurtAt[p]! > g.time - 5 || g.level.kills !== kills) { sx = Transform.x[p]!; sz = Transform.z[p]!; since = g.time; kills = g.level.kills; }
        else if (g.time - since > 60) { wrong('a minute in one place', `${bot.doing} ${JSON.stringify(bot.goal)} ${bot.noRoute} at ${sx.toFixed(1)},${sz.toFixed(1)} ${g.level.place} up ${sim.countEnemies()} hp ${(Health.hp[p]! / Health.max[p]!).toFixed(2)} ${hold(g)} stuck ${bot.stuckCount}`); since = g.time; }
        if (w.brief && g.time > 10) { told.nights++; ask.nextNight(news0()); break; }
        if (ps.dead && !was) { deaths++; fetched = 0; if (deaths >= 5) ps.godMode = true; } was = ps.dead;
        // Her things, unless it leads nowhere.
        bot.fetch = home.bundle && !ps.dead && ps.bag.length < ps.bagMax && fetched < 60 * 90 && !home.inside && room < 0 ? (fetched++, home.bundle) : null;
        if (home.inside && !within) { visits = g.level.lampsLit; if (dice.chance(0.6)) visit(); if (dice.chance(0.15) && work()) continue; }
        within = home.inside;
        bot.errand = !within && !ps.dead && g.level.lampsLit > visits && room < 0 && g.level.lamps.some((l, k) => l.lit && houseOpen(g, k));
        // The rooms that are only there on some nights.
        if (go && room < 0 && !home.inside && !ps.dead && g.level.state === 'playing' && i % 30 === 0) for (let k = 0; k < X.count; k++) if (!roomsDone.has(k) && Math.hypot(X.x[k]! - Transform.x[p]!, X.z[k]! - Transform.z[p]!) < 16) { room = k; part = 0; roomAt = g.time; roomsDone.add(k); told.rooms++; const e = g.dungeon.extras![k]!; bot.job = (): (Goal & { urgent: boolean }) | null => intoRoom(g, k, e, () => part, (n) => { part = n; }); }
        if (room >= 0) { if (part === 2 || ps.dead || home.inside) { room = -1; bot.job = null; } else if (g.time > roomAt + 100) { wrong('never came back out of a room', `kind ${X.kind[room]} part ${part} ${bot.doing} ${bot.noRoute} up ${sim.countEnemies()}`); room = -1; bot.job = null; } }
        if (g.level.seconds > shuts && g.level.state === 'playing') { close(`in the middle of the night, ${g.level.lampsLit} lamps${ps.dead ? ', out' : ''}${home.inside ? ', at home' : ''}`); break; }
        const end = rec.step(STEP);
        if (end === 'finished') { for (let k = 0; k < 90; k++) step(); note(); look('at the end'); if (w.tell) console.log(`  ${run.over ? 'morning' : 'the candle is out'}: ${(rec.r.seconds / 60).toFixed(1)} min, out ${deaths}, level ${ps.level}`); if (dice.chance(0.2) && work()) break; onward(); break; }
        if (end) { wrong(`stuck: ${end}`, `${rec.r.why} | lamps ${g.level.lampsLit} at ${Transform.x[p]!.toFixed(1)},${Transform.z[p]!.toFixed(1)} up ${sim.countEnemies()} doing ${bot.doing} boss ${g.level.bossPhase} state ${g.level.state} goal ${JSON.stringify(bot.goal)} stuck ${bot.stuckCount} bag ${ps.bag.length} tied ${ps.bag.filter((q) => q.tied).length} near ${lyingAt(g).join(' ')} ${hold(g)}`); fails++; told.nights++; ask.nextNight(); break; }
      }
    } catch (e) { wrong('crash', `${bot.doing}: ${String((e as Error).stack).split('\n').slice(0, 6).join(' | ')}`); appendFileSync('/tmp/d-campaign-crashes.txt', `${where}\n${(e as Error).stack}\n${begunWith}\n\n`); fails++; if (!reloads) close('after a crash'); }
  }
  told.save = store.get(SAVE_KEY) ?? '';
  wrote = () => {};
  return told;
}
/** What she is at, for whoever wants to know why she does not go on. */
const hold = (g: Game) => `time ${g.time.toFixed(1)} stop ${g.hitStopFor} act ${P.act} going ${P.going} led ${P.led} fighting ${P.fighting} held ${g.input.held} pressed ${g.input.pressed} aim ${g.input.aimX.toFixed(1)},${g.input.aimZ.toFixed(1)} v ${Motion.vx[g.player]!.toFixed(1)},${Motion.vz[g.player]!.toFixed(1)} stun ${(Status.stunUntil[g.player]! - g.time).toFixed(1)} slow ${Status.slow[g.player]} way ${g.nav.path(2).count}: ${Array.from(g.nav.path(2).points.slice(0, 6), (v) => v.toFixed(1)).join(',')} worn ${g.ps.equipped.map((i) => i?.base).join()} ways ${g.home.ways}`;
/** What lies within four metres of her: what it is, where, and for how long. */
function lyingAt(g: Game) { const q = g.world.query(Transform, Loot), out: string[] = []; for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Math.hypot(Transform.x[e]! - Transform.x[g.player]!, Transform.z[e]! - Transform.z[g.player]!) < 4) out.push(`${g.ps.floorItems[Loot.item[e]!]?.base}@${Transform.x[e]!.toFixed(2)},${Transform.z[e]!.toFixed(2)}/${Loot.age[e]!.toFixed(0)}s`); } return out; }
function nearest(g: Game, x: number, z: number) { const q = g.world.query(Fighter, Health); let best = -1, d = Infinity; for (let i = 0; i < q.count; i++) { const e = q.ids[i]!, r = Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z); if (Fighter.side[e] === Side.Dead && !g.world.has(e, Corpse) && r < d) { d = r; best = e; } } return best; }
/** In through the doorway, to what is to be done, and out again (as test/bot/extras.ts does it). */
function intoRoom(g: Game, i: number, e: NonNullable<Game['dungeon']['extras']>[number], part: () => number, to: (n: number) => void): Goal & { urgent: boolean } {
  const p = g.player, put = (x: number, z: number) => ({ x: e.x + (1 - e.t) * x + e.t * z, z: e.z + e.t * x + (1 - e.t) * z }), out = put(0, 9.2);
  if (part() === 0) {
    if (X.at[i]! >= 0) to(1);
    else if (e.kind === Extra.Maps) { const k = MARKS.findIndex((_, n) => !(X.marks[i]! & (1 << n))), m = put(MARKS[k]![0], MARKS[k]![1]); return { key: `mark${k}`, ...m, near: 0.4, stay: 0, urgent: false }; }
    else { if (Math.hypot(Transform.x[p]! - e.at.x, Transform.z[p]! - e.at.z) < 1.5) g.commands.doExtra(); return { key: 'there', x: e.at.x, z: e.at.z, near: 0.9, stay: 0, urgent: false }; }
  }
  if (Math.hypot(Transform.x[p]! - out.x, Transform.z[p]! - out.z) < 2.2) to(2);
  return { key: 'out', ...out, near: 1, stay: 0, urgent: false };
}

if (import.meta.main) {
  const arg = (n: string, or: string) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1] ?? or; }, has = (n: string) => process.argv.includes('--' + n);
  const seeds = +arg('seeds', '1'), from = +arg('from', '1'), which = arg('class', 'mix'), out = arg('out', ''), pool = arg('pool', ''), begin = arg('begin', ''); let n = 0;
  for (let s = from; s < from + seeds; s++) for (const c of which === 'all' ? CLASS_KEYS.map((_, i) => i) : [which === 'mix' ? s % CLASS_COUNT : classNamed(which)]) {
    const t0 = performance.now(), t = await life(c, s, { nights: +arg('nights', '25'), who: arg('who', 'mix'), quick: has('quick'), down: has('down'), tell: has('tell'), ...(begin ? { text: readFileSync(begin, 'utf8') } : {}), ...(pool ? { keep: (text: string) => { if (n++ % 5 === 0) writeFileSync(`${pool}/${c}.${s}.${n}.json`, text); } } : {}) }), save = readSave(t.save);
    const line = `${CLASS_KEYS[c]} ${s}: ${t.nights} nights, ${t.pages} pages, closed ${t.closed}, jobs ${Object.entries(t.jobs).map(([k, n]) => `${k} ${n}`).join(' ')}, asked after ${t.asked}, rooms ${t.rooms}, coats ${t.coats}, helped up ${t.helped}, candles ${save?.candles.join('/')}, ${((performance.now() - t0) / 1000).toFixed(0)} s\n${t.wrong.map((q) => `   !! ${q.what} (${q.n}) | ${q.where} | ${q.detail}`).join('\n')}`;
    console.log(line); if (out) appendFileSync(out, `${line}\n`);
    if (out) appendFileSync(`${out}.seen`, `${[...t.seen].join(' ')}\n`);
  }
}
