/**
 * When the browser keeps nothing (storage forbidden, or full), a night that is over must still lead to the next one, and whoever is picked
 * must still go in: each of these loads the page again. So what could not be written down goes along with this one tab, in its place in the
 * history, which outlives a reload and nothing more. Never used while storage works.
 */
interface Carried { text: string; /** What storage held then. Anything else there now is newer, and wins. */ base: string | null; skip: boolean }
interface Holder { candlemourn?: Partial<Carried> }

const holder = (): Holder => { const s: unknown = history.state; return s && typeof s === 'object' ? (s as Holder) : {}; }; // alloc-ok: when storage refuses, at most every second and a half, and as the page goes
const has = (c: Partial<Carried> | undefined): c is Carried => !!c && typeof c.text === 'string' && (c.base === null || typeof c.base === 'string');

/** Whether it goes along. */
export function carry(text: string, base: string | null): boolean {
  try { history.replaceState({ ...holder(), candlemourn: { text, base, skip: false } satisfies Carried }, ''); return true; } catch { return false; } // alloc-ok: as above
}
/** It is written down after all. */
export function setDown() {
  try { const h = holder(); if (h.candlemourn) { const { candlemourn: _, ...rest } = h; history.replaceState(rest, ''); } } catch { /* there was nothing, then */ }
}
/** What came along from before the page was loaded again, if storage still holds what it held then. */
export function carried(base: string | null): string | null {
  try { const c = holder().candlemourn; return has(c) && c.base === base ? c.text : null; } catch { return null; }
}
/** Past the title, straight in, when even that cannot be noted anywhere else. */
export function carrySkip() {
  try { const h = holder(); if (h.candlemourn) history.replaceState({ ...h, candlemourn: { ...h.candlemourn, skip: true } }, ''); } catch { /* the title it is, then */ } // alloc-ok: as the page goes
}
export function carriedSkip(): boolean {
  try { const h = holder(), yes = h.candlemourn?.skip === true; if (yes) history.replaceState({ ...h, candlemourn: { ...h.candlemourn, skip: false } }, ''); return yes; } catch { return false; }
}
