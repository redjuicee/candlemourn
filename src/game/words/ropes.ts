/** The bell rope of each hall in the Ferry School (systems/ropes.ts), over it as she comes near, and what is said the first time about those who sit there. House rules are in docs/LORE.md. */
export const ROPE_UI = {
  name: 'The Bell Rope',
  /** Not rung yet; rung once, before the lamp; rung again. */
  ready: 'Pull it, and everybody sits down.', waits: 'Rung. Once more, when the lamp burns.', done: 'Rung twice. She only ever rang twice.',
  /** Said as they sit down: before the lamp, after it. */
  sat: ['Everybody sits down. It is still in their knees.', 'Down they go. Nobody has to be told twice.'],
  nobody: 'Nobody there to hear it. It has not been used up.',
} as const;
export const SCHOOL_HINTS = {
  slates: 'They only move while you look away. Turn round now and then.',
  rung: 'His bell keeps them coming, though you look. Stop his arm.',
  ink: 'One of them has ink. Mind where you put your feet.',
  rope: 'pulls the bell rope. Everybody sits down for a moment.',
} as const;
