import type { Query } from '../core/ecs.ts';
import { stepAnim } from './anim.ts';
import { Anim, Corpse, Fighter, Health, Model, Transform } from './components.ts';
import type { Game, System } from './game.ts';
import { Side } from './ids.ts';
import { hold } from './jobs/wake.ts';
import { fighters } from './spatial.ts';

/** Speed of the world during hit-stop. Not zero, so that nothing looks broken and nobody divides by it. */
const STOPPED = 0.04;

/** Runs the systems for one 60 Hz step. Shared by the browser loop and the headless tests. */
export class Simulation {
  readonly g: Game;
  readonly systems: System[];
  private readonly moving: Query;
  private readonly animated: Query;
  private readonly living: Query;
  private readonly targets: Query;
  private readonly alive: Int32Array;
  private aliveCount = 0;
  constructor(g: Game, systems: System[]) {
    this.g = g; this.systems = systems;
    this.moving = g.world.query(Transform);
    this.animated = g.world.query(Anim, Model);
    this.living = g.world.query(Fighter, Health);
    this.targets = g.world.query(Fighter, Health, Transform);
    this.alive = new Int32Array(this.living.ids.length);
  }
  init() { for (const s of this.systems) s.init?.(this.g); }

  step(dt: number) {
    const { g } = this, q = this.moving;
    // She is choosing at the Wake: everything else stands still, and is drawn where it is.
    const j = g.level.job;
    if (j !== null && j.asks > 0) { for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; Transform.px[e] = Transform.x[e]!; Transform.py[e] = Transform.y[e]!; Transform.pz[e] = Transform.z[e]!; Transform.prot[e] = Transform.rot[e]!; } g.tick++; fighters.rebuild(this.targets); hold(g, dt); g.input.pressed = 0; return; }
    // Hit-stop: the world all but stands still for a few steps. Input is still read, so nothing pressed is lost.
    if (g.hitStopFor > 0) { g.hitStopFor -= dt; dt *= STOPPED; }
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!;
      Transform.px[e] = Transform.x[e]!; Transform.py[e] = Transform.y[e]!; Transform.pz[e] = Transform.z[e]!; Transform.prot[e] = Transform.rot[e]!;
    }
    g.time += dt; g.tick++;
    fighters.rebuild(this.targets);
    for (let i = 0; i < this.systems.length; i++) this.systems[i]!.step(g, dt);
    stepAnim(g.world, this.animated.ids, this.animated.count, Model.id, dt);
    for (let i = 0; i < this.living.count; i++) {
      const e = this.living.ids[i]!;
      if (Model.flash[e]! > 0) Model.flash[e] = Math.max(0, Model.flash[e]! - dt * 7);
    }
    g.input.pressed = 0;
    g.world.flush();
  }
  /** Everybody alive but her, her company too: what the speed test counts, for they have to be drawn and thought for like the rest. */
  countBodies() {
    let n = 0;
    for (let i = 0; i < this.living.count; i++) { const e = this.living.ids[i]!; if (e !== this.g.player && !this.g.world.has(e, Corpse)) n++; }
    return n;
  }
  /** Living, not yet finished enemies; for tests and the overlay. */
  countEnemies() {
    this.aliveCount = 0;
    for (let i = 0; i < this.living.count; i++) { const e = this.living.ids[i]!; if (Fighter.side[e] === Side.Dead && !this.g.world.has(e, Corpse)) this.alive[this.aliveCount++] = e; }
    return this.aliveCount;
  }
}
