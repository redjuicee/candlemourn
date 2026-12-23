/** The Long Way Home, heard. Everybody whose light burns hums one line of the same small round, a bar after the one before: with five of them it is whole. Recipes: longway.sounds.ts. */
import { BEHIND } from '../../game/data/longway.ts';
import type { Game } from '../../game/game.ts';
import { road, RoadNews as News, Stage } from '../../game/jobs/longway.ts';
import { Group, soundId as id, type Mixer } from '../mixer.ts';
import { HUM_HIGH, HUM_LOW } from './longway.sounds.ts';

const low = id('walkHumLow'), high = id('walkHumHigh'), foot = id('walkFoot'), post = id('postCreaks'), joins = id('walkJoins'), out = id('walkOut'), again = id('walkAgain'), ducks = id('walkDucks'), sits = id('benchSits'), sells = id('cartSells'), gust = id('gustComes'), gone = id('gustGoes'), door = id('doorHome');
const OVER = [id('barrelRolls'), id('sheepPass'), id('tideWashes')];
/** Five lines over the same four chords, eight notes each, 0 a rest. Any of them goes with any other. */
export const ROUND: readonly (readonly number[])[] = [
  [62, 66, 67, 59, 57, 61, 62, 0], [69, 69, 71, 67, 64, 69, 66, 0], [66, 62, 62, 67, 61, 64, 69, 0], [50, 0, 55, 0, 57, 0, 50, 0], [57, 62, 59, 62, 64, 61, 57, 0],
];
/** Seconds a note takes; how loud they hum when nothing is the matter. */
const BEAT = 0.56, SOFT = 0.62;
const s = { beat: 0, n: -1, soft: 0, step: 0, who: 0 };

/** Ev.Job of that road. */
export function longwayHeard(m: Mixer, g: Game, i: number): boolean {
  const e = g.events, c = e.c[i]!, b = e.b[i]!, x = e.x[i]!, z = e.z[i]!;
  switch (c) {
    case News.Joined: m.playAt(joins, x, z); m.duck(0.55, 1); return true;
    case News.WentOut: m.playAt(out, x, z, 1); m.duck(0.4, 1.4); return true;
    case News.LitAgain: m.playAt(again, x, z); return true;
    case News.Ducked: m.playAt(ducks, x, z); return true;
    case News.Wants: m.playAt(ducks, road.walkers.x[e.v[i]!]!, road.walkers.z[e.v[i]!]!, 1, 0.8, 0, Group.Warn); return true;
    case News.Gate: m.playAt(post, x, z); return true;
    case News.Rested: m.play(sits, 1); return true;
    case News.Bought: m.play(sells, 1); return true;
    case News.Pennies: m.play(sells, 0.55, 1.12); return true;
    case News.GotUp: m.play(joins, 1, 0.94); m.duck(0.3, 1.8); return true;
    case News.Crosses: m.playAt(OVER[Math.min(OVER.length - 1, Math.max(0, road.across.kind))]!, x + e.dx[i]! * 5, z + e.dz[i]! * 5, 1, 1, Math.max(0, e.w[i]! - 0.35), Group.Warn); return true;
    case News.Gust: if (b === 0) { m.play(gust, 1, 1, 0, 18000, 0, Group.Warn); m.heed(2.2); } else m.play(gone, 1); return true;
    case News.Door: m.playAt(door, x, z); return true;
    default: return c >= News.NextStretch;
  }
}
/** What they do without being asked: feet, and the hum, which stops for a fight and for a bad wind. */
export function longwayRoom(m: Mixer, g: Game, dt: number) {
  if (!road.on) return;
  const w = road.walkers, calm = !g.ps.dead && road.stage !== Stage.Fight && road.stage !== Stage.Arrive; s.soft += ((calm ? SOFT : 0) - s.soft) * Math.min(1, dt * (calm ? 0.9 : 4));
  let going = 0; for (let i = 0; i < BEHIND; i++) if (w.who[i]! >= 0 && w.lit[i] && !w.home[i] && w.pace[i]! > 0.8) going++;
  if (going > 0 && (s.step -= dt * going) <= 0) { s.step = 0.3 * (0.75 + 0.5 * Math.abs(Math.sin(g.time * 9.1))); for (let k = 0; k < BEHIND; k++) { s.who = (s.who + 1) % BEHIND; const i = s.who; if (w.who[i]! >= 0 && w.lit[i] && !w.home[i] && w.pace[i]! > 0.8) { m.playAt(foot, w.x[i]!, w.z[i]!, 0.9, 0.86 + 0.045 * ((w.who[i]! * 5) % 7)); break; } } }
  if ((s.beat -= dt) > 0) return;
  s.beat = Math.max(0, s.beat + BEAT); s.n = (s.n + 1) % (ROUND.length * 8); if (s.soft < 0.06) return;
  // One bar later for each: the first begins, the fifth brings the bass in.
  const note = s.n % 8, bar = s.n >> 3;
  for (let i = 0; i < BEHIND; i++) { if (w.who[i]! < 0 || !w.lit[i] || w.home[i]) continue; const n = ROUND[(bar + ROUND.length - i) % ROUND.length]![note]!; if (n > 0) m.playAt(n >= 60 ? high : low, w.x[i]!, w.z[i]!, s.soft * (note % 2 ? 0.8 : 1), Math.pow(2, (n - (n >= 60 ? HUM_HIGH : HUM_LOW)) / 12)); }
}
