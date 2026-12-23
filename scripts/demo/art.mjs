// Ilustrații originale, desenate din cod pentru datele demo. Nu folosesc fotografii sau persoane reale.
const S = (body, bg, w = 1200, h = 900) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="${w}" height="${h}"><rect width="1200" height="900" fill="${bg}"/>${body}</svg>`;
const ell = (x, y, rx, ry, f, t = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${t}/>`;
const p = (d, f, t = '') => `<path d="${d}" fill="${f}" ${t}/>`;
const line = (d, c, w = 8) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const at = (x, y, s, body, flip = false) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">${body}</g>`;
const eye = (x, y, r = 9) => ell(x, y, r, r * 1.15, '#1d1a22') + ell(x + r * 0.35, y - r * 0.4, r * 0.32, r * 0.32, '#fff');

export function dogSit({ c = '#c98a4b', d = '#8f5a2b', l = '#f3dcc0', ears = 'jos', collar = '#2446a8', spot = false } = {}) {
  const ear =
    ears === 'sus'
      ? p('M-92 -330 L-120 -450 L-30 -385Z', d) + p('M92 -330 L120 -450 L30 -385Z', d)
      : p('M-92 -368 C-160 -380 -172 -280 -140 -218 C-108 -206 -92 -260 -84 -320Z', d) +
        p('M92 -368 C160 -380 172 -280 140 -218 C108 -206 92 -260 84 -320Z', d);
  return (
    ell(0, 8, 165, 20, '#1b1b2e', 'opacity=".13"') +
    line('M105 -40 C175 -45 200 -110 180 -160', c, 30) +
    p('M-112 0 C-150 -120 -96 -232 0 -240 C96 -232 150 -120 112 0Z', c) +
    p('M-52 -10 C-64 -110 -36 -190 0 -196 C36 -190 64 -110 52 -10Z', l) +
    ell(-62, -8, 44, 22, l) +
    ell(62, -8, 44, 22, l) +
    p('M-108 -300 C-108 -402 108 -402 108 -300 C108 -216 62 -184 0 -184 C-62 -184 -108 -216 -108 -300Z', c) +
    (spot ? ell(46, -318, 42, 46, d) : '') +
    p('M-22 -384 C-16 -320 -58 -300 -58 -254 C-58 -210 -30 -192 0 -192 C30 -192 58 -210 58 -254 C58 -300 16 -320 22 -384Z', l) +
    ear +
    eye(-46, -304, 12) +
    eye(46, -304, 12) +
    ell(0, -258, 21, 15, '#2a2330') +
    line('M0 -244 V-226 M0 -226 C-10 -212 -26 -212 -32 -222 M0 -226 C10 -212 26 -212 32 -222', '#2a2330', 5) +
    p('M-68 -196 C-30 -170 30 -170 68 -196 L62 -176 C28 -150 -28 -150 -62 -176Z', collar) +
    ell(0, -154, 13, 13, '#ffc83a')
  );
}
export function dogLie({ c = '#4d4a57', d = '#33303c', l = '#c9c4cf', collar = '#c2412d' } = {}) {
  return (
    ell(20, 12, 290, 20, '#1b1b2e', 'opacity=".13"') +
    line('M240 -60 C300 -80 320 -40 290 -14', c, 28) +
    p('M-120 0 C-130 -130 40 -168 160 -140 C260 -118 276 -30 256 0Z', c) +
    p('M-190 0 C-196 -34 -90 -44 -60 -14 L-50 0Z', l) +
    p('M120 0 C120 -60 230 -70 246 -14 L240 0Z', d) +
    p('M-226 -120 C-230 -210 -70 -230 -56 -130 C-50 -62 -96 -40 -146 -40 C-196 -40 -222 -70 -226 -120Z', c) +
    p('M-218 -92 C-214 -116 -160 -124 -152 -92 C-150 -58 -170 -44 -190 -46 C-210 -50 -220 -66 -218 -92Z', l) +
    p('M-96 -186 C-50 -196 -30 -120 -54 -74 C-84 -80 -104 -130 -96 -186Z', d) +
    line('M-178 -132 C-172 -124 -160 -124 -154 -132', '#1d1a22', 6) +
    ell(-206, -98, 15, 12, '#1d1a22') +
    line('M-92 -44 C-70 -56 -58 -76 -54 -96', collar, 16)
  );
}
export function cat({ c = '#8b8794', d = '#5f5b69', l = '#e9e6ee', eyes = '#7fae4f', stripes = true } = {}) {
  return (
    ell(0, 8, 130, 16, '#1b1b2e', 'opacity=".13"') +
    line('M84 -30 C190 -10 196 -130 150 -170', c, 26) +
    p('M-88 0 C-118 -110 -74 -210 0 -214 C74 -210 118 -110 88 0Z', c) +
    p('M-36 0 C-48 -90 -26 -160 0 -164 C26 -160 48 -90 36 0Z', l) +
    ell(-44, -6, 34, 18, l) +
    ell(44, -6, 34, 18, l) +
    p('M-92 -270 L-98 -372 L-34 -326Z', c) +
    p('M92 -270 L98 -372 L34 -326Z', c) +
    p('M-80 -296 L-82 -344 L-50 -322Z', '#e9a9a0') +
    p('M80 -296 L82 -344 L50 -322Z', '#e9a9a0') +
    p('M-100 -260 C-100 -350 100 -350 100 -260 C100 -194 54 -170 0 -170 C-54 -170 -100 -194 -100 -260Z', c) +
    (stripes
      ? line(
          'M0 -324 V-296 M-26 -320 L-20 -298 M26 -320 L20 -298 M-98 -250 L-74 -246 M98 -250 L74 -246 M-88 -112 L-62 -104 M88 -112 L62 -104 M-92 -74 L-64 -70 M92 -74 L64 -70',
          d,
          9,
        )
      : '') +
    p('M0 -238 C-46 -238 -46 -176 0 -174 C46 -176 46 -238 0 -238Z', l) +
    ell(-42, -262, 18, 20, eyes) +
    ell(42, -262, 18, 20, eyes) +
    ell(-42, -262, 6, 16, '#1d1a22') +
    ell(42, -262, 6, 16, '#1d1a22') +
    p('M-11 -230 L11 -230 L0 -217Z', '#c9685f') +
    line('M0 -217 C-6 -204 -20 -204 -24 -212 M0 -217 C6 -204 20 -204 24 -212', '#3a3440', 4) +
    line('M-56 -216 L-116 -226 M-56 -208 L-114 -202 M56 -216 L116 -226 M56 -208 L114 -202', '#fff', 3)
  );
}
export function rabbit({ c = '#d9c3a5', l = '#fff' } = {}) {
  return (
    ell(0, 6, 110, 14, '#1b1b2e', 'opacity=".13"') +
    ell(96, -40, 26, 26, l) +
    p('M-90 0 C-110 -120 -30 -160 30 -140 C110 -120 120 -40 96 0Z', c) +
    p('M-88 -190 C-118 -300 -84 -330 -62 -300 C-46 -270 -50 -220 -56 -186Z', c) +
    p('M-44 -190 C-46 -300 -10 -330 6 -296 C14 -262 -4 -216 -20 -184Z', c) +
    ell(-52, -140, 62, 56, c) +
    ell(-84, -122, 28, 22, l) +
    eye(-64, -156, 9) +
    ell(-104, -130, 8, 6, '#c9685f') +
    ell(-46, -6, 44, 16, l)
  );
}
const windowView = (x, sky = '#bfe0f2', hill = '#7fb58a') =>
  `<g transform="translate(${x} 130)"><rect width="290" height="320" rx="10" fill="#fff"/><rect x="16" y="16" width="258" height="288" fill="${sky}"/><path d="M16 230 C80 190 160 250 274 200 V304 H16Z" fill="${hill}"/><rect x="60" y="180" width="46" height="70" fill="#f2d6a8"/><rect x="118" y="150" width="54" height="100" fill="#e9b98f"/><path d="M145 16 V304 M16 160 H274" stroke="#fff" stroke-width="12"/></g>`;
