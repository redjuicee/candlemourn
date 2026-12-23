/**
 * What tonight does to the dead, and to her: from the night, from how deep a sitting has gone (docs/NIGHTS.md, 4) and from the
 * condition on the notice (3). The one place that says it; everybody else asks. Nothing here allocates or remembers anything.
 */
import { BIG, CONDITIONS_DO as C } from './data/enemies.ts';
import { DEEPEST_FINDS, growth, longRoad, NIGHT, pastEasy } from './data/home.ts';
import { CONDITION_IDS, HEAVY, HEAVY_IDS, ON_SCALE, PAY_IDS, SITTING, SURE_CANDLES, WEIGHT, type ConditionId, type PayId } from './data/nights.ts';
import { LEAF_MERCY, Tally } from './data/almanack.ts';
import { GIVES, Mend } from './data/house.ts';
import type { Game } from './game.ts';
import { hung, stands } from './mending.ts';
import { strengthOf } from './almanack.ts';
import { AREA_KEYS, AreaId, CLASS_KEYS, FIELD_DEAD, ModelId, roleOf, WEIR_DEAD } from './ids.ts';

/** Whether tonight's notice has this condition, or a leaf of the almanack as one of its two; `pays` whether it pays that. */
export const under = (g: Game, id: ConditionId) => { const n = g.run.notice; return n !== null && (CONDITION_IDS[n.condition] === id || (n.with !== undefined && CONDITION_IDS[n.with] === id)); };
export const pays = (g: Game, id: PayId) => g.run.notice !== null && g.run.leaf === null && PAY_IDS[g.run.notice.pay] === id;
/** One of the small ones, and one of the big ones, of the place where she is: for whatever calls somebody up. */
export const smallOne = (g: Game): number => (g.dungeon.area === AreaId.Weir && WEIR_DEAD ? ModelId.Drowned : g.dungeon.area === AreaId.Field && FIELD_DEAD ? ModelId.Gleaner : g.dungeon.area === AreaId.School ? ModelId.Slate : g.dungeon.area === AreaId.Snow ? ModelId.Neighbour : ModelId.TallowedA);
export const bigOne = (g: Game): number => (g.dungeon.area === AreaId.Weir && WEIR_DEAD ? ModelId.Lockman : g.dungeon.area === AreaId.Field && FIELD_DEAD ? ModelId.Mower : g.dungeon.area === AreaId.School ? ModelId.Monitor : g.dungeon.area === AreaId.Snow ? ModelId.Coalman : ModelId.Tollman);
/** One who throws, of the place where she is. At the school that is a Slate with an inkwell: the level lays it out with the clip 'ink'. */
export const throwingOne = (g: Game): number => (g.dungeon.area === AreaId.Weir && WEIR_DEAD ? ModelId.Eelwife : g.dungeon.area === AreaId.Field && FIELD_DEAD ? ModelId.Crowman : g.dungeon.area === AreaId.School ? ModelId.Slate : g.dungeon.area === AreaId.Snow ? ModelId.Lamplighter : ModelId.Chandler);
export const isBig = (model: number) => BIG.includes(model);

