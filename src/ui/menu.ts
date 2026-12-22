import type { Game } from '../game/game.ts';
import { UiSound } from '../game/ids.ts';
import { UI } from '../game/text.ts';
import { Flag, h } from './dom.ts';
import { paper } from './paper.ts';
import { changeSetting, onSetting, settings, type Settings } from './settings.ts';
import { shell, uiSound } from './shell.ts';

type NumberKey = 'volMaster' | 'volSound' | 'volMusic' | 'volRoom' | 'volVoice' | 'shake';
type SwitchKey = 'dynamicRes' | 'damageNumbers' | 'reducedFlashes' | 'frameGraph';

/** Pause, settings and the list of keys: one sheet of paper with a short list on it. */
export class Menu {
  private readonly on: Flag; private readonly el: HTMLElement; private readonly pages: HTMLElement[] = [];
  private page = 0; private g: Game | null = null;
  open = false;

  constructor(root: HTMLElement) {
    const front = h('div', 'page front', h('h2', '', 'Candlemourn'), h('p', 'under', UI.paused),
      this.item(UI.resume, () => this.toggle(false)), this.item(UI.settings, () => this.show(1)), this.item(UI.controls, () => this.show(2)), this.again());
    const set = h('div', 'page settings', h('h2', '', UI.settings),
      this.slider(UI.volume, 'volMaster'), this.slider(UI.effects, 'volSound'), this.slider(UI.music, 'volMusic'), this.slider(UI.room, 'volRoom'), this.slider(UI.voices, 'volVoice'),
      h('hr'),
      this.choice(UI.quality, 'quality', [['auto', UI.qualityAuto], ['low', UI.qualityLow], ['medium', UI.qualityMedium], ['high', UI.qualityHigh]], UI.qualityNote),
      this.toggleRow(UI.scaling, 'dynamicRes', UI.scalingNote),
      h('hr'),
      this.toggleRow(UI.damageNumbers, 'damageNumbers'), this.slider(UI.shake, 'shake'), this.toggleRow(UI.lessFlash, 'reducedFlashes'),
      this.choice(UI.textSize, 'textSize', [[0.9, 'A'], [1, 'A'], [1.15, 'A'], [1.3, 'A']]), this.toggleRow(UI.frameGraph, 'frameGraph'),
      this.item(UI.back, () => this.show(0)));
    const keys = h('div', 'page front', h('h2', '', UI.controls), h('ul', 'keylist', ...[UI.keyWalk, UI.keyStand, UI.keySkills, UI.keyDodge, UI.keyHeal, UI.keyLoot, UI.keyKeepsakes, UI.keyPause].map((t) => {
      const i = t.indexOf(':'); return h('li', '', h('b', '', t.slice(0, i)), h('span', '', t.slice(i + 1).trim()));
    })), this.item(UI.back, () => this.show(0)));
    this.pages = [front, set, keys];
    for (const p of this.pages) paper(p);
    this.el = h('div', 'menu', ...this.pages);
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.el.setAttribute('aria-label', UI.settings); this.el.inert = true;
    this.on = new Flag(this.el, 'on');
    root.append(this.el);
    this.show(0, true);
  }

  toggle(want: boolean, g: Game | null = this.g) {
    if (want === this.open) return;
    this.g = g; this.open = want; this.on.set(want); this.el.inert = !want;
    shell.paused = want;
    uiSound(want ? UiSound.Open : UiSound.Close);
    if (want) this.show(0, true); else (document.activeElement as HTMLElement | null)?.blur();
  }
  /** Escape: one page back, or out. */
  back() { if (this.page) this.show(0); else this.toggle(false); }
  show(i: number, quiet = false) {
    this.page = i;
    this.pages.forEach((p, n) => { p.hidden = n !== i; });
    if (!quiet) uiSound(UiSound.Click);
    if (this.open) this.pages[i]!.querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true });
  }
  /** Up and down walk through whatever can be changed. */
  key(e: KeyboardEvent): boolean {
    if (!this.open) return false;
    if (e.code !== 'ArrowDown' && e.code !== 'ArrowUp') return true;
    const all = [...this.pages[this.page]!.querySelectorAll<HTMLElement>('button.item, input, button.switch, .choice button[aria-pressed=true]')], i = all.indexOf(document.activeElement as HTMLElement);
    all[(i + (e.code === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
    e.preventDefault();
    return true;
  }

  private item(text: string, fn: () => void) {
    const b = h('button', 'item', text); b.type = 'button';
    b.addEventListener('click', fn); b.addEventListener('pointerenter', () => uiSound(UiSound.Hover));
    return b;
  }
  private again() {
    let sure = false;
    const b = this.item(UI.restart, () => {
      if (!sure) { sure = true; b.textContent = UI.sureRestart; uiSound(UiSound.Click); return; }
      sure = false; b.textContent = UI.restart;
      const g = this.g; this.toggle(false); g?.commands.restart();
    });
    b.addEventListener('blur', () => { sure = false; b.textContent = UI.restart; });
    return b;
  }
  private row(label: string, control: HTMLElement, note?: string) { return h('div', 'setting', h('span', 'name', label, ...(note ? [h('small', '', note)] : [])), control); }

  private slider(label: string, key: NumberKey) {
    const i = h('input'); i.type = 'range'; i.min = '0'; i.max = '100'; i.step = '5'; i.setAttribute('aria-label', label);
    const v = h('output'), sync = () => { const p = Math.round(settings[key] * 100); i.value = String(p); i.style.setProperty('--p', `${p}%`); v.textContent = String(p); };
    i.addEventListener('input', () => changeSetting(key, Number(i.value) / 100));
    i.addEventListener('change', () => uiSound(UiSound.Click));
    onSetting((k) => { if (k === key) sync(); }); sync();
    return this.row(label, h('span', 'slide', i, v));
  }
  private toggleRow(label: string, key: SwitchKey, note?: string) {
    const b = h('button', 'switch'), sync = () => { b.textContent = settings[key] ? UI.on : UI.off; b.setAttribute('aria-pressed', String(settings[key])); };
    b.type = 'button'; b.setAttribute('aria-label', label);
    b.addEventListener('click', () => { changeSetting(key, !settings[key]); uiSound(UiSound.Click); });
    onSetting((k) => { if (k === key) sync(); }); sync();
    return this.row(label, b, note);
  }
  private choice<K extends 'quality' | 'textSize'>(label: string, key: K, options: [Settings[K], string][], note?: string) {
    const box = h('span', `choice ${key}`), all = options.map(([value, text]) => {
      const b = h('button', '', text); b.type = 'button';
      b.addEventListener('click', () => { changeSetting(key, value); uiSound(UiSound.Click); });
      if (key === 'textSize') { b.style.fontSize = `${1.5 + (Number(value) - 0.9) * 2.4}rem`; b.setAttribute('aria-label', `${label} ${Math.round(Number(value) * 100)}`); }
      box.append(b); return b;
    });
    const sync = () => all.forEach((b, i) => b.setAttribute('aria-pressed', String(settings[key] === options[i]![0])));
    onSetting((k) => { if (k === key) sync(); }); sync();
    return this.row(label, box, note);
  }
}
