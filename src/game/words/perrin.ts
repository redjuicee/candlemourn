/** Every word of Perrin Lowe, who has one more (docs/PLACES-5.md). What is kept for him is a lamp in a window. House rules are in docs/LORE.md; no imports but types. */
import type { KeeperWords } from '../text.ts';

export const PERRIN: KeeperWords = {
  name: 'Perrin Lowe', under: 'Who Has One More',
  phases: ['the Round', 'the Snow', 'the Last One'],
  says: {
    enter: [
      'Sorry. Sorry. Only me.',
      'Is it late? It is only that I have one more.',
      'Is this the Lowes\'? No. That would be me.',
      'Do not get up. I will put it under the door.',
    ],
    phase1: [
      'Mind the step. It is under there somewhere.',
      'Nothing for you today. Sorry. That is good news, mostly.',
      'I never look. I only carry them.',
      'He is all right, that dog. He says it to everybody.',
      'I had it by heart. I had the lane by heart.',
      'I will just get this side done.',
    ],
    sweep: [
      'One for you.',
      'And one for you.',
      'Mind your fingers.',
      'Sorry. That is yours as well.',
      'This has been about a bit. Sorry.',
    ],
    // It comes down so that nobody sees the next gate.
    phase2: [
      'Oh, now it means it.',
      'I have been out in worse. I have not, no.',
      'Keep by the wall. There was a wall.',
      'Stay in. Everybody stay in. I will manage.',
    ],
    lampsOut: [
      'I cannot see my own feet. Can you?',
      'It was left at the holly. Where is the holly?',
      'Walk where I walk. If I am walking right.',
      'There is a light. There is always a light.',
    ],
    // One of those he knocked up has been seen home.
    lampRelit: [
      'Good night. Thank you. Sorry to have got you up.',
      'There, go in. You will let the cold in.',
      'Was that Hetty? Tell her I asked.',
    ],
    summon: [
      'Only the post. Sorry. Is this the last house?',
      'Sorry to knock. Do you know where this goes?',
      'It has no name on it, only a gate. Is it yours?',
    ],
    phase3: [
      'That is it. That is the window.',
      'The bag is empty but for this. Let me by.',
      'I can see it from here. I will be quick.',
      'Only up to the door. Then I will go.',
    ],
    ask: [
      'I have one more. Where does it go?',
      'It wants something at the bottom. What do people put?',
      'Have you a pencil? Mine has gone.',
      'Do you know whose light that is?',
      'It never opens. It is a good gate. It never opens.',
    ],
    playerLow: [
      'You are blue. Get in by somebody\'s fire.',
      'I had a cough like that. See to it.',
      'Sit on the bag. It is dry.',
      'You should not be out. Nor should I.',
    ],
    playerDead: [
      'Here, have the coat. I am warm from walking.',
      'I will tell them at the next house.',
      'Sorry. I am so sorry. Lie still.',
      'Somebody will be along. It is Thursday.',
    ],
    named: [
      'For me? Nobody writes to me. I only bring them.',
      'That is her hand.',
    ],
    end: [
      'Thursday, she says. She can do the talking.',
      'She knew from the first one. All that walking past.',
      'There was one thing I never put at the bottom.',
      'Hold the light a minute. My hand is cold.',
      'Agnes.',
    ],
  },
  first: [
    'You carry a light about too. Do your feet get wet?',
    'I know that bell. You can hear it from the stile.',
    'You dig in this? You want sand on it first.',
    'Bees do not mind the post. It is the dogs.',
    'You go round the doors as well. Which ones shut?',
    'There is a pie in the bag. I was keeping it for after.',
  ],
  memories: [
    'He never missed a Thursday but for snow.',
    'There were nineteen years of them, and not one was signed.',
    'She had written back. Nobody was left to carry it.',
  ],
  tells: [
    { word: 'You never missed a Thursday.', answer: 'But for snow. Is that what this is? I thought I was late.' },
    { word: 'She has all of them. Nineteen years.', answer: 'All of them? I never signed one. I had no business to.' },
    { word: 'This one is yours. It came back up the lane with you.' },
  ],
  prompt: 'Turn down the lamp',
  dark: [
    'It has stopped snowing. You can hear the brook.',
    'All down the lane somebody takes their boots off.',
    'There is no lamp in the window, because he is in.',
  ],
  last: [
    'Perrin Lowe, who had it by heart.',
    'Agnes Thew, who kept a light in for Thursday.',
  ],
  after: [
    'Somebody has been up the lane, and trodden it for you.',
    'There is no post tomorrow. You may sleep.',
  ],
  ledger: 'He had one more to deliver, and it was for him.',
};

/** What he says to somebody he has met before, in turn: goes into AGAIN_SAYS (words/again.ts) on the day the place opens. */
export const PERRIN_AGAIN: readonly string[] = [
  'I have been to yours. I know your gate.',
  'Did I give you one before? Was it good news?',
  'You walk like somebody who has been up here.',
];
