/** The Long Way Home (jobs/longway.ts, docs/LONGWAY.md): every number of it. Lists go by kind of stretch, by walker or by round, and say which. No imports but ids. */
import { AreaId, ModelId } from '../ids.ts';

/** What a stretch is, in the order the arms of the posts are drawn. `Last` is only ever the ninth. */
export const ROOM_KINDS = ['fight', 'named', 'walker', 'bench', 'cart', 'narrow', 'unknown', 'last'] as const;
export type RoomKind = (typeof ROOM_KINDS)[number];
export const Room = { Fight: 0, Named: 1, Walker: 2, Bench: 3, Cart: 4, Narrow: 5, Unknown: 6, Last: 7 } as const;
/** What *not on the map* can turn out to be when it is none of the others, in the order of SCENES (words/longway.ts): a table in the road (she eats), somebody's hat (they come for it, or somebody else does), a door and no house (somebody opens, or it was not them), all the lights at once (one light behind her takes from them, or else pennies). None: -1. */
export const Scene = { None: -1, Table: 0, Hat: 1, Door: 2, Lights: 3 } as const;
/** The last gate: who is worst tonight. */
export const Ending = { Crowd: 0, Dog: 1, Wind: 2 } as const;
export const ENDING_IDS = ['crowd', 'dog', 'wind'] as const;
/** What goes across the narrow place. */
export const Across = { Barrels: 0, Flock: 1, Tide: 2 } as const;
export const NARROW_IDS = ['barrels', 'flock', 'tide'] as const;

/** Who walks behind her, by place in every list that goes by walker. */
export const WALKER_IDS = ['baker', 'drummer', 'sisters', 'ferryman', 'bees', 'knocker', 'midwife', 'carrier', 'choir', 'lampboy', 'poacher', 'nobody'] as const;
export const WALKERS = WALKER_IDS.length;
export const Walker = { Baker: 0, Drummer: 1, Sisters: 2, Ferryman: 3, Bees: 4, Knocker: 5, Midwife: 6, Carrier: 7, Choir: 8, Lampboy: 9, Poacher: 10, Nobody: 11 } as const;
/** What kind of work each did. Two of a kind are worth half as much again each, three do something more (KIN_GIFT). */
export const Kin = { Hearth: 0, Field: 1, Water: 2 } as const;
export const KIN_OF: readonly number[] = [Kin.Hearth, Kin.Field, Kin.Water, Kin.Water, Kin.Field, Kin.Hearth, Kin.Hearth, Kin.Field, Kin.Hearth, Kin.Water, Kin.Field, Kin.Water];
/** At most so many behind her at once. */
export const BEHIND = 5;
/** What each gives while the light burns, at strength 1. */
export const GIFT = {
  /** Standing still for a second mends a share of her a second. */
  baker: { after: 1, share: 0.014 },
  /** Every eighth blow is a heavy one. */
  drummer: { every: 8, more: 1.5 },
  /** Every so many skills one is said twice (the kindness Said Twice, as it is). */
  sisters: {},
  /** Her step goes further by this share. */
  ferryman: { further: 0.34 },
  /** Whoever is near is stung. */
  bees: { reach: 2.6, dps: 7, every: 0.5 },
  /** The first blow on anybody counts so much more. */
  knocker: { more: 1 },
  /** Once on this road she gets up again, with this share of her life. */
  midwife: { health: 0.4, peace: 2 },
  /** Pennies and what is found. */
  carrier: { more: 0.25 },
  /** Skills come back sooner by this share for each light behind her. */
  choir: { sooner: 0.1 },
  /** A light that is out comes back after so many stretches, one at a time. */
  lampboy: { after: 2 },
  /** Nobody notices her until she is this near, or for so many seconds. */
  poacher: { near: 5, waits: 7 },
} as const;
/** How strong a gift is by how many of its kind of work are lit: one, two, three and more. */
export const KIN_STRENGTH: readonly number[] = [0, 1, 1.5, 1.5, 1.5, 1.5];
/** What three of a kind do besides. Hearth: this share of her life at every post. Field: her hand harder. Water: they duck once more. */
export const KIN_GIFT = { from: 3, hearth: 0.2, field: 0.15, water: 1 } as const;

/** Whose dead walk where: by AreaId, the small ones, whoever throws, the dog, the big one. From the fourth stretch on somebody from elsewhere turns up; on a road in the Round nobody does, they are seeing each other home. */
export const DEAD: readonly { small: ModelId; other: ModelId; far: ModelId; big: ModelId }[] = [
  { small: ModelId.TallowedA, other: ModelId.TallowedB, far: ModelId.Chandler, big: ModelId.Tollman },
  { small: ModelId.Drowned, other: ModelId.Drowned, far: ModelId.Eelwife, big: ModelId.Lockman },
  { small: ModelId.Gleaner, other: ModelId.Gleaner, far: ModelId.Crowman, big: ModelId.Mower },
  { small: ModelId.Slate, other: ModelId.Slate, far: ModelId.Slate, big: ModelId.Monitor },
  { small: ModelId.Neighbour, other: ModelId.Neighbour, far: ModelId.Lamplighter, big: ModelId.Coalman },
];
export const stranger = (area: number) => area !== AreaId.Snow;

