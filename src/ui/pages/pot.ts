/** Sister Maud's dipping pot: another coat on a thing, or one line of it melted off and changed. */
import { Where, type Item } from '../../game/game.ts';
import { SLOT_COUNT, UiSound } from '../../game/ids.ts';
import { AFFIXES, type AffixId } from '../../game/text.ts';
import { keepsakePicture } from '../atlas.ts';
import { h, ready, replay, svg } from '../dom.ts';
import { settings } from '../settings.ts';
import { uiSound } from '../shell.ts';
import { CAMEO, POT, UP } from './drawings.ts';
import { changePrice, coated, coatPrice, couldBecome, MAX_STEPS } from './money.ts';
import { Page, type Host } from './page.ts';
import { beads, button, Cell, grid, price } from './parts.ts';
import { NAMES, says, type Moment } from './people.ts';
import { shown } from './sums.ts';
import { PW, RARITY, SLOT_NAMES } from './words.ts';

const MAUD = 4;
const written = (stat: string, v: string) => AFFIXES[stat as AffixId]?.stat.replace('#', v) ?? '';

export class PotPage extends Page {
  private readonly said = h('p', 'under said');
  private readonly worn: Cell[] = []; private readonly bag = grid(Where.Bag, 20, 'bag'); private readonly count = h('span', 'count');
  private readonly held = h('div', 'held'); private readonly pour = h('i', 'pour'); private readonly hot = h('i', 'hot'); private readonly pic = h('span', 'slot empty'); private readonly name = h('h4'); private readonly kind = h('p', 'kind'); private readonly coats = h('div');
  private readonly coatRows = h('ul', 'coatrows'); private readonly dip: HTMLButtonElement; private readonly dipPrice = h('span'); private readonly dipNote = h('p', 'note');
  private readonly lineRows = h('div', 'linerows'); private readonly melt: HTMLButtonElement; private readonly meltPrice = h('span'); private readonly could = h('p', 'note could');
  private readonly work: HTMLElement; private readonly none = h('p', 'nothing big', PW.potEmpty);
  private readonly wax: Animation[];
  private where: Where = Where.Worn; private index = -1; private item: Item | null = null; private line = -1;
  private asked: 'coat' | 'changed' | null = null; private version = -1; private was: string[] = [];

