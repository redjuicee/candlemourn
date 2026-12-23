/**
 * Every word about whoever comes along (docs/COMPANY.md). House rules are in docs/LORE.md: at most 70 characters a line, true of
 * whichever of them is listening, and nothing about anybody small at home. No imports.
 */
export const COMPANY_UI = {
  title: 'At the long table', under: 'Somebody might come along', sign: 'The long table', signUnder: 'who else is in tonight',
  /** Over the page, before and after somebody has said yes. */
  first: 'One of them, for tonight. They carry their own light, and nothing of yours.',
  sitting: 'One of them, for as long as you go on down.',
  ask: 'Come down with me', poor: 'You are short of pennies', leave: 'Go alone', shut: 'Close', going: 'Looking for the other boot', cannot: 'Nobody can find the other boot. Ask again.',
  /** ~ is a name. */
  along: '~ is coming with you', already: 'Coming with you',
  nights: ['Not been down yet', 'Down with you once', 'Down with you # times'],
  pennies: '# pennies', leafed: 'Nobody goes along on a night from the almanack.',
  /** Over the dark, when a candle is out. ~ is a name, # what they say. */ wayHome: '~, afterwards: "#"',
  /** How well she knows them, by how many stubs burn, and what comes next: # nights. */
  known: ['You know them to nod to.', 'You have been down there together.', 'You know how they take their tea.', 'You know when not to talk.', 'You know them as well as anybody can.'],
  next: ['Go down together once, and there will be something to say.', '# more nights, and they have another thing they do for you.', '# more nights, and they will tell you something.', '# more nights, and they have something for you.', ''],
  nextOne: ['Go down together once, and there will be something to say.', 'One more night, and they have another thing they do for you.', 'One more night, and they will tell you something.', 'One more night, and they have something for you.', ''],
  /** Somebody has something to say: under their picture, and to press. What is left with her: ~ is a thing. */
  due: 'Has something to say', sit: 'Sit down a moment', on: 'Go on', up: 'Get up again', you: 'You', gave: '~ is in your cupboard',
  /** Under it, until there is a third thing to be told of. */ both: 'Strike the same one at the same time, and both blows tell.',
  down: 'has sat down', help: 'Stand by them', does: 'Helps with',
} as const;

/** By ClassId: the third thing, from the third night on. */
export const THIRD_TEXT: readonly string[] = [
  'When your lantern is low, they fill it from theirs.',
  'Once a night, when you would go out, they ring you up again.',
  'They dig a trench where the dead are thick, and those wade.',
  'Their bees go to chests nearby that are still shut.',
  'When you are crowded, they ask everybody to wait a moment.',
  'What burns you or slows you, they eat.',
];

