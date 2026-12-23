/** Drawings for the pages, all our own. `currentColor` is the ink of the page. */
export const UP = '<svg viewBox="0 0 16 16"><path d="M8 2l6.4 11H1.6z" fill="currentColor"/></svg>';
/** A bow of red thread: it stays hers. */
export const KNOT = '<svg viewBox="0 0 24 20"><g fill="none" stroke="#1a0806" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9C8 1 1 3 3 8s7 3 9 1c2 2 7 4 9-1S16 1 12 9zM12 9l-5 9M12 9l5 9"/></g><g fill="none" stroke="#e5533c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9C8 1 1 3 3 8s7 3 9 1c2 2 7 4 9-1S16 1 12 9zM12 9l-5 9M12 9l5 9"/></g><circle cx="12" cy="9" r="2.6" fill="#f07a5c"/></svg>';
export const DOWN = '<svg viewBox="0 0 16 16"><path d="M8 14L1.6 3h12.8z" fill="currentColor"/></svg>';
export const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/**
 * The Mourner, standing. Every part that can hold a keepsake is a group with its Slot number, so the page
 * can light the part it is talking about.
 */
export const MOURNER = `<svg viewBox="0 0 240 420" class="mourner">
<defs>
<linearGradient id="pm-c" x1="0" x2="1" y1="0" y2=".25"><stop offset="0" stop-color="#1c0b0a"/><stop offset=".5" stop-color="#46120f"/><stop offset=".82" stop-color="#7a2219"/><stop offset="1" stop-color="#a8412a"/></linearGradient>
<linearGradient id="pm-h" x1="0" x2="1" y1=".2" y2=".5"><stop offset="0" stop-color="#1d0b0a"/><stop offset=".6" stop-color="#541611"/><stop offset="1" stop-color="#b24a2e"/></linearGradient>
<radialGradient id="pm-g"><stop offset="0" stop-color="#ffb656" stop-opacity=".6"/><stop offset=".35" stop-color="#ff8f30" stop-opacity=".2"/><stop offset="1" stop-color="#ff7a1e" stop-opacity="0"/></radialGradient>
<radialGradient id="pm-w"><stop offset="0" stop-color="#fff1c4"/><stop offset=".5" stop-color="#ffb347"/><stop offset="1" stop-color="#b4561a"/></radialGradient>
<linearGradient id="pm-i" x1="0" x2="1"><stop offset="0" stop-color="#2a2522"/><stop offset=".6" stop-color="#6b6058"/><stop offset="1" stop-color="#b98d58"/></linearGradient>
<radialGradient id="pm-s"><stop offset="0" stop-color="#000" stop-opacity=".7"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
</defs>
<ellipse cx="120" cy="399" rx="100" ry="15" fill="url(#pm-s)"/>
<circle cx="194" cy="262" r="120" fill="url(#pm-g)" class="glow"/>
<g data-part="6"><path d="M88 378h28v14c0 4-3 6-7 6H78c-5 0-7-4-4-7 6-4 13-6 14-13z" fill="#241b15"/><path d="M126 378h28c1 7 8 9 14 13 3 3 1 7-4 7h-31c-4 0-7-2-7-6z" fill="#3b2a1c"/><path d="M154 380c2 6 8 8 13 11" fill="none" stroke="#c98a45" stroke-width="1.6"/></g>
<g data-part="1"><path d="M84 96c-20 10-33 26-37 52-6 40-9 130-17 222 6 6 10 1 16 5 7 5 10 8 17 4 6-3 12 7 21 5 8-2 12-8 20-4 9 5 16 7 24 1 7-5 14 5 23 3 9-1 11-9 20-5 8 4 14 4 20-3 5-4 9 2 14-1-9-95-12-191-18-231-4-26-16-42-36-52-22 12-46 12-69 0z" fill="url(#pm-c)"/>
<path d="M78 190c-6 60-10 120-16 186M100 176c0 70-3 140-3 206M137 176c4 70 7 140 10 206M163 190c6 60 11 120 17 184" fill="none" stroke="#0b0807" stroke-width="3.4" stroke-opacity=".7"/>
<path d="M82 192c-6 60-9 120-14 182M167 192c7 62 11 120 17 178M141 178c5 66 7 134 10 200" fill="none" stroke="#c4823d" stroke-width="1.2" stroke-opacity=".38"/>
<path d="M104 176c0 0-5 12-3 24h38c1-12-4-24-4-24z" fill="#120d0a" fill-opacity=".5"/>
<path d="M66 116c-22 14-36 48-42 82 8 9 28 10 38 2 6-26 16-42 28-54z" fill="#260e0c"/><path d="M64 120c-18 16-30 44-36 74" fill="none" stroke="#8a3b2b" stroke-width="1.5" stroke-opacity=".7"/><path d="M58 150c-6 14-10 30-14 48M70 146c-6 12-11 30-14 50" fill="none" stroke="#0b0807" stroke-width="2.4" stroke-opacity=".7"/>
<path d="M175 116c22 14 32 44 36 74-8 9-26 11-38 4-2-24-12-38-23-50z" fill="url(#pm-c)"/><path d="M180 121c18 16 26 42 30 68" fill="none" stroke="#ffb865" stroke-width="1.8" stroke-opacity=".8"/><path d="M172 142c8 14 12 32 13 50M186 146c6 14 9 28 10 44" fill="none" stroke="#0b0807" stroke-width="2.4" stroke-opacity=".6"/>
<path d="M207 262c2 38 4 72 6 104" fill="none" stroke="#ffb865" stroke-width="1.6" stroke-opacity=".55"/>
<path d="M60 116c14 16 36 25 60 25s46-9 60-25c5 14 5 27 1 40-18 13-39 19-61 19s-43-6-61-19c-4-13-4-26 1-40z" fill="#2c0e0c"/><path d="M181 119c4 14 3 25 0 36-10 8-21 13-34 16" fill="none" stroke="#e29a4d" stroke-width="1.7" stroke-opacity=".8"/><path d="M66 150c14 9 32 14 54 14s40-5 54-14" fill="none" stroke="#8a4030" stroke-width="1.6" stroke-dasharray="3 5"/></g>
<g data-part="4"><path d="M120 18c-26 6-42 32-44 62-1 18 2 32-6 48 14 12 32 18 50 18s36-6 50-18c-8-16-5-30-6-48-2-30-18-56-44-62z" fill="url(#pm-h)"/><path d="M120 46c-17 5-26 22-26 42 0 20 11 36 26 40 15-4 26-20 26-40 0-20-9-37-26-42z" fill="#070504"/><path d="M146 90c-1 18-11 33-26 38" fill="none" stroke="#e79c4b" stroke-width="1.8" stroke-opacity=".9"/><path d="M124 19c24 8 38 32 40 61 1 18-1 31 5 46" fill="none" stroke="#ffb865" stroke-width="1.8" stroke-opacity=".8"/><path d="M136 92c-2 10-7 18-14 23" fill="none" stroke="#8f5a2c" stroke-width="2" stroke-opacity=".6"/></g>
<g data-part="0"><path d="M41 72v322" stroke="#1d1612" stroke-width="8" stroke-linecap="round"/><path d="M43 74v318" stroke="#8c623a" stroke-width="2" stroke-linecap="round"/><path d="M41 74c0-26 8-42 24-42 11 0 16 7 16 16" fill="none" stroke="#5d534b" stroke-width="5" stroke-linecap="round"/><path d="M81 46c3 0 4 2 5 5l11 27c1 3-1 5-3 5H68c-2 0-4-2-3-5l11-27c1-3 2-5 5-5z" fill="url(#pm-i)" transform="translate(-1 0)"/><path d="M41 76c-20 4-30 18-32 36 8-12 18-18 32-20z" fill="url(#pm-i)"/><path d="M11 109c6-15 14-25 29-31" fill="none" stroke="#d9c3a4" stroke-width="1.4"/></g>
<g data-part="5"><path d="M30 196c4-7 18-9 26-4 5 4 6 16 2 23-4 6-20 7-26 1-5-5-5-14-2-20z" fill="#3a2d23"/><path d="M31 201c8 1 17 1 26-1M31 208c8 1 17 1 26-1" stroke="#120d0a" stroke-width="2"/><path d="M178 188c6-6 22-6 27 0 4 6 3 17-2 22-6 5-20 5-25-1-5-6-4-16 0-21z" fill="#5a4129"/><path d="M203 189c4 6 3 16-1 20" fill="none" stroke="#ffbe70" stroke-width="1.8"/></g>
<g data-part="3"><ellipse cx="192" cy="200" rx="7.5" ry="4.6" fill="none" stroke="#ffd277" stroke-width="2.6"/></g>
<g data-part="7"><circle cx="120" cy="150" r="9" fill="#8d6228"/><circle cx="120" cy="150" r="9" fill="none" stroke="#f3c777" stroke-width="1.6"/><path d="M120 144.500c2.600 3 3.600 4.600 3.600 6.600a3.600 3.600 0 0 1-7.200 0c0-2 1-3.600 3.600-6.600z" fill="#ffe0a0"/></g>
<g data-part="2"><path d="M192 210v14" stroke="#8b7a68" stroke-width="2.4"/><path d="M181 236c0-16 22-16 22 0" fill="none" stroke="#8b7a68" stroke-width="2.6"/><path d="M176 236h32l5 9h-42z" fill="#4a4039"/><rect x="175" y="245" width="34" height="42" fill="url(#pm-w)"/><path d="M192 250c6 8 8 13 8 19a8 8 0 0 1-16 0c0-6 2-11 8-19z" fill="#fff6d8"/><path d="M175 245v42M192 245v8M209 245v42" stroke="#2b231e" stroke-width="3.4"/><path d="M170 287h44l-4 8h-36z" fill="#4a4039"/></g>
</svg>`;

