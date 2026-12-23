/** Words the pages need that are not in game/text.ts (HOUSE_UI). Same voice, docs/LORE.md. One file, so they can move. */
import { HOUSE_UI, UI } from '../../game/text.ts';
export const SLOT_NAMES: readonly string[] = HOUSE_UI.slots;
export const RARITY = [{ cls: 'plain', name: UI.rarityPlain }, { cls: 'kept', name: UI.rarityKept }, { cls: 'cherished', name: UI.rarityCherished }, { cls: 'beloved', name: UI.rarityBeloved }] as const;

export const PW = {
  shut: 'Shut', bagFalls: 'What is in the bag falls where you do.', sums: 'What it comes to', worth: 'Worth',
  click: 'Click', right: 'X',
  keepsakeKeys: 'Click wears it. Right click leaves it. F ties it up, to keep.',
  nothingHere: 'Nothing worn here yet',
  strengthenAll: 'Every line, a little more.',
  could: 'It may come back as', chooseLine: 'Choose the line to lose',
  goOn: 'Go on', openCupboard: 'Open the cupboard', drink: 'Drink your tea',
} as const;

/** What each sum is called, short. By affix id. */
export const SUMS = {
  damage: 'Damage', fire: 'Fire damage', health: 'Health', armour: 'Damage kept off', speed: 'Walking', flameMax: 'Flame', flameGain: 'Flame gained',
  light: 'Light', critical: 'Telling blows', cooldown: 'Skills ready', chrism: 'Chrism heals',
} as const;
