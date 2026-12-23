/** The words of docs/NIGHTS.md, by the ids of game/data/nights.ts. The numbers in them are those of KINDNESS there: change both. */
import type { ConditionId, KindnessId, PayId, TraitId } from '../data/nights.ts';

/** name: over the dish. line: what it does, one line, at most 60 characters. from: who left it, shown on its slip and in the ledger. */
export interface KindnessText { readonly name: string; readonly line: string; readonly from: string }
export const KINDNESSES: Readonly<Record<KindnessId, KindnessText>> = {
  bread: { name: 'Bread in a Cloth', line: '40 more health, and it fills you up now.', from: 'Still warm. No note.' },
  coat: { name: 'Somebody\'s Good Coat', line: 'You take a fifth less from every blow.', from: 'He said it never suited him.' },
  socks: { name: 'Dry Socks', line: 'You are a good deal quicker on your feet.', from: 'Knitted by someone who could not sleep.' },
  oil: { name: 'A Full Can of Oil', line: '40 more Flame, and your light reaches further.', from: 'Left on the step. Filled right up to the lid.' },
  wick: { name: 'A New Wick', line: 'Every blow gives half as much Flame again.', from: 'Plaited, waxed and wound round a finger.' },
  whetstone: { name: 'The Whetstone', line: 'Your left button hits a third harder.', from: 'It had done all the scythes in the lane.' },
  second: { name: 'Second Thoughts', line: 'Your right button hits a good deal harder.', from: 'On the back of an envelope.' },
  steady: { name: 'Steady Hands', line: 'Q and W hit a third harder.', from: 'She held them until they stopped shaking.' },
  evening: { name: 'A Long Evening', line: 'E and R are ready in half the time.', from: 'Nobody wanted to be the first to go home.' },
  headstart: { name: 'A Head Start', line: 'One more step kept ready.', from: 'He always counted to twenty very slowly.' },
  flask: { name: 'A Bigger Flask', line: 'Two more swallows, and each heals more.', from: 'It says For Medicinal Purposes. It was not.' },
  eye: { name: 'A Good Eye', line: 'Many more of your blows land double.', from: 'She could thread a needle by one candle.' },
  chestnuts: { name: 'Chestnuts', line: 'Whoever you finish bursts, and hurts the rest.', from: 'You are meant to cut a cross in them first.' },
  thread: { name: 'One Thing Leads to Another', line: 'Every fifth blow jumps on to three more.', from: 'A ball of string with no beginning.' },
  cobbles: { name: 'Hot Cobbles', line: 'Where you walk, the floor burns behind you.', from: 'They used to go barefoot on the bakery side.' },
  milk: { name: 'Cold Milk', line: 'Whoever you hit is slowed to half.', from: 'From the bottom of the well, on a rope.' },
  elbows: { name: 'Mind Your Backs', line: 'Your step knocks over whoever is in the way.', from: 'He came through with the soup, ready or not.' },
  saidTwice: { name: 'Said Twice', line: 'Every fourth skill happens again by itself.', from: 'She was a little deaf, and thought you were.' },
  chair: { name: 'Your Coat on a Chair', line: 'Your step leaves a coat behind. They go for it.', from: 'It fooled his mother for years.' },
  smallLights: { name: 'Small Lights', line: 'Three flames go round you and burn who comes near.', from: 'One for each window at the front.' },
  window: { name: 'Somebody at the Window', line: 'Every two seconds a light falls on the nearest.', from: 'She is only looking to see if you are back.' },
  dog: { name: 'A Dog That Likes You', line: 'One of the dogs gets up and comes along.', from: 'Nobody\'s. Then yours.' },
  nettles: { name: 'Nettles', line: 'Whoever hits you is hit back.', from: 'Planted all along the wall, for the boys.' },
  firstFree: { name: 'The First One Is Free', line: 'Once every eight seconds a blow does nothing.', from: 'House rule.' },
  soup: { name: 'Soup', line: 'Every tenth one you finish mends 15 health.', from: 'There is always more in the pot than you think.' },
  nothingToLose: { name: 'Nothing to Lose', line: 'Nearly out, you hit half as hard again.', from: 'He played his last penny like that.' },
  fullStomach: { name: 'On a Full Stomach', line: 'While you are whole you hit a third harder.', from: 'Eat first. She was very firm about it.' },
  roomful: { name: 'A Room Full of People', line: 'You hit harder for each of them close to you.', from: 'He was only shy with one or two.' },
  twoOfYou: { name: 'Just the Two of You', line: 'With only one near, you hit it a third harder.', from: 'They sat on the wall and said nothing. Every day.' },
  armsLength: { name: 'At Arm\'s Length', line: 'Whoever is far off takes a third more.', from: 'She waved from the other side of the road.' },
  bigOnes: { name: 'For the Big Ones', line: 'The big and the well-remembered take a quarter more.', from: 'He held the ladder. He was the ladder.' },
  kindWord: { name: 'A Kind Word', line: 'Whoever is nearly finished is, at your next blow.', from: 'It was all they had been waiting for.' },
  change: { name: 'Loose Change', line: 'Twice the pennies.', from: 'Down the back of the settle, on his side.' },
  stairs: { name: 'Under the Stairs', line: 'The next three things you find are good ones.', from: 'Everything goes there in the end.' },
  twoCups: { name: 'Two Cups', line: 'At the next lamp you may take all three.', from: 'One has been standing there a while.' },
  oneMoreLog: { name: 'One More Log', line: 'The next time you go out, you don\'t.', from: 'You know who this is from. You don\'t.' },

  bothSides: { name: 'Both Sides of the Blade', line: 'Reap goes all the way round you.', from: 'He mowed the verge going and coming.' },
  boxOfThree: { name: 'A Box of Three', line: 'Cinder Lance flies three abreast.', from: 'Sold in threes. Nobody knows why.' },
  longerChain: { name: 'A Longer Chain', line: 'Censer swings much wider.', from: 'Mended with a bit of the dog\'s.' },
  rowOfCandles: { name: 'A Row of Candles', line: 'Vigil plants three.', from: 'One each, so there would be no arguing.' },
  gently: { name: 'Gently', line: 'Snuff finishes anyone under half their health.', from: 'She did it for the whole street.' },
  morning: { name: 'Morning', line: 'Dawnfall leaves you half your Flame.', from: 'The baker, coming up the hill.' },

  bothEnds: { name: 'Both Ends of the Rope', line: 'Your third blow rings twice.', from: 'Two brothers. They never let go first.' },
  fullCircles: { name: 'Full Circles', line: 'Peal goes out, and comes back in.', from: 'You learn that one in your second winter.' },
  heavierBell: { name: 'A Heavier Bell', line: 'Passing Bell rings wider and lands harder.', from: 'It took eight of them to hang.' },
  itCarries: { name: 'It Carries', line: 'Whoever is finished humming leaves it to the next.', from: 'You could hear her from the ferry.' },
  oneForLuck: { name: 'And One for Luck', line: 'Nine Tailors rings a tenth time, for everybody.', from: 'He could never remember where he had got to.' },
  throughTheWall: { name: 'Through the Wall', line: 'Sally goes further and takes them all along.', from: 'They heard him coming, and still.' },

  widerSpade: { name: 'A Wider Spade', line: 'Dig reaches everybody in front of you.', from: 'For snow, really.' },
  roomForTwo: { name: 'Room for Two', line: 'Open Grave is dug much wider.', from: 'They had asked for that.' },
  familyStone: { name: 'A Family Stone', line: 'Headstone hits back at whoever hits it.', from: 'Four names on it and a space.' },
  bothWays: { name: 'Both Ways', line: 'Lych Way runs behind you as well.', from: 'You have to carry the bier back, too.' },
  goodSoil: { name: 'Good Soil', line: 'Thrown earth takes root and holds them.', from: 'Things came up here that nobody had put in.' },
  digAgain: { name: 'Dig It Again', line: 'Fill Them In leaves the graves open.', from: 'They found the ring under the first one.' },

  strongYear: { name: 'A Strong Year', line: 'One more bee every time you knock.', from: 'The lime was in flower until August.' },
  wetLeaves: { name: 'Wet Leaves', line: 'Smoke is half as wide again and hangs longer.', from: 'He never did learn to build a fire.' },
  threeSkeps: { name: 'Three Skeps', line: 'One more hive may stand.', from: 'Made from the same straw as the hat.' },
  comb: { name: 'Comb and All', line: 'Your honey stings whoever stands in it.', from: 'You chew it, and you do not talk.' },
  wholeRow: { name: 'The Whole Row', line: 'Black Ribbon ties three at once.', from: 'She did every hive, down to the empty one.' },
  longLiveHer: { name: 'Long Live Her', line: 'The Queen stays twice as long.', from: 'You must tell them there is a new one.' },

  sundayBest: { name: 'Sunday Best', line: 'Your guests hit half as hard again.', from: 'Pressed under the mattress.' },
  andYourSister: { name: 'And Your Sister', line: 'Whoever you ask brings one more.', from: 'It would have been rude not to.' },
  pairOfHorses: { name: 'A Pair of Horses', line: 'Two black horses instead of one.', from: 'For the ones who could pay. And for her.' },
  shoulders: { name: 'Shoulder to Shoulder', line: 'Close Ranks mends you while it holds.', from: 'Nobody said a word. They just stood closer.' },
  andAgain: { name: 'And Again', line: 'Lift Together heaves twice.', from: 'It got stuck in every doorway.' },
  theyStayed: { name: 'They Stayed', line: 'Two of The Whole Village do not go home.', from: 'There was washing up to do.' },

  saidProperly: { name: 'Said Properly', line: 'Your third blow goes all the way round you.', from: 'All the words, with the hat off.' },
  morningsBread: { name: "This Morning's Bread", line: 'Crust breaks into six.', from: 'Usually you get what is left.' },
  deepDish: { name: 'A Deep Dish', line: 'Second Helping calls from further, and mends you.', from: 'With the good spoon in it.' },
  twoLoaves: { name: 'Two Loaves', line: 'Let It Lie leaves a second one at your feet.', from: 'She always did make one too many.' },
  broadBack: { name: 'A Broad Back', line: 'Each blow On My Head mends you a little.', from: 'He carried the piano. Up, and then down again.' },
  secondSitting: { name: 'Second Sitting', line: 'The Whole Table is eaten from twice.', from: 'There were more of them than chairs.' },
};

