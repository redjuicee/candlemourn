/** Dark planks for the board, painted once: grain that runs along them, a knot here and there, a nail at each end, soot in the joints. */
import { noise } from '../look/forge.ts';
let url: Promise<string> | null = null;
function paint(): Promise<string> {
  const W = 720, H = 480, ROW = 96, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, img = g.createImageData(W, H), d = img.data;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const n = Math.floor(y / ROW), v = (y % ROW) / ROW, off = n * 37.3, seam = Math.min(v, 1 - v) * ROW;
    const kx = ((n * 263 + 140) % W) - x, ky = (0.35 + 0.3 * (n % 2)) * ROW - (y % ROW), r = Math.hypot(kx, ky * 2.4), bend = 9 * Math.exp(-r / 34);
    let long = noise(x * 0.006 + off, (y + bend) * 0.13 + off), fine = noise(x * 0.03 + off, (y + bend) * 0.62), broad = noise(x * 0.004 + off * 2, v * 1.4 + n * 9);
    // The end runs over into the beginning, so that one piece beside another shows no joint.
    const t = (x - W + 160) / 160, X = x - W; if (t > 0) { long += t * (noise(X * 0.006 + off, (y + bend) * 0.13 + off) - long); fine += t * (noise(X * 0.03 + off, (y + bend) * 0.62) - fine); broad += t * (noise(X * 0.004 + off * 2, v * 1.4 + n * 9) - broad); }
    let l = 0.3 + 0.075 * long + 0.05 * fine + 0.06 * broad + (n % 2 ? 0.025 : 0) - 0.16 * Math.exp(-((r / 11) ** 2)); l *= Math.min(1, 0.25 + seam / 5) * (seam > 1.2 ? 1 : 0.35); if (seam > 2 && seam < 4 && v < 0.5) l *= 1.35;
    d[i] = 255 * l; d[i + 1] = 255 * l * 0.66; d[i + 2] = 255 * l * 0.42; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return new Promise((ok) => c.toBlob((b) => ok(b ? URL.createObjectURL(b) : ''), 'image/webp', 0.9));
}
export function wood(el: HTMLElement) { url ??= paint(); void url.then((u) => { if (u) el.style.setProperty('--wood', `url(${u})`); }); }
