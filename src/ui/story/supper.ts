/** The last evening (game/supper.ts), told out of the same book: the table, a line from each of the four, and then everybody's name, for as long as one likes to look. */
import type { Game } from '../../game/game.ts';
import { everyName, supperHad } from '../../game/supper.ts';
import { UiSound } from '../../game/ids.ts';
import { SUPPER as W } from '../../game/words/supper.ts';
import { h } from '../dom.ts';
import { button } from '../look/look.ts';
import { settings } from '../settings.ts';
import { shell, uiSound } from '../shell.ts';
import { story, type StoryPage } from './story.ts';

/** On which evening she has her name back. */
const NAMED = 6;
/** Seconds between two names, and how fast the page goes up after them. */
const EACH = 1.15;

export async function sitDown(g: Game): Promise<void> {
  const known = g.home.told >= NAMED, who = { ida: known ? W.who.ida : W.who.idaBefore, bess: W.who.bess, tobit: W.who.tobit, maud: W.who.maud } as const, seen = W.seen;
  const page = (l: { by: string; line: string }, plate: StoryPage['plate']): StoryPage => ({ plate, line: l.line, seen, by: l.by, who: l.by in who ? who[l.by as keyof typeof who] : '' });
  const pages = [...W.lines.map((l) => page(l, 'supper')), page(known ? { by: 'you', line: W.hers } : { by: 'noticed', line: W.else }, 'supper'), ...W.after.map((l) => page(l, 'supperDown'))];
  supperHad(g);
  await story().tell(pages, { last: W.toNames, label: W.title, tune: 'after', then: () => { readOut(g); } });
}

/** The names, in ink, one after another, over the song. */
function readOut(g: Game) {
  const book = story(), all = everyName(g), rows = all.map(({ line, keeper }) => { const c = line.indexOf(','); return h('p', keeper ? 'keeper' : '', h('b', '', c > 0 ? line.slice(0, c) : line), c > 0 ? line.slice(c) : ''); });
  if (!rows.length) rows.push(h('p', 'in', W.none));
  const list = h('div', 'list', ...rows), box = h('div', 'all', list), bed = button(W.bed, () => { uiSound(UiSound.Title); book.close(); }, { main: true });
  book.roll.replaceChildren(h('h2', '', W.names), box, bed); book.names(); shell.tune?.('song'); bed.focus({ preventScroll: true });
  let n = 0, wait = 1.6, hers = settings.reducedFlashes; const byHand = () => { hers = true; };
  for (const e of ['wheel', 'pointerdown', 'keydown'] as const) box.addEventListener(e, byHand, { passive: true });
  if (settings.reducedFlashes) for (const r of rows) r.classList.add('in');
  const tops = rows.map((r) => r.offsetTop + r.offsetHeight), high = box.clientHeight;
  book.also = (dt) => {
    if ((wait -= dt) <= 0 && n < rows.length) { rows[n]!.classList.add('in'); wait = all[n]?.keeper ? EACH * 2 : EACH; n++; }
    // The page goes up by itself until a hand is put on it.
    if (!hers && n > 0) { const to = Math.max(0, tops[n - 1]! - high * 0.72); if (Math.abs(to - box.scrollTop) > 1) at += (to - at) * Math.min(1, dt * 1.6); box.scrollTop = at; }
  };
  let at = 0;
}
