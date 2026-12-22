import type { Game } from '../game/game.ts';
import { nextNight, readSave, SAVE_KEY, toSave, type Save } from '../game/save.ts';

/**
 * Where a night is kept between visits: one text in this browser's own storage. The game itself knows
 * nothing of it. Pictures, the speed test and the arena never come here.
 */
const SKIP = 'candlemourn.skip';
/** At most one write in this many milliseconds, however often something changes. */
const EVERY = 1500;
/** The page is on its way out with a save already written: nothing may write over it. */
let leaving = false;

/** What there is, or null. A night that was finished and not followed by another is followed now. */
export function load(fresh: boolean): Save | null {
  if (fresh) return null;
  try {
    const s = readSave(localStorage.getItem(SAVE_KEY));
    return s && s.nightsDone >= s.night ? nextNight(s) : s;
  } catch { return null; }
}
const write = (s: Save) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* full or forbidden: the night still plays */ } };

/** The page again, without the word that would make it forget. `skip` goes past the title, straight in. */
function again(skip: boolean) {
  leaving = true;
  try { if (skip) sessionStorage.setItem(SKIP, '1'); } catch { /* the title it is, then */ }
  const u = new URL(location.href);
  if (u.searchParams.has('fresh')) { u.searchParams.delete('fresh'); location.replace(u); } else location.reload();
}
/** Whether this visit goes straight in. True once. */
export function skipsTitle(): boolean {
  try { const yes = sessionStorage.getItem(SKIP) === '1'; sessionStorage.removeItem(SKIP); return yes; } catch { return false; }
}
/** "Begin again from nothing", after it has been asked twice: the first night, with empty hands. */
export function forgetEverything() {
  leaving = true;
  try { localStorage.removeItem(SAVE_KEY); } catch { /* nothing was kept, then */ }
  again(false);
}

/** Writes the game down whenever something worth keeping changed, and once more when the page goes away. */
export class Keeper {
  private seen: number; private at = -Infinity;
  private readonly g: Game;
  constructor(g: Game) {
    this.g = g; this.seen = g.home.saveVersion;
    addEventListener('pagehide', () => this.now());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.now(); });
    g.commands.restart = () => { this.now(); again(false); };
    g.commands.nextNight = () => { if (leaving) return; write(nextNight(toSave(g))); again(true); };
  }
  now() { if (leaving) return; this.seen = this.g.home.saveVersion; write(toSave(this.g)); }
  /** Every frame; costs one comparison until there is something to do. */
  frame(ms: number) { if (this.seen !== this.g.home.saveVersion && ms - this.at > EVERY) { this.at = ms; this.now(); } } // alloc-ok: at most every second and a half, when something was gained, bought or worn
}
