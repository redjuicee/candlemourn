/**
 * What outlives a night, as one line of text. No browser in here: whoever calls decides where the text is kept.
 *
 *   toSave(g)        what is worth keeping, as plain data; JSON.stringify it
 *   readSave(text)   back from text; null when there is nothing to be had from it. Never throws
 *   applySave(g, s)  into a new game, before its systems start (newGame does it) or after
 *   nextNight(s)     the same save, one night on
 *
 * An item is kept as what it was made from, never as its words or its worth, so new words and new numbers reach old things.
 * Everything read is held to what the game itself could have made: a save that was written in by hand buys little.
 */
import { goOut } from './askedafter.ts';
import { DROPS, SLOT_AFFIXES, SLOT_STAT } from './data/items.ts';
import { levelCap, xpFor } from './data/skills.ts';
import { PENNIES, TOP_ITEM_LEVEL, STRENGTHEN, TRADE } from './data/home.ts';
import { CONDITION_IDS, kindFor, KINDNESS_COUNT, KINDNESS_IDS, KINDNESS_MOST, NOTICES, PAY_IDS, SITTING, type KindnessId } from './data/nights.ts';
import { KNACK } from './data/trade.ts';
import { WAY_BITS } from './data/ways.ts';
import { homeAgain, isDate, leafOn, leafRun, lentThings, partsOf, trimmed, type Leaf } from './almanack.ts';
import { LEAF, LEAF_HEAVY, LEAF_PAYS } from './data/almanack.ts';
import { areaAfter, areaOpen } from './areas.ts';
import { openWeights } from './foes.ts';
import type { Game, Item, LeafRun, Notice } from './game.ts';
import { BELOVED } from './data/finds.ts';
import { AREA_COUNT, CLASS_COUNT, ClassId, Rarity, SLOT_COUNT } from './ids.ts';
import { JOB_AREA, JOB_ROUNDS, JobId, JOBS } from './data/jobs.ts';
import { readRoad, road, type RoadSave } from './jobs/road.ts';
import { buildItem, canBeLoved, classOf, fits, leastOf, mostOf, sellPrice, slotOf } from './keepsakes.ts';
import { refreshStats } from './player/state.ts';
import { setSold } from './sold.ts';
import { findItem, type AffixId } from './text.ts';
import { GIVES } from './data/house.ts';
import { delivered } from './mending.ts';
import { honestKnacks, stubsWith } from './trade.ts';

/** 2: five classes. 3: kindnesses, notices, sittings, years in the trade, the register. 4: two dozen more finds, belongings, beloved things. 5: the Long Field. 6: pennyweights on the scale. 7: the Ferry School, a fourth candle, Sim Tallis's things. 8: the Sin-Eater, and what came with them. 9: another way of every skill, and what came with that. Raise it whenever a thing is added that an older game would not know (an item, a line, a class): it drops what it doesn't know, and would write that down. */
export const SAVE_VERSION = 10;
/** Where the page keeps it. */
export { SAVE_KEY } from './savekey.ts';
/** The last text that could be read, in case the one above ever can't be. */
export const SPARE_KEY = 'candlemourn.save.1.spare';

