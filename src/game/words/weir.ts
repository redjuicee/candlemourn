/** The words for the dead of the Weir (docs/PLACES.md). Everybody the river ever took. text.ts takes them into FINISHED and DEAD_NAMES. */
import type { Finished } from '../text.ts';

/** What they are called: one of them, and several. */
export const WEIR_KINDS = {
  drowned: { one: 'Drowned', many: 'the Drowned' },
  eelwife: { one: 'Eelwife', many: 'Eelwives' },
  lockman: { one: 'Lockman', many: 'Lockmen' },
} as const;
export const DEAD_NAMES_WEIR = { drowned: WEIR_KINDS.drowned.one, eelwife: WEIR_KINDS.eelwife.one, lockman: WEIR_KINDS.lockman.one } as const;

/** Who they were, not how they went. Nobody here is laughed at for the river. */
export const FINISHED_WEIR: readonly Finished[] = [
  // The ones who knew each other.
  { name: 'Marten Fell', line: 'who taught half the valley to swim', kind: 'drowned', tie: 'swim' },
  { name: 'Clem Acre', line: 'who would only learn if Marten held on', kind: 'drowned', tie: 'swim' },
  { name: 'Morgan Shale', line: 'who threw the stone, and asked how many', kind: 'drowned', tie: 'skim' },
  { name: 'Fern Shale', line: 'who counted them for him, and was fair', kind: 'drowned', tie: 'skim' },
  { name: 'Ellis Boon', line: 'who went back to see to the goat', kind: 'drowned', tie: 'goat' },
  { name: 'Bridie Boon', line: 'who had already let the goat out', kind: 'drowned', tie: 'goat' },
  { name: 'Gil Haddow', line: 'who fished all day and put them back', kind: 'drowned', tie: 'fish' },
  { name: 'Martha Skene', line: 'who always had bacon in, knowing Gil', kind: 'drowned', tie: 'fish' },
  { name: 'Toby Larch', line: 'who waved at every boat', kind: 'drowned', tie: 'wave' },
  { name: 'Silas Wend', line: 'who waved back, with his hat', kind: 'lockman', tie: 'wave' },
  { name: 'Keziah Tarn', line: 'who mended nets by feel, near the end', kind: 'eelwife', tie: 'needles' },
  { name: 'Dorcas Tarn', line: 'who threaded all her needles for the week', kind: 'eelwife', tie: 'needles' },

  { name: 'Cathy Rudd', line: 'who was only going as far as the stile', kind: 'drowned' },
  { name: 'Peg Wherry', line: 'who knew every fish by its splash', kind: 'drowned' },
  { name: 'Sorrel Ames', line: 'who did the washing for nine, and sang', kind: 'drowned' },
  { name: 'Hetty Lusk', line: 'who put a hand in first, for the children', kind: 'drowned' },
  { name: 'Ansty Coote', line: 'who carried other people over the ford', kind: 'drowned' },
  { name: 'Win Pardoe', line: 'who sat by the window, for the light', kind: 'drowned' },
  { name: 'Kit Amory', line: 'who brought the letter himself, to save a day', kind: 'drowned' },
  { name: 'Nell Trace', line: 'who hummed, and the cows came across', kind: 'drowned' },
  { name: 'Jem Orchard', line: 'who borrowed the boat and left a note', kind: 'drowned' },
  { name: 'Posy Hurl', line: 'who called every duck Arthur', kind: 'drowned' },
  { name: 'Luke Settle', line: 'who had nearly got the hang of the fiddle', kind: 'drowned' },

  // Those who sold what came out of it.
  { name: 'Moll Eddow', line: 'who sold by the yard, and gave a hand over', kind: 'eelwife' },
  { name: 'Sal Brack', line: 'who told you the price and then the news', kind: 'eelwife' },
  { name: 'Lou Winnick', line: 'who threw the small ones back, with advice', kind: 'eelwife' },
  { name: 'Hepsy Rill', line: 'who was asked to dance, apron and all', kind: 'eelwife' },

  // Those who saw to the gates.
  { name: 'Abner Keel', line: 'who pulled out nine, and knew their birthdays', kind: 'lockman' },
  { name: 'Amos Gurney', line: 'who got up at any hour, if you shouted', kind: 'lockman' },
  { name: 'Walter Dunn', line: 'who handed the ladies out, and the pigs', kind: 'lockman' },
  { name: 'Reuben Ferris', line: 'who grew marrows beside the lock', kind: 'lockman' },
  { name: 'Ezra Thole', line: 'who wrote the level down each night, in ink', kind: 'lockman' },
];
