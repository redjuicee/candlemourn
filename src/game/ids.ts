/** Numeric ids shared by the simulation and the presentation. Plain constants, so Node can run the simulation in tests. */
export const ModelId = { Mourner: 0, TallowedA: 1, TallowedB: 2, Wickhound: 3, Chandler: 4, Tollman: 5, Osmer: 6, Ida: 7, Bess: 8, Tobit: 9, Maud: 10,
  Ringer: 11, Sexton: 12, Teller: 13, Bidder: 14,
  /** Who comes when the Bidder asks, and what the classes put down: a stone, a hive, a bell in its frame, an open grave. */
  Guest: 15, Horse: 16, Headstone: 17, Skep: 18, BellFrame: 19, Grave: 20,
  /** The dead of the Weir, and who keeps them (docs/PLACES.md). */
  Drowned: 21, Eelwife: 22, Lockman: 23, Hester: 24,
  /** The dead of the Long Field, and whose harvest it is. */
  Gleaner: 25, Crowman: 26, Mower: 27, Harvey: 28,
  /** The dead of the Ferry School, and who has not closed the register (docs/PLACES-4.md). */
  Monitor: 29, Slate: 30, FerryDog: 31, Allbright: 32,
  /** The Sin-Eater, and the long table with its chairs. */
  Eater: 33, Table: 34,
  /** The dead of the Round, and who has one more to deliver (docs/PLACES-5.md). */
  Neighbour: 35, Lamplighter: 36, Coalman: 37, Goose: 38, Perrin: 39 } as const;
export type ModelId = (typeof ModelId)[keyof typeof ModelId];
/** File names under public/assets/char, by ModelId. */
export const MODEL_FILES = ['mourner', 'tallowed_a', 'tallowed_b', 'wickhound', 'chandler', 'tollman', 'osmer', 'ida', 'bess', 'tobit', 'maud',
  'ringer', 'sexton', 'teller', 'bidder', 'guest', 'horse', 'headstone', 'skep', 'bell_frame', 'grave',
  'drowned', 'eelwife', 'lockman', 'hester', 'gleaner', 'crowman', 'mower', 'harvey',
  'monitor', 'slate', 'ferry_dog', 'allbright', 'eater', 'table',
  'neighbour', 'lamplighter', 'coalman', 'goose', 'perrin'] as const;

/** Who goes in tonight. See docs/CLASSES.md. */
export const ClassId = { Mourner: 0, Ringer: 1, Sexton: 2, Teller: 3, Bidder: 4, Eater: 5 } as const;
export type ClassId = (typeof ClassId)[keyof typeof ClassId];
export const CLASS_COUNT = 6;
/** Their keys in words, pictures and files, by ClassId. */
export const CLASS_KEYS = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'] as const;
export type ClassKey = (typeof CLASS_KEYS)[number];
/** The places on the bar, the same for every class: left button, right button, Q, W, E, R, Space, 1. */
export const Bar = { Main: 0, Second: 1, Q: 2, W: 3, E: 4, R: 5, Step: 6, Drink: 7 } as const;
export const BAR_COUNT = 8;

/**
 * Clip ids. The heroes share these names by place on the bar: reap1..3 are the three blows of the left button, lance the right
 * button, censer Q, snuff W, vigil E, dawnfall R, dash Space, drink 1. For the Mourner they are also what the names say.
 * The renderer maps them to the clip names in docs/ART.md; a model without one falls back to idle. */
export const CLIPS = [
  'idle', 'walk', 'run', 'hit', 'death', 'alert',
  'reap1', 'reap2', 'reap3', 'lance', 'censer', 'snuff', 'vigil', 'dawnfall', 'dash', 'drink',
  'attack', 'attack2', 'rise', 'sit', 'circle', 'stuck',
  'reach', 'snuffout', 'summon', 'frenzy', 'kneel', 'speak',
] as const;
export type ClipName = (typeof CLIPS)[number];
export const Clip = Object.fromEntries(CLIPS.map((c, i) => [c, i])) as { readonly [K in ClipName]: number };

