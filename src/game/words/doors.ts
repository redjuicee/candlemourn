/** The doors of the Round, over them as she comes near, and what is said the first time about those who are out there (docs/PLACES-5.md). House rules are in docs/LORE.md. */
/** Over a door of the Round as she comes near (systems/knock.ts), and what is said when somebody opens. */
export const DOOR_UI = {
  name: 'A Door',
  /** Not knocked at yet; knocked at once, before the lamp; and again. */
  ready: 'Knock, and somebody opens.', waits: 'They have only just sat down. Again, when the lamp burns.', done: 'Twice is neighbourly. Three times is a nuisance.',
  /** Said as the light falls out: before the lamp, after it. With somebody there to take a hat off, and with nobody. */
  opened: ['Somebody opens. Hats off, all of them.', 'Somebody opens, and says nothing about the hour.'],
  brick: 'Somebody opens. There is a hot brick in your hands.',
  /** By her health for as long as she has it. */
  hot: 'Hot brick',
} as const;
export const SNOW_HINTS = {
  neighbours: 'They hold on to each other. Hit the middle one hard.',
  coalman: 'Three swings, and the sack is empty. Then he is cold.',
  geese: 'They only go straight. Step to the side.',
  knock: 'knocks. In the light from a door they take their hats off.',
} as const;
