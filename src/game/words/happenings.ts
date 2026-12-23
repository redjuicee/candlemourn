/**
 * The words of the happenings (docs/NIGHTS.md, 9), by the ids of data/happenings.ts. Five lines where the place matters: the abbey, the Weir,
 * the Long Field, the Ferry School, the Round. Nothing here is a box to be closed.
 */
import type { HappenId } from '../data/happenings.ts';

/** By AreaId, or one for all five. */
export type Said = string | readonly [string, string, string, string, string];
export interface HappenText {
  /** Over it, as she comes near, and one line under that: before it begins, and while it goes on. */
  readonly name: Said; readonly line: Said; readonly busy: Said;
  /** In the middle of the picture: when it begins, when it is done, when it is over with nothing done. '' says nothing. */
  readonly begins: Said; readonly done: Said; readonly over: Said;
}
export const HAPPENINGS: Readonly<Record<HappenId, HappenText>> = {
  boot: {
    name: 'Somebody, sitting down', line: ['She has one boot on.', 'She is holding a saucer.', 'She has a dog\'s lead, and no collar for it.', 'She has one red mitten on.', 'She has snow in her hair, and no hat.'], busy: ['She will wait for the other one.', 'She will wait for the cup.', 'She will wait. She has the lead.', 'She will wait, with the other hand in her sleeve.', 'She will wait for the hat.'],
    begins: ['I had the other boot two rooms ago.', 'There was a cup went with this. It is not far.', 'The collar came off somewhere back there.', 'I had the pair of them when we got off the boat.', 'It blew off two gates back. I did not like to run.'],
    done: ['That\'s the one. Here, you have this.', 'It wasn\'t even chipped. Here, you have this.', 'He\'ll want that when he comes in. Here.', 'There was a string to them once. Here, you have this.', 'Now I can take it off to people. Here, you have this.'],
    over: 'She puts her hands in her lap. That was all it was.',
  },
  dinner: {
    name: 'A table laid for eleven', line: ['Sit down with them a while.', 'Mind the wet end. Sit down a while.', 'Harvey isn\'t coming. Sit down.', 'It came over by boat, and it is still hot. Sit down.', 'They have swept the bench for you. Sit down.'], busy: 'They have only come for their dinner.',
    begins: 'They come in by fours, and wipe their feet.', done: 'Eleven, and nobody left hungry.', over: 'It has gone cold. They understand.',
  },
  gong: {
    name: ['The hand bell', 'The dinner gong', 'The triangle', 'The big bell', 'The shop bell'], line: 'Everybody will come. All of them, at once.', busy: 'They are all up.',
    begins: ['They have not heard that for eleven years.', 'It carries over the water.', 'It says: leave it, and come in.', 'That is the one for when it is not a practice.', 'It is shut for the weather. They came all the same.'], done: 'Everybody has been called, and everybody came.', over: 'It has stopped humming.',
  },
  change: {
    name: 'The one with the change', line: 'She is counting it back to somebody.', busy: 'She has your change, and she is off to the lamps.',
    begins: 'She has lost count. She goes to do it by a lamp.', done: 'It was right. It was right the first time.', over: 'Three lamps, and it came out the same. She has gone home.',
  },
  breath: {
    name: 'Two candles, one breath', line: 'One here, one over there. They burn for four seconds.', busy: 'Now the other one.',
    begins: '', done: 'They were never put out one at a time.', over: '',
  },
  dog: {
    name: 'A good dog', line: 'It has been told to stay.', busy: 'It would like to go and see somebody.',
    begins: 'It gets up, and looks at you, and looks at the way out.', done: 'It has had a sit down with him. Now it is coming with you.', over: 'It has gone back to lie down.',
  },
  stones: {
    name: '', line: '', busy: '',
    begins: '', done: 'Quite right. There was something under it.', over: 'No. But thank you for asking.',
  },
  draught: {
    name: 'A draught', line: 'It will have your light. You will see them, though.', busy: 'Five times the pennies, until it drops.',
    begins: 'Out goes the lantern. Look who is still lit.', done: 'It has dropped. Somebody shut a door.', over: 'Somebody shut a door.',
  },
  letter: { name: 'A letter', line: 'It was never sent.', busy: '', begins: '', done: 'It goes in the register, with the others.', over: '' },
  situp: {
    name: 'A candle with nobody by it', line: 'It has not long to go. Sit up with it.', busy: 'Stay by it. People will want to hear.',
    begins: 'You say what there is to say.', done: 'That was all of it. You put it out, and it stays out.', over: 'It went out by itself. Somebody had sat with it a while.',
  },
  eel: {
    name: 'An eel, in a bucket', line: 'Somebody meant to put him back.', busy: '',
    begins: 'He is heavier than the bucket. Don\'t get knocked.', done: 'In he goes. He doesn\'t look round. They don\'t.', over: 'He has gone by himself. He knew the way.',
  },
  hiding: {
    name: 'Somebody, counting', line: 'Three of them hid from the stacking.', busy: 'A hundred and nine. A hundred and ten.',
    begins: 'Go on, then. I gave them to a hundred.', done: 'Three. She can stop counting, and they can go in.', over: 'It got dark, and they all came out by themselves.',
  },
  hopscotch: {
    name: 'Hopscotch, one to nine', line: 'Somebody has drawn a ten beside it, very neatly.', busy: '',
    begins: 'One. Then two. In order, and mind the lines.', done: 'Nine, and home. And ten, so that nobody is left over.', over: 'It has come on to rain. There is more chalk.',
  },
  cake: {
    name: 'A wedding cake, with its candle lit', line: 'It was to burn right down, for luck. It never got to.', busy: 'Stand in their way. Dance when you can.',
    begins: 'They all want to be the one who blows it out. Keep it lit.', done: 'Right down, and out by itself. That is as lucky as it gets.', over: 'Out. They clap, and then they remember where they are.',
  },
  cards: {
    name: 'Three of them, and a pack of cards', line: 'Nearest to nine has it. They could do with a fourth.', busy: '',
    begins: 'Three hands, ten pennies each, from what you found tonight.', done: 'That was a good game. They will talk about it.', over: 'They deal you out. It was your turn, too.',
  },
  well: {
    name: 'A well with a voice in it', line: 'It would like to know three things.', busy: 'Listen first.',
    begins: 'I will not keep you long. Listen first.', done: 'Thank you. I can only see the one piece of sky.', over: 'Never mind. It was nice to be asked back.',
  },
  likeness: {
    name: 'Somebody with a sheet of paper', line: 'He draws whoever stands still. He has had the practice.', busy: 'He is sharpening it. There is time to fetch them.',
    begins: 'Three of them said they would come. Fetch them, or do not.', done: 'There. It will be up in the house before you are.', over: 'He has lost the light. He says it was a good likeness.',
  },
  hat: {
    name: 'A snowman, with nothing on his head', line: 'He had a good hat. One of the geese has it on.', busy: 'He will wait. He is good at it.',
    begins: 'She has his hat. Run her out of breath.', done: 'There. He looks like somebody again.', over: 'She has gone in with it on. He says to let her.',
  },
};
/** What the dog wants to see, and what she is sent for. */
export const THERE = { dog: ['A small stone', 'Nobody cut a name on it. Somebody knew.'], boot: [['The other boot', 'Laced, and polished.'], ['A cup', 'It goes with a saucer.'], ['A dog\'s collar', 'The name on it has worn off.'], ['A red mitten', 'Darned at the thumb, in the wrong red.'], ['A hat', 'Her good one. There is snow in it.']] } as const;
/** The water he is to go back to, and what he makes of a knock. */
export const EEL = { there: ['The water', 'He can smell it from here.'], knocked: ['He did not care for that.', 'There is more of the water on you than on him.'] } as const;
/** The first two who are found. */
export const FOUND = ['One. She says she was only sitting down.', 'Two. He would like to know who won.'] as const;
export const COUNTED = ['One.', 'Two.', 'Three.'] as const;

