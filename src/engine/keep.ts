import { nextArea } from '../game/areas.ts';
import { SaveTrouble, type Game } from '../game/game.ts';
import { carried, carriedSkip, carry, carrySkip, setDown } from './carry.ts';
import { canChangeHere, changedSave, changeHere } from '../game/coats.ts';
import { leafOn } from '../game/almanack.ts';
import { today } from './today.ts';
import { LEAF } from '../game/data/almanack.ts';
import { JobId } from '../game/data/jobs.ts';
import { deeper, goingOn, leafAgain, leafTaken, nextNight, nobodyYet, opened, readSave, SAVE_KEY, SAVE_VERSION, SPARE_KEY, taken, toSave, versionOf, type Save } from '../game/save.ts';
import { roundNow, sitUp } from '../game/systems/jobs.ts';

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

/** Set once somebody has been picked, so that the question is not put again to one who has only just looked in. */
const ASKED = 'candlemourn.asked';
const wasAsked = () => { try { localStorage.setItem(ASKED, '1'); } catch { /* it will be asked again, then */ } };
/** Whether to ask who goes in before the first step: on a first visit, until it has been answered. */
export function asksWho(kept: Save | null): boolean {
  if (!kept) return true;
  if (!nobodyYet(kept) || cameAlong) return false;
  try { return localStorage.getItem(ASKED) !== '1'; } catch { return true; }
}

const parse = (s: Save | null) => s && opened(s, today());
/** What there is, or null. A night that was finished and not followed by another comes back on its last page. */
export function load(fresh: boolean): Save | null {
  // Nothing may be asked of storage, then it holds nothing.
  try { loaded = localStorage.getItem(SAVE_KEY); } catch { loaded = null; }
  if (fresh) { setDown(); return null; }
  const along = readSave(carried(loaded));
  if (along) { cameAlong = true; return parse(along); }
  try {
    const text = loaded;
    const s = readSave(text);
    if (s) { put(SPARE_KEY, text!); return parse(s); }
    if (text) put(BROKEN_KEY, text);
    return parse(readSave(localStorage.getItem(SPARE_KEY)));
  } catch { return null; }
}
/** What was kept when this page was opened. */
let loaded: string | null = null;
/** Whether tonight's game was carried here by the tab (carry.ts), because storage would not have it. */
let cameAlong = false;
const BROKEN_KEY = 'candlemourn.save.1.unread';
/** A copy that there may be no room for: the game goes on without it. */
const put = (key: string, text: string) => { try { localStorage.setItem(key, text); } catch { /* no room */ } };

