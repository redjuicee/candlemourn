/** Small builders for the shared look. Everything is a plain element; frame.css does the rest. */
import { cap } from '../caps.ts';
import { h } from '../dom.ts';
export { forgeLook } from './smithy.ts';

export const RARITY_CLASS = ['r0', 'r1', 'r2', 'r3'] as const;
/** `main`: the wax tablet, at most one on a page. `key` prints a key cap in front. */
export function button(text: string, onClick: () => void, o: { main?: boolean; small?: boolean; key?: string; cls?: string } = {}) { // alloc-ok: when a page is made, and once when a night ends
  const b = h('button', `lk-btn${o.main ? ' main' : ''}${o.small ? ' small' : ''}${o.cls ? ` ${o.cls}` : ''}`); b.type = 'button'; // alloc-ok: when a page is made, and once when a night ends
  if (o.key) b.append(keyCap(o.key));
  b.append(h('span', '', text)); b.addEventListener('click', onClick);
  return b;
}
export const keyCap = (text: string) => cap(text);
/** A dark square in the frame of its rarity (-1: an empty place). Put a picture or a slot mark in it. */
export function cell(rarity: number, content?: Node, tag: 'button' | 'span' = 'span') {
  const c = h(tag, `lk-cell ${rarity < 0 ? 'empty' : RARITY_CLASS[rarity] ?? 'r0'}`); if (content) c.append(content);
  if (tag === 'button') (c as HTMLButtonElement).type = 'button';
  return c;
}
/** A penny and a number. `enough` false crosses it out as well as turning it cold. */
export function price(n: number, enough = true) { const p = h('span', `lk-price${enough ? '' : ' poor'}`, h('i', 'lk-penny'), String(n)); p.setAttribute('aria-label', `${n} pennies${enough ? '' : ', more than you have'}`); return p; }
/** Tags on a rail. `pick` is called with the index; the caller shows the page. */
export function tabs(names: readonly string[], pick: (i: number) => void) {
  const all = names.map((n, i) => { const b = h('button', 'lk-tab', n); b.type = 'button'; b.setAttribute('role', 'tab'); b.addEventListener('click', () => { set(i); pick(i); }); return b; });
  const el = h('div', 'lk-tabs', ...all); el.setAttribute('role', 'tablist');
  const set = (i: number) => all.forEach((b, j) => b.setAttribute('aria-selected', String(i === j)));
  set(0);
  return { el, set };
}
export const heading = (text: string, ...more: (Node | string)[]) => h('h3', 'lk-head', text, ...more);
export const rule = () => h('div', 'lk-rule');