/** b: base, l: level, a: its lines as [stat, first value], s: steps, c: times changed. */
export interface SavedItem { b: string; l: number; a: [string, number][]; s: number; c: number; /** Only for a beloved thing: how many were finished with it on. */ n?: number; /** 1: a heavy one (Item.heavy). */ h?: 1; /** 1: the almanack's, not hers. */ o?: number; /** 1: tied with thread (Item.tied). */ k?: 1 }
/** What belongs to a night or a sitting (RunState). gifts: ids in the order they were taken, one for each time. */
export interface RunSave { area: number; notice: Notice | null; gifts: string[]; offered: number; owed: number[]; /** Good things still to be found (RunState.finds, treasures). */ finds: number; treasures: number; depth: number; stubs: number; level: number; xp: number; over: boolean; heavy: number; /** Read leniently since version 8: missing is none. */ leaf: LeafRun | null; /** Whoever comes along (RunState.with). Read leniently since version 9: missing is nobody. */ with: number }
/** What is each one's own: a night, what is worn and carried, and what the night has given. */
export interface OwnSave {
  /** The abbey of this night, so that it is the same one until it is finished. 0: not chosen yet. */
  seed: number;
  night: number; nightsDone: number; best: number;
  /** A finished night begun again (HomeState.repeat). */
  repeat: boolean;
  worn: (SavedItem | null)[]; bag: SavedItem[];
  shelf: SavedItem[][]; soldBack: SavedItem[]; soldFor: number[];
  /** What lies in the bundle she has not fetched. It waits at the first stair. */
  bundle: SavedItem[];
  /** What the night has given so far (HomeState.tonight), and the chests that stand open. */
  tonight: { pennies: number; lamps: number; fromDead: number; found: number; slots: number[]; led: number; extra: number; chests: number[] };
  run: RunSave; board: Notice[]; picked: number; /** On the scale for the next night (HomeState.heavy). */ heavy: number; longest: number;
  trade: { earned: number; knacks: number[] };
  /** Skills done the other way (HomeState.ways). Missing before version 9. */
  ways: number;
}
/** The one who is out tonight lies open in it; the others wait in `others`. The cupboard, the pennies and Ida's evenings belong to all of them. */
export interface Save extends OwnSave {
  v: number;
  /** ClassId of the one who is out. */
  cls: number;
  told: number; pennies: number; stash: SavedItem[];
  /** Candles put out by AreaId, and the register: numbers and finished deeds by id. */
  candles: number[]; register: { counts: Record<string, number>; deeds: string[] };
  /** The small job she is on (data/jobs.ts), on its own ground; the night she left for it is in this save as she left it. Missing in older ones. */
  job?: JobSave | null;
  /** What counted in the almanack, by date and ClassId; the newest sixty dates. Read leniently since version 8. */
  almanack: Record<string, number[]>;
  /** By ClassId; null for whoever has never been out, and for the one who is out now. */
  others: (OwnSave | null)[];
}

/** `road`: how far she had got on the Long Way Home, at its last post (jobs/longway.ts). Missing: at the beginning. `round` is above 3 there for each step further. */
export interface JobSave { id: number; round: number; seed: number; road?: RoadSave | null }
/** What of a night a small job leaves alone. */
export type Waits = Pick<OwnSave, 'run' | 'seed' | 'bundle' | 'tonight'>;

/** A bundle can hold more than the bag: what lay on the floor when she changed coats goes in on top (game/coats.ts). */
const BAG = 20, STASH = 32, NIGHTS = 9999, SHELF = 12, BUNDLE = 96;

export const pack = (it: Item): SavedItem => ({ b: it.base, l: it.level, a: it.affixes.map((a, i) => [a.stat, it.first[i] ?? a.value]), s: it.steps, c: it.changed, ...(it.rarity === Rarity.Beloved ? { n: it.count } : {}), ...(it.heavy ? { h: 1 as const } : {}), ...(it.lent ? { o: 1 } : {}), ...(it.tied ? { k: 1 as const } : {}) });

/** `floor`: a cherished thing that still lies about goes into the bundle at the first stair, for the abbey it lies in is gone when the page is opened again. */
export function toSave(g: Game, floor = true): Save {
  const { ps, home, level, run } = g, chests: number[] = [];
  level.chestsOpen.forEach((open, i) => { if (open) chests.push(i); });
  const s: Save = {
    v: SAVE_VERSION, cls: ps.cls, others: home.others, seed: g.dungeon.seed, night: home.night, nightsDone: home.nightsDone, best: Math.round(home.best * 10) / 10, repeat: home.repeat, told: home.told, pennies: ps.pennies,
    worn: ps.equipped.map((it) => (it ? pack(it) : null)), bag: ps.bag.map(pack), stash: ps.stash.map(pack),
    shelf: home.shelf.map((s) => s.map(pack)), soldBack: home.soldBack.map(pack), soldFor: home.soldFor.slice(), bundle: [...(home.bundle?.items ?? []), ...(floor ? ps.floorItems.filter((it) => it !== null && (it.rarity >= Rarity.Cherished || it.lent)) as Item[] : [])].map(pack),
    tonight: { ...home.tonight, slots: home.tonight.slots.slice(), chests },
    run: { area: run.area, notice: run.notice, gifts: run.order.map((k) => KINDNESS_IDS[k]!), offered: run.offered, owed: run.owed.slice(), finds: run.finds, treasures: run.treasures, depth: run.depth, stubs: run.stubs, level: run.level, xp: Math.floor(run.xp), over: run.over, heavy: run.heavy, with: run.with, leaf: run.leaf && { ...run.leaf, tally: run.leaf.tally.slice() } },
    board: home.board, picked: home.picked, heavy: home.heavy, longest: home.longest, trade: { earned: Math.floor(home.trade.earned), knacks: Array.from(home.trade.knacks) }, ways: home.ways,
    candles: home.candles.slice(), register: { counts: { ...home.register.counts }, deeds: home.register.deeds.slice() }, almanack: home.almanack, job: null,
  };
  // On a small job the night is kept as it was left. Once the job is over a page that is opened again finds that night.
  // What she has laid down there comes home with her: `s.bundle` holds nothing else while she is at work.
  return run.job && home.waits ? { ...s, ...home.waits, bundle: [...home.waits.bundle, ...s.bundle], job: run.job === JobId.Notice || (level.job && level.job.stage > 1) ? null : { id: run.job, round: run.round + (run.job === JobId.Home ? road.further : 0), seed: g.dungeon.seed, ...(run.job === JobId.Home ? { road: road.kept } : {}) } } : s;
}

