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
import { DROPS, SLOT_AFFIXES, SLOT_STAT } from './data/items.ts';
import { PENNIES, TOP_ITEM_LEVEL, STRENGTHEN, TRADE } from './data/home.ts';
import type { Game, Item } from './game.ts';
import { CLASS_COUNT, ClassId, SLOT_COUNT } from './ids.ts';
import { buildItem, classOf, fits, leastOf, mostOf, sellPrice, slotOf } from './keepsakes.ts';
import { refreshStats } from './player/state.ts';
import { setSold } from './sold.ts';
import { findItem, type AffixId } from './text.ts';

/** 2: five classes. Raise it whenever a thing is added that an older game would not know (an item, a line, a class): it drops what it doesn't know, and would write that down. */
export const SAVE_VERSION = 2;
/** Where the page keeps it. */
export const SAVE_KEY = 'candlemourn.save.1';
/** The last text that could be read, in case the one above ever can't be. */
export const SPARE_KEY = 'candlemourn.save.1.spare';

/** b: base, l: level, a: its lines as [stat, first value], s: steps, c: times changed. */
export interface SavedItem { b: string; l: number; a: [string, number][]; s: number; c: number }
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
  tonight: { pennies: number; lamps: number; fromDead: number; found: number; slots: number[]; chests: number[] };
}
/** The one who is out tonight lies open in it; the others wait in `others`. The cupboard, the pennies and Ida's evenings belong to all of them. */
export interface Save extends OwnSave {
  v: number;
  /** ClassId of the one who is out. */
  cls: number;
  told: number; pennies: number; stash: SavedItem[];
  /** By ClassId; null for whoever has never been out, and for the one who is out now. */
  others: (OwnSave | null)[];
}

/** A bundle can hold more than the bag: what lay on the floor when she changed coats goes in on top (game/coats.ts). */
const BAG = 20, STASH = 32, NIGHTS = 9999, SHELF = 12, BUNDLE = 96;

export const pack = (it: Item): SavedItem => ({ b: it.base, l: it.level, a: it.affixes.map((a, i) => [a.stat, it.first[i] ?? a.value]), s: it.steps, c: it.changed });

export function toSave(g: Game): Save {
  const { ps, home, level } = g, chests: number[] = [];
  level.chestsOpen.forEach((open, i) => { if (open) chests.push(i); });
  return {
    v: SAVE_VERSION, cls: ps.cls, others: home.others, seed: g.dungeon.seed, night: home.night, nightsDone: home.nightsDone, best: Math.round(home.best * 10) / 10, repeat: home.repeat, told: home.told, pennies: ps.pennies,
    worn: ps.equipped.map((it) => (it ? pack(it) : null)), bag: ps.bag.map(pack), stash: ps.stash.map(pack),
    shelf: home.shelf.map((s) => s.map(pack)), soldBack: home.soldBack.map(pack), soldFor: home.soldFor.slice(), bundle: home.bundle ? home.bundle.items.map(pack) : [],
    tonight: { ...home.tonight, slots: home.tonight.slots.slice(), chests },
  };
}

const untouched = (): Save['tonight'] => ({ pennies: 0, lamps: 0, fromDead: 0, found: 0, slots: new Array<number>(SLOT_COUNT).fill(0), chests: [] });

/** A first night with empty hands. */
const firstNight = (): OwnSave => ({ seed: 0, night: 1, nightsDone: 0, best: 0, repeat: false, worn: new Array<null>(SLOT_COUNT).fill(null), bag: [], shelf: [], soldBack: [], soldFor: [], bundle: [], tonight: untouched() });
/** An evening on which nobody has been out yet. */
export const newSave = (cls: number): Save => ({ v: SAVE_VERSION, cls, told: 0, pennies: 0, stash: [], others: new Array<null>(CLASS_COUNT).fill(null), ...firstNight() });
/** Nothing has been given tonight, not a penny and not a lamp. */
export const untold = (t: Save['tonight']) => t.pennies === 0 && t.lamps === 0 && t.fromDead === 0 && t.found === 0 && t.chests.length === 0;
/** Somebody who was only looked at, or got no further than the stair: a first night with nothing in it. */
export const neverOut = (o: OwnSave) => o.night === 1 && o.nightsDone === 0 && o.best === 0 && o.bag.length === 0 && o.bundle.length === 0 && o.soldBack.length === 0 && o.worn.every((it) => it === null) && untold(o.tonight);
/** A house nobody has lived in yet: this is a first visit, or as good as one. */
export const nobodyYet = (s: Save) => neverOut(s) && s.told === 0 && s.pennies === 0 && s.stash.length === 0 && s.others.every((o) => o === null);

/** What the page where one is picked says of somebody who has been out: which night it is for them, and the best thing they wear. */
export interface Out { night: number; best: Item | null }
export function outAs(o: OwnSave | null): Out | null {
  if (!o || neverOut(o)) return null;
  let best: Item | null = null;
  for (const s of o.worn) { const it = s && unpack(s); if (it && (!best || it.score > best.score)) best = it; }
  return { night: o.nightsDone >= o.night && !o.repeat ? Math.min(NIGHTS, o.night + 1) : o.night, best };
}
/** Nights that have been begun, by all of them together: Ida tells one evening for each. */
export const nightsBegun = (home: { readonly night: number; readonly others: readonly (OwnSave | null)[] }) => { let n = home.night; for (const o of home.others) if (o) n += o.night; return n; };

