// Every level grows a flower from a South Indian garden or flower market.
// Jasmine and marigold come up most often. Colours change on each round.

const ROUND = [
  'jasmine', 'marigold', 'hibiscus', 'sunflower', 'lotus',
  'night jasmine', 'crossandra', 'marigold', 'bougainvillea', 'jasmine',
  'plumeria', 'water lily', 'ixora', 'dahlia', 'marigold',
  'crape jasmine', 'rose', 'glory lily', 'jasmine', 'chrysanthemum',
  'periwinkle', 'butterfly pea', 'marigold', 'oleander', 'champak',
  'december flower',
];

// Up to version 5 there were fewer kinds. Flowers grown then stay as they were.
const FIRST_ROUND = [
  'jasmine', 'marigold', 'hibiscus', 'lotus', 'jasmine',
  'crossandra', 'marigold', 'plumeria', 'ixora', 'jasmine',
  'chrysanthemum', 'marigold', 'rose', 'butterfly pea', 'champak',
];

const path = (d, fill, stroke = 'none', width = 0.7) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;

// A piece that opens from its own centre when a level is finished.
const place = (x, y, turn, scale, inside, i = 0) =>
  `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${scale})">` +
  `<g class="petal" style="--i:${i}">${inside}</g></g>`;

const ring = (count, inside, { offset = 0, scale = 1, delay = 0 } = {}) =>
  Array.from({ length: count }, (_, i) =>
    place(0, 0, offset + (360 / count) * i, scale, inside, delay + (i % 6)),
  ).join('');

const leaves = (angles, length = 48, width = 13, fill = '#3f8a4c') =>
  angles
    .map((angle) =>
      place(0, 0, angle, 1,
        path(`M0 0C${width} ${-length * 0.3} ${width} ${-length * 0.7} 0 ${-length}C${-width} ${-length * 0.7} ${-width} ${-length * 0.3} 0 0Z`, fill) +
        path(`M0 -6V${-length * 0.9}`, 'none', '#8cc28f', 1)),
    )
    .join('');

const jasmineBloom = (x, y, scale, turn, i) =>
  place(x, y, turn, scale,
    Array.from({ length: 7 }, (_, k) =>
      `<g transform="rotate(${k * 51.4})">${path('M0 -2C10 -8 11 -20 0 -27C-11 -20 -10 -8 0 -2Z', '#fffdf4', '#b9c9a5')}</g>`).join('') +
    Array.from({ length: 5 }, (_, k) =>
      `<g transform="rotate(${k * 72 + 20})">${path('M0 0C7 -4 8 -12 0 -16C-8 -12 -7 -4 0 0Z', '#ffffff', '#c9d5b4')}</g>`).join('') +
    '<circle r="3" fill="#f1e6a6"/>', i);

const jasmineBud = (x, y, turn, i) =>
  place(x, y, turn, 1,
    path('M0 4V-6', 'none', '#6aa564', 2.4) +
    path('M0 -4C7 -8 7 -17 0 -23C-7 -17 -7 -8 0 -4Z', '#fffdf4', '#b9c9a5'), i);

function marigoldHead([light, dark, edge]) {
  const petal = (r, w) =>
    `M0 0L${-w} ${-r * 0.8}Q${-w * 1.15} ${-r * 1.03} ${-w * 0.35} ${-r * 0.95}Q0 ${-r * 1.07} ${w * 0.35} ${-r * 0.95}Q${w * 1.15} ${-r * 1.03} ${w} ${-r * 0.8}Z`;
  return [[44, 15, 9.5], [37, 13, 8.8], [30, 11, 8.4], [23, 9, 8], [16, 7, 7]]
    .map(([r, count, w], i) =>
      ring(count, path(petal(r, w), i % 2 ? light : dark, edge, 0.8), { offset: i * 13, delay: i * 2 }))
    .join('') +
    // The tightly folded middle.
    `<circle r="9" fill="${light}" stroke="${edge}" stroke-width="0.8"/>` +
    `<path d="M-5 -2Q-2 -6 1 -3Q4 -6 6 -1M-6 3Q-3 -1 0 2Q3 -1 5 4M-2 6Q0 3 3 6" fill="none" stroke="${edge}" stroke-width="1" stroke-linecap="round"/>`;
}

