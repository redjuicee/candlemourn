/** Whoever comes along, heard: a little quieter than her own, and with nothing that is not baked for everybody. */
import { Ev } from '../../core/events.ts';
import { CompanyNews as News } from '../../game/data/company.ts';
import { ClassId } from '../../game/ids.ts';
import type { Game } from '../../game/game.ts';
import { soundId as id, type Mixer } from '../mixer.ts';

const swing = id('swing'), heavy = id('swingHeavy'), coins = id('coins'), sits = id('hisLies'), up = id('pickup'), step = id('step');
/** By ClassId: the first thing they do and the second. */
const ONE = [swing, heavy, swing, id('pin'), swing, swing] as const, TWO = [id('lanceCast'), id('bellHit'), id('stoneAbove'), id('spit'), id('clod'), id('drink')] as const;
/** The third things, by ClassId; and what is heard when both strike the same one. */
const THREE = [id('drink'), id('bellHit'), id('clod'), id('pin'), id('step'), id('drink')] as const, both = id('stoneAbove');
/** True when the event was one of theirs. */
export function companyHeard(m: Mixer, g: Game, i: number): boolean {
  const ev = g.events;
  if (ev.type[i] !== Ev.Company) return false;
  const x = ev.x[i]!, z = ev.z[i]!, c = ev.w[i]! | 0;
  switch (ev.c[i]) {
    case News.Together: m.playAt(both, x, z, 0.5, 1.5); m.playAt(heavy, x, z, 0.6, 1.25); break;
    case News.Heard: m.play(up, 0.6); break;
    case News.Does: if (ev.b[i] === 2) m.playAt(THREE[c]!, x, z, c === ClassId.Ringer ? 1 : 0.7); else if (ev.b[i] === 1) m.playAt(TWO[c]!, x, z, 0.6); else m.playAt(ONE[c]!, x, z, c === ClassId.Teller ? 0.35 : 0.55, 0.92); break;
    case News.Down: m.playAt(sits, x, z); break;
    case News.Up: m.playAt(up, x, z, 0.8); break;
    case News.Comes: m.playAt(step, x, z, 0.7); break;
    case News.Agreed: m.play(coins, 1); break;
  }
  return true;
}
