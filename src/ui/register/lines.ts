/**
 * What the register says while the night goes on. A first evening can finish a dozen deeds, five of them in the same minute: they are
 * gathered, wait until nobody is being fought, and are said as one line. Can be turned off (settings.deedLines); the register has them all.
 */
import { DEEDS, type Deed } from '../../game/data/deeds.ts';
import { DEEDS_TEXT } from '../../game/words/deeds.ts';
import { KINDNESSES } from '../../game/words/nights.ts';
import { DEED_SAID as S } from '../../game/words/register.ts';
import { settings } from '../settings.ts';

/** Seconds of quiet after the last one before anything is said, and how long the first may be kept waiting in a fight that never ends. */
const QUIET = 2.5, LONGEST = 45, NAMED = 2;
const n = (s: string, k: number) => s.replace('#', String(k));

/** Head and line for these deeds, finished close together. */
export function deedLine(done: readonly Deed[]): [head: string, under: string] {
  const one = done.length === 1 ? done[0]! : null;
  let pennies = 0, points = 0, things = 0; const opens: string[] = [];
  for (const { pay } of done) if (typeof pay === 'number') pennies += pay; else if (pay === 'point') points++; else if (pay === 'thing') things++; else opens.push(KINDNESSES[pay.opens].name);
  const name = (d: Deed) => DEEDS_TEXT[d.row.id]!.name;
  if (one) return [name(one), pennies ? n(S.pennies, pennies) : points ? S.point : things ? S.thing : S.opens.replace('~', opens[0]!)];
  const said = done.slice(0, done.length === NAMED + 1 ? NAMED + 1 : NAMED).map(name), more = done.length - said.length;
  return [n(S.many, done.length), [`${said.join('. ')}${more > 0 ? `, ${n(S.more, more)}` : ''}.`, ...(pennies ? [n(S.sum, pennies)] : []), ...(points ? [n(S.points[Math.min(2, points)]!, points)] : []), ...(things ? [S.things] : []), ...(opens.length === 1 ? [S.leaves.replace('~', opens[0]!)] : [])].join(' ')];
}

export class DeedLines {
  private readonly waiting: Deed[] = []; private quiet = 0; private age = 0;
  put(i: number) { const d = DEEDS[i]; if (!d || !settings.deedLines) return; if (this.waiting.length === 0) this.age = 0; this.waiting.push(d); this.quiet = QUIET; }
  /** `hush`: there is a fight, or something else is being said. */
  frame(dt: number, hush: boolean, notices: { say(head: string, under: string, cls: string): void }) {
    if (this.waiting.length === 0) return;
    this.age += dt;
    if (hush && this.age < LONGEST) { this.quiet = Math.max(this.quiet, 1); return; }
    if ((this.quiet -= dt) > 0) return;
    const [head, under] = deedLine(this.waiting); // alloc-ok: a few times in a night
    notices.say(head, under, 'inbook'); this.waiting.length = 0;
  }
  clear() { this.waiting.length = 0; this.quiet = this.age = 0; }
}
