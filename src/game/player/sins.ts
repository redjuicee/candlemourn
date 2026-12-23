/** What the Sin-Eater carries (kits/eater.ts), for whoever has to ask in the middle of something: every blow (damage.ts), the walk (state.ts), the bar, the effects. */
export const sins = {
  count: 0,
  /** Times the usual: what their side does to the dead, what is done to them, how fast they walk. */
  deals: 1, takes: 1, walk: 1,
  /** On My Head: until when, 0 when it is not on; how much was meant for them meanwhile, and in how many blows. */
  headUntil: 0, took: 0, blows: 0,
  /** When the last one was eaten, and how many ever were, for the sixpence. */
  ateAt: -9, ever: 0,
};
