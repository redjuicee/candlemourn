/**
 * What the four of the Late House say about things that have happened, by the topics of game/remarks.ts; the six short threads, one
 * for each class; and what Ida tells by the fire once she has her name back. House rules are in docs/LORE.md; no imports but types.
 *
 * At most 70 characters a line. Nobody says what Ida is to you, and none of the others says her name.
 */
import type { SetId } from '../data/finds.ts';
import type { MendId } from '../data/house.ts';
import type { ClassKey } from '../ids.ts';
import type { EveningLine, NpcKey } from '../text.ts';

export type RemarkId = 'three' | 'harvey' | 'hester' | 'field' | 'weir' | 'beaten' | 'letters' | 'thursday' | 'letter' | 'sitting' | 'beloved' | 'remembered' | 'heavy' | 'coat' | 'known.abbey' | 'known.weir' | 'known.field' | 'school' | 'allbright' | 'known.school' | 'thaw' | 'snow' | 'perrin' | 'known.snow' | 'dog' | 'scarf' | 'others' | 'weather' | 'places' | `set.${SetId}` | `first.${ClassKey}` | `mended.${MendId}` | `asked.${string}`;
/** Those that are written here. What is said about the house itself is in words/mended.ts. */
export type WrittenId = Exclude<RemarkId, `mended.${MendId}` | `asked.${string}`>;

