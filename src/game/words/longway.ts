/**
 * Everything that is said on the Long Way Home (docs/LONGWAY.md): the arms of the post, the twelve who may be walked, the last gate, the doors. Plain, dry,
 * tender, a little out of breath, and no joke at anybody's expense. Walkers go by their number in WALKERS (0 the baker to 11 nobody knows), arms by RoadKind,
 * the last gate by LAST. Lines have at most 72 letters. No imports.
 */

/** What an arm of the post says, by the kind of the room it points to. The order is that of `RoadKind`; `mark` is the drawing in ui/nights/longmarks.ts. */
export interface ArmText { readonly word: string; readonly line: string; readonly mark: 'way' | 'name' | 'light' | 'bench' | 'cart' | 'hold' | 'blank' | 'home' }
export const ARMS = {
  fight: { word: 'In the way', line: 'Somebody on the road. They leave pennies.', mark: 'way' },
  named: { word: 'One with a name', line: 'Somebody well remembered. They leave a find.', mark: 'name' },
  walker: { word: 'Wants walking', line: 'A light by the wall. A few to see off first.', mark: 'light' },
  bench: { word: 'Sit a minute', line: 'A bench, and nobody on it. Rest, or put a light right.', mark: 'bench' },
  cart: { word: 'Tobit, with the cart', line: 'Three things, for what you found tonight.', mark: 'cart' },
  narrow: { word: 'Hold on to each other', line: 'No fight. Pennies for everybody who gets over.', mark: 'hold' },
  unknown: { word: 'Not on the map', line: 'Nobody has been. Or nobody has said.', mark: 'blank' },
  last: { word: 'Nearly there', line: 'You can see a window from here.', mark: 'home' },
} as const satisfies Record<string, ArmText>;
export type ArmId = keyof typeof ARMS;

/** The three trades of whoever is walked, by Kin (data/longway.ts); two of one, and three of one, do more (KIN_STRENGTH, KIN_GIFT). */
export const WORKS = [
  { name: 'From the hearth', two: 'Two from the hearth: each gives half as much again.', three: 'Three from the hearth: and a little of your life back at every post.' },
  { name: 'From the field', two: 'Two from the field: each gives half as much again.', three: 'Three from the field: and your hand is heavier.' },
  { name: 'From the water', two: 'Two from the water: each gives half as much again.', three: 'Three from the water: and all of them duck once more.' },
] as const;

