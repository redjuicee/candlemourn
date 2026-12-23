import type { March } from './corn.ts';
import type { World } from '../core/ecs.ts';
import type { EventBus } from '../core/events.ts';
import type { Rng } from '../core/math.ts';
import type { DungeonData, Nav } from '../world/types.ts';
import type { SetId } from './data/finds.ts';
import type { Place } from './ids.ts';
import type { OwnSave, SavedItem, Waits } from './save.ts';
import type { LeafPay } from './data/almanack.ts';

/** Player input for one step, already turned into world terms. `pressed` bits are set for exactly one step. */
export interface InputState {
  /** Pointer on the floor plane. */
  aimX: number; aimZ: number;
  /** Entity handle under the pointer (enemy, loot, one of the house (Folk) or an open door (Doorway)), or 0. */
  hover: number;
  /** Bit per Button: held now / went down since the last step. */
  held: number; pressed: number;
  /** Walking by hand, by a stick or by keys: a direction on the floor, 0 to 1 long. Both 0 unless somebody pushes. */
  stickX: number; stickZ: number;
  /** The controller is what is being played with: whoever is meant gets a mark on the floor (fx/index.ts). */
  pad: boolean;
}
/** Whether she is being walked by hand. */
export const steers = (g: Game) => g.input.stickX !== 0 || g.input.stickZ !== 0;
/** By place on the bar (Bar in ids.ts), not by skill: every class has its own behind them. */
export const Button = { Move: 1, Second: 2, Q: 4, W: 8, E: 16, R: 32, Step: 64, Drink: 128, Stand: 256 } as const;

export interface Affix { stat: string; value: number; text: string }
export interface Item { name: string; slot: number; rarity: number; level: number; line: string; affixes: Affix[]; effect: string | null; effectText: string; score: number;
  /** A number of its own that never changes and that no other thing has while the page is open. Commands are given it, so that they mean this one wherever it has got to. */
  uid: number;
  /** ClassId of the only one who can use it, or -1. */
  cls: number;
  /** Its id among ITEMS or CHERISHED in text.ts: for its picture and for saving. */
  base: string;
  /** Times strengthened, 0 to 5, and how often a line of it was changed. `affixes` already have the steps in them; `first` holds the values before any. */
  steps: number; changed: number; first: number[];
  /** How many of the dead have been finished with it on: only a beloved thing counts. */
  count: number;
  /** Whose it was (data/finds.ts), or null. */
  of: SetId | null;
  /** A cherished thing found with enough on the scale (HEAVY.coat): its lines read as if it had been strengthened once more than it has. */
  heavy: boolean;
  /** The almanack's (game/almanack.ts): it goes back when the night is over. */
  lent?: boolean;
  /** Tied with a bit of thread: it is not sold and not left anywhere until the thread is off again (game/heap.ts). */
  tied?: boolean }

/** Where an item is, for commands and pages. */
export const Where = { Bag: 0, Worn: 1, Stash: 2, Shelf: 3, SoldBack: 4 } as const;
export type Where = (typeof Where)[keyof typeof Where];

/** The one player's state beyond components. The HUD reads it and never writes it. */
export interface PlayerState {
  /** ClassId. Set once, before the first step. */
  cls: number;
  level: number; xp: number; xpNext: number;
  flame: number; flameMax: number;
  chrism: number; chrismMax: number;
  /** Seconds left / full length, by SkillId. */
  cooldown: Float32Array; cooldownMax: Float32Array;
  /** Flame cost by SkillId, after items. */
  cost: Float32Array;
  unlocked: Uint8Array;
  stepCharges: number; stepChargesMax: number;
  /** By Slot. */
  equipped: (Item | null)[]; bag: Item[]; bagMax: number;
  stash: Item[]; stashMax: number; pennies: number;
  /** Bumped whenever equipped or bag changes, so the UI knows to redraw. */
  itemsVersion: number;
  /** Lantern reach in metres, from Flame. The lantern light and enemy sight use it. */
  lanternRadius: number;
  dead: boolean; godMode: boolean;
  /** Sum of the worn affixes in the order of AFFIX_IDS (data/items.ts), after caps. Per cent, or points for health and flameMax. */
  stats: Float32Array;
  /** By place on the bar: 0 the skill as it is first learned, 1 its other way (game/ways.ts). `way` of player/way.ts, which kits read. */
  way: Uint8Array;
  /** Bits of the worn cherished effects: `hasEffect(ps, EffectBit.houndsAfraid)`. */
  effects: number;
  /** How much each find is worth to her now, by Find (data/finds.ts); and how many are worth anything. */
  finds: Float32Array; found: number;
  /** Items lying on the floor; Loot.item is an index into this. Null where the place is free. */
  floorItems: (Item | null)[];
  /** How many of the lit lamps' "last breaths" have been spent (Berrit Oake's Ring). */
  breathsUsed: number;
}