const plant = (x, y, s = 1, pot = '#c96a45') =>
  at(
    x,
    y,
    s,
    p('M-44 0 L-54 -86 H54 L44 0Z', pot) +
      p('M0 -86 C-10 -190 -120 -190 -108 -262 C-50 -262 -10 -200 0 -120 C10 -220 70 -290 118 -266 C124 -200 20 -180 0 -86Z', '#3f8a5f') +
      p('M0 -96 C-20 -230 -30 -300 10 -340 C46 -290 26 -200 0 -96Z', '#5aa776'),
  );
const sofa = (x, y, c, d) =>
  at(
    x,
    y,
    1,
    p('M-300 0 V-150 C-300 -260 300 -260 300 -150 V0Z', c) +
      `<rect x="-340" y="-140" width="90" height="140" rx="34" fill="${d}"/><rect x="250" y="-140" width="90" height="140" rx="34" fill="${d}"/><rect x="-252" y="-104" width="250" height="80" rx="18" fill="${d}"/><rect x="4" y="-104" width="250" height="80" rx="18" fill="${d}"/><rect x="-280" y="-6" width="26" height="30" fill="#6d4a30"/><rect x="254" y="-6" width="26" height="30" fill="#6d4a30"/>`,
  );
const rug = (c, d) => ell(600, 800, 440, 66, c) + ell(600, 800, 360, 48, d);
const bed = (x, y, c, d) => at(x, y, 1, ell(0, 0, 250, 66, c) + ell(0, -16, 196, 40, d));
const bowl = (x, y, c) => at(x, y, 1, p('M-56 0 L-44 -36 H44 L56 0Z', c) + ell(0, -36, 44, 10, '#7a4a2a'));
const floor = (c) => `<rect y="620" width="1200" height="280" fill="${c}"/>`;
const tree = (x, y, s, c = '#4b9466') =>
  at(
    x,
    y,
    s,
    `<rect x="-14" y="-120" width="28" height="120" fill="#7b5638"/>` +
      ell(0, -200, 92, 104, c) +
      ell(-52, -160, 60, 60, c) +
      ell(54, -160, 62, 62, c),
  );
