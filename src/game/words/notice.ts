/**
 * Every word of the Night of the Notice (docs/NOTICE.md). House rules are in docs/LORE.md: at most 72 characters a line, plain letters, and never who anybody
 * was to anybody. The first half is six tradespeople who are early for a job; in the second there is less and less to say. Lists that go by class are in the
 * order of ClassId: Mourner, Ringer, Sexton, Teller, Bidder, Sin-Eater. Whoever is played says nothing; the others talk to her or him, so no line says he or
 * she of them. No imports.
 */

/** The paper itself, as it was written. A line with `out` was written and then struck through, not very hard. */
export const PAPER: { readonly head: string; readonly lines: readonly { readonly text: string; readonly out?: true }[]; readonly foot: string } = {
  head: 'Wanted, for one night, a whole funeral.',
  lines: [
    { text: 'One to sit. One to ring. One to dig.' },
    { text: 'One to tell the bees, and one to go round the doors.' },
    { text: 'It is a small one. It should not take long.', out: true },
    { text: 'Good candles, and supper after. Come up before dark.' },
  ],
  foot: 'Ask at the Long Vigil.',
};

export const NOTICE_UI = {
  /** On the inside of the door at home. */
  sign: 'A notice', signUnder: 'on the inside of the door',
  /** Said when it hangs there and nobody has read it yet, once an evening. */ hangs: 'Something has been pinned to the inside of the door.',
  title: 'The notice', ida: ['It lay on the table for years. I thought I had better hang it up.', 'You can read it, if you like. I know how it goes.'],
  read: 'Read it to the end', leave: 'Leave it where it is',
  /** What kind of an evening it is, before it. No numbers, and no riddle: nothing is lost by it. */
  what: 'An evening that has been. Nobody can win it. You can only be a long time about it.',
  loses: 'You come with everything you have, and you will have it again in the morning.',
  /** From the second time on. # is a time. */ longest: 'You held on for #, the longest time.', again: ['It says the same as it did.', 'It has not got any longer.', 'You know how it ends. You go up all the same.'],
  /** Over the two that are offered. */ offer: 'Let one of them go', other: 'The other one stays with you.',
  /** Said once, when the bar begins to go. */ begins: 'It is going. Hold on to what you can.', begins2: 'Stand in your own light. It goes more slowly there.',
  leaf: 'The notice', under: 'One night, and six who were early for it',
} as const;

/** By room: how it names itself. */
export const ROOMS: readonly { readonly name: string; readonly under: string }[] = [
  { name: 'The Porch', under: 'before dark, as asked' },
  { name: 'The Pouring Hall', under: 'every mould full, and still warm' },
  { name: 'The Row of Names', under: 'all of them there, and all spelt right' },
  { name: 'The Belfry', under: 'somebody has let go of the rope' },
  { name: 'The Ninth Stair', under: 'eight steps, and a gap' },
  { name: 'The Keeping', under: 'somebody is busy' },
];

