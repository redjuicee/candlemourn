/**
 * What the four of the Late House say about things that have happened, by the topics of game/remarks.ts; the five short threads, one
 * for each class; and what Ida tells by the fire once she has her name back. House rules are in docs/LORE.md; no imports but types.
 *
 * At most 70 characters a line. Nobody says what Ida is to you, and none of the others says her name.
 */
import type { SetId } from '../data/finds.ts';
import type { ClassKey } from '../ids.ts';
import type { EveningLine, NpcKey } from '../text.ts';

export type RemarkId = 'three' | 'harvey' | 'hester' | 'field' | 'weir' | 'beaten' | 'letters' | 'thursday' | 'letter' | 'sitting' | 'beloved' | 'remembered' | `set.${SetId}` | `first.${ClassKey}`;

/** Several lines under one name are said in turn. */
export const REMARKS: Readonly<Record<RemarkId, Readonly<Partial<Record<NpcKey, readonly string[]>>>>> = {
  // The Weir, once she has been there. All of these have to be true before its candle is out and after.
  weir: {
    ida: ["You're wet through. The other boots are by the fire."],
    bess: ['That is river. It dries stiff. Hang it up, do not fold it.'],
    tobit: ['You smell of river. I had a fiddle in that smelled like that.'],
    maud: ['They paid for their candles in eels, down there. Yes, live ones.'],
  },
  hester: {
    ida: ['She sent the flour up on Fridays. Always a handful over.', "I can hear the river from the step now. It had gone very quiet."],
    bess: ['I cut that boy a coat with growing room. She paid in advance.', 'I made her a black one that winter. She never came to try it on.'],
    tobit: ['I have a drawer of boys\' hats. All of them one size too big.', "You're dripping on the case. Go on. It's clean water now."],
    maud: ["The boy's candle was one of mine. It was meant to take an evening.", 'Yes, she asked me how long it would burn. I told her the truth.'],
  },
  field: {
    ida: ["There's straw in your hair. No, leave it. It suits you."],
    bess: ['Chaff. It gets into a seam and it is there for good.'],
    tobit: ['Is it still light over there? I had their sundial in. Stuck.'],
    maud: ['No, wax will not set out there. It is always too warm an evening.'],
  },
  harvey: {
    ida: ["Is he in, then? Good. She'll have kept him something.", "I always call twice. People don't hear the first one."],
    bess: ['He had one good shirt. She ironed it Saturdays, whether or no.', 'Nan Tull had me let his waistcoat out. He blamed the wash.'],
    tobit: ["Two plates, no chips. They came in together. I won't part them.", 'A whetstone came in, worn right through. I gave full price for it.'],
    maud: ['Hers was a broad one. It would have burned until he came in.', 'What did she say? No, do not tell me. It was to him.'],
  },
  three: {
    ida: ["That's three, then. Sit down. You needn't do anything at all.", "They could have come here, all three of them. There's chairs."],
    bess: ['Three, and you still carry that shoulder low. Come here.'],
    tobit: ['Three candle ends, on my counter, no name. Were they yours?'],
    maud: ['I poured all three. I thought that you ought to know.'],
  },
  // She went out, and is back.
  beaten: {
    ida: ['I saw it dip. I put two logs on.', 'Never mind how. Sit. Eat that.', 'It was only low. Low is not out.'],
    bess: ['That has been through it. You were inside it at the time.', 'I can mend the front. What happened to the back?', 'Cold water for blood. Tonight, not tomorrow.'],
    tobit: ["I don't know you, but I know a dent when I see one.", "What's been dropped once is what lasts. Ask any of these.", "Lost something? It'll be where you fell. It generally is."],
    maud: ['It goes out, you trim it, you light it again. That is all.', 'I spoiled a whole batch once. In the morning I lit the pot again.', 'No, I never blamed the wick.'],
  },
  // More than one candle in a night.
  sitting: {
    ida: ['You missed breakfast. We can have it for supper.', 'I kept the pan warm. Then I kept it warm again.', "How many was that? I'd got the good cups out by the third."],
    bess: ['You have not slept in that. I would see it.', 'The heels have gone. How far down does it go?', 'Out all night, and the hem held. I will say no more.'],
    tobit: ['It was dark when you went out. Or that was somebody else.', "There's a chair goes with that clock. Sit in it. No charge.", "You've been up all night. It's the lantern that tells me."],
    maud: ['Two in a night was my limit. Then I dropped things.', 'Yes, that is daylight.', 'Give me the stubs. That is half a candle you have there.'],
  },
  // One of the well-remembered was finished tonight.
  remembered: {
    ida: ['There was a knock, and nobody there. A cabbage, on the step.', 'Somebody people talk about, was it? You look talked at.', "They'll tell that one's stories till Christmas now."],
    bess: ['A big funeral, that. I would have wanted more black.', 'I still have the measure of that one. Generous in the arm.', 'People will be in for something to wear. I had better start.'],
    tobit: ['Now, that one I remember. Two clocks, a good one and a bad one.', 'Everybody who comes in has a story about that one. The same story.', 'Somebody wants a thimble back that they sold me. So it has started.'],
    maud: ['The well-liked ones burn slower. There is more to say.', 'You go on saying a name, and it sets hard.', 'No, I would not have stood that near with a ladle.'],
  },
  // All four of somebody's things, and she has them on.
  'set.voss': { maud: ['Hanne Voss saw them in and I saw them out. We used to nod.'] },
  'set.wroe': { tobit: ["All Enoch Wroe's. He'd have read you the ticket on every one."] },
  'set.slate': { bess: ["Una Slate's Monday black. She had the pins out by Tuesday."] },
  'set.thorpe': { ida: ["Addy Thorpe's, all of it. I can smell onions. Go on, sit."] },
  'set.tasker': { bess: ["Old Fen's cardigan. He was born wanting one."] },
  'set.pellow': { tobit: ["Ivy Pellow's best, and out of the box at last. Quite right."] },
  beloved: {
    ida: ['Somebody was fond of that. You can see where they held it.'],
    bess: ['Nine people have mended that. I would not change a stitch.'],
    tobit: ["I can't put a price on that. I've tried. I keep writing down names."],
    maud: ['It is warm, that one. No, it was warm when you came in.'],
  },
  // The first candle each of the five has put out.
  'first.mourner': { bess: ['You sit well. Most people fidget, and it shows in the seat.'], tobit: ['You put candles out? I sell the other end of that trade.'] },
  'first.ringer': { ida: ['I heard that. I stood at the sink and counted.'], bess: ['You ring from the legs. The rest of them ruin their shoulders.'] },
  'first.sexton': { tobit: ["I've had that spade in twice. It never stops long."], maud: ['I never saw where they went after. You did. Was it dry?'] },
  'first.teller': { ida: ["They've been in the lavender. Tell them they're welcome."], bess: ['There is a bee in my pins. I am working round it.'] },
  'first.bidder': { ida: ['You asked, and they came. Well, they would.'], maud: ['They all came? Every one? And who stood at the back?'] },
  letter: { ida: ["There was a letter in your coat. I've put it in the book.", 'Another letter. I had to iron it. It is in with the rest.', "I read that last one. I'm sorry. No, I'm not."] },
  letters: { ida: ["That's all twelve. The last one went astray. It got there."] },
  thursday: { ida: ['He had his soup standing up. He said he was expected Thursday.'] },
};

