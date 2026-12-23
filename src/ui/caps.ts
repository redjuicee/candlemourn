/**
 * What is printed on a key cap. A cap knows its thing by name ('Q', 'F', 'take', 'Esc', 'Click'), and shows the key that does it now, or,
 * once the controller has been touched, the button there: plain shapes and letters of our own. `repaintCaps` goes over all of them when
 * the hand changes or a key does.
 */
import { keyName, useKeys, type Act } from '../engine/keys.ts';
import { pad } from '../engine/pad.ts';
import { h, svg } from './dom.ts';
import { onSetting, settings } from './settings.ts';

useKeys(settings.keys);

/** By the name a cap was given: whose key it shows. The names are the first keys, so a text can go on saying them. */
const ACT_OF: Record<string, Act> = { Q: 'q', W: 'w', E: 'e', R: 'r', Space: 'step', 1: 'drink', F: 'stand', take: 'stand', I: 'keepsakes', K: 'trade', tabI: 'keepsakes', tabK: 'trade', B: 'register', M: 'map', G: 'names', N: 'sound', P: 'photo' };
/** And which button it is on a controller. What is not here has none, and its cap goes away. */
const PAD_OF: Record<string, string> = { Q: 'Y', W: 'RB', E: 'RT', R: 'LT', Space: 'B', 1: 'LB', F: 'A', take: 'A', tie: 'Y', I: 'down', K: 'right', tabI: 'RB', tabK: 'RB', B: 'left', M: 'select', Esc: 'B', pause: 'start', Click: 'A', 'Left click': 'A', 'mouse-left': 'A', 'Right click': 'X', 'mouse-right': 'X', X: 'X', held1: 'left', held2: 'right', arm1: 'cross', arm2: 'cross', arm3: 'cross', '\u2191': 'LB', '\u2193': 'RB', Wheel: 'LB', walk: 'ls', aim: 'rs', LB: 'LB', up: 'up' };

const mouse = (right: boolean) => `<svg viewBox="0 0 20 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2.5" y="1.5" width="15" height="21" rx="7.5"/><path d="M10 2v8M3 10h14"/><path fill="currentColor" stroke="none" d="${right ? 'M10 1.5a7.5 7.5 0 0 1 7.5 7.5v1H10z' : 'M10 1.5A7.5 7.5 0 0 0 2.5 9v1H10z'}"/></svg>`;
const letter = (t: string, x: number, size: number) => `<text x="${x}" y="17.600" text-anchor="middle" font-size="${size}" font-weight="700" fill="#1a120b" font-family="Georgia, serif">${t}</text>`;
const CROSS = 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z', ARM: Record<string, string> = { cross: CROSS, up: 'M9 2h6v7H9z', down: 'M9 15h6v7H9z', left: 'M2 9h7v6H2z', right: 'M15 9h7v6h-7z' };
function drawing(b: string): string {
  if (b.length === 1) return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="currentColor"/>${letter(b, 12, 15.5)}</svg>`;
  if (/^[LR][BT]$/.test(b)) return `<svg viewBox="0 0 34 24"><path fill="currentColor" d="${b[1] === 'B' ? 'M7 3h20a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5z' : 'M9 22a5 5 0 0 1-5-5C4 7 9 1 17 1s13 6 13 16a5 5 0 0 1-5 5z'}"/>${letter(b, 17, 13.5)}</svg>`;
  if (ARM[b]) return `<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="${CROSS}"/><path fill="currentColor" d="${ARM[b]}"/></svg>`;
  if (b === 'start') return '<svg viewBox="0 0 24 24"><rect x="1.5" y="4" width="21" height="16" rx="8" fill="currentColor"/><path d="M8 9h8M8 12h8M8 15h8" stroke="#1a120b" stroke-width="1.6"/></svg>';
  if (b === 'select') return '<svg viewBox="0 0 24 24"><rect x="1.5" y="4" width="21" height="16" rx="8" fill="currentColor"/><path d="M7.500 9.500h6v5h-6zM11 8h6v5" fill="none" stroke="#1a120b" stroke-width="1.6"/></svg>';
  return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.500" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="6.500" fill="currentColor"/>${letter(b === 'ls' ? 'L' : 'R', 12, 10).replace('17.600', '15.500')}</svg>`;
}

