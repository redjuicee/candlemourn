/** The map of the parish in the register. Three places are open or will be; the other five are ink, and nobody can go there yet. No imports. */
export const PARISH = {
  name: 'The parish', under: 'As far as anybody has walked it.', label: 'A map of the parish of Sallow',
  title: 'Sallow', titleUnder: 'and what is round it', house: 'The Late House', houseLine: 'Open late, for the late.', sea: 'The sea',
  scale: 'An hour, carrying a lantern', north: 'N', burning: 'still burning', shut: 'no way there yet', once: 'put out once', times: 'put out # times',
} as const;
/** By AreaId. */
export const PARISH_PLACES = ['They dug it into the hill to keep the draught out.', 'The river stops here. It was asked to.', 'One row still to do.'] as const;
/** The same, once the candle there has been put out. */
export const PARISH_AFTER = ['The draught got in. It is better for it.', 'The river goes past, and does not stop.', 'All of it in, and him with it.'] as const;
/** Nobody can go to these yet. */
export const PARISH_UNSEEN = {
  school: { name: 'The Ferry School', line: 'A lamp in the window, so that they can see the landing.' },
  toll: { name: 'The Toll House', line: 'Somebody owes a penny. It is written down.' },
  quarry: { name: 'The Quarry', line: 'Half of it is the abbey. The other half is a hole.' },
  orchard: { name: 'The Top Orchard', line: 'They will tell you the good apples are bruised.' },
  gate: { name: 'The Sea Gate', line: 'Shut eleven years. The tide still tries the handle.' },
} as const;
