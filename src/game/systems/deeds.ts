/**
 * The register's deeds (docs/NIGHTS.md, 6): counts what nobody else does, looks at one deed every other step, and gives what a finished one gives.
 *
 *   have(g, i)   how far step `i` of DEEDS is, up to what it needs
 *   isDone(g, i)
 *
 * Ev.Deed says that one is done, `c` is its place in DEEDS. All of it is kept in HomeState.register.
 */
import { Ev, type EventReader } from '../../core/events.ts';
import { Fighter, Health, Model, Transform } from '../components.ts';
import { BY_CLASS, C, DEED, DEED_AT, DEED_NIGHT, DEEDS, type DeedRow } from '../data/deeds.ts';
import { Mind } from '../enemies/mind.ts';
import { growth, NIGHT, PENNIES } from '../data/home.ts';
import { ITEM_LEVEL } from '../data/items.ts';
import { placeOnBar } from '../data/skills.ts';
import type { Game, System } from '../game.ts';
import { AREA_COUNT, AreaId, Bar, CLASS_COUNT, ModelId, Rarity, SkillId, SLOT_COUNT } from '../ids.ts';
import { rollItem, treasuresOf, wornOf } from '../keepsakes.ts';
import { best, CANDLE_IDS, count, foundCherished } from '../register.ts';
import { stampOf } from '../almanack.ts';
import { yearOf } from '../trade.ts';
import { everywhere } from './notices.ts';

/** Candles put out are kept beside the register as well, and were before there was one: whichever knows of more. */
const CANDLE_OF: Readonly<Record<string, number>> = Object.fromEntries(CANDLE_IDS.map((id, a) => [id, a]));
/** A row's number as it stands: the sum of what it counts, or how many of them there is any of. */
export function total(g: Game, row: DeedRow): number {
  const c = g.home.register.counts, { of } = row;
  let n = 0;
  for (let i = 0; i < of.length; i++) { const id = of[i]!, a = CANDLE_OF[id]; let v = c[id] ?? 0; if (a !== undefined) v = Math.max(v, g.home.candles[a] ?? 0); n += row.each ? (v > 0 ? 1 : 0) : v; }
  return n;
}
export const have = (g: Game, i: number) => Math.min(DEEDS[i]!.need, total(g, DEEDS[i]!.row));
export const isDone = (g: Game, i: number) => g.home.register.deeds.includes(DEEDS[i]!.id);

/** By place in DEEDS. Read again whenever the list in the register is another one or has another length. */
const done = new Uint8Array(DEEDS.length);
let list: readonly string[] | null = null, length = -1;
function reread(g: Game) {
  const { deeds } = g.home.register;
  if (deeds === list && deeds.length === length) return;
  list = deeds; length = deeds.length; done.fill(0);
  for (let i = 0; i < deeds.length; i++) { const at = DEED_AT.get(deeds[i]!); if (at !== undefined) done[at] = 1; }
}

let news: EventReader | null = null, at = 0, /** Deeds to be looked at without waiting: a candle is out, and the page may be left at any moment. */ hurry = 0;
/** Finished one straight after another, and until when what falls is the work of the skill on R. */
let together = 0, togetherAt = -9, lastUntil = -9;

/** At the Ferry School. Whose bell is up (a body, -1: nobody's) and when it ought to have sounded; how many Slates since the last lamp, and how many hands. */
let bellBy = -1, bellAt = 0, slates = 0, touched = 0;
/** So many of them have to have been there for it to be worth a mention. */
const SLATES_NEAR = 6;
/** A place for each bit. */
const EVERY_PLACE = (1 << AREA_COUNT) - 1;

/** Nights are told apart by who is out as well: each has nights of their own. */
const stamp = (g: Game) => stampOf(g) * 10 + g.ps.cls;

/** How many deeds were finished on this night of hers. */
export function writtenTonight(g: Game): number { const { counts } = g.home.register, now = stamp(g); let n = 0; for (let i = 0; i < DEED_NIGHT.length; i++) if (counts[DEED_NIGHT[i]!] === now) n++; return n; }

