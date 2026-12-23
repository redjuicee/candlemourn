/** Farthing, heard. */
import { Ev } from '../../core/events.ts';
import { DogNews } from '../../game/data/farthing.ts';
import type { Game } from '../../game/game.ts';
import { soundId as id, type Mixer } from '../mixer.ts';

const bark = id('hisBark'), lean = id('hisLean'), shake = id('hisShake'), has = id('hisHas'), gives = id('hisGives'), lies = id('hisLies'), down = id('hisDown'), dig = id('hisDig'), growl = id('hisGrowl'), nose = id('hisNose'), jar = id('purse'), page = id('uiOpen'), learned = id('fonder'), come = id('cupboard');
export const hisPaw = id('hisPaw');
/** True when the event was one of his. */
export function dogHeard(m: Mixer, g: Game, i: number): boolean {
  const ev = g.events;
  if (ev.type[i] !== Ev.Farthing) return false;
  const x = ev.x[i]!, z = ev.z[i]!, v = ev.v[i]!;
  switch (ev.c[i]) {
    case DogNews.Barks: m.playAt(bark, x, z); if (v > 1) m.playAt(bark, x, z, 0.8, 1.12, m.ctx.currentTime + 0.5); break;
    case DogNews.Petted: m.playAt(lean, x, z); m.duck(0.6, 1.6); break;
    case DogNews.Shakes: m.playAt(shake, x, z); break;
    case DogNews.Takes: m.playAt(has, x, z); break;
    case DogNews.Brings: m.playAt(gives, x, z); break;
    case DogNews.Down: m.playAt(down, x, z); break;
    case DogNews.Up: case DogNews.Plays: m.playAt(gives, x, z, 0.8, 1.1); break;
    case DogNews.Dig: m.playAt(dig, x, z); break;
    case DogNews.Digs: m.playAt(v > 0 ? jar : page, x, z); m.playAt(gives, x, z, 0.8, 1.05, m.ctx.currentTime + 0.3); break;
    case DogNews.Warns: m.playAt(growl, x, z); m.duck(0.5, 1.6); break;
    case DogNews.Points: if (v !== 4) m.playAt(nose, x, z); break;
    case DogNews.Learned: m.play(learned, 1); m.playAt(gives, x, z, 1, 1, m.ctx.currentTime + 0.6); break;
    case DogNews.Bowl: if (v > 0) m.playAt(lies, x, z); else m.playAt(gives, x, z); break;
    case DogNews.Home: m.playAt(lies, x, z, 1, 1, m.ctx.currentTime + 1); break;
    case DogNews.Scarf: m.playAt(come, x, z, 0.7); break;
  }
  return true;
}
