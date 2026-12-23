/** What each of the fifteen leaves the first time (data/asked.ts, same order): the id of a cherished thing that is had nowhere else. No imports but types. */
import type { EffectId } from '../text.ts';
import type { FindId } from './finds.ts';

export const ASKED_GIFTS: readonly string[] = ['winnie_gloves', 'crispin_hood', 'miriam_button', 'edwin_boots', 'peg_ring', 'silas_lantern', 'ada_shroud', 'gabriel_coat', 'luke_brooch', 'constance_whistle', 'toby_hood', 'grace_lantern', 'eunice_boots', 'jonas_gloves', 'binns_coat'];
/** What each of the six leaves with her once she knows them as well as anybody can, by ClassId (docs/COMPANY.md). Had nowhere else either. */
export const COMPANY_GIFTS: readonly string[] = ['from_mourner', 'from_ringer', 'from_sexton', 'from_teller', 'from_bidder', 'from_eater'];
/** Most of them do two things at once that other things do one of. By the effect of the thing: which finds it is worth, how much, and which effects it has. */
export const TWO_IN_ONE = {
  backForIt: { finds: [['turnAbout', 1], ['goodMiss', 1]], bits: [] },
  lightsOut: { finds: [], bits: ['openHood', 'softTread'] },
  lookedIn: { finds: [['ofWroe', 1], ['goodRun', 1]], bits: [] },
  oneThrow: { finds: [['grip', 1], ['fallsOn', 1.25]], bits: [] },
  sundayHat: { finds: [['stoodStill', 1], ['washday', 1.25]], bits: [] },
  wonTheBet: { finds: [['windfall', 1.25], ['ofThorpe', 1]], bits: [] },
  sunsOut: { finds: [['atTheDoor', 1], ['sitDown', 1.25]], bits: [] },
  statues: { finds: [['holdsFast', 1.25], ['kettle', 1]], bits: [] },
  untilFriday: { finds: [['saveString', 1.25], ['brimful', 1.25]], bits: [] },
  seenHome: { finds: [['dryFeet', 1.25], ['bringsBack', 1.5]], bits: [] },
  bitLate: { finds: [['insist', 0.75], ['unawares', 1]], bits: [] },
  leftOn: { finds: [['letOut', 1.25], ['kettle', 1]], bits: [] },
  bothHands: { finds: [['wedge', 1], ['insist', 0.75]], bits: [] },
  goodSoil: { finds: [['holdsFast', 1.25], ['dryFeet', 1]], bits: [] },
  theyKnowIt: { finds: [['unawares', 1], ['atTheDoor', 1.25]], bits: [] },
  doCome: { finds: [['washday', 1.25], ['goodMiss', 1]], bits: [] },
  yourPlace: { finds: [['windfall', 1.25], ['givenBack', 1]], bits: [] },
  buttonedUp: { finds: [['ofSlate', 1], ['kettle', 0.75]], bits: [] },
} as const satisfies Record<string, { readonly finds: readonly (readonly [FindId, number])[]; readonly bits: readonly EffectId[] }>;
export type TwoId = keyof typeof TWO_IN_ONE;
