/** What is heard in the rooms that are only there on some nights (systems/extras.ts): of what the night has baked already, nothing of its own. */
import { Ev } from '../../core/events.ts';
import { Extra } from '../../game/data/extras.ts';
import type { Game } from '../../game/game.ts';
import { extras, RoomNews } from '../../game/systems/extras.ts';
import { Group, soundId as id, type Mixer } from '../mixer.ts';

const sigh = id('sigh'), blow = id('lob'), door = id('doorOpen'), chain = id('chain'), wood = id('wood'), slam = id('slam'), tap = id('hitWax'), bucket = id('bucketDrop'), drip = id('drip'), drink = id('drink'), burst = id('lanceBurst'), whole = id('dawnBurst'), coins = id('coins'), got = id('pickup'), hum = id('tuneHum'), bell = id('tuneBell');
const lever = id('lever'), sluice = id('sluice'), wet = id('hitWet'), slap = id('slapWet'), wave = id('waveCome'), sit = id('allSit'), ice = id('iceSing'), slip = id('snowSlip');

export function extraHeard(m: Mixer, g: Game, i: number): boolean {
  const ev = g.events; if (ev.type[i] !== Ev.Room) return false;
  const x = ev.x[i]!, z = ev.z[i]!, now = m.ctx.currentTime, kind = extras.kind[ev.b[i]!]!;
  switch (ev.c[i]) {
    case RoomNews.Warn: m.playAt(sigh, x, z, 0.8, 0.6, 0, Group.Warn); m.playAt(wood, x, z, 0.5, 1.5, now + 0.7); break;
    case RoomNews.Gust: m.playAt(blow, x, z, 1, 0.6, 0, Group.Warn); m.playAt(wood, x, z, 1, 0.9); break;
    case RoomNews.Mark: m.playAt(got, x, z, 0.8, 0.9 + 0.08 * ev.v[i]!); break;
    case RoomNews.Lands: m.playAt(slam, x, z); m.playAt(wood, x, z, 1, 0.8, now + 0.04); for (let k = 0; k < 5; k++) m.playAt(tap, x, z, 0.6, 0.9 + k * 0.1, now + 0.08 + k * 0.07); m.duck(0.5, 0.8); break;
    case RoomNews.Over: m.playAt(kind === Extra.Lock ? drip : wood, x, z, 0.7, 0.8); break;
    case RoomNews.Done: switch (kind) {
      case Extra.Infirmary: m.playAt(wood, x, z); m.playAt(door, x, z, 0.6, 1.3); break;
      case Extra.Loft: m.playAt(chain, x, z, 1, 1.4); break;
      case Extra.Eels: m.playAt(bucket, x, z); m.playAt(wet, x, z, 1, 0.8, now + 0.08); m.playAt(slap, x, z, 1, 1, now + 0.2); m.playAt(slap, x, z, 0.8, 1.2, now + 0.42); break;
      case Extra.Lock: m.playAt(lever, x, z); m.playAt(sluice, x, z, 1, 1, now + 0.1); m.playAt(wave, x, z, 1, 1, now + 0.1); m.duck(0.4, 1.8); break;
      case Extra.Chaff: m.playAt(burst, x, z, 0.8, 1, now + 0.3); m.playAt(whole, x, z, 0.8, 0.8, now + 0.45); break;
      case Extra.Well: m.playAt(chain, x, z, 0.8, 1.1); m.playAt(bucket, x, z, 0.8, 1, now + 0.3); m.playAt(drink, x, z, 1, 1, now + 0.5); break;
      case Extra.Maps: m.playAt(coins, x, z); m.playAt(bell, x, z, 1, 1, now + 0.2); break;
      case Extra.Music: m.playAt(hum, x, z); m.playAt(hum, x, z, 0.8, 1.5, now + 0.05); m.playAt(hum, x, z, 0.7, 0.75, now + 1.1); if (ev.v[i]! > 0) m.playAt(sit, x, z, 0.8, 1, now + 0.35); m.duck(0.4, 3); break;
      case Extra.Font: m.playAt(ice, x, z); m.playAt(tap, x, z, 1, 1.5); m.playAt(drip, x, z, 0.8, 1, now + 0.5); m.playAt(drink, x, z, 0.8, 1, now + 0.7); break;
      case Extra.Logs: m.playAt(wood, x, z); for (let k = 0; k < 7; k++) m.playAt(wood, x + ev.dx[i]! * k, z + ev.dz[i]! * k, 1, 0.6 + 0.07 * ((k * 3) % 5), now + 0.15 + k * 0.13); m.playAt(slip, x, z, 1, 0.8, now + 0.2); break;
    }
  }
  return true;
}
