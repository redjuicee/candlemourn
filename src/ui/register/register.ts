/**
 * The register (docs/NIGHTS.md, 6): the book on its lectern in the Late House, also B, and a button on the last page. Chapters down the
 * side, deeds with a bar and a seal, the dead by kind, places and candles. It is made when it is opened and never by the frame.
 */
import { actOf } from '../../engine/keys.ts';
import { findItem } from '../../game/text.ts';
import { HOW_MANY, timesFound } from '../../game/askedafter.ts';
import { ASKED, EACH } from '../../game/data/asked.ts';
import { ASKED_GIFTS } from '../../game/data/askedgifts.ts';
import { ASKED_TEXT, ASKED_UI } from '../../game/words/asked.ts';
import { areaOpen } from '../../game/areas.ts';
import { BY_CLASS, CHAPTER_IDS, DEED_AT, DEED_NIGHT, DEED_ROWS, DEEDS, type ChapterId, type Deed, type DeedRow } from '../../game/data/deeds.ts';
import { Kind } from '../../game/data/nights.ts';
import type { Game } from '../../game/game.ts';
import { AREA_COUNT, AreaId, CLASS_COUNT, UiSound } from '../../game/ids.ts';
import { total } from '../../game/systems/deeds.ts';
import { CLASSES } from '../../game/text.ts';
import { yearOf } from '../../game/trade.ts';
import { CHAPTERS, DEEDS_TEXT } from '../../game/words/deeds.ts';
import { KINDNESSES, NIGHTS_UI } from '../../game/words/nights.ts';
import { LETTERS, LETTERS_UI, STORY } from '../../game/words/letters.ts';
import { DEAD_TEXT, REGISTER_UI as W } from '../../game/words/register.ts';
import { Flag, h, svg } from '../dom.ts';
import { keyCap, price } from '../look/look.ts';
import { PAY_MARK } from '../nights/marks.ts';
import { kindPicture, type Slip } from '../nights/pictures.ts';
import { wood } from '../nights/wood.ts';
import { CROSS } from '../pages/drawings.ts';
import { paper } from '../paper.ts';
import { pointerOver, uiSound } from '../shell.ts';
import { KINDS, likeness } from './dead.ts';
import { PARISH } from '../../game/words/parish.ts';
import { parishMap } from './parish.ts';
import { almanackSheet } from './almanack.ts';
import { LEAF_STAMP } from '../../game/almanack.ts';
import { isHers } from '../../game/systems/farthing.ts';
import { FARTHING_UI, LEARNED } from '../../game/words/farthing.ts';
import { DOG } from '../../game/data/farthing.ts';
import { dogLeaf } from './farthing.ts';
import { homeSoFar, metAny, walkedLeaf } from './walked.ts';
import { TOLD_BY } from '../../game/data/notice.ts';
import { NOTICE_UI } from '../../game/words/notice.ts';
import { noticeLeaf, toldAny, toldBy } from './notice.ts';
import { LONGWAY_UI, WALKERS } from '../../game/words/longway.ts';
import { today } from '../../engine/today.ts';
import { ALMANACK } from '../../game/words/almanack.ts';