export interface WalkerText {
  readonly name: string; /** Under the name. */ readonly line: string; /** What is had of them while their light burns, in one sentence and no number. */ readonly gift: string;
  /** As they fall in behind her; as somebody else's light goes out; as their own does; at a bench; at their own door. Never one of them twice in one road. */
  readonly joins: readonly string[]; readonly other: readonly string[]; readonly own: readonly string[]; readonly bench: readonly string[]; readonly door: readonly string[];
}
export const WALKERS: readonly WalkerText[] = [
  {
    name: 'Tabitha Hobday', line: 'who baked for the whole lane, and ate the burnt one', gift: 'Stand still for a moment, and you heal a little.',
    joins: ['You are going up? I have a loaf under this. It is still warm.', 'I would have gone by myself. I got as far as my hat.'],
    other: ['Sit on something dry. Somebody will be along.', 'Keep your hands in your sleeves, love. I have left you the heel of it.', 'That is one place too many laid. I shall leave it laid.'],
    own: ['No, go on. I have the loaf for company.', 'I shall sit here. It is a good wall. Somebody always comes.'],
    bench: ['Move up. There is butter, if nobody is proud.', 'You never see a person sit down as if they meant it.'],
    door: ['That is my step. It wants doing.', 'I can smell that it has caught. I had better go in.'],
  },
  {
    name: 'Eli Scully', line: 'who drummed the others up the hill, and home after', gift: 'Every eighth blow lands like a big one.',
    joins: ['I can keep us in step. I will do it quietly.', 'They said I could stop. I only stopped out loud.'],
    other: ['I shall leave a gap where that one goes. In the drumming.', 'We will be out of step for a bit. That is all right.', 'I will count that one in tomorrow.'],
    own: ['It is only the light. I can still hear you.', 'You go on. I will drum until you are round the corner.'],
    bench: ['Is this a long rest or a short one? It matters, for the drum.', 'My arms are not tired. I just like the bench.'],
    door: ['Left, right, and in. That is us.', 'Can I do one loud one? Just on the step.'],
  },
  {
    name: 'Ann and Lucy Coll', line: "who mended nets, and finished each other's sentences", gift: 'Every fourth skill of yours is said twice.',
    joins: ['We would have come sooner, only she', 'I could not find the other one, and she was behind me.'],
    other: ['That one was only saying. What was it? I had the first half.', 'Do not look round. They hate it when you look round. I looked round.', 'Tell them to keep their feet up. They know. Tell them anyway.'],
    own: ['We are both here. That is most of it. Go on.', 'It is only dark. We have had words in the dark for years.'],
    bench: ['You sit. No, you sit. There, now we are both standing.', 'It was never far, it was only that. Yes. It was only that.'],
    door: ['After you. After you. We shall be here all night.', 'She left the lamp on. I told her to. Good.'],
  },
  {
    name: 'Rufus Lanyon', line: 'who rowed people over, and always walked home himself', gift: 'Your step carries you further.',
    joins: ['I know the way over water. You had better do the rest.', 'It is a dry crossing, then. I shall try not to mind.'],
    other: ['I never lost one yet. I went back for them. We go back for them.', 'Mark the place. There is a white stone. There, that is marked.', 'One less aboard. She will ride high until we fetch them.'],
    own: ['I have sat out worse on less of a bank. Go over without me.', 'Do not turn round here. It is a bad place to turn.'],
    bench: ['Shipped oars, we used to say. It means what this is.', 'My feet have never been so dry. I do not trust it.'],
    door: ['Here we are, then. Mind the gap. There is no gap. Mind it anyway.', 'There is nothing to pay. There never was, coming this way.'],
  },
  {
    name: 'Winifred Threlfall', line: 'who walked her hives up to the heather every August', gift: 'Her bees sting whoever stands too near you.',
    joins: ['They would like to come as well. They will be no trouble to you.', 'Do not flap at them. They only want to know who you are.'],
    other: ['I have told them. They have gone quiet about it.', 'Two of them have stopped behind to sit with that one.', 'Somebody will come up with a light. They always know, with a light.'],
    own: ['They will go on with you a bit. Then they will come back to me.', 'It is warm enough here. You would be surprised how warm they are.'],
    bench: ['They like a bench. It is about their size, a bench.', 'I told them how far it was. They thought it was nothing.'],
    door: ['The hive is on the left. I shall tell them first, and then the kettle.', 'They have gone in ahead of me. That is manners, for bees.'],
  },
  {
    name: 'Barney Trimble', line: 'who knocked the lane up at five, with a long stick', gift: 'Your first blow on anybody counts double.',
    joins: ['I was only going to knock. Then I saw that it was you who was late.', 'I have the stick. I can do an upstairs window from here.'],
    other: ['I shall knock for that one tomorrow. First on the round.', 'Let them lie. It is the first time anybody has let them lie.', "Five o'clock, I told them. They said to make it six."],
    own: ['Leave me the stick. I can reach the next post with it.', 'Nobody ever knocked for me. No, go on. I should like to see who does.'],
    bench: ['I do not sleep, as a rule. I sit like this, and look at the windows.', 'If I nod off, one tap. Not on the hat.'],
    door: ['It feels wrong not to knock. Would you mind if I knocked?', 'I shall sleep until they stop me.'],
  },
  {
    name: 'Selina Ormerod', line: 'who was there for all of them, at the other end', gift: 'Once on this road, she gets you up again.',
    joins: ['Hold my bag. Not like that. There, now we are friends.', 'I have walked this road at every hour there is. Never with company.'],
    other: ['That one is only winded. I know the look. Up in the morning.', 'I had that one out in the world in ten minutes. No patience, even then.', 'Breathe out. In looks after itself. That goes for all of you.'],
    own: ['Do not fuss. I tell people not to fuss for a living.', 'I am all right. I am sitting down. It is a very good idea, sitting down.'],
    bench: ['Put your feet up. I will not ask twice, I will just lift them.', 'I have waited on more benches than this. It is always worth it.'],
    door: ['There. That is everybody delivered but me. And now me.', 'I shall leave it on the latch. Somebody will want me at three.'],
  },
  {
    name: 'Zeb Haverill', line: 'who carried everything for everybody, and would not say it was heavy', gift: 'Pennies and finds come to your hand, and there are more of them.',
    joins: ['Give me that. And that. Have you only the one lantern? Give me that.', 'I have a hand free. I do not like it. Give me something.'],
    other: ['I could carry that one. I did offer. They said, not at my age.', 'I have their hat. They will want it tomorrow.', 'I will take what they had with them. It is nothing. It is a teapot.'],
    own: ['I have put it all down. It is quite a pile. Go on, it will keep.', 'Leave the bags. I will look after the bags.'],
    bench: ['I shall stand. If I put it down I shall only have to pick it up.', 'All right, I have put it down. Listen to that. That is my back.'],
    door: ['Could somebody get the door? I have my hands. Thank you.', 'I shall put it all away tomorrow. Where does a person put a hand?'],
  },
  {
    name: 'Percival Quennell', line: 'who was the whole choir, once the others had gone', gift: 'Your skills come back sooner for every light behind you.',
    joins: ['I can hum. I shall hum the low part, and you may think the rest.', 'It is better with five. It is quite good with two.'],
    other: ['I shall take that part as well, for tonight.', 'Leave the note open. Somebody will come in on it.', 'We go on from where that one stopped. That is how it is done.'],
    own: ['Do not stop. You are in the middle of a line.', 'I shall listen from here. One never gets to listen.'],
    bench: ['This is a rest. In music it counts. You have to count it.', 'There was a loud one next to me once. I would give a lot for him now.'],
    door: ['That is the last note. No, it goes on a little. There.', 'Good night. Good night. That was in three parts.'],
  },
  {
    name: 'Wilf Tiddy', line: 'who trimmed every lamp in the lane, and talked to them', gift: 'A light that has gone out comes back by itself, two stretches on.',
    joins: ['Mine is all right. I will just do yours. There.', 'I know which ones smoke. You get to know them.'],
    other: ['I will do that one again in a bit. It only wants a rest.', 'It is the wick, not the oil. It is nearly always the wick.', 'I have the matches. I have eleven. That is plenty.'],
    own: ['Well, that is funny. No, it is. You will see it later on.', 'I can see all right. I never had a light myself, going home.'],
    bench: ['Sit where the light is. That is what it is for.', 'If you all blow on your hands, blow the other way.'],
    door: ['They have left one lit. I never knew who did that. It was them.', 'I shall turn it down, and not out. You never know who is still coming.'],
  },
  {
    name: 'Elias Tranter', line: 'who was a very bad poacher, and let most of them go', gift: 'Nobody sees you until you are close.',
    joins: ['I was not here. If anybody asks. Well, all right, I was here.', 'Walk on the outside of your feet. I read that. It does not work.'],
    other: ['Quiet, now. That one is asleep. Everybody on their toes.', 'I will come back by the wood. I can never be found in that wood. Ask me.', 'I had a rabbit once for company. I shall send it round to them.'],
    own: ['I shall lie low. I have a gift for it, everybody trips on me.', 'Go on, before somebody comes. I should like somebody to come.'],
    bench: ['There is a pheasant behind you. No, let it. It has had a day as well.', "I always meant to sit on this one. It was always the keeper's."],
    door: ['By the front door. I have never been in by the front door.', 'There is something in my pocket. It is only a dormouse. It lives there.'],
  },
  {
    name: 'Nobody knows who that is', line: 'who did not say, and was asked in all the same', gift: 'Something else at every post.',
    joins: ['Is there room? I can walk at the back.', 'I do not think that I am on your list. I came anyway.'],
    other: ['I know what that is like. It is not so bad. Somebody goes past.', 'I shall remember that one. I am good at remembering other people.', 'Say the name again, would you? So that somebody has said it.'],
    own: ["You needn't come back. No? You are very kind.", 'It is all right. I have been somebody by the road before.'],
    bench: ['May I? Nobody is sitting here? Then it is me.', 'I nearly had it, just then. It began with a letter.'],
    door: ['Is this one mine? It has a light in it. Somebody has left a light in it.', 'They called me something, as the door went. Did you hear it?'],
  },
];

