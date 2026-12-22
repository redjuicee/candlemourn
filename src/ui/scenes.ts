import type { Game } from '../game/game.ts';
import { UiSound } from '../game/ids.ts';
import { DEATH_LINES, DEATH_TITLE, deathLine, ENDING, FINISHED_READ_BACK, LAST_NAMES, MOURNER_SAYS, OSMER, UI } from '../game/text.ts';
import { Candle } from './candle.ts';
import { Flag, Txt, h, onResize, ready, replay, screen } from './dom.ts';
import { paper } from './paper.ts';
import { uiSound } from './shell.ts';

/** You went out. The room stays visible behind; one line, one button. */
export class Death {
  private readonly on: Flag; private readonly el: HTMLElement; private readonly line: Txt; private readonly button: HTMLButtonElement;
  private readonly game: () => Game; private age = 0; private n = 0; open = false; times = 0;
  constructor(root: HTMLElement, game: () => Game) {
    this.game = game;
    const line = h('p');
    this.button = h('button', 'quiet', UI.getUp); this.button.type = 'button';
    this.button.addEventListener('click', () => { if (this.open && this.age > 0.9) { uiSound(UiSound.Click); game().commands.respawn(); } });
    this.el = h('div', 'death', h('h1', '', DEATH_TITLE), line, this.button); this.el.inert = true;
    root.append(this.el); this.on = new Flag(this.el, 'on'); this.line = new Txt(line);
    this.n = Math.floor(Math.random() * DEATH_LINES.length);
  }
  show() {
    if (this.open) return;
    this.open = true; this.age = 0; this.times++;
    this.line.set(deathLine(this.n++, this.game().level.lampsLit)); this.on.set(true); this.el.inert = false;
  }
  hide() { if (!this.open) return; this.open = false; this.on.set(false); this.el.inert = true; this.button.blur(); }
  key(e: KeyboardEvent) { if (this.open && (e.code === 'Enter' || e.code === 'Space')) { this.button.click(); e.preventDefault(); return true; } return this.open; }
  frame(dt: number) { if (this.open) { const was = this.age; this.age += dt; if (was < 1 && this.age >= 1) this.button.focus({ preventScroll: true }); } }
}

/** When each line of the naming comes, in seconds. The player's one word first, then his. */
const NAMING: { at: number; mine: boolean; text: string }[] = [];
{
  let t = 1.4;
  NAMING.push({ at: t, mine: true, text: MOURNER_SAYS }); t += 3.6;
  for (const l of [...OSMER.named, ...OSMER.end]) { NAMING.push({ at: t, mine: false, text: l }); t += 2.6 + l.length * 0.035; }
}
const PROMPT_AT = NAMING[NAMING.length - 1]!.at + 2.2;

/** The Mourner says it, he repeats it, he hands over the snuffer, and the player puts the candle out. */
export class Naming {
  private readonly on: Flag; private readonly el: HTMLElement; private readonly mine: Txt; private readonly his: Txt; private readonly button: HTMLButtonElement; private readonly ready_: Flag;
  private readonly inMine: Animation; private readonly inHis: Animation;
  private t = 0; private i = 0; open = false;
  constructor(root: HTMLElement, game: () => Game) {
    const mine = h('p', 'mine'), his = h('p', 'his');
    this.button = h('button', 'putout', ENDING.prompt); this.button.type = 'button';
    this.button.addEventListener('click', () => { if (this.t >= PROMPT_AT) { this.button.blur(); game().commands.finishCandle(); } });
    this.el = h('div', 'naming', mine, his, this.button); this.el.inert = true; root.append(this.el);
    this.on = new Flag(this.el, 'on'); this.ready_ = new Flag(this.el, 'ready'); this.mine = new Txt(mine); this.his = new Txt(his);
    this.inMine = ready(mine, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 3400 });
    this.inHis = ready(his, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
  }
  show(open: boolean) {
    if (open === this.open) return;
    this.open = open; this.t = 0; this.i = 0; this.on.set(open); this.ready_.set(false); this.el.inert = !open;
    this.his.set('');
  }
  /** Jump ahead, for the test page. */
  skip(t: number) { this.t = t; }
  key(e: KeyboardEvent) { if (this.open && (e.code === 'Enter' || e.code === 'Space')) { this.button.click(); e.preventDefault(); } return this.open; }
  frame(dt: number) {
    if (!this.open) return;
    this.t += dt;
    while (this.i < NAMING.length && this.t >= NAMING[this.i]!.at) {
      const l = NAMING[this.i++]!;
      if (l.mine) { this.mine.set(l.text); replay(this.inMine); } else { this.his.set(l.text); replay(this.inHis); }
    }
    if (this.t >= PROMPT_AT && !this.ready_.value) { this.ready_.set(true); this.button.focus({ preventScroll: true }); }
  }
}

