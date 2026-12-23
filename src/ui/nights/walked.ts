/** The last page of the Long Way Home: who got there, each with their face, and what was seen from the gate. */
import { BEHIND } from '../../game/data/longway.ts';
import { road } from '../../game/jobs/road.ts';
import { ENDS, IDA_ROAD, LONGWAY_UI as W, NOT_THERE, nth, WALKERS } from '../../game/words/longway.ts';
import { h, svg } from '../dom.ts';
import { walkerFace } from './longmarks.ts';

export const endOf = (won: boolean): string => (won ? ENDS[Math.max(0, Math.min(ENDS.length - 1, road.home))]! : NOT_THERE);
/** Those behind her at the end, those whose light went out paler; and whoever had never been home before. */
export function gotHome(won: boolean): HTMLElement[] {
  const w = road.walkers, all: HTMLElement[] = [];
  for (let i = 0; i < BEHIND; i++) { const who = w.who[i]!; if (who < 0) continue; const got = won && w.lit[i] === 1; all.push(h('div', `gotin${got ? '' : ' out'}`, h('span', 'round', svg(walkerFace(who))), h('b', '', WALKERS[who]!.name), ...(got && (road.first & (1 << who)) !== 0 ? [h('em', '', W.firstTime)] : []))); }
  return all.length ? [h('div', 'gothome', ...all)] : [];
}
/** What Ida says of it on its paper: the first time, some other evening, and once all twelve have been walked up. */
export const idaAsks = (times: number, all: boolean): string => (all ? IDA_ROAD.all : times === 0 ? IDA_ROAD.first : IDA_ROAD.later[(times - 1) % IDA_ROAD.later.length]!);
/** Beyond the third round the road only gets longer: "the road, 5th time". */
/** "The road, 4th time", by the round `toJob` is given. */
export const roadName = (round: number): string => W.further.replace('#', nth(round)); // alloc-ok: the last page opens
export const furtherName = (round: string): string => (road.further > 0 ? W.further.replace('#', nth(3 + road.further)) : round); // alloc-ok: the last page opens
