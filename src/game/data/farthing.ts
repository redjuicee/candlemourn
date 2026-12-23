/** Farthing, once he is hers (systems/farthing.ts): how he goes along, what he learns and when. */
export const FARTHING = {
  radius: 0.28, mass: 1.5,
  /** Metres a second, and how fast his legs go at rate 1 (tools/art/lib/school_clips.py). */
  run: 7.6, walk: 1.9, legsWalk: 1.41, legsRun: 6.64, legsCarry: 5.09,
  /** Where he goes: this far behind her and a little to one side. Farther off than `lost`, or for `stuck` seconds nowhere, he comes out of the dark beside her. */
  behind: 1.75, side: 2.45, lost: 17, stuck: 1.6, come: 0.35,
  /** She has stood for so long: he sits; for so long: he lies down. */
  sits: 1.1, lies: 16,
  /** One of the dead awake this near to her is a fight, and none this near to her is peace. */
  fight: 9.5, peace: 8,
  /** In a fight he stays this far behind her. The first bark comes after `first` seconds, then one every so many; whoever is barked at looks at him for so long, or until something hits it. */
  back: 2.6, first: 2.5, every: 12, looks: 2, hears: 9,
  /** Hit by somebody big he lies there for so long, gets up when she comes this near, and by himself after `alone`. Not again for `spared` seconds. */
  down: 10, near: 4.5, alone: 26, spared: 6,
  /** What he goes and gets: farther from her than `far`, no farther than `reach`, once it has lain `lain` seconds. He gives up after `gives` seconds. */
  far: 5.5, reach: 24, lain: 2.5, gives: 11, brings: 1.35, between: 3,
  /** One in so many of the finished drops a penny that rolls, for so many pennies; at most so many in a night. */
  rolls: 0.09, worth: 3, most: 14,
  /** He points at what she may have missed, this far from her, for so long, and then not for a while. */
  nose: 15, points: 3.4, rest: 13, ahead: 2.3,
  /** Petting: from how near, how long, how near the pointer has to be to him. What it mends, once in every hall. */
  pet: 3.4, pets: 3, rolled: 3.2, meant: 0.75, mends: 3,
  /** Warm: this share of her health a second while both sit, up to this share. */
  warms: 0.008, warm: 0.6, still: 2.5,
  /** A jar: pennies, and more on later nights. A letter instead, this often, while there are any. */
  jar: 30, jarMore: 5, letter: 0.4, digs: 2.2,
  /** Well-remembered ones are smelt from this far. */
  warns: 19,
  scarf: 200,
} as const;
/** The six things he learns, one after another: nights out, things fetched, times petted, all three. */
export const LEARNS: readonly (readonly [nights: number, fetched: number, petted: number])[] = [[1, 6, 2], [3, 18, 5], [5, 34, 8], [8, 55, 12], [12, 80, 16], [16, 110, 20]];
export const Learn = { kept: 0, two: 1, digs: 2, warms: 3, warns: 4, scarf: 5 } as const;
/** His numbers in the register. stays: 1 when he is to stay at home. scarf: which he has on (1 to 3), scarves: a bit for each that is his. night, dug: the last night that was counted, and the last he dug on (stampOf in almanack.ts). met: she has been told. */
export const DOG = { nights: 'dog.nights', fetched: 'dog.fetched', petted: 'dog.petted', learned: 'dog.learned', stays: 'dog.stays', scarf: 'dog.scarf', scarves: 'dog.scarves', night: 'dog.night', dug: 'dog.dug', met: 'dog.met' } as const;
/** What `g.commands.dog` may be asked. */
export const DogAsk = { Pet: 1, Bowl: 2, /** and 1 to 3 more */ Scarf: 3, Bare: 7 } as const;
/** Ev.Farthing, c. */
export const DogNews = {
  /** He is there, out of the dark (v 1), or by the door (v 0). */ Comes: 0, /** b: at whom */ Barks: 1, Down: 2, Up: 3,
  /** b: the thing in his mouth, or -1 for a penny */ Takes: 4, /** v: pennies, 0 for a thing */ Brings: 5, /** v: Nose */ Points: 6, /** v: what it mended */ Petted: 7, Shakes: 8, /** v: which (1 to 6) */ Learned: 9,
  /** v: pennies, or 0 for a letter */ Digs: 10, /** b: who it is */ Warns: 11, /** v: 1 he stays, 0 he comes along */ Bowl: 12, Scarf: 13, Plays: 14, /** The first evening */ Home: 15, Rolls: 16, /** A paw into the ground */ Dig: 17,
} as const;
/** What he has his nose on. */
export const Nose = { Sleeper: 0, Thing: 1, Happening: 2, Chest: 3, Remembered: 4 } as const;
/** In the Late House, metres from the hearth: where he lies, which way, and his bowl. */
export const HIS = { x: 1.62, z: 1.75, rot: -2.2, bowlX: 2.3, bowlZ: 0.92 } as const;
/** Doorway.index of his bowl. */
export const BOWL = 8;