/** Pennyweights: how many may be put on the scale. One when a candle has been put out at all, and one more than any that was put out with some on it. */
export function openWeights(counts: Readonly<Record<string, number>>, candles: readonly number[]): number {
  if (!candles.some((n) => n > 0)) return 0; // alloc-ok: when the board or a save is read
  let n = 1;
  while (n < HEAVY.most && counts[HEAVY_IDS[n]!]) n++;
  return n;
}
/** Whether tonight's scale has this many on it: `onScale(g, ON_SCALE.errand)`. */
export const onScale = (g: Game, from: number) => g.run.heavy >= from;
/** How many more of the well-remembered the scale brings. */
export const moreRemembered = (g: Game) => (onScale(g, ON_SCALE.more) ? WEIGHT.more.remembered : 0);
/** The register's numbers for the most that was ever on when somebody put out a candle, by place and class: `heaviest.weir.ringer`. */
export const HEAVIEST_IDS: readonly (readonly string[])[] = AREA_KEYS.map((a) => CLASS_KEYS.map((c) => `heaviest.${a}.${c}`));
/** For the one who is out, in the place where she is. */
export const heaviestHere = (g: Game) => g.home.register.counts[HEAVIEST_IDS[g.run.area]?.[g.ps.cls] ?? ''] ?? 0;
/** By ClassId: candles in a row put out without going out, since the board last offered her one more. */
export const SURE_IDS: readonly string[] = CLASS_KEYS.map((c) => `sure.${c}`);
/** How many the board offers her, once, when she has been that sure of herself; 0 is no offer. */
export function offered(g: Game): number {
  const { counts } = g.home.register, open = openWeights(counts, g.home.candles);
  return (counts[SURE_IDS[g.ps.cls]!] ?? 0) >= SURE_CANDLES && g.home.heavy < open ? g.home.heavy + 1 : 0;
}
/** What the scale has added to a blow never takes it past HEAVY.blow of her full health, so that it is not the end of her all by itself. `armor`: the share she is spared; `keeper`: it comes from whoever keeps the candle. */
export function heavyBlow(g: Game, amount: number, full: number, armor: number, keeper: boolean): number {
  if (g.run.heavy === 0) return amount;
  return Math.min(amount, Math.max(amount / (1 + (keeper ? HEAVY.keeper : HEAVY.damage)[g.run.heavy]!), (full * HEAVY.blow) / Math.max(0.05, 1 - armor)));
}

/** What the stairs of a sitting have made of the dead: `each` for every candle put out before this one. */
const deep = (g: Game, each: number) => (g.run.depth > 0 ? SITTING.first * each ** g.run.depth : 1);

/** What the nights after the eighth add, for the years she has had meanwhile (docs/NIGHTS.md, 5). */
const long = (g: Game, most: number) => 1 + most * longRoad(strengthOf(g));
const thin = (g: Game) => (under(g, 'thinSkin') ? C.thinSkin.both : 1);
/** The dead: times the health and the damage they have on the first night. */
export const deadHealth = (g: Game, model: number) => (1 + NIGHT.hp * growth(strengthOf(g))) * deep(g, SITTING.each.hp) * long(g, NIGHT.long.hp) * (1 + HEAVY.hp[g.run.heavy]!) * (under(g, 'bigFamily') ? C.bigFamily.hp : under(g, 'outing') && isBig(model) ? C.outing.hp : 1);
export const deadPower = (g: Game) => (1 + NIGHT.damage * growth(strengthOf(g))) * (1 + NIGHT.later.damage * pastEasy(strengthOf(g))) * deep(g, SITTING.each.damage) * long(g, NIGHT.long.damage) * thin(g) * (1 + HEAVY.damage[g.run.heavy]!) * (under(g, 'bigFamily') ? C.bigFamily.damage : 1);
/** The Bidder's guests (player/kits/guests.ts): they stand where the scale is felt first, so with things on it they last longer and hit a little harder. Without any it is 1. */
export const companyHealth = (g: Game) => 1 + HEAVY.company.health * HEAVY.damage[g.run.heavy]!;
export const companyPower = (g: Game) => 1 + HEAVY.company.power * HEAVY.hp[g.run.heavy]!;
/** Whoever keeps the candle. */
export const bossHealth = (g: Game) => (1 + NIGHT.osmerHp * growth(strengthOf(g))) * deep(g, SITTING.each.boss) * long(g, NIGHT.long.boss) * (1 + HEAVY.boss[g.run.heavy]!);
export const bossPower = (g: Game) => (1 + NIGHT.osmerDamage * growth(strengthOf(g))) * (1 + NIGHT.later.keeper * pastEasy(strengthOf(g))) * deep(g, SITTING.each.damage) * long(g, NIGHT.long.damage) * (1 + HEAVY.keeper[g.run.heavy]!) * thin(g) * (1 - GIVES.pictures.less * hung(g));
/** The almanack's night is the same for everybody, and most of those who take a leaf are not that good: from the third time out on it hits a little less hard each time. */
const spared = (g: Game) => { const { leaf } = g.run, out = leaf ? leaf.tally[Tally.Out]! - LEAF_MERCY.after : 0; return out > 0 ? Math.max(LEAF_MERCY.least, 1 - LEAF_MERCY.each * out) : 1; };
/** Asked at every blow: after midnight they hit harder by the minute. */
export const lateness = (g: Game) => spared(g) * (under(g, 'midnight') ? 1 + Math.min(C.midnight.most, C.midnight.more * Math.max(0, (g.level.seconds - C.midnight.from) / 60)) : 1);
/** How fast they walk and how soon they are rested. Never how long a blow is announced. */
export const deadSpeed = (g: Game) => (under(g, 'coffee') ? C.coffee.speed : 1);
/** The river fog of the Ferry School: it lies in a hall until the hall's lamp takes, and outside until the first one does. */
export const FOG = 0.7;
export function foggy(g: Game): boolean {
  if (g.dungeon.area !== AreaId.School) return false;
  const { lamps, place } = g.level;
  for (let i = 0; i < lamps.length; i++) if (lamps[i]!.place === place) return !lamps[i]!.lit;
  const r = roleOf(place);
  return (r === 'start' || r === 'hub') && g.level.lampsLit === 0;
}
/** Share of the usual distance from which they notice her, and how far off they still know where she is. */
/** Snow swallows noise: up the lane they notice her from less far. Whoever has, follows her tracks. */
export const HUSHED = 0.75;
export const deadSight = (g: Game) => (foggy(g) ? FOG : g.dungeon.area === AreaId.Snow ? HUSHED : 1) * (under(g, 'fog') ? C.fog.sight : under(g, 'quiet') ? C.quiet.sight : 1);
export const deadFar = (g: Game, usual: number) => (under(g, 'fog') ? Math.min(usual, C.fog.far) : usual);
/** How far the news goes through a pack from the one she woke. */
export const deadHear = (g: Game) => (under(g, 'quiet') ? C.quiet.hears : Infinity);
/** How many times its size a pack of `count` is. */
export function packSize(g: Game, count: number): number {
  const k = under(g, 'bigFamily') ? C.bigFamily.packs : under(g, 'quiet') ? C.quiet.packs : 1;
  return k === 1 || count < 2 ? count : Math.max(count, Math.min(C.mostInPack, Math.ceil(count * k)));
}

