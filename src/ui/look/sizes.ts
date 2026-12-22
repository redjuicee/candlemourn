/** Where things are in the painted pictures, for the pages that lay something over them. Design pixels. */
/** Shares of his health at which Osmer changes, for the pins. Change it here if game/enemies does. */
export const BOSS_PINS = [0.68, 0.36] as const;
/** The map's ring is RING square, its window ROUND wide each way from the middle, and the three cups hang at these angles. */
export const RING = 260, ROUND = 95;
export const CUPS = [Math.PI / 2 + 0.44, Math.PI / 2, Math.PI / 2 - 0.44] as const;
