/**
 * What the twelve who are asked after sound like (data/asked.ts, in that order): a few notes now and then while one of them is about and has not
 * seen her, to be found by, and others once they have been found. One soft note of each instrument is baked, and played higher or lower.
 */
import { Brain, Corpse, Transform } from '../../game/components.ts';
import { S } from '../../game/enemies/mind.ts';
import type { Game } from '../../game/game.ts';
import { tonightsOne as A } from '../../game/systems/asked.ts';
import { soundId as id, type Mixer } from '../mixer.ts';

/** Notes in half steps from the instrument's own (A), and how many beats each lasts. */
interface Tune { readonly on: number; readonly beat: number; readonly near: readonly number[]; readonly nearFor: readonly number[]; readonly found: readonly number[]; readonly foundFor: readonly number[] }
const Box = 0, Hum = 1, Pluck = 2, Bell = 3;
const VOICE = [id('tuneBox'), id('tuneHum'), id('tuneString'), id('tuneBell')] as const;
const t = (on: number, beat: number, near: readonly number[], nearFor: readonly number[], found: readonly number[], foundFor: readonly number[]): Tune => ({ on, beat, near, nearFor, found, foundFor });
export const TUNES: readonly Tune[] = [
  /* Winnie, there and back again. */ t(Box, 0.2, [0, 4, 7, 4, 0], [1, 1, 2, 1, 1], [0, 4, 7, 12], [1, 1, 1, 3]),
  /* Brother Crispin: good night, good night. */ t(Bell, 0.5, [7, 4, 0], [1, 1, 2], [7, 4, 2, 0], [1, 1, 1, 3]),
  /* Miriam, running after somebody. */ t(Pluck, 0.15, [0, 2, 4, 7, 9], [1, 1, 1, 1, 2], [9, 7, 4, 7, 12], [1, 1, 1, 1, 4]),
  /* Edwin, who does not stay for the last note. */ t(Hum, 0.32, [0, 5, 4, 7], [1, 1, 1, 1], [7, 4, 5, 0], [1, 1, 1, 3]),
  /* Peg: up, and out, and down over all of it. */ t(Pluck, 0.22, [0, 7, 14, 9], [1, 1, 2, 2], [14, 9, 7, 0], [1, 1, 1, 3]),
  /* Silas, who stands where he stands. */ t(Bell, 0.42, [-5, -5, 0], [1, 1, 2], [-5, 0, 4], [1, 1, 3]),
  /* Ada is the one who hums. */ t(Hum, 0.34, [4, 5, 7, 5, 4], [1, 1, 2, 1, 2], [7, 5, 4, 2, 0], [1, 1, 1, 1, 3]),
  /* Gabriel, calling across a field. */ t(Hum, 0.45, [0, 9, 7], [1, 2, 2], [0, 9, 7, 12], [1, 1, 1, 3]),
  /* Luke: every other row, and then the rows between. */ t(Pluck, 0.24, [0, 4, 7, 2, 5], [1, 1, 2, 1, 2], [0, 2, 4, 5, 7], [1, 1, 1, 1, 3]),
  /* Constance: in, in, and out. */ t(Bell, 0.26, [12, 12, 7], [1, 1, 2], [7, 7, 12, 16], [1, 1, 1, 3]),
  /* Toby, who stops just short of the end. */ t(Box, 0.24, [0, 2, 4, 7, 11], [1, 1, 1, 1, 1], [7, 11, 12], [1, 1, 4]),
  /* Grace takes four, and gives four back. */ t(Box, 0.28, [9, 5, 2, 0], [1, 1, 1, 2], [0, 2, 5, 9, 12], [1, 1, 1, 1, 3]),
  /* Eunice, arm in arm: two and two. */ t(Hum, 0.36, [0, 4, 0, 5], [1, 1, 1, 2], [0, 4, 5, 9], [1, 1, 1, 3]),
  /* Jonas goes from one to the next, and there is always a next. */ t(Bell, 0.3, [0, 4, 9, 14], [1, 1, 1, 2], [14, 9, 4, 12], [1, 1, 1, 3]),
  /* Binns, one step at a time, with a sack on his back. */ t(Pluck, 0.4, [-5, -3, 0], [1, 1, 2], [-5, 0, 2, 4], [1, 1, 1, 3]),
];
/** From `from` metres on they are heard, every `every` seconds; after they are found the answer comes `after` a moment. */
export const HUM = { from: 19, every: 7.5, after: 1.3, near: 2.2, found: 0.9 } as const;
const RATE = Float64Array.from({ length: 48 }, (_, n) => 2 ** ((n - 24) / 12)), rate = (n: number) => RATE[n + 24]!;

export class AskedTunes {
  private next = 0;
  begin() { this.next = 0; }
  frame(m: Mixer, g: Game) {
    const e = A.e === 0 || A.over ? -1 : g.world.deref(A.e), p = g.player, now = m.ctx.currentTime;
    if (e < 0 || p < 0 || now < this.next || g.ps.dead || g.home.inside || g.level.state !== 'playing' || g.world.has(e, Corpse) || !g.world.has(e, Brain) || Brain.state[e]! >= S.Alert) return;
    const x = Transform.x[e]!, z = Transform.z[e]!, dx = x - Transform.x[p]!, dz = z - Transform.z[p]!;
    if (dx * dx + dz * dz > HUM.from * HUM.from) return;
    this.next = now + HUM.every;
    const T = TUNES[A.who]!; let at = now + 0.05;
    for (let k = 0; k < T.near.length; k++) { m.playAt(VOICE[T.on]!, x, z, HUM.near, rate(T.near[k]!), at); at += T.nearFor[k]! * T.beat; }
  }
  /** Found: not from anywhere, for they are not there any more. */
  found(m: Mixer, who: number) {
    const T = TUNES[who]; if (!T) return;
    let at = m.ctx.currentTime + HUM.after;
    for (let k = 0; k < T.found.length; k++) {
      m.play(VOICE[T.on]!, HUM.found, rate(T.found[k]!), 0, 18000, at);
      if (k === T.found.length - 1) m.play(VOICE[T.on]!, HUM.found * 0.7, rate(T.found[k]! - 5), 0, 18000, at + 0.07);
      at += T.foundFor[k]! * T.beat * 1.3;
    }
    m.duck(0.35, at - m.ctx.currentTime + 0.4);
  }
}