const MARIGOLDS = [
  ['#ffa41c', '#f28a0f', '#c9620a'],
  ['#ffd23a', '#f9bd1a', '#cf8d08'],
  ['#f7802a', '#e4631a', '#ae420c'],
];

const DRAW = {
  jasmine: (v) =>
    leaves([-58, 2, 62, 118, 180, 238].map((a) => a + (v % 3) * 14), 49, 17, '#357a45') +
    jasmineBud(-22, 20, -128, 1) + jasmineBud(23, 21, 126, 2) +
    jasmineBloom(-15, -13, 0.92, 0, 2) + jasmineBloom(19, -9, 0.82, 24, 4) + jasmineBloom(1, 18, 0.88, 12, 6),

  marigold: (v) => marigoldHead(MARIGOLDS[v % 3]),

  hibiscus: (v) => {
    const [main, vein, throat] = [
      ['#d9263a', '#a81428', '#7d0c1f'],
      ['#ee6f93', '#cc4872', '#a11f4c'],
      ['#f6bf3c', '#d99a1c', '#b3261e'],
    ][v % 3];
    return (
      leaves([-95, 85, 155], 48, 13) +
      ring(5,
        path('M0 -2C13 -6 27 -22 21 -37C17 -46 8 -41 0 -46C-8 -41 -17 -46 -21 -37C-27 -22 -13 -6 0 -2Z', main, vein, 0.9) +
        path('M0 -8V-37M0 -14L9 -34M0 -14L-9 -34', 'none', vein, 0.9)) +
      `<circle class="heart" r="8" fill="${throat}"/>` +
      place(0, 0, 38, 1,
        path('M0 0Q4 -18 0 -33', 'none', '#ffe3c2', 3.2) +
        [[0, -36], [-4, -32], [4, -32], [-3, -26], [5, -25]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3" fill="#ffd23a"/>`).join(''), 7)
    );
  },

  lotus: (v) => {
    const [back, mid, front, edge] = [
      ['#e0709a', '#ee93b3', '#f8bccf', '#c24a78'],
      ['#ecc9d4', '#f8e4ea', '#fffafb', '#cf8ba1'],
    ][v % 2];
    const petal = (angle, length, width, fill, i) =>
      place(0, 27, angle, 1,
        path(`M0 0C${width} ${-length * 0.3} ${width} ${-length * 0.68} 0 ${-length}C${-width} ${-length * 0.68} ${-width} ${-length * 0.3} 0 0Z`, fill, edge, 0.9), i);
    return (
      '<ellipse cy="31" rx="46" ry="11" fill="#3f8a4c"/><path d="M0 31L-12 41M0 31L14 41M0 31L-36 35M0 31L36 35" stroke="#8cc28f" stroke-width="1" fill="none"/>' +
      petal(-24, 66, 13, back, 6) + petal(24, 66, 13, back, 6) + petal(0, 70, 14, back, 5) +
      petal(-74, 50, 12, mid, 4) + petal(74, 50, 12, mid, 4) + petal(-49, 59, 13, mid, 3) + petal(49, 59, 13, mid, 3) +
      petal(-32, 47, 13, front, 2) + petal(32, 47, 13, front, 2) + petal(-12, 50, 13, front, 1) + petal(12, 50, 13, front, 1)
    );
  },

  crossandra: (v) => {
    const [main, edge] = [['#f98f55', '#d5642b'], ['#fbb04a', '#d98317'], ['#f2705a', '#c44634']][v % 3];
    const fan = [-76, -38, 0, 38, 76]
      .map((a) => `<g transform="rotate(${a})">${path('M0 0C4 -6 11 -14 7 -21C4 -25 -4 -25 -7 -21C-11 -14 -4 -6 0 0Z', main, edge)}</g>`)
      .join('');
    return (
      leaves([-90, 90, 0, 180], 49, 11) +
      Array.from({ length: 5 }, (_, i) => {
        const a = (i * 72 * Math.PI) / 180;
        return place(Math.sin(a) * 13, -Math.cos(a) * 13, i * 72, 1.3, `${fan}<circle r="2.6" fill="#ffe27a"/>`, i + 2);
      }).join('') +
      '<circle class="heart" r="8" fill="#5e9e52"/><path d="M0 -6V6M-5 -3L5 3M5 -3L-5 3" stroke="#a9d394" stroke-width="1.2" fill="none"/>'
    );
  },

  plumeria: (v) => {
    const [main, glow, edge] = [['#fffdf6', '#fbcf4a', '#cfc4a0'], ['#f9c3cf', '#fbc04a', '#d98a9c']][v % 2];
    return (
      leaves([-20, 100, 220], 50, 13) +
      ring(5,
        path('M0 0C17 -6 26 -27 11 -43C-3 -47 -13 -27 0 0Z', main, edge, 0.9) +
        path('M0 0C8 -5 12 -14 5 -23C-1 -24 -5 -13 0 0Z', glow))
    );
  },

  ixora: (v) => {
    const [main, other, edge] = [['#e23b2e', '#f0573f', '#a81f18'], ['#f58a2c', '#ffa84a', '#c05f0e'], ['#ec6a8c', '#f58ba6', '#bb3d62']][v % 3];
    const spots = [[0, 0]];
    for (const [radius, count] of [[15, 6], [29, 12]]) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + radius;
        spots.push([Math.cos(a) * radius, Math.sin(a) * radius]);
      }
    }
    const floret = (fill) =>
      [0, 90, 180, 270].map((a) => `<g transform="rotate(${a})">${path('M0 0C5 -3 5 -8 0 -11C-5 -8 -5 -3 0 0Z', fill, edge, 0.6)}</g>`).join('') +
      '<circle r="1.5" fill="#ffe27a"/>';
    return (
      leaves([-45, 45, 135, 225], 50, 15) +
      spots.map(([x, y], i) => place(x, y, i * 31, 1, floret(i % 2 ? main : other), Math.floor(i / 2))).reverse().join('')
    );
  },

  chrysanthemum: (v) => {
    const [a, b, edge] = [['#ffdf4f', '#fbc926', '#cf9a0c'], ['#fffef8', '#f3eed8', '#bdb48c'], ['#b678cf', '#9d5bbb', '#743892']][v % 3];
    const petal = (r, w) => `M0 0C${w} ${-r * 0.4} ${w * 1.3} ${-r * 0.9} 0 ${-r}C${-w * 1.3} ${-r * 0.9} ${-w} ${-r * 0.4} 0 0Z`;
    return [[46, 20, 4.6], [38, 17, 4.6], [29, 14, 4.4], [20, 10, 4.2], [12, 7, 3.6]]
      .map(([r, count, w], i) => ring(count, path(petal(r, w), i % 2 ? a : b, edge, 0.7), { offset: i * 10, delay: i * 2 }))
      .join('');
  },

  rose: (v) => {
    const [tones, edge] = [
      [['#f7a8bd', '#f28fab', '#ea7397', '#dc5782'], '#b93a66'],
      [['#e0445a', '#d13049', '#bb1f3a', '#9f142e'], '#780b20'],
    ][v % 2];
    const petal = (r) => `M0 0C${r * 0.55} ${-r * 0.2} ${r * 0.85} ${-r * 0.75} ${r * 0.4} ${-r * 0.95}Q0 ${-r * 1.08} ${-r * 0.4} ${-r * 0.95}C${-r * 0.85} ${-r * 0.75} ${-r * 0.55} ${-r * 0.2} 0 0Z`;
    return (
      leaves([-70, 50, 170], 50, 14) +
      [42, 33, 24, 15].map((r, i) => ring(5, path(petal(r), tones[i], edge, 0.8), { offset: i * 34, delay: i * 2 })).join('') +
      `<path class="heart" d="M-4 1C-4 -5 4 -5 4 0C4 4 -1 4 -1 1" fill="none" stroke="${edge}" stroke-width="1.3" stroke-linecap="round"/>`
    );
  },

  'butterfly pea': (v) => {
    const [main, edge, soft] = [['#3b46b5', '#272f86', '#6f7ce0'], ['#7a5cc4', '#553a99', '#a68fe0']][v % 2];
    return (
      leaves([-120, 120, -55, 55], 48, 12) +
      place(0, 30, 0, 1,
        path('M0 6C-30 -2 -46 -40 -28 -62C-18 -74 -6 -68 0 -72C6 -68 18 -74 28 -62C46 -40 30 -2 0 6Z', main, edge, 1) +
        path('M0 0C-20 -10 -26 -36 -17 -50M0 0C20 -10 26 -36 17 -50M0 -40V-64', 'none', soft, 1.2) +
        path('M0 2C-13 -8 -14 -30 0 -42C14 -30 13 -8 0 2Z', '#fff3c4', '#f1cf5c', 1.4), 1) +
      place(0, 30, 0, 1, path('M0 4C-11 0 -11 -14 0 -20C11 -14 11 0 0 4Z', soft, edge, 0.9), 5)
    );
  },

  champak: (v) => {
    const [a, b, edge] = [['#fbb52e', '#f39a17', '#bf7008'], ['#fff3cf', '#f8e3a6', '#c7a958']][v % 2];
    const petal = 'M0 0C6 -10 11 -30 2 -46C-6 -38 -8 -14 0 0Z';
    return (
      leaves([-60, 60, 180], 50, 14) +
      ring(8, path(petal, b, edge, 0.9)) +
      ring(6, path(petal, a, edge, 0.9), { offset: 20, scale: 0.72, delay: 4 }) +
      '<circle class="heart" r="5" fill="#86a84a"/>'
    );
  },

  'night jasmine': () => {
    const petal = path('M0 0C3 -7 10 -13 8 -22C5 -23 3 -20 1 -24C-3 -23 -8 -20 -7 -14C-5 -8 -3 -4 0 0Z', '#fffdf6', '#c9c2a8', 0.8);
    const bloom = (x, y, scale, turn, i) =>
      place(x, y, turn, scale,
        Array.from({ length: 7 }, (_, k) => `<g transform="rotate(${k * 51.4})">${petal}</g>`).join('') +
        '<circle r="6.5" fill="#f2711f"/><circle r="2.6" fill="#b8420c"/>', i);
    return (
      leaves([-90, -28, 32, 92, 150, 210], 49, 15, '#4c8f4a') +
      bloom(-15, -16, 0.95, 0, 1) + bloom(20, -8, 0.85, 20, 3) + bloom(-4, 20, 0.95, 38, 5)
    );
  },

  'water lily': (v) => {
    const [out, mid, inner, edge] = [['#8a7be0', '#a79bee', '#cdc6fa', '#5a4bb0'], ['#e8598f', '#f283ab', '#fbb9d0', '#b0305f'], ['#f3f0ff', '#ffffff', '#fffbe8', '#a9a3c9']][v % 3];
    const petal = (r, w) => `M0 0C${w} ${-r * 0.35} ${w} ${-r * 0.7} 0 ${-r}C${-w} ${-r * 0.7} ${-w} ${-r * 0.35} 0 0Z`;
    return (
      path('M0 0L-9 -49A49 49 0 1 0 9 -49Z', '#3f8a4c', '#2c6a38', 1) +
      path('M0 0L-34 -30M0 0L-46 4M0 0L-30 34M0 0V46M0 0L30 34M0 0L46 4M0 0L34 -30', 'none', '#7dbb80', 1) +
      ring(10, path(petal(44, 10), out, edge, 0.9), { delay: 4 }) +
      ring(10, path(petal(35, 9), mid, edge, 0.9), { offset: 18, delay: 2 }) +
      ring(8, path(petal(24, 7), inner, edge, 0.8)) +
      `<g class="heart">${Array.from({ length: 12 }, (_, k) => `<path d="M0 0V-11" transform="rotate(${k * 30})" stroke="#f0a818" stroke-width="2.4" stroke-linecap="round"/>`).join('')}<circle r="5" fill="#ffd84a"/></g>`
    );
  },

  sunflower: (v) => {
    const [a, b, edge] = [['#ffc91f', '#f7ac12', '#c67d08'], ['#ffdf55', '#ffc72e', '#c98f0f']][v % 2];
    const petal = 'M0 -10C9 -22 8 -38 0 -47C-8 -38 -9 -22 0 -10Z';
    // Seeds lie in the spiral that real ones do.
    const seeds = Array.from({ length: 60 }, (_, k) => {
      const [r, a] = [Math.sqrt(k + 0.5) * 2.25, k * 2.39996];
      return `<circle cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(Math.sin(a) * r).toFixed(1)}" r="1" fill="${k < 22 ? '#a8763a' : '#3d2210'}"/>`;
    }).join('');
    return (
      ring(16, path(petal, b, edge, 0.8), { delay: 3 }) + ring(16, path(petal, a, edge, 0.8), { offset: 11, scale: 0.92 }) +
      `<g class="heart"><circle r="19" fill="#6d421c" stroke="#4a2a0e"/>${seeds}</g>`
    );
  },

  bougainvillea: (v) => {
    const [main, vein, edge] = [['#d62f8a', '#f27dbb', '#97195c'], ['#f2793a', '#ffb98a', '#b3470f'], ['#a13fc0', '#d18ce6', '#6d2387']][v % 3];
    const bract = path('M0 1C15 -5 18 -18 0 -29C-18 -18 -15 -5 0 1Z', main, edge, 0.9) + path('M0 -3V-24M0 -9L7 -16M0 -9L-7 -16', 'none', vein, 0.9);
    const tuft = (x, y, scale, turn, i) =>
      place(x, y, turn, scale,
        [0, 120, 240].map((a) => `<g transform="rotate(${a})">${bract}</g>`).join('') +
        [20, 140, 260].map((a) => `<g transform="rotate(${a})">${path('M0 0V-9', 'none', '#f7e6b0', 1.8)}<circle cy="-10" r="3" fill="#fffdf2" stroke="#d8c07c" stroke-width="0.6"/></g>`).join(''), i);
    return (
      leaves([-70, -5, 60, 125, 190, 250], 49, 14) +
      tuft(-21, 14, 0.82, 40, 1) + tuft(21, 15, 0.82, 80, 2) + tuft(0, -20, 0.86, 0, 3) + tuft(0, 4, 0.72, 60, 5)
    );
  },

  'crape jasmine': () =>
    leaves([-72, 0, 72, 144, 216], 50, 15, '#2c7440') +
    ring(5, path('M0 0C8 -8 23 -16 22 -30C20 -36 14 -33 11 -39C5 -43 1 -36 -4 -38C-12 -32 -7 -10 0 0Z', '#ffffff', '#b5c0ad', 0.9) + path('M1 -6C5 -14 9 -20 11 -29', 'none', '#d6decf', 1), { offset: 30 }) +
    '<circle class="heart" r="6" fill="#f3e58c"/><circle r="2.2" fill="#a9b04a"/>',

  dahlia: (v) => {
    const [a, b, edge] = [['#e2557f', '#c9356a', '#8a1a43'], ['#f7a13a', '#ee7f22', '#ad4f08'], ['#9a4fc4', '#7f36ab', '#521b77']][v % 3];
    const petal = (r, w) => `M0 0L${-w * 0.7} ${-r * 0.5}C${-w * 1.4} ${-r * 0.85} ${-w * 0.4} ${-r * 0.95} 0 ${-r}C${w * 0.4} ${-r * 0.95} ${w * 1.4} ${-r * 0.85} ${w * 0.7} ${-r * 0.5}Z`;
    return (
      [[47, 14, 7.5], [39, 14, 6.6], [31, 12, 6], [23, 10, 5.4], [15, 8, 4.4]]
        .map(([r, count, w], i) => ring(count, path(petal(r, w), i % 2 ? a : b, edge, 0.8) + path(`M0 ${-r * 0.6}V${-r * 0.9}`, 'none', edge, 0.6), { offset: i * 13, delay: i * 2 }))
        .join('') + `<circle class="heart" r="5" fill="${a}" stroke="${edge}" stroke-width="0.8"/>`
    );
  },

  'glory lily': (v) => {
    const [tip, edge] = [['#d92b2b', '#8f1414'], ['#e8541e', '#a33208']][v % 2];
    return (
      leaves([-30, 90, 210], 50, 9) +
      ring(6,
        path('M0 0C7 -6 3 -12 8 -17C12 -23 5 -27 9 -33C10 -40 4 -43 0 -49C-4 -43 -10 -40 -8 -33C-12 -27 -4 -23 -8 -17C-10 -12 -4 -6 0 0Z', '#ffc928', edge, 0.9) +
        path('M0 -13C5 -18 2 -24 5.5 -31C6 -38 3 -42 0 -47C-3 -42 -6 -38 -5 -31C-8 -25 -2 -19 0 -13Z', tip)) +
      ring(6, path('M0 0Q3 -12 0 -23', 'none', '#b9cf5a', 1.4) + '<ellipse cy="-24" rx="4.4" ry="1.7" fill="#8a4a12"/>', { offset: 30, delay: 5 }) +
      '<circle class="heart" r="5" fill="#8fb544"/>'
    );
  },

  periwinkle: (v) => {
    const [main, eye, edge] = [['#ee86b7', '#a81a5c', '#bd4f86'], ['#fffafc', '#d92f6d', '#c7a9b5'], ['#b58be8', '#5f2a9c', '#7d52b4']][v % 3];
    return (
      leaves([-36, 36, 108, 180, 252], 50, 14, '#357a45') +
      ring(5, path('M0 0C10 -6 27 -19 23 -35C14 -45 -8 -45 -16 -36C-19 -22 -8 -8 0 0Z', main, edge, 0.9) + path('M0 0C6 -5 9 -10 7 -15C3 -18 -4 -18 -6 -15C-7 -10 -4 -5 0 0Z', eye)) +
      '<circle class="heart" r="3" fill="#ffe27a"/>'
    );
  },

  oleander: (v) => {
    const [main, inner, edge] = [['#f27fa0', '#fbc0cf', '#bf4269'], ['#fbe07a', '#fff3bd', '#c29a24'], ['#fffaf7', '#ffeef0', '#c9b1b1']][v % 3];
    return (
      leaves([-80, -40, 0, 40, 80, 130, 180, 230], 50, 6.5, '#4b8a52') +
      ring(5, path('M0 0C5 -10 22 -16 25 -31C21 -43 5 -42 -4 -37C-12 -30 -8 -10 0 0Z', main, edge, 0.9)) +
      ring(5, path('M0 0C5 -4 9 -10 7 -17L4 -14L2 -20L-1 -15L-5 -17C-7 -10 -4 -4 0 0Z', inner, edge, 0.7), { offset: 16, delay: 5 }) +
      `<circle class="heart" r="3" fill="${edge}"/>`
    );
  },

  'december flower': (v) => {
    const [main, soft, edge] = [['#8d62cf', '#bfa1ec', '#5b3799'], ['#e06aa6', '#f5abcf', '#a33a72'], ['#fdfbff', '#e6def5', '#a79bc0']][v % 3];
    const petal = path('M0 0C5 -6 12 -13 9 -22C4 -27 -4 -27 -9 -22C-12 -13 -5 -6 0 0Z', main, edge, 0.9) + path('M0 -5V-19', 'none', soft, 1.6);
    const bloom = (x, y, scale, turn, i) =>
      place(x, y, turn, scale,
        [0, 72, 144, 216, 288].map((a) => `<g transform="rotate(${a})">${petal}</g>`).join('') +
        `<circle r="4" fill="${edge}"/>` + path('M0 0L-4 -10M0 0L4 -10', 'none', '#fff6d8', 1.4) + '<circle cx="-4" cy="-11" r="1.8" fill="#ffe27a"/><circle cx="4" cy="-11" r="1.8" fill="#ffe27a"/>', i);
    return (
      leaves([-90, -30, 30, 90, 150, 210], 50, 14, '#3a7f48') +
      bloom(-18, 11, 0.88, 10, 1) + bloom(18, 13, 0.88, 40, 3) + bloom(0, -17, 0.96, 0, 5)
    );
  },
};

