import type { Game } from '../game/game.ts';
import { heaviestHere } from '../game/foes.ts';
import { HEAVY_UI } from '../game/words/heavy.ts';
import { PEAL } from '../game/data/windows.ts';
import { LAST } from '../game/data/perrin.ts';
import { AREA_COUNT, AreaId, UiSound } from '../game/ids.ts';
import { readSave, SAVE_KEY } from '../game/save.ts';
import { lampNow, threeNow, windowNow } from '../game/systems/notices.ts';
import { THREE } from '../game/words/harvey.ts';
import { LAMP, WINDOW } from '../game/words/lamp.ts';
import { DEATH_FIRST, DEATH_LINES, DEATH_TITLE, deathLine, ENDING, FINISHED_READ_BACK, keeperOf, KEEPERS, UI, darkFor, type KeeperWords } from '../game/text.ts';
import { Candle } from './candle.ts';
import { Flag, Txt, h, onResize, ready, replay, screen, svg } from './dom.ts';
import { forgeLook } from './look/smithy.ts';
import { Stage } from './story/stage.ts';
import { button } from './look/look.ts';
import { paper } from './paper.ts';
import { Transform } from '../game/components.ts';
import { BROKEN, CARRIES, DROPPED, DROPPED_OUTSIDE, NIGHT_NAME } from './say.ts';
import { shell, uiSound } from './shell.ts';
import { nextArea } from '../game/areas.ts';
import { candlesOut } from '../game/coats.ts';
import { stubPlaces } from '../game/trade.ts';
import { NIGHTS_UI } from '../game/words/nights.ts';
import { DEED_SAID, REGISTER_UI } from '../game/words/register.ts';
import { saidAfter } from './nights/company.ts';
import { writtenTonight } from '../game/systems/deeds.ts';
import { AREA_MARK, WAY_BOARD, WAY_DOWN } from './nights/marks.ts';
import { gifts, type Slip } from './nights/pictures.ts';
import { copyCard, dayName, ledgerRows } from './nights/almanack.ts';
import { ALMANACK } from '../game/words/almanack.ts';
import { stubMarks, stubsLeft } from './nights/tonight.ts';
import { settings } from './settings.ts';


/** Seconds before anybody can get up, so that a press meant for the fight does not count. */
const UP_AFTER = 0.9;

/** You went out. The room stays visible behind; one line, one button. */
export class Death {
  private readonly on: Flag; private readonly early: Flag; private readonly el: HTMLElement; private readonly line: Txt; private readonly where: Txt; private readonly button: HTMLButtonElement;
  private readonly stub = new Candle({ width: 40, wax: 34, flame: 30, pan: true, pins: false }); private readonly lost: Flag; private readonly stubs: HTMLElement; private readonly left: Txt;
  private readonly game: () => Game; private age = 0; private n = 0; open = false; times = 0;
  constructor(root: HTMLElement, game: () => Game) {
    this.game = game;
    const line = h('p'), dropped = h('p', 'dropped'), left = h('span'); this.stubs = h('div', 'stubs', h('span', 'three'), left); this.left = new Txt(left);
    const build = () => this.stub.build(screen.unit * devicePixelRatio); build(); onResize(build);
    this.button = h('button', 'lk-btn main', UI.getUp); this.button.type = 'button';
    this.button.addEventListener('click', () => { if (this.open && this.age >= UP_AFTER) { uiSound(UiSound.Click); game().commands.respawn(); } });
    this.game = game;
    this.el = h('div', 'death', h('div', 'snuffed', this.stub.el, h('i', 'smoke'), h('i', 'smoke two')), h('h1', '', DEATH_TITLE), h('div', 'lk-rule'), line, this.stubs, dropped, this.button); this.el.inert = true;
    root.append(this.el); this.on = new Flag(this.el, 'on'); this.early = new Flag(this.el, 'early'); this.line = new Txt(line); this.lost = new Flag(dropped, 'on'); this.where = new Txt(dropped);
    this.n = Math.floor(Math.random() * DEATH_LINES.length);
  }
  show() {
    if (this.open) return;
    this.open = true; this.age = 0; this.times++; this.wait(true);
    { const { register } = this.game().home; this.line.set((register.counts['deaths'] ?? 0) <= 1 && candlesOut(this.game()) === 0 ? DEATH_FIRST : deathLine(this.n++, this.game().level.lampsLit)); } this.count();
    this.on.set(true); this.el.inert = false;
  }
  /** In a sitting: how many stubs of candle that leaves. The game counts the one that has just gone when she goes out, or when she gets up. */
  private count() { const { run } = this.game(), sits = run.depth > 0; this.stubs.classList.toggle('on', sits); if (!sits) return; this.stubs.firstElementChild!.replaceChildren(...stubMarks(this.game(), run.stubs)); this.left.set(stubsLeft(this.game())); this.shownStubs = run.stubs; }
  private shownStubs = -1;
  hide() { if (!this.open) return; this.open = false; this.on.set(false); this.el.inert = true; this.button.blur(); }
  key(e: KeyboardEvent) { if (this.open && (e.code === 'Enter' || e.code === 'Space')) { this.button.click(); e.preventDefault(); return true; } return this.open; }
  /** Dimmed while a press would still do nothing. */
  private wait(v: boolean) { this.early.set(v); this.button.setAttribute('aria-disabled', v ? 'true' : 'false'); }
  frame(dt: number) { if (this.open) { this.age += dt; this.stub.draw(dt, 1, 0); const g = this.game(), b = g.home.bundle; if (g.run.stubs !== this.shownStubs && g.run.depth > 0) this.count(); this.lost.set(b !== null); if (b) this.where.set(Math.abs(b.x - Transform.x[g.player]!) + Math.abs(b.z - Transform.z[g.player]!) > 6 ? DROPPED_OUTSIDE : DROPPED); if (this.age >= UP_AFTER && this.early.value) { this.wait(false); this.button.focus({ preventScroll: true }); } } }
}

