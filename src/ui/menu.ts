import type { Game } from '../game/game.ts';
import { isHers } from '../game/systems/farthing.ts';
import { UiSound } from '../game/ids.ts';
import { UI } from '../game/text.ts';
import { JOBS_UI } from '../game/words/jobs.ts';
import { ALMANACK } from '../game/words/almanack.ts';
import { keysLine } from '../engine/keys.ts';
import { pad } from '../engine/pad.ts';
import { caps as painted, handLine } from './caps.ts';
import { fit, Flag, h, onResize } from './dom.ts';
import { KeysPage } from './keyspage.ts';
import { heading, keyCap } from './look/look.ts';
import { changeSetting, onSetting, settings, type Settings } from './settings.ts';
import { KEYS_UI, padKeysOf, DEED_LINES, DEED_LINES_NOTE, COMFORT, FORGET, FORGET_SURE, KEPT_NOTE, keysOf, LOOT_NAMES, LOOT_NAMES_NOTE, MAP_SIZE, MAP_SIZES, MINIMAP, MINIMAP_NOTE, MUTED, MUTED_NOTE, QUALITY_NOTE, READING } from './say.ts';
import { shell, uiSound } from './shell.ts';
import { OPENING_UI } from '../game/words/opening.ts';
import { SUPPER } from '../game/words/supper.ts';
import { supperBeen } from '../game/supper.ts';
import { tellOpening } from './story/story.ts';
import { sitDown } from './story/supper.ts';

type NumberKey = 'volMaster' | 'volSound' | 'volMusic' | 'volRoom' | 'volVoice' | 'shake';
type SwitchKey = 'deedLines' | 'muted' | 'minimap' | 'dynamicRes' | 'motionBlur' | 'damageNumbers' | 'lootNames' | 'reducedFlashes' | 'frameGraph' | 'rumble';

/** Pause (with the keys beside it) and settings: one sheet of paper each. */
/** "Q  W  E  R" as four caps, "Hold F" as a word and a cap; a click stays words. */
function caps(keys: string): (Node | string)[] {
  return keys.split(/\s+/).map((k) => (/^([A-Z0-9]|Space|Tab|Esc|Wheel)$/.test(k.replace(',', '')) ? keyCap(k.replace(',', '')) : h('i', '', k)));
}

export class Menu {
  private readonly on: Flag; private readonly el: HTMLElement; private readonly pages: HTMLElement[] = [];
  private page = 0; private g: Game | null = null;
  /** Out of a night of the almanack's, which nobody has to finish. */ private readonly leave: HTMLElement;
  private readonly forget: HTMLElement; private readonly keys = h('ul', 'keylist'); private keysFor = -1;
  /** Out on a small job: home, and nothing is lost by it. */
  private readonly leaveJob = this.sure(JOBS_UI.home, [JOBS_UI.lostLine], () => this.g?.commands.toJob(0, 0));
  /** The last evening, for those who have had it. */
  private readonly supper = this.item(SUPPER.again, () => { if (this.g) { uiSound(UiSound.Open); void sitDown(this.g); } });
  open = false;
  /** What stands under the name while the night waits. */ private readonly said = h('p', 'under', UI.paused);
  under(text: string) { this.said.textContent = text; }
  private readonly own = new KeysPage(this.toggleRow(KEYS_UI.rumble, 'rumble', KEYS_UI.rumbleNote));

  constructor(root: HTMLElement) {
    const word = h('img', 'lettering'); word.src = `${import.meta.env.BASE_URL}assets/icons/title.webp`; word.alt = 'Candlemourn'; word.width = 1800; word.height = 483;
    this.leave = this.sure(ALMANACK.leave, [ALMANACK.leaveSure], () => this.g?.commands.nextNight(-1));
    const front = h('div', 'page front lk-page wax',
      h('section', '', word, this.said, h('p', 'under small', KEPT_NOTE), this.item(UI.resume, () => this.toggle(false)), this.item(UI.settings, () => this.show(1)), this.sure(UI.restart, [UI.sureRestart], () => this.g?.commands.restart()), this.leave, this.leaveJob, this.item(OPENING_UI.again, () => { uiSound(UiSound.Open); void tellOpening(); }), this.supper),
      h('section', 'keys', heading(UI.controls), this.keys));
    this.forget = this.sure(FORGET, FORGET_SURE, () => shell.forget?.());
    const set = h('div', 'page settings lk-page wax', h('h2', 'lk-title', UI.settings),
      h('div', 'halves',
        h('section', '',
          heading(UI.sound), this.toggleRow(MUTED, 'muted', MUTED_NOTE), this.slider(UI.volume, 'volMaster'), this.slider(UI.effects, 'volSound'), this.slider(UI.music, 'volMusic'), this.slider(UI.room, 'volRoom'), this.slider(UI.voices, 'volVoice'),
          heading(UI.quality), this.choice(UI.quality, 'quality', [['auto', UI.qualityAuto], ['low', UI.qualityLow], ['medium', UI.qualityMedium], ['high', UI.qualityHigh]], QUALITY_NOTE), this.toggleRow(UI.scaling, 'dynamicRes', UI.scalingNote), this.toggleRow(UI.motionBlur, 'motionBlur', UI.motionBlurNote), this.toggleRow(UI.frameGraph, 'frameGraph')),
        h('section', '',
          heading(READING), this.choice(UI.textSize, 'textSize', [[0.85, 'A'], [1, 'A'], [1.15, 'A'], [1.3, 'A']]), this.toggleRow(UI.damageNumbers, 'damageNumbers'), this.toggleRow(LOOT_NAMES, 'lootNames', LOOT_NAMES_NOTE), this.toggleRow(DEED_LINES, 'deedLines', DEED_LINES_NOTE), this.toggleRow(MINIMAP, 'minimap', MINIMAP_NOTE), this.choice(MAP_SIZE, 'mapSize', [[0.85, MAP_SIZES[0]], [1, MAP_SIZES[1]], [1.25, MAP_SIZES[2]]]),
          heading(COMFORT), this.slider(UI.shake, 'shake'), this.toggleRow(UI.lessFlash, 'reducedFlashes'), this.forget)),
      h('div', 'foot2', this.item(KEYS_UI.title, () => { this.own.show(this.g?.ps.cls ?? 0); this.show(2); }), this.item(UI.back, () => this.show(0))));
    const keys = h('div', 'page settings keys2 lk-page wax', h('h2', 'lk-title', KEYS_UI.title), h('div', 'halves', this.own.left, this.own.right), this.item(UI.back, () => this.show(1)));
    this.pages = [front, set, keys];
    this.el = h('div', 'menu', ...this.pages);
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.el.setAttribute('aria-label', UI.settings); this.el.inert = true;
    this.on = new Flag(this.el, 'on');
    root.append(this.el); onResize(this.fits); painted.changed.push(() => { if (this.open) this.listed(); });
    this.show(0, true);
  }