/** On which nights of each class the next line of its thread is due. */
export const THREAD_NIGHTS = [3, 6, 10, 15] as const;
/** By ClassId: who tells it, and what. One line, then nothing for some nights. */
export const THREADS: readonly { readonly who: NpcKey; readonly lines: readonly [string, string, string, string] }[] = [
  { who: 'ida', lines: [
    'When the old dog was going, somebody small sat up with her.',
    'I said come to bed, she will not know. I was told to hush.',
    'By morning that dog had the blanket, and the pillow as well.',
    'I thought, well, there is somebody who will be wanted.',
  ] },
  { who: 'tobit', lines: [
    'That bell was bought off me by somebody with flour on her sleeves.',
    'She had me ring it in the lane while she walked off up the hill.',
    'She got right to the top before she waved.',
    'She said it was so that she would hear somebody coming home.',
  ] },
  { who: 'bess', lines: [
    'We have had all the same customers, you and I.',
    'I cut mine a hand too long at the hem. They like to be tucked in.',
    'Most diggers fold it under. With one of them there was always room.',
    'You do dig them a little wide. I never said thank you.',
  ] },
  { who: 'maud', lines: [
    'You mentioned it, then? What did they say? No. Give me a minute.',
    'I had a hive behind the Pouring Hall. I left without telling them.',
    'You have to tell them, you know that. Or they go as well.',
    'There are bees in my wall since Tuesday. I told them. It took a while.',
  ] },
  { who: 'tobit', lines: [
    'All those names, and you carry them in your head? How?',
    "Do my wife's. No, wait. Green hat. I'll get there.",
    "I've got it on a ticket. It's in the case, in with the rings.",
    'Alma. I said it at breakfast. Forty years. She had to sit down.',
  ] },
];