/** What was done before there was a register to write it in, as far as anybody can still tell. */
function lookBack(g: Game) {
  const { home, ps } = g;
  for (let c = 0; c < CLASS_COUNT; c++) {
    const o = c === ps.cls ? home : home.others[c];
    if (!o) continue;
    best(g, BY_CLASS[c]!.candles, o.nightsDone); best(g, BY_CLASS[c]!.sitting, o.longest); best(g, C.deepest, o.longest); best(g, C.night, o.nightsDone - (c === ps.cls && g.run.leaf ? 1 : 0));
    if (o.trade.earned > 0) best(g, C.years, yearOf(o.trade.earned));
  }
}

/** What is there to be seen at any time and need not be counted when it happens. */
function look(g: Game) {
  const { home, ps } = g;
  let worn = 0, cherished = 0;
  // What is lent to her she has not come by.
  for (let s = 0; s < SLOT_COUNT; s++) { const it = ps.equipped[s]; if (it && !it.lent) { worn++; if (it.rarity >= Rarity.Cherished) cherished++; } }
  let together = 0; for (let s = 0; s < SLOT_COUNT; s++) { const it = ps.equipped[s]; if (it && it.of) together = Math.max(together, wornOf(g, it.of)); }
  best(g, C.together, together); best(g, C.worn, worn); best(g, C.wornCherished, cherished); best(g, C.evenings, home.told); best(g, C.night, home.nightsDone - (g.run.leaf ? 1 : 0));
  best(g, C.deepest, home.longest); best(g, BY_CLASS[ps.cls]!.sitting, home.longest); best(g, C.busiest, g.level.kills);
}

/** The candle is out. How it was done, for those who ask. */
function candle(g: Game) {
  const { counts } = g.home.register, { run, player: p } = g, now = stamp(g);
  count(g, BY_CLASS[g.ps.cls]!.candles);
  if (counts[C.wentOut] !== now) count(g, C.whole);
  if (counts[C.drank] !== now) count(g, C.dry);
  if (g.level.seconds <= DEED.quick) count(g, C.quick);
  if (run.depth > 0 && run.stubs === 1) count(g, C.lastStub);
  const been = (run.depth > 0 ? counts[C.satIn] ?? 0 : 0) | (1 << run.area);
  counts[C.satIn] = been;
  if (been === EVERY_PLACE) { count(g, C.allFour); counts[C.satIn] = 0; }
  if (p >= 0 && !g.ps.dead && Health.hp[p]! <= Health.max[p]! * DEED.thread) count(g, C.thread);
}

/** Something nobody in the house has yet, for whoever is out: into the cupboard, or wherever there is room. */
function thing(g: Game) {
  const { ps, home } = g, { start } = g.dungeon, all = treasuresOf(ps.cls), had = new Set(everywhere(g).map((it) => it.base)), other = all.filter((c) => !had.has(c.id)), from = other.length ? other : all; // alloc-ok: when a deed is done
  const base = from[g.rng.int(0, from.length)]!, it = rollItem(g.rng, base, Rarity.Cherished, ITEM_LEVEL + NIGHT.items * growth(home.night));
  foundCherished(g, base.id);
  if (ps.stash.length < ps.stashMax) ps.stash.push(it); else if (ps.bag.length < ps.bagMax) ps.bag.push(it); else (home.bundle ??= { x: start.x, z: start.z, items: [] }).items.push(it); // alloc-ok: when a deed is done
  ps.itemsVersion++;
}

/** Written down with the night it happened on, paid at once, and kept at once. */
function finish(g: Game, i: number) {
  const { register } = g.home, { ps, player: p } = g, d = DEEDS[i]!, x = p >= 0 ? Transform.x[p]! : 0, z = p >= 0 ? Transform.z[p]! : 0;
  register.deeds.push(d.id); register.counts[DEED_NIGHT[i]!] = stamp(g);
  if (d.pay === 'point') count(g, 'points');
  else if (d.pay === 'thing') thing(g);
  else if (typeof d.pay === 'number') { const got = Math.min(d.pay, PENNIES.most - ps.pennies); if (got > 0) { ps.pennies += got; count(g, 'pennies', got); g.events.emit(Ev.Pennies, p, -1, 0, x, 0, z, got); } }
  // A kindness waits for nothing but the deed: register.ts, kindOpen.
  g.events.emit(Ev.Deed, p, -1, i, x, 0, z);
  g.home.saveVersion++; g.home.saveAtOnce++;
}