export interface LampState { x: number; z: number; place: Place; lit: boolean; progress: number }
/**
 * The landing lamp of the Ferry School (enemies/allbright.ts). lit: 1 it burns, 0 she has let you turn it down. held: it is off its post and in her hand (x, z: where it is, always).
 * beam: 0..1 how bright the turning light stands on the deck, angle: which way it points (as Transform.rot), way: 1 or -1 which way it goes, 0 it stands still.
 * windows: how many have come on across the water, 0 to 9, and 10 with the one at the ferry house.
 * course: the ten squares, there until `till`: their middle, the way they run, which of them she has called (0: none), since when, and how many there have been.
 */
export interface LampLight { lit: number; held: boolean; x: number; z: number; beam: number; angle: number; way: number; windows: number; course: { x: number; z: number; ux: number; uz: number; called: number; from: number; till: number; calls: number } }
export interface LevelState {
  lamps: LampState[]; arenaLamps: LampState[];
  gatesOpen: Uint8Array; chestsOpen: Uint8Array;
  /** How much is left of each water of the Weir, by the zones of DungeonData.water: 1 a hand deep, 0 run out (game/water.ts). */
  water: Float32Array;
  /** The corn of the Long Field (game/corn.ts): how high each zone stands, 0..1; per cell what has gone down (Mown), empty elsewhere; how many cells ever did; where the ring is growing to; whether the last row goes down. */
  corn: Float32Array; mown: Uint8Array; felled: number; cornTo: number; rowDown: boolean;
  /** A row of corn on its way over the Top Field (enemies/harvey.ts): marchAt() in corn.ts says how high it stands where. Only for the picture. */
  march: March;
  /** Which light the Long Field has, for the mood: 0 the evening as it always is, 1 redder and lower (Harvey's second part and all after it), 2 the sun has set. */
  evening: number;
  lamp: LampLight;
  /** The blocks of the Quarry, by dungeon.gates: how far over its place each is drawn (jobs/quarry.ts). Only there. */
  stones?: Float32Array;
  /** The small job she is on, or null (systems/jobs.ts). */
  job: JobState | null;
  place: Place; lampsLit: number;
  /** Entity handle of Osmer, or 0. */
  boss: number; bossPhase: number;
  /** Indices into FINISHED (game/text.ts) of the names read out so far. */
  finished: number[];
  kills: number; seconds: number;
  state: 'playing' | 'dead' | 'naming' | 'ended';
}

/** How a small job stands. `stage`: 0 she chooses her kindnesses, 1 it is on, 2 done, 3 lost. */
export interface JobState {
  stage: number;
  /** How many kindnesses are still to be chosen; seconds since it began; since the end. */
  picks: number; seconds: number; since: number;
  /** The line under the small map: which of the job's goals, the numbers in it, how far it is (0..1), and a second bar, or -1. */
  goal: number; n: number; of: number; bar: number; danger: number;
  /** Whose bar the second one is, when that changes: an index into the job's `bigs` (words/jobs.ts). */
  who: number;
  /** Once it is over: stubs (0 to 3), how it went (0 to 100), what it paid, whether in full; what she got for the first time; whether it is her best, and whether another round has opened. */
  stubs: number; score: number; pennies: number; years: number; full: boolean; gift: Item | null; best: boolean; opened: boolean;
  /** The Wake: seconds she has been asked to choose (0: she is not, and time goes on; above it, everything else stands still), and how many she has finished. */
  asks: number; finished: number;
}

