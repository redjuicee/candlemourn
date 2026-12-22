/** Every word that belongs to the Ringer alone. House rules are in docs/LORE.md; no imports but types. */
import type { ClassSays, ClassWords } from '../text.ts';

export const RINGER: ClassWords = {
  name: 'The Ringer', under: 'who rang for whoever it was', weapon: 'Bell',
  about: [
    'Slow, and hard to move. Whoever you hit goes on humming, and one good peal finishes the tune.',
    'Nobody in Sallow has heard a bell for eleven years. He had them all taken down.',
  ],
  /** By place on the bar; the Chrism is everybody's. */
  skills: [
    { name: 'Toll', line: 'Two swings and a heavy one. Whoever is hit goes on humming.' },
    { name: 'Peal', line: 'One stroke, and everybody who hums bursts. More hum, more harm.' },
    { name: 'Passing Bell', line: 'Hang a bell where you stand. It goes on tolling without you.', learned: 'You have brought a spare.' },
    { name: 'Half-Muffled', line: 'They hardly hurt you for a moment, then it all goes back to them.', learned: 'You remember how it was done for funerals.' },
    { name: 'Sally', line: 'Put your shoulder to it and go. Whoever is in the way comes with you.', learned: 'You take a proper hold of the rope.' },
    { name: 'Nine Tailors', line: 'Nine strokes, each wider than the last. All your Flame.', learned: 'Nine for a grown one. You count.' },
    { name: 'Backstroke', line: 'A short heavy step. Whoever you go through is left humming.' },
  ],
  weapons: [
    { id: 'hand_bell', slot: 'snuffer', name: 'Dinner Bell on a Pole', flavour: 'Four children came to it, and once a goat.', for: 'ringer' },
    { id: 'school_bell', slot: 'snuffer', name: 'School Bell', flavour: 'Rung at nine. The last one in was always the teacher.', for: 'ringer' },
    { id: 'crier_bell', slot: 'snuffer', name: "Crier's Bell", flavour: 'He only ever had good news, and made up the rest.', for: 'ringer' },
    { id: 'cracked_bell', slot: 'snuffer', name: 'Cracked Bell', flavour: 'It says clank. People came anyway.', for: 'ringer' },
  ],
  cherished: [
    { id: 'crake_bell', slot: 'snuffer', name: "Odo Crake's Noon Bell", flavour: 'Late once, for a wedding. He never said why.', for: 'ringer', effect: 'longHum', effectText: 'They hum for longer, and louder.' },
    { id: 'pike_rope', slot: 'gloves', name: "Harl Pike's Rope Gloves", flavour: 'He took the blame, and did not let go.', for: 'ringer', effect: 'walkingBell', effectText: 'Passing Bell comes along beside you.' },
    { id: 'tarn_plugs', slot: 'hood', name: "Mossy Tarn's Ear Flaps", flavour: '"What?" he said, for thirty years, and was happy.', for: 'ringer', effect: 'lastToll', effectText: 'Anyone finished while humming passes it on.' },
  ],
};

/** What is said to this one, and of its skills. Checked by test/story.test.mjs; what each line is for stands at ClassSays in text.ts. */
export const RINGER_SAYS: ClassSays = {
  sent: 'You were sent for, for one night, to ring for one person.',
  trade: 'That small one got a trade. Bells. I could tell which from here.',
  greet: {
    ida: 'Put that down gently. The cups jump.',
    bess: 'Broad. I had to go round you twice, and I only looked.',
    tobit: 'Evening. New here? That bell and I have met. It was cheaper.',
    maud: 'No, nobody rang that morning. That is how I knew.',
  },
  osmer: 'No bells. I had them stopped. She was only just asleep.',
  end: 'That is the job. Somebody ought to ring. You do, once.',
  hints: {
    main: 'Click one of them to Toll. Whoever you hit goes on humming.',
    second: 'Right click for Peal. Everybody who hums bursts.',
    q: 'hangs a bell where you stand. It tolls without you.',
    low: 'You are burning low. Get in close and Toll.',
  },
};
