/** The other ways of the Teller, the Bidder and the Sin-Eater, by place on the bar (words/ways.ts). */
import type { SkillText } from '../text.ts';

export const TELLER_WAYS: readonly (SkillText | null)[] = [null,
  { name: 'Round Yourself', line: 'Smoke, drawn close like a shawl. Nobody knows where you are until one of the bees tells on you.' },
  { name: 'On Your Shoulders', line: 'Carry the hive. The bees come along, and see to whoever comes near.' },
  { name: 'All Over', line: 'Pour it on yourself. Half of every blow stays in it, and so does whoever struck it.' },
  { name: 'A Bow Between Two', line: 'Tie him to the next one. Of whatever one of them feels, the other feels half.' },
  { name: 'Lady at Your Side', line: 'She flies with you a while. Point, and she goes and has a word. All your Flame.' },
];
export const BIDDER_WAYS: readonly (SkillText | null)[] = [null,
  { name: 'The Big Cousin', line: 'One comes, but he fills the door. Ask again, and he comes down with both fists where you point.' },
  { name: 'Up You Get', line: 'They carry you, over all of them, until you say so. Mind the feet.' },
  { name: 'Side by Side', line: 'They stand in a row in front of you and walk. Whoever is in the way goes along.' },
  { name: 'In the Saddle', line: 'The black horse stops for you this once. It goes where you look.' },
  { name: 'One by One', line: 'Not all at once. One more comes with every knock that lands, for twenty seconds. All your Flame.' },
];
export const EATER_WAYS: readonly (SkillText | null)[] = [null,
  { name: 'Crumbs', line: 'Break it over the ground. Whoever comes to it stops and eats, and owes you for it.' },
  { name: 'Your Round', line: 'Tip the bowl out over everybody near. The more it held, the worse for them, and they owe for it.' },
  { name: 'Have Some of Mine', line: 'Put it into one of them. He takes it in among the others, and then it does not agree with him.' },
  { name: 'On Theirs, Then', line: 'A good part of what is meant for you falls on whoever your lantern lights.' },
  { name: 'Table for One', line: 'Lay a small one. It stays, and whoever dies near it is eaten. All your Flame.' },
];
