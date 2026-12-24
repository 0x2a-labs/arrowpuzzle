// Every level grows a flower from a South Indian garden or flower market.
// Jasmine and marigold come up most often. Colours change on each round.

const ROUND = [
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
};

export const FLOWER_KINDS = Object.keys(DRAW);
export const flowerArt = (kind, variant = 0) => DRAW[kind](variant);
export const flowerName = (n) => ROUND[(n - 1) % ROUND.length];

const wrap = (art) => `<svg class="flower" viewBox="-50 -50 100 100" aria-hidden="true">${art}</svg>`;

export function flowerSvg(n) {
  const slot = (n - 1) % ROUND.length;
  const round = Math.floor((n - 1) / ROUND.length);
  // Repeats within a round also differ, so two marigolds in a row never match.
  const earlier = ROUND.slice(0, slot).filter((kind) => kind === ROUND[slot]).length;
  return wrap(flowerArt(ROUND[slot], round + earlier));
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
        `<g transform="translate(${x} ${y.toFixed(1)}) rotate(${((i * 37) % 9) - 4})">` +
        path(`M0 0C11 ${length * 0.25} 9 ${length * 0.7} 0 ${length}C-9 ${length * 0.7} -11 ${length * 0.25} 0 0Z`, i % 4 === 1 ? '#2f7a45' : '#46935a') +
        path(`M0 4V${length * 0.88}`, 'none', '#93c79a', 1) + '</g>';
    } else {
      heads += `<g transform="translate(${x} ${y.toFixed(1)}) scale(${i % 8 ? 0.24 : 0.33})">${marigoldHead(MARIGOLDS[(i / 2) % 2])}</g>`;
    }
  }
  // Jasmine strands with a marigold at the end, where the string is tied up.
  let strands = '';
  for (const x of [130, 260]) {
    for (let k = 0; k < 6; k++) strands += jasmineBloom(x, 24 + k * 9, 0.22, k * 25, 0);
    strands += `<g transform="translate(${x} 82) scale(0.23)">${marigoldHead(MARIGOLDS[2])}</g>`;
  }
  return (
    `<svg viewBox="0 0 ${width} 96" aria-hidden="true">` +
    path(string, 'none', '#b98a3a', 1.6) + hanging + strands + heads + '</svg>'
  );
}
