/**
 * Everything the small jobs say. docs/LORE.md: plain, dry, tender, short. # and % in a goal are the two numbers the job fills in (JobState.n, of).
 * By JobId; `says` are the lines a job calls for with say(g, i) in game/jobs/job.ts. No imports.
 */
export interface JobWords {
  name: string; task: string;
  /** On the page of the jobs: what it is, and who asks. */
  what: string; asks: string;
  /** Said when it begins, and what to do. */
  begin: string; rule: string;
  goals: readonly string[]; says: readonly string[];
  /** Over the second bar, which stands large at the top of the picture. */
  danger: string;
  /** How the bar at the top reads: 1 the less of it the worse (left out), -1 the more of it the worse, 0 somebody's life, which is hers to bring down. */
  reads?: 1 | -1 | 0;
  /** Those whose bar it is one after another (JobState.who): name, and what is remembered of them. */
  bigs?: readonly { readonly name: string; readonly line: string }[];
  /** On the last page, by stubs: gone out or lost, done, well, very well. */
  after: readonly [string, string, string, string];
  /** The Wake: % in its goal and # in `best` are seconds, read off a clock; it has one round. */
  timed?: boolean;
  /** What was done well is measured by; # is the score. */
  best: string;
}
export const JOBS_UI = {
  title: 'Small jobs', under: 'Paid on the day.', shut: 'Nobody has asked yet.', back: 'Not today', go: 'Go', round: 'Round', rounds: ['I', 'II', 'III'],
  roundLines: ['As it comes.', 'More of them, and they mean it.', 'Bring a sandwich.'], roundShut: 'Once the round before it is done.',
  pays: 'Pays', pennies: '# pennies', full: 'in full, once for every light you put out', part: 'a third, until another light is out', first: 'And something to keep, the first time.', had: 'You have what they gave you.',
  best: 'Best', never: 'Not done yet.', time: 'It took', done: 'Done # times', once: 'Done once', tonight: 'Tonight will wait. It begins again from the first stair.', open: 'Small jobs',
  begins: 'Small job', choose: 'For the road: # more', chooseLast: 'And one more.', leaving: 'Going home', exit: 'The way home',
  overDone: ['', 'Done', 'Done well', 'Done very well'], overLost: 'Not done', paid: 'Paid', years: 'Learned something', keep: 'And this is for you', opened: 'Round # is open.', isBest: 'That is the best it has been done.', isBest2: 'You have not sat up longer.',
  again: 'Again', home: 'Home', lostLine: 'Nothing is lost by it. They will ask again.',
} as const;
export const JOB_WORDS: readonly JobWords[] = [
  { name: '', task: '', what: '', asks: '', begin: '', rule: '', goals: [''], says: [], danger: '', after: ['', '', '', ''], best: '#' },
  {
    name: 'The Toll House', task: 'Hold the gate', what: 'They come up three roads at once, and every one of them died owing a penny. The gate has to stand until morning is in sight.', asks: 'Nobody has kept the gate since the last man kept it too well.',
    begin: 'Hold the gate', rule: 'Do not let them through. What they drop mends it.',
    goals: ['Wave # of %'], says: ['From straight up the road.', 'From the left as well.', 'All three roads.', 'The gate will not take much more.', 'The last of them.', 'Two fires want lighting. Nobody hurries past a fire.'], danger: 'The gate',
    after: ['The gate is down. They went through, and nobody asked them for anything.', 'The gate stands. It leans, but it stands.', 'The gate stands, and the bar still lifts.', 'You would think nobody had been.'], best: 'The gate stood at # in the hundred',
  },
  {
    name: 'The Quarry', task: 'Three to carry out', what: 'Three big ones went in for stone and were never carried out. They are remembered very well. One at a time, and mind what falls.', asks: 'The abbey took the stone and left the hole. And the men.',
    begin: 'Three to carry out', rule: 'One after another. The stones crack if they are hit hard enough.',
    goals: ['Carried out: # of %'], says: [], danger: '', reads: 0,
    bigs: [
      { name: 'Barnabas Rudd', line: 'who carried the altar step up by himself, and would not be thanked' },
      { name: 'Hulda Crane', line: 'who split the great stone with one wedge, and told everybody twice' },
      { name: 'Josiah Ockley', line: 'who was late up every evening, going back for the other hammer' },
    ],
    after: ['They are still down there. So was somebody, nearly.', 'All three are out. It took what it took.', 'All three are out, and nobody dropped anybody.', 'All three are out. You are hardly dusty.'], best: 'Never under # in the hundred',
  },
  {
    name: 'The Top Orchard', task: 'Bring them in', what: 'A frost is coming, and the trees are in blossom at the wrong time of the year. Somebody is still picking.', asks: 'They only want them in before the cold gets to them.',
    begin: 'Bring them in', rule: 'Thirty apples in the cart. They only fall where a lantern burns.',
    goals: ['In the cart: # of %'],
    says: ['That lantern is out. Stand under it.', 'Somebody has one under her apron.', 'Your arms are full. To the cart.', 'Ten in. It is over the hedge now.', 'Twenty in. You can see your breath.', 'It is coming in from all sides.', 'Somebody is at the cart.', 'It has the trees now. Quickly.', 'That is all of them. Listen to the leaves.'],
    danger: 'The frost', reads: -1,
    after: ['The frost had them. It had the blossom, too.', 'They are in. Some of them will want eating first.', 'They are in, and hardly a bruise.', 'They are in, every one, and somebody has come down off the ladder.'], best: '# in the hundred',
  },
  {
    name: 'The Sea Gate', task: 'Let the tide out', what: 'Shut eleven years. The great sluice has three wheels, and the tide comes and goes on the wrong side of it.', asks: 'It only wants to go home, the same as anybody.',
    begin: 'Let the tide out', rule: 'Turn all three wheels. Mind the water.',
    goals: ['Wheels turned: # of %', 'Up on the high stone'],
    says: ['That bell is the tide. It comes to the waist.', 'They are turning it back. It is all they know.', 'That is one. Something moved out there.', 'Two. It remembers how.', 'That is all three. Get up on the high stone.', 'Back in with you.', 'The wheels turn best when it is dry.', 'Here it comes.'],
    danger: 'The tide', reads: -1,
    after: ['It is still shut. The tide will try the handle again.', 'It is open. Eleven years went out of it in one go.', 'It is open, and the river has not looked back.', 'It is open. You stood and watched it go, and your feet are dry.'], best: '# in the hundred',
  },
  {
    name: 'The Wake', task: 'Sit up with them', what: 'Somebody lies before the lych gate, and the whole parish means to come. They come from every side, and they do not stop. Sit up as long as you can.', asks: 'Nobody ought to lie there by themselves. It is only until it is light.',
    begin: 'Sit up with them', rule: 'Bring the wax to the candle. It has no end but yours.',
    goals: ['%, ring #'], timed: true,
    says: ['That is a ring. You could sit a little longer.', 'Some have walked over from the abbey.', 'That is river water on the grass.', 'The school is out.', 'That is all four roads.', 'Somebody they all remember.', 'They have come as a family.', 'It does not get any earlier.', 'Wax that falls by a lit lantern is worth twice.', 'The candle has burned down. The clock waits until there is wax.'],
    danger: '', after: ['You sat up a while. Somebody was glad of it.', 'You sat up until the kettle was cold.', 'You sat up half the night, and nobody lay there alone.', 'You sat up until they had run out of things to say.'], best: 'Sat up #',
  },
  {
    name: 'The Long Way Home', task: 'Walk them up', what: 'Some do not like to go by themselves. It is only the one road. It is only that it is long.', asks: 'Walk them up, would you. It is only the one road.',
    begin: 'Walk them up', rule: 'Read the post, and choose. Whoever is behind you comes too.',
    goals: ['Stretch # of %'], says: [], danger: '', reads: -1,
    after: ['You did not get there. They sat down by the road, and they are in no hurry.', 'You got there. So did somebody.', 'You got there, and there are lights in the windows.', 'All of you got there, and somebody has put the kettle on.'], best: '# in the hundred',
  },
  // The Night of the Notice has its own words (words/notice.ts). This is only so that whoever asks the list by JobId finds somebody.
  {
    name: 'The Night of the Notice', task: 'Read it to the end', what: 'A whole funeral wanted, for one night.', asks: 'Somebody left it on the table. I never liked to move it.',
    begin: 'A whole funeral wanted', rule: 'For one night.',
    goals: ['%'], timed: true, says: [], danger: '', reads: -1,
    after: ['You came out at breakfast time.', 'You came out at breakfast time.', 'You came out at breakfast time.', 'You came out at breakfast time.'], best: 'Held #',
  },
];
/** Seconds as she would read them off a clock. */
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; // alloc-ok: once a second, under the small map
export const WAKE_UI = { ring: 'A ring taller', nth: 'Ring #', choose: 'The candle is a ring taller. Choose one.', over: 'Sat up', finished: 'Finished', candle: 'The candle', rings: '# rings', ring1: '1 ring', noEnd: 'It goes on until you go out. That is no shame.', pays: 'by how long you sit up' } as const;
