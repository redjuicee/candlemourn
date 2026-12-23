/**
 * More nights (docs/NIGHTS.md): the ids and numbers of kindnesses, of what the well-remembered do, of the conditions on the notices and
 * of what those pay. Words are in game/words/nights.ts, under the same ids. The order of each list is kept in saves: add at the end.
 */

/** Given at the lamps. The first 36 are for everybody, then six for each class in the order of ClassId. */
export const KINDNESS_IDS = [
  'bread', 'coat', 'socks', 'oil', 'wick', 'whetstone', 'second', 'steady', 'evening', 'headstart', 'flask', 'eye',
  'chestnuts', 'thread', 'cobbles', 'milk', 'elbows', 'saidTwice', 'chair', 'smallLights', 'window', 'dog', 'nettles', 'firstFree', 'soup',
  'nothingToLose', 'fullStomach', 'roomful', 'twoOfYou', 'armsLength', 'bigOnes', 'kindWord', 'change', 'stairs', 'twoCups', 'oneMoreLog',
  'bothSides', 'boxOfThree', 'longerChain', 'rowOfCandles', 'gently', 'morning',
  'bothEnds', 'fullCircles', 'heavierBell', 'itCarries', 'oneForLuck', 'throughTheWall',
  'widerSpade', 'roomForTwo', 'familyStone', 'bothWays', 'goodSoil', 'digAgain',
  'strongYear', 'wetLeaves', 'threeSkeps', 'comb', 'wholeRow', 'longLiveHer',
  'sundayBest', 'andYourSister', 'pairOfHorses', 'shoulders', 'andAgain', 'theyStayed',
  'saidProperly', 'morningsBread', 'deepDish', 'twoLoaves', 'broadBack', 'secondSitting',
] as const;
export type KindnessId = (typeof KINDNESS_IDS)[number];
export const KINDNESS_COUNT = KINDNESS_IDS.length;
export const SHARED_KINDNESSES = 36, CLASS_KINDNESSES = 6;
/** Index of each, for `g.run.gifts[Kind.bread]`. */
export const Kind = Object.fromEntries(KINDNESS_IDS.map((id, i) => [id, i])) as Readonly<Record<KindnessId, number>>;
/** ClassId of the only one it is for, or -1. */
export const kindFor = (k: number) => (k < SHARED_KINDNESSES ? -1 : Math.floor((k - SHARED_KINDNESSES) / CLASS_KINDNESSES));
/** How often each may be taken in one go. Those not named: once. */
const MOST: Partial<Record<KindnessId, number>> = { bread: 3, coat: 2, socks: 2, oil: 2, wick: 2, whetstone: 3, second: 3, steady: 2, evening: 2, headstart: 2, flask: 2, eye: 2, chestnuts: 3, thread: 2, cobbles: 2, smallLights: 2, window: 3, dog: 2, firstFree: 2, soup: 3, bigOnes: 2 };
export const KINDNESS_MOST: readonly number[] = KINDNESS_IDS.map((id) => MOST[id] ?? 1);

