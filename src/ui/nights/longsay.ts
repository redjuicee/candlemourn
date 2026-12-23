/** Who of them says what on the Long Way Home, and that nothing is said twice in one road. No page and no game in it: numbers in, a line out. */
import { CALLS, ON_THE_WAY, WALKERS } from '../../game/words/longway.ts';

export const Occasion = { Joins: 0, Other: 1, Own: 2, Bench: 3, Door: 4 } as const;
export type Occasion = (typeof Occasion)[keyof typeof Occasion];
const OF = ['joins', 'other', 'own', 'bench', 'door'] as const;
export class LongSay {
  private readonly used = new Uint8Array(WALKERS.length * OF.length); private way = 0; private calls = 0; private from = 0;
  /** A new road. */
  begin(seed: number) { this.used.fill(0); this.way = this.calls = 0; this.from = Math.abs(Math.floor(seed)); }
  /** Something `who` has not said yet tonight, or '' when they have said it all. */
  line(who: number, when: Occasion): string {
    const list = WALKERS[who]?.[OF[when]]; if (!list) return '';
    const at = who * OF.length + when, first = (this.from + who * 7 + when * 3) % list.length;
    for (let k = 0; k < list.length; k++) { const i = (first + k) % list.length; if ((this.used[at]! & (1 << i)) === 0) { this.used[at] = this.used[at]! | (1 << i); return list[i]!; } }
    return '';
  }
  /** Whether `who` still has something to say to that. */
  has(who: number, when: Occasion) { const list = WALKERS[who]?.[OF[when]]; return !!list && this.used[who * OF.length + when] !== (1 << list.length) - 1; }
  /** One of them wants her to look round, or ''. */
  call(): string { return this.calls < CALLS.length ? CALLS[(this.from + this.calls++) % CALLS.length]! : ''; }
  /** Something said by nobody in particular on the way, or ''. */
  going(): string {
    for (let k = 0; k < ON_THE_WAY.length; k++) { const i = (this.from * 5 + k * 5) % ON_THE_WAY.length; if ((this.way & (1 << i)) === 0) { this.way |= 1 << i; return ON_THE_WAY[i]!; } }
    return '';
  }
}
