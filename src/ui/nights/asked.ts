/** What is said when somebody who was asked after is met, goes, comes back, and is found (Ev.Asked, systems/asked.ts). */
import { AskedNews, tonightsOne } from '../../game/systems/asked.ts';
import { ASKED_UI as W } from '../../game/words/asked.ts';

interface Notices { say(title: string, text: string, kind: 'aside' | 'kindly'): void }
/** `first`: 1 when they have left her their own thing. Only when it happens, never in the loop. */
export function tellAsked(to: Notices, name: string, what: number, first: number) {
  if (what === AskedNews.Found) { const { gift } = tonightsOne; to.say(W.found.replace('~', name), first === 1 && gift ? `${gift.name}. ${gift.effectText}` : '', 'kindly'); return; } // alloc-ok: once a night
  to.say('', what === AskedNews.Met ? W.met.replace('~', name) : what === AskedNews.Back ? W.back.replace('~', name) : what === AskedNews.On ? W.on.replace('~', name) : what === AskedNews.Took ? W.took : W.gave, 'aside'); // alloc-ok: a few times a night
}
