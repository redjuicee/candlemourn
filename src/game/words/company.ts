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
  nights: ['Has not been down with you', 'Down with you once', 'Down with you # times'],
  pennies: '# pennies', leafed: 'Nobody goes along on a night from the almanack.',
  down: 'has sat down', help: 'Stand by them', does: 'Helps with',
} as const;

export interface CompanyText {
  /** What is said at the table, what the pennies are for, and the two things they do. */
  readonly ask: string; readonly fee: string; readonly does: string;
  /** By Say in data/company.ts, two of each, said in turn. */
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
    ['Put your feet by the fire. I will do the lamps.', 'Quiet, is it not? I never get used to it.'],
  ] },
  { ask: 'I could come down with you. As far as the ninth stair.', fee: 'for a loaf, and I will want the crust', does: 'A heavy bell, and a stroke that slows whoever is near.', says: [
    ['Mind out. It swings wide on the left.', 'If I say duck, it is not a remark.'],
    ['That was a good one. I felt it in the feet.', 'One. I always count, I cannot help it.'],
    ['What? No. That was my good ear.', 'It rang me. Fair enough.'],
    ['Go on. I have sat in worse places.', 'I will stop here. Somebody has to be the ground floor.'],
    ['Up. Slowly. It is a heavy bell.', 'I was nearly asleep. Do not tell anyone.'],
    ['This is further than I said. Well. I had nothing on.', 'I will go first through the door. I am the width for it.'],
    ['Is there any of that loaf?', 'My ears will stop by morning. They mostly do.'],
  ] },
  { ask: 'I could come down with you. I know what it is like underneath.', fee: 'for oil, the spade is thirsty', does: 'A spade, and a headstone they would rather hit than you.', says: [
    ['Soft ground. Good. Walk where I walk.', 'I brought the short spade. It is a low sort of place.'],
    ['Dry down here. You could keep potatoes.', 'That will do. Square corners, and leave it.'],
    ['I bent for that one. I should not have bent.', 'It is only skin. There is more under it.'],
    ['Go on. I have sat in worse places. I dug most of them.', 'No, leave me. The floor and I are old friends.'],
    ['There is a trick to getting up. I have forgotten it.', 'Give me the spade. No, the other end.'],
    ['They have built this on nothing. You can hear it.', 'Whoever it is, I will do it properly after.'],
    ['Boots off. I know. I heard Bess the first time.', 'Earth on the stairs. That was here before.'],
  ] },
  { ask: 'I could come down with you. They have not been told, have they?', fee: 'for sugar, it is not for me', does: 'Bees from a way off, and smoke to slow them down.', says: [
    ['Do not wave your arms. They think it is a greeting.', 'I have told them where we are going. They had questions.'],
    ['They like that. They have been cold since the door.', 'Good wax, once. Good people made it.'],
    ['Not the hat. Anything but the hat.', 'They are cross about that. So am I.'],
    ['Go on. I have sat in worse places. So have they.', 'Leave me the lantern side. They will settle.'],
    ['Is it over? They said it was over.', 'Up we get, all of us. Has everybody got everybody?'],
    ['They have gone quiet. They do that for grief, and for weather.', 'I will tell this one myself. You only have to stand there.'],
    ['Somebody has got into your hood. Hold still. There.', 'I shall tell them how it went. They like the ending first.'],
  ] },
  { ask: 'I could come down with you. Nobody should have to ask twice.', fee: 'for ribbon, two yards, black', does: 'A staff, and a stone thrown at whoever comes too near.', says: [
    ['Shall I knock, or shall you?', 'I have the list here. We are the whole of it.'],
    ['They will see that from the road. Good.', 'That is the lamp asked. Next door.'],
    ['One is usually offered a chair.', 'Mind the ribbon, if you would.'],
    ['Go on. I have sat in worse places. I was asked to wait.', 'I shall just stop here on the step, as it were.'],
    ['Too kind. Is my hat straight?', 'Thank you. I had begun a letter in my head.'],
    ['Now, this one never answers the door.', 'I will say who we are. You say why we came.'],
    ['We were expected, you notice. I do like that.', 'I went round everybody. Nearly everybody was out.'],
  ] },
  { ask: 'I could come down with you. If nobody minds the company.', fee: 'for bread and small beer', does: 'A blackthorn, and now and then they eat a hurt of yours.', says: [
    ['I will walk behind. People prefer it.', 'Is it far? I had the end of a pie before we left.'],
    ['Smells of toast. No? Only me, then.', 'You might have said. I would have brought a plate.'],
    ['That one had been keeping. You can taste it.', 'I have swallowed worse, and said thank you.'],
    ['Go on. I have sat in worse places. Nobody spoke there either.', 'I will wait. I am good at doors.'],
    ['You came back. Well. People do not, as a rule.', 'Give me a hand. No, the clean one.'],
    ['There will be a lot on this one\'s plate.', 'Leave me the crusts of it. I am used to those.'],
    ['Front door. That still makes me look round.', 'There is a chair out. Whose is that? Oh.'],
  ] },
];
