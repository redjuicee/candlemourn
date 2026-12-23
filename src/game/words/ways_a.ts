/** The other ways of the Mourner, the Ringer and the Sexton, by place on the bar (words/ways.ts). */
import type { SkillText } from '../text.ts';

export const MOURNER_WAYS: readonly (SkillText | null)[] = [null,
  { name: 'Leave It In', line: 'The wick stays in the ground where it lands. Call it back, and it burns its way home to you.' },
  { name: 'A Turn Round the House', line: 'Let the lantern out on its chain and go on with your work. It goes round you by itself.' },
  { name: 'Lights Out', line: 'Pinch out the flame on somebody\'s head. He cannot see who he is hitting.' },
  { name: 'Keep My Place', line: 'Set a candle down. Press again and you stand where it was, and it stands where you were.' },
  { name: 'Small Mornings', line: 'A small dawn under each of them instead of a great one round you. All your Flame.' },
];
export const RINGER_WAYS: readonly (SkillText | null)[] = [null,
  { name: 'Down the Lane', line: 'One narrow stroke that goes a long way, and comes back off the walls. Whoever hums bursts.' },
  { name: 'On Your Back', line: 'Carry the spare bell. It tolls at every third step you take, and not when you stand.' },
  { name: 'Hush Now', line: 'Lay the leathers on the ground. Nobody in there can throw, and nobody hits you as hard.' },
  { name: 'Up the Rope', line: 'Up, over all of them, and down where you point. Nothing reaches you up there.' },
  { name: 'Cast in One Piece', line: 'You stand and ring, and a hard blow stops you. Each stroke you finish stays on you and softens one blow.' },
];
export const SEXTON_WAYS: readonly (SkillText | null)[] = [null,
  { name: 'Up to the Waist', line: 'A load of wet earth. The small ones stand in it to the waist, and Dig bites them harder.' },
  { name: 'A Trench', line: 'Three small graves side by side, right across the way.' },
  { name: 'Send It On Ahead', line: 'The stone goes in front of you with whoever is in the way, and goes with a bang where it stops.' },
  { name: 'The Old Road', line: 'The road lies open a while. It carries you along, and carries them off to the end of it.' },
  { name: 'Everybody Up', line: 'Everybody seen off tonight pushes once from below. The later it is, the more of them.' },
];
