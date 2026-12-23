/**
 * Three people who look in at the Late House of an evening, and never sit (docs/LORE.md, "The Late House"; when: game/visitors.ts).
 * Six visits each, two or three lines a visit, at most 70 characters a line. They trade in nothing and want nothing done. No imports.
 */
export interface VisitorText { readonly id: string; /** Over their heads. */ readonly name: string; readonly visits: readonly (readonly string[])[] }
export const VISITORS: readonly VisitorText[] = [
  // Has carried one corner of other people for forty years.
  { id: 'corner', name: 'Back left corner', visits: [
    ["I won't sit. I only came in to get the feeling back in this hand.", 'Back left corner, forty years. You never see where you are going.', 'You see the collar of the one in front.'],
    ["People ask if it's heavy. It is never the one you'd think.", 'A big man goes up like a loaf. It was a seamstress nearly had us over.', 'Pins, Bess says. It was not pins.'],
    ['There were four of us. Col was at the front, and he set the step.', 'When it was Col we were one short. We asked at the door for a fourth.', 'They all put a hand up. He would have hated that.'],
    ["There's two of us now. We do small things. We did a clock.", "You still keep step. You'd feel silly if you didn't."],
    ['When it is me, I have asked them for four. Not three and a gap.', "I'd notice. I would lie there and notice.", "You're about the height. You needn't say now."],
    ["We went over by the ferry once, when there were four of us.", 'He charged us for four. He said the fifth was only going one way.', "I've carried people who'd have liked that."],
  ] },
  // Is early for a burying, because the last time was late for one.
  { id: 'early', name: 'Somebody in a good coat', visits: [
    ["Is it tonight? No? I'm early, then.", "It's my brother's burying. He's very well, thank you.", 'I had the coat ready, and it seemed a waste.'],
    ["He walked me as far as the gate. He won't come in.", 'He says I might at least wait until he has a cough.'],
    ['With our father I had the day wrong. I was so sure of it.', 'I came in with my hat off, and they were stacking the chairs.', 'So now I come early.'],
    ['He had a cough on Tuesday.', 'I put this on, and then I took it off and hung it behind the door.', "I didn't care for the way it hung."],
    ["It was a crumb. He's outside now, looking at your roof.", "He says he'll come in, if it is only for soup.", 'Bess is to let the coat out for me. I told her there was no hurry.'],
    ['We went to school by the ferry, he and I. He was late for it daily.', "I'd stand with one foot on the boat and one foot on the landing.", "The man never said hurry up. He'd say, here he comes now."],
  ] },
  // Kept the abbey's bells in tune until the abbot had them stopped.
  { id: 'tuner', name: 'Somebody listening', visits: [
    ["Don't mind me. There is something on that wall a hair flat.", "No, I won't touch it. You don't, in somebody else's house.", 'I will just stand here and know about it.'],
    ["I had the abbey's bells. Twice a year, spring and back end.", 'Then a note came, not to trouble this time. It was a kind note.'],
    ['I kept the two days free, every year. I told people I was busy.', 'I sat in the yard with the hammer, and listened up the hill.', 'I never heard anything as loud as that.'],
    ['This ear has gone. It went on a Thursday, halfway through a hymn.', 'I get the low ones through my feet now. I take my boots off for it.', 'People have been very good about the boots.'],
    ['I went up there. They have had wax in the big one. I gave it a knock.', 'It was flat. It was so flat that I had to sit down on the step.', 'I have put them down for the spring.'],
    ['There was a hand bell at the ferry school. I did that one for nothing.', 'It rang a shade sharp. She said it was meant to, on a Monday.', 'I left it. It is the only one I ever left.'],
  ] },
];