/** He asks, and one word is offered. Seconds from the start of the scene. */
const ASK_AT = 1.1, WORD_AT = 3.4;
/** Where there is more to tell than one word: when the answer to one comes, and how long after it the next is offered. */
const ANSWER_AT = 2.6, NEXT_AFTER = 2.4;
/** Every line of whoever keeps the candle after the last word has been said, in seconds from then. */
const NAMING = KEEPERS.map((k) => { let t = 3.2; return [...k.says.named, ...k.says.end].map((text) => { const at = t; t += 2.6 + text.length * 0.035; return { at, text }; }); });
const linesOf = (area: number) => NAMING[area] ?? NAMING[0]!;

/** Whoever keeps the candle asks once more. The player says it, and at the Weir there are three things to say. Then the last lines, and the player puts the candle out. */
export class Naming {
  private readonly on: Flag; private readonly el: HTMLElement; private readonly mine: Txt; private readonly his: Txt; private readonly button: HTMLButtonElement; private readonly word: HTMLButtonElement;
  private readonly offered: Flag; private readonly ready_: Flag;
  private readonly inMine: Animation; private readonly inHis: Animation;
  /** Seconds since the scene began, or since the word was said. */
  private t = 0; private i = 0; private asked = false; private said = false; open = false;
  /** Whose candle it is, what has been told so far, and when the next word may be offered. */
  private who: KeeperWords = KEEPERS[0]!; private lines = linesOf(0); private told = 0; private answered = true; private wordAt = WORD_AT;
  private readonly game: () => Game; private readonly label: Txt;
  private get promptAt() { return this.lines[this.lines.length - 1]!.at + 2.2; }
  constructor(root: HTMLElement, game: () => Game) {
    this.game = game;
    const mine = h('p', 'mine'), his = h('p', 'his');
    this.word = h('button', 'word'); this.word.type = 'button'; this.label = new Txt(this.word);
    this.word.addEventListener('click', () => { if (this.offered.value && this.t >= this.wordAt + 0.5) this.speak(); });
    this.button = h('button', 'putout'); this.button.type = 'button';
    this.button.addEventListener('click', () => { if (this.said && this.t >= this.promptAt) { this.button.blur(); game().commands.finishCandle(); } });
    this.el = h('div', 'naming', mine, this.word, his, this.button); this.el.inert = true; root.append(this.el);
    this.on = new Flag(this.el, 'on'); this.offered = new Flag(this.el, 'offered'); this.ready_ = new Flag(this.el, 'ready'); this.mine = new Txt(mine); this.his = new Txt(his);
    this.inMine = ready(mine, [{ opacity: 1, transform: 'scale(.86)' }, { opacity: 1, transform: 'none', offset: 0.18, easing: 'linear' }, { opacity: 1, transform: 'none', offset: 0.7 }, { opacity: 0, transform: 'none' }], { duration: 3000, easing: 'ease-out' });
    this.inHis = ready(his, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
  }
  show(open: boolean) {
    if (open === this.open) return;
    this.open = open; this.t = 0; this.i = 0; this.asked = this.said = false; this.on.set(open); this.offered.set(false); this.ready_.set(false); this.el.inert = !open;
    if (open) { const area = this.game().run.area; this.who = keeperOf(area); this.lines = linesOf(area); this.button.textContent = this.who.prompt; this.el.classList.toggle('long', this.who.tells.length > 1); this.told = 0; this.answered = true; this.wordAt = WORD_AT; this.offer(); this.game().commands.told?.(0, false); }
    this.his.set('');
  }
  private offer() { const { word } = this.who.tells[this.told]!; this.label.set(word); this.word.setAttribute('aria-label', `Say it: ${word}`); } // alloc-ok: three times in a night
  private speak() {
    const now = this.who.tells[this.told++]!;
    this.t = 0; this.offered.set(false); this.word.blur(); this.his.set('');
    if (this.told >= this.who.tells.length) this.said = true;
    else { this.answered = false; this.wordAt = ANSWER_AT + NEXT_AFTER; }
    this.game().commands.told?.(this.told, this.said);
    this.mine.set(now.says ?? now.word); replay(this.inMine); uiSound(UiSound.Title);
  }
  /** Jump ahead, for the test page. */
  /** The button is about to be offered: time to show what it is about. */
  get atCandle() { return this.open && this.said && this.t > this.promptAt - 2.6; }
  skip(t: number, said: boolean) { while (said && !this.said) this.speak(); this.t = t; }
  key(e: KeyboardEvent) {
    // A key still held from the fight must not say it.
    if (this.open && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) { e.preventDefault(); if (!e.repeat) (this.said ? this.button : this.word).click(); }
    return this.open;
  }
  private line(s: string) { this.his.set(s); replay(this.inHis); shell.murmur?.(); }
  frame(dt: number) {
    if (!this.open) return;
    this.t += dt;
    if (!this.said) {
      if (!this.asked && this.t >= ASK_AT) { this.asked = true; this.line(this.who.says.ask[0]!); }
      if (!this.answered && this.t >= ANSWER_AT) { this.answered = true; this.line(this.who.tells[this.told - 1]!.answer ?? ''); this.offer(); }
      if (this.t >= this.wordAt && !this.offered.value) { this.offered.set(true); this.word.focus({ preventScroll: true }); }
      return;
    }
    while (this.i < this.lines.length && this.t >= this.lines[this.i]!.at) this.line(this.lines[this.i++]!.text);
    if (this.t >= this.promptAt && !this.ready_.value) { this.ready_.set(true); this.button.focus({ preventScroll: true }); }
  }
}

/** Seconds between the word and the dark: the candle goes out in sight, and then the hall is left alone for a moment. */
const DARK_AT = 5;
/** At the Ferry School there is something to see first: ten windows (game/data/windows.ts). In the Round they go out one after another (game/data/perrin.ts). */
const darkAt = (g: Game) => (g.run.area === AreaId.School ? PEAL.from + 8 * PEAL.every + PEAL.last + 1.6 : g.run.area === AreaId.Snow ? LAST.windows + LAST.count * LAST.every + 1.4 : DARK_AT);

/** The end: a few lines over the dark, then the ledger, written out one name at a time, then the bill. */
export class Ending {
  private readonly on: Flag; private readonly el: HTMLElement; private readonly dark: Txt; private readonly darkIn: Animation; private readonly page: HTMLElement; private readonly book: HTMLElement;
  private readonly bookOn: Flag;
  private t = 0; private part = 0; private i = 0; private next = 0; private lines: HTMLElement[] = []; private tops: number[] = []; private shift = 0; private want = 0; private view = 0;
  private quick = false; private inBook = false; open = false;
  private readonly game: () => Game; private readonly deaths: () => number;
  private readonly slip: Slip; private readonly board: () => void; private readonly ways = h('div', 'onward');
  /** One page more, once: the first time all three candles are out, and the first time the lamp at the landing is turned down. */
  private readonly stage = new Stage(1.1); private readonly leaf: HTMLElement; private readonly leafOn: Flag; private readonly turn: HTMLButtonElement; private leafed = false; private leafBits: HTMLElement[] = [];
  /** `board`: brings up the notices for another night. */
  /** Opens the register over it. */
  private readonly read: () => void;
  constructor(root: HTMLElement, game: () => Game, deaths: () => number, slip: Slip, board: () => void, read: () => void) {
    this.game = game; this.deaths = deaths; this.slip = slip; this.board = board; this.read = read;
    const dark = h('p', 'dark'); this.dark = new Txt(dark);
    this.page = h('div', 'entries');
    this.book = h('div', 'book', h('div', 'window', this.page)); paper(this.book);
    this.turn = button(THREE.turn, () => { if (this.part !== 3) return; uiSound(UiSound.Click); this.turn.blur(); this.leafOn.set(false); this.leaf.inert = true; this.finish(); setTimeout(() => { if (this.part !== 3) this.stage.clear(); }, 1800); }, { main: true });
    this.leaf = h('div', 'book leaf'); paper(this.leaf); this.leaf.inert = true;
    this.el = h('div', 'ending', dark, h('div', 'spread', this.book, this.leaf, this.ways)); this.el.inert = true; root.append(this.el);
    this.on = new Flag(this.el, 'on'); this.bookOn = new Flag(this.book, 'on'); this.leafOn = new Flag(this.leaf, 'on');
    this.darkIn = ready(dark, [{ opacity: 0 }, { opacity: 1, offset: 0.22 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 4300 });
    this.el.addEventListener('click', () => { if (this.part === 1) this.quick = true; });
  }
  show(open: boolean) {
    if (open === this.open) return;
    this.open = open; if (!open) this.on.set(false); this.el.inert = !open; this.t = 0; this.part = 0; this.i = 0; this.next = darkAt(this.game()) + 2.2; this.quick = false; this.bookOn.set(false); this.leafOn.set(false); this.leaf.inert = true; this.leafed = false;
    this.dark.set(''); this.ways.replaceChildren(); this.ways.inert = true; this.el.classList.remove('done');
    if (!open) return; this.write();
    // Closed here and opened again: what was said over the dark has been said. The page is there, and what one can do now.
    if (this.game().level.seconds === 0) this.skip(2);
  }
  skip(part: number) { this.t = darkAt(this.game()); if (part >= 1) { this.part = 1; this.i = 0; this.next = 0; this.dark.set(''); this.bookOn.set(true); } if (part >= 2) this.quick = true; }

  /** Lays the whole ledger out at once, unseen, and measures it once; after that only opacity and one transform change. */
  private write() {
    const { level: lv, run } = this.game(), box = this.page; box.replaceChildren();
    const back = lv.seconds === 0, seen = new Set<number>(), names: string[] = [];
    for (const i of lv.finished) if (!seen.has(i)) { seen.add(i); const l = FINISHED_READ_BACK[i]; if (l) names.push(l); }
    box.append(h('h2', '', ENDING.listTitle, h('span', 'nth', run.leaf ? dayName(run.leaf.date) : NIGHT_NAME(this.game().home.night))));
    const entry = (s: string, cls = '') => { const c = s.indexOf(','); return h('p', `entry ${cls}`, h('b', '', c > 0 ? s.slice(0, c) : s), c > 0 ? s.slice(c) : ''); };
    for (const n of names) box.append(entry(n));
    keeperOf(run.area).last.forEach((n, i) => box.append(entry(n, i ? 'last girl' : 'last')));
    const mins = Math.floor(lv.seconds / 60), secs = Math.floor(lv.seconds % 60), row = (a: string, b: string, cls = '') => h('p', `sum ${cls}`, h('span', '', a), h('i'), h('b', '', b));
    // Opened again, the page has lost its small print: who it was and how long it took went with the night itself.
    if (back) box.append(h('h3', '', UI.billTitle), row(run.depth > 0 ? NIGHTS_UI.sitting : UI.billCandles, String(run.depth + 1)), row(UI.billOwed, UI.billOwedValue, 'owed'));
    else box.append(h('h3', '', UI.billTitle), row(UI.billTime, `${mins}:${String(secs).padStart(2, '0')}`), row(UI.billFinished, String(lv.kills)), row(UI.billNamed, String(names.length)),
      row(UI.billOut, String(this.deaths())), row(UI.billLamps, String(lv.lampsLit)), row(run.depth > 0 ? NIGHTS_UI.sitting : UI.billCandles, String(run.depth + 1)), row(UI.billOwed, UI.billOwedValue, 'owed'));
    if (run.heavy > 0) box.lastElementChild!.before(row(HEAVY_UI.title, HEAVY_UI.names[run.heavy]!));
    const most = heaviestHere(this.game()); if (most > 0 && most !== run.heavy) box.lastElementChild!.before(row(HEAVY_UI.most, HEAVY_UI.names[most]!));
    box.append(...ledgerRows(this.game(), row));
    // What was finished as the candle went out was said to nobody.
    const lines = writtenTonight(this.game()); this.inBook = lines > 0; if (lines > 0) box.append(row(DEED_SAID.tonight, String(lines)));
    if (run.order.length) box.append(h('h3', '', NIGHTS_UI.given), h('div', 'given', ...gifts(run, this.slip)));
    this.lines = [...box.children] as HTMLElement[];
    this.tops = this.lines.map((l) => l.offsetTop + l.offsetHeight);
    this.view = box.parentElement!.clientHeight; this.shift = this.want = 0; box.style.transform = 'none';
  }

  frame(dt: number) {
    if (!this.open) return;
    this.t += dt; this.next -= dt; if (this.part === 3) this.stage.frame(dt);
    if (this.t >= darkAt(this.game())) this.on.set(true);
    if (this.part === 0 && this.next <= 0) {
      const g = this.game(), dark = [...darkFor(g.ps.cls, g.run.area), ...saidAfter(g)]; // alloc-ok: once every few seconds, over the dark
      if (this.i < dark.length) { this.dark.set(dark[this.i++]!); replay(this.darkIn); this.next = 4.6; }
      else { this.part = 1; this.i = 0; this.bookOn.set(true); this.next = 1.4; }
    } else if (this.part === 1) {
      while (this.next <= 0 && this.i < this.lines.length) {
        const l = this.lines[this.i]!; l.classList.add('in');
        this.want = Math.max(0, this.tops[this.i]! - this.view * (this.i >= this.lines.length - 1 ? 1 : 0.86));
        this.i++;
        const last = this.lines[this.i]?.classList.contains('last') || l.classList.contains('last');
        this.next += this.quick ? 0.06 : last ? 2.4 : l.tagName !== 'P' ? 0.9 : l.classList.contains('sum') ? 0.4 : 0.85;
      }
      if (this.i >= this.lines.length && this.next <= 0) { const g = this.game(), more = this.leafed ? null : threeNow(g) ? THREE : lampNow(g) ? LAMP : windowNow(g) ? WINDOW : null; if (more) this.showLeaf(more); else this.finish(); }
    }
    if (Math.abs(this.want - this.shift) > 0.3) {
      this.shift += (this.want - this.shift) * Math.min(1, dt * (this.quick ? 7 : 2.4));
      this.page.style.transform = `translateY(${-this.shift.toFixed(1)}px)`;
    }
  }
  private showLeaf(page: typeof THREE | typeof LAMP | typeof WINDOW) { const bits = [h('div', 'plate1', this.stage.el), h('div', 'words1', h('h2', '', page.title), ...page.lines.map((l) => h('p', '', l)), this.turn)]; for (const b of this.leafBits) b.remove(); this.leafBits = bits; this.leaf.append(...bits); this.part = 3; this.leafed = true; this.leaf.inert = false; this.leafOn.set(true); this.turn.focus({ preventScroll: true }); this.stage.clear(); void this.stage.show(page === LAMP ? 'lamp' : page === WINDOW ? 'window' : 'three', [], page.seen); } // alloc-ok: once in all the nights
  /** The ledger moves aside, and what one can do now stands beside it. */
  private finish() {
    this.part = 2;
    const g = this.game(), { run, home } = g, sits = run.depth > 0, { leaf } = run;
    // Somebody comes back from before there was a register: it is written up while the page opens.
    const lines = writtenTonight(g); if (!this.inBook && lines > 0) { this.inBook = true; [...this.page.querySelectorAll('.sum')].pop()?.after(h('p', 'sum in', h('span', '', DEED_SAID.tonight), h('i'), h('b', '', String(lines)))); }
    const way = (cls: string, picture: string, name: string, fn: () => void, ...lines: (HTMLElement | string)[]) => {
      const b = h('button', `onto ${cls}`, h('span', 'view', svg(picture)), h('span', 'tells', h('b', '', name), ...lines.map((l) => (typeof l === 'string' ? h('span', '', l) : l)))); b.type = 'button';
      b.addEventListener('click', () => { uiSound(UiSound.Click); fn(); }); return b;
    };
    const left = h('em', 'remains', ...stubMarks(g, sits ? run.stubs : stubPlaces(g)), h('span', 'nextis', svg(AREA_MARK[nextArea(g)] ?? AREA_MARK[0]!, 'areamark'), `${NIGHTS_UI.nextIs}: ${NIGHTS_UI.areas[nextArea(g)]}`));
    const down = way('down', WAY_DOWN, NIGHTS_UI.goDown, () => g.commands.goDown(), sits ? NIGHTS_UI.goDeeper : NIGHTS_UI.goDownLine.replace('~', NIGHTS_UI.stubsAre[stubPlaces(g)] ?? String(stubPlaces(g))), left);
    const other = way('other', WAY_BOARD, NIGHTS_UI.another, () => { if (home.board.length) this.board(); else g.commands.nextNight(); }, home.board.length ? NIGHTS_UI.anotherLine : NIGHTS_UI.anotherPlain, h('em', '', `${NIGHT_NAME(home.night + (leaf ? 0 : 1))}. ${leaf ? ALMANACK.home : CARRIES}`));
    const same = sits ? null : button(leaf ? ALMANACK.again : NIGHTS_UI.same, () => { uiSound(UiSound.Click); g.commands.restart(); });
    const book = button(REGISTER_UI.open, () => { uiSound(UiSound.Click); this.read(); });
    this.ways.replaceChildren(h('div', 'said', ...(leaf ? ALMANACK.after : keeperOf(run.area).after).map((l) => h('p', '', l))), leaf ? copyCard(g) : down, other, h('div', 'small2', ...(same ? [same] : []), book)); this.ways.inert = false; this.el.classList.add('done'); this.at(0);
  }
  private at(i: number) { const all = [...this.ways.querySelectorAll('button')]; all[(i + all.length) % all.length]?.focus({ preventScroll: true }); }
  /** The board was put away again. */
  again() { if (this.part === 2) this.at(1); }
  key(e: KeyboardEvent) {
    if (!this.open || this.part < 1) return; const by = e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 0;
    if (this.part === 3) return;
    if (this.part === 1) { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); this.quick = true; } return; }
    const page = e.code === 'PageDown' ? 0.8 : e.code === 'PageUp' ? -0.8 : 0; if (page) { e.preventDefault(); this.page.parentElement!.scrollBy({ top: page * this.view }); }
    if (by) { e.preventDefault(); this.at([...this.ways.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement) + by); }
  }
}

