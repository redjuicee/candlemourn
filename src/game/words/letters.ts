/**
 * Two stories of twelve letters each, in the order they are found (`letters` in the register's counts says how many of both).
 * The first twelve were never sent, or never came.
 * They go from the July before it happened to the morning after, and the last is from the Late House. Together they tell how the two
 * went up the hill and asked. The second twelve are Perrin Lowe's, who carried the post and never signed one, and Agnes Thew's, who
 * gave him the answers to deliver. All of those came but the last. 25 to 45 words each. House rules are in docs/LORE.md; no imports.
 */
export interface Letter {
  readonly id: string;
  /** Whose hand it is in, for the page: each is set a little differently. */
  readonly hand: 'nan' | 'school' | 'levin' | 'osmer' | 'hester' | 'harvey' | 'pask' | 'cissy' | 'ida' | 'perrin' | 'agnes';
  readonly to: string; readonly text: string;
  /** Empty when it was not signed. */
  readonly from: string;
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
  // The second story, over some twenty years. The last of it had nobody to carry it.
  { id: 'washing', hand: 'perrin', to: 'Miss Thew,', from: '', text: 'You do not know me. I only wanted to say that your washing looked very well on Tuesday, with the wind in it. There is no need to answer. The goose was out again. I put her back, or somebody did.' },
  { id: 'sky', hand: 'agnes', to: 'To whoever it is,', from: 'A. Thew', text: 'Yours came on Thursday. The carrier stood at the gate the whole time I was reading it and looked at the sky. There was nothing in the sky. I have given him this to bring you, since he says he can find you.' },
  { id: 'sugars', hand: 'perrin', to: 'Miss Thew,', from: '', text: 'I would not be hard on the carrier. He has six miles to do after yours and is glad to stand still. I am told that he takes two sugars. I am told he did not like to say so.' },
  { id: 'cake', hand: 'agnes', to: 'To whoever it is,', from: 'A. Thew', text: 'He has had his two sugars, and most of a seed cake, and he told me about his feet. You never say anything about your feet. My sister thinks that you are a widower with a boat. I have let her.' },
  { id: 'lane', hand: 'perrin', to: 'Dear Miss Thew,', from: '', text: 'I have been going to ask you something since the spring, and have written it out five times. It is a long lane, and by the top of it I had thought better. So this is about your hedge. It wants cutting back.' },
  { id: 'hedge', hand: 'agnes', to: 'To whoever it is,', from: 'A. Thew', text: 'I have had the hedge cut. I can see the whole lane from my window now, both ways. If anybody were coming up it to ask me something, he could not very well say that he was only passing. I am generally in.' },
  { id: 'nineteen', hand: 'perrin', to: 'Dear Agnes Thew,', from: '', text: 'It is nineteen years this week since the first of these. I have not missed a Thursday but for snow. I never did ask, and you never did say. I hope that has been all right. It has been all right from here.' },
  { id: 'goose', hand: 'agnes', to: 'To whoever it is,', from: 'A. T.', text: 'The goose died on Sunday. The carrier came up and dug the hole, and it was not even his day. He took his hat off to her, after all she had done to his trousers. I thought that you ought to know.' },
  { id: 'round', hand: 'perrin', to: 'Dear Agnes Thew,', from: '', text: 'They have given the round to a younger man, on account of my knees. The carrier\'s knees. He has asked to keep the one lane. It is a good way from anywhere, so he does it last, and then there is nothing to hurry for.' },
  { id: 'stove', hand: 'agnes', to: 'To whoever it is,', from: 'A. T.', text: 'There is a cough about. The abbey has stopped its bells, so I cannot tell how late you are. Tell the carrier that he is to come in and have the chair by the stove. I am tired of looking at him through glass.' },
  { id: 'tonight', hand: 'perrin', to: 'Dear Agnes,', from: '', text: 'There is something of the abbot\'s to go over the hill tonight, and the young man does not know the road. I will be up on Thursday as usual. There is a thing I have been meaning to put at the bottom of these.' },
  { id: 'bag', hand: 'agnes', to: 'Dear Perrin,', from: 'Agnes', text: 'They brought me your bag, as if I were the family. I said that was right. I knew from the first one. You make your A the same on parcels. I am coming up on Thursday to sit with you. I can do the talking.' },
];
/** How many there are to a story. The register does not speak of the second until the first is whole. */
export const STORY = 12;
/** The leaf in the register. */
export const LETTERS_UI = { name: 'Letters', under: 'Never sent, or never came.', none: 'You find them lying about, where somebody put them down.', second: 'Twelve more, and these all came. All but one.' } as const;
