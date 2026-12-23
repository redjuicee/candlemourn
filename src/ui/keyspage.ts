/** The leaf of the settings where everybody gives out their own keys. `engine/keys.ts` does the giving. */
import { ACTS, bind, firstKeys, keyName, keysLine, mayBind, walkingKeys, walksByKeys, type Act } from '../engine/keys.ts';
import { pad } from '../engine/pad.ts';
import { Bar, UiSound } from '../game/ids.ts';
import { CLASSES } from '../game/text.ts';
import { padCap } from './caps.ts';
import { h } from './dom.ts';
import { heading } from './look/look.ts';
import { KEYS_UI as W, padKeysOf } from './say.ts';
import { changeSetting, onSetting } from './settings.ts';
import { uiSound } from './shell.ts';

const SKILL: Partial<Record<Act, number>> = { q: Bar.Q, w: Bar.W, e: Bar.E, r: Bar.R, step: Bar.Step }, WAYS: readonly Act[] = ['up', 'left', 'down', 'right'];

export class KeysPage {
  readonly left = h('section', ''); readonly right = h('section', '');
  private readonly list = h('div', 'keyrows'); private readonly buttons = new Map<Act, HTMLButtonElement>(); private readonly note = h('p', 'keynote', W.change); private readonly pads = h('ul', 'keylist'); private readonly here = h('p', 'keynote');
  private cls = 0; private asks: Act | null = null; private seen = -1;

  /** `rumble`: the row with the switch, made by the settings, which know how. */
  constructor(rumble: HTMLElement) {
    const press = (text: string, note: string, fn: () => void) => { const b = h('button', 'switch wide', text); b.type = 'button'; b.addEventListener('click', () => { this.stop(); fn(); changeSetting('keys', keysLine()); uiSound(UiSound.Click); this.draw(); }); return h('div', 'setting', h('span', 'name', b, ...(note ? [h('small', '', note)] : []))); };
    this.left.append(heading(W.keys), this.note, this.list, press(W.walk, W.walkNote, walkingKeys), press(W.first, '', firstKeys));
    this.right.append(heading(W.pad), this.here, rumble, this.pads);
    // Before anybody else hears it: the key that is being chosen does nothing but be chosen.
    window.addEventListener('keydown', (e) => { if (this.asks === null || !e.isTrusted) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.takes(e.code); }, true);
    window.addEventListener('mousedown', (e) => { if (this.asks !== null && !(e.target as Element | null)?.closest?.('.keyrows')) this.stop(); }, true);
    onSetting((k) => { if (k === 'keys') this.draw(); });
  }
  /** The page comes up, for whoever is out tonight. */
  show(cls: number) { this.cls = cls; this.stop(); this.seen = -1; this.draw(); this.here.textContent = pad.here ? W.here : W.none; }
  stop() { if (this.asks === null) return; this.asks = null; this.note.textContent = W.change; this.note.classList.remove('bad'); this.draw(); }

  private takes(code: string) {
    const act = this.asks!; if (code === 'Escape') { this.stop(); return; }
    if (!mayBind(code) || !bind(act, code)) { this.note.textContent = W.no; this.note.classList.add('bad'); uiSound(UiSound.Error); return; }
    this.asks = null; this.note.textContent = W.change; this.note.classList.remove('bad'); changeSetting('keys', keysLine()); uiSound(UiSound.Equip); this.draw(); this.buttons.get(act)?.focus({ preventScroll: true });
  }
  private name(a: Act): string { const at = SKILL[a]; return at !== undefined ? CLASSES[this.cls]!.skills[at]!.name : (W as Record<string, string>)[a]!; }
  private draw() {
    const walks = walksByKeys(), now = (walks ? 1 : 0) + this.cls * 2;
    if (now !== this.seen) {
      this.seen = now; this.buttons.clear();
      this.list.replaceChildren(...ACTS.filter((a) => walks || !WAYS.includes(a)).map((a) => {
        const b = h('button', 'switch key'); b.type = 'button'; b.dataset['act'] = a; b.addEventListener('click', () => { const again = this.asks === a; this.stop(); if (!again) { this.asks = a; this.draw(); } uiSound(UiSound.Click); });
        this.buttons.set(a, b); return h('div', 'setting', h('span', 'name', this.name(a)), b);
      }));
      this.pads.replaceChildren(...padKeysOf(this.cls).map(([k, what]) => h('li', '', h('span', 'k', padCap(k)), h('span', '', what))));
    }
    for (const [a, b] of this.buttons) { const on = this.asks === a; b.textContent = on ? W.press : keyName(a); b.classList.toggle('asks', on); b.setAttribute('aria-label', `${this.name(a)}: ${keyName(a)}`); }
  }
}
