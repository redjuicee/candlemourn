/** Places in the Late House that the simulation needs without the rest of world/home.ts: local metres from the house's far corner. */
export const DOOR = { x: 11, z: 0 } as const;
/** The board with the notices, on the wall this side of the door. */
export const NOTICE_BOARD = { x: DOOR.x - 1.15, z: DOOR.z } as const;
/** The register, open on its lectern under the window between the firewood and Bess's shelf. */
export const LECTERN = { x: 7.05, z: 0.55 } as const;
/** What hangs on the wall on the other side of the door once somebody has drawn her (Happen.likeness): the middle of the sheet. */
export const LIKENESS_AT = { x: DOOR.x + 1.2, y: 1.55, z: DOOR.z + 0.1 } as const;