const cameo = (inner: string) => `<svg viewBox="0 0 96 96" class="cameo"><defs><radialGradient id="cm-b" cx=".4" cy=".32"><stop offset="0" stop-color="#3a2b1f"/><stop offset="1" stop-color="#0f0b09"/></radialGradient><linearGradient id="cm-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0cf94"/><stop offset=".45" stop-color="#8f6a3a"/><stop offset="1" stop-color="#4b341d"/></linearGradient></defs><circle cx="48" cy="48" r="45" fill="url(#cm-b)" stroke="url(#cm-r)" stroke-width="3.500"/><circle cx="48" cy="48" r="39.500" fill="none" stroke="#a37c46" stroke-width="1" stroke-dasharray="1 4.200" stroke-linecap="round"/>${inner}</svg>`;
/** Each of them by what is on their table. By NpcId. */
export const CAMEO: readonly string[] = ['',
  // Ida: the second cup, poured.
  cameo('<path d="M26 44h38c0 17-6 27-19 27S26 61 26 44z" fill="#e9dcc0"/><path d="M52 44h12c0 17-6 27-19 27 9-4 7-20 7-27z" fill="#b89d72"/><path d="M63 48c9-2 13 2 11 8-2 5-7 7-13 7" fill="none" stroke="#d3bd94" stroke-width="3.500"/><path d="M20 74h50c-3 5-12 6-25 6s-22-1-25-6z" fill="#cdb78d"/><path d="M38 36c-5-6 4-8 0-15M50 37c-5-6 4-9 0-17" fill="none" stroke="#ffb865" stroke-width="2.600" stroke-linecap="round" stroke-opacity=".8"/>'),
  // Bess: a needle through black cloth.
  cameo('<path d="M22 60c12-7 22 5 33-2 8-5 13-3 19 0v16c-8 8-44 8-52 0z" fill="#594334"/><path d="M22 60c12-7 22 5 33-2 8-5 13-3 19 0" fill="none" stroke="#a5835c" stroke-width="2"/><path d="M70 18L36 66" stroke="#efe3c8" stroke-width="3.400" stroke-linecap="round"/><ellipse cx="68" cy="21" rx="1.500" ry="4" transform="rotate(35 68 21)" fill="#17110d"/><path d="M68 21c-16-10-38-2-32 12 4 9 18 6 15-1-3-6-14-3-20 6-5 8-3 17-1 22" fill="none" stroke="#e08b3c" stroke-width="2.400" stroke-linecap="round"/>'),
  // Tobit: three balls on a bar.
  cameo('<path d="M48 18v10M28 34h40" stroke="#b38a4f" stroke-width="3.400" stroke-linecap="round"/><path d="M48 28c-10 0-20 2-20 14M48 28c10 0 20 2 20 14M48 28v26" fill="none" stroke="#b38a4f" stroke-width="2.800"/><g fill="#d69a45"><circle cx="28" cy="51" r="10"/><circle cx="68" cy="51" r="10"/><circle cx="48" cy="64" r="11"/></g><g fill="none" stroke="#ffe2a6" stroke-width="2.200" stroke-linecap="round"><path d="M21.500 49a7 7 0 0 1 5-5M61.500 49a7 7 0 0 1 5-5M40.500 62a8 8 0 0 1 5.500-6"/></g>'),
  // Maud: two candles still on the one wick, as they come out of the pot.
  cameo('<path d="M36 34c0-14 24-14 24 0" fill="none" stroke="#c9a56b" stroke-width="2.600"/><path d="M48 15v9" stroke="#c9a56b" stroke-width="2.600" stroke-linecap="round"/><path d="M31 38c0-3 10-3 10 0l2 34c0 5-14 5-14 0z" fill="#eadbb6"/><path d="M55 38c0-3 10-3 10 0l2 34c0 5-14 5-14 0z" fill="#eadbb6"/><path d="M38 37l5 35c0 3-3 4-6 4 2-12 2-27 1-39zM62 37l5 35c0 3-3 4-6 4 2-12 2-27 1-39z" fill="#b2935f"/><path d="M33 75c0 5-1 7 2 7s2-2 2-6M59 75c0 3-1 5 1.500 5s2-2 2-5" fill="#eadbb6"/>'),
];

