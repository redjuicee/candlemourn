import { SaveTrouble, type Game } from '../game/game.ts';
import { nextNight, readSave, SAVE_KEY, SAVE_VERSION, SPARE_KEY, toSave, versionOf, type Save } from '../game/save.ts';

/**
 * Where a night is kept between visits: one text in this browser's own storage, and beside it the last one that could be
 * read. The game itself knows nothing of it. Pictures, the speed test and the arena never come here.
 */
const SKIP = 'candlemourn.skip';
/** Who has the game open: the tab that was opened last. Any other stops writing, so that two never undo each other's evening. */
const TAB = 'candlemourn.tab';
/** At most one write in this many milliseconds, however often something changes. */
const EVERY = 1500;
/** The page is on its way out with a save already written: nothing may write over it. */
let leaving = false;

/** After the ending, "the same night again": the next visit does not go on to the night after. */
const SAME = 'candlemourn.same';
const same = () => { try { const yes = sessionStorage.getItem(SAME) === '1'; sessionStorage.removeItem(SAME); return yes; } catch { return false; } };
const parse = (s: Save | null) => (s && s.nightsDone >= s.night && !same() ? nextNight(s) : s);
/** What there is, or null. A night that was finished and not followed by another is followed now. */
export function load(fresh: boolean): Save | null {
  try {
    const text = loaded = localStorage.getItem(SAVE_KEY);
    if (fresh) return null;
    const s = readSave(text);
    if (s) { put(SPARE_KEY, text!); return parse(s); }
    if (text) put(BROKEN_KEY, text);
    return parse(readSave(localStorage.getItem(SPARE_KEY)));
  } catch { return null; }
}
/** What was kept when this page was opened. */
let loaded: string | null = null;
const BROKEN_KEY = 'candlemourn.save.1.unread';
/** A copy that there may be no room for: the game goes on without it. */
const put = (key: string, text: string) => { try { localStorage.setItem(key, text); } catch { /* no room */ } };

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
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SPARE_KEY); } catch { /* nothing was kept, then */ }
  again(false);
}

/** Writes the game down whenever something worth keeping changed, at once when she goes out, and once more when the page goes away. */
export class Keeper {
  private seen = -1; private urgent: number; private at = -Infinity;
  private readonly g: Game;
  private readonly me = `${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 8)}`;
  constructor(g: Game) {
    this.g = g; this.urgent = g.home.saveAtOnce;
    try {
      if (versionOf(localStorage.getItem(SAVE_KEY)) > SAVE_VERSION) g.home.saveFailed = SaveTrouble.Newer;
    } catch { g.home.saveFailed = SaveTrouble.Full; }
    window.addEventListener('storage', (e) => { if (e.key === TAB && e.newValue !== null && e.newValue !== this.me) this.fail(SaveTrouble.Elsewhere); });
    addEventListener('pagehide', () => this.now());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.now(); });
    g.commands.restart = () => { this.now(); try { if (g.level.state === 'ended') sessionStorage.setItem(SAME, '1'); } catch { /* then it is the next one */ } again(false); };
    g.commands.nextNight = () => { if (leaving) return; this.write(nextNight(toSave(g))); again(true); };
  }
  private inside = false;
  /** She goes in: from now on this tab is the one that keeps the night. If another went further since this page was opened, begin from there. */
  enter() {
    try {
      if (localStorage.getItem(SAVE_KEY) !== loaded) { again(true); return; }
      localStorage.setItem(TAB, this.me);
    } catch { this.fail(SaveTrouble.Full); }
    this.inside = true;
    this.now();
  }
  /** Said once: the first reason stays, unless another tab has taken over, which nothing here can put right. */
  private fail(why: SaveTrouble) { const { home } = this.g; if (home.saveFailed === SaveTrouble.None || why === SaveTrouble.Elsewhere) home.saveFailed = why; }
  private write(s: Save) {
    const { home } = this.g;
    if (!this.inside) return;
    if (home.saveFailed === SaveTrouble.Newer || home.saveFailed === SaveTrouble.Elsewhere) return;
    try {
      const last = localStorage.getItem(TAB);
      if (last !== null && last !== this.me) { this.fail(SaveTrouble.Elsewhere); return; }
      localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    } catch { this.fail(SaveTrouble.Full); /* full or forbidden: the night still plays, and the next change tries again */ }
  }
  now() { if (leaving) return; this.seen = this.g.home.saveVersion; this.urgent = this.g.home.saveAtOnce; this.write(toSave(this.g)); }
  /** Every frame; costs two comparisons until there is something to do. */
  frame(ms: number) {
    const { home } = this.g;
    if (this.urgent !== home.saveAtOnce || (this.seen !== home.saveVersion && ms - this.at > EVERY)) { this.at = ms; this.now(); } // alloc-ok: at most every second and a half, when something was gained, bought or worn, and when she goes out
  }
}
