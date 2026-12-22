/** The words of the finds (docs/NIGHTS.md, 7), by the ids of game/data/finds.ts. Most of these people are in FINISHED too. text.ts puts the lists together. */
import type { SetId } from '../data/finds.ts';
import type { CherishedItem, ItemBase } from '../text.ts';

/** `pic`: whose picture it uses, until somebody has painted its own. */
export const FOUND: readonly CherishedItem[] = [
  { id: 'pym_apron', slot: 'shroud', name: "Dorcas Pym's Washday Apron", flavour: 'Asked no questions. Wrung things out hard.', effect: 'washday', effectText: 'Hit you, and everybody near is thrown back. Then it has to dry.', pic: 'sale_linen' },
  { id: 'holloway_blanket', slot: 'shroud', name: "Piers Holloway's Chair Blanket", flavour: 'It faced the road with him, in all weathers.', effect: 'stoodStill', effectText: 'Stand still, and you are much harder to hurt.', pic: 'sitting_shawl' },
  { id: 'skerry_lamp', slot: 'lantern', name: "Maud Skerry's Gate Lamp", flavour: 'She lit it for the cart, and then for the dust.', effect: 'atTheDoor', effectText: 'Whoever wakes in your light stands and blinks a moment.', pic: 'window_lamp' },
  { id: 'turley_lamp', slot: 'lantern', name: "Hob Turley's Cart Lamp", flavour: 'Filled to the top. You heard the cart first anyway.', effect: 'brimful', effectText: 'With your Flame nearly full, every blow sets them alight.', pic: 'horse_lantern' },
  { id: 'quick_ring', slot: 'ring', name: "Nessa Quick's Ring", flavour: 'She had heard the joke. She let you finish, every time.', effect: 'insist', effectText: 'Each blow on the same one hits harder than the last.', pic: 'soap_ring' },
  { id: 'grange_ring', slot: 'ring', name: "Ottilie Grange's Draughts Ring", flavour: 'She let the abbot have his turn. Then she had hers.', effect: 'turnAbout', effectText: 'After a skill, your next plain blow hits much harder.', pic: 'cards_ring' },
  { id: 'dale_cap', slot: 'hood', name: "Emmot Dale's Goat Cap", flavour: 'The goat wore it home. It had won, after all.', effect: 'goodMiss', effectText: 'Step through a blow, and you get Flame and the step back.', pic: 'knitted_cap' },
  { id: 'cobb_hood', slot: 'hood', name: "Mercy Cobb's Whisper Hood", flavour: 'Somebody asked her to put it up. She told everybody who.', effect: 'unawares', effectText: 'Whoever has not noticed you yet is hurt twice as much.', pic: 'choir_hood' },
  { id: 'dray_gloves', slot: 'gloves', name: "Sukey Dray's Wedding Gloves", flavour: 'Everybody got an arm to lean on, and a wet shoulder.', effect: 'fallsOn', effectText: 'Whoever you finish falls on the next one, and hurts them.', pic: 'church_gloves' },
  { id: 'thornley_mitts', slot: 'gloves', name: "Ebb Thornley's Mittens", flavour: 'On a string, so that somebody else could put them on him.', effect: 'grip', effectText: 'Your third blow in a row stuns, the big ones too.', pic: 'string_mittens' },
  { id: 'duchess_boots', slot: 'boots', name: "Duchess's Rain Boots", flavour: 'There are two more of these somewhere. She sat down in them.', effect: 'dryFeet', effectText: 'Nothing slows you. Water and hands only hurry you on.', pic: 'leaking_boots' },
  { id: 'last_boots', slot: 'boots', name: "Jory Last's Running Boots", flavour: 'With growing room in the toes. They were for later.', effect: 'goodRun', effectText: 'The further you have run, the harder your next blow lands.', pic: 'carrier_boots' },
  { id: 'candless_pin', slot: 'brooch', name: "Rue Candless's Kettle Pin", flavour: 'It has steamed. The whole lane knew when it was four o\'clock.', effect: 'kettle', effectText: 'Badly hurt, you mend by yourself, up to a third.', pic: 'jam_pin' },
  { id: 'hythe_pin', slot: 'brooch', name: "Winnow Hythe's Bit of String", flavour: 'Saved for years. It turns out it was for this.', effect: 'saveString', effectText: 'Every lamp you light makes you hit harder for the night.', pic: 'thistle_pin' },

  { id: 'plum_hook', slot: 'snuffer', name: "Walter Plum's Ham Hook", flavour: 'It came with the ham. He had it longer.', effect: 'longReach', effectText: 'Reap reaches a good deal further.', for: 'mourner', pic: 'daisy_hook' },
  { id: 'attley_lamp', slot: 'lantern', name: "Fern Attley's Reading Lamp", flavour: 'She read walking home. They moved the pump for her.', effect: 'carried', effectText: 'Vigil comes along beside you, and burns hotter.', for: 'mourner', pic: 'shaded_lamp' },
  { id: 'ostrey_bell', slot: 'snuffer', name: "Ham Ostrey's Birthday Bell", flavour: 'Fire, flood and his birthday. Once it was all three.', effect: 'twoHums', effectText: 'Toll leaves two hums at a time, and hits harder.', for: 'ringer', pic: 'crier_bell' },
  { id: 'sparrow_boots', slot: 'boots', name: "Tully Sparrow's Pie Boots", flavour: 'There is gravy on the left one. He would not hear of it.', effect: 'ringHome', effectText: 'Backstroke rings where you land.', for: 'ringer', pic: 'second_boots' },
  { id: 'barrow_spade', slot: 'snuffer', name: "Cole Barrow's Wide Spade", flavour: 'He said nobody likes a sheet tucked in too tight.', effect: 'overShoulder', effectText: 'Spadeful goes over your shoulder as well.', for: 'sexton', pic: 'peat_spade' },
  { id: 'fipps_gloves', slot: 'gloves', name: "Marten Fipps's Letter Gloves", flavour: 'They spelled him wrong all his life. He cut the stone.', effect: 'restful', effectText: 'Whoever goes out in a grave of yours mends you.', for: 'sexton', pic: 'hedger_gloves' },
  { id: 'thrupp_key', slot: 'snuffer', name: "Brother Thrupp's Hive Key", flavour: 'He told them everything. They told nobody.', effect: 'callHome', effectText: 'Your third knock is heard in every hive.', for: 'teller', pic: 'church_key' },
  { id: 'edric_hood', slot: 'hood', name: "Brother Edric's Sticky Hood", flavour: 'The honey was in the lectern. The rest was in here.', effect: 'smokedHoney', effectText: 'Honey smokes, so nobody gets out of it.', for: 'teller', pic: 'bee_veil' },
  { id: 'dapper_staff', slot: 'snuffer', name: "Hew Dapper's Walking Staff", flavour: 'Remembered for the hat. The staff was just as good.', effect: 'firstName', effectText: 'Whoever you knock is hurt more by everybody.', for: 'bidder', pic: 'ribbon_staff' },
  { id: 'loom_pin', slot: 'brooch', name: "Petra Loom's Hen Pin", flavour: 'Nine hens, named after nine sisters. All at once, always.', effect: 'crowdIn', effectText: 'Whoever you ask comes in hard, and knocks over who is near.', for: 'bidder', pic: 'pewter_hen' },
];

