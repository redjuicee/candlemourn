/** What is written in the Long Field, and what its places are called (docs/PLACES.md). House rules are in docs/LORE.md; no imports but types. */
import type { Inscription, PlaceText } from '../text.ts';

export type FieldPlace = 'gap' | 'headland' | 'barn' | 'stackyard' | 'corn' | 'lastrow' | 'topfield';

export const FIELD_PLACES: Readonly<Record<FieldPlace, PlaceText>> = {
  gap: { title: 'The Gap in the Hedge', under: 'everybody comes in this way' },
  headland: { title: 'The Headland', under: 'where the plough turns round' },
  barn: { title: 'The Threshing Barn', under: 'swept, and waiting' },
  stackyard: { title: 'The Stackyard', under: 'eleven years of it' },
  corn: { title: 'The Standing Corn', under: 'something is moving in it' },
  lastrow: { title: 'The Last Row', under: 'he said after the harvest' },
  topfield: { title: 'The Top Field', under: 'it is still that evening' },
};

export const FIELD_INSCRIPTIONS: Readonly<Record<FieldPlace, readonly Inscription[]>> = {
  gap: [
    { id: 'gap_shut', hand: 'carved', on: 'wall', lines: ['Shut the gate.', 'There is no gate. Shut it anyway.'] },
    { id: 'gap_wages', hand: 'chalk', on: 'wall', lines: ['Hands wanted for the harvest. Four days.', '(the four has been gone over many times)'] },
    { id: 'gap_wheel', hand: 'scratched', on: 'wall', lines: ['Gone for the wheelwright.', 'Do not unload it, I will not be long.'] },
    { id: 'gap_bottle', hand: 'noticed', on: 'wall', lines: ['A jar of cider, stood in the shade.', 'The shade has not moved.'] },
    { id: 'gap_dinner', hand: 'noticed', on: 'wall', lines: ['Dinner under the hedge. Five hats, six plates.', 'Nobody could say whose it was, so nobody cleared it.'] },
  ],
  headland: [
    { id: 'headland_thorn', hand: 'carved', on: 'wall', lines: ['N. and H.', 'Sat here. Will again.'] },
    { id: 'headland_weather', hand: 'chalk', on: 'wall', lines: ['Nan says rain by noon.', 'Fine all day. Nan says rain tomorrow.'] },
    { id: 'headland_table', hand: 'noticed', on: 'wall', lines: ['The harvest supper, laid for thirty.', 'Nobody will sit down before Harvey does.'] },
    { id: 'headland_pegs', hand: 'chalk', on: 'wall', lines: ['Put it back where you got it.', 'One peg is empty. We know who has it.'] },
    { id: 'headland_birds', hand: 'scratched', on: 'wall', lines: ['The swallows did not go this year.', 'They did not go this year either.'] },
    { id: 'headland_jacket', hand: 'noticed', on: 'wall', lines: ['A scarecrow in somebody\'s good jacket, buttoned right.', 'There is a peppermint in the pocket, for the sermon.'] },
  ],
  barn: [
    { id: 'barn_lamp', hand: 'carved', on: 'lamp', lines: ['For whoever is still at it.', 'No flame past the post. This one is allowed.'] },
    { id: 'barn_flail', hand: 'carved', on: 'wall', lines: ['One, two, and mind the third man.', 'He is always looking at somebody.'] },
    { id: 'barn_floor', hand: 'scratched', on: 'wall', lines: ['Threshed it Monday. It was all back on Tuesday.', 'It is good corn. You would not mind, only.'] },
    { id: 'barn_plates', hand: 'noticed', on: 'wall', lines: ['A dinner, between two plates.', 'It is still warm. She will be pleased about that.'] },
    { id: 'barn_sacks', hand: 'chalk', on: 'wall', lines: ['Sacks full: 40. Sacks fetched:', 'He said when it is all in.'] },
    { id: 'barn_owl', hand: 'chalk', on: 'wall', lines: ['Leave the hole for the owl.', 'She pays her way.'] },
  ],
  stackyard: [
    { id: 'stack_lamp', hand: 'carved', on: 'lamp', lines: ['Lamp for the last cart.', 'Leave it till you have counted them in.'] },
    { id: 'stack_count', hand: 'chalk', on: 'wall', lines: ['Ricks: nine. Ricks: nine. Ricks: ten.', 'Who is building these?'] },
    { id: 'stack_thatch', hand: 'scratched', on: 'wall', lines: ['Three of us to hold the ladder.', 'It is him up it we are worried about.'] },
    { id: 'stack_rats', hand: 'noticed', on: 'wall', lines: ['A row of bowls for the dogs.', 'Somebody has written their names on, and got one wrong.'] },
    { id: 'stack_way', hand: 'chalk', on: 'wall', lines: ['Left, left, and left again.', 'That is how I got here as well.'] },
    { id: 'stack_smoke', hand: 'carved', on: 'wall', lines: ['No pipes.', 'Harvey, that is you.'] },
  ],
  corn: [
    { id: 'corn_lamp', hand: 'carved', on: 'lamp', lines: ['Walk towards this.', 'If you can see it, you are not lost.'] },
    { id: 'corn_crow', hand: 'noticed', on: 'wall', lines: ['Two sticks and half a coat.', 'The rest of him is about somewhere.'] },
    { id: 'corn_chair', hand: 'noticed', on: 'wall', lines: ['A kitchen chair, carried out here, with a shawl on it.', 'From here she could see him work.'] },
    { id: 'corn_lost', hand: 'scratched', on: 'wall', lines: ['Shout, and I will come to you.', 'Stop shouting. There are too many of you.'] },
    { id: 'corn_hide', hand: 'chalk', on: 'wall', lines: ['Counted to a hundred.', 'They have hidden very well.'] },
    { id: 'corn_ripe', hand: 'carved', on: 'wall', lines: ['Rub an ear in your hands and blow.', 'If it stays, it is ready. It has been ready.'] },
  ],
  lastrow: [
    { id: 'lastrow_said', hand: 'carved', on: 'wall', lines: ['After the harvest, I said.', 'She had started to say something.'] },
    { id: 'lastrow_stone', hand: 'noticed', on: 'wall', lines: ['A whetstone, worn through in the middle.', 'There are ten more like it in the grass.'] },
    { id: 'lastrow_hat', hand: 'noticed', on: 'wall', lines: ['His other hat, the good one.', 'He was to put it on when it was done.'] },
    { id: 'lastrow_ask', hand: 'scratched', on: 'wall', lines: ['Offered to finish it for him.', 'He was very civil. He said no.'] },
  ],
  topfield: [
    { id: 'top_row', hand: 'noticed', on: 'wall', lines: ['One row, eleven years ripe.', 'It would take him as long as a pipe.'] },
    { id: 'top_window', hand: 'scratched', on: 'wall', lines: ['You can see the bedroom window from here.', 'There is a light in it. It is that evening.'] },
    { id: 'top_sheaves', hand: 'chalk', on: 'wall', lines: ['She said something. She said:', '(it has been rubbed out, and written, and rubbed out)'] },
  ],
};
