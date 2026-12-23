/** The almanack (docs/NIGHTS.md, 12) as it is seen: the printed leaf on the board, what the last page says of it, and the lines for a friend. */
import { bestThisWeek, leafOn, partsOf, scoreFor, scoreOf, type Leaf } from '../../game/almanack.ts';
import { SCORE, Tally } from '../../game/data/almanack.ts';
import { CONDITION_IDS, KINDNESS_IDS } from '../../game/data/nights.ts';
import type { Game, Notice } from '../../game/game.ts';
import { CLASSES } from '../../game/text.ts';
import { ALMANACK as W, DAYS, LEAF_PAY_TEXT, MONTHS, MOONS } from '../../game/words/almanack.ts';
import { HEAVY_UI } from '../../game/words/heavy.ts';
import { conditionIn, KINDNESSES, NIGHTS_UI } from '../../game/words/nights.ts';
import { h, svg } from '../dom.ts';
import { button } from '../look/look.ts';
import { paper } from '../paper.ts';
import { uiSound } from '../shell.ts';
import { UiSound } from '../../game/ids.ts';
import { AREA_MARK, CONDITION_MARK, WEIGHT_MARK } from './marks.ts';

const fill = (s: string, n: number | string) => s.replace('#', String(n)).replace('~', String(n));
/** "Wednesday, 23 December" */
export function dayName(date: string, year = false): string { const p = partsOf(date)!; return `${DAYS[p.weekday]}, ${p.d} ${MONTHS[p.m - 1]}${year ? ` ${p.y}` : ''}`; }
/** The names of a night's conditions: one, or a leaf's two. */
export const conditionsOf = (n: Notice) => [n.condition, ...(n.with === undefined ? [] : [n.with])].map((c) => CONDITION_IDS[c]!).filter(Boolean);

/** A moon as a wood block has it, by eighths: ink where she is dark. */
export function moonPicture(m: number): string {
  const R = 20, half = (right: boolean) => `A${R} ${R} 0 0 ${right ? 1 : 0} 26 46`, lit = m === 0 ? '' : m === 4 ? `<circle cx="26" cy="26" r="${R}"/>` : (() => {
    const waxes = m < 4, k = m < 4 ? m : 8 - m, bulge = k === 2 ? 0.01 : R * 0.62, inner = k === 1 ? (waxes ? 0 : 1) : waxes ? 1 : 0;
    return `<path d="M26 6${half(waxes)}A${bulge} ${R} 0 0 ${inner} 26 6z"/>`;
  })();
  return `<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23.500" fill="none" stroke="currentColor" stroke-width="1.200"/><circle cx="26" cy="26" r="${R}" fill="currentColor"/><g fill="#efe3c2">${lit}</g><path d="M4 26h3M45 26h3M26 0v3M26 49v3" stroke="currentColor" stroke-width="1.400"/></svg>`;
}

/** The leaf as it hangs on the board. */
export function leafPaper(g: Game, leaf: Leaf): HTMLButtonElement {
  const p = partsOf(leaf.date)!, had = scoreFor(g.home.almanack, leaf.date, g.ps.cls), kind = KINDNESSES[KINDNESS_IDS[leaf.kind]!], conditions = conditionsOf(leaf.notice).map((c) => conditionIn(c, leaf.area)), area = NIGHTS_UI.areas[leaf.area] ?? '', heavy = HEAVY_UI.names[leaf.heavy]!;
  const sheet = h('span', 'sheet'), gives = W.gives.replace('~', kind.name); paper(sheet);
  const b = h('button', `slipp leaflet${had ? ' had' : ''}`, sheet, h('i', 'pin'), h('span', 'top', W.title), h('span', 'day', h('strong', '', String(p.d)), h('span', '', h('b', '', DAYS[p.weekday]!), h('small', '', `${MONTHS[p.m - 1]} ${p.y}`), h('small', '', `${MOONS[leaf.moon]}.`)), h('span', 'moon', svg(moonPicture(leaf.moon)))),
    h('span', 'saint', leaf.saint), h('span', 'advice', leaf.advice), h('span', 'to', svg(AREA_MARK[leaf.area] ?? AREA_MARK[0]!), h('span', '', h('b', '', area), h('small', '', heavy), h('i', 'heavies', ...Array.from({ length: leaf.heavy }, () => svg(WEIGHT_MARK))))),
    ...conditionsOf(leaf.notice).map((c) => h('span', 'cond2', svg(CONDITION_MARK[c]), h('span', '', h('b', '', conditionIn(c, leaf.area).name), h('small', '', conditionIn(c, leaf.area).line)))),
    h('span', 'small3', gives), h('span', 'pays2', `${W.pays}.`), h('span', 'stamp', had ? fill(W.counted, had) : NIGHTS_UI.taken));
  b.type = 'button'; b.setAttribute('aria-label', `${W.title}. ${dayName(leaf.date)}. ${leaf.saint}. ${leaf.advice} ${area}. ${conditions.map((c) => `${c.name}. ${c.line}`).join(' ')} ${heavy}. ${gives} ${W.lent}`);
  return b;
}