/** Several lines under one name are said in turn; where a topic goes by steps (game/remarks.ts), the second waits for the second step. */
export const REMARKS: Readonly<Record<WrittenId, Readonly<Partial<Record<NpcKey, readonly string[]>>>>> = {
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
  // The Ferry School. The first of these have to be true before its lamp is down and after. One of those she had long before has a shop: he knows the slate, and does not know why.
  school: {
    ida: ["There's chalk on you. And somebody has told you to stand up straight."],
    bess: ['Chalk. Let it dry, then brush it. People will rub.'],
    tobit: ["That's chalk. I can smell the stove. Isn't that funny? What stove?"],
    maud: ['A lamp, over there? No, not one of ours. Nobody ever asked us.'],
  },
  allbright: {
    ida: ["She had a light out too? Well. It wants doing.", "You want telling when they're in. It's only a head round a door."],
    bess: ["I let out Sim Tallis's coat for him. It was all in the arms.", 'Nine coats I cut for that school, one winter. All with room to grow.'],
    tobit: ["There's a slate I won't sell. The sum's wrong, and it's my hand.", 'Somebody saw me up the lane once, in a fog. I never got his name.'],
    maud: ['Yes, you can light one off another. It is the same flame after.', 'No, hers was not like the others. She only wanted them to see.'],
  },
  // The Round (docs/PLACES-5.md). `thaw`: the way there is open and she has not been. What they say of the snow has to be true before the lamp in the window is down and after.
  thaw: {
    ida: ["There's one lane over there where it's snowed since I don't know when.", "Knock, if you go. They'll be in. It's not weather for being out."],
    bess: ['You will want wool under that, where you are going. I know the lane.'],
    tobit: ["This came here by mistake. It's for a Miss Thew. It isn't signed.", "Would you take it up? Last house. He'd have had it there by Thursday."],
    maud: ['No, that light is not one of ours. It was lent, off one of ours.'],
  },
  snow: {
    ida: ["Snow over there, was it? He'd not have liked that. Whoever it was."],
    bess: ['That is snow. Outside with it, please, and then come in.'],
    tobit: ["You've snow on your hat. Is that one of mine? It's a good hat."],
    maud: ['You cannot pour in that cold. It sets before you have said the name.'],
  },
  perrin: {
    ida: ["He got there, then. I'd kept his bowl out. I can put it away now.", "Nineteen years, and he put it at the bottom. Well. It got there."],
    bess: ['I patched one shoulder for him every winter. The bag wore it through.', 'She had a good shawl made, for Thursdays. She did not say what for.'],
    tobit: ["There's a pencil in the drawer, bitten flat. It's not for sale.", "I bought a goose off that lane once. I'd like to say I sold it."],
    maud: ['She only borrowed the light for one evening. It did not mind.', 'I had a letter from him once. It was about somebody else\'s parcel.'],
  },
  // Farthing has come home with her (words/farthing.ts), and Bess has had her tape round him. Tobit went over in that boat as a boy, and does not know it.
  dog: {
    ida: ["There's been a saucer down by that door for years. Well. There.", 'He can have the warm side. I only ever use the one.'],
    bess: ["He's had the end off my tape. No, leave him. It was only the end."],
    tobit: ["That's a ferry dog. Now, how would I know that's a ferry dog?"],
    maud: ['No wax on him at all. I looked. I was glad to see it.'],
  },
  scarf: {
    ida: ['He goes and looks at himself in the kettle.'],
    bess: ['He stood for it like a gentleman. Twice round, and no pins.'],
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
  'set.tallis': { ida: ["Sim Tallis's, all that. He'd never let you pay if it was raining."] },
  'set.lisle': { maud: ["Noah Lisle's things. She did come, you know. I had them both by ten."] },
  'set.rook': { bess: ["Tansy Rook's, all of it. I never once got her to stand for a hem."] },
  'set.quay': { maud: ["Esther Quay. I sat up for her eleven times. She said sorry each time."] },
  'set.pellow': { tobit: ["Ivy Pellow's best, and out of the box at last. Quite right."] },
  beloved: {
    ida: ['Somebody was fond of that. You can see where they held it.'],
    bess: ['Nine people have mended that. I would not change a stitch.'],
    tobit: ["I can't put a price on that. I've tried. I keep writing down names."],
    maud: ['It is warm, that one. No, it was warm when you came in.'],
  },
  // The first candle each of the six has put out.
  'first.mourner': { bess: ['You sit well. Most people fidget, and it shows in the seat.'], tobit: ['You put candles out? I sell the other end of that trade.'] },
  'first.ringer': { ida: ['I heard that. I stood at the sink and counted.'], bess: ['You ring from the legs. The rest of them ruin their shoulders.'] },
  'first.sexton': { tobit: ["I've had that spade in twice. It never stops long."], maud: ['I never saw where they went after. You did. Was it dry?'] },
  'first.teller': { ida: ["They've been in the lavender. Tell them they're welcome."], bess: ['There is a bee in my pins. I am working round it.'] },
  'first.bidder': { ida: ['You asked, and they came. Well, they would.'], maud: ['They all came? Every one? And who stood at the back?'] },
  'first.eater': { ida: ["Sit down, then. No, on a chair. That one's always been yours."], bess: ['You eat over the plate. I have dressed bishops who did not.'] },
  letter: { ida: ["There was a letter in your coat. I've put it in the book.", 'Another letter. I had to iron it. It is in with the rest.', "I read that last one. I'm sorry. No, I'm not."] },
  letters: { ida: ["That's all twelve. The last one went astray. It got there."] },
  thursday: { ida: ['He had his soup standing up. He said he was expected Thursday.'] },
  // A candle put out with one on the scale, with three, and with five.
  heavy: {
    ida: ["You had one on the scale. I've cut the bread thicker.", 'That was three on the scale. I had the door open by midnight.', 'Five, that was. I sat out on the step. It was a nice night.'],
    bess: ['You carried more than a lantern home. It shows at the knee.', 'Three pennyweights. It hangs on you like a wet coat.', 'Five on the scale. I have let out your shoulders. Do not ask.'],
    tobit: ["That scale was a grocer's. It always did weigh a bit heavy.", "Somebody's had three weights off that scale. I'd like them back.", "All five of the little weights, gone. Somebody's strong, or daft."],
    maud: ['A pennyweight is not much. It is about one birthday.', 'Yes, they burn slower with more on. So do people.', 'No, I never put on more than five. The dish tips.'],
  },
  // Something she wears has been in the pot six times, ten times, fifteen times.
  coat: {
    ida: ["There's wax on my good chair. No, stop where you are. You're warm."],
    bess: ['Six coats on that, she tells me. I cut one, and it fits.', 'Ten coats. You will be wanting a bigger hook.'],
    tobit: ["What's that under all the wax? No, don't tell me. A spoon?", "I can't find the scratches on that any more. I'm quite lost."],
    maud: ['Past five they go on thin. No, thin is not the same as weak.', 'Ten coats. Who is in there? No, I can see that it is you.', 'Fifteen. That is the lot. It is more coat than thing now.'],
  },
  // From the second candle on, whoever keeps it half knows her.
  'known.abbey': {
    ida: ['He half knew you, did he? Not the face, I expect. The step.'],
    bess: ['So he looked twice. People do, at a coat they have met before.'],
    tobit: ["That abbot has half placed you? He's doing better than I am."],
    maud: ['Did he know me? Some mornings. He always knew the tray.'],
  },
  'known.weir': {
    ida: ['Hester thought she knew you? She was always good with faces.'],
    bess: ['She had an eye, that miller. Most of it was on the boy.'],
    tobit: ['Somebody by the river knows your boots. That makes two of us.'],
    maud: ['No, she would not forget a visitor. She had so few, after.'],
  },
  'known.field': {
    ida: ["Harvey knew you, then. He'd never say. He'd look at the horse."],
    bess: ['He whistled at you? He whistled at everybody. It was friendly.'],
    tobit: ['He took you for one of the hands. I took you for the postman.'],
    maud: ['He half knew me once, at market. I half knew him. We left it.'],
  },
  'known.school': {
    ida: ["So you're on her list now. You'll not be let off, you know."],
    bess: ['She will have looked at your top button. Quite right.'],
    tobit: ["She'd half placed you? Third row, I expect. By the window."],
    maud: ['No, I was never in her class. I would have sat up straight.'],
  },
  'known.snow': {
    ida: ["He knows your knock, does he? He'd know a gate by its squeak."],
    bess: ['He will have gone by the boots. They look down, in snow.'],
    tobit: ["He asked you the way? I'd have thought it was his job to know."],
    maud: ['No, he never lost a letter. It was only the once he lost the house.'],
  },
  // When there is no news, one a night, once the greetings of the first eight nights are used up: about each other, the weather, the places.
  others: {
    ida: ["Bess has measured the cat. She says it's for nothing particular.", 'Tobit paid me twice for his supper. I put one by for his wife.', "I took Maud a cup at six. She said no, she hadn't. So I sat down."],
    bess: ['Tobit asked me who I was. I said, I am your trousers.', 'Maud will not be measured. I have had her by eye for years.', 'She by the fire has one good shawl. It goes on whoever sits down.'],
    tobit: ['Bess Harrow? Never met the woman. Lovely buttonholes.', 'I made an offer on that pot. The sister said it was in use.', "I tell her at the fire she keeps it well. Every night, first time."],
    maud: ['No, I do not mind him asking. It is nice to be asked who I am.', 'Bess says I am a long plain seam. Yes, I think it was kind.', 'There is a cup by me at six. No, nobody says anything about it.'],
  },
  weather: {
    ida: ["It's blowing itself tired out there. Let it.", "There'll be a frost. There's a hot brick in your bed."],
    bess: ['Rain like that finds every seam. It has found none of mine.', 'It is wool weather. It was wool weather in July as well.'],
    tobit: ["Is it a nice evening? I've only the barometer, and it's for sale.", "I've sold three umbrellas today. Or one umbrella, three times."],
    maud: ['Yes, that was thunder. No, it is a long way off now.', 'Damp gets into a wick. You do not know until you light it.'],
  },
  places: {
    ida: ["You can see the abbey from the back bedroom. I don't, much.", "I've not been over the hill in years. Is the bench still there?"],
    bess: ['In Sallow they ask for plain. Then they ask to see the lining.', 'I walked to the mill once, for sacks. Good cloth. Bad road.'],
    tobit: ['I had a man in from Sallow. Or a hat. One of them talked.', "There's a milestone in my yard. It says four. It doesn't say what."],
    maud: ['It was warm, the Pouring Hall. Nobody ever tells you that.', 'Which way is the abbey? Behind me. I sit so that it is.'],
  },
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
  { who: 'ida', lines: [
    'There was one used to come to the back door, for the bread.',
    'They all shut their curtains. I put a chair out, and a cloth.',
    'Somebody small asked me what that one had done. I said, nothing.',
    'Then somebody small took their own supper out, and sat there too.',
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
  [
    { by: 'noticed', line: 'There is a nail by the back door, very low down, with nothing on it.' },
    { by: 'ida', line: "That's for a coat. It was the only way to get it up off the floor." },
    { by: 'ida', line: "I've had my hip on that nail for years. I'd not move it." },
    { by: 'noticed', line: 'You hang yours there. You have to bend.' },
  ],
  // Sim Tallis and his dog, of the Ferry School (docs/PLACES-4.md). Nothing here says what became of him.
  [
    { by: 'ida', line: 'Sim Tallis came over when the river was too high to work it.' },
    { by: 'ida', line: "He'd a dog with one ear, that never took its eyes off him." },
    { by: 'ida', line: 'I said, can you swim? He said no, it would look like doubt.' },
    { by: 'ida', line: "He'd not stop long. There was always somebody waiting to be told." },
    { by: 'ida', line: "I'd say, they'll know. He'd say, they like to hear it, though." },
    { by: 'noticed', line: 'There is a saucer down by the door. Nobody here has a dog.' },
  ],
  // The last there is.
  [
    { by: 'ida', line: "I'll go up, then. You'll see to the lamp?" },
    { by: 'noticed', line: 'She has never once gone up before you.' },
    { by: 'ida', line: "Mind the fourth stair. It creaks. I'd listen for it." },
    { by: 'ida', line: 'I always knew when you were stepping over it.' },
    { by: 'noticed', line: 'She does not look back to see if you are there.' },
  ],
];