const untouched = (): Save['tonight'] => ({ pennies: 0, lamps: 0, fromDead: 0, found: 0, slots: new Array<number>(SLOT_COUNT).fill(0), led: 0, extra: 0, chests: [] });

const freshRun = (area = 0, heavy = 0): RunSave => ({ area, notice: null, gifts: [], offered: 0, owed: [0, 0, 0, 0], finds: 0, treasures: 0, depth: 0, stubs: SITTING.stubs, level: 1, xp: 0, over: false, heavy, leaf: null, with: -1 });
/** A first night with empty hands. */
const firstNight = (): OwnSave => ({ seed: 0, night: 1, nightsDone: 0, best: 0, repeat: false, worn: new Array<null>(SLOT_COUNT).fill(null), bag: [], shelf: [], soldBack: [], soldFor: [], bundle: [], tonight: untouched(), run: freshRun(), board: [], picked: -1, heavy: 0, longest: 0, trade: { earned: 0, knacks: [] }, ways: 0 });
/** An evening on which nobody has been out yet. */
export const newSave = (cls: number): Save => ({ v: SAVE_VERSION, cls, told: 0, pennies: 0, stash: [], candles: new Array<number>(AREA_COUNT).fill(0), register: { counts: {}, deeds: [] }, almanack: {}, others: new Array<null>(CLASS_COUNT).fill(null), ...firstNight() });
/** Nothing has been given tonight, not a penny and not a lamp. */
export const untold = (t: Save['tonight']) => t.pennies === 0 && t.lamps === 0 && t.fromDead === 0 && t.found === 0 && t.led === 0 && t.extra === 0 && t.chests.length === 0;
/** Somebody who was only looked at, or got no further than the stair: a first night with nothing in it. */
export const neverOut = (o: OwnSave) => o.night === 1 && o.nightsDone === 0 && o.best === 0 && o.bag.length === 0 && o.bundle.length === 0 && o.soldBack.length === 0 && o.worn.every((it) => it === null) && untold(o.tonight);
/** A house nobody has lived in yet: this is a first visit, or as good as one. */
export const nobodyYet = (s: Save) => neverOut(s) && s.told === 0 && s.pennies === 0 && s.stash.length === 0 && s.others.every((o) => o === null);

/** What the page where one is picked says of somebody who has been out: which night it is for them, and the best thing they wear. */
export interface Out { night: number; best: Item | null }
export function outAs(o: OwnSave | null): Out | null {
  if (!o || neverOut(o)) return null;
  let best: Item | null = null;
  // What is lent to her is not hers.
  for (const s of o.run.leaf?.own.worn ?? o.worn) { const it = s && unpack(s); if (it && (!best || it.score > best.score)) best = it; }
  return { night: o.nightsDone >= o.night && !o.repeat ? Math.min(NIGHTS, o.night + 1) : o.night, best };
}
/** Nights that have been begun, by all of them together: Ida tells one evening for each. */
export const nightsBegun = (home: { readonly night: number; readonly others: readonly (OwnSave | null)[] }) => { let n = home.night; for (const o of home.others) if (o) n += o.night; return n; };

