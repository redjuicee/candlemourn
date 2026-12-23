/** Everything the register and the page of the trade say besides the deeds (words/deeds.ts) and the knacks (words/trade.ts). */

/** `#` is a number, `~` a name. */
export const REGISTER_UI = {
  title: 'The register', under: 'Somebody ought to write them down.', open: 'Read the register',
  near: 'Nearly there', nearUnder: 'What wants only a little more.', dead: 'The dead', deadUnder: 'Everybody you have seen off, by what they had become.', places: 'Places and candles', placesUnder: 'Where you have sat up, and who with.',
  written: '# of ~ written down', blank: 'Nobody has written anything here yet.', closed: ['', 'The way there opens once the abbey\'s candle has been put out.', 'The way there opens once the Weir\'s candle has been put out.', 'The way there opens once the Long Field\'s candle has been put out.', 'The way there opens once the lamp of the Ferry School has been turned down.'],
  night: 'Night #', seen: 'seen off', candle: 'Its candle put out', lamp: 'Its lamp turned down', once: 'once', times: '# times', never: 'not yet',
  point: 'A point', pointLong: 'For the knacks of the trade.', thing: 'Something cherished', thingLong: 'It will be in the cupboard.', kindness: 'A kindness', kindnessLong: 'Somebody leaves it out for you from then on.',
  who: 'Who', candles: 'Candles', finished: 'Seen off', longest: 'Longest sitting', years: 'Years', turns: 'turns the page', scrolls: 'reads on', shuts: 'shuts it',
} as const;

/** What a finished deed says in the middle of a night, under its name. */
export const DEED_SAID = { pennies: 'It is in the register. # pennies.', point: 'It is in the register. A point for your trade.', thing: 'It is in the register. Look in the cupboard.', opens: 'It is in the register. From now on somebody leaves out ~.',
  /** Several that came close together: `#` how many. Then the names of the first few, how many more, and what they were worth together. */
  many: '# lines in the register', more: 'and # more', sum: '# pennies.', points: ['', 'A point for your trade.', '# points for your trade.'], things: 'Look in the cupboard.', leaves: 'Somebody has started leaving out ~.', tonight: 'Written in the register' } as const;

/** The dead, as the register has them: what they are called, and one line. */
export const DEAD_TEXT = {
  tallowed: { name: 'The Tallowed', line: 'One small thing each, and they are still doing it.' },
  wickhound: { name: 'Wickhounds', line: 'Somebody had told them to stay.' },
  chandler: { name: 'Chandlers', line: 'They made the candles, and nobody told them to stop.' },
  tollman: { name: 'Tollmen', line: 'They rang for everybody, until there was no bell.' },
  osmer: { name: 'Osmer', line: 'It was only to be one night.' },
  drowned: { name: 'The Drowned', line: 'The river had nowhere to take them.' },
  eelwife: { name: 'Eelwives', line: 'Still waiting for the evening boat to come in.' },
  lockman: { name: 'Lockmen', line: 'They were asked to mind the gate, and they mind it.' },
  hester: { name: 'Hester Quill', line: 'She shut every sluice between the mill and the sea.' },
  gleaner: { name: 'Gleaners', line: 'They pick up what is left. They always did.' },
  crowman: { name: 'Crowmen', line: 'All he was ever asked to do was stand there.' },
  mower: { name: 'Mowers', line: 'One, two, and a wide one. Nobody has called them in.' },
  harvey: { name: 'Harvey Tull', line: 'He will come in when it is finished.' },
  monitor: { name: 'Monitors', line: 'Trusted with the bell for one term. They still are.' },
  slate: { name: 'Slates', line: 'They never moved. You can ask any of them.' },
  ferry_dog: { name: 'Farthing', line: 'He was told to wait there, and he is very good.' },
  allbright: { name: 'Miss Allbright', line: 'She does not go home before they do.' },
  neighbour: { name: 'The Neighbours', line: 'They saw each other home. They are still at it.' },
  lamplighter: { name: 'Lamplighters', line: 'Out by six, lit by dusk, and never thanked.' },
  coalman: { name: 'Coalmen', line: 'He was always asked in, and never sat down.' },
  goose: { name: 'The geese', line: 'Nobody ever told the geese.' },
  perrin: { name: 'Perrin Lowe', line: 'He has one more. He will just get this done.' },
} as const;

export const TRADE_UI = {
  tab: 'The trade', worn: 'Keepsakes', year: 'Year # in the trade', under: 'All these nights. You must have got better at it.', next: 'to the next notch',
  columns: ['What anybody picks up', 'What takes a while', 'What nobody can show you'], opens: 'Opens when # more have been spent', opensOne: 'Opens when one more has been spent',
  free: ['Nothing to spend', 'One point to spend', '# points to spend'], most: 'You have all of it.', then: 'Next:', first: 'First:',
  forget: 'Boil it all out again', forgetSure: 'All of it, out again?', forgetNote: 'Every point back, to be spent another way.', elsewhere: 'Sister Maud can boil it all out again, if you ask her.', nothing: 'There is nothing to boil out yet.',
  pot: 'Years in the trade', keys: 'Click learns one more step. A year brings a point, and so do some lines in the register.',
  yearOne: 'A year in the trade.', yearMore: 'Another year in the trade. That makes #.',
} as const;