const PART = 128;
type Leaf = 'near' | ChapterId | 'dead' | 'places' | 'letters' | 'asked' | 'walked' | 'notice' | 'farthing' | 'parish' | 'almanack';
const LEAVES: readonly Leaf[] = ['near', ...CHAPTER_IDS, 'dead', 'places', 'letters', 'asked', 'walked', 'notice', 'farthing', 'parish', 'almanack'];
/** A blob of red wax with a flame pressed into it. */
const SEAL = '<svg viewBox="0 0 64 64"><path d="M31 3c7-1 10 4 16 5 7 2 12 6 12 13 0 6 3 9 1 16-1 7-7 9-10 14-5 7-11 10-19 9-7 0-12-2-17-7-5-4-9-8-9-15 0-6-3-9 0-16 2-7 7-8 11-13 4-4 8-6 15-6z" fill="#7d1c10"/><path d="M31 5c6-1 9 4 15 5 6 2 10 5 10 11" fill="none" stroke="#d8644a" stroke-width="2.4" stroke-linecap="round" opacity=".8"/><circle cx="32" cy="32" r="19" fill="#97281a"/><path d="M15 37a18 18 0 0 0 34 1" fill="none" stroke="#c44d36" stroke-width="2" opacity=".7"/><circle cx="32" cy="32" r="19" fill="none" stroke="#5a1009" stroke-width="2.4"/><path d="M32 17c6 8 9 11 9 17a9 9 0 0 1-18 0c0-6 3-9 9-17z" fill="#6d150c"/><path d="M32 27c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8z" fill="#c44d36"/></svg>';
/** The fourth light is a lamp on a post: it is turned up, or turned down. */
const lamp = (lit: boolean) => `<svg viewBox="0 0 80 150">${lit ? '<circle cx="48" cy="66" r="30" fill="#e88a2c" opacity=".2"/>' : ''}<path d="M20 134V18h28v14M20 40l18-22" fill="none" stroke="#2c1d11" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 90h28l-4-42H38z" fill="${lit ? '#ffe29a' : '#d8c79c'}" stroke="#2c1d11" stroke-width="2.200"/><path d="M33 48c3-19 27-19 30 0zM32 90h32v8H32z" fill="#2c1d11"/>${lit ? '<path d="M48 56c7 10 9 14 9 19a9 9 0 0 1-18 0c0-5 2-9 9-19z" fill="#c8541c"/><path d="M48 68c3 4 4 6 4 9a4 4 0 0 1-8 0c0-3 1-5 4-9z" fill="#ffe29a"/>' : '<path d="M48 88v-10" stroke="#1c140d" stroke-width="2.600"/>'}<path d="M8 134h56c0 9-56 9-56 0z" fill="#2c1d11"/></svg>`; // alloc-ok: when the page is turned to
/** The last window up the lane, with snow on the sill: a lamp in it, or only the night. */
const pane = (lit: boolean) => `<svg viewBox="0 0 80 150">${lit ? '<circle cx="40" cy="84" r="38" fill="#e88a2c" opacity=".2"/>' : ''}<path d="M13 36h54v84H13z" fill="${lit ? '#ffe29a' : '#2c1d11'}" stroke="#2c1d11" stroke-width="5" stroke-linejoin="round"/><path d="M40 38v80M15 74h50" stroke="${lit ? '#2c1d11' : '#d8c79c'}" stroke-width="3"/>${lit ? '<path d="M40 82c7 10 9 14 9 19a9 9 0 0 1-18 0c0-5 2-9 9-19z" fill="#c8541c"/><path d="M40 94c3 4 4 6 4 9a4 4 0 0 1-8 0c0-3 1-5 4-9z" fill="#ffe29a"/><path d="M30 111h20v7H30z" fill="#2c1d11"/>' : ''}<path d="M7 122h66v9H7z" fill="#e9dab3" stroke="#2c1d11" stroke-width="2.600"/><path d="M8 121c6-8 15-5 22-7 9-3 14 3 22 1 8-1 15 0 20 6z" fill="#f7f2e2" stroke="#2c1d11" stroke-width="1.800"/></svg>`;
/** A candle burned down to `k` of its length, in ink. */
const candle = (k: number, lit: boolean) => { const top = 132 - 92 * k; return `<svg viewBox="0 0 80 150">${lit ? `<path d="M40 ${top - 38}c8 11 11 16 11 23a11 10 0 0 1-22 0c0-7 3-12 11-23z" fill="#c8541c"/><path d="M40 ${top - 22}c4 5 5 8 5 11a5 5 0 0 1-10 0c0-3 1-6 5-11z" fill="#ffe29a"/>` : `<path d="M41 ${top - 10}c-5-6 6-10 1-18-3-5 2-8 2-12" fill="none" stroke="#4b3a28" stroke-width="1.800" opacity=".6"/>`}<path d="M40 ${top - 8}v12" stroke="#1c140d" stroke-width="2.600"/><path d="M24 ${top + 3}c3-6 29-6 32 0l1 ${132 - top - 3}H23z" fill="#e9dab3" stroke="#2c1d11" stroke-width="2.200"/><path d="M26 ${top + 3}c-1 12 0 20 3 20s3-8 3-16M50 ${top + 2}c1 8 0 14 2 14s3-5 3-12" fill="none" stroke="#2c1d11" stroke-width="1.600"/><path d="M8 132h64c0 11-64 11-64 0z" fill="#2c1d11"/><path d="M70 133c9-2 9 8 1 7" fill="none" stroke="#2c1d11" stroke-width="2.600"/></svg>`; };

