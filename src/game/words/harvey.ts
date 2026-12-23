/** Every word of Harvey Tull, who has not brought it in (docs/PLACES.md), and the page that comes once, when all three candles are out. House rules are in docs/LORE.md; no imports but types. */
import type { KeeperWords } from '../text.ts';

export const HARVEY: KeeperWords = {
  name: 'Harvey Tull', under: 'Who Has Not Brought It In',
  phases: ['the Reaper', 'the Evening', 'Harvey'],
  says: {
    enter: [
      'Mind the stubble. I will be with you when it is done.',
      'You are standing on the last of it.',
      'If she sent you, tell her: after the harvest.',
      'There is an hour of light yet. There always is.',
    ],
    phase1: [
      'Only this row, and then I am in.',
      'It will be done by dark.',
      'Good drying weather. She said it would rain.',
      'I have only to bring it in.',
      'You cannot leave it half cut. Ask anybody.',
      'There is a dinner waiting for me.',
    ],
    sweep: [
      'Stand where I have been. Not where I am going.',
      'Behind me. Always behind me.',
      'Keep out of the swing.',
      'One, and back.',
      'Mind your ankles.',
    ],
    // He looks at the sun.
    phase2: [
      'It is getting on. It is that evening.',
      'Look at that. She will have lit the lamp.',
      'It grew again. It does that.',
      'Eleven years I have had that sun in my eyes.',
    ],
    // From somewhere in the corn.
    lampsOut: [
      'Over here.',
      'You would think a man could find the end of it.',
      'It is higher than it was.',
      'I am nearly at the hedge.',
    ],
    // One of those he whistled for has been finished.
    lampRelit: [
      'She had a long day. Let her sit.',
      'I will do her row as well, then.',
      'Did she get her wages?',
      'That is another pair of hands gone home.',
    ],
    summon: [
      'Bring the forks. Everybody.',
      'All hands. It is going to turn.',
      'Come on. It will not bring itself in.',
      'Leave your tea.',
    ],
    phase3: [
      'No hurry. There was never any hurry.',
      'She did say something. I had my back to her.',
      'I was at the door already.',
      'It was not even raining.',
      'I will just finish this.',
    ],
    ask: [
      'What was it she said?',
      'You lit the lamps. What was it she said?',
      'I heard her voice. I did not hear the words.',
      'I told her: after the harvest. And she said?',
      'It was only short. What was it?',
    ],
    playerLow: [
      'You want to get in out of the sun.',
      'Have you had anything to eat?',
      'That is how people lose a foot.',
      'Sit down at the edge. Somebody will come.',
    ],
    playerDead: [
      'Lie there a bit. I will come back for you after.',
      'I will be along when it is finished.',
      'Another one gone home early.',
      'I said to stand behind me.',
    ],
    named: [
      'That was it.',
      "That was all it was. She'd kept me a chair.",
    ],
    end: [
      'I said after the harvest. I said it over my shoulder.',
      'I thought it was something I had to do.',
      'It would have kept. It was only corn.',
      'I will sit down, then. Move up.',
      'Leave that row. It can see to itself.',
    ],
  },
  first: [
    'You sit with people. I should have. It is only sitting.',
    'That is the dinner bell. Say I am on my way.',
    'You dig? So you know about one more row.',
    'Did anybody tell the bees? I said I would, after.',
    'You ask people in. She asked me in. I said after.',
    'Is that supper you have there? Leave it. I am coming.',
  ],
  memories: [
    'She told him the weather every morning, and was always wrong.',
    'She kept his dinner between two plates.',
    'She said: Leave it, Harvey. Come and sit down.',
  ],
  tells: [
    { word: 'She told you the weather every morning.', answer: 'And was always wrong. I took a coat when she said fine.' },
    { word: 'She kept your dinner between two plates.', answer: 'She did. I never once came in to it hot.' },
    { word: 'Leave it, Harvey. Come and sit down.' },
  ],
  prompt: 'Let the last row fall',
  dark: [
    'The sun goes down. It had been meaning to.',
    'All over the hill they put down what they were carrying.',
    'In the lane somebody lifts one plate off another.',
  ],
  last: [
    'Harvey Tull, who has brought it in.',
    'Nan Tull, who said it plainly.',
  ],
  after: [
    'Your lantern is still lit. You did not light it.',
    'It is late, and it is allowed to be. Go home and eat.',
  ],
  ledger: 'He left one row for eleven years, and came in when he was asked.',
};

/** One page after the ending, the first time all three candles have been put out (the count `three` in the register says when: threeOut in systems/notices.ts). */
export const THREE = {
  title: 'Three candles',
  lines: [
    'A name, a face, and the last thing she said.',
    'They had all sat up with somebody. Nobody had sat up with them.',
    'So each of them kept a light in, for somebody who had gone.',
    'Yours comes off an older fire, over the hill, in a kitchen.',
    'It was lit for somebody to come in to. It has not been out since.',
    'The valley will have mislaid it all again by Thursday. It does.',
    'So the lamps will want lighting. Put something warm on.',
  ],
  turn: 'Turn the page',
  /** The picture over it. */
  seen: 'Three candle ends smoking on a sill, a lit lantern beside them, and lights in every window of the valley.',
} as const;
