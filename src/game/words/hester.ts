/** Every word of Hester Quill, who holds the river (docs/PLACES.md). House rules are in docs/LORE.md; no imports but types. */
import type { KeeperWords } from '../text.ts';

export const HESTER: KeeperWords = {
  name: 'Hester Quill', under: 'Who Holds the River',
  phases: ['the Miller', 'the Wheel', 'his Mother'],
  says: {
    enter: [
      'Stand back from the edge. You are dripping.',
      'Have you got a boy with you? No. Nor have I.',
      'We are shut. Everything is shut.',
      'Nothing goes past me. Ask anybody.',
    ],
    phase1: [
      'I have only to hold it. I can hold it.',
      'Nine gates. I did all nine in one night.',
      'He is a good swimmer. He will be along.',
      'Eleven years, and it has not had an inch out of me.',
      'There is a towel for him, on the rail. Do not touch it.',
      'He was only gone a minute.',
    ],
    sweep: [
      'Mind the key.',
      'Back from the wall.',
      'Not past me.',
      'That floor is wet.',
      'I have told you once.',
    ],
    // She pulls the lever.
    phase2: [
      'He might be under the wheel. Turn it, and we will see.',
      'I will have the whole river up if I must.',
      'Round she goes. Stand clear.',
      'It has not ground anything since. It still turns.',
    ],
    // The paddles are coming over the floor.
    lampsOut: [
      'Mind the paddles.',
      'Count the paddles, I told him. Count them.',
      'She does not stop once she is going.',
      'Let her run.',
    ],
    // One of those she called has been finished.
    lampRelit: [
      'Wat? No. That was not him.',
      'He was smaller than that.',
      'From the back I thought it was.',
      'Somebody else\'s. Somebody else\'s boy.',
    ],
    summon: [
      'Wat!',
      'Wat! In, now!',
      'Wat, it is on the table.',
      'Is that you, Wat? Come up here.',
    ],
    phase3: [
      'I can do it without the key.',
      'He is down here. He was right here.',
      'I had hold of his coat. I had it.',
      'It was only a hat.',
      'Stand still, and let me look at you.',
    ],
    ask: [
      'What did he look like?',
      'You lit the lamps. What did he look like?',
      'I can see the hat. I cannot see who is in it.',
      'Is this one him? Is this?',
      'Was he dark? Was he fair? I washed that hair.',
    ],
    playerLow: [
      'Sit down before you fall in.',
      'You are white as flour.',
      'Can you swim?',
      'Somebody ought to fetch you a towel.',
    ],
    playerDead: [
      'There. I have got you. You are not going any further.',
      'That was not him either.',
      'Put that one with the others.',
      'And I did say about the floor.',
    ],
    named: [
      "That's him.",
      "That's him, going down to the water.",
    ],
    end: [
      'He never looked round. He was after his hat.',
      'I shut it so that it could not take him any further.',
      'And all of you behind it, asking so nicely.',
      'I have been holding it a long time. You do it.',
      'It turns to the left. Let him past.',
    ],
  },
  first: [
    'You sit with people? Sit, then. He will not be long.',
    'Ring that again. He always came in for a bell.',
    'You can put the spade down. He is only late.',
    'Bees. One stung him, just here. No. Was it here?',
    'Did you ask him to come? What did he say?',
    'He left his supper. You are not to eat it. It is his.',
  ],
  memories: [
    'He had her hands. Everybody said so.',
    'He would only wear the one hat.',
    'He had a scar through his eyebrow, from the gate of the sluice, and he was proud of it.',
  ],
  tells: [
    { word: 'He had your hands.', answer: 'He did. Everybody said so.' },
    { word: 'He would only wear the one hat.', answer: 'It was too big for him. I said he would grow.' },
    { word: 'He had a scar through his eyebrow.', answer: 'From my own gate. He was so proud of it.' },
  ],
  prompt: 'Open the last sluice',
  dark: [
    'The wheel stops, and the river goes on without it.',
    'All the way down to the sea, they are let past.',
    'In the lane somebody opens a door, and the step is dry.',
  ],
  last: [
    'Hester Quill, who held the river.',
    'Wat Quill, who went after his hat.',
  ],
  after: [
    'Your lantern is still lit. You did not light it.',
    'Dry your feet. Go home and eat.',
  ],
  ledger: 'She shut nine gates in one night, and let you open one.',
};
