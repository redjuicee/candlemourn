/** The words of the scale by the board (docs/NIGHTS.md, 10): pennyweights are what a chandler reckons wax in. */
import { HEAVY } from '../data/nights.ts';

const NUMBERS = ['Nothing', 'One pennyweight', 'Two pennyweights', 'Three pennyweights', 'Four pennyweights', 'Five pennyweights'] as const;
export const HEAVY_UI = {
  title: 'On the scale',
  /** By how many. */
  names: NUMBERS as readonly string[],
  under: 'More wax, a longer night. They last longer, they hit harder, and you are paid by weight.',
  none: 'A night as it comes. Put something on, and it is heavier and pays better.',
  more: 'One more on the scale', less: 'One off the scale',
  /** By how many are to be had: what it takes to be given the next. */
  shut: ['', 'Put out a candle with one on, and there is a second.', 'Put out a candle with two on, and there is a third.', 'Put out a candle with three on, and there is a fourth.', 'Put out a candle with four on, and there is a fifth.'] as readonly string[],
} as const;
const share = (each: number, n: number) => `${Math.round(each * n * 100)}%`;
const reached = (at: readonly number[], n: number) => at.filter((a) => n >= a).length;
/** What so many do to the dead, in one line. */
export function weighs(n: number): string {
  const more = reached(HEAVY.remembered, n), quick = reached(HEAVY.quicker, n);
  return `The dead have ${share(HEAVY.hp, n)} more health and hit ${share(HEAVY.damage, n)} harder${more ? `, ${more === 1 ? 'one more is' : 'two more are'} well remembered` : ''}${quick ? ', and they are quicker' : ''}.`;
}
/** And what they pay. */
export const weighsPay = (n: number) => `${share(HEAVY.pennies, n)} more pennies, ${share(HEAVY.years, n)} more years in the trade, better finds.`;