/** Every number a kindness's line speaks of. Per one taken, unless it says otherwise. */
export const KINDNESS = {
  /** Dishes: how many, how far from the lamp, seen from, taken by standing within `take` for `hold` seconds with nobody awake within `peace`. */
  dishes: { many: 3, ring: 2.1, seen: 7, take: 0.75, hold: 0.7, peace: 5 },
  bread: { health: 40 }, coat: { less: 0.2 }, socks: { speed: 0.14 }, oil: { flame: 40, light: 0.25 }, wick: { more: 0.5 },
  whetstone: { more: 0.33 }, second: { more: 0.4 }, steady: { more: 0.33 }, evening: { sooner: 0.5 }, headstart: { charges: 1 }, flask: { more: 2, heals: 0.25 }, eye: { critical: 15 },
  chestnuts: { damage: 12, radius: 2.4 }, thread: { every: 5, others: 3, reach: 5, share: 0.7 }, cobbles: { dps: 9, life: 3, radius: 0.7, every: 0.35 }, milk: { slow: 0.5, seconds: 2 },
  elbows: { stun: 1.5, push: 9, reach: 1.9 }, saidTwice: { every: 4, after: 0.4, share: 0.8, /** Nine Tailors is one stroke then, as hard as this many. */ nine: 3 }, chair: { seconds: 3.5, reach: 10 },
  smallLights: { lights: 3, radius: 1.9, dps: 8, turn: 2.4 }, window: { every: 2, damage: 14, reach: 9 }, dog: { damage: 9, hp: 90, back: 12 },
  nettles: { damage: 18 }, firstFree: { every: 8 }, soup: { every: 10, health: 15 },
  nothingToLose: { under: 0.33, more: 0.5 }, fullStomach: { over: 0.95, more: 0.33 }, roomful: { each: 0.03, most: 0.45, reach: 5 }, twoOfYou: { more: 0.35, reach: 6 },
  armsLength: { over: 6, more: 0.33 }, bigOnes: { more: 0.25 }, kindWord: { under: 0.25 }, change: { times: 2 }, stairs: { finds: 3, cherished: 1 }, twoCups: { more: 2 }, oneMoreLog: { health: 0.5, peace: 2 },
  // The classes' own. `wide`: times the usual size. `again`, `share`: how long after, and how much of it.
  bothSides: { full: 2 }, boxOfThree: { apart: 0.85, share: 0.6 }, longerChain: { wide: 1.75 }, rowOfCandles: { many: 3, apart: 2.6 }, gently: { finish: 0.5 }, morning: { keeps: 0.5 },
  bothEnds: { again: 0.24 }, fullCircles: { hums: 1, share: 0.75 }, heavierBell: { wide: 1.45, harder: 2.2 }, itCarries: { reach: 6 }, oneForLuck: { again: 0.45, radius: 14, harder: 5, stun: 0.9 }, throughTheWall: { length: 11, width: 1.3, harder: 1.35 },
  widerSpade: { arc: 1.4, further: 0.35 }, roomForTwo: { wide: 1.75 }, familyStone: { damage: 24, stun: 0.4, every: 0.5 }, bothWays: {}, goodSoil: { hold: 1.6, boss: 0.7 }, digAgain: {},
  strongYear: { bees: 1 }, wetLeaves: { wide: 1.5, longer: 1.75 }, threeSkeps: { more: 1 }, comb: { dps: 9, every: 0.5 }, wholeRow: { many: 3 }, longLiveHer: { longer: 2 },
  sundayBest: { more: 0.5 }, andYourSister: { brings: 1, keeps: 2 }, pairOfHorses: { apart: 2.4 }, shoulders: { mends: 0.05 }, andAgain: { after: 0.36 }, theyStayed: { many: 2 },
  saidProperly: { further: 0.6 }, morningsBread: { many: 6 }, deepDish: { wide: 1.45, mends: 0.01, most: 10 }, twoLoaves: {}, broadBack: { mends: 0.02 }, secondSitting: { after: 0.7, share: 0.6 },
} as const;

/** What the well-remembered do (docs/NIGHTS.md, 2). 0 is nothing. */
export const TRAIT_IDS = ['none', 'plates', 'twice', 'stove', 'cold', 'backDoor', 'lookedAfter', 'twins', 'toldNot', 'late', 'knewAll', 'letGo', 'temper'] as const;
export type TraitId = (typeof TRAIT_IDS)[number];
export const Trait = Object.fromEntries(TRAIT_IDS.map((id, i) => [id, i])) as Readonly<Record<TraitId, number>>;

/** Conditions on a notice, and how many candles heavy each is. */
export const CONDITION_IDS = ['dogs', 'noMoon', 'again', 'warm', 'lampsUnwell', 'shortOfOil', 'anybody', 'midnight', 'bigFamily', 'outing', 'coffee', 'thinSkin', 'nobody', 'onceOnly', 'fog', 'quiet'] as const;
export type ConditionId = (typeof CONDITION_IDS)[number];
export const Condition = Object.fromEntries(CONDITION_IDS.map((id, i) => [id, i])) as Readonly<Record<ConditionId, number>>;
export const CONDITION_WEIGHT: readonly number[] = [2, 2, 3, 1, 1, 1, 2, 1, 1, 3, 2, 2, 3, 3, 1, 2];