export interface NoticeText {
  /** As they come up into the porch. Two, by turns from one telling to the next. */ readonly comes: readonly [string, string];
  /** To each of the others, by ClassId, about their trade. */ readonly of: readonly (string | null)[];
  /** In the first fight, and before the stair. */ readonly feast: readonly [string, string, string];
  /** What they ask, and what they say when nobody answers. After that nothing. */ readonly asks: string; readonly then: string;
  /** The last of the five, at the door: what they would have liked to be asked; and then they have forgotten that. */ readonly would: string; readonly lost: string;
}
export const SIX: readonly NoticeText[] = [
  { comes: ['Good evening. I am the one who sits. Is there a chair, do you know?', 'I was told before dark. I brought my own cushion.'],
    of: [null,
      'You are the bell. I shall have to shout the sad bits, then.',
      'You have earth on you already. Has it started?',
      'Are those with you? They are very welcome. Are they paid by the head?',
      'You are the one with the list. I am hardly ever on it. I am just there.',
      'You came round by the back. There is a front, you know. We all used it.'],
    feast: ['One at a time, please. I can only sit with one at a time.', 'They were finished. Somebody finished these properly.', 'I have never seen it so well lit. I could get used to that.'],
    asks: 'Whose is it? I always ask whose it is.', then: 'I shall just sit here until somebody says.',
    would: 'I should have liked to be asked how it was for me.', lost: 'It was something about a chair.' },
  { comes: ['Ringer. Where is the rope? I like to have a look at the rope first.', 'It said a whole funeral. I said, who else is there?'],
    of: ['You will want it slow. You all want it slow.',
      null,
      'If the hole is not ready when I stop, I am not starting again.',
      'They are humming flat. No offence. A shade flat.',
      'You went round with your knuckles? The whole valley? I have a bell.',
      'I know that coat. I see it from above. It goes home by the wall.'],
    feast: ['This is more than one. Nobody said there was more than one.', 'Mind out on the left. And on the right. Mind out generally.', 'Good bells, these. Listen to that. That is money.'],
    asks: 'How many was it? I had it a moment ago.', then: 'You cannot stop in the middle. It is not a place to stop.',
    would: 'Nobody asked me what I would ring for.', lost: 'It was a time of day. It had gravy.' },
  { comes: ['Sexton. I have had a look at the ground. It is all stairs.', 'They said to bring my own spade. As if I would use theirs.'],
    of: ['Will you be long? Only it fills up if it rains.',
      'So it is you. My sides fall in when you do the big one.',
      null,
      'I shall want to know where you are putting those. I dig by ear.',
      'You asked four hundred last time. Two came. I counted the hats.',
      'You go in before me. I never knew who it was. I thought it was a cat.'],
    feast: ['I dug for this one. I know I did. I know the shoulders.', 'Nobody tells me anything. How deep do they want forty?', 'Somebody has swept in here. Right into the corners.'],
    asks: 'What was it I had to dig?', then: 'It will have been a hole. It is generally a hole.',
    would: 'They could have asked me what is going on top.', lost: 'Yellow. They were yellow, and early.' },
  { comes: ['I am to tell the bees. I brought them, so that they need not wait.', 'It is only us. Do not get up. They hate it when people get up.'],
    of: ['You talk to whoever is gone. I do the ones with stings.',
      'You are a loud one. They heard you from the ford. They packed.',
      'They say you hum. They say, not badly, for one of your size.',
      null,
      'I like your ribbon. So do they. I am sorry about your ribbon.',
      'They know you. You always say good evening. Hardly anybody does.'],
    feast: ['Nobody has told these. Look at them. Nobody has said a word to them.', 'Not the hair. Go for the wax, my dears. You like wax.', 'They want to know if it is always like this. I said, I think so.'],
    asks: 'I had something to tell you. What was it?', then: 'They have gone quiet. They are waiting for me to say.',
    would: 'I would have liked somebody to tell me something.', lost: 'Only a small thing. About some washing.' },
  { comes: ['Good evening. You are all expected. I should know, I did the asking.', 'I am a little early. One stands about in the lane and then one is late.'],
    of: ['I have told everybody that you will be very moving.',
      'I said, when you hear the bell. You will ring it, will you not?',
      'Would you leave that outside? No. No, of course you would not.',
      'I have you down as one, and guests. How many guests is that?',
      null,
      'I am so sorry. There was no door to knock at. I did look.'],
    feast: ['I did not ask these. I should like that understood.', 'Good evening. Good evening. No, do sit down. Oh dear.', 'This will be a very full room. I am rather proud of it.'],
    asks: 'Was I asked, or did I ask you?', then: 'There is a list. I am sure to be on the list.',
    would: 'Nobody has ever asked me to supper, you know.', lost: 'I had said yes. I had it written down as yes.' },
  { comes: ['The notice did not say me. It never does. I thought I had better come.', 'Do not mind me. Is there a back door? There is generally a back door.'],
    of: ['You leave me a bit of the candle to eat by. I had noticed.',
      'I come when you stop. No hurry. I had a turnip on the way.',
      'We have the same hours. I go off as you come on. I leave you the gate.',
      'They sat on my plate once. They were very civil. They left some.',
      'You looked for my door. I was behind the hedge. I should have said.',
      null],
    feast: ['Has nobody fed these? Forty, and not a crumb on the table.', 'I will have that one. No, go on, you have it. I ate.', 'Is this supper, do you think? Or is supper after?'],
    asks: 'Did I eat already?', then: 'It must have been good. I cannot taste a thing.',
    would: 'You could have asked if I was still hungry.', lost: 'There was a plate. Somebody had put a plate over it.' },
];