export const ROAD = {
  /** Stretches, and how many swallows she has for all of it. */
  rows: 9, drinks: 3,
  /** Seconds before anybody comes once she is through a gate, and how far in she has to be; how near a gate's middle counts as through it. */
  arrive: 0.8, inside: 2.4, through: 1.7,
  /** A fight: the crowd of the first stretch and how many more each stretch brings, in how many waves; health and damage by stretch (a + b n). Beyond round III each step further adds `further` to both. */
  crowd: { from: 18, more: 1.7, waves: 4, second: 0.4, hp: [1.15, 0.06], power: [0.26, 0.012], further: 0.12, dog: 0.2, far: 0.14, elsewhere: 0.3, bigFrom: 3 },
  /** With somebody who wants walking by the wall there are fewer. */
  few: 0.65,
  /** Somebody well remembered: health and damage times, company, two traits from this stretch on. */
  named: { hp: 2, power: 0.85, company: 0.45, two: 5 },
  /** The walkers: how far apart in line, how fast they go, how long one is safe once it has ducked and after how long it has breath to duck again, how wide each is to a blow, how far from the wall they stand, how far from the gate and from each other; when she is less than `shy` metres into the room on their side they go over to the other. */
  line: { first: 1.5, apart: 1.05, speed: 6.6, ducks: 1, again: 5, safe: 2.2, radius: 0.22, wall: 0.4, spread: 0.8, beside: 2, shy: 5.5 },
  /** One of the small dead turns from her and goes for the last light in line. By round: from which stretch on, how often, how many at once. `last`: so much seldomer in the crowd at the last gate, and one at a time; `after`: not in the first seconds of a stretch; `from`: only one that far from her; `near`: how near is there; `takes`: how long it has to stand there; `shy`, `fast` as in enemies/chore.ts. */
  strays: { first: [3, 1, 0], every: [12, 11, 10], most: [1, 2, 2], last: 1.8, after: 6, from: 3, near: 1, takes: 1.8, shy: 2, fast: 0.8 },
  /** From this round and this stretch on the wind is up in every fight, and so often: heard and walked through as at the last gate (windEnd). */
  windy: { round: 3, first: 2, every: 19, after: 9 },
  /** A bench: this share of her life. The road itself gives a little at every post, by round. */
  rest: 0.34, post: [0.12, 0.17, 0.22],
  /** Pennies: a fight, and a little more for each stretch; one with a name; what a purse holds. Whoever goes out keeps this share, and so does whoever goes home early. */
  pennies: { fight: 14, each: 2, named: 24, /** For each light that is brought over a narrow place. */ over: 9, purse: [18, 40] }, kept: 0.5,
  /** Tobit's cart, by Ware: what each costs. A swallow; a pie (share of her life); a whetstone (her hand harder for the rest of the road); a light put right. */
  wares: { price: [26, 18, 34, 38], pie: 0.45, stone: 0.12 },
  /** *Not on the map*: how likely it is one of its own four and not just another of the kinds; how likely that one goes well; what it gives. How near she has to come. */
  unknown: { scene: 0.55, well: 0.65, eats: 0.3, near: 1.8 },
  /** The narrow place: how often something comes along each of its lines, how long it is seen before; by Across how fast it goes and how wide it is; what it does to her (a share of her life) and how it pushes. */
  narrow: { every: 2.6, warns: 1.2, speed: [6.5, 6, 5], radius: [0.6, 1, 1.2], hurts: 0.09, push: 5, /** How high the tide stands in its beds between two waves, and how fast it comes up and runs off, a second. */ ebb: 0.35, rises: 1.1, falls: 0.7, /** Metres before the planks at which it begins to come up. */ swell: 5 },
  /** The crowd at the last gate, in waves. The dog. The wind: how long, how often, how long one hears it coming, how far she has to have walked meanwhile, and how many come with it, in how many waves. */
  crowdEnd: { waves: 5, many: 1.25, gap: 20 }, dogEnd: { hp: 13, power: 1.25, scale: 1.75, pups: 2, every: 16 }, windEnd: { seconds: 80, every: 11, warns: 2.6, walks: 5, crowd: 0.3, waves: 2 },
  /** The hill: seconds from the last gate to the last door, and between two doors. */
  hill: { doors: 1.6, stays: 4.2 },
  /** Score for each light that gets there. */
  each: 20,
} as const;
export const Ware = { Swallow: 0, Pie: 1, Stone: 2, Light: 3 } as const;