  private readonly fits = () => { if (this.open) fit(this.pages[this.page]!, true); };
  toggle(want: boolean, g: Game | null = this.g) {
    if (want === this.open) return;
    this.g = g; this.open = want; this.on.set(want); this.el.inert = !want;
    shell.paused = want;
    if (want) { this.listed(); this.under(UI.paused); }
    uiSound(want ? UiSound.Open : UiSound.Close);
    this.forget.hidden = !shell.forget; this.leave.hidden = !g?.run.leaf; this.leaveJob.hidden = !g?.run.job; this.supper.hidden = !g || !supperBeen(g);
    if (want) this.show(0, true); else (document.activeElement as HTMLElement | null)?.blur();
  }
  /** The keys, or the buttons, of whoever is out. */
  private listed() {
    const g = this.g;
    const cls = g?.ps.cls ?? 0, dog = g ? isHers(g.home.candles) : false, two = !!g && g.run.with >= 0, now = cls * 4 + Number(dog) * 2 + Number(two) + painted.version * 100; if (now !== this.keysFor) { this.keysFor = now; this.keys.replaceChildren(...(pad.used ? padKeysOf(cls).map(([key, what]) => h('li', '', h('span', 'k', keyCap(key)), h('span', '', what))) : keysOf(cls, dog, two, keysLine() !== '').map(([key, what]) => h('li', '', h('span', 'k', ...caps(key)), h('span', '', what))))); }
  }
  /** Escape: one page back, or out. */
  back() { if (this.page) this.show(this.page - 1); else this.toggle(false); }
  show(i: number, quiet = false) {
    this.own.stop();
    this.page = i;
    this.pages.forEach((p, n) => { p.hidden = n !== i; }); this.fits();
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
    b.addEventListener('click', fn); b.addEventListener('pointerenter', () => { if (document.activeElement !== b) { b.focus({ preventScroll: true }); uiSound(UiSound.Hover); } });
    return b;
  }
  /** A row that asks before it does anything: once for each question. */
  private sure(text: string, asks: readonly string[], fn: () => void) {
    let step = 0;
    const b = this.item(text, () => {
      if (step < asks.length) { b.textContent = asks[step++]!; b.classList.add('sure'); uiSound(UiSound.Click); return; }
      calm(); this.toggle(false); fn();
    }), calm = () => { step = 0; b.textContent = text; b.classList.remove('sure'); };
    b.addEventListener('blur', calm);
    return b;
  }
  private row(label: string, control: HTMLElement, note?: string) { return h('div', 'setting', h('span', 'name', label, ...(note ? [handLine(h('small'), note)] : [])), control); }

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
  private choice<K extends 'quality' | 'textSize' | 'mapSize'>(label: string, key: K, options: [Settings[K], string][], note?: string) {
    const box = h('span', `choice ${key}`), all = options.map(([value, text]) => {
      const b = h('button', '', text); b.type = 'button';
      b.addEventListener('click', () => { changeSetting(key, value); uiSound(UiSound.Click); });
      if (key === 'textSize') { b.style.fontSize = `${1.65 + (Number(value) - 0.85) * 2}rem`; b.setAttribute('aria-label', `${label} ${Math.round(Number(value) * 100)}`); }
      box.append(b); return b;
    });
    const sync = () => all.forEach((b, i) => b.setAttribute('aria-pressed', String(settings[key] === options[i]![0])));
    onSetting((k) => { if (k === key) sync(); }); sync();
    return this.row(label, box, note);
  }
}