/** A row as it stands now: its number, the step it is on, and how many are behind it. */
interface Standing { row: DeedRow; n: number; done: number; next: Deed | null; share: number }
function standing(g: Game, row: DeedRow): Standing {
  const at = DEED_AT.get(row.id)!, { deeds } = g.home.register, n = total(g, row);
  let done = 0; while (done < row.steps.length && deeds.includes(DEEDS[at + done]!.id)) done++;
  const next = done < row.steps.length ? DEEDS[at + done]! : null;
  return { row, n, done, next, share: next ? Math.min(1, n / next.need) : 1 };
}
/** What is left under the pin of a letter that nobody has found. */
const TORN = '<svg viewBox="0 0 120 70"><path d="M4 4h92l-9 7 3 8-14 4 1 9-17 2-3 10-15-1-6 10-13 1-7 9-12 4z" fill="#e6d8b2" stroke="#6d5434" stroke-width="1.400" stroke-linejoin="round"/><path d="M16 20h44M16 31h27" stroke="#4b3a28" stroke-width="1.600" stroke-linecap="round" opacity=".34"/><circle cx="13" cy="11" r="4.200" fill="#8a2f14"/><circle cx="11.800" cy="9.800" r="1.300" fill="#e08a62"/></svg>';
/** Somebody, from the back, with a light. */
const OUTLINE = '<svg viewBox="0 0 48 64"><path d="M24 5c6 0 9 4 9 10 0 4-1 6-3 8 7 3 11 9 12 20l1 17H5l1-17c1-11 5-17 12-20-2-2-3-4-3-8 0-6 3-10 9-10z" fill="currentColor"/><circle cx="39" cy="44" r="3.500" fill="var(--hot,#a5441a)"/></svg>';
const lettersIn = (g: Game) => Math.min(LETTERS.length, g.home.register.counts['letters'] ?? 0);
/** How many letters the page speaks of: the first story, and both once that is whole. */
const lettersOf = (n: number) => (n < STORY ? STORY : LETTERS.length);
/** Why there is nothing to read about a place yet. */
const shutFor = (g: Game, a: number) => (g.home.candles[a - 1] ? W.blank : W.closed[a]!);
const shown = (g: Game, row: DeedRow) => row.area === undefined || areaOpen(g.home.candles, row.area) || total(g, row) > 0;
/** "Night 7, the Ringer" */
function when(g: Game, d: Deed) { const s = g.home.register.counts[DEED_NIGHT[DEED_AT.get(d.id)!]!]; return s === undefined ? '' : `${s >= LEAF_STAMP * 10 ? ALMANACK.register : W.night.replace('#', String(Math.floor(s / 10)))}, ${CLASSES[s % 10]!.name.replace(/^The/, 'the')}`; }