/** Paints a cap by the name it has. '' is a bare one. */
export function paintCap(el: HTMLElement, name = el.dataset['k'] ?? '') {
  el.dataset['k'] = name; const b = pad.used || el.dataset['always'] ? PAD_OF[name] : undefined, act = ACT_OF[name];
  el.classList.toggle('onpad', b !== undefined); el.classList.toggle('nocap', pad.used && b === undefined && name !== '' && !/\s/.test(name)); el.classList.toggle('mouse', !b && name.startsWith('mouse-'));
  if (b) el.replaceChildren(svg(drawing(b))); else if (name.startsWith('mouse-')) el.replaceChildren(svg(mouse(name === 'mouse-right'))); else el.textContent = act ? keyName(act) : /^(arm|pick|held)\d$/.test(name) ? name.slice(-1) : name === 'tie' ? 'F' : name;
}
/** One cap, that will always show what is so now. */
export function cap(name: string, tag: 'kbd' | 'span' = 'kbd') { const el = h(tag, 'lk-key'); paintCap(el, name); return el; }
/** Buttons of the controller in the middle of a sentence. */
const PAD_WORD: Record<string, string> = { select: 'Select', start: 'Start', left: 'Left on the cross', right: 'Right on the cross', down: 'Down on the cross', up: 'Up on the cross' };
/**
 * A sentence as it is true for the hand that reads it. A key in it stands as '[M]' and becomes the key that does it now, or the button; a sentence
 * about a key that no button stands for is left out with a controller. 'Click' and 'Right click' become A and X.
 */
export function handText(text: string) {
  const keyed = !text.includes('[') ? text : text.split(/(?<=[.!?]) /).filter((s) => { const k = /\[(\w+)\]/.exec(s); return !k || !pad.used || PAD_OF[k[1]!] !== undefined; }).join(' ').replace(/\[(\w+)\]/g, (_, k: string) => { const w = capWord(k); return pad.used ? PAD_WORD[w] ?? w : w; }); // alloc-ok: only a sentence with a key in it, when a page or a hint comes up
  return pad.used ? keyed.replace('Right click', 'X').replace('Click', 'A').replace(' Or drag.', '').replace('Your left button', 'A').replace('Your right button', 'X') : keyed; // alloc-ok: when a page, a hint or a row of dishes comes up, never from one frame to the next
}
/** A line that stays right when the hand changes, or a key does. */
export function handLine(el: HTMLElement, text: string) { el.dataset['said'] = text; el.textContent = handText(text); return el; }
/** The button itself, whatever is in the hand: for the page that lists them. */
export function padCap(name: string) { const el = h('kbd', 'lk-key'); el.dataset['always'] = '1'; paintCap(el, name); return el; }
export function repaintCaps() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-said]')) handLine(el, el.dataset['said']!);
  for (const el of document.querySelectorAll<HTMLElement>('.lk-key[data-k]')) paintCap(el); }
/** The same as a word, for a sentence: 'Q', or 'Y' with a controller. */
export const capWord = (name: string) => (pad.used ? PAD_OF[name] ?? name : ACT_OF[name] ? keyName(ACT_OF[name]!) : name);

/** Goes up whenever a cap may say something else than before: for what builds its words by hand. */
export const caps = { version: 0, /** Called when it does, by what is open just then and has to say it anew. */ changed: [] as (() => void)[] };
function anew() { caps.version++; document.body.classList.toggle('bypad', pad.used); repaintCaps(); for (const f of caps.changed) f(); }
pad.changed = anew; onSetting((k) => { if (k === 'keys') { useKeys(settings.keys); anew(); } });