/** Things that were one person's. The first of each is a lantern, so that anybody can carry it. */
export const BELONGINGS: readonly ItemBase[] = [
  { id: 'voss_lantern', slot: 'lantern', of: 'voss', name: "Hanne Voss's Night Lantern", flavour: 'It hung by her door, trimmed and full, every night there was.', pic: 'byre_lantern' },
  { id: 'voss_apron', slot: 'shroud', of: 'voss', name: "Hanne Voss's Clean Apron", flavour: 'She brought two. It was never the first one you saw.', pic: 'funeral_best' },
  { id: 'voss_gloves', slot: 'gloves', of: 'voss', name: "Hanne Voss's Warm Gloves", flavour: 'She kept them on until the last moment, to be kind.', pic: 'market_mitts' },
  { id: 'voss_ring', slot: 'ring', of: 'voss', name: "Hanne Voss's Ring on a Cord", flavour: 'Worn round the neck. Her hands were needed.', pic: 'string_ring' },

  { id: 'wroe_lantern', slot: 'lantern', of: 'wroe', name: "Enoch Wroe's Reading Lantern", flavour: 'He read the headlines by it, and then what he thought.', pic: 'poacher_lantern' },
  { id: 'wroe_boots', slot: 'boots', of: 'wroe', name: "Enoch Wroe's Round Boots", flavour: 'Four miles with the news. He never opened it on the way.', pic: 'handed_boots' },
  { id: 'wroe_cap', slot: 'hood', of: 'wroe', name: "Enoch Wroe's Cap", flavour: 'He took it off for the deaths, and for the prices.', pic: 'haymaking_hood' },
  { id: 'wroe_pin', slot: 'brooch', of: 'wroe', name: "Enoch Wroe's Spectacle Pin", flavour: 'He could see perfectly well. They made it official.', pic: 'glass_curl' },

  { id: 'slate_lantern', slot: 'lantern', of: 'slate', name: "Una Slate's Shed Lantern", flavour: 'She sorted beans by it, Tuesday. There were a lot of beans.', pic: 'mended_lantern' },
  { id: 'slate_gloves', slot: 'gloves', of: 'slate', name: "Una Slate's Garden Gloves", flavour: 'His. She did not see why they should stop.', pic: 'farrier_gloves' },
  { id: 'slate_clogs', slot: 'boots', of: 'slate', name: "Una Slate's Clogs", flavour: 'They stood by the back door with his, the right way round.', pic: 'yard_clogs' },
  { id: 'slate_shawl', slot: 'shroud', of: 'slate', name: "Una Slate's Monday Shawl", flavour: 'Black. She hung it on the bean poles after, for the birds.', pic: 'patched_shroud' },

  { id: 'thorpe_lamp', slot: 'lantern', of: 'thorpe', name: "Addy Thorpe's Stove Lamp", flavour: 'It had a pot on it from October until May.', pic: 'ninepenny_lamp' },
  { id: 'thorpe_gloves', slot: 'gloves', of: 'thorpe', name: "Addy Thorpe's Oven Gloves", flavour: 'One was for the oven. The other was for your chin.', pic: 'odd_gloves' },
  { id: 'thorpe_cap', slot: 'hood', of: 'thorpe', name: "Addy Thorpe's Kitchen Cap", flavour: 'You could tell what was for supper by it.', pic: 'rain_hood' },
  { id: 'thorpe_spoon', slot: 'brooch', of: 'thorpe', name: "Addy Thorpe's Tasting Spoon", flavour: 'She blew on it first. Then you could have it.', pic: 'plough_medal' },

  { id: 'tasker_lamp', slot: 'lantern', of: 'tasker', name: "Old Fen Tasker's Early Lamp", flavour: 'In bed by eight at thirty. He liked the mornings.', pic: 'window_lamp' },
  { id: 'tasker_cardigan', slot: 'shroud', of: 'tasker', name: "Old Fen Tasker's Cardigan", flavour: 'He grew into it, in the end. Everybody was pleased.', pic: 'toast_habit' },
  { id: 'tasker_slippers', slot: 'boots', of: 'tasker', name: "Old Fen Tasker's Slippers", flavour: 'He had them on at his own wedding.', pic: 'dancing_shoes' },
  { id: 'tasker_ring', slot: 'ring', of: 'tasker', name: "Old Fen Tasker's Thumb Ring", flavour: 'He turned it while he thought. There was no hurry.', pic: 'thimble_ring' },

  { id: 'pellow_lamp', slot: 'lantern', of: 'pellow', name: "Ivy Pellow's Front-Room Lamp", flavour: 'For company. It has never been lit.', pic: 'shaded_lamp' },
  { id: 'pellow_ring', slot: 'ring', of: 'pellow', name: "Ivy Pellow's Good Ring", flavour: 'Kept in the box. The box was the everyday one.', pic: 'curtain_ring' },
  { id: 'pellow_gloves', slot: 'gloves', of: 'pellow', name: "Ivy Pellow's White Gloves", flavour: 'For handling the plates, if it ever came to that.', pic: 'church_gloves' },
  { id: 'pellow_brooch', slot: 'brooch', of: 'pellow', name: "Ivy Pellow's Best Brooch", flavour: 'She was going to wear it. She was waiting for a nice day.', pic: 'coat_button' },
];

