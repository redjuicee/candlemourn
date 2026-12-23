/** The words of the finds (docs/NIGHTS.md, 7), by the ids of game/data/finds.ts. Most of these people are in FINISHED too. text.ts puts the lists together. */
import { KEEPS } from './notice.ts';
import type { SetId } from '../data/finds.ts';
import type { CherishedItem, ItemBase } from '../text.ts';

export const FOUND: readonly CherishedItem[] = [
  { id: 'pym_apron', slot: 'shroud', name: "Dorcas Pym's Washday Apron", flavour: 'Asked no questions. Wrung things out hard.', effect: 'washday', effectText: 'Hit you, and everybody near is thrown back. Then it has to dry.' },
  { id: 'holloway_blanket', slot: 'shroud', name: "Piers Holloway's Chair Blanket", flavour: 'It faced the road with him, in all weathers.', effect: 'stoodStill', effectText: 'Stand still, and you are much harder to hurt.' },
  { id: 'skerry_lamp', slot: 'lantern', name: "Maud Skerry's Gate Lamp", flavour: 'She lit it for the cart, and then for the dust.', effect: 'atTheDoor', effectText: 'Whoever wakes in your light stands and blinks a moment.' },
  { id: 'turley_lamp', slot: 'lantern', name: "Hob Turley's Cart Lamp", flavour: 'Filled to the top. You heard the cart first anyway.', effect: 'brimful', effectText: 'With your Flame nearly full, every blow sets them alight.' },
  { id: 'quick_ring', slot: 'ring', name: "Nessa Quick's Ring", flavour: 'She had heard the joke. She let you finish, every time.', effect: 'insist', effectText: 'Each blow on the same one hits harder than the last.' },
  { id: 'grange_ring', slot: 'ring', name: "Ottilie Grange's Draughts Ring", flavour: 'She let the abbot have his turn. Then she had hers.', effect: 'turnAbout', effectText: 'After a skill, your next plain blow hits much harder.' },
  { id: 'dale_cap', slot: 'hood', name: "Emmot Dale's Goat Cap", flavour: 'The goat wore it home. It had won, after all.', effect: 'goodMiss', effectText: 'Step through a blow, and you get Flame and the step back.' },
  { id: 'cobb_hood', slot: 'hood', name: "Mercy Cobb's Whisper Hood", flavour: 'Somebody asked her to put it up. She told everybody who.', effect: 'unawares', effectText: 'Whoever has not noticed you yet is hurt twice as much.' },
  { id: 'dray_gloves', slot: 'gloves', name: "Sukey Dray's Wedding Gloves", flavour: 'Everybody got an arm to lean on, and a wet shoulder.', effect: 'fallsOn', effectText: 'Whoever you finish falls on the next one, and hurts them.' },
  { id: 'thornley_mitts', slot: 'gloves', name: "Ebb Thornley's Mittens", flavour: 'On a string, so that somebody else could put them on him.', effect: 'grip', effectText: 'Your third blow in a row stuns, the big ones too.' },
  { id: 'duchess_boots', slot: 'boots', name: "Duchess's Rain Boots", flavour: 'There are two more of these somewhere. She sat down in them.', effect: 'dryFeet', effectText: 'Nothing slows you. Water and hands only hurry you on.' },
  { id: 'last_boots', slot: 'boots', name: "Jory Last's Running Boots", flavour: 'With growing room in the toes. They were for later.', effect: 'goodRun', effectText: 'The further you have run, the harder your next blow lands.' },
  { id: 'candless_pin', slot: 'brooch', name: "Rue Candless's Kettle Pin", flavour: 'It has steamed. The whole lane knew when it was four o\'clock.', effect: 'kettle', effectText: 'Badly hurt, you mend by yourself, up to a third.' },
  { id: 'hythe_pin', slot: 'brooch', name: "Winnow Hythe's Bit of String", flavour: 'Saved for years. It turns out it was for this.', effect: 'saveString', effectText: 'Every lamp you light makes you hit harder for the night.' },

  { id: 'plum_hook', slot: 'snuffer', name: "Walter Plum's Ham Hook", flavour: 'It came with the ham. He had it longer.', effect: 'longReach', effectText: 'Reap reaches a good deal further.', for: 'mourner' },
  { id: 'attley_lamp', slot: 'lantern', name: "Fern Attley's Reading Lamp", flavour: 'She read walking home. They moved the pump for her.', effect: 'carried', effectText: 'Vigil comes along beside you, and burns hotter.', for: 'mourner' },
  { id: 'ostrey_bell', slot: 'snuffer', name: "Ham Ostrey's Birthday Bell", flavour: 'Fire, flood and his birthday. Once it was all three.', effect: 'twoHums', effectText: 'Toll leaves two hums at a time, and hits harder.', for: 'ringer' },
  { id: 'sparrow_boots', slot: 'boots', name: "Tully Sparrow's Pie Boots", flavour: 'There is gravy on the left one. He would not hear of it.', effect: 'ringHome', effectText: 'Backstroke rings where you land.', for: 'ringer' },
  { id: 'barrow_spade', slot: 'snuffer', name: "Cole Barrow's Wide Spade", flavour: 'He said nobody likes a sheet tucked in too tight.', effect: 'overShoulder', effectText: 'Spadeful goes over your shoulder as well.', for: 'sexton' },
  { id: 'fipps_gloves', slot: 'gloves', name: "Marten Fipps's Letter Gloves", flavour: 'They spelled him wrong all his life. He cut the stone.', effect: 'restful', effectText: 'Whoever goes out in a grave of yours mends you.', for: 'sexton' },
  { id: 'thrupp_key', slot: 'snuffer', name: "Brother Thrupp's Hive Key", flavour: 'He told them everything. They told nobody.', effect: 'callHome', effectText: 'Your third knock is heard in every hive.', for: 'teller' },
  { id: 'edric_hood', slot: 'hood', name: "Brother Edric's Sticky Hood", flavour: 'The honey was in the lectern. The rest was in here.', effect: 'smokedHoney', effectText: 'Honey smokes, so nobody gets out of it.', for: 'teller' },
  { id: 'dapper_staff', slot: 'snuffer', name: "Hew Dapper's Walking Staff", flavour: 'Remembered for the hat. The staff was just as good.', effect: 'firstName', effectText: 'Whoever you knock is hurt more by everybody.', for: 'bidder' },
  { id: 'loom_pin', slot: 'brooch', name: "Petra Loom's Hen Pin", flavour: 'Nine hens, named after nine sisters. All at once, always.', effect: 'crowdIn', effectText: 'Whoever you ask comes in hard, and knocks over who is near.', for: 'bidder' },

  // From the Ferry School.
  { id: 'allbright_bell', slot: 'brooch', name: "Miss Allbright's Bell Brooch", flavour: 'For the end of play. She never had to ring it twice.', effect: 'sitDown', effectText: 'Finish a big one, and everybody near sits down a moment.' },
  { id: 'farthing_ring', slot: 'ring', name: "Farthing's Name Tag", flavour: 'It says who to take him back to. He was always there already.', effect: 'bringsBack', effectText: 'Finish somebody far off, and a little health comes back.' },

  // Given for a small job, and for nothing else (data/jobgifts.ts).
  { id: 'marsh_apron', slot: 'shroud', name: "Dilly Marsh's Picking Apron", flavour: 'Two deep pockets. One was for the ones she had dropped.', effect: 'windfall', effectText: 'Every eighth one you finish leaves you an apple. It does you good.', pic: 'patched_shroud' },
  { id: 'keeper_gloves', slot: 'gloves', name: "The Toll-keeper's Gloves", flavour: 'He was never told that he could go home.', effect: 'holdsFast', effectText: 'Keep to one spot, and you hit harder with every second there.', pic: 'farrier_gloves' },
  { id: 'rudd_wedge', slot: 'brooch', name: "Barnabas Rudd's Wedge", flavour: 'He knew where to put it. The stone did the rest.', effect: 'wedge', effectText: 'Now and then your third blow in a row brings a stone down on them.', pic: 'plough_medal' },
  { id: 'ferrier_boots', slot: 'boots', name: "Noll Ferrier's Sea Boots", flavour: 'Dry to the thigh. He went in to the waist, for a dog.', effect: 'letOut', effectText: 'Your great skill goes out like a tide, and takes everybody near along.', pic: 'leaking_boots' },

  // Left by those somebody at home had asked for, and by nobody else (data/askedgifts.ts).
  { id: 'winnie_gloves', slot: 'gloves', name: "Winnie Aldous's Other Glove", flavour: 'It was in her pocket. It usually was.', effect: 'backForIt', effectText: 'After a skill you hit harder. A good miss gives you the step back.', pic: 'odd_gloves' },
  { id: 'crispin_hood', slot: 'hood', name: "Brother Crispin's Night Hood", flavour: 'He could find every bed in the dark, and did.', effect: 'lightsOut', effectText: 'The darker your lantern, the harder you hit and the less they notice.', pic: 'knitted_cap' },
  { id: 'miriam_button', slot: 'brooch', name: "Miriam Stott's Card of Buttons", flavour: 'All found. None of them hers.', effect: 'givenBack', effectText: 'What a blow takes from you, your next one gives back, twice over.', pic: 'coat_button' },
  { id: 'edwin_boots', slot: 'boots', name: "Edwin Farrow's Good Boots", flavour: 'He never took them off, because he was not stopping.', effect: 'lookedIn', effectText: 'You run on after a step, and a blow at the end of it lands harder.', pic: 'handed_boots' },
  { id: 'peg_ring', slot: 'ring', name: "Peg Rushton's Net Ring", flavour: 'She could throw a whole landing with it, and count the boots.', effect: 'oneThrow', effectText: 'Your third blow holds them. Whoever you finish falls on another.', pic: 'string_ring' },
  { id: 'silas_lantern', slot: 'lantern', name: "Silas Marl's Back Lamp", flavour: 'He hung it behind him, so that you could see him there.', effect: 'roundTheBack', effectText: 'Whoever has their back to you is hurt much more.', pic: 'poacher_lantern' },
  { id: 'ada_shroud', slot: 'shroud', name: "Ada Winslow's Sunday Dress", flavour: 'It had been out in all weathers, and to church.', effect: 'sundayHat', effectText: 'Stand still and less gets through. What does throws them all back.', pic: 'funeral_best' },
  { id: 'gabriel_coat', slot: 'shroud', name: "Gabriel Stone's Wide Coat", flavour: 'There was always room in it for one more.', effect: 'wideCoat', effectText: 'The more of them stand close to you, the less each blow takes.', pic: 'sheep_cloak' },
  { id: 'luke_brooch', slot: 'brooch', name: "Luke Ferriby's Lucky Penny", flavour: 'He gave back all but the one. He asked first.', effect: 'wonTheBet', effectText: 'Some of those you finish leave an apple. Some open the oven door.', pic: 'thistle_pin' },
  { id: 'constance_whistle', slot: 'ring', name: "Constance Pike's Yard Ring", flavour: 'Two taps on the glass meant that the sun was out.', effect: 'sunsOut', effectText: 'Whoever notices you stands a moment. When a big one goes, all sit.', pic: 'bell_ring' },
  { id: 'toby_hood', slot: 'hood', name: "Toby Merrit's Party Hat", flavour: 'It has not moved since.', effect: 'statues', effectText: 'Keep to one spot to hit harder. Badly hurt, you slowly mend.', pic: 'haymaking_hood' },
  { id: 'grace_lantern', slot: 'lantern', name: "Grace Hallam's Desk Lamp", flavour: 'It stood on the drawer. The drawer was never locked.', effect: 'untilFriday', effectText: 'Every lit lamp makes you hit harder. A full lantern burns them.', pic: 'shaded_lamp' },
  { id: 'eunice_boots', slot: 'boots', name: "Eunice Hobb's Lane Boots", flavour: 'Resoled eleven times. Everybody she walked home paid for one.', effect: 'seenHome', effectText: 'Nothing slows you. Finish somebody far off, and you mend a little.', pic: 'carrier_boots' },
  { id: 'jonas_gloves', slot: 'gloves', name: "Jonas Tapley's Match Gloves", flavour: 'Every finger is burnt. He never could count and light.', effect: 'bitLate', effectText: 'Hit one again and it hurts more. Unawares, it hurts twice as much.', pic: 'market_mitts' },
  { id: 'binns_coat', slot: 'shroud', name: "Goliath Binns's Buttoned Coat", flavour: 'It has never once hung on the back of a chair.', effect: 'buttonedUp', effectText: 'Who hits you close by is thrown off, burning. Badly hurt, you mend.', pic: 'toast_habit' },
  // From the six, each to whoever has been out with them ten times (docs/COMPANY.md).
  { id: 'from_mourner', slot: 'lantern', name: "The Mourner's Window Lamp", flavour: 'It has been lit every night for somebody. Now it is you.', effect: 'leftOn', effectText: 'Your great skill throws everybody back. Badly hurt, you mend.', pic: 'window_lamp' },
  { id: 'from_ringer', slot: 'gloves', name: "The Ringer's Rope Gloves", flavour: 'Worn through at one finger. That one keeps count.', effect: 'bothHands', effectText: 'Hit one again and it hurts more. The third blow brings a stone.', pic: 'string_mittens' },
  { id: 'from_sexton', slot: 'boots', name: "The Sexton's Good Boots", flavour: 'Blacked for funerals, and kept at the back of all of them.', effect: 'goodSoil', effectText: 'Nothing slows you. Keep to one spot, and you hit harder.', pic: 'second_boots' },
  { id: 'from_teller', slot: 'hood', name: "The Teller's Second Hat", flavour: 'There is one bee in it. It says it is not lost.', effect: 'theyKnowIt', effectText: 'Whoever wakes near you stands a moment. Unawares, it hurts double.', pic: 'bee_veil' },
  { id: 'from_bidder', slot: 'brooch', name: "The Bidder's Crape Pin", flavour: 'Worn at every door in the parish, and at yours.', effect: 'doCome', effectText: 'Hit, you throw them back. A step through a blow comes back too.', pic: 'glass_curl' },
  { id: 'from_eater', slot: 'ring', name: "The Sin-Eater's Napkin Ring", flavour: 'It means there is a place laid, and whose.', effect: 'yourPlace', effectText: 'The finished leave you apples. What hurt you goes on your next blow.', pic: 'soap_ring' },

  // Two for each class that turn a skill into something else (docs/NIGHTS.md, 7).
  { id: 'harbin_glove', slot: 'gloves', name: "Nell Harbin's Throwing Glove", flavour: 'Thirty years, one ball and one wall. It always came back.', effect: 'comesHome', effectText: 'Cinder Lance comes home to you, hitting twice. One at a time.', for: 'mourner' },
  { id: 'pruett_cushion', slot: 'brooch', name: "Agnes Pruett's Pincushion", flavour: 'She wore it on her chest. Every pin went in there first.', effect: 'ownHand', effectText: 'Snuff costs health, not Flame. Finish somebody, and it comes back.', for: 'mourner' },
  { id: 'merrin_ring', slot: 'ring', name: "Olive Merrin's Choir Ring", flavour: 'She held the last note until somebody sat down.', effect: 'holdIt', effectText: 'Hold Peal, and it goes farther and harder. Let go at once, it is weak.', for: 'ringer' },
  { id: 'gill_doorbell', slot: 'brooch', name: "Perpetua Gill's Doorbell", flavour: 'It rang in the kitchen, and everybody got up.', effect: 'ringOut', effectText: 'Whoever goes out humming rings for you. Your own Peal is weaker.', for: 'ringer' },
  { id: 'tott_lamp', slot: 'lantern', name: "Simeon Tott's Pit Lamp", flavour: 'He never dug one alone. Somebody was always just passing.', effect: 'ownAccord', effectText: 'Every fifth you finish leaves an open grave. Your own shut sooner.', for: 'sexton' },
  { id: 'flint_cap', slot: 'hood', name: "Rhoda Flint's Quarry Cap", flavour: 'She counted down out loud, for the birds.', effect: 'allUp', effectText: 'Ask for the Headstone twice, and it goes off at once, much harder.', for: 'sexton' },
  { id: 'mabb_gloves', slot: 'gloves', name: "Clover Mabb's Round Gloves", flavour: 'One bee did the whole lane for her. It knew the way.', effect: 'oneBee', effectText: 'You send one bee, never three. It stings four of them in turn.', for: 'teller' },
  { id: 'lamb_coat', slot: 'shroud', name: "Ivo Lamb's Garden Coat", flavour: 'He moved house twice. The hive did not.', effect: 'oldHive', effectText: 'Your one Skep stays put. Whoever goes out near it makes it stronger.', for: 'teller' },
  { id: 'brand_boots', slot: 'boots', name: "Dilys Brand's Second Boots", flavour: 'She saw them all home. Then she went back for the rest.', effect: 'standsUp', effectText: 'Every fourth you finish comes along a while. Fewer of your own stay.', for: 'bidder' },
  { id: 'holt_glove', slot: 'gloves', name: "Cyrus Holt's Skittle Glove", flavour: 'He never bent down for the ball. He waited.', effect: 'throwStaff', effectText: 'Your third knock throws the staff, there and back. Wait for it.', for: 'bidder' },
  { id: 'loy_ring', slot: 'ring', name: "Bertram Loy's Ladle Ring", flavour: 'Say when, he said. Nobody ever had.', effect: 'heldOut', effectText: 'Hold Second Helping out, and eat more. It costs Flame, standing still.', for: 'eater' },
  { id: 'elwes_cap', slot: 'hood', name: "Tabitha Elwes's Bread Cap", flavour: 'She always said that she had eaten already.', effect: 'ownCrust', effectText: 'Crust costs health, not Flame. Finish somebody, and it comes back.', for: 'eater' },
  // Whatever was still in the hand after the Night of the Notice, by whose night it was (NOTICE_GIFTS). Their names and lines are with its other words.
  { id: 'notice_stub', slot: 'lantern', name: KEEPS[0]!.name, flavour: KEEPS[0]!.line, effect: 'stubLeft', effectText: 'A full lantern sets them alight. Badly hurt, you slowly mend.', pic: 'ninepenny_lamp' },
  { id: 'notice_rope', slot: 'ring', name: KEEPS[1]!.name, flavour: KEEPS[1]!.line, effect: 'yardOfRope', effectText: 'Your third blow in a row stuns. Hit one again and it hurts more.', pic: 'bell_ring' },
  { id: 'notice_earth', slot: 'shroud', name: KEEPS[2]!.name, flavour: KEEPS[2]!.line, effect: 'goodEarth', effectText: 'Keep to one spot: you hit harder, and less gets through to you.', pic: 'patched_shroud' },
  { id: 'notice_bee', slot: 'gloves', name: KEEPS[3]!.name, flavour: KEEPS[3]!.line, effect: 'beeStayed', effectText: 'Finish somebody far off, and you mend. After a skill you hit harder.', pic: 'hedger_gloves' },
  { id: 'notice_list', slot: 'brooch', name: KEEPS[4]!.name, flavour: KEEPS[4]!.line, effect: 'sixNames', effectText: 'A step through a blow comes back. After a skill you hit harder.', pic: 'jam_pin' },
  { id: 'notice_crust', slot: 'brooch', name: KEEPS[5]!.name, flavour: KEEPS[5]!.line, effect: 'halfACrust', effectText: 'Some you finish leave an apple. Badly hurt, you mend by yourself.', pic: 'pewter_hen' },
];

