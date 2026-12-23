import { EXCUSE, GUEST, HORSE, KNOCK, LIFT, RANKS, VILLAGE } from '../../game/data/bidder.ts';
import { company, mayKeep } from '../../game/player/kits/guests.ts';
import { BIDDER_FACTS as w } from '../../game/words/bidder.ts';
import { HUD_WORDS } from '../say.ts';
import type { Fact } from './index.ts';

const f = HUD_WORDS.facts;
/** The Bidder's figures by place on the bar. */
export const bidder: readonly Fact[] = [
  (_g, hit) => [`${hit(KNOCK.damage[0]!)}, ${hit(KNOCK.damage[1]!)}, ${hit(KNOCK.damage[2]!)} ${f.damage}`, `+${KNOCK.flame} ${f.flame}`, `${Math.round((KNOCK.harder - 1) * 100)}% ${w.harder}`],
  (g, hit) => [`${company.staying} ${w.here}, ${mayKeep(g)} ${w.most}`, `${hit(GUEST.damage)} ${f.damage} ${w.from}`],
  (_g, hit) => [`${hit(LIFT.damage)} ${f.damage}`, `+${hit(LIFT.each)} ${w.guest}`],
  () => [`${RANKS.share * 100}% ${w.taken}`, `${RANKS.life} s`],
  (_g, hit) => [`${hit(HORSE.damage, true)} ${f.damage}`, `${HORSE.length} m`],
  () => [`${VILLAGE.many} ${w.come}`, `${w.stay} ${VILLAGE.life} s`, `${f.least} ${VILLAGE.least} ${f.flame}`],
  (g) => [`${EXCUSE.length} m, ${w.places}`, `${g.ps.stepChargesMax} ${f.steps}`],
];

/** The same for the other ways (game/ways.ts): null where there is none yet. */
export const bidderWays: readonly (Fact | null)[] = [null, null, null, null, null, null];
