/** The words of the scale by the board (docs/NIGHTS.md, 10): pennyweights are what a chandler reckons wax in. */
import { HEAVY } from '../data/nights.ts';

const NUMBERS = ['Nothing', 'One pennyweight', 'Two pennyweights', 'Three pennyweights', 'Four pennyweights', 'Five pennyweights', 'Six pennyweights', 'Seven pennyweights', 'Eight pennyweights'] as const;
export const HEAVY_UI = {
  title: 'On the scale',
  /** By how many. */
  names: NUMBERS as readonly string[],
  none: 'A night as it comes. Put something on, and it is heavier and pays better.',
  more: 'One more on the scale', less: 'One off the scale',
  /** By how many are to be had: what it takes to be given the next. */
  shut: ['', 'Put out a candle with one on, and there is a second.', 'Put out a candle with two on, and there is a third.', 'Put out a candle with three on, and there is a fourth.', 'Put out a candle with four on, and there is a fifth.', 'Put out a candle with five on, and there is a sixth.', 'Put out a candle with six on, and there is a seventh.', 'Put out a candle with seven on, and there is an eighth.'] as readonly string[],
} as const;
const share = (n: number) => `${Math.round(n * 100)}%`;
const many = <V>(fn: (n: number) => V): readonly V[] => Array.from({ length: HEAVY.most + 1 }, (_, n) => fn(n));
const does = many((n) => {
  const more = HEAVY.remembered.filter((a) => n >= a).length;
  return `The dead: ${share(HEAVY.hp[n]!)} more health, ${share(HEAVY.damage[n]!)} harder${HEAVY.quicker[n] ? ', quicker' : ''}${more ? `, ${['', 'one', 'two', 'three', 'four'][more]} more well remembered` : ''}.`;
}), pays = many((n) => `For you: ${share(HEAVY.pennies * n)} more pennies, ${share(HEAVY.years * n)} more years, better finds.`);
/** What so many do to the dead, in one line, and what they pay. Made once: a page may ask from inside a frame. */
export const weighs = (n: number) => does[n]!;
export const weighsPay = (n: number) => pays[n]!;
