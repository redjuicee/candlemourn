/** What is over the one thing to be done in each room that is only there on some nights (systems/extras.ts), by Extra in data/extras.ts, and what is said when it is done. */
export const EXTRA_UI: readonly { readonly name: string; readonly ready: string; readonly done: string; readonly said: string }[] = [
  { name: 'The Window', ready: 'Shut it. It has been at the lights all night.', done: 'Shut, with a spoon through the latch.', said: 'The draught stops. Five beds, and nobody has a cold.' },
  { name: 'The Drying Rope', ready: 'Let go. A year of candles hangs on it.', done: 'All down.', said: 'Down comes the whole of last year.' },
  { name: 'The Eel Baskets', ready: 'Open them. Mind your feet.', done: 'Empty. They know the way.', said: 'Forty eels go home, and nobody else stays standing.' },
  { name: 'The Paddle', ready: 'Wind it up, and let the top water in.', done: 'Wound up. The lock is level.', said: 'Eleven years of water, all at once.' },
  { name: 'The Lantern', ready: 'Tip it over. Chaff burns like paper.', done: 'All gone up.', said: 'There goes the chaff. Stand back.' },
  { name: 'The Reapers\u2019 Well', ready: 'Wind up a bucket. It is their turn, really.', done: 'You have had yours.', said: 'It is very cold and very good. They were waiting for it.' },
  { name: 'The Floor Map', ready: 'Walk to all five places. Clean feet, please.', done: 'All the way round. Top marks.', said: 'All round the river and home again. There is a prize in the desk.' },
  { name: 'The Harmonium', ready: 'Play them something. They sit for hymns.', done: 'It has run out of breath.', said: 'Everybody sits. Somebody at the back hums.' },
  { name: 'The Font', ready: 'Knock on the ice.', done: 'The water is quite warm underneath.', said: 'The ice goes right across the floor, and so does everybody.' },
  { name: 'The Peg', ready: 'Draw it out, and stand to one side.', done: 'That was the winter\u2019s wood.', said: 'A whole winter goes out of the door.' },
];
/** The five places on the map, by AreaId. */
export const MARK_NAMES: readonly string[] = ['The abbey.', 'The weir.', 'The Long Field.', 'The school. You are here.', 'The Round.'];
/** The first time she comes in, once a night. */
export const EXTRA_IN: readonly string[] = ['The infirmary. This was not open last time.', 'The drying loft. Look up.', 'The eel house. Something is moving in the baskets.', 'The lock house. The wall is wet on the inside.', 'The threshing floor. It is thick with chaff.', 'The reapers\u2019 well. They lie round it in the grass.', 'The map room. The river is on the floor.', 'The music room. They are waiting for somebody to play.', 'The little chapel, for when the snow is too deep.', 'The woodshed. One peg holds all of it.'];