/** What goes over from each of them to whoever is still on her feet, by ClassId. */
export const GIFTS: readonly { readonly name: string; readonly does: string; readonly gone: string }[] = [
  { name: 'What the Mourner knew', does: 'The finished burst, and those beside them go too.', gone: 'So that somebody sat with them.' },
  { name: 'What the Ringer knew', does: 'Every blow of yours rings, and they slow to hear it.', gone: 'So that people looked up.' },
  { name: 'What the Sexton knew', does: 'Whoever falls leaves a stone, and the others go for that.', gone: 'So that there was a place for it.' },
  { name: 'What the Teller knew', does: 'Bees go out with everything you do.', gone: 'So that nobody heard it from a stranger.' },
  { name: 'What the Bidder knew', does: 'Whoever comes too near is shown back to the door.', gone: 'So that nobody stood there alone.' },
  { name: 'What the Sin-Eater knew', does: 'A third of what hurts you is eaten.', gone: 'So that they could go with nothing owing.' },
];

/** What each skill was for, said when it goes: by class, then by its place on the bar (Bar in ids.ts; the seventh is the step, the eighth the oil, which stays). */
export const WAS_FOR: readonly (readonly string[])[] = [
  ['For whoever could not put it down.', 'For saying it across a whole room.', 'So that nobody sat in the dark.', 'It was quick, and it was kindly meant.', 'A light, for where you could not stay.', 'Morning. They always asked if it was morning.', 'For going out without waking anybody.', 'Oil. For whatever squeaked.'],
  ['To let them know.', 'For weddings. It was mostly for weddings.', 'So that the far farms heard.', 'So that it did not hurt.', 'To get the weight of it moving.', 'Nine. Somebody always lost count.', 'To leave room for the next one.', 'Oil. For whatever squeaked.'],
  ['So that there was somewhere to go.', 'The first one down. It was always loudest.', 'Square corners. They had earned square corners.', 'So that people knew where to stand.', 'So that they came in by the front.', 'So that it did not stay open.', 'To see that it was dry.', 'Oil. For whatever squeaked.'],
  ['So that nobody had to guess.', 'So that they sat down first.', 'So that they had a house too.', 'For after. There should be something after.', 'So that they could wear one as well.', 'She was told first. That was only manners.', 'For leaving before you were thanked.', 'Oil. For whatever squeaked.'],
  ['So that somebody came to the door.', 'Because nobody comes who is not.', 'So that nobody carried it alone.', 'So that whoever it was could cry.', 'He knew the way. You only sat.', 'So that every chair was taken.', 'For getting out again with your hat.', 'Oil. For whatever squeaked.'],
  ['For what you were about to receive.', 'What was left out for you.', 'So that there was nothing over.', 'For when you had had enough.', 'So that it was not on theirs.', 'So that nobody went with something owing.', 'Before anybody had to ask you to.', 'Oil. For whatever squeaked.'],
];
/** The rest of what is on the picture, from Held.Numbers on (data/notice.ts): numbers, map, names, bar. */
export const PARTS: readonly { readonly name: string; readonly was: string }[] = [
  { name: 'How much is left', was: 'You never did like to count.' },
  { name: 'The way you came', was: 'There were stairs in it.' },
  { name: 'What they were called', was: 'Everybody had one, when you came in.' },
  { name: 'Where you kept things', was: 'It was all in its place.' },
];

