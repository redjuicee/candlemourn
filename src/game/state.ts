import type { Commands, Game, HomeState, LevelState, PlayerState, RunState, Tonight } from './game.ts';
import type { DungeonData, Nav } from '../world/types.ts';
import { road } from './jobs/road.ts';
import { notice } from './notice/state.ts';
import { World } from '../core/ecs.ts';
import { EventBus } from '../core/events.ts';
import { Rng } from '../core/math.ts';
import { AREA_COUNT, CLASS_COUNT, ClassId, SKILL_COUNT, SkillId, SLOT_COUNT } from './ids.ts';
import { way } from './player/way.ts';
import { FIND_COUNT } from './data/finds.ts';
import { KINDNESS_COUNT, SITTING } from './data/nights.ts';
import { applySave, type Save } from './save.ts';

export function newPlayerState(): PlayerState {
  const n = SKILL_COUNT;
  way.fill(0);
  const s: PlayerState = {
    cls: ClassId.Mourner,
    level: 1, xp: 0, xpNext: 60, flame: 60, flameMax: 100, chrism: 3, chrismMax: 3,
    cooldown: new Float32Array(n), cooldownMax: new Float32Array(n), cost: new Float32Array(n), unlocked: new Uint8Array(n),
    stepCharges: 2, stepChargesMax: 2, equipped: new Array<null>(SLOT_COUNT).fill(null), bag: [], bagMax: 20, stash: [], stashMax: 32, pennies: 0, itemsVersion: 0,
    lanternRadius: 9, dead: false, godMode: false,
    stats: new Float32Array(16), effects: 0, finds: new Float32Array(FIND_COUNT), found: 0, way, floorItems: new Array<null>(64).fill(null), breathsUsed: 0,
  };
  s.unlocked[SkillId.Reap] = s.unlocked[SkillId.Lance] = s.unlocked[SkillId.Wickstep] = s.unlocked[SkillId.Chrism] = 1;
  return s;
}

export function newLevelState(d: DungeonData): LevelState {
  const lamp = (p: { x: number; z: number; place: LevelState['place'] }) => ({ x: p.x, z: p.z, place: p.place, lit: false, progress: 0 });
  return {
    lamps: d.lamps.map(lamp), arenaLamps: d.arenaLamps.map((p) => ({ ...lamp(p), lit: true })),
    gatesOpen: new Uint8Array(d.gates.length), chestsOpen: new Uint8Array(d.chests.length), water: Float32Array.of(0, 1, 1, 1, 1, 1),
    corn: Float32Array.of(0, 1, 1, 0, 1), mown: new Uint8Array(d.corn ? d.corn.length : 0), felled: 0, cornTo: 0, rowDown: false, march: { from: 0, until: 0, x: 0, z: 0, ux: 0, uz: 1, start: 0, speed: 0, round: 0, gap: 0, wide: 0 }, evening: 0,
    lamp: { lit: 1, held: false, x: 0, z: 0, beam: 0, angle: 0, way: 0, windows: 0, course: { x: 0, z: 0, ux: 0, uz: 1, called: 0, from: 0, till: 0, calls: 0 } },
    job: null, place: d.start.place, lampsLit: 0, boss: 0, bossPhase: 0, finished: [], kills: 0, seconds: 0, state: 'playing',
  };
}

export const newTonight = (): Tonight => ({ pennies: 0, lamps: 0, fromDead: 0, found: 0, slots: new Array<number>(SLOT_COUNT).fill(0), led: 0, extra: 0 });
export const newHomeState = (): HomeState => ({
  night: 1, inside: false, passing: 0, cameBy: -1, talking: 0, coats: false, reading: false, booking: false, asking: false, shelf: [[], [], [], [], []], soldBack: [], soldFor: [], bundle: null, told: 0, nightsDone: 0, best: 0, repeat: false,
  tonight: newTonight(), board: [], picked: -1, heavy: 0, candles: new Array<number>(AREA_COUNT).fill(0), longest: 0, trade: { earned: 0, knacks: new Uint8Array(KNACKS) }, ways: 0, register: { counts: {}, deeds: [] }, almanack: {}, waits: null, others: new Array<null>(CLASS_COUNT).fill(null), saveVersion: 0, saveAtOnce: 0, saveFailed: 0,
});

/** Places on a class's page of knacks. */
export const KNACKS = 16;
export const newRun = (): RunState => ({ area: 0, notice: null, gifts: new Uint8Array(KINDNESS_COUNT), order: [], offers: [], takes: 0, offered: 0, owed: [0, 0, 0, 0], finds: 0, treasures: 0, version: 0, depth: 0, stubs: SITTING.stubs, level: 1, xp: 0, over: false, job: 0, round: 1, heavy: 0, leaf: null, with: -1 });

const nothing = () => {};
const COMMANDS = ['equip', 'drop', 'respawn', 'finishCandle', 'restart', 'nextNight', 'goDown', 'toJob', 'pickNotice', 'weigh', 'readOffer', 'takeKindness', 'takeOff', 'buy', 'buyBack', 'sell', 'sellPlain', 'buyBackAll', 'tie', 'strengthen', 'change', 'stashPut', 'stashTake', 'sort', 'learn', 'forgetAll', 'chooseWay', 'heard', 'said', 'mend', 'saveFor', 'leave', 'doExtra', 'pullRope', 'knock', 'dog', 'askAlong', 'helpUp', 'hearOut', 'letGo', 'readNotice'] as const satisfies readonly (keyof Commands)[];
/** A game about to begin. With a save, the night, her things and her pennies are what they were. */
export function newGame(dungeon: DungeonData, nav: Nav, seed: number, save: Save | null = null): Game {
  // What there is of the Long Way Home belongs to the page, not to a game: nobody is on it until its job says so.
  road.on = notice.on = false; road.further = 0; road.kept = road.resumes = null;
  const g: Game = {
    world: new World(), events: new EventBus(), rng: new Rng(seed), time: 0, tick: 0, dungeon, nav,
    input: { aimX: 0, aimZ: 0, hover: 0, held: 0, pressed: 0, stickX: 0, stickZ: 0, pad: false }, player: -1,
    ps: newPlayerState(), level: newLevelState(dungeon), home: newHomeState(), run: newRun(),
    commands: Object.fromEntries(COMMANDS.map((c) => [c, nothing])) as unknown as Commands, hitStop: 1, hitStopFor: 0,
  };
  if (save) applySave(g, save);
  return g;
}
