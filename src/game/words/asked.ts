/** Asked After (data/asked.ts): who the twelve are, who asks for them and why, what they are like tonight, and what is said at home once they have been found. In the order of ASKED. */
import type { NpcKey } from '../text.ts';

export interface AskedText {
  readonly name: string; /** As the names are read out. */ readonly line: string;
  /** Which of the four at home brings it up, the slip on the board, and what the plate over them says. */
  readonly by: NpcKey; readonly slip: string; readonly does: string;
  /** Said by that one the next evening, once. */
  readonly after: string;
}
export const ASKED_TEXT: readonly AskedText[] = [
  { name: 'Winnie Aldous', line: 'who always went back for her gloves', by: 'bess', slip: 'Her sister has held the door since the spring. She says it is no trouble, but her arm is tired.', does: 'Goes back for something, and comes in again behind you.',
    after: 'I told Winnie\'s sister. She shut the door, and sat down, and then she got up and looked for the other glove.' },
  { name: 'Brother Crispin', line: 'who put out the lamps at nine, and said good night to each', by: 'maud', slip: 'Nobody has said good night to the dormitory since. Two of the brothers would like it done properly.', does: 'Rings for lights out. Do not be standing in it.',
    after: 'I said it to the lamps myself, last night. It takes longer than you would think. He never skipped one.' },
  { name: 'Miriam Stott', line: 'who ran after people with what they had dropped', by: 'ida', slip: 'A man has come about a button. She ran half a mile to give it back to him, and he never asked her name.', does: 'Brings back whatever you left where you were standing.',
    after: 'He has her name now. He wrote it on the card with the button, and put it back in his pocket.' },
  { name: 'Edwin Farrow', line: 'who could never stop for supper', by: 'bess', slip: 'His mother has kept a plate warm. He only looked in, she says, and he will be hungry by now.', does: 'Cannot stop. At half he goes on to the next hall.',
    after: 'His mother ate the supper herself. She said that it was a good one, and he had missed it, and she cried, and had the pudding.' },
  { name: 'Peg Rushton', line: 'who could net a whole landing in one throw', by: 'tobit', slip: 'Her brother wants the net back. Then he said that it was not about the net.', does: 'One throw, all round you. She always leaves a gap.',
    after: 'I had the net mended for her brother. He has hung it up in the front room. It is all you can see.' },
  { name: 'Silas Marl', line: 'who never once turned his back on the gate', by: 'maud', slip: 'His wife would like to know if anybody ever came up behind him and said hello. She always meant to.', does: 'Nothing gets past him. Go round.',
    after: 'His wife asked how you managed it. I said you went round. She laughed until she had to hold on to the table.' },
  { name: 'Ada Winslow', line: 'who gave her two scarecrows her good clothes', by: 'bess', slip: 'Three people have seen her, in three places, in the same hat. Her niece says to look for the one who is humming.', does: 'There are three of her, and only one is her. See the others off first.',
    after: 'Her niece has the hat. She has put it on a post in the garden. She says it looks right there.' },
  { name: 'Gabriel Stone', line: 'who minded the far field alone, and liked company', by: 'tobit', slip: 'He used to wave. The carter always waved back, and never once walked over. He asks if somebody would.', does: 'Stand beside him. It is only bad further off.',
    after: 'The carter came in to ask. I told him that somebody had stood with him a while. He went and sat in his cart.' },
  { name: 'Luke Ferriby', line: 'who mowed a field for a bet, and gave back the money', by: 'ida', slip: 'The man who lost the bet has kept the coins apart for nine years. He would like to know what to do with them.', does: 'Every other row, and then the rows between.',
    after: 'He has spent the coins, all on one evening, on everybody who came in. He told them about the field each time.' },
  { name: 'Constance Pike', line: 'who called them in, and out again if the sun came', by: 'maud', slip: 'Somebody she taught has a school of her own now, and wants to tell her about the weather there.', does: 'Everybody out. Everybody in. Listen for which.',
    after: 'It was sunny at that school today. The whole lot of them were outside until four. I thought you should know.' },
  { name: 'Toby Merrit', line: 'who won at statues, and was never told it was over', by: 'ida', slip: 'The others went in for tea. One of them has thought about it for forty years, and would like him told.', does: 'When he calls, stand still.',
    after: 'I told the one who asked. He said, so he won, then. I said that he had. He said good, and he meant it.' },
  { name: 'Grace Hallam', line: 'who kept what she took off people, and gave it back on Fridays', by: 'tobit', slip: 'There is a drawer nobody has the key to, and a grown man who would like his whistle.', does: 'Whatever she takes off you, she gives back.',
    after: 'He has the whistle. He blew it once, in the yard, and then he put it away very carefully.' },
];

/** The three of the Round, in the order of ASKED_SNOW. */
export const ASKED_SNOW_TEXT: readonly AskedText[] = [
  { name: 'Eunice Hobb', line: 'who saw everybody to their door, and went home alone', by: 'ida', slip: 'Eleven people say that she walked them home that night. Not one of them can say who walked her.', does: 'She will see you home. Stay on her arm.',
    after: 'I told the eleven. They all got up at once, and went and stood outside her house, and did not know what to do next.' },
  { name: 'Jonas Tapley', line: 'who was always late with the lamp by the bench', by: 'tobit', slip: 'Two people did their courting on that bench, in the dark. They would like to know if he did it on purpose.', does: 'Lights every other one, and then the ones between.',
    after: 'I told the two on the bench. They had thought so all along. They want the lamp left as it is, a bit late.' },
  { name: 'Goliath Binns', line: 'who would not sit down in his coat, or take it off', by: 'maud', slip: 'A lady up the lane has kept a chair for him since her wedding. It has newspaper on it. She changes the newspaper.', does: 'He has his back to the fire. Go round.',
    after: 'She has read the newspaper that was on the chair. It was a very old one. She says that there was nothing in it.' },
];

/** On the board, in the register and at the top of the page when it happens. `~` is a name or a place. */
export const ASKED_UI = {
  title: 'Asked after', slip: 'Asked after', near: 'Somewhere in ~', under: 'Twelve people somebody would like to hear about.', unknown: 'Not found yet', again: 'Found # times', once: 'Found once', left: 'Left you ~',
  met: 'Somebody has asked after ~', back: '~ has come back for something', on: '~ has gone on to the next hall', took: 'She has put your flask in the drawer', gave: 'You have it back', found: '~ has been found', first: 'They have left you something. Nobody else has one.',
} as const;
