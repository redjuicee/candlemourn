/** Places in the Late House that the simulation needs without the rest of world/home.ts: local metres from the house's far corner. */
export const DOOR = { x: 11, z: 0 } as const;
/** The board with the notices, on the wall this side of the door. */
export const NOTICE_BOARD = { x: DOOR.x - 1.15, z: DOOR.z } as const;
/** The register, open on its lectern under the window between the firewood and Bess's shelf. */
export const LECTERN = { x: 7.05, z: 0.55 } as const;