export const SkillId = {
  None: 0,
  Reap: 1, Lance: 2, Censer: 3, Vigil: 4, Snuff: 5, Dawnfall: 6, Wickstep: 7, Chrism: 8,
  /** The dead of the Long Field (enemies/gleaner.ts, crowman.ts, mower.ts). */
  GleanerSnatch: 9, GleanerClod: 10, CrowmanStrike: 11, CrowmanBirds: 12, MowerOne: 13, MowerTwo: 14, MowerThree: 15,
  // The dead.
  TallowSwipe: 16, TallowLunge: 17, HoundLeap: 18, WaxLob: 19, WaxPuddle: 20, LadleSwipe: 21, TollSlam: 22, TollSweep: 23,
  /** What the well-remembered do besides (systems/elites.ts): Ev.TraitDone says which trait. */
  Remembered: 24,
  /** The dead of the Weir (enemies/weir.ts). HookBlow is what follows when the hook has fetched her. */
  DrownedSlap: 25, DrownedHold: 26, NetThrow: 27, NetReel: 28, HookSweep: 29, HookPull: 30, HookBlow: 31,
  OsmerSweep: 32, OsmerFloor: 33, OsmerReach: 34, OsmerSnuffout: 35, OsmerSummon: 36, OsmerFrenzy: 37,
  /** What an Inkwell throws in the Ferry School, and what stays on the floor of it (enemies/school.ts). */
  InkThrow: 38, InkBlot: 39,
  // The other classes, eight numbers each in the order of the bar; Chrism (8) is everybody's. The last of each eight is for what their skills leave behind.
  Toll: 40, Peal: 41, PassingBell: 42, Muffle: 43, Sally: 44, NineTailors: 45, Backstroke: 46, Hum: 47,
  Dig: 48, Spadeful: 49, OpenGrave: 50, Headstone: 51, LychWay: 52, FillIn: 53, GoUnder: 54, Earth: 55,
  Tell: 56, Smoke: 57, Skep: 58, Honey: 59, Crape: 60, Queen: 61, Drift: 62, Sting: 63,
  Knock: 64, Ask: 65, Lift: 66, CloseRanks: 67, BlackHorse: 68, WholeVillage: 69, ExcuseMe: 70, Guest: 71,
  // Hester Quill (enemies/hester.ts).
  HesterMow: 72, HesterThrust: 73, HesterKey: 74, HesterWave: 75, HesterWheel: 76, HesterRush: 77, HesterHands: 78,
  // Harvey Tull (enemies/harvey.ts). HarveyWalk is the row that walks, for somebody he has met before.
  HarveyWalk: 79,
  HarveyRow: 90, HarveyCut: 91, HarveyBack: 92, HarveyCorn: 93, HarveyThree: 94, HarveyOver: 95, HarveySwathe: 96,
  /** The dead of the Ferry School (enemies/school.ts). */
  MonitorSwing: 80, MonitorBell: 81, SlateHand: 82,
  // Miss Allbright (enemies/allbright.ts).
  AllbrightLines: 83, AllbrightPoint: 84, AllbrightPage: 85, AllbrightBeam: 86, AllbrightSwing: 87, AllbrightCall: 88, AllbrightAgain: 89,
  // The Sin-Eater, in the order of the bar like the others: Say Grace, Crust, Second Helping, Let It Lie, On My Head, The Whole Table, Leave the Table, and what a burden does.
  Commons: 97, Crust: 98, Second: 99, LetLie: 100, OnMyHead: 101, Table: 102, Leave: 103, Burden: 104,
  /**
   * What the second ways (game/ways.ts) throw, leave behind and strike with, five numbers for each class in the order of the bar from the right button to R.
   * The skill on the bar keeps its own number: that is what is cast, costs and cools. These are for its shots, patches, waves and Ev.Impact.
   */
  LanceWay: 105, CenserWay: 106, SnuffWay: 107, VigilWay: 108, DawnfallWay: 109,
  PealWay: 110, PassingBellWay: 111, MuffleWay: 112, SallyWay: 113, NineTailorsWay: 114,
  SpadefulWay: 115, OpenGraveWay: 116, HeadstoneWay: 117, LychWayWay: 118, FillInWay: 119,
  SmokeWay: 120, SkepWay: 121, HoneyWay: 122, CrapeWay: 123, QueenWay: 124,
  AskWay: 125, LiftWay: 126, CloseRanksWay: 127, BlackHorseWay: 128, WholeVillageWay: 129,
  CrustWay: 130, SecondWay: 131, LetLieWay: 132, OnMyHeadWay: 133, TableWay: 134,
  // The dead of the Round (enemies/snow.ts) and Perrin Lowe (enemies/perrin.ts).
  NeighbourSweep: 135, NeighbourHold: 136, LampLight: 137, LampPoke: 138, CoalSack: 139, CoalEmber: 140, GeeseRun: 141,
  PerrinLetters: 142, PerrinKnock: 143, PerrinDrift: 144, PerrinStick: 145, PerrinGates: 146, PerrinLast: 147,
  // What the five of them do for somebody who has been there often (data/more.ts, enemies/more.ts), two each.
  OsmerTrail: 148, OsmerLamps: 149, HesterBoat: 150, HesterClose: 151, HarveyRound: 152, HarveyFlail: 153, AllbrightNine: 154, AllbrightStatues: 155, PerrinAcross: 156, PerrinTracks: 157,
} as const;
export type SkillId = (typeof SkillId)[keyof typeof SkillId];
/** One more than the highest SkillId, for tables. */
export const SKILL_COUNT = 158;
/** ClassId of a player's skill, or -1. Chrism counts as the Mourner's. */
export const classOfSkill = (skill: number) => (skill >= 1 && skill <= 8 ? 0 : skill >= 40 && skill < 72 ? 1 + ((skill - 40) >> 3) : skill >= SkillId.Commons && skill <= SkillId.Burden ? 5 : skill >= SkillId.LanceWay && skill <= SkillId.TableWay ? Math.floor((skill - SkillId.LanceWay) / 5) : -1);
/** Which of its class's eight a skill is: 0..6 in the order of the bar, 7 for what they leave behind. For the classes from the Ringer on. What a second way does has the place of its skill. */
export const eighthOf = (skill: number) => (skill >= SkillId.LanceWay ? 1 + (skill - SkillId.LanceWay) % 5 : skill >= SkillId.Commons ? skill - SkillId.Commons : skill & 7);

