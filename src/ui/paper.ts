/** Bone-coloured paper, painted once: fibres, foxing, a tide mark and soot worked in from the edges. */
let url: Promise<string> | null = null;

function paint(): Promise<string> {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!, img = g.createImageData(n, n), d = img.data;
  let s = 20261;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  // Value noise that tiles.
  const layer = (cells: number) => {
    const v = Float32Array.from({ length: cells * cells }, rnd), k = cells / n;
    return (x: number, y: number) => {
      const fx = x * k, fy = y * k, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, w = fy - iy, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w);
      const at = (i: number, j: number) => v[((j % cells) * cells + (i % cells))]!;
      return (at(ix, iy) * (1 - a) + at(ix + 1, iy) * a) * (1 - b) + (at(ix, iy + 1) * (1 - a) + at(ix + 1, iy + 1) * a) * b;
    };
  };
  const broad = layer(4), mid = layer(13), fine = layer(90), fibre = layer(128);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const l = 0.79 + (broad(x, y) - 0.5) * 0.1 + (mid(x, y) - 0.5) * 0.055 + (fine(x, y) - 0.5) * 0.045 + (fibre((x * 3) % n, y) - 0.5) * 0.04 + (rnd() - 0.5) * 0.03;
    const fox = Math.max(0, broad(y, x) * 0.6 + fine(y, x) * 0.4 - 0.72) * 0.7;
    d[i] = (l - fox * 0.15) * 255; d[i + 1] = (l * 0.905 - fox * 0.45) * 255; d[i + 2] = (l * 0.72 - fox * 0.65) * 255; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.lineWidth = 0.7;
  for (let i = 0; i < 90; i++) {
    const x = rnd() * n, y = rnd() * n, a = rnd() * 6.3, l = 6 + rnd() * 22;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(70,45,20,.16)' : 'rgba(255,246,220,.2)';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return new Promise((ok) => c.toBlob((b) => ok(b ? URL.createObjectURL(b) : ''), 'image/png'));
}

/** Makes an element a sheet of it, with a cut edge that is not quite straight. */
export function paper(el: HTMLElement) {
  el.classList.add('paper');
  url ??= paint();
  void url.then((u) => { if (u) el.style.setProperty('--sheet', `url(${u})`); });
  const edge: string[] = [], w = (i: number) => (Math.sin(i * 2.3) + Math.sin(i * 5.1 + 1) + Math.sin(i * 11.7 + 2)) * 0.09 + 0.27, N = 26;
  for (let i = 0; i <= N; i++) edge.push(`${(i / N) * 100}% ${w(i)}%`);
  for (let i = 1; i <= N; i++) edge.push(`${100 - w(i + 40) * 0.6}% ${(i / N) * 100}%`);
  for (let i = N - 1; i >= 0; i--) edge.push(`${(i / N) * 100}% ${100 - w(i + 90)}%`);
  for (let i = N - 1; i > 0; i--) edge.push(`${w(i + 140) * 0.6}% ${(i / N) * 100}%`);
  el.style.clipPath = `polygon(${edge.join(',')})`;
}
