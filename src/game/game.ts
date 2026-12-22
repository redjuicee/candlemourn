import type { World } from '../core/ecs.ts';
import type { EventBus } from '../core/events.ts';
import type { Rng } from '../core/math.ts';
import type { DungeonData, Nav } from '../world/types.ts';
import type { Place } from './ids.ts';

/** Player input for one step, already turned into world terms. `pressed` bits are set for exactly one step. */
export interface InputState {
  /** Pointer on the floor plane. */
  aimX: number; aimZ: number;
  /** Entity handle under the pointer (enemy or loot), or 0. */
  hover: number;
  /** Bit per Button: held now / went down since the last step. */
  held: number; pressed: number;
}
export const Button = { Move: 1, Lance: 2, Censer: 4, Vigil: 8, Snuff: 16, Dawnfall: 32, Wickstep: 64, Chrism: 128, Stand: 256 } as const;

export interface Affix { stat: string; value: number; text: string }
export interface Item { name: string; slot: number; rarity: number; level: number; line: string; affixes: Affix[]; effect: string | null; effectText: string; score: number }

/** The one player's state beyond components. The HUD reads it and never writes it. */
export interface PlayerState {
  level: number; xp: number; xpNext: number;
  flame: number; flameMax: number;
  chrism: number; chrismMax: number;
  /** Seconds left / full length, by SkillId. */
  cooldown: Float32Array; cooldownMax: Float32Array;
  /** Flame cost by SkillId, after items. */
  cost: Float32Array;
  unlocked: Uint8Array;
  stepCharges: number; stepChargesMax: number;
  equipped: (Item | null)[]; bag: Item[]; bagMax: number;
  /** Bumped whenever equipped or bag changes, so the UI knows to redraw. */
  itemsVersion: number;
  /** Lantern reach in metres, from Flame. The lantern light and enemy sight use it. */
  lanternRadius: number;
  dead: boolean; godMode: boolean;
  /** Sum of the worn affixes in the order of AFFIX_IDS (data/items.ts), after caps. Per cent, or points for health and flameMax. */
  stats: Float32Array;
  /** Bits of the worn cherished effects: `hasEffect(ps, EffectBit.houndsAfraid)`. */
  effects: number;
  /** Items lying on the floor; Loot.item is an index into this. Null where the place is free. */
  floorItems: (Item | null)[];
  /** How many of the lit lamps' "last breaths" have been spent (Berrit Oake's Ring). */
  breathsUsed: number;
}

export interface LampState { x: number; z: number; place: Place; lit: boolean; progress: number }
export interface LevelState {
  lamps: LampState[]; arenaLamps: LampState[];
  gatesOpen: Uint8Array; chestsOpen: Uint8Array;
  place: Place; lampsLit: number;
  /** Entity handle of Osmer, or 0. */
  boss: number; bossPhase: number;
  /** Indices into FINISHED (game/text.ts) of the names read out so far. */
  finished: number[];
  kills: number; seconds: number;
  state: 'playing' | 'dead' | 'naming' | 'ended';
}

/** What the UI may ask of the game. Each call is applied at the start of the next step. */
export interface Commands { equip(bagIndex: number): void; drop(bagIndex: number): void; respawn(): void; finishCandle(): void; restart(): void }

export interface Game {
  world: World; events: EventBus; rng: Rng;
  /** Simulation seconds and steps. Never use wall-clock time in a system. */
  time: number; tick: number;
  dungeon: DungeonData; nav: Nav;
  input: InputState;
  /** The Mourner's entity id. */
  player: number;
  ps: PlayerState; level: LevelState; commands: Commands;
  /** Scales the simulation step for hit-stop; 1 is normal. Recovers by itself. */
  hitStop: number;
  /** Seconds of hit-stop left. Combat sets it through `hitStop()` in systems/combat.ts and Simulation.step runs it down, so it is the same headless and in the browser. */
  hitStopFor: number;
}

/** One part of the simulation. Runs at a fixed 60 Hz in the order listed in game/systems.ts. */
export interface System { name: string; init?(g: Game): void; step(g: Game, dt: number): void }

export const STEP = 1 / 60;