/** under: what follows the name ("Marta Vane, who kept the good plates"). line: what to do about it, for its slip. */
export interface TraitText { readonly under: string; readonly line: string }
export const TRAITS: Readonly<Record<TraitId, TraitText>> = {
  none: { under: '', line: '' },
  plates: { under: 'who kept the good plates', line: 'Hard to hurt until something heavy lands.' },
  twice: { under: 'who said everything twice', line: 'Every blow comes twice.' },
  stove: { under: 'who left the stove on', line: 'Leaves fire where it walks.' },
  cold: { under: 'whose hands were always cold', line: 'Drinks your Flame when it is near.' },
  backDoor: { under: 'who came in by the back door', line: 'Goes for your back.' },
  lookedAfter: { under: 'who looked after everybody', line: 'Whoever stands near takes half.' },
  twins: { under: 'who was one of two', line: 'Comes apart into both.' },
  toldNot: { under: 'who would not be told', line: 'Grows while nobody hits it.' },
  late: { under: 'who was always late', line: 'Runs.' },
  knewAll: { under: 'who knew everybody', line: 'Calls the others over.' },
  letGo: { under: 'who could not let go', line: 'Draws you in.' },
  temper: { under: 'who had a temper', line: 'Goes off a moment after it is finished.' },
};

/** title and line of a notice by its condition; `hand`: who might have written it, in small letters under it. */
export interface ConditionText { readonly name: string; readonly line: string; readonly hand: string }
export const CONDITIONS: Readonly<Record<ConditionId, ConditionText>> = {
  dogs: { name: 'Somebody Left the Gate', line: 'Far more dogs, and fewer of everybody else.', hand: 'They are good dogs. They were.' },
  noMoon: { name: 'No Moon', line: 'Your light reaches half as far.', hand: 'Bring a coat.' },
  again: { name: 'Second Helpings', line: 'Everybody gets up once more, weaker.', hand: 'He never could leave a table.' },
  warm: { name: 'A Warm Night', line: 'What burns on the floor burns three times as long.', hand: 'Mind the hem.' },
  lampsUnwell: { name: 'The Lamps Are Unwell', line: 'No lamp mends you.', hand: 'We have tried a new wick.' },
  shortOfOil: { name: 'Short of Oil', line: 'Half your Flame, but skills hit half as hard again.', hand: 'The cart comes Thursday. It did not say which.' },
  anybody: { name: 'Everybody Who Was Anybody', line: 'Twice as many of the well-remembered.', hand: 'Dress.' },
  midnight: { name: 'Back by Midnight', line: 'After eight minutes they hit harder every minute.', hand: 'I mean it.' },
  bigFamily: { name: 'A Big Family', line: 'Half as many again, each a little weaker.', hand: 'And that is only his side.' },
  outing: { name: 'The Ringers\' Outing', line: 'A big one in every pack.', hand: 'They go every year. Went.' },
  coffee: { name: 'Strong Coffee', line: 'They are a quarter quicker.', hand: 'The urn was left on.' },
  thinSkin: { name: 'Thin Skin', line: 'You hit twice as hard. So do they.', hand: 'Say sorry first.' },
  nobody: { name: 'Nobody You Know', line: 'No kindnesses. Three cherished things instead.', hand: 'He has only just moved in.' },
  onceOnly: { name: 'Once Only', line: 'Go out, and it is morning.', hand: 'They lock up after.' },
  fog: { name: 'Fog', line: 'You cannot see far. Neither can they.', hand: 'Follow the wall. There is a wall.' },
  quiet: { name: 'Keep Your Voice Down', line: 'Bigger packs, and they sleep deeply.', hand: 'The baby has only just gone off.' },
};
/** What some of them are called up the lane, where it has been snowing for eleven years (docs/PLACES-5.md). The same in every number. */
const IN_SNOW: Partial<Readonly<Record<ConditionId, ConditionText>>> = {
  dogs: { name: 'Somebody Left the Pen', line: 'Far more geese, and fewer of everybody else.', hand: 'They are good geese. They are not.' },
  fog: { name: 'Coming Down', line: 'You cannot see far. Neither can they.', hand: 'Follow the tracks. They were going somewhere.' },
  dogs: { name: 'Somebody Left the Gate', line: 'Far more geese, and fewer of everybody else.', hand: 'They know the way. That is what worries people.' },
  noMoon: { name: 'Cloud Over', line: 'Your light reaches half as far.', hand: 'He has been round with a match. Not everywhere.' },
  warm: { name: 'The Good Coal', line: 'What burns on the floor burns three times as long.', hand: 'Two sacks. Only one of them was paid for.' },
};
/** What a condition is called where it happens, by AreaId. */
export const conditionIn = (id: ConditionId, area: number): ConditionText => (area === 4 ? IN_SNOW[id] : undefined) ?? CONDITIONS[id];
/** `#` is a number, `~` the slot of a thing. */
export const PAYS: Readonly<Record<PayId, string>> = {
  pennies: '# pennies on top', finds: 'Four more good things to find', years: 'Half as much again for your years in the trade', twoAtLamps: 'Two kindnesses at every lamp',
  cherished: 'A cherished ~', strengthened: 'Your ~ made two steps stronger',
};
/** The same for what comes in twos: gloves and boots. */
export const CHERISHED_PAIR = 'A pair of cherished ~';

