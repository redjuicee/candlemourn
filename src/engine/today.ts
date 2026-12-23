/** The day it is where the player sits, 2026-12-23, for the almanack (game/almanack.ts). Asked when a leaf is shown or taken, never by the game itself. */
const two = (n: number) => String(n).padStart(2, '0');
export const today = (now = new Date()): string => `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
