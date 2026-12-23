/** One page after the ending, the first time the lamp of the Ferry School has been turned down (docs/PLACES-4.md): as THREE in words/harvey.ts is for the candles. The count `lampDown` in the register says when: lampNow in systems/notices.ts. No imports. */
export const LAMP = {
  title: 'The landing lamp',
  lines: [
    'Nobody asked for this one. It was only so that they could see.',
    'Nine went over, and nine got home. There was toast.',
    'So had all the others, for years before. One of those has a shop.',
    'And all that time she stood at the water, holding up a light.',
    'They were in. Somebody had only to come back and say so.',
    'There is a light on for you, over the hill. You know the window.',
    'Put your head round the door, and say that you are in.',
  ],
  turn: 'Turn the page',
  /** The picture over it. */
  seen: 'She stands by the lamp, which is out. Across the water nine small ones are going in at a lit door.',
} as const;

/** And one after the first time the lamp in the window has been turned down (docs/PLACES-5.md), by the count `windowDown`. Nobody says what he put at the bottom. */
export const WINDOW = {
  title: 'The lamp in the window',
  lines: [
    'It was lit for one evening. It was a Thursday.',
    'He never missed one but for snow, and then it did not stop.',
    'She had written back. There was nobody left to carry it.',
    'It came up the lane with you, and he read it on the step.',
    'Then he put at the bottom what he had been meaning to.',
    'She will have known what it said. She knew from the first one.',
    'Somebody has a light in a window for you. Go round by the front.',
  ],
  turn: 'Turn the page',
  /** The picture over it. */
  seen: 'An old man sits on a step in the snow with a letter on his knee. The window over him has gone dark, and down the lane every chimney smokes.',
} as const;
