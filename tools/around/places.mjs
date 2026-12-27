// Where the light of the surroundings is taken, and what hangs over each place (docs/LIGHT.md, "The surroundings"). Read by take.mjs (the game's own picture, six ways round) and
// bake.mjs (the sky over it, and everything as small as the game wants it).
//   q: what is asked of the page; at: x, z, a room's name, 'job' or 'home'; js: run in the page before; from: metres over the floor; sky: one of skies.mjs
export const PLACES = {
  abbey: [
    { state: 'night', q: 'seed=1207', at: [45.5, 85], sky: 'vaultNight' },
    { state: 'morning', q: 'seed=1207&dawn=1', at: [45.5, 85], sky: 'vaultMorning' },
  ],
  weir: [
    { state: 'night', q: 'area=weir&seed=1207', at: [66, 43], sky: 'riverNight' },
    { state: 'morning', q: 'area=weir&seed=1207&dawn=1', at: [66, 43], sky: 'riverMorning' },
  ],
  field: [
    { state: 'evening', q: 'area=field&seed=1207', at: [105, 71], sky: 'harvest' },
    { state: 'dusk', q: 'area=field&seed=1207', at: [105, 71], js: 'cm.g.level.evening = 2; for (let i = 0; i < 480; i++) await cm.tick(false, false);', sky: 'afterglow' },
  ],
  school: [
    { state: 'day', q: 'area=school&seed=1207', at: [43, 97], sky: 'whiteAir' },
    { state: 'late', q: 'area=school&seed=1207&dawn=1', at: [43, 97], sky: 'goldenAir' },
  ],
  snow: [{ state: 'night', q: 'area=snow&seed=1207', at: 'green', sky: 'snowNight' }],
  home: [{ state: 'fire', q: 'seed=1207&night=9&house=all', at: 'home', sky: 'ceiling' }],
  toll: [{ state: 'night', q: 'job=toll&seed=3', at: 'job', sky: 'clearNight' }],
  quarry: [{ state: 'night', q: 'job=quarry&seed=3', at: 'job', sky: 'pit' }],
  orchard: [{ state: 'night', q: 'job=orchard&seed=3', at: 'job', sky: 'violetNight' }],
  wake: [{ state: 'night', q: 'job=wake&seed=3', at: 'job', sky: 'clearNight' }],
  road: [{ state: 'night', q: 'job=home&seed=3', at: 'road', sky: 'tornNight' }],
  notice: [
    { state: 'gold', q: 'notice&seed=3', at: 'notice:2', sky: 'hallOfCandles' },
    { state: 'porch', q: 'notice&seed=3', at: 'notice:0', sky: 'blueHour' },
    { state: 'grey', q: 'notice&seed=3', at: 'notice:6', sky: 'greyMorning' },
  ],
};