const fence = () =>
  Array.from({ length: 16 }, (_, i) => `<path d="M${i * 80 + 8} 560 V430 L${i * 80 + 38} 400 L${i * 80 + 68} 430 V560Z" fill="#fff"/>`).join('') +
  `<rect y="450" width="1200" height="18" fill="#e9edf5"/><rect y="520" width="1200" height="18" fill="#e9edf5"/>`;
const park = (sky, grass, path) =>
  `<rect width="1200" height="900" fill="${sky}"/><circle cx="960" cy="170" r="70" fill="#ffd76a"/>` +
  p('M0 480 C300 400 700 500 1200 420 V900 H0Z', '#a9d3a4') +
  p('M0 600 C400 520 800 640 1200 560 V900 H0Z', grass) +
  p('M430 900 C520 760 640 700 1200 640 V720 C800 760 720 820 690 900Z', path);
const blocks = () =>
  [0, 1, 2, 3]
    .map(
      (i) =>
        `<g transform="translate(${60 + i * 150} ${270 - (i % 2) * 40})"><rect width="116" height="260" fill="${['#efc9a6', '#d7dbe9', '#f2e2b5', '#e7b7a2'][i]}"/>${[0, 1, 2, 3, 4].map((r) => [0, 1, 2].map((k) => `<rect x="${14 + k * 34}" y="${20 + r * 46}" width="20" height="26" fill="#6f87a8"/>`).join('')).join('')}</g>`,
    )
    .join('');
