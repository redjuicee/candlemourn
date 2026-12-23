/** Every word of Miss Allbright, who has not closed the register (docs/PLACES-4.md). What she keeps is a lamp and not a candle, and her lines say so. House rules are in docs/LORE.md; no imports but types. */
import type { KeeperWords } from '../text.ts';

export const ALLBRIGHT: KeeperWords = {
  name: 'Miss Allbright', under: 'Who Has Not Closed the Register',
  phases: ['the Lesson', 'the Lamp', 'Miss Allbright'],
  says: {
    enter: [
      'You are late. You are not even on the list.',
      'Feet.',
      'Nine. Again. Nine.',
      'Is there one of mine with you? Look behind you.',
    ],
    phase1: [
      'Between the lines. That is what they are for.',
      'I do not go home before they do.',
      'It gets dark at four. It is not four yet.',
      'I counted them into the boat. Twice.',
      'Best handwriting. We have the time.',
      'We wait until everybody is in.',
    ],
    // She points, and that is where it falls.
    sweep: [
      'You. Yes.',
      'Not on the line, please.',
      'Stand up straight.',
      'I can see you from here.',
      'Sit where I can see you.',
    ],
    // She claps for the others, and turns the lamp.
    phase2: [
      'They cannot find the landing if it is not lit.',
      'Coats on. We are going to look.',
      'Mind the light. Walk behind it.',
      'It has been out twice. It will not be out again.',
    ],
    // The crank: the light stops, and comes back the other way.
    lampsOut: [
      'I missed a bit. Back again.',
      'The other way. Slowly.',
      'Stop. What was that? Go back.',
      'Once more round, the other way.',
    ],
    // One of those who got up behind the light has been finished.
    lampRelit: [
      'You may go home. Mind the step.',
      'That one is accounted for.',
      'Has she got her mittens?',
      'Straight home, please.',
    ],
    summon: [
      'When I call your number, stand on it.',
      'One to ten. Listen for yours.',
      'Answer when you are called.',
      'Quiet, please. I am counting.',
    ],
    phase3: [
      'I will go and look myself.',
      'One of them is still out. I know there is.',
      'Stay where you are. I am coming.',
      'I have a dry coat here for you.',
      'You are not in trouble.',
    ],
    ask: [
      'Ten names. I have only nine. Who is it?',
      'You lit the lamps. Who is still out?',
      'I have read it down and up again. Who is it?',
      'Whoever he is, has he a coat?',
      'Hush. I thought I heard oars.',
    ],
    playerLow: [
      'You are not well. Sit by the stove.',
      'Does your mother know you are out in this?',
      'You are wet through.',
      'There is a clean handkerchief in my sleeve.',
    ],
    playerDead: [
      'Head down on your arms. That is right.',
      'Somebody will come for you.',
      'I will put you down as resting.',
      'I did say about running.',
    ],
    named: [
      'Sim.',
      'It was Sim who was late.',
    ],
    end: [
      'He never could swim. He said it would look like doubt.',
      'All nine. And he turned round to come and say so.',
      'I have had this open a long time for one line.',
      'There. Ruled off. You may turn down the lamp.',
      'I should like to see their windows.',
    ],
  },
  first: [
    'You sit with people. So do I. Mostly they fidget.',
    'Is that the bell? Then where is he?',
    'You have earth on your boots. There is a mat.',
    'Bees? We had a lesson on bees. He was away that day.',
    'You go round the doors. Then you have seen them home?',
    'You may eat that outside. Not until everybody is back.',
  ],
  memories: [
    'There were nine in the boat. She counted them twice.',
    'The tenth was Wat Quill, and he had not been to school since the summer.',
    'They were all home by six. Sim Tallis was rowing back to tell her.',
  ],
  tells: [
    { word: 'There were nine in the boat.', answer: 'There were. I counted them twice. And ten names.' },
    { word: 'The tenth was Wat Quill.', answer: 'Wat. Oh, no. Not since the summer. Then nobody is out?' },
    { word: 'All nine got home. He was coming to say so.' },
  ],
  prompt: 'Turn down the lamp',
  dark: [
    'On the other bank a window comes on. Then another. Nine.',
    'And after a while, by itself, the one at the ferry house.',
    'Somebody closes a book. It has only been left open.',
  ],
  last: [
    'Edith Allbright, who saw everybody in first.',
    'Sim Tallis, who rowed back to say so.',
  ],
  after: [
    'Your lantern is still lit. You did not light it.',
    'It is gone six. Straight home, please, and mind the step.',
  ],
  ledger: 'She kept a lamp out for one who was late, and it was the ferryman.',
};
