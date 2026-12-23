/** Farthing at home, and out (systems/farthing.ts). He waited for Sim Tallis, who is not coming; he knows that now. House rules are in docs/LORE.md: nobody says so out loud. */
export const FARTHING_UI = {
  name: 'Farthing', /** Whoever fetches things at the School since he has gone home. */ other: "Somebody's Dog", under: 'He comes along, if you like.',
  /** On his collar. */
  tag: 'Farthing. If found, he is not lost.',
  /** Over him, the first few times she stands by him. */
  sign: 'He would like that.', asleep: 'Asleep. One ear is not.', down: 'He has had a knock. Go to him.',
  /** Over the bowl. */
  bowl: "Farthing's bowl", comes: 'He comes along. Click: he stays in.', stays: 'He stays in tonight. Click: he comes.',
  /** Said once, the first evening. */
  home: 'Somebody has followed you home. Nobody told him to.',
  nowStays: 'He lies down by the fire. He will wait. He is good at it.', nowComes: 'He is at the door before you are.',
  letter: 'He has dug up a letter. It is in the register.', jar: 'He has dug up a jar of pennies, and is very surprised.',
  warns: 'He has stopped, and his back is up. Somebody is well remembered here.',
  learned: 'Farthing has learned something',
  hint: 'pets him. He has been good.',
} as const;
/** The six, in order: what it is called, what he does, and what is said when he does it for the first time. */
export const LEARNED: readonly { readonly name: string; readonly line: string; readonly now: string }[] = [
  { name: 'Not Only Pennies', line: 'He brings kept things too, however far off they lie.', now: 'He brings the good things now as well.' },
  { name: 'Two at Once', line: 'He barks at two of them, and both of them look.', now: 'He has two barks in him now.' },
  { name: 'Something Down There', line: 'Once a night he digs up a jar of pennies, or a letter.', now: 'He has started to dig.' },
  { name: 'Feet', line: 'Stand still, and he sits on your feet. It mends you a little.', now: 'He sits on your feet. They were cold.' },
  { name: 'Back Up', line: 'He stops for somebody well remembered, before you see them.', now: 'He knows them before you do.' },
  { name: 'Dressed for It', line: 'He will wear a scarf. Bess had some wool over.', now: 'He stood still for Bess. She has measured him.' },
];
/** Nights out, fetched, petted: under the one he learns next. */
export const TOGETHER = { nights: 'nights out', fetched: 'things fetched', petted: 'times petted', next: 'Next', all: 'That is everything he knows. It is a good deal, for a dog.', from: 'From the start', does: 'Goes a little behind you, brings pennies from far off, barks at one of them, and shows you what you have walked past.' } as const;
/** Bess's, at 200 pennies each. */
export const SCARVES: readonly { readonly name: string; readonly line: string }[] = [
  { name: 'Ferry Blue', line: 'What was left of somebody\'s Sunday jersey.' },
  { name: 'Mustard', line: 'So that you can find him in a fog.' },
  { name: 'Moss and Cream', line: 'Bess unpicked it twice. She will not say why.' },
];
export const SCARF_UI = { from: 'Bess', price: 'pennies', on: 'He has it on', put: 'Put it on him', bare: 'Take it off', atHome: 'Ask at home, by the fire.', short: 'Not enough pennies' } as const;