/** She has had the ladle for a week. */
export const NUN: readonly string[] = ['The one who had this ladle went last week. She did not say why.', 'There is one short on that shelf. I expect they know.', 'I only pour. Mind the drip, it is a new floor.'];
/** The monks, who have work to do. */
export const MONKS: readonly string[] = ['Mind your sleeves. That lot is still soft.', 'Forty since Lady Day. We are very nearly level.', 'The chairs are through there. No, take one. Take two.'];
/** Osmer, in the order he says them, one for each turn of the night. He is polite, and he is not listening. */
export const OSMER_THEN = {
  hall: 'You found it. Good. The door sticks. I shall not be a moment.', takes: 'Only the one. There are so many, and they do go out so.',
  bells: 'I have asked them to stop. It is a little late for bells.', names: 'Yes. They can come down now. Nobody will be reading them.',
  stair: 'It was good of you all to come. I do not think it will be needed.',
  keeping: 'Quietly now. Would one of you shut the door?', busy: 'You must be tired. So am I. Do sit down, there is nothing to do.', last: 'Leave the light, would you. No. Take it. I have one.',
} as const;
/** While the bells still ring, when they stop, and when nobody has said anything for a time. */
export const AROUND = {
  bells: 'Bells, over your head. Somebody is good at it.', stopped: 'They have stopped. It was not the end of anything.',
  names: 'The far end has gone dark. It is only the names that have gone.', alone: 'There is nobody beside you. There was, on the stair.',
  /** By herself, down the eight steps. */ down: ['You have a lantern. You must have brought it.', 'Eight steps. You are glad when it is the last.', 'It is nearly light. There is a road, so you take it.'],
} as const;

/** The last page. */
export const MORNING = {
  title: 'Morning', road: 'A road, and a house with smoke.',
  text: 'You came out at breakfast time and could not have said where you had been. Somebody put a log on.',
  held: 'You held on for', best: 'The longest yet', bestWas: 'The longest was', last: 'The last thing you let go of', beside: 'Beside you on the stair', none: 'Nobody could say',
  keep: 'It was in your hand when you came out', stronger: 'You held it longer this time. It is worth more.', again: 'Read it once more', home: 'Go in',
  /** By how long it was held: under 60 s, 120 s, 180 s, and longer. */ after: ['It does not take long. It did not take them long either.', 'Longer than he had put aside for it.', 'He looked round once. Nobody has ever made him look round.', 'The candle got tired before you did. It never told anybody.'],
} as const;
/** Seconds from which each of MORNING.after holds. */ export const AFTER_FROM = [0, 60, 120, 180] as const;

/** What lies in the cupboard afterwards, by ClassId: whatever was still in the hand. */
export const KEEPS: readonly { readonly name: string; readonly line: string }[] = [
  { name: 'The Stub You Came Out With', line: 'You do not know whose it is. You have not thrown it away.' },
  { name: 'A Yard of Bell Rope', line: 'Cut, not torn. It is still warm at one end.' },
  { name: 'A Pocketful of Good Earth', line: 'There is something in it. You have been told to wait for April.' },
  { name: 'The Bee That Stayed', line: 'It was asleep in your cuff. It has not told you anything.' },
  { name: 'A List, Folded Small', line: 'Six names, in your own hand. You have never met any of them.' },
  { name: 'Half a Crust in a Handkerchief', line: 'You do not leave half. You must have been called away.' },
];

/** The leaf in the register. # is a number or a time. */
export const LEAF = {
  told: ['Not yet', 'Told once', 'Told # times'], longest: 'Longest, by who was out', never: 'has not read it', beside: 'Last beside you', times: ['', 'once', '# times'], nobody: 'Nobody, so far.',
  under: 'It is the one night in this book that nobody wrote down at the time.',
} as const;
export const NOTICE_DEEDS: Readonly<Record<string, { readonly name: string; readonly line: string }>> = {
  notice: { name: 'Before Dark, as Asked', line: 'Read the notice on the door to the end.' },
  heldOn: { name: 'He Looked Round Once', line: 'Hold on for a long time in the Keeping.' },
  sixRead: { name: 'Six Were Early', line: 'Read the notice as each of the six.' },
};
/** What Ida says of it from the second time on. */
export const IDA_AGAIN: readonly string[] = ['You have it by heart. Go on, then. I will keep this warm.', 'I would sit with you while you read. I know. I will be over here.', 'It is only paper. Wipe your feet when you come back in.'];
/**
 * What stays different once it has been told to the end: what each of the five says at the long table from then on, by ClassId, in place of what they always
 * said (COMPANY_TEXT.ask). They cannot remember it, and it has not quite gone.
 */
export const SINCE: readonly string[] = [
  'I dreamt of a chair last night. My own cushion was on it.',
  'I woke up with a tune. Six parts. I only ever ring the one.',
  'I had good earth under my nails this morning. It was still warm.',
  'The bees say it was all lit up. I said, where? They will not say.',
  'I looked for you on my list. You were down already, in ink.',
  'You smell of candles. Did we eat? I think we very nearly did.',
];
