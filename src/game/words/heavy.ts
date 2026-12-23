/** The words of the scale by the board (docs/NIGHTS.md, 10): pennyweights are what a chandler reckons wax in. */
import { HEAVY } from '../data/nights.ts';

const NUMBERS = ['Nothing', 'One pennyweight', 'Two pennyweights', 'Three pennyweights', 'Four pennyweights', 'Five pennyweights'] as const;
export const HEAVY_UI = {
  title: 'On the scale',
  /** By how many. */
  names: NUMBERS as readonly string[],
  none: 'A night as it comes. Put something on, and it is heavier and pays better.',
  more: 'One more on the scale', less: 'One off the scale',
  /** Said once by the board, to somebody who has put out two candles in a row and never gone out; and the button. By how many she would have on then. */
  invites: 'Two candles, and you never once went out. The scale has room.',
  putOn: ['', 'Put one on', 'Put the second on', 'Put the third on', 'Put the fourth on', 'Put the fifth on'] as readonly string[],
  /** On the last page: the most that was on when she put this candle out before. */
  most: 'Most on the scale here',
  /** Said over the stairs: somebody was finished who will be back, and is back. */
  notDone: 'Somebody has not said what they came to say.', back: 'They have thought of how to put it.',
  /** The first times one of the wounded turns and runs. */
  errand: 'That one is running for company. A good blow ends the errand.',
  /** On a cherished thing that was found with enough of them on. */
  found: 'Heavy: one coat ahead of its kind, for good.', heavy: 'heavy',
  /** By how many are to be had: what it takes to be given the next. */
  shut: ['', 'Put out a candle with one on, and there is a second.', 'Put out a candle with two on, and there is a third.', 'Put out a candle with three on, and there is a fourth.', 'Put out a candle with four on, and there is a fifth.'] as readonly string[],
} as const;
/** What each of them changes, one line each: whoever has three on has the first two as well. The first is nothing. Numbers in WEIGHT, data/nights.ts. */
export const DOES: readonly string[] = [
  '',
  'The dead come in threes, wake their neighbours, and one goes round behind you.',
  'One more in every hall, big or throwing, and somebody remembered twice over.',
  'The wounded run for company and bring it back. What burns on the floor burns longer.',
  'Whoever keeps the candle knows you already, and shows it. Lamps mend half.',
  'Somebody walks after you from hall to hall. Once is not enough for them.',
];
const share = (n: number) => `${Math.round(n * 100)}%`;
const many = <V>(fn: (n: number) => V): readonly V[] => Array.from({ length: HEAVY.most + 1 }, (_, n) => fn(n));
const all = many((n) => DOES.slice(1, n + 1).join(' ')), plain = many((n) => `${n > 1 ? 'The lighter ones still hold. The' : 'And the'} dead have ${share(HEAVY.hp[n]!)} more health and hit ${share(HEAVY.damage[n]!)} harder.`);
const pays = many((n) => `For you: ${share(HEAVY.pennies * n)} more pennies, ${share(HEAVY.years * n)} more years, better finds${n >= HEAVY.coat ? ', cherished ones a coat ahead' : ''}.`);
/** What so many do to the dead: every line, and the plain rest of it. Made once: a page may ask from inside a frame. */
export const weighs = (n: number) => all[n]!;
export const weighsPlain = (n: number) => plain[n]!;
/** And what they pay. */
export const weighsPay = (n: number) => pays[n]!;