export const Side = { Mourner: 0, Dead: 1 } as const;
export const TelegraphShape = { Circle: 0, Cone: 1, Line: 2, Ring: 3,
  /** A piece of a ring, ARC_DEPTH deep: v is its outer radius, y its half angle. */ Arc: 4 } as const;
export const ARC_DEPTH = 3;
export const Rarity = { Plain: 0, Kept: 1, Cherished: 2, /** A cherished thing that remembers (data/finds.ts). */ Beloved: 3 } as const;
export const Slot = { Snuffer: 0, Shroud: 1, Lantern: 2, Ring: 3, Hood: 4, Gloves: 5, Boots: 6, Brooch: 7 } as const;
export const SLOT_COUNT = 8;
/** The people of the Late House (docs/HOME.md). 0 is nobody. */
export const NpcId = { Nobody: 0, Ida: 1, Bess: 2, Tobit: 3, Maud: 4 } as const;
export type NpcId = (typeof NpcId)[keyof typeof NpcId];
export const UiSound = { Hover: 0, Click: 1, Open: 2, Close: 3, Equip: 4, Error: 5, Title: 6, Coins: 7, Strengthen: 8, Change: 9, Stash: 10, /** A point of the trade given, all of them back, a leaf of the register. */ Spend: 11, Unspend: 12, Leaf: 13 } as const;