/** The page again, without the word that would make it forget. `skip` goes past the title, straight in. */
function again(skip: boolean) {
  leaving = true;
  try { if (skip) sessionStorage.setItem(SKIP, '1'); } catch { carrySkip(); }
  const u = new URL(location.href);
  // Neither may be asked for again: nobody is forgotten twice, and whoever was picked in the house stays.
  const asked = u.searchParams.has('fresh') || u.searchParams.has('class') || u.searchParams.has('job');
  u.searchParams.delete('fresh'); u.searchParams.delete('class'); u.searchParams.delete('job'); u.searchParams.delete('round');
  // The address changes in place, not to a new page: what is carried stays with this one.
  if (asked) try { history.replaceState(history.state, '', u); } catch { location.replace(u); return; }
  location.reload();
}
/** Whether this visit goes straight in. True once. */
export function skipsTitle(): boolean {
  try { const yes = sessionStorage.getItem(SKIP) === '1'; sessionStorage.removeItem(SKIP); return yes || carriedSkip(); } catch { return carriedSkip(); }
}
/** "Begin again from nothing", after it has been asked twice: the first night, with empty hands. */
export function forgetEverything() {
  leaving = true; setDown();
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SPARE_KEY); localStorage.removeItem(ASKED); } catch { /* nothing was kept, then */ }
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
    // "The same night again": kept with the night itself, so that it stays this night however often the page is opened.
    g.commands.restart = () => { if (leaving) return; if (g.run.job) { g.commands.toJob(g.run.job, roundNow(g)); return; } if (g.run.over) { this.write(goingOn(toSave(g), today())); again(true); return; } if (g.run.leaf && g.home.nightsDone >= g.home.night) { this.write(leafAgain(toSave(g))); again(true); return; } if (g.home.nightsDone >= g.home.night) g.home.repeat = true; this.now(); again(false); };
    g.commands.nextNight = (i) => { if (leaving) return; const s = toSave(g); this.write(nextNight(s, i === undefined ? taken(s) : g.home.board[i] ?? null, i === undefined ? leafTaken(s, today()) : i === LEAF && g.home.nightsDone > 0 ? leafOn(today(), s.candles) : null)); again(true); };
    // Off to a small job, or home from one: the night stays as it was kept.
    g.commands.readNotice = () => g.commands.toJob(JobId.Notice);
    g.commands.toJob = (id, round = 1) => { if (leaving) return; sitUp(g); const s = toSave(g); this.write({ ...s, job: id > 0 ? { id, round, /* Which place the long road lies in goes by its seed, and the page asks for that place before the game does (vite.config.ts). */ seed: id === JobId.Home ? Math.floor(Math.random() * 1e6) + 1 : 0 } : null }); again(true); };
    g.commands.goDown = () => { if (leaving || g.run.over || g.run.leaf || g.home.nightsDone < g.home.night) return; this.write(deeper(toSave(g), nextArea(g), g.ps.level, g.ps.xp)); again(true); };
  }
  private inside = false;
  /** She goes in: from now on this tab is the one that keeps the night. If another went further since this page was opened, begin from there: false, the page is on its way. */
  enter(): boolean {
    try {
      // The word first: whoever else is writing stops at it, so that what is read after this is the last of theirs.
      localStorage.setItem(TAB, this.me);
      if (localStorage.getItem(SAVE_KEY) !== loaded) { again(true); return false; }
    } catch { this.fail(SaveTrouble.Full); }
    this.inside = true;
    this.now();
    return true;
  }
  /** Said once: the first reason stays, unless another tab has taken over, which nothing here can put right. */
  private fail(why: SaveTrouble) { const { home } = this.g; if (home.saveFailed === SaveTrouble.None || why === SaveTrouble.Elsewhere) home.saveFailed = why; }
  private along = cameAlong;
  /** Whether it is written down, or at least goes along with this tab. */
  private write(s: Save): boolean {
    const { home } = this.g;
    if (!this.inside || home.saveFailed === SaveTrouble.Newer || home.saveFailed === SaveTrouble.Elsewhere) return false;
    const text = JSON.stringify(s);
    let was: string | null = null;
    try {
      const last = localStorage.getItem(TAB);
      if (last !== null && last !== this.me) { this.fail(SaveTrouble.Elsewhere); return false; }
      was = localStorage.getItem(SAVE_KEY);
      localStorage.setItem(SAVE_KEY, text);
      if (this.along) { this.along = false; setDown(); }
      return true;
    } catch { this.fail(SaveTrouble.Full); return (this.along = carry(text, was)); /* full or forbidden: the night still plays, goes on with this tab, and the next change tries again */ }
  }
  /**
   * Somebody else goes in (game/coats.ts). Before the first step it happens on the spot; later everything is written down in one go,
   * hers and his, and the page is loaded again past the title. False: it could not be written down, so nothing has changed
   * (home.saveFailed says why).
   */
  becomes(cls: number): boolean {
    const { g } = this;
    if (leaving) return true;
    wasAsked();
    if (cls === g.ps.cls) return true;
    if (canChangeHere(g, cls)) { changeHere(g, cls); this.now(); return true; }
    if (!this.write(changedSave(g, cls))) return false;
    again(true);
    return true;
  }
  now() { if (leaving) return; this.seen = this.g.home.saveVersion; this.urgent = this.g.home.saveAtOnce; this.write(toSave(this.g)); }
  /** Every frame; costs two comparisons until there is something to do. */
  frame(ms: number) {
    const { home } = this.g;
    if (this.urgent !== home.saveAtOnce || (this.seen !== home.saveVersion && ms - this.at > EVERY)) { this.at = ms; this.now(); } // alloc-ok: at most every second and a half, when something was gained, bought or worn, and when she goes out
  }
}
