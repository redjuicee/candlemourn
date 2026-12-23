/** The register's leaf of the almanack: the last four weeks as a sheet of a calendar, Monday first, with what was put out on each. */
import { bestOn, daysOn, leafOn, partsOf } from '../../game/almanack.ts';
import { LEAF_PAY_AT, LEAF_PAYS, LEAVES } from '../../game/data/almanack.ts';
import type { Game } from '../../game/game.ts';
import { CLASS_COUNT } from '../../game/ids.ts';
import { CLASSES } from '../../game/text.ts';
import { ALMANACK as W, DAYS, LEAF_PAY_TEXT, MONTHS, MOONS } from '../../game/words/almanack.ts';
import { NIGHTS_UI } from '../../game/words/nights.ts';
import { h, svg } from '../dom.ts';
import { dayName, moonPicture } from '../nights/almanack.ts';
import { AREA_MARK, CANDLE_MARK } from '../nights/marks.ts';

/** `date`: today. The sheet ends with the week that has it in it. */
export function almanackSheet(g: Game, date: string): HTMLElement[] {
  const { almanack: all, candles, register } = g.home, n = register.counts['almanack'] ?? 0, last = daysOn(date, 6 - partsOf(date)!.weekday), first = daysOn(last, 1 - LEAVES.shown);
  const cells = Array.from({ length: LEAVES.shown }, (_, i) => {
    const d = daysOn(first, i), p = partsOf(d)!, on = leafOn(d, candles), best = bestOn(all, d), row = all[d] ?? [], who = row.map((v, c) => (v > 0 ? c : -1)).filter((c) => c >= 0), after = d > date;
    const el = h('div', `date${best ? ' out' : ''}${d === date ? ' today' : ''}${after ? ' after' : ''}`, h('span', 'num', h('b', '', String(p.d)), h('small', '', p.d === 1 || i === 0 ? MONTHS[p.m - 1]!.slice(0, 3) : ''), svg(moonPicture(on.moon), 'moon2')),
      ...(after ? [] : [h('span', 'put', svg(best ? CANDLE_MARK : AREA_MARK[on.area]!, best ? 'gone' : 'was'), h('strong', '', best ? `${best}d` : ''))]), h('span', 'by', ...who.slice(0, CLASS_COUNT).map((c) => h('i', `dot c${c}`))));
    el.title = after ? `${dayName(d)}. ${MOONS[on.moon]}.` : best ? `${dayName(d)}. ${NIGHTS_UI.areas[on.area]}. ${who.map((c) => `${CLASSES[c]!.name}: ${row[c]}d`).join(', ')}` : `${dayName(d)}. ${W.missed}`;
    return el;
  });
  const at = LEAF_PAY_AT.findIndex((k) => k > n), best = register.counts['almanack.best'] ?? 0;
  return [...(n ? [] : [h('p', 'blank', W.none)]), h('div', 'calendar', ...DAYS.map((d) => h('span', 'head', d.slice(0, 3))), ...cells),
    h('p', 'calsum', h('b', '', W.all.replace('#', String(n))), ...(best ? [h('span', '', W.bestEver.replace('#', `${best}d`))] : []), ...(at >= 0 ? [h('span', '', W.next.replace('#', String(LEAF_PAY_AT[at])).replace('~', LEAF_PAY_TEXT[LEAF_PAYS[at]!].next))] : []))];
}
