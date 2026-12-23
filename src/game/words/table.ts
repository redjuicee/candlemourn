/**
 * What is said at the long table once two of them have been out together a few times (docs/COMPANY.md): after 1, 3, 6 and 10 nights, a few lines
 * each, between whoever came along and whoever is played. House rules are in docs/LORE.md: at most 70 characters a line. None of them can say
 * whose they ever were; what somebody does for them at home they only wonder about, and nobody says that there is more than one small one.
 */
/** `they`: whoever came along. `you`: whoever is played, in the words of their class. By which of the four it is. */
export interface Told { readonly they: boolean; readonly text: string }
interface Own {
  /** What they left at home: one line, and two after yours. */ readonly left: readonly [string, string, string];
  /** By ClassId of whoever is played: something about their trade, and what is said back. Null for themselves. */ readonly pair: readonly (readonly [string, string] | null)[];
  /** After three nights: what they will do from now on. */ readonly third: string;
  /** What they are afraid of: two lines, and one after yours. */ readonly fear: readonly [string, string, string];
  /** What they would like to be asked: what they say, that you ask it, the answer, and what they leave with you. */ readonly ask: readonly [string, string, string, string];
}
/** By ClassId. */
const OWN: readonly Own[] = [
  { left: ['I left a candle in my window. I always do.', 'I could not tell you who for. It seems rude to blow it out.', 'Somebody trims it while I am down here. It is never short.'],
    pair: [null,
      ['I can always tell when it is you ringing. You leave room.', 'That is for breathing. Mine, mostly.'],
      ['You always wait until I have packed up. I had noticed.', 'I am only leaning on the spade. But yes.'],
      ['I say it to whoever is there. You say it to the bees.', 'They interrupt less. Do yours ever answer?'],
      ['You ask them all to come, and then I have to find the chairs.', 'I did bring chairs, once. Nobody would take the end.'],
      ['I leave the back door open when I sit. In case.', 'I know. I thought it was the draught. Thank you.']],
    third: 'When your lantern is low, have some of mine. It is only light.',
    fear: ['Do you know what I do not like? The bit after, when it is out.', 'Everybody goes home and eats. I stand there with the snuffer.', 'Yes. Well. You may walk with me as far as the gate, then.'],
    ask: ['People ask me how it was for them. The family.', 'How was it for you?', 'Long. And I would not have been anywhere else.', 'Here. It has stood in my window long enough. Try it in yours.'] },
  { left: ['I left a pan out on the step, for a cat.', 'It is not my cat. As far as I know it is not my step.', 'But it is licked clean when I get in, so somebody is satisfied.'],
    pair: [
      ['You put it out, and I stop. I have never once been early.', 'You were, one time. I did not like to say.'],
      null,
      ['I ring them down and you dig. We ought to have met.', 'We did. You were up there. I waved the spade.'],
      ['Your bees hum in F. I have been meaning to mention it.', 'They will be so pleased. They thought it was only noise.'],
      ['You knock, I ring. It is the same job, with stairs.', 'I should so like a bell. It is hard on the knuckles.'],
      ['I saw you from the tower. Every time. Going home by the wall.', 'I looked up, once. I took you for the weathercock.']],
    third: 'If you go out, I will ring. You will get up. They do, once.',
    fear: ['It is not the noise. I like the noise.', 'It is when I stop and it goes on, and I am the only one who hears.', 'Say that again, on this side. No. I heard. Thank you.'],
    ask: ['They ask me to ring for things. Nobody asks what I would ring for.', 'What would you ring for?', 'Dinner. Every day. And whoever was late could be late.', 'Have these. They have been up and down every rope there is.'] },
  { left: ['I left a hole. Not a deep one. It was for a plum tree.', 'It was years ago. I keep finding that it has been weeded.', 'I shall bring the tree next time. I say that every time.'],
    pair: [
      ['You have kept me in the rain till four. Did you know that?', 'They were not done. Did you not have a hat?'],
      ['When you do the big one, my sides fall in.', 'Sorry. I did not know there was anybody under it.'],
      null,
      ['I dug a hive up by your wall once. They were very good about it.', 'They said. They said you put the lid back.'],
      ['However many you ask, it is me and a wet dog at the end.', 'I stand behind the yew. I generally have a cold.'],
      ['You go in before me and I come after. The same supper, really.', 'You get the supper. I get what there is in the bowl.']],
    third: 'I will put a trench in where they are thick. Mind it yourself.',
    fear: ['I never minded the dark, or the wet, or whoever is in it.', 'I mind the last spadeful. It never sounds like enough.', 'That is kindly put. I will think of it, with the next one.'],
    ask: ['They ask me how deep. It is always how deep.', 'What should they ask?', 'What is going on top. I know a great deal about primroses.', 'Take my good boots. I have only ever stood still in them.'] },
  { left: ['I left them a saucer of sugar, and the door on the latch.', 'The hives, I mean. I think I mean the hives.', 'It is always shut when I get back, and the key is in it.'],
    pair: [
      ['You talk to the one who is gone. I always thought that brave.', 'They are the easy ones. They have stopped arguing.'],
      ['Could you do it softer, by the hives? They come out to look.', 'I will hang a stocking on it. I have the stocking.'],
      ['You hum when you dig. They think you are a large one of them.', 'Do I? Well. I have been called worse at the time.'],
      null,
      ['I tell them, and you ask them. Nobody does it the other way.', 'I asked your bees once. They all came. We ran out of ham.'],
      ['I put a comb out for you once, at the back. Did you get it?', 'I kept the wax. I did not know one could be left something.']],
    third: 'They find things, you know. Shut things. They will show you.',
    fear: ['I am afraid of being the last one who has not been told.', 'Everybody would go quiet when I came in. Very kindly.', 'You would? Straight out? Yes. I believe you would.'],
    ask: ['I am always telling. Nobody ever tells me anything.', 'What would you like to be told?', 'Oh, something small. That the washing is in. That it has stopped.', 'Wear this one of mine. They know it, so they will not mind you.'] },
  { left: ['I left my card on the hall table. One does.', 'With the corner turned down, to say I had called and would again.', 'There is a cup beside it when I get in. It was warm, once.'],
    pair: [
      ['I always tell them, do come, there will be somebody sitting up.', 'There will. I have never been anywhere else.'],
      ['I tell everybody, when you hear the bell. I mean you, of course.', 'Do they look up? I have always wondered.'],
      ['I have you down as attending. You do attend, in your way.', 'Somebody has to be there when the rest have gone.'],
      ['One goes round in black, one in a veil. We must look a pair.', 'The dogs are used to me. It is your hat they mind.'],
      null,
      ['I knocked at every door but yours. I have never said sorry.', 'There was no door. But I saw you look for it.']],
    third: 'When they crowd you I shall have a word. One moment, and so on.',
    fear: ['I go round every door in the parish. I knock, and they come.', 'I do sometimes wonder who would go round for me.', 'You would? In the rain? Well. I shall put you down, then.'],
    ask: ['I ask everybody to everything. It is a very one-sided trade.', 'Would you like to come to supper?', 'I should have to look in my book. Yes. It says yes.', 'Then you must have this. One does not come with empty hands.'] },
  { left: ['I left half a loaf. That is a lie. I left the crust.', 'There was a plate over it, after. I never put a plate over it.', 'I have thought about that plate more than you would believe.'],
    pair: [
      ['You never went out when I came in. Everybody goes out.', 'I was sitting there. You were quiet company.'],
      ['I come when the bell stops. It is how I know I am wanted.', 'I will ring a bit longer, then. You can finish your tea.'],
      ['You gave me good day once, over the wall. I had to sit down.', 'It was a good day. I would have said so to anybody.'],
      ['Do you tell them about me? When you tell them who has died?', 'I say, somebody came, and saw to it. They like that part.'],
      ['You pass the end of my lane with your list, and you slow down.', 'I never know what to put. I have you as one, and guest.'],
      null],
    third: 'What sticks to you or burns you, leave to me. It goes down.',
    fear: ['I am not afraid of what I have eaten. It was only people.', 'I am afraid of a laid table, and a chair, and nobody looking away.', 'You did not look away just then. No. It was not so bad.'],
    ask: ['They ask if I am finished. They stand there with the door open.', 'Are you still hungry?', 'Nobody has ever. Yes. As a matter of fact I am.', 'There. It was round a napkin once. It is yours. Keep your place.'] },
];
/** By ClassId of whoever is played: to whatever was left at home, and to whatever it is that they are afraid of. */
const BACK: readonly (readonly [string, string])[] = [
  ['Somebody will be seeing to it. Somebody usually is.', 'I will stay with you, after. It is no trouble. It is the trade.'],
  ['Left what? Oh. Yes. One does.', 'Then I will stand next to you. I am hard to miss.'],
  ['It will keep. Most things do, left alone.', 'I would do it properly. And I would stop a while, after.'],
  ['And did you say that you were going? One should say.', 'I would tell you. First, before anybody, and in plain words.'],
  ['How very considerate. Is anybody expected?', 'I should come at once. I should not even stop for my hat.'],
  ['You should go back for it. I always mean to.', 'Let me have that one. No, I mean it. I have had worse.'],
];
const they = (text: string): Told => ({ they: true, text }), you = (text: string): Told => ({ they: false, text });
/** The lines of one evening: `who` came along, `cls` is played, `n` which of the four (0 to 3). */
export function tableTalk(who: number, cls: number, n: number): readonly Told[] {
  const o = OWN[who]!, b = BACK[cls]!, p = o.pair[cls];
  if (n === 0) return [they(o.left[0]), you(b[0]), they(o.left[1]), they(o.left[2])];
  if (n === 1) return [...(p ? [they(p[0]), you(p[1])] : []), they(o.third)];
  if (n === 2) return [they(o.fear[0]), they(o.fear[1]), you(b[1]), they(o.fear[2])];
  return [they(o.ask[0]), you(o.ask[1]), they(o.ask[2]), they(o.ask[3])];
}