/** The evenings after IDA_EVENINGS, one a night in the same way. She has her name by now. Nobody but her and what you notice says anything. */
export const IDA_LATER: readonly (readonly EveningLine[])[] = [
  [
    { by: 'noticed', line: 'The second cup has a chip in the rim, just where your lip goes.' },
    { by: 'ida', line: "You'll know where everything is, then. The spoons have moved." },
    { by: 'noticed', line: 'There are eleven calendars behind the door, one over another.' },
    { by: 'ida', line: 'Oh, those. I liked the pictures.' },
  ],
  [
    { by: 'ida', line: 'There was a boy used to come up with the flour. Wat, from the mill.' },
    { by: 'ida', line: 'He ate standing up. He had things to see to, he said.' },
    { by: 'ida', line: 'When I heard, I walked down there with a pie.' },
    { by: 'ida', line: "Hester took it at the door. She said he'd have it when he came in." },
    { by: 'ida', line: 'And I said yes. I said, it wants ten minutes in the oven.' },
  ],
  [
    { by: 'ida', line: 'Nan Tull came over for yeast, Wednesdays. She would stop an hour.' },
    { by: 'ida', line: "Harvey fetched her with the cart, and wouldn't get down from it." },
    { by: 'ida', line: 'So I took his tea out to him, and he drank it holding the reins.' },
    { by: 'ida', line: 'She used to look at me over the top of the horse.' },
    { by: 'noticed', line: 'There is yeast in a cup on the sill. It is Wednesday.' },
  ],
  [
    { by: 'ida', line: 'He stopped here once without her. Late in the year, pouring.' },
    { by: 'ida', line: 'He had Hester up beside him, with something alight under her coat.' },
    { by: 'ida', line: 'They were on their way to the abbey, to ask him how it is done.' },
    { by: 'ida', line: 'I gave them soup. She sat there, and looked at my fire.' },
    { by: 'ida', line: "She said, who's that for? I said, somebody who's late." },
  ],
  [
    { by: 'ida', line: 'They came by again at first light. They had been shown.' },
    { by: 'ida', line: 'You feed it, and it stays. She told me twice, like a recipe.' },
    { by: 'ida', line: 'I should have said something. I buttered them some bread.' },
    { by: 'noticed', line: 'She turns your cup, so that the handle is on your side.' },
    { by: 'ida', line: 'You keep a light in for whoever is coming home.' },
    { by: 'ida', line: 'The others you see to the door, and you hold it up for them.' },
  ],
  // Who lit the lantern: docs/LORE.md, "The lantern". It has to agree with the third evening and with THREE in words/harvey.ts.
  [
    { by: 'noticed', line: 'She has your lantern down off its hook, to do the glass.' },
    { by: 'ida', line: "I never used to have a fire. There was only me. I'd eat cold." },
    { by: 'ida', line: 'Then one night there was a bread basket on the step, and no bread.' },
    { by: 'ida', line: 'Well, you can\'t have that in the cold. So I lit it.' },
    { by: 'ida', line: "That's all that is, in your lantern. It's the same fire." },
    { by: 'noticed', line: 'She breathes on the glass, and rubs it, and gives it back to you.' },
  ],
];
