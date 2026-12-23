/**
 * The Late House made better (data/house.ts): what each thing is called, what it is, what it gives, and what whoever has that corner says about
 * it on the evenings after, two lines for each step (game/remarks.ts, `mended.<id>`). At most 70 characters a line, no dashes. No imports but types.
 */
import type { MendId } from '../data/house.ts';

export interface MendStep { readonly name: string; readonly line: string; /** What it gives, for good. */ readonly gives: string }
export const MENDED: Readonly<Record<MendId, readonly MendStep[]>> = {
  kettle: [{ name: 'A new kettle', line: 'Copper, with a lid that fits.', gives: 'One more kindness to choose from by the first lamp of a night.' }],
  roof: [{ name: 'The roof mended', line: 'The bucket can go back to being a bucket.', gives: '5 more health.' }],
  table: [
    { name: 'A longer table', line: 'Two more boards, and benches to go with them.', gives: 'One more stub of candle in a sitting.' },
    { name: 'Chairs at both ends', line: 'With backs. Somebody asked for backs.', gives: '5 more Flame.' },
  ],
  dresser: [{ name: 'A dresser with plates', line: 'One more plate for every sixth deed in the register.', gives: 'A night teaches 3% more.' }],
  cat: [{ name: 'A cat', line: 'Sits where it is warm. Not always the same place.', gives: 'Nothing at all.' }],
  sign: [{ name: 'The sign over the door', line: 'A candle and a moon, freshly painted.', gives: '2% more pennies.' }],
  window: [{ name: 'Glass in the back window', line: 'And geraniums, now that there is light for them.', gives: 'Your light reaches 3% further.' }],
  lamp: [{ name: 'A second lamp for Bess', line: 'She has been threading needles by feel.', gives: 'What Bess has out is one level better.' }],
  rug: [{ name: 'A rag rug', line: 'Everybody who ever left a coat here is in it somewhere.', gives: 'You walk 1% quicker.' }],
  bed: [
    { name: 'A bed for whoever comes late', line: 'By the low wall, where nobody has to climb over it.', gives: 'Somebody looks in every second evening.' },
    { name: 'A quilt for it', line: 'Six colours. She will tell you whose.', gives: 'Whoever looks in leaves 40 pennies under the pillow.' },
  ],
  case: [
    { name: 'A glass case', line: 'So that people can look without picking it up.', gives: 'Tobit has one more thing out, and a better one.' },
    { name: 'A tall glass case', line: 'With a lock. He has the key on him somewhere.', gives: 'Another one, and both of them better still.' },
  ],
  clock: [{ name: 'A clock that goes', line: 'It says how long you have been out.', gives: '60 pennies for a candle put out within ten minutes.' }],
  pictures: [{ name: 'Pictures on the wall', line: 'One for each keeper laid to rest, and one of everybody.', gives: 'Keepers hurt you 1% less for each one that hangs.' }],
  bell: [{ name: 'A bell over the door', line: 'Small. It means well.', gives: 'Nothing hurts you for longer when you step back out.' }],
  pot: [
    { name: 'A bigger pot', line: 'The old one was the abbey\'s. It remembers things.', gives: 'A coat of wax costs 5% less.' },
    { name: 'A rack along the wall', line: 'Three dozen at a time, if nobody opens the door.', gives: 'A coat of wax costs 10% less.' },
  ],
  garden: [
    { name: 'A garden outside', line: 'Beans, and whatever comes up. It takes its time.', gives: 'One more swallow of chrism.' },
    { name: 'Two skeps for the garden', line: 'Somebody will have to tell them things.', gives: 'Chrism mends you a little more.' },
  ],
};

/** What is said of it once it stands there. */
export const MENDED_SAID: Readonly<Record<MendId, readonly string[]>> = {
  kettle: ['Hear that? The old one only grumbled.', 'I poured two cups this morning. Force of habit.'],
  roof: ["Listen. No, that's it. That's what I wanted you to hear.", 'I kept getting up to empty the bucket. There is no bucket.'],
  table: ['Sit anywhere. I still can\'t get used to saying it.', 'We had it full once, long ago. It was a good noise.', 'A chair with a back. You were always one for leaning.', "That one's yours. You needn't sit in it. It's just yours."],
  dresser: ['I put a plate up for each time you came home with a story.', "Don't count them. I have."],
  cat: ['It came with the price. Or the other way round.', "It does nothing whatever. I wouldn't be without it."],
  sign: ['You can see it from the lane now. A man came in to say so.', 'Same moon as before. I had them paint it where it was.'],
  window: ['It was boards for so long, I had forgotten there was a hill.', 'They want water on Thursdays, and somebody to be rude to them.'],
  lamp: ['I can see what I am doing. I have some apologies to make.', 'That black I cut last winter was blue. Nobody said a word.'],
  rug: ["The red is a miller. The grey is his brother. They'll manage.", 'Wipe your feet, or don\'t. It has had worse on it.'],
  bed: ['Slept in already, and made again. Not by anybody from here.', 'I measured it for somebody tall. You never know who is late.', 'Six colours, for six coats. I had the ends left over.', 'They left something under the pillow. People do, when it is warm.'],
  case: ['Look with your eyes. That is what the glass is for.', 'Somebody breathed on it and drew a face. I have left it.', 'It locks. I have never locked it. I like that it could.', "The good ones go at the top. That's not a rule. It's manners."],
  clock: ['Eleven years I had that in pieces. It only wanted winding.', 'It gains a minute a week. I give it back on Sundays.'],
  pictures: ["I don't do faces. I did what was in their hands.", 'There is a hook left over. Leave it. Somebody will want it.'],
  bell: ['That was you, was it? It has been wrong four times today.', 'I had it off a cat. The cat was glad to be rid of it.'],
  pot: ['This one never belonged to anybody. It has no opinions.', 'Deeper than it looks. Mind your sleeve.', 'Three dozen, and I counted them twice. Every one is there.', 'They dry straight, along a wall. I had always done it in a row.'],
  garden: ['Beans first. They forgive you while you are learning.', 'I have never grown anything I did not have to melt.', "I told them about you. It's the custom. They went on working.", 'They make wax too. They never think about what it is for.'],
};

/** The page. */
export const MEND_UI = {
  tab: 'The house', title: 'The house', under: 'What it still wants doing. It is there on the evening after.',
  whose: ['', 'By the hearth', 'Bess\'s side', 'Tobit\'s side', 'Maud\'s side'],
  buy: 'Have it done', coming: 'There tomorrow evening', done: 'It is there',
  pin: 'Save for it', pinned: 'Saving for it', back: 'Back', gives: 'Gives',
  /** On the purse: a name, and the pennies that are still missing. */ more: '# more', enough: 'enough',
  tooPoor: 'Not enough pennies.',
  /** Over the clock's time. */ clock: 'out for',
} as const;
