import { BACKSTROKE, HUM, MUFFLE, NINE_TAILORS, PASSING_BELL, PEAL, RINGER_EFFECT, SALLY, TOLL } from '../../game/data/ringer.ts';
import { EffectBit, hasEffect } from '../../game/data/items.ts';
import { CARRIED, CAST, HUSH, LANE, ROPE_UP } from '../../game/data/ways_ringer.ts';
import { HUD_WORDS } from '../say.ts';
import type { Fact } from './index.ts';

const f = HUD_WORDS.facts;
/** Words that only he needs. */
const W = { hum: 'for each hum', upTo: 'hums, up to', stroke: 'a stroke', less: 'less harm', back: 'or more goes back', strokes: 'strokes of', stuns: 'stuns', leaves: 'leaves a hum' };

/** The Ringer's figures by place on the bar. */
export const ringer: readonly Fact[] = [
  (g, hit) => [`${hit(TOLL.damage[0]!)}, ${hit(TOLL.damage[1]!)}, ${hit(TOLL.damage[2]!)} ${f.damage}`, `+${TOLL.flame} ${f.flame}`, `${W.upTo} ${hasEffect(g.ps, EffectBit.longHum) ? RINGER_EFFECT.longHum.most : HUM.most}`],
  (_g, hit) => [`${hit(PEAL.damage, true)} ${f.damage}`, `+${hit(PEAL.perHum, true)} ${W.hum}`],
  (_g, hit) => [`${hit(PASSING_BELL.damage, true)} ${W.stroke}`, `${f.stands} ${PASSING_BELL.life} s`],
  (_g, hit) => [`${Math.round((1 - MUFFLE.lets) * 100)}% ${W.less}, ${MUFFLE.time} s`, `${hit(MUFFLE.least, true)} ${W.back}`],
  (_g, hit) => [`${hit(SALLY.damage, true)} ${f.damage}`, `${W.stuns} ${SALLY.stun} s`],
  (g, hit) => [`${NINE_TAILORS.tolls} ${W.strokes} ${hit(NINE_TAILORS.damagePerFlame * Math.max(NINE_TAILORS.least, g.ps.flame), true)} ${f.damage}`, `${f.least} ${NINE_TAILORS.least} ${f.flame}`],
  (g) => [`${BACKSTROKE.length} m`, `${g.ps.stepChargesMax} ${f.steps}`, W.leaves],
];

/** Words that only the other ways need. */
const O = { turns: 'walls it comes back from', for: 'for', third: 'at every third step', less: 'less harm in there', end: 'or more at the end', takes: 'a stroke takes', ofBlow: 'of a blow', nine: 'strokes of' };
/** The same for the other ways (game/ways.ts): null where there is none yet. */
export const ringerWays: readonly (Fact | null)[] = [null,
  (_g, hit) => [`${hit(LANE.damage, true)} ${f.damage}`, `+${hit(LANE.perHum, true)} ${W.hum}`, `${LANE.turns} ${O.turns}`],
  (_g, hit) => [`${hit(CARRIED.damage, true)} ${O.third}`, `${O.for} ${CARRIED.life} s`],
  (_g, hit) => [`${Math.round((1 - HUSH.lets) * 100)}% ${O.less}, ${HUSH.life} s`, `${hit(HUSH.first, true)} ${O.end}`],
  (_g, hit) => [`${hit(ROPE_UP.damage, true)} ${f.damage}`, `${W.stuns} ${SALLY.stun} s`, `${ROPE_UP.length} m`],
  (g, hit) => [`9 ${O.nine} ${hit(CAST.damagePerFlame * Math.max(CAST.least, g.ps.flame), true)} ${f.damage}`, `${O.takes} ${Math.round((1 - CAST.lets) * 100)}% ${O.ofBlow}`, `${f.least} ${CAST.least} ${f.flame}`],
];
