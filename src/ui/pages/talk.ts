/** Ida, before the cupboard: a few lines, one at a time, for as long as the reader likes. */
import { NpcId, UiSound } from '../../game/ids.ts';
import { h, svg } from '../dom.ts';
import { uiSound } from '../shell.ts';
import { CAMEO } from './drawings.ts';
import { Page, type Host } from './page.ts';
import { button } from './parts.ts';
import { evening, NAMES } from './people.ts';
import { PW } from './words.ts';

export class TalkPage extends Page {
  private readonly lines = h('div', 'lines'); private readonly acts = h('div', 'acts'); private readonly on: HTMLButtonElement; private readonly cup: HTMLButtonElement; private readonly tea: HTMLButtonElement;
  private words: readonly string[] = []; private n = 0;
  constructor(host: Host) {
    super(host, 'pg-talk', NAMES[NpcId.Ida]);
    this.on = button(PW.goOn, 'main', () => this.next()); this.cup = button(PW.openCupboard, 'main', () => { uiSound(UiSound.Open); host.to('cupboard'); }); this.tea = button(PW.sit, '', () => host.close());
    this.acts.append(this.on, this.cup, this.tea);
    this.el.append(h('div', 'face', svg(CAMEO[NpcId.Ida]!)), h('h2', '', NAMES[NpcId.Ida]), this.lines, this.acts);
  }
  override open() { super.open(); this.words = evening(this.g) ?? []; this.n = 0; this.lines.replaceChildren(); this.next(true); }
  /** The next line, under the ones before it. */
  private next(first = false) {
    if (!first) uiSound(UiSound.Click);
    if (this.n < this.words.length) {
      for (const p of this.lines.children) p.classList.add('past');
      const p = h('p', '', this.words[this.n++]!); this.lines.append(p);
      p.animate([{ opacity: 0, transform: 'translateY(.8rem)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'ease-out' });
    }
    const end = this.n >= this.words.length;
    this.on.hidden = end; this.cup.hidden = this.tea.hidden = !end;
  }
  skip() { while (this.n < this.words.length) this.next(true); }
  draw() { /* nothing here moves by itself */ }
  override first() { return this.on.hidden ? this.cup : this.on; }
}