/** Maud's pot, from the front: iron, on three feet, brim full. The wax is its own group, so that it can rise. */
export const POT = `<svg viewBox="0 0 360 190" class="iron" preserveAspectRatio="xMidYMax meet"><defs>
<linearGradient id="pt-i" x1="0" x2="1"><stop offset="0" stop-color="#0e0b0a"/><stop offset=".3" stop-color="#3c332c"/><stop offset=".42" stop-color="#5b4c40"/><stop offset=".7" stop-color="#241d19"/><stop offset="1" stop-color="#0c0908"/></linearGradient>
<radialGradient id="pt-w" cx=".42" cy=".3" r=".75"><stop offset="0" stop-color="#fff0c6"/><stop offset=".45" stop-color="#e7c988"/><stop offset="1" stop-color="#9a6d35"/></radialGradient>
<radialGradient id="pt-f"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".8"/><stop offset="1" stop-color="#ff6a14" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="180" cy="176" rx="150" ry="22" fill="url(#pt-f)" class="fire"/>
<path d="M92 156l-14 30h12l18-26zM268 156l14 30h-12l-18-26z" fill="#15100e"/>
<path d="M44 48c-22 0-30 14-26 28 4 13 16 16 28 13M316 48c22 0 30 14 26 28-4 13-16 16-28 13" fill="none" stroke="#2f2722" stroke-width="8"/>
<path d="M34 40c0 90 48 132 146 132s146-42 146-132z" fill="url(#pt-i)"/>
<path d="M70 152c24 14 60 20 110 20s86-6 110-20" fill="none" stroke="#ff9a45" stroke-width="2.500" stroke-opacity=".7"/>
<ellipse cx="180" cy="40" rx="152" ry="25" fill="#1a1411"/><ellipse cx="180" cy="38" rx="152" ry="25" fill="none" stroke="#7d6a57" stroke-width="3"/>
<ellipse cx="180" cy="42" rx="138" ry="19" fill="url(#pt-w)" class="wax"/><path d="M92 44c18-6 40-8 62-7M210 50c22 0 40-2 56-6" fill="none" stroke="#fff6da" stroke-width="2.200" stroke-linecap="round" stroke-opacity=".65"/>
<path d="M96 60c0 0-2 22 0 34 2 8 11 8 12 0 1-10-1-20 0-31zM118 63c0 0 0 9 1 15 1 6 8 6 8 0l1-13z" fill="#d9bb7e"/></svg>`;
