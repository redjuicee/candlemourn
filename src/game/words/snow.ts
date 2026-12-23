/** What is written up the lane in the snow, and what its places are called (docs/PLACES-5.md). House rules are in docs/LORE.md; no imports but types. */
import type { Inscription, PlaceText } from '../text.ts';

export type SnowPlace = 'lanetop' | 'green' | 'smithy' | 'gardens' | 'row' | 'stones' | 'lastlane';

export const SNOW_PLACES: Readonly<Record<SnowPlace, PlaceText>> = {
  lanetop: { title: 'The Top of the Lane', under: 'mind the step, it is under there' },
  green: { title: 'The Green', under: 'the pond will bear' },
  smithy: { title: 'The Smithy Yard', under: 'shut for the weather, knock anyway' },
  gardens: { title: 'The Back Gardens', under: 'washing, stiff as boards' },
  row: { title: 'The Row', under: 'six doors, six different knockers' },
  stones: { title: 'The Stepping Stones', under: 'one of them has been swept' },
  lastlane: { title: 'The Last House', under: 'there is always a light' },
};

export const SNOW_INSCRIPTIONS: Readonly<Record<SnowPlace, readonly Inscription[]>> = {
  lanetop: [
    { id: 'lanetop_step', hand: 'carved', on: 'wall', lines: ['Mind the step.', 'It is under there.'] },
    { id: 'lanetop_box', hand: 'carved', on: 'wall', lines: ['Collected Thursdays.', '(and under it, smaller: but for snow)'] },
    { id: 'lanetop_post', hand: 'noticed', on: 'wall', lines: ['A finger post, with snow along every arm.', 'All of them seem to say the same thing.'] },
    { id: 'lanetop_tracks', hand: 'noticed', on: 'wall', lines: ['One pair of boots, going down.', 'The same pair, going down again.'] },
  ],
  green: [
    { id: 'green_ice', hand: 'chalk', on: 'wall', lines: ['It will bear one.', 'It will bear two if they are fond of each other.'] },
    { id: 'green_man', hand: 'noticed', on: 'wall', lines: ['A snowman. Somebody has given it a good hat,', 'and somebody else has turned it to face the road.'] },
    { id: 'green_bench', hand: 'scratched', on: 'wall', lines: ['Sat here Tuesday.', 'Sat here Wednesday. Came home Thursday.'] },
    { id: 'green_geese', hand: 'carved', on: 'wall', lines: ['Do not feed the geese.', 'They know.'] },
  ],
  smithy: [
    { id: 'smithy_lamp', hand: 'carved', on: 'lamp', lines: ['A light for whoever is late', 'with a horse that has lost a shoe.'] },
    { id: 'smithy_shut', hand: 'chalk', on: 'wall', lines: ['Shut for the weather.', 'Knock anyway.'] },
    { id: 'smithy_cart', hand: 'noticed', on: 'wall', lines: ['A cart up on blocks, wanting one wheel.', 'It has wanted one for some time.'] },
    { id: 'smithy_kettle', hand: 'chalk', on: 'wall', lines: ['Do not hang your kettle on the good hook.', 'You know who you are.'] },
    { id: 'smithy_shoes', hand: 'noticed', on: 'wall', lines: ['Forty horseshoes on nails, by size.', 'The smallest is for a donkey that was well liked.'] },
    { id: 'smithy_rule', hand: 'carved', on: 'wall', lines: ['Hot is not the same as red.', 'Ask first.'] },
    { id: 'smithy_coal', hand: 'chalk', on: 'wall', lines: ['Coal: two sacks owed to the last house.', 'He says he will take them up himself.'] },
  ],
  gardens: [
    { id: 'gardens_lamp', hand: 'carved', on: 'lamp', lines: ['So that you can find the door', 'with your hands full.'] },
    { id: 'gardens_shirt', hand: 'noticed', on: 'wall', lines: ['A shirt, frozen with both arms out.', 'It looks pleased to see you.'] },
    { id: 'gardens_pegs', hand: 'chalk', on: 'wall', lines: ['These are my pegs.', 'Those are also my pegs.'] },
    { id: 'gardens_row', hand: 'noticed', on: 'wall', lines: ['Cabbages, in a row, each with a cap of snow.', 'The last one has been given a real cap.'] },
    { id: 'gardens_privy', hand: 'scratched', on: 'wall', lines: ['Sing, and then we shall know.', 'Not that one.'] },
    { id: 'gardens_dog', hand: 'carved', on: 'wall', lines: ['Here lies a good dog.', 'She never let the post in once.'] },
    { id: 'gardens_gate', hand: 'chalk', on: 'wall', lines: ['Shut the gate.', 'It does not shut. Shut it as far as it goes.'] },
  ],
  row: [
    { id: 'row_lamp', hand: 'carved', on: 'lamp', lines: ['Lit by the one who is up last.', 'Put out by the one who is up first.'] },
    { id: 'row_six', hand: 'noticed', on: 'wall', lines: ['Six doors. A hand, a ring, a fish, a horseshoe,', 'a nail on a string, and one that says: call out.'] },
    { id: 'row_boots', hand: 'chalk', on: 'wall', lines: ['Boots.', 'We have only just done the floor.'] },
    { id: 'row_wall', hand: 'scratched', on: 'wall', lines: ['We can hear you through this.', 'So can we. She is right, you know.'] },
    { id: 'row_letter', hand: 'noticed', on: 'wall', lines: ['A letter, tucked under a stone on the sill.', 'It has the wrong name on it. It has been kept dry.'] },
    { id: 'row_sum', hand: 'chalk', on: 'wall', lines: ['Lent: one ladder, one ham, half a day.', 'Had back: the ladder.'] },
    { id: 'row_thursday', hand: 'carved', on: 'wall', lines: ['Thursday is the day', 'she looks out.'] },
  ],
  stones: [
    { id: 'stones_chrism', hand: 'noticed', on: 'wall', lines: ['A little box on the wall, brushed clean of snow.', 'The label says: For whoever has cold hands.'] },
    { id: 'stones_swept', hand: 'noticed', on: 'wall', lines: ['One stone has been swept.', 'It is swept every Thursday, by somebody with a small broom.'] },
    { id: 'stones_hold', hand: 'chalk', on: 'wall', lines: ['One at a time.', 'It is no good being polite in the middle.'] },
    { id: 'stones_water', hand: 'scratched', on: 'wall', lines: ['It only goes over your boots.', 'It goes over everybody\'s boots.'] },
  ],
  lastlane: [
    { id: 'lastlane_lamp', hand: 'carved', on: 'lamp', lines: ['A lamp on a sill.', 'It was put there for one evening.'] },
    { id: 'lastlane_gate', hand: 'noticed', on: 'wall', lines: ['The gate has been oiled.', 'It would not have done to have it squeak.'] },
    { id: 'lastlane_chair', hand: 'noticed', on: 'wall', lines: ['Two chairs by the window, and one is worn.', 'The other has been dusted.'] },
    { id: 'lastlane_box', hand: 'noticed', on: 'wall', lines: ['A box of letters, tied with good ribbon.', 'None of them is signed. She has numbered them.'] },
  ],
};