/** The same house with somebody else going out: the one who was out keeps her night for later, the other goes on with his, or begins. */
export function withClass(s: Save, cls: number): Save {
  if (s.cls === cls || !(cls >= 0 && cls < CLASS_COUNT)) return s;
  const others = s.others.slice(), next = others[cls] ?? firstNight();
  const own: OwnSave = { seed: s.seed, night: s.night, nightsDone: s.nightsDone, best: s.best, repeat: s.repeat, worn: s.worn, bag: s.bag, shelf: s.shelf, soldBack: s.soldBack, soldFor: s.soldFor, bundle: s.bundle, tonight: s.tonight, run: s.run, board: s.board, picked: s.picked, heavy: s.heavy, longest: s.longest, trade: s.trade, ways: s.ways };
  others[s.cls] = neverOut(own) ? null : own;
  others[cls] = null;
  return { ...s, ...next, cls, others };
}

/** The next, heavier night: another abbey, new shelves, nothing given yet. Nights stop growing at NIGHT.last but go on counting. One that ended with her out and the candle burning (RunSave.over) does not count: the next is as heavy as it was. */
export function nextNight(s: Save, notice: Notice | null = null, leaf: Leaf | null = null): Save {
  s = homeAgain(s);
  if (notice && !areaOpen(s.candles, notice.area)) notice = null;
  const next: Save = { ...s, register: { ...s.register, counts: goOut(delivered(s.register.counts, nightsBegun(s) + 1), leaf ? -1 : notice?.area ?? 0, s.cls) }, seed: 0, night: s.run.over && s.nightsDone < s.night ? s.night : Math.min(NIGHTS, s.night + 1), repeat: false, shelf: [], tonight: untouched(), board: [], picked: -1, run: { ...freshRun(notice?.area ?? 0, s.heavy), notice } };
  return leaf ? withLeaf(next, leaf, 0) : next;
}
/** The night of a leaf (game/almanack.ts): its own abbey, in lent things, with one kindness. Hers wait in `run.leaf.own`. */
function withLeaf(s: Save, leaf: Leaf, tries: number): Save {
  const worn = new Array<SavedItem | null>(SLOT_COUNT).fill(null);
  for (const it of lentThings(leaf.date, s.cls)) worn[it.slot] = pack(it);
  return { ...s, seed: leaf.seed, worn, bag: [], bundle: [], run: { ...freshRun(leaf.area, leaf.heavy), notice: leaf.notice, gifts: [KINDNESS_IDS[leaf.kind]!], offered: 8, leaf: leafRun(leaf.date, tries, s) } };
}
/** The same leaf once more, from the first stair. */
export function leafAgain(s: Save): Save { const { leaf } = s.run; return leaf ? withLeaf(nextNight(s), leafOn(leaf.date, s.candles), leaf.tries + 1) : s; }
/** The leaf of this date, if that is what she said at the board she would take. */
export const leafTaken = (s: Save, date: string): Leaf | null => (s.picked === LEAF && isDate(date) ? leafOn(date, s.candles) : null);
/** What she said at the board she would take, if anything. */
export const taken = (s: Save): Notice | null => s.board[s.picked] ?? null;
/** The night of this save is over, one way or the other, and nobody has chosen the next yet. */
export const isDone = (s: Save) => s.run.over || (s.nightsDone >= s.night && !s.repeat);
/** Closed on the last page: the candle is out, and nobody has said what comes next. The page comes again, with everything that was given still in hand. */
export const onLastPage = (s: Save) => isDone(s) && !s.run.over;
/** What a visit begins with: the last page again, the night that was left, or the one after a night that was lost. */
export const opened = (s: Save, date = ''): Save => (onLastPage(s) ? s : goingOn(s, date));
/** What follows when nobody is asked: the night that was left, or whatever follows one that is done. A sitting goes on down; else it is the notice she took, or a plain night. `date`: what day it is, in case she took the almanack's. */
export const goingOn = (s: Save, date = ''): Save => (!isDone(s) ? s : s.run.depth > 0 && !s.run.over ? deeper(s, areaAfter(s.run.area, s.candles), s.run.level, s.run.xp) : nextNight(s, taken(s), leafTaken(s, date)));
/** On down the next stair (docs/NIGHTS.md, 4): the next night at once, in `area`, with her level and every kindness. */
export const deeper = (s: Save, area: number, level: number, xp: number): Save => { const n = nextNight(s); return { ...n, run: { ...s.run, area, notice: null, offered: 0, owed: [0, 0, 0, 0], depth: s.run.depth + 1, stubs: s.run.depth > 0 ? s.run.stubs : stubsWith(s.trade.knacks, n.register.counts), level, xp: Math.floor(xp), over: false } }; };