/** One dish by a lamp, with a kindness on it: `kind` is an index into KINDNESS_IDS. `by`: the vigil lamp, -1 the first stair. held: 0..1 while she stands by it. */
export interface Offer { x: number; z: number; kind: number; by: number; held: number }
/** A piece of paper on the board: AreaId, Condition, index into PAY_IDS, the slot it means (or -1), and the pennies it pays (or 0). */
export interface Notice { area: number; condition: number; pay: number; slot: number; pennies: number; /** A second condition: only a leaf of the almanack has one. */ with?: number }
/** A night with a leaf of the almanack (game/almanack.ts). `tally`: what is counted, by Tally in data/almanack.ts, also from before the page was opened again. `score`: what it came to, once the candle is out. `counted`: it was the first of that date for her. `pay`: what was given besides. `own`: her own things, which wait. */
export interface LeafRun { date: string; /** The same in days since 1970. */ day: number; tries: number; tally: number[]; score: number; counted: boolean; pay: LeafPay | ''; own: { worn: (SavedItem | null)[]; bag: SavedItem[]; bundle: SavedItem[] } }
/** What belongs to tonight, or to the whole sitting (docs/NIGHTS.md). Kept in the save, so a reload loses nothing. */
export interface RunState {
  area: number;
  /** What was taken from the board, or null for a plain night. */
  notice: Notice | null;
  /** How many of each kindness she has, by index into KINDNESS_IDS, and in which order they came. Change them through `give` in systems/kindness.ts. */
  gifts: Uint8Array; order: number[];
  /** The dishes standing there now, how many of them may still be taken, and which lamps (bit 0..2, bit 3 for the first stair) have set out theirs. */
  offers: Offer[]; takes: number; offered: number;
  /** By lamp + 1 (0 is the first stair): how many may still be taken there once it has set out its dishes; 0 before that and after. Kept, so that closing the page between two takes costs nothing. */
  owed: number[];
  /** How many of the next things found are sure to be good ones (Under the Stairs, a notice). The loot system counts them down. `treasures`: how many of the next are cherished, whatever `finds` says. */
  finds: number; treasures: number;
  /** Bumped whenever gifts or offers change. */
  version: number;
  /** Candles put out in this sitting before this one; 0 for an ordinary night. Stubs left. */
  depth: number; stubs: number;
  /** Her level and its progress, for a sitting and for the last page. An ordinary night that is opened again begins at the first. */
  level: number; xp: number;
  /** It is morning: the last stub has burned down, or she went out on a notice that allows it once. `level.state` is 'ended' and the candle is not out. The next visit is an ordinary night. */
  over: boolean;
  /** A small job (JobId in data/jobs.ts) instead of a night, 0 for none, and which round of it, 1 to 3. The night she left for it waits in HomeState.waits. */
  job: number; round: number;
  /** Pennyweights on the scale tonight, 0 to HEAVY.most (data/nights.ts). A sitting keeps them on every stair. */
  heavy: number;
  /** Tonight is the almanack's, or null. */
  leaf: LeafRun | null;
  /** ClassId of whoever comes along tonight (systems/company.ts), or -1. A sitting keeps them on every stair. */
  with: number;
}