export class Register {
  private readonly el: HTMLElement; private readonly on: Flag; private readonly tabs = new Map<Leaf, HTMLButtonElement>(); private readonly counts = new Map<Leaf, HTMLElement>();
  private readonly head = h('h3'); private readonly under = h('p', 'under'); private readonly page = h('div', 'leafpage'); private readonly window: HTMLElement; private readonly sum = h('span', 'sum'); private readonly slip: Slip;
  private g: Game | null = null; private leaf: Leaf = 'near'; open = false;
  constructor(root: HTMLElement, slip: Slip) {
    this.slip = slip;
    const shut = h('button', 'shut', svg(CROSS)); shut.type = 'button'; shut.tabIndex = -1; shut.setAttribute('aria-label', W.shuts); shut.addEventListener('click', () => this.leave());
    const side = h('nav', 'chapters');
    for (const l of LEAVES) {
      const n = h('em'), b = h('button', `chapter ${l}`, h('span', '', this.name(l)), n); b.type = 'button'; b.tabIndex = -1; b.addEventListener('click', () => this.turn(l)); this.tabs.set(l, b); this.counts.set(l, n); side.append(b);
    }
    this.window = h('div', 'window', this.page); this.window.addEventListener('scroll', () => slip.hide());
    const sheet = h('span', 'sheet'); paper(sheet); const desk = h('div', 'desk', side, h('div', 'leaf', sheet, h('header', '', this.head, this.under), this.window)); wood(desk);
    this.el = h('div', 'register', h('section', 'lk-page wax', shut, h('header', 'over', h('h2', 'lk-title', W.title), h('p', '', W.under)), desk,
      h('footer', '', this.sum, h('span', 'keys', keyCap('\u2191'), keyCap('\u2193'), W.turns, keyCap('B'), W.shuts))));
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.el.setAttribute('aria-label', W.title); this.el.dataset['turns'] = ''; this.el.inert = true;
    root.append(this.el); this.on = new Flag(this.el, 'on');
  }
  private name(l: Leaf) { return l === 'near' ? W.near : l === 'dead' ? W.dead : l === 'places' ? W.places : l === 'letters' ? LETTERS_UI.name : l === 'asked' ? ASKED_UI.title : l === 'walked' ? LONGWAY_UI.page : l === 'notice' ? NOTICE_UI.leaf : l === 'farthing' ? FARTHING_UI.name : l === 'parish' ? PARISH.name : l === 'almanack' ? ALMANACK.register : CHAPTERS[l].name; }

  show(g: Game, leaf?: Leaf) {
    this.g = g; this.open = true; this.on.set(true); this.el.inert = false; pointerOver(PART, true); uiSound(UiSound.Open);
    let all = 0, near = 0;
    for (const c of CHAPTER_IDS) { let n = 0, of = 0; for (const row of DEED_ROWS) if (row.chapter === c) { const s = standing(g, row); n += s.done; of += row.steps.length; if (s.next && s.share >= NEAR && shown(g, row)) near++; } all += n; this.counts.get(c)!.textContent = n ? `${n} / ${of}` : ''; this.tabs.get(c)!.classList.toggle('whole', n === of); }
    const got = lettersIn(g); this.counts.get('letters')!.textContent = got ? `${got} / ${lettersOf(got)}` : ''; this.tabs.get('letters')!.classList.toggle('whole', got === LETTERS.length);
    const met = g.home.register.counts[HOW_MANY] ?? 0; this.counts.get('asked')!.textContent = met ? `${met} / ${ASKED.length}` : ''; this.tabs.get('asked')!.classList.toggle('whole', met === ASKED.length);
    this.counts.get('almanack')!.textContent = String(g.home.register.counts['almanack'] ?? ''); this.counts.get('near')!.textContent = near ? String(near) : ''; this.sum.textContent = W.written.replace('#', String(all)).replace('~', String(DEEDS.length));
    // And this one once somebody has asked her to walk them.
    const up = homeSoFar(g); this.tabs.get('walked')!.style.display = metAny(g) ? '' : 'none'; this.counts.get('walked')!.textContent = up ? `${up} / ${WALKERS.length}` : ''; this.tabs.get('walked')!.classList.toggle('whole', up === WALKERS.length);
    this.tabs.get('notice')!.style.display = toldAny(g) ? '' : 'none'; const six = toldBy(g); this.counts.get('notice')!.textContent = `${six} / ${TOLD_BY.length}`; this.tabs.get('notice')!.classList.toggle('whole', six === TOLD_BY.length);
    // He has a leaf once there is something to write on it.
    const his = isHers(g.home.candles), knows = g.home.register.counts[DOG.learned] ?? 0; this.tabs.get('farthing')!.style.display = his ? '' : 'none'; this.counts.get('farthing')!.textContent = knows ? `${knows} / ${LEARNED.length}` : ''; this.tabs.get('farthing')!.classList.toggle('whole', knows === LEARNED.length);
    this.turn(leaf ?? 'near', true);
  }
  /** Shows a chapter. */
  turn(l: Leaf, quiet = false) {
    const g = this.g; if (!g) return; if (l !== this.leaf && !quiet) uiSound(UiSound.Leaf);
    this.leaf = l; this.slip.hide(); for (const [k, b] of this.tabs) { b.classList.toggle('at', k === l); b.setAttribute('aria-current', String(k === l)); }
    this.head.textContent = this.name(l); this.under.textContent = l === 'near' ? W.nearUnder : l === 'dead' ? W.deadUnder : l === 'places' ? W.placesUnder : l === 'letters' ? LETTERS_UI.under : l === 'asked' ? ASKED_UI.under : l === 'walked' ? LONGWAY_UI.pageUnder : l === 'notice' ? NOTICE_UI.under : l === 'farthing' ? FARTHING_UI.under : l === 'parish' ? PARISH.under : l === 'almanack' ? ALMANACK.registerUnder : CHAPTERS[l].under;
    this.page.className = `leafpage ${l === 'notice' ? 'toldleaf' : l === 'dead' || l === 'places' || l === 'letters' || l === 'asked' || l === 'walked' || l === 'farthing' || l === 'parish' || l === 'almanack' ? l : 'deeds'}`; this.page.replaceChildren(...(l === 'dead' ? this.dead(g) : l === 'places' ? this.places(g) : l === 'letters' ? this.letters(g) : l === 'asked' ? this.askedAfter(g) : l === 'walked' ? walkedLeaf(g) : l === 'notice' ? noticeLeaf(g) : l === 'farthing' ? dogLeaf(g, () => { if (this.open && this.leaf === 'farthing') this.turn('farthing', true); }) : l === 'parish' ? [this.parish(g)] : l === 'almanack' ? almanackSheet(g, today()) : l === 'near' ? this.near(g) : this.chapter(g, l)));
    this.window.scrollTop = 0;
  }

