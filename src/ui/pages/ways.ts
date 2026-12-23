/**
 * Another way of doing it (game/ways.ts): every skill of the bar from the right button to R twice, side by side, and she takes up one or the other.
 * The third page of the rail over her keepsakes. What is still closed says how often it wants to be used first.
 */
import { cap, handLine } from '../caps.ts';
import { hasTwo } from '../../game/data/ways.ts';
import { OPENS_AT } from '../../game/data/skills.ts';
import { BAR_COUNT } from '../../game/ids.ts';
import { CLASSES, SKILL_PICTURES } from '../../game/text.ts';
import { mayChoose, wayMade, wayNeeds } from '../../game/ways.ts';
import { WAYS_TEXT, WAYS_UI as W } from '../../game/words/ways.ts';
import { skillPicture, wayPicture } from '../atlas.ts';
import { h } from '../dom.ts';
import { HUD_WORDS } from '../say.ts';
import { rail } from './craft.ts';
import { Page, type Host } from './page.ts';

const KEYS = ['', HUD_WORDS.rightClick, 'Q', 'W', 'E', 'R'];
interface Half { el: HTMLButtonElement; line: HTMLElement; state: HTMLElement }
interface Row { at: number; el: HTMLElement; two: readonly [Half, Half] }

export class WaysPage extends Page {
  private readonly title = h('h2', 'lk-title', W.title); private readonly said = h('p', 'aside', W.under); private readonly list = h('div', 'pairs'); private readonly note = h('p', 'note');
  private rows: Row[] = []; private cls = -1;

  constructor(host: Host) {
    super(host, 'pg-ways', W.tab);
    this.el.append(rail(host, 2), this.head(this.title, this.said), this.list, h('div', 'go', this.note), handLine(h('p', 'keys'), W.keys));
  }
  private half(at: number, way: 0 | 1, name: string, picture: HTMLElement): Half {
    const line = h('span', 'line'), state = h('span', 'state'), el = h('button', `oneway nav w${way}`, h('span', 'lancet', picture), h('span', 'words', h('b', '', name), line, state));
    el.type = 'button'; el.tabIndex = -1;
    el.addEventListener('click', () => { const { g } = this; if (el.classList.contains('on') || el.classList.contains('notyet') || !mayChoose(g)) this.no(); else g.commands.chooseWay(at, way); });
    return { el, line, state };
  }
  /** Whoever is out has skills of their own. */
  private fill(cls: number) {
    this.cls = cls; this.rows = [];
    for (let at = 0; at < BAR_COUNT; at++) {
      const other = WAYS_TEXT[cls]![at]; if (!hasTwo(at) || !other || !wayMade(cls, at)) continue;
      const own = CLASSES[cls]!.skills[at]!, a = this.half(at, 0, own.name, skillPicture(SKILL_PICTURES[cls]![at]!)), b = this.half(at, 1, other.name, wayPicture(cls, at));
      a.line.textContent = own.line; b.line.textContent = other.line;
      this.rows.push({ at, el: h('div', 'pair', cap(KEYS[at]!), a.el, b.el), two: [a, b] });
    }
    this.list.replaceChildren(...this.rows.map((r) => r.el));
    this.el.classList.remove('c0', 'c1', 'c2', 'c3', 'c4', 'c5'); this.el.classList.add(`c${cls}`);
  }
  draw() {
    const { g } = this, may = mayChoose(g);
    if (g.ps.cls !== this.cls) this.fill(g.ps.cls);
    this.money();
    for (const r of this.rows) {
      const now = g.ps.way[r.at]!, left = wayNeeds(g, r.at), name = CLASSES[this.cls]!.skills[r.at]!.name, learned = g.ps.level >= OPENS_AT[r.at]!;
      r.two.forEach((q, i) => {
        const on = now === i, shut = i === 1 && left > 0;
        q.el.classList.toggle('on', on); q.el.classList.toggle('notyet', shut); q.el.classList.toggle('can', !on && !shut && may); q.el.setAttribute('aria-pressed', String(on)); q.el.setAttribute('aria-disabled', String(shut || !may));
        q.state.textContent = shut ? (left === 1 ? W.needsOne : W.needs.replace('#', String(left))).replace('~', name) : on ? W.used : '';
        if (i === 0 && on && !learned) q.state.textContent = W.opensAt.replace('#', String(OPENS_AT[r.at]!));
      });
    }
    this.note.textContent = may ? W.now : W.later;
  }
  override first() { return this.el.querySelector('.oneway.can') ?? this.el.querySelector('.oneway'); }
}