/** The Late House and everything that outlives a night. See docs/HOME.md. */
export interface HomeState {
  /** 1 for the first night. */
  night: number;
  /** Whether she is in the house, and whether a door is being walked through: 0 no, up to 1 when she arrives. */
  inside: boolean; passing: number;
  /** Index into level.lamps of the door she came by, -1 for the first stair. */
  cameBy: number;
  /** NpcId she stands with, 0 for nobody. */
  talking: number;
  /** She stands at the five coats: somebody else may go in. */
  coats: boolean;
  /** She stands at the board by the door (boardAt in systems/home.ts): the notices for the next night. */
  reading: boolean;
  /** She stands at the register on its lectern (bookAt in systems/home.ts). */
  booking: boolean;
  /** She stands at the long table, where one of the others might come along (systems/company.ts). */
  asking: boolean;
  /** What each of them has out, by NpcId. Sold things wait in soldBack, newest first, each with what she was paid for it at the same place in soldFor (changed only in game/sold.ts). */
  shelf: Item[][]; soldBack: Item[]; soldFor: number[];
  /** What she dropped when she last went out, or null. */
  bundle: { x: number; z: number; items: Item[] } | null;
  /** How many of Ida's evenings have been told. */
  told: number;
  /** Best night finished, and the shortest time, in seconds, 0 for none. */
  nightsDone: number; best: number;
  /** She sits a night she has already finished once more: until its candle is out again, a visit goes on with it and not with the next. */
  repeat: boolean;
  /** What this night has given so far, also before the page was opened again: starting the night over is no way to be paid twice. */
  tonight: Tonight;
  /** Three pieces of paper for the night after this one; made by systems/notices.ts at the start of every night. `picked`: the one she said she would take, LEAF (data/almanack.ts) for the almanack's, or -1. */
  board: Notice[]; picked: number;
  /** Pennyweights she has put on the scale by the board, for the next night and those after it, until she takes them off again. */
  heavy: number;
  /** How often each place's candle has been put out, by AreaId, by all of them together. */
  candles: number[];
  /** Longest sitting of the one who is out. */
  longest: number;
  /** Years in the trade of the one who is out (docs/NIGHTS.md, 5): what has been earned, and the points spent on each knack. */
  trade: { earned: number; knacks: Uint8Array };
  /** Which skills of the one who is out are done the other way: a bit for each place on the bar. Change it only through `chooseWay` (game/ways.ts). */
  ways: number;
  /** The register, for everybody together: numbers and finished deeds by id. */
  register: { counts: Record<string, number>; deeds: string[] };
  /** The night that waits while she is on a small job, as the save keeps it, or null. */
  waits: Waits | null;
  /** The almanack, for everybody together: what counted, by date and ClassId. */
  almanack: Record<string, number[]>;
  /** Everybody who is not out tonight, by ClassId, as the save keeps them (OwnSave in save.ts). Nothing in the game looks inside. */
  others: (OwnSave | null)[];
  /** Bumped when something worth saving changed; `saveAtOnce` when it must not wait for the next round. */
  saveVersion: number; saveAtOnce: number;
  /** Why this night is not being kept, or SaveTrouble.None. Set once and never taken back, so it can be told once. */
  saveFailed: SaveTrouble;
}

/** `Full`: the browser would not write it down. `Newer`: a newer version of the game was here, and what it kept is left alone. `Elsewhere`: the game was opened in another tab, and that one goes on. */
export const SaveTrouble = { None: 0, Full: 1, Newer: 2, Elsewhere: 3 } as const;
export type SaveTrouble = (typeof SaveTrouble)[keyof typeof SaveTrouble];

/** See HomeState.tonight. The chests are in LevelState.chestsOpen. */
export interface Tonight {
  /** Pennies the dead have paid, and lamps that have brought new things to the shelves. */
  pennies: number; lamps: number;
  /** Things found: left by the dead, in all, and by Slot. */
  fromDead: number; found: number; slots: number[];
  /** Which of the well-remembered have paid (a bit for each, in the order they were chosen), and at how many lamps the notice has left something. */
  led: number; extra: number;
}

/**
 * What the UI may ask of the game. All of it is done in the next step, in the order it was asked.
 * `uid` is that of the thing meant, `price` the one that was shown: if the thing is no longer in that list, or costs something else by
 * now, nothing happens. Pass them wherever a press could come twice. Without them the place in the list alone counts.
 */
