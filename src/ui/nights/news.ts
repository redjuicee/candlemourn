/**
 * What there is in the house and when it is first spoken of. On the first evening there are the fire and the two who buy and sell. Once a
 * candle is out there is more, and over whatever nobody has been to yet hangs a small lantern (world.ts), until somebody goes and looks.
 * Nothing is locked: whoever clicks on it earlier finds it.
 */
import { candlesOut } from '../../game/coats.ts';
import { offersCompany } from '../../game/along.ts';
import { jobOpen } from '../../game/areas.ts';
import { openWeights } from '../../game/foes.ts';
import type { Game } from '../../game/game.ts';
import { leafHangs } from '../../game/systems/almanack.ts';
import { readStored, store } from '../settings.ts';

export type News = 'board' | 'strengthen' | 'coats' | 'register' | 'jobs' | 'scale' | 'leaf' | 'table';
/** All of these are to be found at the board. */
export const AT_BOARD = ['jobs', 'scale', 'leaf'] as const;

/** Whether it is spoken of yet. One thing more with every candle, so that no evening is a wall of news. */
export function isOut(g: Game, id: string): boolean {
  const { home } = g, out = candlesOut(g);
  switch (id) {
    case 'house': return true;
    case 'board': return out > 0 && home.board.length > 0;
    case 'strengthen': return out > 0;
    case 'coats': return out > 1;
    // Somebody at the long table might come along: a second candle too, but another one.
    case 'table': return offersCompany(g);
    case 'register': return out > 2 && home.register.deeds.length > 0;
    case 'jobs': return jobOpen(home.candles, 1);
    case 'scale': return out > 2 && openWeights(home.register.counts, home.candles) > 0;
    case 'leaf': return out > 3 && leafHangs(g);
    default: return false;
  }
}

const KEY = 'candlemourn.been.1', NONE: Record<News, boolean> = { board: false, strengthen: false, coats: false, register: false, jobs: false, scale: false, leaf: false, table: false };
let been: Record<News, boolean> | null = null;
/** What has been looked at. Whoever was told about a thing before there were lanterns has seen it. */
const seen = () => (been ??= readStored(KEY, { ...NONE, ...readStored('candlemourn.hints.2', { ...NONE }) })); // alloc-ok: once
/** She stands there now. Asked by the frame, and writes only what is new. */
export function wentTo(g: Game, id: News) {
  const all = seen(); let more = !all[id];
  if (id === 'board') for (let i = 0; i < AT_BOARD.length; i++) { const at = AT_BOARD[i]!; if (!all[at] && isOut(g, at)) more = all[at] = true; }
  if (more) { all[id] = true; store(KEY, all); }
}
export function isNews(g: Game, id: News): boolean {
  const all = seen(); if (!all[id] && isOut(g, id)) return true;
  if (id === 'board') for (let i = 0; i < AT_BOARD.length; i++) if (!all[AT_BOARD[i]!] && isOut(g, AT_BOARD[i]!)) return true;
  return false;
}
/** By the number of a sign (world.ts): 4 Maud, 5 the coats, 6 the board, 7 the register. Null for those who are there from the first evening. */
export const NEWS_OF: readonly (News | null)[] = [null, null, null, null, 'strengthen', 'coats', 'board', 'register'];
/** A lantern, small: there is something here. */
export const LANTERN = '<svg viewBox="0 0 24 34"><path d="M12 1.5a5 5 0 0 1 5 5" fill="none" stroke="#b39a68" stroke-width="1.6"/><path d="M12 1.5a5 5 0 0 0-5 5" fill="none" stroke="#b39a68" stroke-width="1.6"/><path d="M5 12c1-7 13-7 14 0z" fill="#3a2c1c" stroke="#b39a68" stroke-width="1"/><path d="M6 12h12l1.5 17h-15z" fill="#ffd27a"/><path d="M12 15c3 4 4 6 4 8.5a4 4 0 0 1-8 0c0-2.5 1-4.5 4-8.5z" fill="#e4711f"/><path d="M12 20c1.500 2 2 3 2 4.200a2 2 0 0 1-4 0c0-1.200.5-2.200 2-4.200z" fill="#fff0c0"/><path d="M10 12l-.6 17M14 12l.6 17" stroke="#3a2c1c" stroke-width="1"/><path d="M4 29h16v3H4z" fill="#3a2c1c" stroke="#b39a68" stroke-width="1"/></svg>';