/** Whether this browser has any 3D at all. */
async function canDraw() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return true; }
    const gpu = (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return !!(await gpu?.requestAdapter());
  } catch { return false; }
}

/** By AreaId, '1' where the light is still burning, out of what was kept. This is before there is a game. */
function lightsLeft(): string[] { let out: readonly number[] = []; try { out = readSave(localStorage.getItem(SAVE_KEY))?.candles ?? []; } catch { /* nothing is kept, then */ } return Array.from({ length: AREA_COUNT }, (_, a) => ((out[a] ?? 0) > 0 ? '0' : '1')); }

/** The middle of the painted flame, as shares of the lettering's width and height (atlas.json, title.flame). */
const FLAME_X = 39.1, FLAME_Y = 29.1;

/**
 * Loading and the title page, drawn over index.html's #loading. The lettering starts cold. As the
 * game loads, the light of its own candle spreads out over the word; when all of it is lit, the door
 * can be opened. Behind it, once there is something to see, is the first stair.
 */
export class Title {
  private readonly el: HTMLElement; private readonly text: HTMLElement | null; private readonly lit: HTMLElement | null = null;
  private p = 0; private shown = 0; private drawn = -1; private raf = 0; private last = 0; private started = false;
  /** The valley at night, and a light in each of the four places she has not been to put it out. */
  private readonly valley = new Stage(0.8);
  constructor() {
    this.el = document.getElementById('loading') ?? h('div'); this.text = document.getElementById('loading-text');
    const h1 = this.el.querySelector('h1'), cold = h1?.querySelector('img'), bar = this.el.querySelector<HTMLElement>('#loading-bar i');
    if (h1 && cold) {
      const lit = (this.lit = h('span', 'lit')), copy = cold.cloneNode() as HTMLImageElement, flare = h('i', 'flare');
      copy.alt = ''; lit.append(copy); flare.style.left = `${FLAME_X}%`; flare.style.top = `${FLAME_Y}%`;
      h1.append(lit, flare);
    }
    h1?.after(h('p', 'meaning', UI.meaning));
    this.el.classList.add('dressed'); this.el.classList.toggle('calm', settings.reducedFlashes); document.body.classList.add('atdoor');
    void forgeLook();
    this.valley.el.classList.add('valley'); this.valley.el.classList.toggle('calm', settings.reducedFlashes); this.el.prepend(this.valley.el); if (!/[?&](bench|still)\b/.test(location.search)) void this.valley.show('valley', lightsLeft()).then(() => { this.valley.el.classList.add('on'); });
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
      // The page's own bar (which works without any of this) also counts.
      if (bar && !this.started) this.p = Math.max(this.p, (parseFloat(bar.style.width) || 0) / 100);
      this.shown += (this.p - this.shown) * Math.min(1, dt * 5);
      const r = Math.round(4 + this.shown * 72);
      if (r !== this.drawn && this.lit) { this.drawn = r; this.lit.style.setProperty('--r', `${r}%`); }
      if (this.el.classList.contains('ready')) this.valley.frame(dt); if (this.shown >= 0.999) this.el.classList.add('full');
      if (!this.started) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  /** p: 0 to 1. */
  progress(p: number, text?: string) { this.p = Math.max(this.p, Math.min(1, p)); if (text !== undefined && this.text) this.text.textContent = text; }
  /** Offers the button and answers when it is pressed. That press may also start the sound. */
  /** `other`: a second way in, for those who come back. Answers whether that one was taken. */
  ready(other = ''): Promise<boolean> {
    this.p = 1;
    if (this.text) this.text.textContent = UI.ready;
    const b = h('button', 'start lk-btn main', UI.start); b.type = 'button';
    const o = other ? h('button', 'other lk-btn', other) : null; if (o) o.type = 'button';
    this.el.append(b, ...(o ? [o] : [])); this.el.classList.add('ready'); b.focus({ preventScroll: true });
    return new Promise((ok) => { for (const way of [b, o]) way?.addEventListener('click', () => { if (this.started) return; uiSound(UiSound.Title); this.close(); ok(way === o); }); });
  }
  close() {
    if (this.started) return;
    this.started = true; this.el.classList.add('done'); document.body.classList.remove('atdoor');
    setTimeout(() => { cancelAnimationFrame(this.raf); this.valley.clear(); this.el.remove(); }, 1200);
  }
  /** Something stopped the game from starting. Says why in words; the error itself belongs in the console. */
  async broke() { this.fail((await canDraw()) ? BROKEN : UI.noGraphics); }
  fail(text: string = UI.noGraphics) { if (this.text) this.text.textContent = text; this.el.classList.add('failed'); }
}