/** Said by anybody at all, going from one stretch to the next. */
export const ON_THE_WAY = [
  'Is it far? It was never far. It was only that you had to go.', 'Mind the root.', 'I had forgotten that gate.', 'Whose dog is that? Oh. It is a bush.', 'You can smell somebody\'s supper from here.', 'Are we all here? Say so if you are not.',
  'It gets lighter along this bit. It does not, but it feels it.', 'I used to run this. I used to run it with a jug.', 'Listen. No, it was us.', 'Do not walk so fast on my account. Well, a little slower, then.', 'There is a stone in my shoe. Leave it. It has come this far.', 'It is a good night for it.',
] as const;

/** Said over the narrow places as she comes to them, and once everybody is over: barrels on the hill, a flock, the tide on the planks. */
export const NARROWS = [
  { name: "The brewer's hill", line: 'They come down by themselves. Go when one is past.', over: 'All over. That was nine barrels, and nobody to pay for them.' },
  { name: "Somebody's sheep", line: 'They will not stop for you. Go between.', over: 'All over. One of them is looking back at us.' },
  { name: 'The wet planks', line: 'It comes and it goes. Go while it goes.', over: 'All over. Wring your hem out, nobody is looking.' },
] as const;

/** One of the dead has turned from her and goes for a light: whoever holds it says one of these, none twice in one road. */
export const CALLS = ['There is one here. It is looking at my light.', 'Behind you. I mean, behind us. Could you?', 'This one does not want you. It wants the lantern.', 'I am holding it as high as I can.', 'Somebody has hold of my sleeve.', 'If you have a moment.'] as const;
/** What each round asks of her that the one before did not: on the page of small jobs, and said as she sets out. */
export const ROUND_LINES = ['It is dark, and they are slow. Do not lose them.', 'They have seen the lights. Look behind you.', 'The wind is up all the way. When you hear it, walk.'] as const;

