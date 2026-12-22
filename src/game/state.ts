import type { Game, LevelState, PlayerState } from './game.ts';
import type { DungeonData, Nav } from '../world/types.ts';
import { World } from '../core/ecs.ts';
import { EventBus } from '../core/events.ts';
import { Rng } from '../core/math.ts';
import { SkillId } from './ids.ts';

export function newPlayerState(): PlayerState {
  const n = 64;
  const s: PlayerState = {
    level: 1, xp: 0, xpNext: 60, flame: 60, flameMax: 100, chrism: 3, chrismMax: 3,
    cooldown: new Float32Array(n), cooldownMax: new Float32Array(n), cost: new Float32Array(n), unlocked: new Uint8Array(n),
    stepCharges: 2, stepChargesMax: 2, equipped: [null, null, null, null], bag: [], bagMax: 12, itemsVersion: 0,
    lanternRadius: 9, dead: false, godMode: false,
    stats: new Float32Array(16), effects: 0, floorItems: new Array<null>(64).fill(null), breathsUsed: 0,
  };
  s.unlocked[SkillId.Reap] = s.unlocked[SkillId.Lance] = s.unlocked[SkillId.Wickstep] = s.unlocked[SkillId.Chrism] = 1;
  return s;
}

export function newLevelState(d: DungeonData): LevelState {
  const lamp = (p: { x: number; z: number; place: LevelState['place'] }) => ({ x: p.x, z: p.z, place: p.place, lit: false, progress: 0 });
  return {
    lamps: d.lamps.map(lamp), arenaLamps: d.arenaLamps.map((p) => ({ ...lamp(p), lit: true })),
    gatesOpen: new Uint8Array(d.gates.length), chestsOpen: new Uint8Array(d.chests.length),
    place: d.start.place, lampsLit: 0, boss: 0, bossPhase: 0, finished: [], kills: 0, seconds: 0, state: 'playing',
  };
}

const nothing = () => {};
export function newGame(dungeon: DungeonData, nav: Nav, seed: number): Game {
  return {
    world: new World(), events: new EventBus(), rng: new Rng(seed), time: 0, tick: 0, dungeon, nav,
    input: { aimX: 0, aimZ: 0, hover: 0, held: 0, pressed: 0 }, player: -1,
    ps: newPlayerState(), level: newLevelState(dungeon),
    commands: { equip: nothing, drop: nothing, respawn: nothing, finishCandle: nothing, restart: nothing }, hitStop: 1, hitStopFor: 0,
  };
}