  // -------------------------------------------------------------------------------------- deeds
  private near(g: Game) {
    const all = DEED_ROWS.filter((r) => shown(g, r)).map((r) => standing(g, r)).filter((s) => s.next && s.share > 0).sort((a, b) => b.share - a.share).slice(0, 12);
    return all.length ? all.map((s) => this.deed(g, s)) : [h('p', 'blank', W.blank)];
  }
  private chapter(g: Game, c: ChapterId) {
    const out: HTMLElement[] = []; let area = -1;
    for (const row of DEED_ROWS) {
      if (row.chapter !== c) continue;
      if (row.area !== undefined && row.area !== area && row.id !== 'three') { area = row.area; out.push(h('h4', 'place', NIGHTS_UI.areas[area]!)); if (!shown(g, row)) out.push(h('p', 'blank', shutFor(g, area))); }
      if (shown(g, row)) out.push(this.deed(g, standing(g, row)));
    }
    return out;
  }
  private deed(g: Game, s: Standing) {
    const t = DEEDS_TEXT[s.row.id]!, { steps } = s.row, last = s.done ? DEEDS[DEED_AT.get(s.row.id)! + s.done - 1]! : null, own = s.row.cls;
    const mark = h('span', 'waxed', ...(s.next ? [] : [svg(SEAL)]), ...(steps.length > 1 && s.next ? [h('span', 'drops', ...steps.map((_, i) => h('i', i < s.done ? 'on' : '')))] : []));
    const what = h('span', 'what', h('b', '', t.name), h('span', 'line', t.line));
    if (s.next) { const fill = h('i'); fill.style.transform = `scaleX(${s.share})`; what.append(h('span', 'far', h('span', 'track', fill), h('em', '', `${Math.min(s.n, s.next.need).toLocaleString('en')} / ${s.next.need.toLocaleString('en')}`))); }
    if (last) what.append(h('span', 'when', when(g, last)));
    const el = h('div', `deed${s.next ? '' : ' done'}${s.next && s.share >= NEAR ? ' close' : ''}${own !== undefined ? ` c${own}` : ''}`, mark, what, s.next ? this.pays(s.next) : h('span', 'pays'));
    return el;
  }
  private pays(d: Deed) {
    const { pay } = d; let el: HTMLElement, head = '', long = '';
    if (typeof pay === 'number') return h('span', 'pays', price(pay));
    if (pay === 'point') { el = h('span', 'pays', svg(PAY_MARK.years), h('em', '', W.point)); head = W.point; long = W.pointLong; }
    else if (pay === 'thing') { el = h('span', 'pays', svg(PAY_MARK.cherished), h('em', '', W.thing)); head = W.thing; long = W.thingLong; }
    else {
      const k = Kind[pay.opens], t = KINDNESSES[pay.opens]; el = h('span', 'pays gives', kindPicture(k), h('em', '', t.name));
      el.addEventListener('pointerenter', () => this.slip.say(el, t.name, t.line, W.kindnessLong)); el.addEventListener('pointerleave', () => this.slip.hide()); return el;
    }
    el.addEventListener('pointerenter', () => this.slip.say(el, head, long)); el.addEventListener('pointerleave', () => this.slip.hide());
    return el;
  }

