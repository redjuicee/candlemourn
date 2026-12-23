/**
 * What two of the plainest of the dead take up once somebody has been out often enough: from the `from`th night on (docs/NIGHTS.md, 12). A habit, and nothing else: no more health, no harder blows
 * and nobody quicker. It takes the place of something they did before, one of them does it at a time, and it is on the floor longer than anything else a small one does.
 */
export const HABITS = {
  /** Shut until somebody has looked at them: then true. ?habits opens them for pictures and for trying out. */
  open: false as boolean,
  from: 8,
  /**
   * The broad one with the yoke swings right round with it, and the buckets go round on their chains: from `inner` to `outer` metres off. Under the yoke, close to him, it is dry; so go to him, or go.
   * It takes the place of `share` of his lunges. He turns once in the last `spin` seconds before it lands, is dizzy for `dizzy` after it, and nobody swings within `apart` seconds of another.
   */
  yoke: { share: 0.6, inner: 1.6, outer: 3.3, from: 1, to: 2.9, warn: 1.05, contact: 0.5, spin: 0.38, dizzy: 1.3, damage: 11, push: 5, apart: 2.2 },
  /**
   * One of the Drowned who has to wait his turn no longer only stands there: he bends over and lets the river out of his coat, through whoever is in the way. A long narrow one, from the second row.
   * `near` to `far` metres off; `every` seconds, least and most, for each of them, and `apart` between two of them, whoever they are.
   */
  wring: { near: 2, far: 4.8, reach: 6, half: 0.6, warn: 1.1, contact: 0.5, recover: 0.8, damage: 9, push: 7, every0: 6, every1: 11, apart: 1.9 },
};
