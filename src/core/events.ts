/**
 * One ring buffer carries every gameplay event from the simulation to effects, sound and UI.
 * The simulation only writes; presentation only reads. Each reader has its own cursor.
 */
export const Ev = {
  None: 0,
  /** a: target, b: source, v: damage, c: HitFlag bits, dx/dz: push direction */
  Hit: 1,
  /** a: entity, b: killer, c: ModelId, dx/dz: push direction */
  Death: 2,
  /** The start of a skill of the Mourner. What the dead begin is a Telegraph, and only that. a: caster, b: swing of the chain (Reap: 0..2), c: SkillId, x/y/z: origin, dx/dz: aim direction, v: radius or length, w: seconds until it lands */
  Cast: 3,
  /**
   * The moment a skill lands, whether or not it hit. a: caster, b: swing of the chain (Reap) or, for a blow of the dead, the
   * TelegraphShape it was announced with, c: SkillId, x/y/z: where, dx/dz: direction, v: radius or length,
   * w: seconds a travelling wave takes to reach it, else 0.
   * A Tollman's slam lands twice: TollSlam with b = Circle, then b = Ring for the wave that runs out from it.
   * Several of Osmer's OsmerFloor blows land in the same step: eight Lines, or one Ring after another.
   */
  Impact: 4,
  /**
   * a: enemy, b: SkillId, c: TelegraphShape, x/z: centre (tip of a cone, near end of a line), dx/dz: direction,
   * v: radius or length, w: seconds until it lands.
   * y holds the second size, not a height: Cone half angle (radians), Line half width, Ring inner radius.
   * Arc: a piece of a ring, ARC_DEPTH deep; v is its outer radius, y its half angle.
   */
  Telegraph: 5,
  /** a: entity, c: 0 left foot, 1 right foot, v: weight */
  Step: 6,
  /** a: loot entity, c: rarity, x/z */
  LootDrop: 7,
  /** a: loot entity (gone by the time anybody reads this), b: who took it, c: rarity, x/y/z: where it lay */
  LootPickup: 8,
  /** v: amount, c: SkillId.Chrism when it was drunk, 0 when a lamp mended her, x/y/z */
  Heal: 9,
  /** v: new level */
  LevelUp: 10,
  /** c: 0..2 a vigil lamp, 3..6 an arena lamp (3 + its index), 8..10 a brazier before the last door; x/z */
  BrazierLit: 11,
  /** c: as BrazierLit; x/z */
  BrazierOut: 12,
  /** c: gate index, x/z */
  GateOpen: 13,
  /** c: chest index, x/z */
  ChestOpen: 14,
  /** c: boss phase (1..3) */
  BossPhase: 15,
  BossSpawn: 16,
  BossDead: 17,
  PlayerDead: 18,
  PlayerRespawn: 19,
  /** c: UiSound */
  Ui: 20,
  /** v: strength 0..1, w: seconds */
  Shake: 21,
  /** a: projectile entity, c: SkillId, x/y/z: where it stopped */
  ProjectileEnd: 22,
  /** c: SkillId, the player tried a skill that is not ready or has no Flame */
  Denied: 23,
  /** a: enemy, c: ModelId, it noticed the player */
  Alert: 24,
  /** c: gate index, x/z; the last door shuts behind the player */
  GateClose: 25,
  /** a: who, c: index into OSMER_MOMENTS (game/data/enemies.ts), x/z: the UI picks a line for that moment */
  Speak: 27,
  /** a: enemy, its telegraphed attacks were interrupted and will not land: take their shapes off the floor */
  TelegraphEnd: 28,
  /** Pennies fall and fly to her. v: how many, x/z: from where. They count at once. */
  Pennies: 29,
  /** a: the door, 0..2 beside that lamp, 3 the house's own (-1 for the first stair). c: 0 it opens, 1 she steps in, 2 she steps out of it, 3 it will not have her while one of the dead is awake near by; x/z: the door */
  Door: 30,
  /** a: the person's entity, c: NpcId. She has begun to talk (v 1) or stopped (v 0) */
  Talk: 31,
  /** Her loose things fell (c 0), were fetched (c 1) or are gone for good (c 2); v: how many, x/z */
  Bundle: 32,
  /** Dishes were set out (docs/NIGHTS.md). c: how many, b: vigil lamp or -1, x/z: the middle */
  Offered: 33,
  /** She took a kindness. c: its index in KINDNESS_IDS, b: how many of it she has now, x/z: the dish */
  Kindness: 34,
  /** Something a kindness does by itself, for what is seen and heard. c: its index, a: who it is done to or -1, x/y/z, dx/dz, v: radius or reach, w: seconds; what each of them says besides is written over systems/kindness.ts */
  Kind: 35,
  /** One of the well-remembered is there. a: who, c: Trait, b: second Trait or 0 */
  Remembered: 36,
  /** What a trait does, for what is seen and heard. a: who, c: Trait, x/z, dx/dz, v: radius, w: seconds until it lands */
  TraitDone: 37,
  /** A stub of candle burned down (docs/NIGHTS.md, 4). c: how many are left */
  Stub: 38,
  /**
   * An Eelwife's net (game/held.ts has its whole state). a: thrower, b: her, x/z: where it comes down or where she is.
   * c: 0 it leaves the hand (v: height, w: seconds until it lands, dx/dz: direction), 1 it is over her (w: seconds at the most), 2 it caught nobody,
   * 3 it is pulled in once (dx/dz: which way she goes, v: metres), 4 a blow has gone into it (v: how many more it needs), 5 she is out of it.
   */
  Net: 39,
  /** Water, or a floor, that somebody comes up through. a: who, c: 0 out of water, 1 out of dry boards, 2 out of the standing corn, x/y/z, v: size, w: seconds until it is on its feet */
  Splash: 40,
  /** One of the Drowned. a: who, b: her, c: 1 it takes hold (w: seconds at the most), 0 it has let go; v: how many hold her now; x/z: her */
  Held: 41,
  /** The birds of a Crowman (game/birds.ts). a: who, c: 0 they go up (x/y/z: from where, v: how far round), 1 they are between her and her light (b: her, x/z: her, v: share of it that is left, w: seconds) */
  Birds: 42,
  /** A Gleaner. a: who (-1 when she is gone already), b: the keepsake's Loot entity or -1 for pennies' worth, c: 0 she has got something and runs, 1 it is knocked out of her apron, 2 she puts it down, x/z: where */
  Gleaned: 43,
  /** Another year in the trade has begun (game/trade.ts). a: she, c: which */
  Year: 48,
  /** A find does what it does (systems/finds.ts), for what is seen and heard. c: Find in game/data/finds.ts, a: who it is done to or she, x/z, v: how far it reaches, 0 for one body */
  Find: 49,
  /** Something beloved has got better by one more hundred. a: she, b: its slot, c: how many times now (1 to 30) */
  Fond: 50,
  /** Something in the register is done (game/data/deeds.ts). a: she, c: its place in DEEDS. What it gives she has already */
  Deed: 45,
  /** A happening (systems/happenings.ts). c: Happen, b: Now in game/data/happenings.ts, a: whose body, or -1, x/z, v: which step, or how many */
  Happen: 51,
  /** The Monitor of the Ferry School (enemies/school.ts). a: who, c: 0 the arm is up (w: seconds until it sounds), 1 it sounds (b: how many hurry), x/y/z, v: how far it is heard */
  HandBell: 52,
  /** The Ferryman's Dog. a: who (-1 when it is gone already), b: 0 a penny, 1 a dish, c: 0 it has it and runs, 1 she has it from him, 2 he puts it down and sits by it, 3 he has given it up, x/z: where */
  Fetched: 53,
  /** Three of the Slates have touched her: she is out. a: she, x/z, w: seconds */
  Out: 54,
  /** The bell rope of a hall of the Ferry School (systems/ropes.ts). a: who pulled it, b: which rope, c: 0 the first time, 1 the second, x/y/z: the bell, v: how many sat down, w: seconds they sit */
  Rope: 55,
  /** The Slates (enemies/school.ts). a: who, c: 0 it was on its way and stands because she looks at it, 1 it goes, 2 she has turned round and at least three stand right behind her (a: the nearest), x/y/z, v: how far from her */
  Stare: 56,
  /** Three pennyweights: one of the wounded runs for company (c 0), and has got there (c 1). a: who, b: to whom, x/y/z */
  Errand: 60,
  /** Five of them: somebody was finished who will come back (c 0, x/z: where), and is back (c 1, a: who, x/z) */
  Caller: 61,
  /** A small job (game/jobs/job.ts, JobNews): c: what, b: which line, how many stubs or which job; from c 10 on each job's own */
  Job: 62,
  /** Another way of a skill (game/ways.ts). a: she, b: its place on the bar, c: 0 it has opened, 1 she has taken it up or put it down again (v: which way it is now) */
  Way: 63,
  /** What a second way does besides its blows, for what is seen and heard. c: SkillId of the way (LanceWay and on), b: what, a: whose body or -1, x/y/z, dx/dz, v, w: written at the head of its kit */
  WayDone: 64,
  /** Something about the Late House is made better (game/mending.ts). c: its place in MEND_IDS, b: 0 paid for just now, 1 it stands there and she sees it for the first time */
  Mended: 66,
  /** Farthing, once he is hers (systems/farthing.ts). a: he, or -1, b and v by what it is, c: DogNews in game/data/farthing.ts, x/y/z: where */
  Farthing: 67,
  /** One of those somebody at home has asked for (systems/asked.ts). a: who, or -1, b: 1 the first time she is found, c: AskedNews, x/z: where, v: place in ASKED */
  Asked: 68,
  /** A door of the Round (systems/knock.ts). a: who knocked, b: which door, c: 0 it is opened (v: how many take their hats off, w: seconds it stands open), 1 it is shut again, x/z: its step, dx/dz: the way the light falls */
  Knock: 69,
  /** Whoever comes along (systems/company.ts). a: they, or -1, b, v and w by what it is, c: CompanyNews in game/data/company.ts, x/y/z: where */
  Company: 70,
  /** The Night of the Notice (game/notice/state.ts, where every NoticeNews is written down). a: whose body, or -1, b, v and w by what it is, c: NoticeNews, x/z: where */
  Notice: 73,
  /** Whoever keeps the light begins one of the things she has to come often for (enemies/more.ts). a: who, c: which (MORE_IDS), x/z: where */
  More: 74,
  /** What Tobit had heard of has turned up, where he said (game/rumours.ts). a: the loot, c: its slot, x/z */
  HeardRight: 75,
  /** In one of the rooms that are only there on some nights (systems/extras.ts). a: she, b: which of the level's `extras`, c: RoomNews, x/z: where it is done, dx/dz: the way out, v: how many */
  Room: 78,
} as const;
export type Ev = (typeof Ev)[keyof typeof Ev];

export const HitFlag = { Crit: 1, Burn: 2, Heavy: 4, OnPlayer: 8, Blocked: 16, /** Done by a kindness, not by a blow of hers: nothing that counts or answers blows answers this one. */ Kind: 32 } as const;
export type HitFlag = (typeof HitFlag)[keyof typeof HitFlag];

const CAP = 1024;

export class EventReader {
  /** Index of the current event in the bus arrays. */
  i = 0;
  private cursor: number;
  private readonly bus: EventBus;
  constructor(bus: EventBus) { this.bus = bus; this.cursor = bus.head; }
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