// ----------------------------------------------------------------------------------------- reading

type Loose = Record<string, unknown>;
const loose = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
/** A whole number between two limits; `or` when it is not a number at all. */
const whole = (v: unknown, least: number, most: number, or = least) => (typeof v === 'number' && !Number.isNaN(v) ? Math.min(most, Math.max(least, Math.floor(v))) : or);
const rows = (v: unknown, most: number): unknown[] => (Array.isArray(v) ? v.slice(0, most) : []);
const items = (v: unknown, most: number): SavedItem[] => rows(v, 200).map(readItem).filter((it) => it !== null).slice(0, most);

/** One item, or null when nobody knows what it is any more. Lines its slot can't have are dropped, numbers are held to what can be rolled. */
function readItem(v: unknown): SavedItem | null {
  if (!loose(v) || typeof v.b !== 'string') return null;
  const base = findItem(v.b);
  if (!base) return null;
  const slot = slotOf(base), l = whole(v.l, 1, TOP_ITEM_LEVEL), given = rows(v.a, 8), lines: [AffixId, number][] = [], special = 'effect' in base, beloved = typeof v.n === 'number' && canBeLoved(base);
  const value = (stat: AffixId, n: unknown) => { const lo = leastOf(stat, slot, l), hi = mostOf(stat, slot, l); return typeof n === 'number' && !Number.isNaN(n) ? Math.min(hi, Math.max(lo, Math.round(n * 10) / 10)) : lo; };
  const own = SLOT_STAT[slot]!, first = given[0];
  lines.push([own, value(own, Array.isArray(first) && first[0] === own ? first[1] : undefined)]);
  for (const q of given) {
    if (!Array.isArray(q)) continue;
    const stat = SLOT_AFFIXES[slot]!.find((s) => s === q[0]);
    if (stat && lines.length < (special && !beloved ? 2 : 3) && !lines.some((x) => x[0] === stat)) lines.push([stat, value(stat, q[1])]);
  }
  return { b: base.id, l, a: lines, s: whole(v.s, 0, STRENGTHEN.steps), c: lines.length > 1 ? whole(v.c, 0, 999) : 0, ...(beloved ? { n: whole(v.n, 0, BELOVED.each * BELOVED.most) } : {}), ...(special && v.h === 1 ? { h: 1 as const } : {}), ...(v.o === 1 ? { o: 1 } : {}), ...(v.k === 1 ? { k: 1 as const } : {}) };
}

const unpack = (s: SavedItem): Item => { const it = buildItem(findItem(s.b)!, s.l, s.a.map((q) => q[0] as AffixId), s.a.map((q) => q[1]), s.s, s.c, s.n ?? -1, s.h === 1); it.lent = s.o === 1; if (s.k === 1) it.tied = true; return it; };

/** From an older version to the next, step by step: LIFT[n] takes version n to n + 1. */
const LIFT: Readonly<Record<number, (s: Loose) => Loose>> = {
  // Before there were five of them everybody was the Mourner.
  1: (s) => ({ ...s, cls: ClassId.Mourner, others: [] }),
  // Whatever is new is read as empty; whoever has finished a night has put out the abbey's candle that often.
  2: (s) => ({ ...s, candles: [Math.max(0, Number(s.nightsDone) || 0, ...rows(s.others, 9).map((o) => (loose(o) ? Number(o.nightsDone) || 0 : 0)))] }),
};

/** The version a text says it is of, 0 when it says none. One above SAVE_VERSION can be played, but must not be written over: this game would drop what it doesn't know. */
export function versionOf(text: string | null | undefined): number {
  if (typeof text !== 'string' || text.length === 0) return 0;
  try { const raw: unknown = JSON.parse(text); return loose(raw) && typeof raw.v === 'number' && raw.v >= 1 ? Math.floor(raw.v) : 0; } catch { return 0; }
}

