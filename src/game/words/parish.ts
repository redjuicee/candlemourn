/** The map of the parish in the register. Four places are open or will be; the other four are ink, and nobody can go there yet. No imports. */
export const PARISH = {
  name: 'The parish', under: 'As far as anybody has walked it.', label: 'A map of the parish of Sallow',
  title: 'Sallow', titleUnder: 'and what is round it', house: 'The Late House', houseLine: 'Open late, for the late.', sea: 'The sea',
  scale: 'An hour, carrying a lantern', north: 'N', burning: 'still burning', shut: 'no way there yet', once: 'put out once', times: 'put out # times', lampOnce: 'turned down once', lampTimes: 'turned down # times',
} as const;
/** By AreaId. */
export const PARISH_PLACES = ['They dug it into the hill to keep the draught out.', 'The river stops here. It was asked to.', 'One row still to do.', 'A lamp in the window, so that they can see the landing.', 'Nobody has walked to the end of it lately.'] as const;
/** The same, once the light there has been put out. */
export const PARISH_AFTER = ['The draught got in. It is better for it.', 'The river goes past, and does not stop.', 'All of it in, and him with it.', 'All nine are in. Somebody came back to say so.', 'It has stopped snowing. Everybody is in.'] as const;
/** Nobody can go to these yet. */
export const PARISH_UNSEEN = {
  toll: { name: 'The Toll House', line: 'Somebody owes a penny. It is written down.' },
  quarry: { name: 'The Quarry', line: 'Half of it is the abbey. The other half is a hole.' },
  orchard: { name: 'The Top Orchard', line: 'They will tell you the good apples are bruised.' },
  gate: { name: 'The Sea Gate', line: 'Shut eleven years. The tide still tries the handle.' },
  wake: { name: 'The Wake', line: 'Somebody ought to sit up.' },
} as const;
/** The sixth, once it is shown (JOBS_SHOWN). */
export const PARISH_LONGWAY = { name: 'The Long Way Home', line: 'Only that it is long.' } as const;