/** The same house with somebody else going out: the one who was out keeps her night for later, the other goes on with his, or begins. */
export function withClass(s: Save, cls: number): Save {
  if (s.cls === cls || !(cls >= 0 && cls < CLASS_COUNT)) return s;
  const others = s.others.slice(), next = others[cls] ?? firstNight();
  const own: OwnSave = { seed: s.seed, night: s.night, nightsDone: s.nightsDone, best: s.best, repeat: s.repeat, worn: s.worn, bag: s.bag, shelf: s.shelf, soldBack: s.soldBack, soldFor: s.soldFor, bundle: s.bundle, tonight: s.tonight };
  others[s.cls] = neverOut(own) ? null : own;
  others[cls] = null;
  return { ...s, ...next, cls, others };
}

/** The next, heavier night: another abbey, new shelves, nothing given yet. Nights stop growing at NIGHT.last but go on counting. */
export const nextNight = (s: Save): Save => ({ ...s, seed: 0, night: Math.min(NIGHTS, s.night + 1), repeat: false, shelf: [], tonight: untouched() });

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
  const slot = slotOf(base), l = whole(v.l, 1, TOP_ITEM_LEVEL), given = rows(v.a, 8), lines: [AffixId, number][] = [], special = 'effect' in base;
  const value = (stat: AffixId, n: unknown) => { const lo = leastOf(stat, slot, l), hi = mostOf(stat, slot, l); return typeof n === 'number' && !Number.isNaN(n) ? Math.min(hi, Math.max(lo, Math.round(n * 10) / 10)) : lo; };
  const own = SLOT_STAT[slot]!, first = given[0];
  lines.push([own, value(own, Array.isArray(first) && first[0] === own ? first[1] : undefined)]);
  for (const q of given) {
    if (!Array.isArray(q)) continue;
    const stat = SLOT_AFFIXES[slot]!.find((s) => s === q[0]);
    if (stat && lines.length < (special ? 2 : 3) && !lines.some((x) => x[0] === stat)) lines.push([stat, value(stat, q[1])]);
  }
  return { b: base.id, l, a: lines, s: whole(v.s, 0, STRENGTHEN.steps), c: lines.length > 1 ? whole(v.c, 0, 999) : 0 };
}

const unpack = (s: SavedItem): Item => buildItem(findItem(s.b)!, s.l, s.a.map((q) => q[0] as AffixId), s.a.map((q) => q[1]), s.s, s.c);

/** From an older version to the next, step by step: LIFT[n] takes version n to n + 1. */
const LIFT: Readonly<Record<number, (s: Loose) => Loose>> = {
  // Before there were five of them everybody was the Mourner.
  1: (s) => ({ ...s, cls: ClassId.Mourner, others: [] }),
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
  const cls = whole(raw.cls, 0, CLASS_COUNT - 1), others = rows(raw.others, CLASS_COUNT);
  return {
    v: SAVE_VERSION, cls, told: whole(raw.told, 0, 99), pennies: whole(raw.pennies, 0, PENNIES.most), stash: items(raw.stash, STASH),
    others: Array.from({ length: CLASS_COUNT }, (_, c) => { const o = others[c]; return c !== cls && loose(o) ? own(o, c) : null; }), ...own(raw, cls),
  };
}
function own(raw: Loose, cls: number): OwnSave {
  const night = whole(raw.night, 1, NIGHTS), worn: (SavedItem | null)[] = [], soldBack: SavedItem[] = [], soldFor: number[] = [], given = rows(raw.worn, SLOT_COUNT);
  for (let s = 0; s < SLOT_COUNT; s++) { const it = readItem(given[s]); const b = it && findItem(it.b)!; worn.push(b && slotOf(b) === s && fits({ cls: classOf(b) }, cls) ? it : null); }
  const prices = rows(raw.soldFor, 200), t = loose(raw.tonight) ? raw.tonight : {}, slots = rows(t.slots, SLOT_COUNT), fromDead = whole(t.fromDead, 0, DROPS.most);
  rows(raw.soldBack, 200).forEach((v, i) => {
    const it = readItem(v);
    // Bought back for what she was paid, so never for less than it brings.
    if (it && soldBack.length < TRADE.soldBack) { soldBack.push(it); soldFor.push(whole(prices[i], sellPrice(unpack(it)), PENNIES.most)); }
  });
  return {
    seed: whole(raw.seed, 0, 0xffffffff), night, nightsDone: whole(raw.nightsDone, 0, night), best: typeof raw.best === 'number' && raw.best > 0 && raw.best < 1e6 ? raw.best : 0, repeat: raw.repeat === true,
    worn, bag: items(raw.bag, BAG),
    shelf: rows(raw.shelf, TRADE.shelf.length).map((s, npc) => items(s, SHELF).filter((it) => { const b = findItem(it.b)!; return !('effect' in b) && TRADE.shelf[npc]!.includes(slotOf(b)); })),
    soldBack, soldFor, bundle: items(raw.bundle, BUNDLE),
    tonight: {
      pennies: whole(t.pennies, 0, PENNIES.most), lamps: whole(t.lamps, 0, 3), fromDead, found: whole(t.found, fromDead, 999), slots: Array.from({ length: SLOT_COUNT }, (_, s) => whole(slots[s], 0, 99)),
      chests: [...new Set(rows(t.chests, 32).map((c) => whole(c, 0, 31, -1)).filter((c) => c >= 0))],
    },
  };
}

/** Puts a save into a game. Her level and her Flame are not in it: they start again every evening. */
export function applySave(g: Game, s: Save) {
  const { ps, home } = g;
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
  ps.itemsVersion++;
  if (g.player >= 0) refreshStats(g);
}