export const deedSystem: System = {
  name: 'deeds',
  // On a last page that is opened again nothing else is going on, and it wants to say how many lines there are. Twice round: what one pays may finish another.
  init(g) { news = g.events.reader(); at = 0; hurry = g.level.state === 'ended' ? 2 * DEEDS.length : 0; together = 0; togetherAt = lastUntil = -9; list = null; bellBy = -1; slates = touched = 0; lookBack(g); if (hurry > 0) look(g); },
  step(g) {
    const { events: ev, ps, run } = g, r = news!, { counts } = g.home.register;
    while (r.next()) {
      const i = r.i, type = ev.type[i], c = ev.c[i]!;
      if (type === Ev.Death) {
        if (ev.a[i] !== g.player && Model.id[ev.a[i]!] === ModelId.Slate) slates++;
        if (ev.a[i] === g.player || ev.b[i] !== g.player) continue;
        if (g.time - togetherAt > DEED.within) { together = 0; togetherAt = g.time; }
        if (++together === DEED.atOnce) count(g, C.atOnce);
        if (g.time < lastUntil) count(g, BY_CLASS[ps.cls]!.last);
      }
      else if (type === Ev.Cast) { if (ev.a[i] === g.player && placeOnBar(c) === Bar.R) lastUntil = g.time + ev.w[i]! + DEED.after; }
      else if (type === Ev.ChestOpen) count(g, C.chests);
      else if (type === Ev.Kindness) { count(g, C.kindnesses); if (ev.b[i] === 3) count(g, C.thrice); }
      else if (type === Ev.PlayerDead) counts[C.wentOut] = stamp(g);
      else if (type === Ev.Heal) { if (c === SkillId.Chrism && ev.a[i] === g.player) counts[C.drank] = stamp(g); }
      else if (type === Ev.HandBell) { if (c === 0) { bellBy = ev.a[i]!; bellAt = g.time + ev.w[i]! + 0.2; } else if (c === 1 && ev.a[i] === bellBy) bellBy = -1; }
      else if (type === Ev.Fetched) { if (c === 1) count(g, C.fetched); }
      else if (type === Ev.Hit) { if (ev.a[i] === g.player && ev.b[i]! >= 0 && Fighter.side[g.player] !== Fighter.side[ev.b[i]!] && Model.id[ev.b[i]!] === ModelId.Slate && Mind.ink[ev.b[i]!] === 0) touched++; }
      else if (type === Ev.BrazierLit) { if (run.area === AreaId.School && c >= 0 && c < 3) { if (touched === 0 && slates >= SLATES_NEAR) count(g, C.slateFree); touched = slates = 0; } }
      else if (type === Ev.Fond) best(g, C.fondest, c);
      else if (type === Ev.Year) best(g, C.years, c);
      else if (type === Ev.BossDead) { candle(g); look(g); hurry = DEEDS.length; }
    }
    if (bellBy >= 0 && g.time > bellAt) { bellBy = -1; if (!ps.dead) count(g, C.bellStopped); }
    if (g.tick % 60 === 0 || run.over) look(g);
    if (hurry === 0 && (g.tick & 1) === 1) return;
    reread(g);
    for (let k = hurry > 0 ? 32 : 1; k > 0; k--) {
      at = (at + 1) % DEEDS.length; if (hurry > 0) hurry--;
      const d = DEEDS[at]!;
      // Alloc: a line in the register is a rare thing.
      if (!done[at] && total(g, d.row) >= d.need) { done[at] = 1; finish(g, at); length++; } // alloc-ok: when a deed is done
    }
  },
};