  // -------------------------------------------------------------------------------- the other two
  private dead(g: Game) {
    const c = g.home.register.counts, out: HTMLElement[] = [];
    for (let a = 0; a < AREA_COUNT; a++) {
      const mine = KINDS.filter((k) => k.area === a), n = mine.map((k) => k.of.reduce((s, id) => s + (c[id] ?? 0), 0)), some = n.some((v) => v > 0);
      out.push(h('h4', 'place', NIGHTS_UI.areas[a]!));
      if (!some && !areaOpen(g.home.candles, a)) { out.push(h('p', 'blank', shutFor(g, a))); continue; }
      out.push(h('div', 'kinds', ...mine.map((k, i) => { const v = n[i]!, t = DEAD_TEXT[k.id]; return v > 0
        ? h('figure', `kind${k.keeper ? ' keeper' : ''}`, likeness(k.tile), h('figcaption', '', h('b', '', t.name), h('span', 'many', h('strong', '', v.toLocaleString('en')), ` ${W.seen}`), h('span', 'line', t.line)))
        : h('figure', 'kind nobody', h('i', 'print'), h('figcaption', '', h('b', '', '\u00a0'), h('span', 'many', W.never), h('span', 'line', '\u00a0'))); })));
    }
    return out;
  }
  private places(g: Game) {
    const { home, ps } = g, c = home.register.counts;
    const three = h('div', 'three3', ...Array.from({ length: AREA_COUNT }, (_, a) => { const n = home.candles[a] ?? 0, open = a === 0 || areaOpen(home.candles, a) || n > 0;
      return h('figure', `stand${open ? '' : ' shut3'}`, svg(a >= AreaId.School ? (a === AreaId.Snow ? pane : lamp)(open && n === 0) : candle(n ? Math.max(0.12, 1 - n * 0.06) : 1, open && n === 0)), h('figcaption', '', h('b', '', NIGHTS_UI.areas[a]!), h('span', '', open ? (a >= AreaId.School ? W.lamp : W.candle) : shutFor(g, a)), ...(open ? [h('strong', '', n === 0 ? W.never : n === 1 ? W.once : W.times.replace('#', String(n)))] : []))); }));
    const rows = Array.from({ length: CLASS_COUNT }, (_, k) => {
      const own = k === ps.cls ? home : home.others[k], b = BY_CLASS[k]!, sat = Math.max(c[b.sitting] ?? 0, own?.longest ?? 0), out = (c[b.candles] ?? 0) + (c[b.finished] ?? 0) > 0;
      return h('tr', `c${k}${out ? '' : ' none'}`, h('th', '', h('i', 'dot'), CLASSES[k]!.name), ...[c[b.candles] ?? 0, c[b.finished] ?? 0, sat > 1 ? sat : 0, own && own.trade.earned > 0 ? yearOf(own.trade.earned) : 0].map((v) => h('td', '', v ? v.toLocaleString('en') : '\u00b7')));
    });
    return [three, h('table', 'five', h('thead', '', h('tr', '', h('th', '', W.who), ...[W.candles, W.finished, W.longest, W.years].map((t) => h('th', '', t)))), h('tbody', '', ...rows))];
  }