export interface Commands { equip(bagIndex: number, uid?: number): void; drop(bagIndex: number, uid?: number): void; respawn(): void; finishCandle(): void;
  /** Whoever keeps the light here has been told so many things, and whether that was the last of them; 0 as the talk begins. Only for those who do something about it. */
  told?(n: number, all: boolean): void;
  /** The same night from the first stair. */
  restart(): void;
  /** After the candle is out: the next, heavier night, with notice `index` of the board, or LEAF for today's leaf of the almanack; -1 is a plain one, and nothing at all whatever she picked at the board. */
  nextNight(index?: number): void;
  /** After the candle is out: on down the next stair, with everything kept. */
  goDown(): void;
  /** Off to a small job (JobId) and which round of it; 0: home again, to the night that waited. */
  toJob(id: number, round?: number): void;
  /** At the board: notice `index` for the next night, LEAF for the almanack's, or -1 for none. */
  pickNotice(index: number): void;
  /** At the board and on the last page: so many pennyweights on the scale from the next night on. */
  weigh(n: number): void;
  /** She has read that the scale has room (`offered` in foes.ts): not again until two more candles. */
  readOffer(): void;
  /** Takes the kindness on dish `index`. */
  takeKindness(index: number): void;
  /** Takes off what is worn in a slot, into the bag. */
  takeOff(slot: number, uid?: number): void;
  buy(npc: number, index: number, uid?: number, price?: number): void; buyBack(index: number, uid?: number, price?: number): void;
  sell(bagIndex: number, uid?: number): void; /** All that lies in the bag below a mark (game/heap.ts, Mark; plain things when nobody says). */ sellPlain(mark?: number): void;
  /** The last `n` sold things again, all at once, for `price` in all. */ buyBackAll(n: number, price?: number): void;
  /** Ties a bit of thread round something of hers, or takes it off. */ tie(where: Where, index: number, uid?: number): void;
  strengthen(where: Where, index: number, uid?: number, price?: number): void; change(where: Where, index: number, line: number, uid?: number, price?: number): void;
  stashPut(bagIndex: number, uid?: number): void; stashTake(index: number, uid?: number): void;
  /** Sorts bag or stash by slot, then by score. */
  sort(where: Where): void;
  /** One more step of a knack (game/trade.ts), by its place in knacksOf(cls); and all points back, from Maud, for forgetPrice(g) pennies. */
  learn(i: number): void; forgetAll(): void;
  /** The skill at place `bar` the way it was first learned (0) or the other way (1). */
  chooseWay(bar: number, way: number): void;
  /** Ida has said all of tonight's lines. */
  heard(): void;
  /** Somebody in the house has said what remarkOf or threadOf (game/remarks.ts) had for them. */
  said(key: number, mark: number): void;
  /** At the Late House: pays for the next step of something (its place in MEND_IDS, data/house.ts), for `price`; and pins it to the purse, or takes it off again. */
  mend(i: number, price?: number): void; saveFor(i: number): void;
  /** Stop talking. */
  leave(): void;
  /** The bell rope she stands by, in a hall of the Ferry School. */
  pullRope(): void;
  /** The door she stands by, in the Round. */
  /** Does what there is to be done in one of the rooms that are only there on some nights (systems/extras.ts), when she stands by it. */
  doExtra(): void;
  knock(): void;
  /** Farthing: DogAsk in data/farthing.ts. Pets him, asks him to stay or to come, puts a scarf on him. */
  dog(what: number): void;
  /** At the long table: `cls` comes along tonight, for what they ask. And: up with whoever has sat down, when she stands near. */
  askAlong(cls: number): void; helpUp(): void;
  /** At the long table: what `cls` had to say has been heard. */ hearOut(cls: number): void;
  /** In the Night of the Notice: this one of the two that are held out goes (0 the left, 1 the right); until the beat she may change her mind. */
  letGo(i: 0 | 1): void;
  /** The notice inside the door, read to the end: that night begins (game/notice/state.ts, `pinned` says whether it hangs there). */
  readNotice(): void }

export interface Game {
  world: World; events: EventBus; rng: Rng;
  /** Simulation seconds and steps. Never use wall-clock time in a system. */
  time: number; tick: number;
  dungeon: DungeonData; nav: Nav;
  input: InputState;
  /** The Mourner's entity id. */
  player: number;
  ps: PlayerState; level: LevelState; home: HomeState; run: RunState; commands: Commands;
  /** Scales the simulation step for hit-stop; 1 is normal. Recovers by itself. */
  hitStop: number;
  /** Seconds of hit-stop left. Combat sets it through `hitStop()` in systems/combat.ts and Simulation.step runs it down, so it is the same headless and in the browser. */
  hitStopFor: number;
}

/** One part of the simulation. Runs at a fixed 60 Hz in the order listed in game/systems.ts. */
export interface System { name: string; init?(g: Game): void; step(g: Game, dt: number): void }

export const STEP = 1 / 60;
