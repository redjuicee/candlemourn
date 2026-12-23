/** Sister Maud's dipping pot: another coat on a thing, or one line of it melted off and changed. */
import { Where, type Item } from '../../game/game.ts';
import { SLOT_COUNT, UiSound } from '../../game/ids.ts';
import { AFFIXES, FOR_CLASS, HOUSE_UI, NPCS, npcName, type AffixId, type NpcMoment } from '../../game/text.ts';
import { keepsakePicture } from '../atlas.ts';
import { h, ready, replay, svg } from '../dom.ts';
import { RARITY_CLASS } from '../look/look.ts';
import { settings } from '../settings.ts';
import { uiSound } from '../shell.ts';
import { CAMEO, POT, UP } from './drawings.ts';
import { STRENGTHEN } from '../../game/data/home.ts';
import { afterStrengthen, canChange, changePrice, fits, lineChoices, strengthenPrice } from '../../game/keepsakes.ts';
import { Page, type Host } from './page.ts';
import { beads, button, Cell, grid, kindOf as whatIs, outOf, price } from './parts.ts';
import { TRADE_UI } from '../../game/words/register.ts';
import { greeting, says } from './people.ts';
import { PW } from './words.ts';

const MAUD = 4;
/** A line without its number: "walking speed". */
const kindOf = (s: AffixId) => (s === 'cooldown' ? 'skills ready sooner' : AFFIXES[s].stat.replace(/^\+?#%? /, ''));

export class PotPage extends Page {
  private readonly said = h('p', 'aside said');
  private readonly worn: Cell[] = []; private readonly bag = grid(Where.Bag, 20, 'bag'); private readonly count = h('span', 'count');
  private readonly held = h('div', 'held'); private readonly pour = h('i', 'coating'); private readonly hot = h('i', 'hot'); private readonly pic = h('span', 'lk-cell empty'); private readonly name = h('h4'); private readonly kind = h('p', 'kind'); private readonly coats = h('div');
  private readonly coatRows = h('ul', 'coatrows'); private readonly dip: HTMLButtonElement; private readonly dipPrice = h('span'); private readonly dipNote = h('p', 'note');
  private readonly lineRows = h('div', 'linerows'); private readonly melt: HTMLButtonElement; private readonly meltPrice = h('span'); private readonly could = h('p', 'note could');
  private readonly work: HTMLElement; private readonly effect = h('p', 'effect'); private readonly line2 = h('p', 'line'); private readonly none = h('p', 'nothing big', HOUSE_UI.choose);
  private readonly wax: Animation[];
  private where: Where = Where.Worn; private index = -1; private item: Item | null = null; private line = -1;
  /** The wax is still running: a second press is not a second coat. */
  private get busy() { return performance.now() - this.doneAt < 450; } private doneAt = -1e4;
  private asked: 'strengthened' | 'changed' | null = null; private version = -1; private was: string[] = [];

  constructor(host: Host) {
    super(host, 'pg-pot', NPCS.maud.page);
    for (let s = 0; s < SLOT_COUNT; s++) this.worn.push(new Cell(Where.Worn, s));
    this.dip = button(HOUSE_UI.dip, 'main', () => this.strengthen()); this.dip.append(this.dipPrice);
    this.melt = button(HOUSE_UI.change, 'melt', () => this.changeLine()); this.melt.append(this.meltPrice);
    this.held.append(this.hot, this.pic, h('div', 'pourbox', this.pour));
    this.work = h('div', 'work',
      h('div', 'job', h('h3', 'lk-head', HOUSE_UI.strengthen, h('span', 'count', HOUSE_UI.strengthenWhat)), this.coatRows, h('div', 'go', this.dipNote, this.dip)),
      h('div', 'job', h('h3', 'lk-head', HOUSE_UI.change, h('span', 'count', PW.chooseLine)), this.lineRows, h('div', 'go', this.could, this.melt)),
      h('div', 'story', h('div', 'lk-rule'), this.effect, this.line2));
    const top = this.head(h('h2', 'lk-title', npcName(MAUD, 0)), this.said, h('div', 'face', svg(CAMEO[MAUD]!)));
    top.insertBefore(button(TRADE_UI.pot, 'small toyears', () => { uiSound(UiSound.Click); this.host.to('craft'); }), top.querySelector('.tohouse'));
    this.el.append(top,
      h('div', 'body',
        h('div', 'hers', h('h3', 'lk-head', HOUSE_UI.worn), h('div', 'grid worn', ...this.worn.map((c) => c.el)), h('h3', 'lk-head second', HOUSE_UI.bag, this.count), this.bag.el),
        h('div', 'stage', h('div', 'over', this.held, this.name, this.kind, this.coats), svg(POT)),
        h('div', 'jobs', this.none, this.work)));
    // Wax runs down over the picture, sets, and is gone. All of it transforms and opacity.
    this.wax = [
      ready(this.pour, [{ transform: 'translateY(-101%)', opacity: 1 }, { transform: 'translateY(0)', opacity: 1, offset: 0.42, easing: 'cubic-bezier(.3,0,.4,1)' }, { transform: 'translateY(0)', opacity: 1, offset: 0.58 }, { transform: 'translateY(0)', opacity: 0 }], { duration: 1300, easing: 'cubic-bezier(.4,0,.7,1)' }),
      ready(this.hot, [{ opacity: 0 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], { duration: 1500 }),
      ready(this.pic, [{ transform: 'none' }, { transform: 'translateY(9%)', offset: 0.35 }, { transform: 'none' }], { duration: 1300, easing: 'ease-in-out' }),
    ];
  }
  override open() {
    super.open(); this.said.textContent = greeting(this.g, MAUD); this.asked = null; this.version = -1; this.line = -1;
    // She holds out the best thing she has on, if there is one.
    let best = -1; this.g.ps.equipped.forEach((it, i) => { if (it && (best < 0 || it.score > this.g.ps.equipped[best]!.score)) best = i; });
    this.where = Where.Worn; this.index = best;
  }
  private answer(m: NpcMoment) { this.say(this.said, says(MAUD, m)); }
  private find() { const { ps } = this.g; return (this.where === Where.Worn ? ps.equipped[this.index] : ps.bag[this.index]) ?? null; }
  /** Puts something over the pot, as a click on it would. */
  hold(where: Where, index: number, line = -1) { this.where = where; this.index = index; this.line = line; this.draw(); }

  draw() {
    const { ps } = this.g, done = this.asked && this.version !== ps.itemsVersion ? this.asked : null;
    this.asked = null; this.version = ps.itemsVersion; this.money();
    this.worn.forEach((c, i) => c.set(ps.equipped[i] ?? null, { chosen: this.where === Where.Worn && i === this.index }));
    this.bag.cells.forEach((c, i) => c.set(ps.bag[i] ?? null, { chosen: this.where === Where.Bag && i === this.index && !!ps.bag[i], other: !!ps.bag[i] && !fits(ps.bag[i]!, ps.cls) }));
    this.count.textContent = outOf(ps.bag.length, ps.bagMax);
    const it = (this.item = this.find());
    this.none.hidden = !!it; this.work.hidden = !it;
    this.pic.className = `lk-cell ${it ? RARITY_CLASS[it.rarity] : 'empty'}`; this.pic.replaceChildren(...(it ? [keepsakePicture(it)] : []));
    this.name.textContent = it?.name ?? ''; this.kind.textContent = it ? `${whatIs(it)}${fits(it, ps.cls) ? '' : `. ${FOR_CLASS[it.cls]}`}` : ''; this.name.className = it ? `lk-r${it.rarity}` : '';
    this.coats.replaceChildren(...(it ? [beads(it.steps, done === 'strengthened' ? 'big new' : 'big')] : []));
    if (it) { this.effect.textContent = it.effectText; this.line2.textContent = it.line; this.drawCoat(it); this.drawLines(it, done === 'changed'); }
    if (done) { this.doneAt = performance.now(); this.answer(done); this.moment(); }
    this.was = it ? it.affixes.map((a) => a.text) : [];
  }
  private drawCoat(it: Item) {
    const top = it.steps >= STRENGTHEN.steps, cost = strengthenPrice(it), poor = cost > this.g.ps.pennies;
    const after = top ? [] : afterStrengthen(it);
    this.coatRows.replaceChildren(...it.affixes.map((a, i) => {
      const next = after[i], li = h('li', '', h('span', 'then', a.text));
      if (next) li.append(h('span', `next${next.value > a.value ? '' : ' same'}`, svg(UP), next.text));
      return li;
    }));
    this.dip.disabled = top; this.dip.hidden = top; this.dip.classList.toggle('poor', !top && poor); this.dipPrice.replaceChildren(...(top ? [] : [price(cost, !poor)]));
    this.dipNote.textContent = top ? HOUSE_UI.strengthenFull : poor ? HOUSE_UI.tooPoor : ''; this.dipNote.classList.toggle('bad', !top && poor);
  }
  private drawLines(it: Item, fresh: boolean) {
    if (!canChange(it, this.line)) this.line = -1;
    const cost = changePrice(it), any = it.affixes.length > 1 && lineChoices(it).length > 0, poor = any && cost > this.g.ps.pennies, chosen = this.line >= 0;
    this.lineRows.replaceChildren(...it.affixes.map((a, i) => {
      const may = canChange(it, i), b = button('', `pick${i === this.line ? ' on' : ''}${fresh && a.text !== this.was[i] ? ' fresh' : ''}`, () => { this.line = this.line === i ? -1 : i; uiSound(UiSound.Hover); this.drawLines(it, false); });
      b.append(h('i', 'wick'), a.text); b.disabled = !may; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === this.line)); return b;
    }));
    this.melt.hidden = !any; this.melt.disabled = !chosen; this.melt.classList.toggle('poor', poor); this.meltPrice.replaceChildren(price(cost, !poor));
    this.could.classList.toggle('bad', poor);
    this.could.replaceChildren(...(!any ? [HOUSE_UI.changeNone] : poor ? [HOUSE_UI.tooPoor] : chosen ? [`${PW.could} `, h('b', '', lineChoices(it).map(kindOf).join(', '))] : [HOUSE_UI.changeWhat]));
  }
  private moment() {
    if (settings.reducedFlashes) { replay(this.wax[0]!); return; }
    for (const a of this.wax) replay(a);
  }
  private strengthen() {
    const it = this.item; if (!it) { this.no(); return; }
    if (it.steps >= STRENGTHEN.steps) { this.no(); this.answer('full'); return; }
    if (strengthenPrice(it) > this.g.ps.pennies) { this.no(); this.answer('tooPoor'); return; }
    if (this.busy) return;
    this.asked = 'strengthened'; this.g.commands.strengthen(this.where, this.index, it.uid, strengthenPrice(it));
  }
  private changeLine() {
    const it = this.item; if (!it || this.line < 0) { this.no(); return; }
    if (changePrice(it) > this.g.ps.pennies) { this.no(); this.answer('tooPoor'); return; }
    if (this.busy) return;
    this.asked = 'changed'; this.g.commands.change(this.where, this.index, this.line, it.uid, changePrice(it));
  }
  override act(c: Cell) { if (!c.item) { this.no(); return; } uiSound(UiSound.Click); this.hold(c.where, c.index); }
  override look() { return { keys: [[PW.click, HOUSE_UI.dip]] as const }; }
  override first() { return this.worn[Math.max(0, this.index)]!.el; }
}