export interface CompanyText {
  /** What is said at the table, what the pennies are for, and the two things they do. */
  readonly ask: string; readonly fee: string; readonly does: string;
  /** By Say in data/company.ts, two of each, said in turn; of the last, one for each place after the abbey. */
  readonly says: readonly (readonly string[])[];
}
/** By ClassId. */
export const COMPANY_TEXT: readonly CompanyText[] = [
  { ask: 'I could come down with you. I would only be sitting up anyway.', fee: 'for a candle to leave in the window', does: 'A scythe close by, and now and then a lance of light.', says: [
    ['After you. I walk quietly, so look round now and then.', "I've eaten. Have you eaten? Well. Afterwards."],
    ['There. That is somebody\'s evening put right.', 'Leave it a moment. It likes to be looked at.'],
    ['It is only the sleeve.', 'I have had worse from a rose bush.'],
    ['Go on. I have sat in worse places.', 'I will sit here. It is what I do.'],
    ['Thank you. My knees were the last to hear about it.', 'Right. Where were we?'],
    ['Somebody in there is still up. You can always tell.', 'I will come in with you. You need not say anything clever.'],
    ['Mind the step. I will do the lamps when we are in.', 'Quiet, is it not? I never get used to it.'],
    ['The water talks. You get used to it, like an uncle.', 'Somebody has cut this badly. I am saying nothing.', 'Mind your fingers on that stove. Well, everybody does it once.'],
  ] },
  { ask: 'I could come down with you. As far as the ninth stair.', fee: 'for a loaf, and I will want the crust', does: 'A heavy bell, and a stroke that slows whoever is near.', says: [
    ['Mind out. It swings wide on the left.', 'If I say duck, it is not a remark.'],
    ['That was a good one. I felt it in the feet.', 'One. I always count, I cannot help it.'],
    ['What? No. That was my good ear.', 'It rang me. Fair enough.'],
    ['Go on. I have sat in worse places.', 'I will stop here. Somebody has to be the ground floor.'],
    ['Up. Slowly. It is a heavy bell.', 'I was nearly asleep. Do not tell anyone.'],
    ['This is further than I said. Well. I had nothing on.', 'I will go first through the door. I am the width for it.'],
    ['Is there any of that loaf left, do you think?', 'My ears will stop by morning. They mostly do.'],
    ['Bells carry over water. You hear it before you have rung it.', 'Nothing to ring out here. You could shout, I suppose.', 'A hand bell. Well. We all started somewhere.'],
  ] },
  { ask: 'I could come down with you. I know what it is like underneath.', fee: 'for oil, the spade is thirsty', does: 'A spade, and a headstone they would rather hit than you.', says: [
    ['Soft ground. Good. Walk where I walk.', 'I brought the short spade. It is a low sort of place.'],
    ['Dry down here. You could keep potatoes.', 'That will do. Square corners, and leave it.'],
    ['I bent for that one. I should not have bent.', 'It is only skin. There is more under it.'],
    ['Go on. I have sat in worse places. I dug most of them.', 'No, leave me. The floor and I are old friends.'],
    ['There is a trick to getting up. I have forgotten it.', 'Give me the spade. No, the other end.'],
    ['They have built this on nothing. You can hear it.', 'Whoever it is, I will do it properly after.'],
    ['Boots off at the door. I know. I heard Bess the first time.', 'There will be earth on the stairs. That was there before.'],
    ['River ground. You dig a hole and it changes its mind.', 'Good soil. Somebody has gone and left it standing.', 'Dry boards. There is not a thing here I can help with.'],
  ] },
  { ask: 'I could come down with you. They have not been told, have they?', fee: 'for sugar, it is not for me', does: 'Bees from a way off, and smoke to slow them down.', says: [
    ['Do not wave your arms. They think it is a greeting.', 'I have told them where we are going. They had questions.'],
    ['They like that. They have been cold since the door.', 'Good wax, once. Good people made it.'],
    ['Not the hat. Anything but the hat.', 'They are cross about that. So am I.'],
    ['Go on. I have sat in worse places. So have they.', 'Leave me the lantern side. They will settle.'],
    ['Is it over? They said it was over.', 'Up we get, all of us. Has everybody got everybody?'],
    ['They have gone quiet. They do that for grief, and for weather.', 'I will tell this one myself. You only have to stand there.'],
    ['Somebody has got into your hood. Hold still. There.', 'I shall tell them how it went. They like the ending first.'],
    ['They will not cross water unless you ask. I have asked.', 'Clover, last year. They would like a word with whoever stopped.', 'They want to know why the coats have names. So do I.'],
  ] },
  { ask: 'I could come down with you. Nobody should have to ask twice.', fee: 'for ribbon, two yards, black', does: 'A staff, and a stone thrown at whoever comes too near.', says: [
    ['Shall I knock, or shall you?', 'I have the list here. We are the whole of it.'],
    ['They will see that from the road. Good.', 'That is the lamp asked. Next door.'],
    ['One is usually offered a chair.', 'Mind the ribbon, if you would.'],
    ['Go on. I have sat in worse places. I was asked to wait.', 'I shall just stop here on the step, as it were.'],
    ['Too kind. Is my hat straight?', 'Thank you. I had begun a letter in my head.'],
    ['Now, this one never answers the door.', 'I will say who we are. You say why we came.'],
    ['We shall be expected, you know. I do like that.', 'I went round everybody. Nearly everybody was out.'],
    ['One used to call this from the other side, and be fetched.', 'No doors at all. I hardly know where to begin.', 'Good afternoon. No, nobody is in trouble.'],
  ] },
  { ask: 'I could come down with you. If nobody minds the company.', fee: 'for bread and small beer', does: 'A blackthorn, and now and then they eat a hurt of yours.', says: [
    ['I will walk behind. People prefer it.', 'Is it far? I had the end of a pie before we left.'],
    ['Smells of toast. No? Only me, then.', 'You might have said. I would have brought a plate.'],
    ['That one had been keeping. You can taste it.', 'I have swallowed worse, and said thank you.'],
    ['Go on. I have sat in worse places. Nobody spoke there either.', 'I will wait. I am good at doors.'],
    ['You came back. Well. People do not, as a rule.', 'Give me a hand. No, the clean one.'],
    ['There will be a lot on this one\'s plate.', 'Leave me the crusts of it. I am used to those.'],
    ['In by the front door. That still makes me look round.', 'There will be a chair out. I keep thinking it is for someone.'],
    ['Smoked eel. No, do not tell me. Let me think it was eel.', 'Nobody has had their dinner here for years. You can tell.', 'Somebody has left a crust in a desk. I am only looking.'],
  ] },
];