export const SCENES = {
  sufragerie: (a) =>
    S(
      floor('#d9b48a') +
        windowView(120) +
        sofa(790, 660, '#e9b23a', '#d39a1f') +
        plant(1110, 700) +
        rug('#2446a8', '#4c6cc7') +
        at(520, 800, 1, dogSit(a)),
      '#f6ead9',
    ),
  canapea: (a) =>
    S(
      floor('#c9a27c') +
        windowView(850, '#cfe6f4') +
        sofa(500, 700, '#5b86b8', '#466f9f') +
        at(500, 612, 0.95, cat(a)) +
        plant(120, 760, 1.1, '#e0a13b'),
      '#e6eef6',
    ),
  curte: (a) =>
    S(
      park('#cfeaf7', '#7dbb78', '#e8d3a8') +
        tree(150, 540, 1.2) +
        tree(1050, 520, 1) +
        fence() +
        at(560, 800, 1.05, dogSit(a)) +
        ell(880, 800, 34, 34, '#c2412d') +
        line('M850 790 C870 806 900 806 912 786', '#fff', 6),
      '#cfeaf7',
    ),
  parc: (a) =>
    S(
      park('#d6ecf6', '#86c07c', '#ead9b6') +
        blocks() +
        tree(900, 560, 1.2) +
        tree(1100, 600, 1.4, '#3f8459') +
        at(420, 810, 1, dogSit(a)) +
        line('M420 650 C520 700 700 500 780 300', '#c2412d', 8),
      '#d6ecf6',
    ),
  culcus: (a) =>
    S(
      floor('#b98f6b') +
        windowView(110, '#f7d9a8', '#8fa9c4') +
        bed(620, 760, '#c2412d', '#f4d9c4') +
        at(620, 748, 1, dogLie(a)) +
        bowl(1010, 800, '#2446a8') +
        plant(1080, 640, 0.8, '#7b6bb0'),
      '#f3dfcf',
    ),
  bucatarie: (a) =>
    S(
      floor('#cfd6e2') +
        `<rect x="0" y="330" width="1200" height="26" fill="#a36f45"/><rect y="356" width="1200" height="264" fill="#8fb7a6"/>` +
        [40, 340, 640, 940]
          .map((x) => `<rect x="${x}" y="380" width="230" height="216" rx="8" fill="#a5c8b8"/><circle cx="${x + 200}" cy="490" r="9" fill="#fff"/>`)
          .join('') +
        plant(160, 330, 0.7) +
        `<rect x="820" y="240" width="90" height="90" rx="12" fill="#ffc83a"/>` +
        at(480, 800, 1.05, cat(a)) +
        bowl(760, 806, '#c2412d') +
        bowl(900, 806, '#2446a8'),
      '#fbf3e4',
    ),
  pervaz: (a) =>
    S(
      windowView(330, '#bfe0f2') +
        `<g transform="translate(-30 -60) scale(1.1)">${windowView(330, '#c9e4f3', '#6aa77b')}</g>` +
        `<rect x="120" y="560" width="960" height="40" rx="8" fill="#fff"/><rect y="600" width="1200" height="300" fill="#dbc3e0"/>` +
        at(700, 562, 0.95, cat(a)) +
        plant(230, 562, 0.75, '#e0a13b'),
      '#ecdff0',
    ),
  pereche: (a) =>
    S(
      floor('#d3ab80') +
        sofa(600, 640, '#4f9a7a', '#3d8063') +
        rug('#f0d9b8', '#e6c898') +
        at(420, 800, 0.95, dogSit(a)) +
        at(770, 800, 0.95, cat({ c: '#e39a4c', d: '#b86f25', l: '#fbe7cf' })) +
        plant(1110, 720),
      '#f8ecd4',
    ),
  iepure: (a) => S(floor('#d8c39d') + windowView(140) + rug('#7b6bb0', '#a99bd6') + at(620, 790, 1.5, rabbit(a)) + plant(1040, 700), '#eae6f5'),
  alee: (a) =>
    S(
      park('#f9dfc1', '#a9b56b', '#eddcc0') +
        tree(180, 600, 1.4, '#d58a3a') +
        tree(1020, 560, 1.2, '#c96a33') +
        tree(820, 500, 0.8, '#e0a13b') +
        at(620, 800, 1, dogSit(a)),
      '#f9dfc1',
    ),
};
const HAIR = ['#3a2a22', '#6b4226', '#c98b3d', '#1f1c24', '#8d4a2f', '#9a96a0'];
export function portrait(i) {
  const skin = ['#f2c9a5', '#e5ae84', '#f6d8bd', '#d99b6c'][i % 4],
    hair = HAIR[i % 6],
    bg = ['#bcd4f3', '#ffe09a', '#c9e7d2', '#f5c8b8', '#d9cdf0'][i % 5],
    top = ['#2446a8', '#c2412d', '#146c4a', '#7b5bb0', '#c98b1f'][(i * 3) % 5];
  const long = i % 2 === 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="600" height="600"><rect width="400" height="400" fill="${bg}"/>${long ? p('M110 170 C100 60 300 60 290 170 L300 300 H100Z', hair) : ''}${p('M60 400 C70 300 150 290 200 290 C250 290 330 300 340 400Z', top)}<rect x="172" y="230" width="56" height="76" rx="26" fill="${skin}"/>${ell(200, 182, 74, 88, skin)}${long ? p('M124 170 C130 90 220 100 270 130 C284 150 280 170 276 180 C270 60 130 50 124 170Z', hair) : p('M122 168 C110 70 290 60 280 168 C262 130 240 120 200 122 C160 120 138 130 122 168Z', hair)}${eye(172, 184, 7)}${eye(228, 184, 7)}${line('M158 164 Q172 156 184 163 M216 163 Q228 156 242 164', hair, 5)}${line('M174 222 Q200 244 226 222', '#8f3b32', 6)}${i % 3 === 1 ? line('M150 186 a22 20 0 1 0 44 0 a22 20 0 1 0 -44 0 M206 186 a22 20 0 1 0 44 0 a22 20 0 1 0 -44 0 M194 184 h12', '#2a2330', 4) : ''}</svg>`;
}
export const DOGS = [
  {},
  { c: '#3d3a45', d: '#25232c', l: '#e8d8c4' },
  { c: '#f0e6d8', d: '#c9a77c', l: '#fff', spot: true },
  { c: '#a8622f', d: '#74401c', l: '#f0d2b0', ears: 'sus', collar: '#146c4a' },
  { c: '#8e8a94', d: '#66626d', l: '#eeeaf0', ears: 'sus', collar: '#c2412d' },
];
export const CATS = [
  {},
  { c: '#e39a4c', d: '#b86f25', l: '#fbe7cf', eyes: '#c7a52c' },
  { c: '#2e2b36', d: '#2e2b36', l: '#45414f', eyes: '#d8b93c', stripes: false },
  { c: '#f3efe9', d: '#d5c9bb', l: '#fff', eyes: '#6aa3cf', stripes: false },
];
