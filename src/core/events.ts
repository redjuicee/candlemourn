/**
 * One ring buffer carries every gameplay event from the simulation to effects, sound and UI.
 * The simulation only writes; presentation only reads. Each reader has its own cursor.
 */
export const enum Ev {
  None = 0,
  /** a: target, b: source, v: damage, c: HitFlag bits, dx/dz: push direction */
  Hit,
  /** a: entity, b: killer, c: ModelId, dx/dz: push direction */
  Death,
  /** a: caster, c: SkillId, x/y/z: origin, dx/dz: aim direction, v: radius or length */
  Cast,
  /** c: SkillId, x/y/z: where it landed, v: radius */
  Impact,
  /** a: enemy, c: TelegraphShape, x/z: centre, dx/dz: direction, v: radius, w: seconds until it lands */
  Telegraph,
  /** a: entity, c: 0 left foot, 1 right foot, v: weight */
  Step,
  /** a: loot entity, c: rarity, x/z */
  LootDrop,
  /** a: loot entity, c: rarity */
  LootPickup,
  /** v: amount, x/y/z */
  Heal,
  /** v: new level */
  LevelUp,
  /** c: brazier index, x/z */
  BrazierLit,
  /** c: brazier index, x/z */
  BrazierOut,
  /** c: gate index, x/z */
  GateOpen,
  /** c: chest index, x/z */
  ChestOpen,
  /** c: boss phase (1..3) */
  BossPhase,
  BossSpawn,
  BossDead,
  PlayerDead,
  PlayerRespawn,
  /** c: UiSound */
  Ui,
  /** v: strength 0..1, w: seconds */
  Shake,
  /** a: projectile entity, c: SkillId */
  ProjectileEnd,
  /** c: SkillId, the player tried a skill that is not ready or has no Flame */
  Denied,
  /** a: enemy, it noticed the player */
  Alert,
}

export const enum HitFlag { Crit = 1, Burn = 2, Heavy = 4, OnPlayer = 8, Blocked = 16 }

const CAP = 1024;

export class EventReader {
  /** Index of the current event in the bus arrays. */
  i = 0;
  private cursor: number;
  constructor(private readonly bus: EventBus) { this.cursor = bus.head; }
  /** Moves to the next event. Loop with `while (reader.next())`. */
  next(): boolean {
    if (this.cursor < this.bus.head - CAP) this.cursor = this.bus.head - CAP;
    if (this.cursor >= this.bus.head) return false;
    this.i = this.cursor++ % CAP;
    return true;
  }
}

export class EventBus {
  readonly type = new Uint8Array(CAP);
  readonly a = new Int32Array(CAP);
  readonly b = new Int32Array(CAP);
  readonly c = new Int32Array(CAP);
  readonly x = new Float32Array(CAP);
  readonly y = new Float32Array(CAP);
  readonly z = new Float32Array(CAP);
  readonly dx = new Float32Array(CAP);
  readonly dz = new Float32Array(CAP);
  readonly v = new Float32Array(CAP);
  readonly w = new Float32Array(CAP);
  head = 0;

  /** Writes an event and returns its slot, so rarer fields (dx, dz, w) can be set on it. */
  emit(type: Ev, a = -1, b = -1, c = 0, x = 0, y = 0, z = 0, v = 0): number {
    const i = this.head++ % CAP;
    this.type[i] = type; this.a[i] = a; this.b[i] = b; this.c[i] = c;
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.v[i] = v;
    this.dx[i] = 0; this.dz[i] = 0; this.w[i] = 0;
    return i;
  }
  reader() { return new EventReader(this); }
}