export function readSave(text: string | null | undefined): Save | null {
  if (typeof text !== 'string' || text.length === 0) return null;
  try {
    let raw: unknown = JSON.parse(text);
    if (!loose(raw) || typeof raw.v !== 'number' || !(raw.v >= 1)) return null;
    for (let v = Math.floor(raw.v); v < SAVE_VERSION; v++) raw = LIFT[v]?.(raw as Loose) ?? raw;
    return clean(raw as Loose);
  } catch { return null; }
}

function clean(raw: Loose): Save {
  const cls = whole(raw.cls, 0, CLASS_COUNT - 1), others = rows(raw.others, CLASS_COUNT), book = register(raw.register), given = book.counts['points'] ?? 0, candles = Array.from({ length: AREA_COUNT }, (_, a) => whole(rows(raw.candles, AREA_COUNT)[a], 0, NIGHTS)), weights = openWeights(book.counts, candles);
  return {
    v: SAVE_VERSION, cls, told: whole(raw.told, 0, 99), pennies: whole(raw.pennies, 0, PENNIES.most), candles, register: book, almanack: almanack(raw.almanack), job: jobOf(raw.job), stash: items(raw.stash, STASH).filter((it) => it.o !== 1),
    others: Array.from({ length: CLASS_COUNT }, (_, c) => { const o = others[c]; return c !== cls && loose(o) ? own(o, c, given, weights) : null; }), ...own(raw, cls, given, weights),
  };
}
function jobOf(v: unknown): JobSave | null { if (!loose(v)) return null; const id = whole(v.id, 0, JobId.Notice); return id > 0 ? { id, round: whole(v.round, 1, id === JobId.Home ? 99 : JOB_ROUNDS[id]!), seed: whole(v.seed, 0, 0xffffffff), ...(id === JobId.Home ? { road: readRoad(v.road) } : {}) } : null; }
/** Numbers and ids only, and not too many of them. What the ids mean is the register's business. */
function register(v: unknown): Save['register'] {
  const r = loose(v) ? v : {}, counts: Record<string, number> = {};
  if (loose(r.counts)) for (const [k, n] of Object.entries(r.counts).slice(0, 3000)) if (k.length <= 40) counts[k] = whole(n, 0, 1e9);
  return { counts, deeds: [...new Set(rows(r.deeds, 400).filter((d) => typeof d === 'string' && d.length <= 40) as string[])] };
}
/** Dates that there are, and a number for each class. */
function almanack(v: unknown): Save['almanack'] {
  const out: Save['almanack'] = {};
  if (loose(v)) for (const [d, n] of Object.entries(v).slice(-400)) if (isDate(d) && Array.isArray(n)) out[d] = Array.from({ length: CLASS_COUNT }, (_, c) => whole(n[c], 0, 99_999));
  return trimmed(out);
}
function leafOf(v: unknown, cls: number): LeafRun | null {
  if (!loose(v) || !isDate(v.date)) return null;
  const t = rows(v.tally, 5), own = loose(v.own) ? v.own : {}, most = [9999, 99, 99, 999_999, 999];
  return { date: v.date, day: partsOf(v.date)!.day, tries: whole(v.tries, 0, 999), tally: most.map((m, i) => whole(t[i], 0, m)), score: whole(v.score, 0, 99_999), counted: v.counted === true, pay: LEAF_PAYS.find((p) => p === v.pay) ?? '', own: { worn: worn(own.worn, cls), bag: items(own.bag, BAG), bundle: items(own.bundle, BUNDLE) } };
}
/** Eight places, and in each what goes there and what this class can wear. */
function worn(v: unknown, cls: number): (SavedItem | null)[] {
  const given = rows(v, SLOT_COUNT);
  return Array.from({ length: SLOT_COUNT }, (_, s) => { const it = readItem(given[s]), b = it && findItem(it.b)!; return b && slotOf(b) === s && fits({ cls: classOf(b) }, cls) ? it : null; });
}
function notice(v: unknown): Notice | null {
  if (!loose(v)) return null;
  return { area: whole(v.area, 0, AREA_COUNT - 1), condition: whole(v.condition, 0, CONDITION_IDS.length - 1), pay: whole(v.pay, 0, PAY_IDS.length - 1), slot: whole(v.slot, -1, SLOT_COUNT - 1), pennies: whole(v.pennies, 0, 5000), ...(typeof v.with === 'number' ? { with: whole(v.with, 0, CONDITION_IDS.length - 1) } : {}) };
}
function runOf(v: unknown, cls: number, weights: number): RunSave {
  const r = loose(v) ? v : {}, had = new Uint8Array(KINDNESS_COUNT), gifts: string[] = [], leaf = leafOf(r.leaf, cls), goes = whole(r.with, -1, CLASS_COUNT - 1);
  for (const id of rows(r.gifts, 400)) {
    const k = KINDNESS_IDS.indexOf(id as KindnessId);
    if (k < 0 || had[k]! >= KINDNESS_MOST[k]! || (kindFor(k) >= 0 && kindFor(k) !== cls)) continue;
    had[k]!++; gifts.push(KINDNESS_IDS[k]!);
  }
  return { area: whole(r.area, 0, AREA_COUNT - 1), notice: notice(r.notice), gifts, offered: whole(r.offered, 0, 15), owed: Array.from({ length: 4 }, (_, i) => whole(rows(r.owed, 4)[i], 0, 3)), finds: whole(r.finds, 0, 9), treasures: whole(r.treasures, 0, 9), depth: whole(r.depth, 0, NIGHTS), stubs: whole(r.stubs, 0, SITTING.stubs + KNACK.pocket.stubs + GIVES.table.stubs, SITTING.stubs), level: whole(r.level, 1, 99), xp: whole(r.xp, 0, 1e9), over: r.over === true, heavy: whole(r.heavy, 0, leaf ? LEAF_HEAVY.most : weights), with: leaf || goes === cls ? -1 : goes, leaf };
}
/** `points`: how many the register has given, to everybody. `weights`: how many pennyweights are to be had. */
function own(raw: Loose, cls: number, points: number, weights: number): OwnSave {
  const earned = whole(loose(raw.trade) ? raw.trade.earned : 0, 0, 1e9);
  const night = whole(raw.night, 1, NIGHTS), soldBack: SavedItem[] = [], soldFor: number[] = [], run = runOf(raw.run, cls, weights);
  // Lent things are only to be had with a leaf.
  const kept = (it: SavedItem | null) => it !== null && (it.o !== 1 || run.leaf !== null);
  const prices = rows(raw.soldFor, 200), t = loose(raw.tonight) ? raw.tonight : {}, slots = rows(t.slots, SLOT_COUNT), fromDead = whole(t.fromDead, 0, DROPS.most);
  rows(raw.soldBack, 200).forEach((v, i) => {
    const it = readItem(v);
    // Bought back for what she was paid, so never for less than it brings.
    if (it && soldBack.length < TRADE.soldBack) { soldBack.push(it); soldFor.push(whole(prices[i], sellPrice(unpack(it)), PENNIES.most)); }
  });
  return {
    seed: whole(raw.seed, 0, 0xffffffff), night, nightsDone: whole(raw.nightsDone, 0, night), best: typeof raw.best === 'number' && raw.best > 0 && raw.best < 1e6 ? raw.best : 0, repeat: raw.repeat === true,
    worn: worn(raw.worn, cls).map((it) => (kept(it) ? it : null)), bag: items(raw.bag, BAG).filter(kept),
    shelf: rows(raw.shelf, TRADE.shelf.length).map((s, npc) => items(s, SHELF).filter((it) => { const b = findItem(it.b)!; return !('effect' in b) && TRADE.shelf[npc]!.includes(slotOf(b)); })),
    soldBack, soldFor, bundle: items(raw.bundle, BUNDLE).filter(kept),
    run, heavy: whole(raw.heavy, 0, weights), board: rows(raw.board, NOTICES.many).map(notice).filter((n) => n !== null), picked: raw.picked === LEAF ? LEAF : whole(raw.picked, -1, NOTICES.many - 1), longest: whole(raw.longest, 0, NIGHTS),
    trade: { earned, knacks: honestKnacks(rows(loose(raw.trade) ? raw.trade.knacks : [], 16).map((n) => whole(n, 0, 9)), earned, points) }, ways: whole(raw.ways, 0, WAY_BITS) & WAY_BITS,
    tonight: {
      pennies: whole(t.pennies, 0, PENNIES.most), lamps: whole(t.lamps, 0, 3), fromDead, found: whole(t.found, fromDead, 999), slots: Array.from({ length: SLOT_COUNT }, (_, s) => whole(slots[s], 0, 99)), led: whole(t.led, 0, 0x7fffffff), extra: whole(t.extra, 0, 9),
      chests: [...new Set(rows(t.chests, 32).map((c) => whole(c, 0, 31, -1)).filter((c) => c >= 0))],
    },
  };
}

