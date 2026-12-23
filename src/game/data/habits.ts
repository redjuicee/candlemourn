/**
 * What some of the plainest of the dead take up once somebody has been out often enough, one in each place: from the `from`th night on (docs/NIGHTS.md, 11). A habit, and nothing else: no more health, no harder blows
 * and nobody quicker. It takes the place of something they did before, one of them does it at a time, and it is on the floor longer than anything else a small one does.
 */
export const HABITS = {
  /** Shut until somebody has looked at them: then true. ?habits opens them for pictures and for trying out. */
  open: true as boolean,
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
  /**
   * The Field: a Gleaner has a whole apronful, and throws it at whoever runs. It comes down all round where she stood, from `inner` to `outer` metres off, and where she stood is dry: so stand still, or be gone.
   * `share` of the clods of whoever is `from` to `to` metres off, `clods` of them in the air, `warn` seconds from the first sign until they are down, `apart` between two of them.
   */
  apron: { share: 0.45, from: 3.4, to: 7.5, inner: 0.95, outer: 2.6, warn: 1.15, throwAt: 0.55, recover: 0.6, damage: 9, push: 1, clods: 7, apart: 4.5 },
  /**
   * The School: two Slates have a skipping rope. One runs round her with its end of it when she looks elsewhere, for `runs` seconds at most and `round` metres off, and the other waits; and once she is between them they pull, whether she looks or not. A long thin one from the one to the other: step off it, or strike either of
   * them, and both let go. Whoever is on it trips: `slow` of her speed for `slowFor`. `near` to `far` metres off, each of them, and at most `long` from the one to the other; `opposite`: how far round her, as a cosine, and `by`: how near it has to go by her.
   */
  rope: { near: 0.9, far: 6, long: 7.5, runs: 4.5, round: 2.4, opposite: -0.8, by: 0.65, half: 0.42, warn: 1.15, contact: 0.45, recover: 0.9, damage: 8, push: 0, slow: 0.55, slowFor: 0.9, apart: 6, every0: 3, every1: 6 },
  /**
   * The Round: a full row of Neighbours remembers its manners. The middle one makes way, and the two others sweep their own side: wider and further than any sweep of theirs, and nothing at all in the middle, where it is worst at
   * other times. `gap` is half as wide as what stays free, `wide` half as wide as the whole of it. It takes the place of `share` of the sweeps, and they are longer about getting up again.
   */
  after: { share: 0.5, gap: 0.72, wide: 2.55, reach: 3.3, warn: 1.25, recover: 1.1, damage: 20, push: 6 },
};