export const NIGHTS_UI = {
  board: 'The board', boardUnder: 'People have started writing to it.', plain: 'Nobody in particular', plainLine: 'The abbey, as it is.', take: 'Take this one', taken: 'You said you would',
  candles: ['', 'One candle heavy', 'Two candles heavy', 'Three candles heavy'], pays: 'Pays', where: 'Where',
  offered: 'Take one. The others go out.', offeredTwo: 'Take two. The rest go out.', offeredAll: 'Take all three.', takeOne: 'Stand by one of them, or click it.', given: 'What you were given',
  /** `~`: how many stubs, from stubsAre. stub: by how many are left after this one. */
  goDown: 'Go on down', goDownLine: 'The next stair, heavier. You keep everything. ~ stubs of candle.', stubsAre: ['No', 'One', 'Two', 'Three', 'Four', 'Five'], goHome: 'That will do for tonight',
  stub: ['The last stub.', 'One stub after this.', 'Two stubs after this.', 'Three stubs after this.', 'Four stubs after this.'], sitting: 'Candles in one sitting', longest: 'Your longest sitting', sittingOver: 'Morning', sittingOverLine: 'You sat up as long as there was a candle to sit by.', onceOverLine: 'It did say once only. The candle is still burning down there.',
  remembered: 'Well remembered',
  /** By AreaId: where a notice sends one, and where the next stair goes. */
  areas: ['The abbey', 'The Weir', 'The Long Field', 'The Ferry School', 'The Round'],
  /** By AreaId: under the map once the third lamp burns. */
  wayOpen: ['The last stair is open', 'The way to the Wheelhouse is open', 'The way to the Top Field is open', 'The way to the Lamp is open', 'The way to the last house is open'],
  /** By how many of one kindness she has. */
  times: ['', 'You have one', 'You have two', 'You have three'],
  nth: 'Candle # of this sitting', stubLine: 'Going out burns one down. After the last it is morning.', late: 'Past midnight',
  another: 'Another night', anotherLine: 'Up to the house. See what people have written.', anotherPlain: 'Up to the house, and back tomorrow.', same: 'The same night again', nextIs: 'Next',
  goDeeper: 'The next stair, heavier again. You keep everything.',
  back: 'Not yet', takePlain: 'A plain night', tomorrow: 'For tomorrow night. Tonight has its own candle.', carries: 'Your things, the cupboard and your pennies come with you.',
  sittingOne: 'candle in one sitting', lastNames: 'They have gone home',
} as const;
