/**
 * What the interface has asked of the game and the next step has yet to do: one short queue, done in the order it was asked.
 * Whoever owns a request says how it is done (`answers`); systems/loot.ts empties the queue once a step.
 *
 * A place in a list is only a hint: lists close up when something leaves them, so a second press would hit the next thing.
 * With the `uid` of the thing that was meant, that thing is looked for, and if it is not there any more nothing happens.
 */
import { Ev } from '../core/events.ts';
import type { Game, Item } from './game.ts';
import { UiSound } from './ids.ts';

export const Ask = { TakeOff: 1, Buy: 2, BuyBack: 3, Sell: 4, SellPlain: 5, Strengthen: 6, Change: 7, StashPut: 8, StashTake: 9, Sort: 10, Heard: 11, Equip: 12, Drop: 13, Learn: 14, Forget: 15, Said: 16, Way: 17, Tie: 18, BuyBackAll: 19, Mend: 20, SaveFor: 21 } as const;
/** An answer is the sound it makes, or one of these: it can't be done; the thing or the price is not what was meant, so nothing was asked; done without a sound. */
export const REFUSED = -1, STALE = -2, SILENT = -3;
/** a, b, c: numbers whose meaning belongs to the request. uid: the thing meant, 0 when nobody said. price: the one that was seen, -1 when nobody said. */
export type Answer = (g: Game, what: number, a: number, b: number, c: number, uid: number, price: number) => number;

/** More than this in one step are not heard. */
const WAITING = 32, EACH = 6, queue = new Float64Array(WAITING * EACH), by: (Answer | null)[] = new Array<Answer | null>(24).fill(null);
let waiting = 0;

export function ask(what: number, a = 0, b = 0, c = 0, uid = 0, price = -1) {
  if (waiting >= WAITING) return;
  const at = waiting++ * EACH;
  queue[at] = what; queue[at + 1] = a; queue[at + 2] = b; queue[at + 3] = c; queue[at + 4] = uid; queue[at + 5] = price;
}
export function answers(answer: Answer, ...what: number[]) { for (const w of what) by[w] = answer; }
/** A new game: nobody has asked for anything, and nobody answers yet. */
export function forgetAsked() { waiting = 0; by.fill(null); }

export function answerAll(g: Game) {
  if (waiting === 0) return;
  for (let i = 0; i < waiting; i++) {
    const q = i * EACH, what = queue[q]!, answer = by[what];
    const got = g.ps.dead || !answer ? REFUSED : answer(g, what, queue[q + 1]!, queue[q + 2]!, queue[q + 3]!, queue[q + 4]!, queue[q + 5]!);
    if (got === STALE) continue;
    if (got !== REFUSED) g.ps.itemsVersion++;
    if (got !== SILENT) g.events.emit(Ev.Ui, -1, -1, got === REFUSED ? UiSound.Error : got);
  }
  waiting = 0;
}

/** Where in a list the thing is that was meant: at `i`, or, when its uid was given, wherever that one is now. -1 when it is not there. */
export function placeOf(list: readonly (Item | null)[], i: number, uid: number): number {
  const here = Number.isInteger(i) && i >= 0 && i < list.length ? list[i]! : null;
  if (uid === 0) return here ? i : -1;
  if (here && here.uid === uid) return i;
  for (let k = 0; k < list.length; k++) if (list[k]?.uid === uid) return k;
  return -1;
}
/** What to say about a thing that is not there: nothing if somebody meant a certain one, no if somebody pointed at an empty place. */
export const missing = (uid: number) => (uid === 0 ? REFUSED : STALE);
