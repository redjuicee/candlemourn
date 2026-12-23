/** The last evening (game/supper.ts says when, ui/story/supper.ts shows it): once, at the long table, with a chair for each of the four who kept a light. At most 70 characters. No imports. */
export const SUPPER = {
  title: 'Supper',
  /** `by`: who says it, or what is noticed. Each of the four has one line, and each of them speaks of another chair. */
  lines: [
    { by: 'noticed', line: 'The long table has been laid. There are nine places.' },
    { by: 'noticed', line: 'Nobody is on four of the chairs. Nobody has moved them back, either.' },
    { by: 'maud', line: 'I have poured his. He always let it go cold, and drank it anyway.' },
    { by: 'bess', line: "That is the boy's hat. I have taken it in, and let it out again." },
    { by: 'ida', line: "There's a plate over his. He may be late. I always lay for late." },
    { by: 'tobit', line: "I know that bell. I couldn't tell you how. I've washed my ears." },
    { by: 'noticed', line: 'She is still on her feet, with something in her hand. She always is.' },
  ],
  /** Said by whoever is out, if the sixth evening has been told; and what is noticed where it has not. */
  hers: 'Ida.', else: "Somebody pulls out the last chair, and it isn't for you.",
  after: [
    { by: 'noticed', line: 'She sits down.' },
    { by: 'noticed', line: 'Your lantern is on the table. Tonight it is only to eat by.' },
  ],
  who: { ida: 'Ida', idaBefore: 'Somebody, sitting up', bess: 'Bess Harrow', tobit: 'Tobit Fenn', maud: 'Sister Maud' },
  toNames: 'Read them out', names: 'Finished, by name', none: 'Nobody has told you a name yet. They will.', bed: 'Go up to bed',
  seen: 'A long table in a kitchen, at night. Four people sit at it, and four chairs are empty.', again: 'Supper, again',
} as const;