/** The end: a few lines over the dark, then the ledger, written out one name at a time, then the bill. */
export class Ending {
  private readonly on: Flag; private readonly el: HTMLElement; private readonly dark: Txt; private readonly darkIn: Animation; private readonly page: HTMLElement; private readonly book: HTMLElement; private readonly foot: HTMLElement;
  private readonly bookOn: Flag;
  private t = 0; private part = 0; private i = 0; private next = 0; private lines: HTMLElement[] = []; private tops: number[] = []; private shift = 0; private want = 0; private view = 0;
  private quick = false; open = false;
  private readonly game: () => Game; private readonly deaths: () => number;
  constructor(root: HTMLElement, game: () => Game, deaths: () => number) {
    this.game = game; this.deaths = deaths;
    const dark = h('p', 'dark'); this.dark = new Txt(dark);
    this.page = h('div', 'entries'); this.foot = h('div', 'foot');
    this.book = h('div', 'book', h('div', 'window', this.page)); paper(this.book);
    this.el = h('div', 'ending', dark, this.book, this.foot); this.el.inert = true; root.append(this.el);
    this.on = new Flag(this.el, 'on'); this.bookOn = new Flag(this.book, 'on');
    this.darkIn = ready(dark, [{ opacity: 0 }, { opacity: 1, offset: 0.22 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 4300 });
    this.el.addEventListener('click', () => { if (this.part === 1) this.quick = true; });
  }
  show(open: boolean) {
    if (open === this.open) return;
    this.open = open; this.on.set(open); this.el.inert = !open; this.t = 0; this.part = 0; this.i = 0; this.next = 2.2; this.quick = false; this.bookOn.set(false);
    this.dark.set(''); this.foot.replaceChildren(); this.foot.classList.remove('on');
    if (open) this.write();
  }
  skip(part: number) { if (part >= 1) { this.part = 1; this.i = 0; this.next = 0; this.dark.set(''); this.bookOn.set(true); } if (part >= 2) this.quick = true; }

  /** Lays the whole ledger out at once, unseen, and measures it once; after that only opacity and one transform change. */
  private write() {
    const { level: lv } = this.game(), box = this.page; box.replaceChildren();
    const seen = new Set<number>(), names: string[] = [];
    for (const i of lv.finished) if (!seen.has(i)) { seen.add(i); const l = FINISHED_READ_BACK[i]; if (l) names.push(l); }
    box.append(h('h2', '', ENDING.listTitle));
    const entry = (s: string, cls = '') => { const c = s.indexOf(','); return h('p', `entry ${cls}`, h('b', '', c > 0 ? s.slice(0, c) : s), c > 0 ? s.slice(c) : ''); };
    for (const n of names) box.append(entry(n));
    LAST_NAMES.forEach((n, i) => box.append(entry(n, i ? 'last girl' : 'last')));
    const mins = Math.floor(lv.seconds / 60), secs = Math.floor(lv.seconds % 60), row = (a: string, b: string, cls = '') => h('p', `sum ${cls}`, h('span', '', a), h('i'), h('b', '', b));
    box.append(h('h3', '', UI.billTitle), row(UI.billTime, `${mins}:${String(secs).padStart(2, '0')}`), row(UI.billFinished, String(lv.kills)), row(UI.billNamed, String(names.length)),
      row(UI.billOut, String(this.deaths())), row(UI.billLamps, String(lv.lampsLit)), row(UI.billCandles, '1'), row(UI.billOwed, UI.billOwedValue, 'owed'));
    this.lines = [...box.children] as HTMLElement[];
    this.tops = this.lines.map((l) => l.offsetTop + l.offsetHeight);
    this.view = box.parentElement!.clientHeight; this.shift = this.want = 0; box.style.transform = 'none';
  }

  frame(dt: number) {
    if (!this.open) return;
    this.t += dt; this.next -= dt;
    if (this.part === 0 && this.next <= 0) {
      if (this.i < ENDING.dark.length) { this.dark.set(ENDING.dark[this.i++]!); replay(this.darkIn); this.next = 4.6; }
      else { this.part = 1; this.i = 0; this.bookOn.set(true); this.next = 1.4; }
    } else if (this.part === 1) {
      while (this.next <= 0 && this.i < this.lines.length) {
        const l = this.lines[this.i]!; l.classList.add('in');
        this.want = Math.max(0, this.tops[this.i]! - this.view * (this.i >= this.lines.length - 1 ? 1 : 0.86));
        this.i++;
        const last = this.lines[this.i]?.classList.contains('last') || l.classList.contains('last');
        this.next += this.quick ? 0.06 : last ? 2.4 : l.tagName !== 'P' ? 0.9 : l.classList.contains('sum') ? 0.4 : 0.85;
      }
      if (this.i >= this.lines.length && this.next <= 0) this.finish();
    }
    if (Math.abs(this.want - this.shift) > 0.3) {
      this.shift += (this.want - this.shift) * Math.min(1, dt * (this.quick ? 7 : 2.4));
      this.page.style.transform = `translateY(${-this.shift.toFixed(1)}px)`;
    }
  }
  private finish() {
    this.part = 2;
    const b = h('button', 'quiet', ENDING.again); b.type = 'button';
    b.addEventListener('click', () => { uiSound(UiSound.Click); this.game().commands.restart(); });
    this.foot.replaceChildren(...ENDING.after.map((l) => h('p', '', l)), b); this.foot.classList.add('on');
  }
}

/**
 * Loading and the title page, drawn over index.html's #loading. While loading, a candle is poured:
 * its height is the progress. When everything is ready it is lit, and the button appears.
 */
export class Title {
  private readonly el: HTMLElement; private readonly text: HTMLElement | null; private readonly candle = new Candle({ width: 74, wax: 210, flame: 128, pan: true, pins: false });
  private p = 0; private shown = 0; private lit = 0; private raf = 0; private last = 0; private started = false;
  constructor() {
    this.el = document.getElementById('loading') ?? h('div'); this.text = document.getElementById('loading-text');
    this.el.classList.add('dressed');
    const h1 = this.el.querySelector('h1'), bar = this.el.querySelector<HTMLElement>('#loading-bar i');
    this.el.prepend(this.candle.el);
    h1?.after(h('p', 'meaning', UI.meaning));
    const size = () => this.candle.build(screen.unit * devicePixelRatio);
    size(); onResize(size);
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
      // The page's own bar (which works without any of this) also counts.
      if (bar && !this.started) this.p = Math.max(this.p, (parseFloat(bar.style.width) || 0) / 100);
      this.shown += (this.p - this.shown) * Math.min(1, dt * 5);
      this.candle.draw(dt, 0.06 + this.shown * 0.94, this.lit);
      if (!this.started || this.lit > 0) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  /** p: 0 to 1. */
  progress(p: number, text?: string) { this.p = Math.max(this.p, Math.min(1, p)); if (text !== undefined && this.text) this.text.textContent = text; }
  /** Lights the candle, offers the button, and answers when it is pressed. That press may also start the sound. */
  ready(): Promise<void> {
    this.p = 1; this.lit = 1;
    if (this.text) this.text.textContent = UI.ready;
    const b = h('button', 'start', UI.start); b.type = 'button';
    this.el.append(b); this.el.classList.add('ready'); b.focus({ preventScroll: true });
    return new Promise((ok) => b.addEventListener('click', () => { uiSound(UiSound.Title); this.close(); ok(); }, { once: true }));
  }
  close() {
    this.started = true; this.el.classList.add('done');
    setTimeout(() => { this.lit = 0; cancelAnimationFrame(this.raf); this.el.remove(); }, 1200);
  }
  fail(text: string = UI.noGraphics) { if (this.text) this.text.textContent = text; this.el.classList.add('failed'); }
}
