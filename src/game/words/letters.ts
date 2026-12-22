/**
 * Twelve letters that were never sent, or never came, in the order they are found (`letters` in the register's counts says how many).
 * They go from the July before it happened to the morning after, and the last is from the Late House. Together they tell how the two
 * went up the hill and asked. 25 to 45 words each, by different hands. House rules are in docs/LORE.md; no imports.
 */
export interface Letter {
  readonly id: string;
  /** Whose hand it is in, for the page: each is set a little differently. */
  readonly hand: 'nan' | 'school' | 'levin' | 'osmer' | 'hester' | 'harvey' | 'pask' | 'cissy' | 'ida';
  readonly to: string; readonly text: string; readonly from: string;
}
export const LETTERS: readonly Letter[] = [
  { id: 'sister', hand: 'nan', to: 'Dear Lou,', from: 'Nan', text: 'He says nine days to the harvest and I say six. He has bought himself another whetstone. I have a cough but it is only the dust. Come when it is in and he is fit to be spoken to. The bed is aired.' },
  { id: 'school', hand: 'school', to: 'Mrs Quill,', from: 'E. Allbright, Miss', text: 'Wat came at ten, wet to the knees, with an eel for my stove. He has explained it to me and I have given up. He reads very nicely. Could he be sent round by the road?' },
  { id: 'home', hand: 'levin', to: 'Dear all at home,', from: 'Levin', text: 'Not much news. The abbot\'s girl has the cough that is going about, so there are no bells, and we get up by guess. He carries her up to bed himself and she counts the stairs for him. Did you mend the roof?' },
  { id: 'carrier', hand: 'osmer', to: 'To the carrier.', from: 'Osmer', text: 'Take this over the hill tonight. I want somebody to sit, somebody to ring, somebody to dig, somebody for the bees and somebody for the doors. It is for one night. Pay what they ask. If they want to know who it is for, say' },
  { id: 'inquiry', hand: 'hester', to: 'Mr Tull,', from: 'H. Quill', text: 'They say the abbot\'s girl has a candle that has been burning since Michaelmas. Wat\'s has about an hour in it. I keep a bowl over it. I was sorry about Nan. How much is left of hers?' },
  { id: 'fingers', hand: 'harvey', to: 'Mrs Quill,', from: 'H. Tull', text: 'Two fingers. I have been putting it out at night to save it, which I know you are not to. I have the cart on Thursday if you were thinking of going up there. We would not have to talk.' },
  { id: 'sidedoor', hand: 'osmer', to: 'To you both.', from: 'O.', text: 'Use the side door, after the brothers have gone down. Bring what you have left of them, and keep it out of the wind. It is not difficult. It takes more wax than you would think. Do not ask me where I get it.' },
  { id: 'pastry', hand: 'pask', to: 'Wendel,', from: 'Pask', text: 'I took bread in to them at two. There was a miller, a farmer, and him. Nobody had touched the soup. He was showing them with his hands, like somebody teaching pastry. The east row is four short. Do we say something?' },
  { id: 'held', hand: 'hester', to: 'Mr Tull,', from: 'H. Q.', text: 'It held all night. Did yours? The baker\'s wife had a story about Wat, and I went to say how he looked, laughing, and could not think. I expect I am tired. I have shut the top gate, only for now.' },
  { id: 'monday', hand: 'harvey', to: 'Mrs Quill,', from: 'H. Tull', text: 'Yours of Monday. It holds. There is one row still to do. You knew Nan. What would she have said to a man who was going out of the door? I had my back to her. I thought it would come to me.' },
  { id: 'shawls', hand: 'cissy', to: 'Dear Joan,', from: 'Cissy', text: 'All well here. Very well. I cannot think when we last had a funeral. There are two shawls on my peg and I have only the one neck. Is it yours? It is a good one. It smells of somebody. Do write.' },
  { id: 'door', hand: 'ida', to: 'To whoever minds the door.', from: 'The Late House', text: 'You have somebody of ours, who went to you for the one night. I expect it has run on. There is no hurry. Would you say that the fire is in, and that our door sticks, and to lift it a bit.' },
];
/** The leaf in the register. `#`: how many so far. */
export const LETTERS_UI = { name: 'Letters', under: 'Never sent, or never came.', some: '# of 12 found', none: 'You find them lying about, where somebody put them down.' } as const;