/** The goose that has it: over her, by how often she has run already. And what is said when she is off, the last time she runs, and when the hat is off her. */
export const HAT = {
  goose: [['A goose, in a hat', 'It is not her hat.'], ['A goose, in a hat', 'She thinks it suits her.'], ['A goose, in a hat', 'Once more would do it.'], ['A goose, out of breath', 'She will let you have it now.']],
  said: ['Off she goes, holding it on.', 'She looks round to see if you are coming.', 'That was the last of her breath.', 'Got it. Now take it back to him.'],
  give: 'Put it on him.',
} as const;
/** The squares, as she comes to them, the word for the tenth, and what is said when somebody has trodden on a line. */
export const HOP = { squares: ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'], tenth: 'Nobody has stood on this one.', slip: 'That was a line. From the beginning.' } as const;

/** What is said beside the candle nobody sat with. One of these a night, in this order. */
export const REMEMBER = [
  ['He paid for everything in eggs.', 'He couldn\'t whistle. He did, though.', 'He always shut the gate after him.'],
  ['She cut everybody\'s hair. Nobody had asked.', 'She kept the good plates for best. It was never best.', 'She saved you the crust.'],
  ['He was late to his own wedding. By a day.', 'He talked to the horse more than to us.', 'The horse said the same.'],
  ['She lent things, and forgot who to.', 'Half this parish has a spoon of hers.', 'Nobody has taken one back. They meant to.'],
] as const;

/** Three stones and a question. What is asked is written on a wall of the same hall: `by` is that inscription, `right` who it speaks of. */
export interface Riddle { readonly area: number; readonly by: string; readonly asks: string; readonly right: string; readonly wrong: readonly [string, string, string, string] }
export const RIDDLES: readonly Riddle[] = [
  { area: 0, by: 'belfry_margit', asks: 'Which of us was a bell?', right: 'Margit', wrong: ['Petra', 'Una', 'Agnes', 'Lettice'] },
  { area: 0, by: 'names_kit', asks: 'Which of us was not quite seven?', right: 'Kit Marrow', wrong: ['Tobias Rill', 'Fern Attley', 'Rollo Penny', 'Sorrel Inch'] },
  { area: 1, by: 'eels_big', asks: 'Which of us was an eel?', right: 'Alderman', wrong: ['Captain', 'Mister', 'Thursday', 'Barley'] },
  { area: 1, by: 'lane_school', asks: 'Which of us would have swum to school?', right: 'Wat', wrong: ['Tib', 'Noll', 'Lew', 'Hew'] },
  { area: 1, by: 'nets_floats', asks: 'Who was to have the green glass ones?', right: 'Peg', wrong: ['Ede', 'Ivy', 'Thea', 'Rue'] },
  { area: 2, by: 'stack_smoke', asks: 'Whose pipe was it?', right: 'Harvey', wrong: ['Hob', 'Abel', 'Enoch', 'Walter'] },
  { area: 2, by: 'headland_weather', asks: 'Who said it would rain?', right: 'Nan', wrong: ['Sukey', 'Marra', 'Dorcas', 'Hanne'] },
  { area: 3, by: 'infants_stove', asks: 'Which of us had to be told about the stove?', right: 'Edwin', wrong: ['Hector', 'Cyril', 'Norman', 'Wallace'] },
  { area: 3, by: 'longroom_apart', asks: 'Which of us was moved, to be away from Edwin?', right: 'Dora', wrong: ['Molly', 'Kate', 'Hetty', 'Olive'] },
  { area: 3, by: 'cloaks_pegs', asks: 'How many of these pegs are worn smooth?', right: 'Nine', wrong: ['Ten', 'Eight', 'Seven', 'One'] },
  { area: 4, by: 'green_bench', asks: 'What day did he come home?', right: 'Thursday', wrong: ['Tuesday', 'Wednesday', 'Friday', 'Sunday'] },
  { area: 4, by: 'smithy_coal', asks: 'What is still owed to the last house?', right: 'Coal', wrong: ['A ham', 'A kettle', 'A wheel', 'A shoe'] },
  { area: 4, by: 'row_sum', asks: 'What was lent, and came back?', right: 'The ladder', wrong: ['The ham', 'The half day', 'The kettle', 'The hat'] },
  { area: 4, by: 'gardens_dog', asks: 'Who did the good dog never let in?', right: 'The post', wrong: ['The vicar', 'The cat', 'The smith', 'The geese'] },
];

/** The four bigger ones (systems/scenes.ts). `~` is a number or a name. */
const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'] as const;
export const numberWord = (n: number) => NUMBERS[n] ?? String(n); // alloc-ok: a card or a question at a time
export const CAKE = {
  puffs: ['One puff. It is still in.', 'It is very low. One more would do it.'], turned: 'He says he will sit this one out.',
  /** After so many steps. */ danced: { 4: 'They had a fiddler. He was paid beforehand.', 9: 'It was to have been a Saturday.', 14: 'That is the whole dance. She had wanted the whole dance.' } as Readonly<Record<number, string>>,
} as const;
export const CARDS = {
  score: 'You have ~, she has ', under: ['The first hand. Stand on one of the three.', 'The second hand.', 'The last hand.'], buttons: 'You found nothing yet tonight. They play for buttons.',
  choices: [['Another card', 'One to five.'], ['That will do', 'And see what she has.'], ['Let her have it', 'She has not won since the harvest.']],
  card: 'It is ~.', over: 'That makes ~. Too many.', won: 'Yours. She turns hers over to make sure.', lost: 'Hers. She is very nice about it.', same: 'The same. Everybody gets theirs back.',
  let: 'She counts it twice, and puts it in her apron.', thanks: 'She knows what you did. Here, you have this.',
} as const;
export const WELL = {
  drops: 'How many stones did I drop just now?', lamps: 'How many lamps have you lit tonight?', off: 'About how many have you seen off?', here: 'What do they call this part of it?', left: 'Which of these were you left tonight?', keeps: 'And who is it that keeps the candle?',
  about: 'About ~', fewer: 'Fewer than ten', unsure: ['I don\'t know', 'It costs nothing to say so.'], pot: '~ pennies so far. A wrong one is the lot.', first: 'Stand on your answer. A wrong one is the lot.',
  right: ['That is right.', 'So it is.', 'Right again. You have been listening.'], wrong: 'No, ~. It has let go of the pennies.', honest: 'No. Nor did I. That is why I ask.',
} as const;
export const LIKENESS = {
  mark: ['Where you stand', 'With whoever is here. Then keep still.'], away: ['Somebody who said they would come', 'They did not like to go by themselves.'],
  came: ['She is coming. She would like to be at the end.', 'He is coming. He asks if his hair is all right.', 'That is all of them. He has never once had all of them.'], moved: 'You moved. He is starting you again.',
  /** On the wall of the Late House, by how many are in it. */
  hangs: [['You, keeping still', 'Somebody has put it up straight.'], ['Two people, keeping still', 'One of them is you.'], ['Three people, keeping still', 'One of them blinked.'], ['Four people, keeping still', 'It is the only one there is of any of them.']],
} as const;