/** Things that were one person's. The first of each is a lantern, so that anybody can carry it. */
export const BELONGINGS: readonly ItemBase[] = [
  { id: 'voss_lantern', slot: 'lantern', of: 'voss', name: "Hanne Voss's Night Lantern", flavour: 'It hung by her door, trimmed and full, every night there was.' },
  { id: 'voss_apron', slot: 'shroud', of: 'voss', name: "Hanne Voss's Clean Apron", flavour: 'She brought two. It was never the first one you saw.' },
  { id: 'voss_gloves', slot: 'gloves', of: 'voss', name: "Hanne Voss's Warm Gloves", flavour: 'She kept them on until the last moment, to be kind.' },
  { id: 'voss_ring', slot: 'ring', of: 'voss', name: "Hanne Voss's Ring on a Cord", flavour: 'Worn round the neck. Her hands were needed.' },

  { id: 'wroe_lantern', slot: 'lantern', of: 'wroe', name: "Enoch Wroe's Reading Lantern", flavour: 'He read the headlines by it, and then what he thought.' },
  { id: 'wroe_boots', slot: 'boots', of: 'wroe', name: "Enoch Wroe's Round Boots", flavour: 'Four miles with the news. He never opened it on the way.' },
  { id: 'wroe_cap', slot: 'hood', of: 'wroe', name: "Enoch Wroe's Cap", flavour: 'He took it off for the deaths, and for the prices.' },
  { id: 'wroe_pin', slot: 'brooch', of: 'wroe', name: "Enoch Wroe's Spectacle Pin", flavour: 'He could see perfectly well. They made it official.' },

  { id: 'slate_lantern', slot: 'lantern', of: 'slate', name: "Una Slate's Shed Lantern", flavour: 'She sorted beans by it, Tuesday. There were a lot of beans.' },
  { id: 'slate_gloves', slot: 'gloves', of: 'slate', name: "Una Slate's Garden Gloves", flavour: 'His. She did not see why they should stop.' },
  { id: 'slate_clogs', slot: 'boots', of: 'slate', name: "Una Slate's Clogs", flavour: 'They stood by the back door with his, the right way round.' },
  { id: 'slate_shawl', slot: 'shroud', of: 'slate', name: "Una Slate's Monday Shawl", flavour: 'Black. She hung it on the bean poles after, for the birds.' },

  { id: 'thorpe_lamp', slot: 'lantern', of: 'thorpe', name: "Addy Thorpe's Stove Lamp", flavour: 'It had a pot on it from October until May.' },
  { id: 'thorpe_gloves', slot: 'gloves', of: 'thorpe', name: "Addy Thorpe's Oven Gloves", flavour: 'One was for the oven. The other was for your chin.' },
  { id: 'thorpe_cap', slot: 'hood', of: 'thorpe', name: "Addy Thorpe's Kitchen Cap", flavour: 'You could tell what was for supper by it.' },
  { id: 'thorpe_spoon', slot: 'brooch', of: 'thorpe', name: "Addy Thorpe's Tasting Spoon", flavour: 'She blew on it first. Then you could have it.' },

  { id: 'tasker_lamp', slot: 'lantern', of: 'tasker', name: "Old Fen Tasker's Early Lamp", flavour: 'In bed by eight at thirty. He liked the mornings.' },
  { id: 'tasker_cardigan', slot: 'shroud', of: 'tasker', name: "Old Fen Tasker's Cardigan", flavour: 'He grew into it, in the end. Everybody was pleased.' },
  { id: 'tasker_slippers', slot: 'boots', of: 'tasker', name: "Old Fen Tasker's Slippers", flavour: 'He had them on at his own wedding.' },
  { id: 'tasker_ring', slot: 'ring', of: 'tasker', name: "Old Fen Tasker's Thumb Ring", flavour: 'He turned it while he thought. There was no hurry.' },

  { id: 'pellow_lamp', slot: 'lantern', of: 'pellow', name: "Ivy Pellow's Front-Room Lamp", flavour: 'For company. It has never been lit.' },
  { id: 'pellow_ring', slot: 'ring', of: 'pellow', name: "Ivy Pellow's Good Ring", flavour: 'Kept in the box. The box was the everyday one.' },
  { id: 'pellow_gloves', slot: 'gloves', of: 'pellow', name: "Ivy Pellow's White Gloves", flavour: 'For handling the plates, if it ever came to that.' },
  { id: 'pellow_brooch', slot: 'brooch', of: 'pellow', name: "Ivy Pellow's Best Brooch", flavour: 'She was going to wear it. She was waiting for a nice day.' },

  { id: 'tallis_lamp', slot: 'lantern', of: 'tallis', name: "Sim Tallis's Bow Lamp", flavour: 'Hung low, so that he could see the step, and they could too.' },
  { id: 'tallis_jersey', slot: 'shroud', of: 'tallis', name: "Sim Tallis's Blue Jersey", flavour: 'Knitted by somebody who was quite sure he would get it wet.' },
  { id: 'tallis_cap', slot: 'hood', of: 'tallis', name: "Sim Tallis's Cap", flavour: 'He took it off to nobody, and put it on them if it rained.' },
  { id: 'tallis_gloves', slot: 'gloves', of: 'tallis', name: "Sim Tallis's Rope Gloves", flavour: 'Palms gone. He said that the rope knew him now.' },
  { id: 'tallis_boots', slot: 'boots', of: 'tallis', name: "Sim Tallis's Sea Boots", flavour: 'Bought for the sea. He went over the river in them, and back.' },
  { id: 'tallis_whistle', slot: 'brooch', of: 'tallis', name: "Sim Tallis's Whistle", flavour: 'One blast for the dog. Two, and he had seen you, sit still.' },

  { id: 'lisle_lamp', slot: 'lantern', of: 'lisle', name: "Noah Lisle's Waiting Lamp", flavour: 'So that they would see him first. They were only a little late.' },
  { id: 'lisle_coat', slot: 'shroud', of: 'lisle', name: "Noah Lisle's Long Coat", flavour: 'He had brought it in case it got cold. It got cold.' },
  { id: 'lisle_cap', slot: 'hood', of: 'lisle', name: "Noah Lisle's Cap", flavour: 'There had been a robin on it. He had not liked to move.' },
  { id: 'lisle_ring', slot: 'ring', of: 'lisle', name: "Noah Lisle's Spare Ring", flavour: 'He had the other one ready in his pocket, in its paper.' },

  { id: 'rook_lamp', slot: 'lantern', of: 'rook', name: "Tansy Rook's Basket Lamp", flavour: 'Lit in the hall, blown out in the lane, every time.' },
  { id: 'rook_boots', slot: 'boots', of: 'rook', name: "Tansy Rook's Unlaced Boots", flavour: 'There was going to be time for the laces when she got there.' },
  { id: 'rook_gloves', slot: 'gloves', of: 'rook', name: "Tansy Rook's Half Gloves", flavour: 'She was still putting them on as she left you.' },
  { id: 'rook_pin', slot: 'brooch', of: 'rook', name: "Tansy Rook's Latchkey Pin", flavour: 'Four keys. All of them said that she must come in properly.' },

  { id: 'quay_lamp', slot: 'lantern', of: 'quay', name: "Old Esther Quay's Night Light", flavour: 'It was to last until Friday as well. It did eleven Fridays.' },
  { id: 'quay_jacket', slot: 'shroud', of: 'quay', name: "Old Esther Quay's Bed Jacket", flavour: 'She did the garden in it, to annoy the doctor.' },
  { id: 'quay_cap', slot: 'hood', of: 'quay', name: "Old Esther Quay's Bed Cap", flavour: 'It hung on the bedpost, mostly. She was out.' },
  { id: 'quay_ring', slot: 'ring', of: 'quay', name: "Old Esther Quay's Loose Ring", flavour: 'It turned up in the flour, the bed and the garden. So did she.' },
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
  tallis: { whose: "Sim Tallis's things", under: 'who put them all off dry, and went back to say so', two: 'You get 12% more Flame.', three: 'Your step leaves a wash: whoever is near is thrown and slowed.', four: 'And half as strong again.' },
  lisle: { whose: "Noah Lisle's things", under: 'who said that he would wait here', two: 'You take 6% less from every blow.', three: 'Keep to one spot, and a ring of light grows round you and burns.', four: 'And half as hot again.' },
  rook: { whose: "Tansy Rook's things", under: 'who was only ever passing', two: 'You walk 6% faster.', three: 'Keep running, and you go right through them. It hurts them.', four: 'And half as hard again.' },
  quay: { whose: "Old Esther Quay's things", under: 'who was given until Friday, eleven times', two: '6% more of your blows land double.', three: 'Under half your health you hit harder, the less you have of it. Nearly out, less gets through to you.', four: 'And half as hard again.' },
};
/** What Tobit has heard (game/rumours.ts). ~ is the thing; `where` by AreaId. */
export const RUMOUR_UI = {
  head: 'What he has heard',
  seen: 'Somebody saw ~ #.', where: ['in the abbey', 'at the Weir', 'in the Long Field', 'at the Ferry School', 'on the Round'],
  mine: '"I did not ask who. I never do. It was tonight, or it was a Tuesday."', had: '"You found it. I could have had that in the window by now."',
  found: 'It was where Tobit said',
} as const;
/** On the sheet and where one is found. `#` is a number. */
export const FINDS_UI = { beloved: 'Beloved', remembers: 'It remembers # so far', worn: '# of ~ worn', /** In front of what the thing that is worn now does, which would go. */ gone: 'No longer: ' } as const;
/** The bag as a heap (game/heap.ts): what may go at one press, by Mark, and the thread round what stays. `#` is a number. */
export const HEAP_UI = {
  marks: ['Plain', 'No better than mine', 'Plain and kept'], what: 'What may go',
  sell: ['Sell everything plain', 'Sell what is no better', 'Sell plain and kept'], none: ['Nothing plain in the bag', 'All of it is better', 'Nothing here that may go'],
  again: 'Have that back', againMany: 'Have those # back',
  tie: 'Tie it up', untie: 'Untie it', tied: 'Tied up. It is not for sale.', first: 'There is a thread round that one. Take it off first.',
} as const;