/** whose: "Hanne Voss's things". two, three, four: what so many of them do. */
export interface SetText { readonly whose: string; readonly under: string; readonly two: string; readonly three: string; readonly four: string }
export const SET_TEXT: Readonly<Record<SetId, SetText>> = {
  voss: { whose: "Hanne Voss's things", under: 'midwife, who was first to meet most of these', two: 'Chrism heals a good deal more, and 30 more health.', three: 'Drinking Chrism throws everybody back and stuns them.', four: 'And half as hard again.' },
  wroe: { whose: "Enoch Wroe's things", under: 'who read the news to a man who could read', two: 'You walk 8% faster.', three: 'After a step you run much faster for two seconds.', four: 'And half as fast again.' },
  slate: { whose: "Una Slate's things", under: 'who buried him Monday and planted beans Tuesday', two: 'You take 8% less from every blow.', three: 'Whoever hits you from near is thrown off, burning.', four: 'And half as hard again.' },
  thorpe: { whose: "Addy Thorpe's things", under: "who blew on everybody's soup", two: 'Fire hurts them 20% more.', three: 'Every tenth you finish, the oven door opens round you.', four: 'And half as hot again.' },
  tasker: { whose: "Old Fen Tasker's things", under: 'who was Old Fen at thirty', two: 'Skills are ready 10% sooner.', three: 'Every ten seconds a skill costs you no Flame.', four: 'And half as often again.' },
  pellow: { whose: "Ivy Pellow's things", under: 'whose good plates were never used', two: '8% more of your blows land double.', three: 'A blow that lands double lands on somebody else too.', four: 'And half as hard again.' },
};
/** On the sheet and where one is found. `#` is a number. */
export const FINDS_UI = { beloved: 'Beloved', remembers: 'It remembers # so far', worn: '# of 4 worn' } as const;
