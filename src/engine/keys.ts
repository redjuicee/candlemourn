/**
 * Which key does what. Everything here is by `KeyboardEvent.code`, the place of a key, so it needs no page and no game: the settings keep
 * one line of text (`Settings.keys`), and this file reads it, changes it and writes it again.
 *
 * Whoever hears a key asks `actOf(e.code)`; whoever prints one asks `keyName(act)`.
 */
export const ACTS = ['q', 'w', 'e', 'r', 'step', 'drink', 'stand', 'keepsakes', 'trade', 'register', 'map', 'names', 'sound', 'up', 'left', 'down', 'right', 'photo'] as const;
export type Act = (typeof ACTS)[number];
/** The first ones. Nobody walks by keys until they ask for it. */
const FIRST: Record<Act, string> = { q: 'KeyQ', w: 'KeyW', e: 'KeyE', r: 'KeyR', step: 'Space', drink: 'Digit1', stand: 'KeyF', keepsakes: 'KeyI', trade: 'KeyK', register: 'KeyB', map: 'KeyM', names: 'KeyG', sound: 'KeyN', up: '', left: '', down: '', right: '', photo: 'KeyP' };
/** One press: the left hand walks, and the skills move up beside it. */
const WALKING: Record<Act, string> = { ...FIRST, up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', w: 'KeyE', e: 'KeyR', r: 'KeyF', stand: 'ShiftLeft' };
/** What these keys do besides, for as long as nobody gives them something else to do. */
const ALSO: Record<string, Act> = { ShiftLeft: 'stand', ShiftRight: 'stand', Tab: 'keepsakes', KeyC: 'keepsakes' };
const ARROWS: Record<string, Act> = { ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right' };

let bound: Record<Act, string> = { ...FIRST }, byCode = new Map<string, Act>();
const index = () => { byCode = new Map(); for (const a of ACTS) if (bound[a]) byCode.set(bound[a], a); };
index();

/** A key that may be given away. Esc, Enter, the function keys and whatever belongs to the system stay what they are. */
export const mayBind = (code: string) => /^(Key[A-Z]|Digit\d|Numpad\w+|Space|Tab|Shift(Left|Right)|CapsLock|Backquote|Minus|Equal|Bracket(Left|Right)|Backslash|IntlBackslash|Semicolon|Quote|Comma|Period|Slash)$/.test(code) && code !== 'NumpadEnter';

/** How many acts there were when nobody could take a picture. */
const BEFORE_PHOTO = 17;

/** Takes over a line out of the settings. Anything it does not understand is the first key again; '' is all of them. */
export function useKeys(line: string) {
  const parts = line.split(','), next = { ...FIRST }, seen = new Set<string>();
  // A line may be from before the last act there is: that one gets its first key, or a first key that nobody has if somebody gave it away.
  if (parts.length === ACTS.length || parts.length === BEFORE_PHOTO) {
    ACTS.forEach((a, i) => { const c = parts[i]; if (c === undefined) return; if (c === '' ? FIRST[a] === '' : mayBind(c) && !seen.has(c)) { next[a] = c; seen.add(c); } });
    if (parts.length === BEFORE_PHOTO && seen.has(next.photo)) next.photo = ACTS.map((a) => FIRST[a]).find((c) => c && !seen.has(c)) ?? next.photo;
  }
  // A line somebody wrote by hand may give one key twice: then all of it is the first ones.
  const all = ACTS.map((a) => next[a]).filter(Boolean); bound = new Set(all).size === all.length ? next : { ...FIRST }; index();
}
export const keysLine = () => (ACTS.every((a) => bound[a] === FIRST[a]) ? '' : ACTS.map((a) => bound[a]).join(','));
/** Gives an act a key. Whoever had that key gets the one this act had, so nothing is ever without one. False when the key can't be given away. */
export function bind(act: Act, code: string): boolean {
  if (!mayBind(code) || bound[act] === '') return false;
  const had = byCode.get(code); if (had === act) return true;
  if (had) bound[had] = bound[act];
  bound[act] = code; index(); return true;
}
export const firstKeys = () => { bound = { ...FIRST }; index(); };
export const walkingKeys = () => { bound = { ...WALKING }; index(); };
/** Whether she can be walked by keys. */
export const walksByKeys = () => bound.up !== '' && bound.left !== '' && bound.down !== '' && bound.right !== '';

export function actOf(code: string): Act | undefined { return byCode.get(code) ?? ALSO[code] ?? (bound.up !== '' ? ARROWS[code] : undefined); }

const NAMES: Record<string, string> = { ShiftLeft: 'Shift', ShiftRight: 'Shift', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '<', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' };
export const nameOfCode = (code: string) => NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
export const codeOf = (act: Act) => bound[act];
export const keyName = (act: Act) => nameOfCode(bound[act]);
