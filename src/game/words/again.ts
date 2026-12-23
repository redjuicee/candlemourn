/** What each of those who keep a candle says on seeing somebody whose candle there has burned down before (docs/PLACES.md): by AreaId, in turn, in place of the first thing they say otherwise. They do not know who it is. House rules are in docs/LORE.md; no imports. */
export const AGAIN_SAYS: readonly (readonly string[])[] = [
  [
    'Is it the doctor again? She is no worse.',
    'I know that step on the stair. Whose is it?',
    'Somebody said a name in here once. Was that you?',
  ],
  [
    'I have mopped up after those boots before.',
    'I told somebody about that floor. Was it you I told?',
    'There was one stood just there, and was kind about it.',
  ],
  [
    'I have seen you go by. From this same row.',
    'You were here when I stopped. Did I stop?',
    'Somebody told me it was all in. You have the same voice.',
  ],
  [
    'You have been here before. Were you good?',
    'I had this closed once. Who opened it?',
    'I know your step. You are not one of mine.',
  ],
  [
    'You signed for the last one. Or was that me?',
    'Oh, it is you again. Is that good? Sorry.',
    'I know that lantern. It was going the other way.',
  ],
];