/** What is on a stretch that is not on the map, when it is not one of the others: by Scene (data/longway.ts), the table, the hat, the door, the lights. `well`, `ill`: how it went. */
export const SCENES = [
  { name: 'A table in the road', line: 'It is laid, and there is steam. Nobody is hiding.', does: 'Go up to it, and eat something.', well: 'That was for whoever came. You came.', ill: 'That was for whoever came. You came.' },
  { name: "Somebody's hat", line: 'It is on a post, and looks as if it is waiting.', does: 'Go up to it, or leave it.', well: 'There was somebody under it after all.', ill: 'It was his. They would like it put back.' },
  { name: 'A door, and no house', line: 'It is on the latch. There is a mat.', does: 'Go up and knock, or go round.', well: 'It opened. They had been wondering whether to.', ill: 'It opened. There are rather a lot of them in there.' },
  { name: 'All the lights at once', line: 'A lot of them, in the grass, and nobody holding any.', does: 'Go in among them. Mind your feet.', well: 'One of them came along. The others nodded.', ill: 'One of them came along. The others nodded.' },
] as const;

/** The last gate: whoever is worst that night. */
export const LASTS = [
  { name: 'The ones who were never asked for', line: 'They have heard there are people going home.', says: ['Is it us? Is it us this time?', 'There are such a lot of you. We could carry something.'], done: 'Well, come on, then. All of you. Wipe your feet.' },
  { name: 'The dog that thinks it is guarding you', line: 'It has been told to let nobody near you. That is everybody.', says: ['It has its back to you. It means well by you.', 'It will not let them past. Not even them.'], done: 'Good dog. That is enough, now. They are with us.' },
  { name: 'The wind', line: 'It has come down the road for the lights. Keep walking.', says: ['Behind me. Close. Keep a hand round it.', 'It is nearly at the wall. So are we.'], done: 'It has gone over the hill. It will want something else tomorrow.' },
] as const;

