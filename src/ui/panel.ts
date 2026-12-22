import type { Affix, Game, Item } from '../game/game.ts';
import { UiSound } from '../game/ids.ts';
import { UI } from '../game/text.ts';
import { Flag, h, svg } from './dom.ts';
import { ICON, type IconName } from './icons.ts';
import { paper } from './paper.ts';
import { shell, uiSound } from './shell.ts';

const SLOTS: { icon: IconName; name: string }[] = [
  { icon: 'slotSnuffer', name: UI.slotSnuffer }, { icon: 'slotShroud', name: UI.slotShroud }, { icon: 'slotLantern', name: UI.slotLantern }, { icon: 'slotRing', name: UI.slotRing }];
const RARITY = [{ cls: 'plain', name: UI.rarityPlain }, { cls: 'kept', name: UI.rarityKept }, { cls: 'cherished', name: UI.rarityCherished }];
const COLS = 4;

/** The number inside a line such as "+12% damage", for comparing two of them. */
const shown = (n: number) => (Math.abs(n) >= 10 || Number.isInteger(n) ? String(Math.round(n)) : n.toFixed(1));

/**
 * Keepsakes: a chandler's ledger lying open on the right, so the fight stays visible on the left.
 * Redrawn only when `itemsVersion` or the choice changes. Works with the mouse or with the arrow keys.
 */
export class Keepsakes {
  readonly el: HTMLElement;
  private readonly on: Flag; private readonly worn: HTMLButtonElement[] = []; private readonly bag: HTMLButtonElement[] = [];
  private readonly detail: HTMLElement; private readonly count: HTMLElement;
  private g: Game | null = null; private version = -1;
  /** 0 to 3 worn, 4 and up the bag. */
  private at = 4;
  open = false;

  constructor(root: HTMLElement) {
    const left = h('div', 'worn'), right = h('div', 'bag');
    for (let i = 0; i < 4; i++) { const b = this.cell(i); b.classList.add('line'); this.worn.push(b); left.append(b); }
    for (let i = 0; i < 12; i++) { const b = this.cell(4 + i); this.bag.push(b); right.append(b); }
    this.detail = h('div', 'detail'); this.count = h('span', 'count');
    const page = h('div', 'page', h('h2', '', UI.keepsakes),
      h('div', 'columns', h('section', '', h('h3', '', UI.wearing), left), h('section', '', h('h3', '', UI.bag, this.count), right)),
      this.detail, h('p', 'keys', UI.panelKeys));
    paper(page);
    this.el = h('div', 'panel', page);
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', UI.keepsakes); this.el.inert = true;
    root.append(this.el);
    this.on = new Flag(this.el, 'on');
    this.el.addEventListener('pointerenter', () => { shell.overPanel = true; });
    this.el.addEventListener('pointerleave', () => { shell.overPanel = false; });
  }

