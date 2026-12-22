/** Ida, before the cupboard: a few lines, one at a time, for as long as the reader likes. */
import { NpcId, UiSound } from '../../game/ids.ts';
import { h, svg } from '../dom.ts';
import { uiSound } from '../shell.ts';
import { CAMEO } from './drawings.ts';
import { Page, type Host } from './page.ts';
import { button } from './parts.ts';
import { evening, heard } from './people.ts';
import { npcName, type EveningLine } from '../../game/text.ts';
import { PW } from './words.ts';

export class TalkPage extends Page {
  private readonly lines = h('div', 'lines'); private readonly acts = h('div', 'acts'); private readonly on: HTMLButtonElement; private readonly cup: HTMLButtonElement; private readonly tea: HTMLButtonElement;
  private readonly name = h('h2', 'lk-title'); private words: readonly EveningLine[] = []; private n = 0; private done = false;
  constructor(host: Host) {
    super(host, 'pg-talk', 'Ida');
    this.on = button(PW.goOn, 'main', () => this.next()); this.cup = button(PW.openCupboard, 'main', () => { uiSound(UiSound.Open); host.to('cupboard'); }); this.tea = button(PW.drink, '', () => host.close());
    this.acts.append(this.on, this.cup, this.tea);
    this.el.append(h('div', 'face', svg(CAMEO[NpcId.Ida]!)), this.name, this.lines, this.acts);
  }
  override open() { super.open(); this.words = evening(this.g) ?? []; this.n = 0; this.done = false; this.name.textContent = npcName(NpcId.Ida, this.g.home.told); this.lines.replaceChildren(); this.next(true); }
  /** The next line, under the ones before it. */
  private next(first = false) {
    if (!first) uiSound(UiSound.Click);
    if (this.n < this.words.length) {
      for (const p of this.lines.children) p.classList.add('past');
      const { by, line } = this.words[this.n++]!, p = h('p', by, line); this.lines.append(p);
      p.animate([{ opacity: 0, transform: 'translateY(.8rem)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'ease-out' });
    }
    const end = this.n >= this.words.length;
    // Said to the end, it counts as told. Walked out on, she begins it again.
    if (end && !this.done && this.words.length) { this.done = true; heard(this.g); }
    this.on.hidden = end; this.cup.hidden = this.tea.hidden = !end;
  }
  skip() { while (this.n < this.words.length) this.next(true); }
  draw() { /* nothing here moves by itself */ }
  override first() { return this.on.hidden ? this.cup : this.on; }
}