export const FLOWER_KINDS = Object.keys(DRAW);
export const flowerArt = (kind, variant = 0) => DRAW[kind](variant);
export const flowerName = (n, early = false) => {
  const round = early ? FIRST_ROUND : ROUND;
  return round[(n - 1) % round.length];
};

const wrap = (art) => `<svg class="flower" viewBox="-50 -50 100 100" aria-hidden="true">${art}</svg>`;

export function flowerSvg(n, early = false) {
  const order = early ? FIRST_ROUND : ROUND;
  const slot = (n - 1) % order.length;
  const round = Math.floor((n - 1) / order.length);
  // Repeats within a round also differ, so two marigolds in a row never match.
  const earlier = order.slice(0, slot).filter((kind) => kind === order[slot]).length;
  return wrap(flowerArt(order[slot], round + earlier));
}

// A thoranam: mango leaves and marigolds on a string, as hung over a doorway.
export function garlandSvg() {
  const width = 390;
  const swags = 3;
  const ropeY = (x) => {
    const t = ((x / width) * swags) % 1;
    return 8 + 4 * t * (1 - t) * 22;
  };
  let string = `M0 ${ropeY(0)}`;
  for (let x = 5; x <= width; x += 5) string += `L${x} ${ropeY(x).toFixed(1)}`;
  const count = 24;
  let hanging = '';
  let heads = '';
  for (let i = 0; i <= count; i++) {
    const x = (width / count) * i;
    const y = ropeY(x === width ? 0 : x);
    if (i % 2) {
      const length = 40 + (i % 4);
      hanging +=
        `<g transform="translate(${x} ${y.toFixed(1)}) rotate(${((i * 37) % 9) - 4})"><g class="breeze" style="--i:${i}">` +
        path(`M0 0C11 ${length * 0.25} 9 ${length * 0.7} 0 ${length}C-9 ${length * 0.7} -11 ${length * 0.25} 0 0Z`, i % 4 === 1 ? '#2f7a45' : '#46935a') +
        path(`M0 4V${length * 0.88}`, 'none', '#93c79a', 1) + '</g></g>';
    } else {
      heads += `<g transform="translate(${x} ${y.toFixed(1)}) scale(${i % 8 ? 0.24 : 0.33})">${marigoldHead(MARIGOLDS[(i / 2) % 2])}</g>`;
    }
  }
  // Jasmine strands with a marigold at the end, where the string is tied up.
  let strands = '';
  for (const x of [130, 260]) {
    strands += `<g class="breeze" style="--i:${x / 20};transform-origin:${x}px 18px">`;
    for (let k = 0; k < 6; k++) strands += jasmineBloom(x, 24 + k * 9, 0.22, k * 25, 0);
    strands += `<g transform="translate(${x} 82) scale(0.23)">${marigoldHead(MARIGOLDS[2])}</g></g>`;
  }
  return (
    `<svg viewBox="0 0 ${width} 96" aria-hidden="true">` +
    path(string, 'none', '#b98a3a', 1.6) + hanging + strands + heads + '</svg>'
  );
}