  private cell(i: number) {
    const b = h('button', 'cell'); b.type = 'button'; b.tabIndex = -1;
    b.addEventListener('pointerenter', () => this.choose(i, true));
    b.addEventListener('click', () => { this.choose(i); if (i >= 4) this.wear(); });
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); this.choose(i); this.leave(); });
    return b;
  }

  toggle(g: Game, want = !this.open) {
    if (want === this.open) return;
    this.open = want; this.g = g; this.on.set(want); this.el.inert = !want;
    uiSound(want ? UiSound.Open : UiSound.Close);
    if (want) { this.version = -1; if (this.at >= 4 && !g.ps.bag[this.at - 4]) this.at = g.ps.bag.length ? 4 : 0; this.frame(g); }
    else shell.overPanel = false;
  }

  /** Returns true when the key was ours. */
  key(e: KeyboardEvent): boolean {
    if (!this.open || !this.g) return false;
    const inBag = this.at >= 4, b = this.at - 4;
    switch (e.code) {
      case 'ArrowRight': this.choose(inBag ? (b % COLS < COLS - 1 ? this.at + 1 : this.at) : 4 + Math.min(2, this.at) * COLS); break;
      case 'ArrowLeft': this.choose(inBag ? (b % COLS > 0 ? this.at - 1 : Math.min(3, Math.floor(b / COLS))) : this.at); break;
      case 'ArrowDown': this.choose(inBag ? (b + COLS < 12 ? this.at + COLS : this.at) : Math.min(3, this.at + 1)); break;
      case 'ArrowUp': this.choose(inBag ? (b - COLS >= 0 ? this.at - COLS : this.at) : Math.max(0, this.at - 1)); break;
      case 'Enter': case 'NumpadEnter': this.wear(); break;
      case 'KeyX': case 'Delete': case 'Backspace': this.leave(); break;
      default: return false;
    }
    e.preventDefault();
    return true;
  }

  private choose(i: number, hover = false) {
    if (i === this.at) return;
    this.at = i; if (!hover) uiSound(UiSound.Hover); this.mark(); this.describe();
  }
  private wear() {
    const g = this.g, i = this.at - 4;
    if (!g || i < 0 || !g.ps.bag[i]) { uiSound(UiSound.Error); return; }
    g.commands.equip(i); uiSound(UiSound.Equip);
  }
  private leave() {
    const g = this.g, i = this.at - 4;
    if (!g || i < 0 || !g.ps.bag[i]) { uiSound(UiSound.Error); return; }
    g.commands.drop(i); uiSound(UiSound.Click);
  }

  frame(g: Game) {
    if (!this.open || this.version === g.ps.itemsVersion) return;
    this.version = g.ps.itemsVersion;
    for (let i = 0; i < 4; i++) this.fill(this.worn[i]!, g.ps.equipped[i] ?? null, i, true);
    for (let i = 0; i < 12; i++) { const it = g.ps.bag[i] ?? null; this.fill(this.bag[i]!, it, it ? it.slot : -1, false); }
    this.count.textContent = `${g.ps.bag.length} / ${g.ps.bagMax}`;
    this.mark(); this.describe();
  }

  private fill(b: HTMLButtonElement, it: Item | null, slot: number, line: boolean) {
    b.replaceChildren(); b.className = `cell${line ? ' line' : ''}${it ? ` ${RARITY[it.rarity]!.cls}` : ' empty'}`;
    const s = SLOTS[slot];
    if (s) b.append(svg(ICON[s.icon]));
    if (line) b.append(h('span', 'what', h('em', '', s!.name), h('b', '', it ? it.name : UI.slotEmpty)));
    else if (it) { const v = this.verdict(it); if (v > 0) b.append(svg(ICON.up, 'arrow')); }
    b.setAttribute('aria-label', it ? `${it.name}, ${RARITY[it.rarity]!.name}` : UI.slotEmpty);
  }
  private mark() { for (let i = 0; i < 16; i++) (i < 4 ? this.worn[i]! : this.bag[i - 4]!).classList.toggle('at', i === this.at); }

  /** 1 better than what is worn, -1 worse, 0 much the same. */
  private verdict(it: Item) {
    const w = this.g?.ps.equipped[it.slot];
    if (!w) return 1;
    return it.score > w.score * 1.02 ? 1 : it.score < w.score * 0.98 ? -1 : 0;
  }

  private describe() {
    const g = this.g; if (!g) return;
    const d = this.detail, inBag = this.at >= 4, it = inBag ? g.ps.bag[this.at - 4] : g.ps.equipped[this.at];
    d.replaceChildren();
    if (!it) { d.append(h('p', 'nothing', inBag ? (g.ps.bag.length ? '' : UI.bagEmpty) : UI.nothingWorn)); return; }
    d.append(this.sheet(it, inBag ? g.ps.equipped[it.slot] ?? null : null, inBag));
    if (inBag) {
      const w = g.ps.equipped[it.slot];
      const act = h('div', 'acts', this.button(UI.wear, 'Enter', () => this.wear()), this.button(UI.leave, 'X', () => this.leave()));
      const side = w ? this.sheet(w, null, false) : h('p', 'nothing', UI.nothingWorn);
      d.append(h('div', 'against', h('h4', '', UI.wearing), side)); d.firstElementChild!.append(act);
    }
  }
  private button(text: string, key: string, fn: () => void) {
    const b = h('button', 'act', h('kbd', '', key), text); b.type = 'button'; b.tabIndex = -1; b.addEventListener('click', fn); return b;
  }

  /** One entry of the ledger. With `against`, each figure says how it differs from what is worn. */
  private sheet(it: Item, against: Item | null, judge: boolean) {
    const r = RARITY[it.rarity]!, el = h('article', `sheet ${r.cls}`);
    el.append(h('h4', '', it.name), h('p', 'kind', `${r.name} ${SLOTS[it.slot]!.name.toLowerCase()}`));
    if (judge) { const v = this.verdict(it); el.append(h('p', `verdict v${v}`, ...(v ? [svg(v > 0 ? ICON.up : ICON.down)] : []), v > 0 ? UI.better : v < 0 ? UI.worse : UI.same)); }
    const list = h('ul');
    const row = (a: Affix, was: Affix | undefined, gone: boolean) => {
      const li = h('li', gone ? 'gone' : '', gone ? h('s', '', a.text) : a.text);
      if (judge && against) { const by = (gone ? 0 : a.value) - (was ? was.value : 0); if (Math.abs(by) > 0.05) li.append(h('span', by > 0 ? 'plus' : 'minus', `${by > 0 ? '+' : '\u2212'}${shown(Math.abs(by))}`)); }
      list.append(li);
    };
    for (const a of it.affixes) row(a, against?.affixes.find((o) => o.stat === a.stat), false);
    if (judge && against) for (const o of against.affixes) if (!it.affixes.some((a) => a.stat === o.stat)) row(o, o, true);
    if (list.childElementCount) el.append(list);
    if (it.effectText) el.append(h('p', 'effect', it.effectText));
    el.append(h('p', 'line', it.line));
    return el;
  }
}