  constructor(host: Host) {
    super(host, 'pg-pot', PW.pot);
    for (let s = 0; s < SLOT_COUNT; s++) this.worn.push(new Cell(Where.Worn, s));
    this.dip = button(PW.strengthenGo, 'main', () => this.strengthen()); this.dip.append(this.dipPrice);
    this.melt = button(PW.changeGo, 'main', () => this.changeLine()); this.melt.append(this.meltPrice);
    this.held.append(this.pic, this.pour, this.hot);
    this.work = h('div', 'work',
      h('div', 'job', h('h3', '', PW.strengthen, h('span', 'count', PW.strengthenNote)), this.coatRows, h('div', 'go', this.dipNote, this.dip)),
      h('div', 'job', h('h3', '', PW.change, h('span', 'count', PW.changeNote)), this.lineRows, h('div', 'go', this.could, this.melt)));
    this.el.append(this.head(h('h2', '', NAMES[MAUD]!), this.said, h('div', 'face', svg(CAMEO[MAUD]!))),
      h('div', 'body',
        h('div', 'hers', h('h3', '', PW.potWorn), h('div', 'grid worn', ...this.worn.map((c) => c.el)), h('h3', 'second', PW.yourBag, this.count), this.bag.el),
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
    super.open(); this.said.textContent = says(this.g, MAUD, 'greet'); this.asked = null; this.version = -1; this.line = -1;
    // She holds out the best thing she has on, if there is one.
    let best = -1; this.g.ps.equipped.forEach((it, i) => { if (it && (best < 0 || it.score > this.g.ps.equipped[best]!.score)) best = i; });
    this.where = Where.Worn; this.index = best;
  }
  private say(m: Moment) { const s = says(this.g, MAUD, m); if (s) { this.said.textContent = s; this.said.animate([{ opacity: 0, transform: 'translateY(.4rem)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); } }
  private find() { const { ps } = this.g; return (this.where === Where.Worn ? ps.equipped[this.index] : ps.bag[this.index]) ?? null; }
  /** Puts something over the pot, as a click on it would. */
  hold(where: Where, index: number, line = -1) { this.where = where; this.index = index; this.line = line; this.draw(); }

  draw() {
    const { ps } = this.g, done = this.asked && this.version !== ps.itemsVersion ? this.asked : null;
    this.asked = null; this.version = ps.itemsVersion; this.money();
    this.worn.forEach((c, i) => c.set(ps.equipped[i] ?? null, { chosen: this.where === Where.Worn && i === this.index }));
    this.bag.cells.forEach((c, i) => c.set(ps.bag[i] ?? null, { chosen: this.where === Where.Bag && i === this.index && !!ps.bag[i] }));
    this.count.textContent = `${ps.bag.length} / ${ps.bagMax}`;
    const it = (this.item = this.find());
    this.none.hidden = !!it; this.work.hidden = !it;
    this.pic.className = `slot ${it ? RARITY[it.rarity]!.cls : 'empty'}`; this.pic.replaceChildren(...(it ? [keepsakePicture(it)] : []));
    this.name.textContent = it?.name ?? ''; this.kind.textContent = it ? `${RARITY[it.rarity]!.name} ${SLOT_NAMES[it.slot]!.toLowerCase()}` : ''; this.name.className = it ? RARITY[it.rarity]!.cls : '';
    this.coats.replaceChildren(...(it ? [beads(it.steps, done === 'coat' ? 'big new' : 'big')] : []));
    if (it) { this.drawCoat(it); this.drawLines(it, done === 'changed'); }
    if (done) { this.say(done); this.moment(done); }
    this.was = it ? it.affixes.map((a) => a.text) : [];
  }
  private drawCoat(it: Item) {
    const top = it.steps >= MAX_STEPS, cost = coatPrice(it), poor = cost > this.g.ps.pennies;
    this.coatRows.replaceChildren(...it.affixes.map((a, i) => {
      const next = coated(it.first[i] ?? a.value, it.steps + 1), li = h('li', '', h('span', 'then', a.text));
      if (!top) li.append(h('span', `next${next > a.value ? '' : ' same'}`, svg(UP), written(a.stat, shown(next))));
      return li;
    }));
    this.dip.disabled = top; this.dip.classList.toggle('poor', !top && poor); this.dipPrice.replaceChildren(...(top ? [] : [price(cost)]));
    this.dipNote.textContent = top ? PW.strengthenDone : poor ? PW.poor : ''; this.dipNote.classList.toggle('bad', !top && poor);
  }
  private drawLines(it: Item, fresh: boolean) {
    if (this.line >= it.affixes.length) this.line = -1;
    const cost = changePrice(it), poor = cost > this.g.ps.pennies;
    this.lineRows.replaceChildren(...it.affixes.map((a, i) => {
      const b = button('', `pick${i === this.line ? ' on' : ''}${fresh && a.text !== this.was[i] ? ' fresh' : ''}`, () => { this.line = this.line === i ? -1 : i; uiSound(UiSound.Hover); this.drawLines(it, false); });
      b.append(h('i', 'wick'), a.text); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === this.line)); return b;
    }));
    const ready = this.line >= 0, list = ready ? couldBecome(it, this.line) : [];
    this.melt.disabled = !ready || !list.length; this.melt.classList.toggle('poor', ready && poor); this.meltPrice.replaceChildren(price(cost));
    this.could.classList.toggle('bad', ready && poor);
    this.could.replaceChildren(...(!ready ? [PW.changePick] : poor ? [PW.poor] : [`${PW.could} `, h('b', '', list.map((s) => written(s, '').replace(/^\+?%? ?/, '').replace('Skills are ready % sooner', 'skills ready sooner').trim()).join(', '))]));
  }
  private moment(what: 'coat' | 'changed') {
    uiSound(what === 'coat' ? UiSound.Strengthen : UiSound.Change);
    if (settings.reducedFlashes) { replay(this.wax[0]!); return; }
    for (const a of this.wax) replay(a);
  }
  private strengthen() {
    const it = this.item; if (!it || it.steps >= MAX_STEPS) { this.no(); return; }
    if (coatPrice(it) > this.g.ps.pennies) { this.no(); this.say('poor'); return; }
    this.asked = 'coat'; this.g.commands.strengthen(this.where, this.index);
  }
  private changeLine() {
    const it = this.item; if (!it || this.line < 0) { this.no(); return; }
    if (changePrice(it) > this.g.ps.pennies) { this.no(); this.say('poor'); return; }
    this.asked = 'changed'; this.g.commands.change(this.where, this.index, this.line);
  }
  override act(c: Cell) { if (!c.item) { this.no(); return; } uiSound(UiSound.Click); this.hold(c.where, c.index); }
  override look() { return { keys: [['Click', PW.dip]] as const }; }
  override first() { return this.worn[Math.max(0, this.index)]!.el; }
}