/** Hers: the reach of her light, how much Flame she can carry, how hard everything of hers hits, and how much harder her skills. */
export const herLight = (g: Game) => (under(g, 'noMoon') ? C.noMoon.light : under(g, 'fog') ? C.fog.light : 1) * (1 + GIVES.window.light * stands(g, Mend.window));
export const herFlame = (g: Game) => (under(g, 'shortOfOil') ? C.shortOfOil.flame : 1);
export const herHand = thin;
export const herSkills = (g: Game) => (under(g, 'shortOfOil') ? C.shortOfOil.skills : 1);
/** Whether lamps, and the house behind their doors, mend her, and up to which share of her health. */
export const lampsMend = (g: Game) => !under(g, 'lampsUnwell');
export const lampShare = (g: Game) => (!lampsMend(g) ? 0 : onScale(g, ON_SCALE.known) ? WEIGHT.known.lamps : 1);
/** Times as long that something burns on the floor. */
export const burnsFor = (g: Game) => (under(g, 'warm') ? C.warm.longer : 1);
/** The same for whatever the dead have left there. */
export const staysFor = (g: Game) => (onScale(g, ON_SCALE.errand) ? WEIGHT.errand.floor : 1);

/** Pennies tonight, the levels a sitting and the scale add to what is found, how much likelier the good ones are, and how much more a night teaches. */
export const pennyShare = (g: Game) => (1 + SITTING.pennies * g.run.depth) * (1 + HEAVY.pennies * g.run.heavy) * (1 + GIVES.sign.pennies * stands(g, Mend.sign));
export const deeperFinds = (g: Game) => SITTING.items * Math.min(DEEPEST_FINDS, g.run.depth) + HEAVY.items * g.run.heavy;
export const luckKept = (g: Game) => 1 + HEAVY.kept * g.run.heavy;
/** Whether cherished things are found heavy tonight (Item.heavy). */
export const denseFinds = (g: Game) => onScale(g, HEAVY.coat);
export const luckCherished = (g: Game) => 1 + HEAVY.cherished * g.run.heavy;
export const lessons = (g: Game) => (1 + HEAVY.years * g.run.heavy) * (1 + GIVES.dresser.years * stands(g, Mend.dresser));
