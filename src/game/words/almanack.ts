/** The almanack (docs/NIGHTS.md, 12): what is printed on a leaf, and what the pages say about it. A leaf has one of the saints and one of the pieces of advice; 31 and 29, so that the two meet again after two and a half years. */
import type { LeafPay } from '../data/almanack.ts';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
/** By eighths of a month. */
export const MOONS = ['New moon', 'A thin moon', 'First quarter', 'Nearly full', 'Full moon', 'Just past full', 'Last quarter', 'An old moon'] as const;

/** Nobody has heard of any of them. */
export const SAINTS: readonly string[] = [
  'St Orrin, who was asked to wait', 'St Tibb of the Back Step', 'St Hollis, patron of lent ladders', 'St Merrily, who swept', 'St Wenna of the Second Cup', 'St Aldo the Punctual', 'St Pell, finder of the other glove',
  'St Ansty, who kept the string', 'St Corble and his Goose', 'St Dorrit of the Draughts', 'St Ebb, protector of low walls', 'St Fennimore, who meant well', 'St Gudrun, patron of soup', 'St Hob the Lesser', 'St Hob the Even Lesser',
  'St Isolde of the Long Queue', 'St Jory, invoked against squeaks', 'St Kitto, who came by cart', 'St Lamb of the Wet Hay', 'St Maudlin Under the Stairs', 'St Nessa, who counted twice', 'St Osric, patron of spare keys', 'St Pim, who forgave the cat',
  'St Quill of the Unsent Letter', 'St Rusk, comforter of bakers', 'St Sorrel, who said so', 'St Thorold and the Umbrella', 'St Una of the Good Scissors', 'St Vigo, who was no trouble', 'St Withy, patron of knots', 'St Yarrow, who stayed to wash up',
];
export const ADVICE: readonly string[] = [
  'Mend it before you need it.', 'A good day for lifting things, with help.', 'Do not lend the big pan.', 'Whoever knocks twice means it.', 'Turn the mattress. Say nothing about what you find.', 'Bread will rise. Tempers also.', 'Write it down. You will not remember.',
  'Sow nothing. Sit.', 'Look under it first.', 'The short way is wet.', 'Eat before you go. Then eat.', 'Oil the hinge, and you will miss the squeak.', 'Give back one thing you borrowed.', 'If it is quiet, count them.', 'Take the other coat.',
  'Nobody is cross. They are tired.', 'A poor day for ladders.', 'Leave the last one for somebody.', 'Knock on the hives, even if there is no news.', 'Trim the wick. It will not trim itself.', 'What you are looking for is in the first place you looked.', 'Good for beans, bad for speeches.', 'Say thank you to whoever carried it.',
  'Wind from the river. Peg things twice.', 'Ask after her knee.', 'Do the stairs before the light goes.', 'It can wait until it can\'t.', 'Shut the gate behind you.', 'Put a log on for whoever is out.',
];

/** `#` is a number, `~` a name. */
export const ALMANACK = {
  title: 'Tonight, everywhere', under: 'The same night for everybody who has the leaf.', lent: 'You go in lent things. Yours wait at home.', gives: 'You begin with ~, in lent things.', pays: 'Pays by the penny, once a day',
  counted: 'Counted: #', forNothing: 'You have had today\'s. Again, for nothing.', take: 'Take the leaf', promise: 'For the next night, whatever the date is by then. Your own things wait at home.', carries: 'Everything on you is lent. What you find comes home with you.',
  /** On the last page. The rows in the order of Tally. */
  ledger: 'The almanack', rows: ['Seen off', 'Well remembered', 'Seen to, off the way', 'Home in good time', 'Not going out'], sum: 'In all', best: 'Your best this week', already: 'What counted', nothing: 'This one was for nothing. The first one counts.', dates: 'Leaves so far',
  after: ['The same dark, for everybody who had the leaf.', 'Tell somebody how it went.'], copy: 'Copy it out', copied: 'Copied', select: 'Press Ctrl and C', again: 'The same leaf, for nothing', home: 'Back to your own things', leave: 'Go home without finishing', leaveSure: 'It will not have counted. Go home?',
  /** What a friend is sent. */
  told: { head: 'Candlemourn, the almanack for ~', whole: 'never went out', out: ['', 'went out once', 'went out twice', 'went out # times'], finished: '# seen off', sum: '# pennies' },
  /** At the first stair. The leaf's own two conditions stand under it. */
  begins: 'The leaf for ~', shut: 'The house is dark. Everybody is out with the same leaf.',
  register: 'The almanack', registerUnder: 'The last four weeks, and what you put out on each.', none: 'Nobody has torn one off yet. It hangs on the board, beside the notices.', all: '# leaves in all', bestEver: 'Best: #', missed: 'not torn off', next: 'At # leaves: ~', tag: 'Lent for the night',
} as const;
export const LEAF_PAY_TEXT: Readonly<Record<LeafPay, { readonly got: string; readonly next: string }>> = {
  cherished: { got: 'Three leaves. Something cherished is in your bag.', next: 'something cherished' }, point: { got: 'Seven leaves. A point for your trade.', next: 'a point for your trade' },
  belonging: { got: 'Fourteen leaves. Something of somebody\'s is in your bag.', next: 'something that was somebody\'s' }, coat: { got: 'Thirty leaves. Maud has given what you fight with another coat.', next: 'a coat from Maud\'s pot' },
};
