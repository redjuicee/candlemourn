/** Sixty more of the finished, twenty for each place (docs/LORE.md). text.ts puts them at the end of FINISHED, so that nobody already there changes number. */
import type { Finished } from '../text.ts';

/** Who came and went in the abbey. */
export const MORE_ABBEY: readonly Finished[] = [
  { name: 'Lottie Braid', line: 'who darned for the abbey, and knew each heel', kind: 'tallowed', tie: 'socks' },
  { name: 'Brother Fennick', line: 'who wore his socks out early, to say hello', kind: 'chandler', tie: 'socks' },
  { name: 'Gwen Tarrant', line: 'who left soup at the infirmary, for anybody', kind: 'tallowed', tie: 'soup' },
  { name: 'Crumb', line: 'who was anybody, most days', kind: 'hound', tie: 'soup' },
  { name: 'Davy Pocock', line: 'who scrubbed the long corridor, and skated it', kind: 'tallowed', tie: 'corridor' },
  { name: 'Brother Amyas', line: 'who heard skating, and opened the far door', kind: 'chandler', tie: 'corridor' },

  { name: 'Ursula Tegg', line: 'who kept the lost property, and wore some', kind: 'tallowed' },
  { name: 'Lambert Nye', line: 'who mopped round whoever was praying', kind: 'tallowed' },
  { name: 'Hilda Marchbank', line: 'who brought up the milk, and what was said', kind: 'tallowed' },
  { name: 'Jethro Binns', line: 'who mended the cloister roof from underneath', kind: 'tallowed' },
  { name: 'Edith Swallow', line: 'who lit the stove in the guest room, in case', kind: 'tallowed' },
  { name: 'Cuthbert Lane', line: 'who asked for the seat behind the pillar', kind: 'tallowed' },
  { name: 'Phoebe Garth', line: 'who grew a pear where the sick could see it', kind: 'tallowed' },
  { name: 'Ralph Underhay', line: 'who carved one mouse somewhere in the choir', kind: 'tallowed' },
  { name: 'Parsley', line: 'who went to every service, for the warm floor', kind: 'hound' },
  { name: 'Bishop', line: 'who was let off, on account of the name', kind: 'hound' },
  { name: 'Brother Caspar', line: 'who read aloud at dinner, and did voices', kind: 'chandler' },
  { name: 'Nat Corbel', line: 'who kept a kettle up the belfry, and a chair', kind: 'tollman' },
  { name: 'Lemuel Gale', line: 'who could see his own washing from the belfry', kind: 'tollman' },
  { name: 'Austin Peake', line: 'who let the swifts have the south window', kind: 'tollman' },
];

/** Who lived by the river. What they did on the bank, never how they went. */
export const MORE_WEIR: readonly Finished[] = [
  { name: 'Rosie Penhale', line: 'who threw a loaf over the lock each morning', kind: 'drowned', tie: 'loaf' },
  { name: 'Caleb Stroan', line: 'who caught the loaf, and threw back an egg', kind: 'lockman', tie: 'loaf' },
  { name: 'Jenny Marlowe', line: 'who wrote her name in the mud at the landing', kind: 'drowned', tie: 'mud' },
  { name: 'Sid Marlowe', line: 'who stepped round her name until it rained', kind: 'drowned', tie: 'mud' },
  { name: 'Bella Croft', line: 'who kept a stool in the net loft for Grandad', kind: 'eelwife', tie: 'stool' },
  { name: 'Grandad Croft', line: 'who sat on the stool, and called it helping', kind: 'drowned', tie: 'stool' },
  { name: 'Violet Sturge', line: 'who sent paper boats down to her cousin', kind: 'drowned', tie: 'boats' },
  { name: 'Ronnie Sturge', line: 'who walked up the towpath to bring them back', kind: 'drowned', tie: 'boats' },

  { name: 'Percy Dabb', line: 'who painted boats, and most of the towpath', kind: 'drowned' },
  { name: 'Nora Fairlie', line: 'who read on the towpath, walking, and nodded', kind: 'drowned' },
  { name: 'Arnie Blythe', line: 'who rowed the doctor over, and waited', kind: 'drowned' },
  { name: 'Susan Kemble', line: 'who planted the willow by the second gate', kind: 'drowned' },
  { name: 'Monty Quayle', line: 'who played cards for matches on the barge', kind: 'drowned' },
  { name: 'Dulcie Strand', line: 'who kept dry socks in the wheelhouse to lend', kind: 'drowned' },
  { name: 'Jesse Applin', line: 'who said good night across the river, loudly', kind: 'drowned' },
  { name: 'Fan Mullory', line: 'who called the smokehouse her parlour', kind: 'eelwife' },
  { name: 'Gert Ollis', line: 'who wore her wedding hat to market, with eels', kind: 'eelwife' },
  { name: 'Tess Hanley', line: 'who skinned an eel and never stopped talking', kind: 'eelwife' },
  { name: 'Hugh Paddon', line: 'who kept the lock house door on the latch', kind: 'lockman' },
  { name: 'Stan Whitlow', line: 'who kept carrots on him for the barge horses', kind: 'lockman' },
];

/** Who came up to help with the harvest. */
export const MORE_FIELD: readonly Finished[] = [
  { name: 'Connie Webb', line: 'who hid her brother in the stook, and forgot', kind: 'gleaner', tie: 'stook' },
  { name: 'Freddie Webb', line: 'who was in the stook till supper, quite happy', kind: 'crowman', tie: 'stook' },
  { name: 'Olive Harker', line: 'who put a daisy in the dinner basket', kind: 'gleaner', tie: 'daisy' },
  { name: 'Jack Harker', line: 'who mowed till noon with a daisy in his hat', kind: 'mower', tie: 'daisy' },
  { name: 'Big Meg Harbottle', line: 'who cut straighter than her husband', kind: 'mower', tie: 'row' },
  { name: 'Len Harbottle', line: "who walked people out to see his wife's row", kind: 'mower', tie: 'row' },

  { name: 'Maisie Thorne', line: 'who said the headland was the best bed going', kind: 'gleaner' },
  { name: 'Nellie Cope', line: 'who raced the cart to the barn, and won once', kind: 'gleaner' },
  { name: 'Flo Sparkes', line: 'who cut thirty dinners, and called them all in', kind: 'gleaner' },
  { name: 'Hannah Lidd', line: 'who let the little ones ride home on the top', kind: 'gleaner' },
  { name: 'Bertha Moon', line: 'who swept the barn floor for dancing', kind: 'gleaner' },
  { name: 'Janet Fairweather', line: 'who took her washing in, and it rained', kind: 'gleaner' },
  { name: 'Susie Blackett', line: 'who left the last ear standing, for manners', kind: 'gleaner' },
  { name: 'Lizzie Dunmow', line: 'who lost the same button there every August', kind: 'gleaner' },
  { name: 'Alfie Bunce', line: 'who knew the crows by name, and they him', kind: 'crowman' },
  { name: 'Wally Tibbs', line: 'who sang to the top field, and took requests', kind: 'crowman' },
  { name: 'Archie Foss', line: 'who frightened nobody, and was paid in pears', kind: 'crowman' },
  { name: 'Dorothy Kelk', line: 'who lent the scarecrow her umbrella', kind: 'crowman' },
  { name: 'Harry Stamp', line: 'who left a square of clover for the bees', kind: 'mower' },
  { name: 'Fred Oldacre', line: 'who fell asleep at the headland, mid word', kind: 'mower' },
];

export const FINISHED_MORE: readonly Finished[] = [...MORE_ABBEY, ...MORE_WEIR, ...MORE_FIELD];