/** Where a night is spent: the abbey, the Weir, the Long Field (docs/PLACES.md), the Ferry School (docs/PLACES-4.md), the Round (docs/PLACES-5.md). */
export const AreaId = { Abbey: 0, Weir: 1, Field: 2, School: 3, Snow: 4 } as const;
export type AreaId = (typeof AreaId)[keyof typeof AreaId];
export const AREA_COUNT = 5;
/** Whether the Round is open: raising AREA_COUNT is enough for its deeds, its likenesses and its lane on the maps. */
export const ROUND_OPEN: boolean = (AREA_COUNT as number) > AreaId.Snow;
export const AREA_KEYS = ['abbey', 'weir', 'field', 'school', 'snow'] as const;
/** All of them that there are ids for, also one that is still being built: for ?area=, the bots and its files. */
export const PLACE_KEYS = AREA_KEYS;
/** Who is met in one place only, by AreaId. Whoever is on none of these lists (heroes, company, the Late House, the dogs) may turn up anywhere. */
const ONLY_IN: readonly (readonly ModelId[])[] = [
  [ModelId.TallowedA, ModelId.TallowedB, ModelId.Chandler, ModelId.Tollman, ModelId.Osmer],
  [ModelId.Drowned, ModelId.Eelwife, ModelId.Lockman, ModelId.Hester],
  [ModelId.Gleaner, ModelId.Crowman, ModelId.Mower, ModelId.Harvey],
  [ModelId.Monitor, ModelId.Slate, ModelId.FerryDog, ModelId.Allbright],
  [ModelId.Neighbour, ModelId.Lamplighter, ModelId.Coalman, ModelId.Goose, ModelId.Perrin],
];
/** Whether the Weir has its own dead (enemies/drowned.ts, eelwife.ts, lockman.ts). `cast` in world/weir.ts says who stands there for whom of the abbey's. This changes what is spawned and what is loaded together. */
export const WEIR_DEAD: boolean = true;
/** The same for the Long Field (enemies/gleaner.ts, crowman.ts, mower.ts): `FIELD_CAST` in world/field.ts. Its models are 25 to 28 (Gleaner, Crowman, Mower, Harvey). */
export const FIELD_DEAD: boolean = true;
/** Whose dead walk in an area: its own, or the abbey's until they are there. */
const deadOf = (area: number) => ((area === AreaId.Weir && !WEIR_DEAD) || (area === AreaId.Field && !FIELD_DEAD) ? AreaId.Abbey : area);
/** The ModelIds a night in `area` can need: only these are loaded. Whoever is asked for all the same is not drawn (engine/characters.ts). `dog`: Farthing is hers, and goes everywhere. */
export const modelsFor = (area: number, dog = false): ModelId[] => MODEL_FILES.map((_, id) => id as ModelId).filter((id) => (dog && id === ModelId.FerryDog) || ONLY_IN.every((who, a) => a === deadOf(area) || !who.includes(id)));
/** Who is met beside one of the six only, by ClassId: herself first, then what she brings and nobody else has. Loaded for whoever goes in tonight. */
const ONLY_WITH: readonly (readonly ModelId[])[] = [
  [ModelId.Mourner], [ModelId.Ringer], [ModelId.Sexton, ModelId.Grave], [ModelId.Teller, ModelId.Skep], [ModelId.Bidder, ModelId.Horse], [ModelId.Eater, ModelId.Table],
];
/** The ModelIds a night in `area` needs whoever goes in, and those `cls` adds. */
export const modelsOfPlace = (area: number, dog = false): ModelId[] => modelsFor(area, dog).filter((id) => !ONLY_WITH.some((who) => who.includes(id)));
/**
 * Whoever of the dead of a place never stands within twenty metres of its first stair: fetched behind the title, once the door stands open (main.ts). Over 120 plans of each
 * place the nearest of any of them was 24 m off; a pack comes in when she is within 31. Should somebody go in and be there before them, the night holds still until they are (Characters.lacks).
 */
