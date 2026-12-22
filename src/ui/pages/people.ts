/** Who they are and what they say. The words come from game/text.ts as soon as it has them. */
import type { Game } from '../../game/game.ts';
export type Moment = 'greet' | 'bought' | 'sold' | 'soldDear' | 'poor' | 'full' | 'back' | 'coat' | 'changed';
export const NAMES = ['', 'Ida', 'Bess Harrow', 'Tobit Fenn', 'Sister Maud'] as const;
const LINES: Partial<Record<Moment, readonly string[]>>[] = [{},
  { greet: ['There you are. Sit down, it is still hot.'] },
  { greet: ['They fit anybody who stands still.'], bought: ['Stand up straight. There.'], sold: ['I can get two hoods out of that.'], soldDear: ['You are sure? Somebody loved this.'], poor: ['Not for that, love. I have thread to buy.'], full: ['Where would you put it?'], back: ['I had not started unpicking it.'] },
  { greet: ['Have we met? I know the ring.'], bought: ['A fair price. I would remember if it were not.'], sold: ['I never forget a thing. This one, twice.'], soldDear: ['Oh. I will not ask.'], poor: ['Pennies, I said. More of them.'], full: ['Your bag is full. I can see it from here.'], back: ['I had only just dusted it.'] },
  { greet: ['Mind your sleeves. It is hot.'], coat: ['Slowly in, slowly out. That is all it ever was.'], changed: ['Well. It wanted to be something else.'], poor: ['Wax is not free. It used to be, and look.'] },
];
let turn = 0;
export function says(_g: Game, who: number, m: Moment): string { const l = LINES[who]?.[m]; return l?.length ? l[turn++ % l.length]! : ''; }
/** Ida's evenings: a few lines each, by night. */
export const EVENINGS: readonly (readonly string[])[] = [
  ['You are late. I kept the kettle on.', 'I used to sit up for you when you were small. You would come in with half the hill on your boots.', 'Nobody has asked me to stop.'],
];
/** What she has to say tonight, or null when it has been said. */
export function evening(g: Game): readonly string[] | null {
  const { told, night } = g.home;
  return told < night ? EVENINGS[told] ?? null : null;
}
