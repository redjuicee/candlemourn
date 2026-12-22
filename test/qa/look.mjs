/** Finds the pictures a person would call broken. It flags, it never approves: somebody still looks at every picture. */

/** Self-contained: it is also sent to the page as text. `data` is RGBA, 8 bits. */
export function pictureStats(data, w, h) {
  let sum = 0, black = 0, white = 0, magenta = 0, n = w * h;
  const tw = Math.max(1, w >> 4), th = Math.max(1, h >> 4), tile = new Float64Array(17 * 17), tile2 = new Float64Array(17 * 17), count = new Float64Array(17 * 17);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2], l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sum += l;
    if (r + g + b === 0) black++;
    if (l > 250) white++;
    if (r > 180 && b > 180 && g < 60) magenta++;
    const k = Math.min(16, Math.floor(y / th)) * 17 + Math.min(16, Math.floor(x / tw));
    tile[k] += l; tile2[k] += l * l; count[k]++;
  }
  let flat = 0, tiles = 0;
  for (let k = 0; k < 289; k++) if (count[k] > 0) { tiles++; const m = tile[k] / count[k]; if (tile2[k] / count[k] - m * m < 0.05) flat++; }
  return { mean: sum / n, black: black / n, white: white / n, magenta: magenta / n, flat: flat / tiles };
}

/** Self-contained. Mean change per pixel (0..255) between two pictures of the same size. */
export function pictureChange(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  return d / (a.length / 4) / 3;
}

/** The dungeon is dark on purpose, so these only catch a picture that is missing, burnt out or uses a failed material. */
export function complaints(s) {
  const out = [];
  if (s.black > 0.97) out.push('almost every pixel is pure black');
  if (s.flat > 0.95) out.push('the picture is one flat colour');
  if (s.white > 0.35) out.push('over a third of the picture is burnt out');
  if (s.magenta > 0.002) out.push('magenta patches, as from a failed material');
  return out;
}