/** What a notice pays, and the least weight it is offered for. */
export const PAY_IDS = ['pennies', 'finds', 'years', 'twoAtLamps', 'cherished', 'strengthened'] as const;
export type PayId = (typeof PAY_IDS)[number];
export const PAY_FROM: readonly number[] = [1, 1, 1, 1, 2, 2];
export const NOTICES = { many: 3, pennies: 260, finds: 4, years: 1.5 } as const;

/** Sitting up: stubs of candle one starts with, what each candle put out adds to pennies and to the levels of what is found, and what every stair does to the dead: times `each`, and once times `first`, so that the first one is felt. */
export const SITTING = { stubs: 3, pennies: 0.25, items: 1, first: 1.15, each: { hp: 1.37, damage: 1.42, boss: 1.4 } } as const;

/**
 * Heavier by choice (docs/NIGHTS.md, 10): pennyweights on the scale by the board, 0 to `most`. Every one of them changes how the dead behave, and
 * those before it stay: from how many on is ON_SCALE, the numbers are WEIGHT, and it is all asked for by game/foes.ts and whoever it concerns. Beside that
 * a little of the plain kind, by how many there are, as shares: more health and damage for the dead, more health (`boss`) and damage (`keeper`) for whoever keeps the candle.
 * What the scale adds to a blow never takes it past `blow` of her full health. The rest is what each one pays. docs/BALANCE.md says what came of it.
 */
export const HEAVY = {
  most: 5, hp: [0, 0.18, 0.36, 0.54, 0.72, 0.9] as readonly number[], damage: [0, 0.26, 0.42, 0.7, 1, 1.35] as readonly number[], boss: [0, 0.14, 0.28, 0.45, 0.65, 0.85] as readonly number[], keeper: [0, 0.12, 0.25, 0.4, 0.55, 0.75] as readonly number[],
  blow: 0.85,
  pennies: 0.2, items: 1, kept: 0.1, cherished: 0.2, years: 0.15,
  /** What the Bidder's guests have more of, as shares of what the dead get in damage and in health by the scale. */
  company: { health: 1.5, power: 0.4 },
  /** From so many on whatever cherished is found is heavy: one coat ahead of its steps for good (Item.heavy). */
  coat: 3,
} as const;
/** From how many pennyweights on: company, one more in every hall, the errand of the wounded, a keeper who knows her, somebody who walks after her. */
export const ON_SCALE = { company: 1, more: 2, errand: 3, known: 4, caller: 5 } as const;
export const WEIGHT = {
  /** The dead come in threes: `tokens` more may strike at one moment, the news goes on to the nearest pack within `hears` metres after `later` seconds, and `behind` of them (a share) make for the far side of her. */
  company: { tokens: 1, hears: 13, later: 0.7, behind: 0.34 },
  /** One more in every hall: a big one with this chance, or else one who throws. And one more of the well-remembered, with two traits. */
  more: { big: 0.4, remembered: 1 },
  /** Under `under` of its health one of the small ones runs for the nearest who have not heard yet, `near` to `far` metres off, for `patience` seconds at the most; `atOnce` at one time, one every `every` seconds. What burns or lies on the floor of theirs stays `floor` times as long. */
  errand: { under: 0.4, near: 4, far: 24, reach: 2.6, patience: 9, atOnce: 2, every: 2.5, quick: 1.12, floor: 1.5 },
  /** Whoever keeps the candle does what is meant for the second meeting (data/again.ts) from the first on, and again after this share of the usual time. Lamps give back this share of her health, and the house behind them no more than that. */
  known: { again: 0.77, lamps: 0.5 },
  /** Somebody well-remembered never loses sight of her, and after the first time comes back once, `after` seconds later at the soonest and in another part of the place, `near` to `far` metres off: times this health and damage. */
  caller: { after: 14, near: 8, far: 13, hp: 1.3, damage: 1.1, scale: 1.05, form: 1.2 },
} as const;
/** Numbers of the register: a candle has been put out with this many on the scale. By pennyweights; the first is never written. */
export const HEAVY_IDS: readonly string[] = Array.from({ length: HEAVY.most + 1 }, (_, n) => `heavy.${n}`);
/** Candles in a row that she put out without going out before the board offers one more. */
export const SURE_CANDLES = 2;