/** Everything of the night is put aside, and she stands there as every job begins: level five, no kindness yet, a whole candle. */
function toWork(g: Game, s: Save, job: JobSave) {
  const { ps, home, run, level } = g;
  home.waits = { run: s.run, seed: s.seed, bundle: s.bundle, tonight: s.tonight };
  const { gifts: _none, ...fresh } = freshRun(job.id === JobId.Home ? g.dungeon.area ?? 0 : JOB_AREA[job.id]!);
  Object.assign(run, fresh); run.job = job.id; run.round = Math.min(JOBS.rounds, job.round); if (job.id === JobId.Home) { road.resumes = job.road ?? null; road.further = job.round - run.round; }
  run.order = []; run.gifts.fill(0); run.offers = []; run.takes = 0; run.version++;
  home.bundle = null; level.state = 'playing'; level.chestsOpen.fill(0);
  ps.level = JOBS.level; ps.xp = 0; ps.xpNext = xpFor(ps.level);
}

/** Puts a save into a game. Her Flame is not in it, and her level only in a sitting or on the last page: they start again every evening. */
export function applySave(g: Game, s: Save) {
  const { ps, home, run } = g, r = s.run;
  run.area = r.area; run.notice = r.notice; run.offered = r.offered; run.owed = r.owed.slice(); run.finds = r.finds; run.treasures = r.treasures; run.depth = r.depth; run.stubs = r.stubs; run.level = r.level; run.xp = r.xp; run.over = r.over; run.heavy = r.heavy; run.with = r.with; run.leaf = r.leaf && { ...r.leaf, tally: r.leaf.tally.slice() };
  run.order = r.gifts.map((id) => KINDNESS_IDS.indexOf(id as KindnessId)); run.gifts.fill(0); for (const k of run.order) run.gifts[k]!++;
  run.offers = []; run.takes = 0; run.version++;
  home.board = s.board.slice(); home.picked = s.picked; home.heavy = s.heavy; home.longest = s.longest; home.candles = s.candles.slice(); home.register = { counts: { ...s.register.counts }, deeds: s.register.deeds.slice() }; home.almanack = { ...s.almanack };
  home.trade.earned = s.trade.earned; home.trade.knacks.fill(0); home.trade.knacks.set(s.trade.knacks); home.ways = s.ways;
  const last = onLastPage(s);
  // Saves from before the last page came back don't say how far she had got: nobody puts the candle out much below the top.
  if (r.depth > 0 || last) { ps.level = last && r.level <= 1 ? levelCap(r.depth) : r.level; ps.xp = last && r.level <= 1 ? 0 : r.xp; ps.xpNext = xpFor(ps.level); }
  if (last) g.level.state = 'ended';
  ps.cls = s.cls; home.others = s.others;
  for (let i = 0; i < SLOT_COUNT; i++) { const it = s.worn[i]; ps.equipped[i] = it ? unpack(it) : null; }
  ps.bag = s.bag.slice(0, ps.bagMax).map(unpack); ps.stash = s.stash.slice(0, ps.stashMax).map(unpack);
  ps.pennies = s.pennies;
  home.night = s.night; home.nightsDone = s.nightsDone; home.best = s.best; home.repeat = s.repeat; home.told = s.told;
  for (let n = 0; n < home.shelf.length; n++) home.shelf[n] = (s.shelf[n] ?? []).map(unpack);
  setSold(home, s.soldBack.map(unpack), s.soldFor);
  const { chests, ...given } = s.tonight, { start } = g.dungeon, at = new Float32Array([start.x, start.z]);
  home.tonight = { ...given, slots: given.slots.slice() };
  // Somebody who asks for another abbey by its number finds its chests shut.
  if (s.seed === g.dungeon.seed) for (const c of chests) if (c < g.level.chestsOpen.length) g.level.chestsOpen[c] = 1;
  if (s.bundle.length) g.nav.nearestFree(start.x, start.z, 0.4, at);
  home.bundle = s.bundle.length ? { x: at[0]!, z: at[1]!, items: s.bundle.map(unpack) } : null;
  if (s.job) toWork(g, s, s.job);
  ps.itemsVersion++;
  if (g.player >= 0) refreshStats(g);
}
