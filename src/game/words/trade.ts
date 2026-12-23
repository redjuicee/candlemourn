/** The words of the knacks (docs/NIGHTS.md, 5), by the ids of game/data/trade.ts. The numbers in the lines come from KNACK there. */
import { KNACK as K, type KnackId } from '../data/trade.ts';

/** line: what it does with so many steps in it, one line, at most 64 characters. */
export interface KnackText { readonly name: string; readonly line: (step: number) => string }

const cent = (share: number, step: number) => Math.round(share * Math.max(1, step) * 1000) / 10 + '%';
const harder = (who: string, one = false) => (n: number) => `${who} ${one ? 'hits' : 'hit'} ${cent(K.own.harder, n)} harder.`;
const sooner = (who: string) => (n: number) => `${who} are ready ${cent(K.own.sooner, n)} sooner.`;
const longer = (who: string, cls: number) => (n: number) => { const s = Math.round(K.longer[cls]! * Math.max(1, n) * 10) / 10; return `${who} ${s} second${s === 1 ? '' : 's'} longer.`; };
const same = (line: string) => () => line;

export const KNACKS_TEXT: Readonly<Record<KnackId, KnackText>> = {
  sleeves: { name: 'Rolled Sleeves', line: (n) => `Everything you do hits ${cent(K.sleeves.damage, n)} harder.` },
  porridge: { name: 'Porridge', line: (n) => `${cent(K.porridge.health, n)} more health.` },
  flask: { name: 'A Full Flask', line: (n) => `Your lantern holds ${K.flask.flame * Math.max(1, n)} more Flame.` },
  boots: { name: 'Worn-In Boots', line: (n) => `You walk ${K.boots.speed * Math.max(1, n)}% faster.` },
  calluses: { name: 'Calluses', line: (n) => `You take ${K.calluses.armour * Math.max(1, n)}% less from every blow.` },
  face: { name: 'A Straight Face', line: (n) => `Prices ${cent(K.face.prices, n)} lower, and ${cent(K.face.pennies, n)} more pennies left out.` },
  ear: { name: 'Behind the Ear', line: (n) => (n > 1 ? 'Two more swallows of chrism.' : 'One more swallow of chrism.') },
  pocket: { name: 'One in the Pocket', line: same('One more stub of candle when you sit up.') },

  harvests: { name: 'Eleven Harvests', line: harder('Reap', true) },
  trimmed: { name: 'A Trimmed Wick', line: harder('Censer and Snuff') },
  slowCandles: { name: 'Slow Candles', line: longer('Vigil burns', 0) },
  match: { name: 'Always a Match', line: sooner('Vigil and Dawnfall') },
  cinders: { name: 'Mind the Rug', line: same('Whoever Cinder Lance finishes leaves a fire where they fall.') },
  pinched: { name: 'Between Two Fingers', line: same('Snuff brought down on your own Vigil bursts it.') },

  ropeArms: { name: 'Rope Arms', line: harder('Toll', true) },
  goodEar: { name: 'A Good Ear', line: harder('Peal and Passing Bell') },
  longRope: { name: 'The Long Rope', line: longer('Passing Bell hangs', 1) },
  coldMornings: { name: 'Cold Mornings', line: sooner('Half-Muffled and Sally') },
  wool: { name: 'Wool in the Clapper', line: same('While you are Half-Muffled, whoever hits you hums.') },
  rungDown: { name: 'Rung Down', line: same('Sally bursts every hum where it comes down.') },

  clay: { name: 'Used to Clay', line: harder('Dig', true) },
  edges: { name: 'Clean Edges', line: harder('Spadeful and Open Grave') },
  shoring: { name: 'Good Boards', line: longer('Open Grave stays open', 2) },
  barrow: { name: 'The Barrow Was Loaded', line: sooner('Headstone and Lych Way') },
  comesUp: { name: 'Mind Your Feet', line: same('Go Under throws them over where you come up.') },
  stoneWants: { name: 'A Stone Wants a Grave', line: same('When your Headstone goes, a grave is open where it stood.') },

  knuckles: { name: 'The Right Knock', line: harder('Tell', true) },
  straw: { name: 'Good Straw', line: harder('Skep and Honey') },
  dryWeather: { name: 'Dry Weather', line: longer('A Skep stands', 3) },
  blackThread: { name: 'Black Thread', line: sooner('Black Ribbon and The Queen') },
  getOut: { name: 'They Get Out', line: same('Whoever is finished smelling of smoke lets two bees go.') },
  turnedOut: { name: 'Turned Out', line: same('When a Skep comes down, all who live there go for somebody.') },

  fed: { name: 'Fed Beforehand', line: harder('Your guests') },
  gloves: { name: 'Black Gloves', line: harder('Knock and Lift Together') },
  elbowRoom: { name: 'No Elbow Room', line: longer('Close Ranks holds', 4) },
  byHeart: { name: 'Names by Heart', line: sooner('Close Ranks and Black Horse') },
  comeAlong: { name: 'Come Along, Then', line: same('One you knocked and finished walks with you for a while.') },
  liftHome: { name: 'Room on the Cart', line: same('The Black Horse brings a guest.') },

  teeth: { name: 'Strong Teeth', line: harder('Say Grace', true) },
  slicing: { name: 'Cut Thick', line: harder('Crust and Second Helping') },
  hide: { name: 'A Thick Skin', line: longer('On My Head holds', 5) },
  quickEater: { name: 'Eats Quickly', line: sooner('On My Head and The Whole Table') },
  restOfIt: { name: 'And the Rest of It', line: same('Whoever carries your loaf and is finished leaves it to two.') },
  goesOver: { name: 'Mind the Chair', line: same('The chair you leave goes over with a bang, and feeds you.') },
};
