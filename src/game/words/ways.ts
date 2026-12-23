/** Another way of doing it (game/ways.ts): what the page, the bar and the night say, and the names of the thirty, by ClassId and place on the bar. */
import type { SkillText } from '../text.ts';
import { MOURNER_WAYS, RINGER_WAYS, SEXTON_WAYS } from './ways_a.ts';
import { BIDDER_WAYS, EATER_WAYS, TELLER_WAYS } from './ways_b.ts';

/** `#` is a number, `~` the name of a skill. */
export const WAYS_UI = {
  tab: 'Another way', title: 'Another way of doing it', under: 'You have done it so often that your hands have started to try things.',
  opened: 'There is another way of doing that.', openedMore: 'It is called ~. You can take it up at the house.', used: 'Taken up', first: 'As you learned it', other: 'The other way',
  needs: 'Use ~ # more times with one of the dead near by.', needsOne: 'Use ~ once more with one of the dead near by.', locked: 'You have not learned ~ yet.', opensAt: 'Opens at level #',
  now: 'Choose here as often as you like.', later: 'You can choose at the house, or on the first stair before a lamp is lit.', keys: 'Click takes one up. Your keepsakes, knacks and kindnesses go on working with it, as far as they can.',
} as const;

/** Name and line, like a skill's own. Places 1 to 5; null where there is no other way yet. */
export const WAYS_TEXT: readonly (readonly (SkillText | null)[])[] = [MOURNER_WAYS, RINGER_WAYS, SEXTON_WAYS, TELLER_WAYS, BIDDER_WAYS, EATER_WAYS];
