/** Pennyweights: the row under the papers where they are put on and taken off, and how they are shown elsewhere (docs/NIGHTS.md, 10). */
import { HEAVY } from '../../game/data/nights.ts';
import { openWeights } from '../../game/foes.ts';
import type { Game } from '../../game/game.ts';
import { UiSound } from '../../game/ids.ts';
import { HEAVY_UI, weighs, weighsPay } from '../../game/words/heavy.ts';
import { h, svg, Txt } from '../dom.ts';
import { uiSound } from '../shell.ts';
import { WEIGHT_MARK } from './marks.ts';

export class Scales {
  readonly el: HTMLElement;
  private readonly marks = Array.from({ length: HEAVY.most }, () => h('i', '', svg(WEIGHT_MARK))); private readonly less: HTMLButtonElement; private readonly more: HTMLButtonElement;
  private readonly name = new Txt(h('b')); private readonly does = new Txt(h('span')); private readonly pays = new Txt(h('em')); private readonly shut = new Txt(h('small'));
  private g: Game | null = null; private readonly after: () => void;
  /** `after`: a button here was clicked, and the keys belong to the board again. */
  constructor(after: () => void) {
    this.after = after;
    const press = (cls: string, sign: string, label: string, by: number) => { const b = h('button', cls, sign); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', label); b.addEventListener('click', () => { this.by(by); this.after(); }); return b; };
    this.less = press('less', '\u2212', HEAVY_UI.less, -1); this.more = press('more', '+', HEAVY_UI.more, 1);
    this.el = h('div', 'scales', h('h3', '', HEAVY_UI.title), h('div', 'pan', this.less, h('span', 'weights', ...this.marks), this.more), h('div', 'says', h('p', '', this.name.el, this.shut.el), this.does.el, this.pays.el));
    this.el.setAttribute('role', 'group'); this.el.setAttribute('aria-label', HEAVY_UI.title); this.name.el.setAttribute('aria-live', 'polite');
  }
  /** Nobody speaks of it before the first candle is out. */
  show(g: Game) { this.g = g; this.el.hidden = openWeights(g.home.register.counts, g.home.candles) === 0; if (!this.el.hidden) this.draw(g); }
  private draw({ home }: Game) {
    const n = home.heavy, open = openWeights(home.register.counts, home.candles);
    for (let i = 0; i < this.marks.length; i++) this.marks[i]!.className = i < n ? 'on' : i < open ? '' : 'later';
    this.less.disabled = n === 0; this.more.disabled = n >= open; this.el.classList.toggle('some', n > 0);
    this.name.set(HEAVY_UI.names[n]!); this.does.set(n ? weighs(n) : HEAVY_UI.none); this.pays.set(n ? weighsPay(n) : '');
    this.shut.set(n > 0 && n === open && open < HEAVY.most ? HEAVY_UI.shut[open]! : '');
  }
  by(d: number) { const g = this.g; if (!g || this.el.hidden) return; const was = g.home.heavy; g.commands.weigh(was + d); if (g.home.heavy !== was) { uiSound(UiSound.Click); this.draw(g); } }
  /** True when the key was one of its own. */
  key(e: KeyboardEvent): boolean {
    const by = e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract' ? -1 : e.key === '+' || e.key === '=' || e.code === 'NumpadAdd' ? 1 : 0;
    if (by === 0 || this.el.hidden) return false;
    e.preventDefault(); this.by(by); return true;
  }
}
