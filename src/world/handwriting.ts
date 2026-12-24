/**
 * Letters as somebody draws them on a floor with the end of a candle: a few strokes each, never twice alike. A letter is 0.62 of its height wide with
 * the gap after it. Strokes are pairs of digits, across (0 to 4) and up (0 to 6); a space lifts the candle.
 */
const STROKES: Readonly<Record<string, string>> = {
  A: '002640 1232', B: '000636453403 0334413000', C: '4536160501103041', D: '00062644422000', E: '46060040 0333', F: '460600 0333', G: '45361605011030414323', H: '0006 4046 0343', I: '2026', J: '3631201001', K: '0006 460340',
  L: '060040', M: '0006234640', N: '00064046', O: '1605011030414536 1636', P: '000636453403', Q: '1605011030414536 1636 2240', R: '000636453403 2340', S: '4536160513344130100 1001', T: '0646 2620', U: '0601103041 4146', V: '062046', W: '0610233046', X: '0046 0640', Y: '062346 2320', Z: '06460040',
};
/** Hands `stroke` every short piece of `word`, in heights of a letter from the start of its line: x along it, y up. */
export function write(word: string, hand: number, stroke: (ax: number, ay: number, bx: number, by: number) => void): void {
  let at = 0; const wob = (k: number) => Math.sin(k * 12.9898 + hand * 7.13) * 0.045;
  for (let i = 0; i < word.length; i++) {
    const s = STROKES[word[i]!]; if (!s) { at += 0.42; continue; }
    const thin = word[i] === 'I', up = wob(i * 3.7) * 0.8, lean = 0.10 + wob(i * 1.3) * 0.5;
    for (const [n, run] of s.split(' ').entries()) {
      let px = NaN, py = 0;
      for (let k = 0; k + 1 < run.length; k += 2) {
        const y = Number(run[k + 1]) / 6 + up + wob(i * 5 + n * 11 + k), x = at + (Number(run[k]) / 4 - (thin ? 0.4 : 0)) * 0.46 + y * lean + wob(i * 9 + n * 5 + k + 40);
        if (!Number.isNaN(px)) stroke(px, py, x, y);
        px = x; py = y;
      }
    }
    at += thin ? 0.26 : 0.64;
  }
}
