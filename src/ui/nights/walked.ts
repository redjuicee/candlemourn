/** The last page of the Long Way Home: who got there, each with their face, and what was seen from the gate. */
import { BEHIND } from '../../game/data/longway.ts';
import { road } from '../../game/jobs/road.ts';
import { ENDS, LONGWAY_UI as W, NOT_THERE, WALKERS } from '../../game/words/longway.ts';
import { h, svg } from '../dom.ts';
import { walkerFace } from './longmarks.ts';

export const endOf = (won: boolean): string => (won ? ENDS[Math.max(0, Math.min(ENDS.length - 1, road.home))]! : NOT_THERE);
/** Those behind her at the end, those whose light went out paler; and whoever had never been home before. */
export function gotHome(won: boolean): HTMLElement[] {
  const w = road.walkers, all: HTMLElement[] = [];
  for (let i = 0; i < BEHIND; i++) { const who = w.who[i]!; if (who < 0) continue; const got = won && w.lit[i] === 1; all.push(h('div', `gotin${got ? '' : ' out'}`, h('span', 'round', svg(walkerFace(who))), h('b', '', WALKERS[who]!.name), ...(got && (road.first & (1 << who)) !== 0 ? [h('em', '', W.firstTime)] : []))); }
  return all.length ? [h('div', 'gothome', ...all)] : [];
}
