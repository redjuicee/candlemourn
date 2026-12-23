import { COMMONS, CRUMBS, CRUST, HEAD, LEAVE, LOAF, POURED, SECOND, SINS, SMALL, SWALLOWED, TABLE, THEIRS } from '../../game/data/eater.ts';
import { sins } from '../../game/player/sins.ts';
import { EATER_FACTS as w } from '../../game/words/eater.ts';
import { HUD_WORDS } from '../say.ts';
import type { Fact } from './index.ts';

const f = HUD_WORDS.facts;
/** The Sin-Eater's figures by place on the bar. */
export const eater: readonly Fact[] = [
  (_g, hit) => [`${hit(COMMONS.damage[0]!)}, ${hit(COMMONS.damage[1]!)}, ${hit(COMMONS.damage[2]!)} ${f.damage}`, `+${COMMONS.flame} ${f.flame}`, `${sins.count} ${w.sins} ${w.now}`],
  (_g, hit) => [`${hit(CRUST.damage, true)} ${f.damage}`, `${CRUST.many} ${w.pieces}`, `${w.owes} ${CRUST.owes} s: +${CRUST.eats} ${w.sins}`],
  (_g, hit) => [`${hit(SECOND.damage)} ${f.damage}`, `${SECOND.radius} m`, w.sin],
  (_g, hit) => [`${hit(LOAF.dps, true)} ${f.second}`, `+${hit(LOAF.each, true)} ${w.each}`, `${w.carried} ${LOAF.carried} s`],
  (_g, hit) => [`${HEAD.less * 100}% ${w.less}`, `${HEAD.life} s`, `${hit(HEAD.damage)} ${f.damage} + ${HEAD.back * 100}% ${w.back}`],
  (g, hit) => [`${hit(TABLE.damagePerFlame * Math.max(TABLE.least, g.ps.flame) + TABLE.each * sins.count, true)} ${f.damage}`, `+${hit(TABLE.each, true)} ${w.each}`, `${f.least} ${TABLE.least} ${f.flame}`],
  (g) => [`${LEAVE.length} m`, `${w.chair} ${LEAVE.chair} s`, `${g.ps.stepChargesMax} ${f.steps}`],
];
/** What is written under the bowl: what they carry does to them. */
export const burden = (n: number) => `+${Math.round(SINS.harder * n * 100)}% / +${Math.round(SINS.worse * n * 100)}%`;

/** The same for the other ways (game/ways.ts): null where there is none yet. */
export const eaterWays: readonly (Fact | null)[] = [null,
  (_g, hit) => [`${hit(CRUMBS.damage, true)} ${f.damage}`, `${w.stops} ${CRUMBS.eats} s`, `${w.owes} ${CRUST.owes} s: +${CRUST.eats} ${w.sins}`],
  (_g, hit) => [`${hit(POURED.damage + POURED.each * sins.count)} ${f.damage}`, `+${hit(POURED.each)} ${w.each}`, `${sins.count} ${w.sins} ${w.now}`],
  (_g, hit) => [`${hit(SWALLOWED.damage, true)} ${f.damage}, +${hit(SWALLOWED.each, true)} ${w.each}`, `${w.after} ${SWALLOWED.fuse} s`],
  (_g, hit) => [`${THEIRS.less * 100}% ${w.less}, ${THEIRS.life} s`, `${hit(THEIRS.damage, true)} + ${THEIRS.back * 100}% ${w.onto} ${THEIRS.many}`],
  (g, hit) => [`${f.stands} ${SMALL.life} s`, `${w.eaten}: ${hit(SMALL.eatenPerFlame * Math.max(SMALL.least, g.ps.flame) + SMALL.each * sins.count, true)} ${w.round}`, `${f.least} ${SMALL.least} ${f.flame}`],
];
