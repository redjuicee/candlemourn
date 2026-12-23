/** The second coat of each, by ClassId. House rules are in docs/LORE.md. */
export const DRESSES: readonly { readonly name: string; readonly line: string }[] = [
  { name: 'Sunday Blue', line: 'Bess had the stuff in a drawer. She says nobody was using it.' },
  { name: 'Tower Brick', line: 'From the year they mended the tower. Some of it is tower.' },
  { name: 'Wet Slate', line: 'It was green when it went out in the rain.' },
  { name: 'Garden Green', line: 'So that the bees take you for something useful.' },
  { name: 'Wedding Grey', line: 'You have knocked for those as well. Once or twice.' },
  { name: 'Inside Out', line: 'The good side was always the inside. You did not like to say.' },
];
/** On the page of the six coats. */
export const DRESS_WORDS = { wear: 'Wear the other one', back: 'Back to your own', opens: 'A second coat, once ten candles are out', so: 'Second coat: # of 10 candles' } as const;