  /** Those that were found, pinned in as they came, the second story under a line of its own, then a torn corner for each that was not. */
  private letters(g: Game) {
    const n = lettersIn(g), pinned = (from: number, to: number) => h('div', 'found', ...LETTERS.slice(from, to).map((l) => h('article', `letter ${l.hand}`, h('p', 'to', l.to), h('p', 'text', l.text), ...(l.from ? [h('p', 'from', l.from)] : [])))); // alloc-ok: the page of letters is turned to
    const rest = LETTERS.slice(n, lettersOf(n)).map(() => h('i', 'torn', svg(TORN)));
    return [...(n ? [pinned(0, Math.min(n, STORY))] : []), ...(n >= STORY ? [h('p', 'blank', LETTERS_UI.second)] : []), ...(n > STORY ? [pinned(STORY, n)] : []), ...(rest.length ? [...(n < STORY ? [h('p', 'blank', LETTERS_UI.none)] : []), h('div', 'missing', ...rest)] : [])];
  }

  /** The fifteen who were asked after: an outline and who wants to know, until they are found. Whose it was stands over it already. A place nobody can go to yet says so once. */
  private askedAfter(g: Game) {
    const { counts } = g.home.register;
    // alloc-ok: the page is turned to
    return NIGHTS_UI.areas.slice(0, AREA_COUNT).map((place, a) => /* alloc-ok: the page is turned to */ h('section', 'askedplace', h('h4', '', place), ...(areaOpen(g.home.candles, a) ? ASKED.slice(a * EACH, a * EACH + EACH).map((d, i) => {
      const who = a * EACH + i, t = ASKED_TEXT[who]!, n = timesFound(counts, who), left = findItem(ASKED_GIFTS[who]!), look = svg(OUTLINE);
      return h('article', n ? 'met' : 'unmet', look, h('div', '', h('b', '', n ? t.name : ASKED_UI.unknown), n ? h('em', '', t.line) : h('p', '', t.slip), ...(n ? [h('p', '', `${n > 1 ? ASKED_UI.again.replace('#', String(n)) : ASKED_UI.once}. ${left ? ASKED_UI.left.replace('~', left.name.startsWith(t.name) ? `the ${left.name.slice(t.name.length + 3)}` : left.name) : ''}.`)] : [])));
    }) : [h('p', 'blank', shutFor(g, a))])));
  }

  private parish(g: Game) { const map = svg(parishMap(g.home.candles, g.home.register.counts)); map.removeAttribute('aria-hidden'); map.addEventListener('click', (e) => { const id = Number((e.target as Element).closest('[data-job]')?.getAttribute('data-job')); if (id) this.onJob(id); }); return map; }

  // --------------------------------------------------------------------------------------- the keys
  leave() { if (!this.open) return; uiSound(UiSound.Close); this.close(); }
  /** Whoever had the keyboard before gets it back. */
  onLeave: () => void = () => {};
  /** A small job was pressed on the map. */
  onJob: (id: number) => void = () => {};
  close() {
    if (!this.open) return;
    this.open = false; this.on.set(false); this.el.inert = true; this.slip.hide(); pointerOver(PART, false); (document.activeElement as HTMLElement | null)?.blur();
    if (this.g?.home.booking) this.g.commands.leave(); this.onLeave();
  }
  key(e: KeyboardEvent): boolean {
    if (!this.open) return false;
    const by = e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : 0, far = e.code === 'PageDown' || e.code === 'Space' || e.code === 'ArrowRight' ? 0.8 : e.code === 'PageUp' || e.code === 'ArrowLeft' ? -0.8 : 0;
    if (by) { let at = LEAVES.indexOf(this.leaf); do at = (at + by + LEAVES.length) % LEAVES.length; while (LEAVES[at] === 'farthing' && this.g && !isHers(this.g.home.candles)); this.turn(LEAVES[at]!); }
    else if (far) this.window.scrollBy({ top: far * this.window.clientHeight });
    else if ((e.code === 'Escape' || actOf(e.code) === 'register' || e.code === 'Backspace') && !e.repeat) this.leave();
    e.preventDefault(); return true;
  }
}
/** From here on it stands under "Nearly there" with an ember beside it. */
const NEAR = 0.6;