const BEHIND: readonly (readonly ModelId[])[] = [[ModelId.Chandler, ModelId.Tollman, ModelId.Wickhound], [ModelId.Eelwife, ModelId.Lockman, ModelId.Wickhound], [ModelId.Crowman, ModelId.Mower, ModelId.Wickhound], [ModelId.FerryDog, ModelId.Monitor, ModelId.Wickhound], [ModelId.Neighbour, ModelId.Lamplighter, ModelId.Coalman]];
export const modelsBehind = (area: number, dog = false): ModelId[] => (BEHIND[area] ?? []).filter((id) => id !== ModelId.FerryDog || !dog);
/** Whoever is met minutes later, or only on some nights: who keeps the candle, the four of the Late House, a guest, a stone, a bell. They come after everything else. */
const LATER: readonly ModelId[] = [ModelId.Guest, ModelId.Headstone, ModelId.BellFrame, ModelId.Ida, ModelId.Bess, ModelId.Tobit, ModelId.Maud, ModelId.Osmer, ModelId.Hester, ModelId.Harvey, ModelId.Allbright, ModelId.Perrin];
const AT_HOME: ReadonlySet<ModelId> = new Set([ModelId.Ida, ModelId.Bess, ModelId.Tobit, ModelId.Maud]);
/** `home`: the night begins in the Late House, and its four are there from the first picture on. */
export const modelsLater = (area: number, home = false): ModelId[] => { const here = modelsOfPlace(area); return LATER.filter((id) => here.includes(id) && !(home && AT_HOME.has(id))); };
/** Who has to be there before the door opens, whoever goes in. */
export const modelsFirst = (area: number, dog = false, home = false): ModelId[] => { const not = new Set<ModelId>([...modelsBehind(area, dog), ...modelsLater(area, home)]); return modelsOfPlace(area, dog).filter((id) => !not.has(id)); };
/** Who may come to the Wake (jobs/wake.ts): the dead of the first four places and none of those who keep a light. Nobody comes from the Round: they are seeing each other home, and it is five bodies less to fetch. */
export const modelsOfAll = (dog = false): ModelId[] => MODEL_FILES.map((_, id) => id as ModelId).filter((id) => (id !== ModelId.FerryDog || dog) && !ONLY_IN[AreaId.Snow]!.includes(id) && id !== ModelId.Osmer && id !== ModelId.Hester && id !== ModelId.Harvey && id !== ModelId.Allbright && !ONLY_WITH.some((who) => who.includes(id)));
/** Whose body each of the six has, by ClassId. */
export const BODY_OF: readonly ModelId[] = [ModelId.Mourner, ModelId.Ringer, ModelId.Sexton, ModelId.Teller, ModelId.Bidder, ModelId.Eater];
export const modelsWith = (cls: number): readonly ModelId[] => ONLY_WITH[cls] ?? ONLY_WITH[0]!;

/** The seven places of the abbey, in the order of docs/LORE.md, the Late House, then the seven of the Weir and the seven of the Long Field in the same order. */
export const PLACES = ['stair', 'well', 'pouring', 'belfry', 'names', 'ninth', 'keeping', 'house', 'landing', 'towpath', 'nets', 'lane', 'eels', 'race', 'wheelhouse',
  'gap', 'headland', 'barn', 'corn', 'stackyard', 'lastrow', 'topfield',
  'stage', 'yard', 'infants', 'cloaks', 'longroom', 'causeway', 'lamphead',
  'lanetop', 'green', 'smithy', 'gardens', 'row', 'stones', 'lastlane'] as const;
export type Place = (typeof PLACES)[number];
/** What a place is for, whichever area it belongs to: where one comes in, where the ways part, the three with a lamp, the last way, the round floor at the end of it. */
export type Role = 'start' | 'hub' | 'hall' | 'way' | 'keep' | 'house';
const ROLES: Readonly<Record<Place, Role>> = {
  stair: 'start', well: 'hub', pouring: 'hall', belfry: 'hall', names: 'hall', ninth: 'way', keeping: 'keep', house: 'house',
  landing: 'start', towpath: 'hub', nets: 'hall', lane: 'hall', eels: 'hall', race: 'way', wheelhouse: 'keep',
  gap: 'start', headland: 'hub', barn: 'hall', corn: 'hall', stackyard: 'hall', lastrow: 'way', topfield: 'keep',
  stage: 'start', yard: 'hub', infants: 'hall', cloaks: 'hall', longroom: 'hall', causeway: 'way', lamphead: 'keep',
  lanetop: 'start', green: 'hub', smithy: 'hall', gardens: 'hall', row: 'hall', stones: 'way', lastlane: 'keep',
};
export const roleOf = (p: Place): Role => ROLES[p];
/** The places of each area by AreaId: start, hub, the three halls, way, keep. */
export const AREA_PLACES: readonly (readonly Place[])[] = [['stair', 'well', 'pouring', 'belfry', 'names', 'ninth', 'keeping'], ['landing', 'towpath', 'nets', 'eels', 'lane', 'race', 'wheelhouse'],
  ['gap', 'headland', 'barn', 'stackyard', 'corn', 'lastrow', 'topfield'],
  ['stage', 'yard', 'infants', 'cloaks', 'longroom', 'causeway', 'lamphead'],
  ['lanetop', 'green', 'smithy', 'gardens', 'row', 'stones', 'lastlane']];