const outs = (n: number) => (n === 0 ? W.told.whole : fill(W.told.out[Math.min(3, n)]!, n));
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** A few plain lines to send to somebody: the day, the place, who went, how it was. Nothing in it says who is playing or where. */
export function toldLines(g: Game): string[] {
  const { leaf } = g.run, { cls } = g.ps; if (!leaf) return [];
  const on = leafOn(leaf.date, g.home.candles), n = g.run.notice ?? on.notice, area = NIGHTS_UI.areas[g.run.area]!, t = leaf.tally;
  return [fill(W.told.head, dayName(leaf.date, true)), `${area}. ${conditionsOf(n).map((c) => conditionIn(c, g.run.area).name).join(', and ')}. ${HEAVY_UI.names[g.run.heavy]}.`,
    `${CLASSES[cls]!.name}, ${clock(t[Tally.Seconds]!)}, ${fill(W.told.finished, t[Tally.Finished]!)}, ${outs(t[Tally.Out]!)}`, fill(W.told.sum, leaf.score)];
}

type Row = (a: string, b: string, cls?: string) => HTMLElement;
/** What the ledger says of the leaf, a line for each part of the score, and what it came to. */
export function ledgerRows(g: Game, row: Row): HTMLElement[] {
  const { leaf } = g.run; if (!leaf) return [];
  const t = leaf.tally, parts = scoreOf(t), many = [`${t[Tally.Finished]}`, `${t[Tally.Remembered]} \u00d7 ${SCORE.remembered}`, `${t[Tally.Aside]} \u00d7 ${SCORE.aside}`, clock(t[Tally.Seconds]!), t[Tally.Out] ? String(t[Tally.Out]) : ''];
  const out = [h('h3', '', `${W.ledger}, ${dayName(leaf.date)}`), ...parts.map((n, i) => row(many[i] ? `${W.rows[i]} (${many[i]})` : W.rows[i]!, `${n}d`)), row(W.sum, `${leaf.score}d`, 'owed')];
  if (!leaf.counted) out.push(row(W.already, `${scoreFor(g.home.almanack, leaf.date, g.ps.cls)}d`), h('p', 'aside2', W.nothing));
  else { out.push(row(W.best, `${bestThisWeek(g.home.almanack, leaf.date, g.ps.cls)}d`), row(W.dates, String(g.home.register.counts['almanack'] ?? 0))); if (leaf.pay) out.push(h('p', 'aside2', LEAF_PAY_TEXT[leaf.pay].got)); }
  return out;
}

/** The lines and the button that puts them where they can be pasted. Where the browser won't, they are marked, to be copied by hand. */
export function copyCard(g: Game): HTMLElement {
  const lines = toldLines(g), text = h('textarea', 'told2'); text.readOnly = true; text.rows = lines.length; text.value = lines.join('\n'); text.tabIndex = -1; text.setAttribute('aria-label', W.after[1]);
  const said = (s: string) => { copy.firstElementChild!.textContent = s; setTimeout(() => { copy.firstElementChild!.textContent = W.copy; }, 2600); };
  const byHand = () => { text.focus({ preventScroll: true }); text.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* by hand, then */ } said(ok ? W.copied : W.select); if (ok) copy.focus({ preventScroll: true }); };
  const copy = button(W.copy, () => { uiSound(UiSound.Click); const c = navigator.clipboard as Clipboard | undefined; if (c?.writeText) c.writeText(text.value).then(() => said(W.copied), byHand); else byHand(); });
  // The arrows and Enter belong to the page, but what is marked here may be copied.
  text.addEventListener('keydown', (e) => e.stopPropagation());
  return h('div', 'copycard', text, copy);
}
