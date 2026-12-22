/** Words the pages need that are not in game/text.ts. Same voice (docs/LORE.md). One file, so they can move. */
export const SLOT_NAMES = ['Snuffer', 'Shroud', 'Lantern', 'Ring', 'Hood', 'Gloves', 'Boots', 'Brooch'] as const;
export const RARITY = [{ cls: 'plain', name: 'plain' }, { cls: 'kept', name: 'kept' }, { cls: 'cherished', name: 'cherished' }] as const;

export const PW = {
  shut: 'Shut', sums: 'What it comes to', level: 'Level',
  sort: 'Tidy up', wear: 'wear it', takeOff: 'take it off', leave: 'leave it', sell: 'sell it', buy: 'buy it', buyBack: 'have it back',
  put: 'put it away', take: 'take it out', dip: 'hold it over the pot',
  worth: 'Worth', wearing: 'Wearing', nothingWorn: 'You wear nothing there',
  keepsakeKeys: 'Click to wear. Right click to leave. Drag, if you would rather.',
  shelf: 'On the shelf', yourBag: 'In your bag', soldBack: 'Sold just now', soldBackNone: 'Whatever you sell waits here a while, in case.',
  sellPlain: 'Sell the plain things', noPlain: 'No plain things to sell',
  shelfBare: 'Nothing left out. More after the next lamp.', poor: 'Not enough', full: 'Bag full',
  pennies: 'pennies',
  pot: 'The dipping pot', potEmpty: 'Give her something to hold over the pot.', potWorn: 'What you wear', strengthen: 'Another coat', strengthenNote: 'Every line gets stronger.',
  coats: 'coats', strengthenGo: 'Dip it', strengthenDone: 'It will not take another coat.',
  change: 'Melt one line off', changeNote: 'Choose the line to lose. Another takes its place.', changeGo: 'Change it', could: 'It may come back as', changePick: 'Choose a line first',
  cupboard: 'The cupboard', cupboardNote: 'What is in here stays, whatever happens to you.', all: 'Everything', cupboardKeys: 'Click to move a thing across.',
  goOn: 'Go on', openCupboard: 'Open the cupboard', sit: 'Leave her to her tea',
  worn: 'worn',
} as const;

/** What each sum is called, short. By affix id. */
export const SUMS = {
  damage: 'Damage', fire: 'Fire damage', health: 'Health', armour: 'Damage taken', speed: 'Walking speed', flameMax: 'Flame', flameGain: 'Flame gained',
  light: 'Light', critical: 'Telling blows', cooldown: 'Skills ready', chrism: 'Chrism heals',
} as const;