/** On the last page, by how many went in at the gate behind her, 0 to 5. */
export const ENDS = [
  'You came to the gate by yourself. They are all sitting by the road, and every one of them has a coat. You will fetch them tomorrow.',
  'One of them went in. The one window has made a long yellow piece on the grass, and you stood in that a while.',
  'Two of them went in, and could be heard through the wall, telling the same bit twice.',
  'Three windows. It is not many, for a street. It is a good many, for a walk.',
  'Four of them went in, one after the other, and each of them held the door for the next.',
  'All five. Somebody drew the curtains, and somebody else drew them back, to see you to the corner.',
] as const;
/** She went out on the road, or turned round. */
export const NOT_THERE = 'You did not get there tonight. They have turned round with you. It is only the one road, and it is still there.';

/** On Tobit's cart, by Ware (data/longway.ts): what he has with him this evening. */
export const WARES_TEXT = [
  { name: 'A swallow', line: 'One more drink for the road.' },
  { name: 'Half a pie', line: 'Gives you back a good part of your life. The other half has gone.' },
  { name: 'A whetstone', line: 'Your hand is heavier, for the rest of the road.' },
  { name: 'A drop of oil', line: 'Puts one light right again.' },
] as const;

/** What Ida says, giving her her lantern at the back door: the first time, later on, and once she has got all twelve of them home. */
export const IDA_ROAD = {
  first: 'Walk them up, would you. It is only the one road. It is only that it is long.',
  later: ['There are some at the back door again. They have their hats in their hands.', 'I have told them you are slow, and that you do not lose people.', 'Somebody was asking if it is far. I said that it was never far.', 'Take a scarf. I do not know who for. Somebody will not have one.'],
  all: 'That is all of them walked up, at one time or another. They still come to the door. I think they like the walk.',
} as const;

export const LONGWAY_UI = {
  stretch: 'Stretch # of %', behind: 'Behind you', nobody: 'Nobody yet', lit: 'Their light is burning', out: 'Sitting by the road. Fetched tomorrow.', choose: 'Which way?', change: 'Something else at every post. Now:',
  joined: '# walks with you', wentOut: "#'s light has gone out", again: "#'s light is burning again", gotUp: '# got you up again', full: 'Five is as many as you can hear behind you.',
  bench: 'Sit a minute', benchLine: 'One or the other. There is not time for both.', rest: 'Rest', restLine: 'You get back a third of your life.', mend: 'Put a light right', mendLine: 'Choose whose. They come and sit down by you.', noneOut: 'All of them are burning.', on: 'Go on',
  cart: 'Tobit, with the cart', cartLine: 'I am not open. I am only going the same way.', cartPoor: 'I would let you have it. I would, only then I should have to know you.', cartSold: 'Sold', pennies: '#', purse: "Tonight's pennies: #",
  home: 'Got home', homeOf: '# of %', none: 'Nobody', firstTime: 'For the first time', further: 'the road, # time', furthest: 'Furthest: #',
  page: 'Walked home', pageUnder: 'Twelve who did not like to go by themselves.', unknown: 'Somebody at the back door', unknownLine: 'With a hat in their hands.', times: 'Home # times', once: 'Home once', met: 'Has walked with you. Not home yet.', whole: 'All twelve of them have been walked up.', gifts: 'While their light burns',
  keys: '1, 2, 3', exit: 'The road will wait at the last post.',
} as const;
/** "4th" for the road that goes further. */
export const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`; // alloc-ok: on a page
