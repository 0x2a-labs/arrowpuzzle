// Every third level also brings an animal to the garden. They all look to the
// right and stand on the same ground, so they can walk along behind each other.

const VISITORS = [
  'rabbit', 'peacock', 'squirrel', 'elephant', 'parrot', 'tortoise',
  'calf', 'butterfly', 'deer', 'duck', 'cat', 'frog',
];
const EVERY = 3;
const GROUND = 44;

const path = (d, fill, stroke = 'none', width = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const oval = (x, y, rx, ry, fill, stroke = 'none', turn = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}/>`;
const eye = (x, y, r = 2.4) =>
  `<g class="blink" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="${r}" fill="#22262b"/>` +
  `<circle cx="${x + r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.35}" fill="#fff"/></g>`;

// A part that rocks about the point (x, y), from one angle to another.
const rock = (x, y, from, to, seconds, inside) =>
  `<g class="rock" style="transform-origin:${x}px ${y}px;--from:${from}deg;--to:${to}deg;--t:${seconds}s">${inside}</g>`;

// A leg that takes steps: short legs swing wider, so that all steps are as long.
// Those marked `back` step in turn with the others.
const leg = (x, top, width, fill, stroke, back = false, foot = '') =>
  `<g class="leg" style="transform-origin:${x}px ${top}px;--swing:${((Math.atan(9 / (GROUND - top)) * 180) / Math.PI).toFixed()}deg;--turn:${back ? 0.5 : 0};--at:${((x + 50) / 100).toFixed(2)}">` +
  path(`M${x - width / 2} ${top}V${GROUND - 2}Q${x - width / 2} ${GROUND} ${x - width / 2 + 2} ${GROUND}H${x + width / 2 - 1}Q${x + width / 2 + 1} ${GROUND} ${x + width / 2} ${GROUND - 3}V${top}Z`, fill, stroke) +
  `${foot}</g>`;

// Legs of the ones that hop: they stretch out in the jump and fold up again.
const kick = (x, y, angle, stretch, inside) =>
  `<g class="kick" style="transform-origin:${x}px ${y}px;--angle:${angle}deg;--stretch:${stretch}">${inside}</g>`;

const DRAW = {
  rabbit: (v) => {
    const [fur, edge, inner] = [['#fffaf2', '#b9a78f', '#f5b8c0'], ['#c9a27c', '#8d6a48', '#f0c3b4'], ['#a9adb5', '#73787f', '#efbcc4']][v % 3];
    const ear = (x, turn) => oval(x, -28, 5, 17, fur, edge, turn) + oval(x + 0.6, -27, 2.3, 12, inner, 'none', turn);
    return (
      `<circle cx="-29" cy="25" r="8" fill="#fff" stroke="${edge}"/>` +
      oval(-6, 21, 25, 20, fur, edge) +
      kick(4, 30, -38, 1.15, oval(9, 39, 10, 5, fur, edge)) +
      kick(-12, 24, 34, 1.25, oval(-9, 40, 15, 4.5, fur, edge) + path('M-24 30C-22 14 -2 14 0 30C1 36 -3 40 -10 40C-18 40 -24 37 -24 30Z', fur, edge)) +
      rock(12, -10, -9, 3, 1.7, ear(8, -14)) + rock(17, -10, -2, 8, 2.3, ear(20, 8)) +
      oval(18, 1, 17, 15, fur, edge) +
      eye(23, -3, 2.8) + oval(20, 5, 3.6, 2.4, inner) +
      path('M32 1Q35 0 35 3Q33 5 32 1Z', '#e2808f') + path('M32 5Q30 9 26 7', 'none', edge) +
      path('M29 4L40 2M29 6L40 8', 'none', edge, 0.6)
    );
  },

  peacock: () => {
    const feather =
      path('M0 0Q-3 -30 0 -50Q3 -30 0 0Z', '#2f8f63', '#1f6d4a', 0.8) +
      oval(0, -49, 7.4, 9.5, '#4bb273', '#1f6d4a') + oval(0, -48, 5, 6.6, '#e9b63a') + oval(0, -47, 3.5, 4.6, '#24a5b5') + oval(0, -46, 2, 2.8, '#1c2f86');
    const short = path('M0 0Q-5 -20 0 -34Q5 -20 0 0Z', '#46a877', '#1f6d4a', 0.8) + oval(0, -31, 4, 5, '#e9b63a') + oval(0, -30, 2.4, 3.2, '#1c2f86');
    const fan = (angles, inside, seconds) =>
      angles.map((a) => `<g transform="translate(-5 18) rotate(${a}) scale(0.9)">${rock(0, 0, -a * 0.22, 0, seconds, inside)}</g>`).join('');
    return (
      fan([-84, 74, -66, 56, -48, 38, -30, 20, -12, 4], feather, 3.4) + fan([-72, 60, -48, 36, -24, 12, 0], short, 3.4) +
      leg(-4, 30, 2, '#b98a3a', '#7d5a1d', true) + leg(4, 30, 2, '#b98a3a', '#7d5a1d') +
      path('M-19 22C-17 8 0 12 6 -2C9 -10 8 -18 14 -21C22 -24 28 -17 24 -10C20 0 22 12 16 24C10 36 -16 38 -19 22Z', '#2353b8', '#173a86') +
      path('M-15 22C-8 12 4 16 7 24C0 33 -12 33 -15 22Z', '#3f79dc', '#173a86', 0.8) +
      rock(15, -21, -7, 7, 1.6,
        [[-14, 9], [0, 11], [14, 9]].map(([a, r]) => `<g transform="translate(15 -21) rotate(${a})">${path(`M0 0V${-r}`, 'none', '#173a86', 1)}<circle cy="${-r}" r="2.2" fill="#24a5b5"/></g>`).join('')) +
      oval(19, -15.5, 4.4, 3.4, '#f4f8ff') + eye(19.5, -15.5, 2) + path('M25 -17L33 -13L24 -11Z', '#d9a441', '#8d6420', 0.8)
    );
  },

  squirrel: () => {
    const [fur, edge, cream] = ['#a5764c', '#6d4a2b', '#f6e6c8'];
    return (
      rock(-18, 38, -7, 6, 1.5,
        path('M-14 41C-34 44 -46 26 -41 4C-38 -14 -22 -24 -13 -14C-6 -5 -17 0 -21 8C-26 20 -16 28 -10 34Z', '#b98a5c', edge) +
        path('M-19 36C-34 32 -36 6 -20 -11M-18 30C-28 24 -28 8 -19 -3', 'none', cream, 1.8)) +
      path('M-16 42C-22 22 -8 4 8 2C20 4 21 26 15 42Z', fur, edge) +
      path('M-10 36C-11 22 -5 12 4 8M-3 36C-4 24 0 16 7 11', 'none', cream, 2.2) +
      path('M14 12C19 22 17 34 11 41C6 34 7 20 14 12Z', cream) +
      kick(-8, 28, 32, 1.2, path('M-15 34C-14 22 2 22 3 34C2 39 -13 40 -15 34Z', fur, edge) + oval(-3, 39, 13, 5, fur, edge)) +
      oval(5, -18, 4.4, 6, fur, edge, -18) + oval(15, -20, 4, 5.5, fur, edge, 10) +
      path('M-3 -4C-2 -17 14 -21 24 -12C32 -6 34 -2 30 2C22 9 -2 10 -3 -4Z', fur, edge) +
      path('M12 6C18 2 26 2 31 0C26 8 16 9 12 6Z', cream) +
      eye(18, -6, 2.7) + oval(31.5, -2.5, 2, 1.7, '#4a2f1d') +
      rock(10, 17, -6, 5, 0.45,
        oval(27, 15, 5.4, 6.4, '#c98b3d', '#7d4f17') + path('M21.5 12Q27 6 32.5 12Q27 14.5 21.5 12Z', '#7d4f17') +
        path('M8 16Q16 23 24 18', 'none', edge, 6) + path('M8 16Q16 23 24 18', 'none', fur, 4.4))
    );
  },

  elephant: () => {
    const [skin, edge, dark] = ['#9fadba', '#667584', '#8795a3'];
    const trunk = 'M34 -4C42 4 39 16 38 24C37 32 43 34 46 29';
    return (
      rock(-39, 0, -12, 14, 1.4, path('M-38 -2C-46 6 -44 14 -46 20', 'none', edge, 2.4) + oval(-46, 21, 2.2, 4, edge)) +
      leg(-15, 16, 11, dark, edge, true) + leg(15, 16, 11, dark, edge) +
      leg(-28, 14, 12, skin, edge) + leg(4, 16, 12, skin, edge, true) +
      path('M-41 8C-42 -18 -20 -24 0 -22C18 -20 24 -6 20 12C17 27 -4 28 -14 26C-28 29 -40 24 -41 8Z', skin, edge) +
      path('M-31 -16C-22 -23 -8 -24 3 -22C5 -8 4 4 1 12C-9 15 -22 14 -30 10C-33 0 -33 -8 -31 -16Z', '#c42f3e', '#7f1622') +
      path('M-31 5C-21 9 -9 10 2 7', 'none', '#f5bd36', 2.6) + path('M-30.5 10L-29 15M-23 12.500V17.500M-15 13.500V18.500M-7 13.500V18M0 12L1 17', 'none', '#f5bd36', 2) +
      [[-23, -10], [-14, -4], [-5, -11]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#f5bd36"/>`).join('') +
      rock(34, -4, -5, 9, 2.2, path(trunk, 'none', edge, 10) + path(trunk, 'none', skin, 8)) +
      path('M29 8Q35 14 41 10Q35 19 28 13Z', '#fffdf0', '#b9ab84', 0.8) +
      path('M7 -14C8 -32 32 -36 39 -20C43 -8 38 8 27 10C14 12 6 0 7 -14Z', skin, edge) +
      path('M25 -31C32 -31 37 -25 39 -18C37 -10 35 -6 33 -2C28 -8 25 -20 25 -31Z', '#f5bd36', '#b07a12') +
      [[30, -25], [34, -19], [31, -16], [33, -9]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#c42f3e"/>`).join('') +
      eye(25, -9, 2.3) +
      rock(12, -18, -5, 14, 1.8, path('M14 -23C2 -31 -11 -22 -9 -6C-8 6 2 12 8 5C13 0 17 -10 14 -23Z', dark, edge) + path('M10 -17C2 -22 -5 -16 -4 -6C-3 1 2 4 5 1', '#e3b3b5', 'none'))
    );
  },

  parrot: () => {
    const [main, edge] = ['#4fb04a', '#2c7a31'];
    const wing = path('M4 -4C-6 -32 -26 -40 -36 -38C-34 -20 -26 0 -8 8C2 11 7 5 4 -4Z', '#3a9a41', edge) + path('M-32 -34C-24 -22 -16 -10 -4 0M-24 -35C-17 -24 -10 -14 0 -5', 'none', '#8bd47f', 1.6);
    return (
      rock(6, -2, -8, 50, 0.32, `<g opacity="0.75">${wing}</g>`) +
      path('M-12 12C-26 22 -38 32 -47 42C-32 40 -14 30 -2 20Z', '#2f8cc4', '#1d6390') + path('M-10 10C-26 18 -40 26 -48 32C-32 34 -12 26 0 18Z', main, edge) +
      path('M-17 14C-14 -4 8 -14 20 -16C30 -10 28 6 16 16C6 24 -14 26 -17 14Z', '#7cc95f', edge) +
      path('M7 26L10 20M1 27L4 21', 'none', '#8d6a48', 2) +
      `<circle cx="24" cy="-15" r="12.5" fill="${main}" stroke="${edge}"/>` +
      path('M14 -8C18 -2 26 0 32 -5', 'none', '#e8607f', 3) +
      path('M34 -20C44 -20 45 -11 39 -6C38 -10 36 -11 33 -11Z', '#dc3b3b', '#8f1c22') +
      `<circle cx="27" cy="-17" r="4" fill="#fff"/>` + eye(27.5, -17, 2.3) +
      rock(2, 0, 6, -58, 0.32, wing)
    );
  },

  tortoise: () => {
    const [skin, edge, shell, line] = ['#a9b665', '#6b7634', '#8a6a3a', '#5a4220'];
    // Everything but the legs stands a little higher, so that the steps can be seen.
    const raised = (inside) => `<g transform="translate(0 -7)">${inside}</g>`;
    return (
      raised(path('M-34 34L-46 40L-32 40Z', skin, edge)) +
      leg(-13, 27, 9, '#95a253', edge, true) + leg(14, 27, 9, '#95a253', edge) +
      raised(`<g class="peek">${path('M18 34C26 34 24 18 30 11C36 5 47 9 46 18C45 26 38 25 35 30C32 38 24 42 18 40Z', skin, edge)}${eye(39, 15, 2.3)}${path('M46 20Q42 23 39 21', 'none', edge)}</g>`) +
      leg(-24, 27, 10, skin, edge) + leg(20, 27, 10, skin, edge, true) +
      raised(path('M-38 33C-36 2 -20 -9 -4 -9C14 -9 28 4 29 33Z', shell, line) +
      path('M-14 -4L4 -4L10 10L-4 19L-19 10Z', '#c39a55', line) +
      path('M-19 10L-34 17M-14 -4L-20 -5M4 -4L10 -6M10 10L26 16M-4 19V32', 'none', line, 1.4) +
      path('M-32 20L-20 14L-8 21L-9 30L-33 30ZM1 21L11 14L23 19L26 30L2 30Z', '#b0874a', line, 0.8) +
      path('M-41 34Q-4 27 32 34Q33 39 28 39H-37Q-42 39 -41 34Z', '#d2b06d', line))
    );
  },

  calf: (v) => {
    const [coat, patch, edge] = [['#fffaf0', '#b5713c', '#84592f'], ['#cf9156', '#fff3df', '#7f4f24']][v % 2];
    const shade = ['#e9dcc6', '#b87a42'][v % 2];
    const hoof = (x) => path(`M${x - 3.5} 40H${x + 3.5}V44H${x - 3.5}Z`, '#5a4636');
    return (
      rock(-33, 2, -10, 24, 1.1, path('M-32 0C-42 6 -39 16 -42 24', 'none', edge, 2.6) + oval(-42, 26, 3, 5.5, patch, edge)) +
      leg(-21, 18, 7, shade, edge, true, hoof(-21)) + leg(13, 18, 7, shade, edge, false, hoof(13)) +
      leg(-28, 16, 7.5, coat, edge, false, hoof(-28)) + leg(6, 18, 7.5, coat, edge, true, hoof(6)) +
      path('M-34 6C-35 -8 -24 -9 -8 -8C2 -8 8 -14 14 -18L26 -4C22 8 20 22 6 24C-8 26 -32 28 -34 6Z', coat, edge) +
      path('M-26 -7C-28 6 -18 14 -10 8C-4 2 -4 -6 -8 -8C-14 -9 -22 -9 -26 -7ZM0 24C-4 14 6 8 11 14C14 18 10 23 6 24Z', patch) +
      path('M10 -14C14 -4 20 0 27 0', 'none', '#c42f3e', 3.4) + rock(17, -2, -14, 14, 0.8, path('M13 7C13 0 21 0 21 7L22.5 10H11.500Z', '#f5bd36', '#a8750f') + '<circle cx="17" cy="11.5" r="1.7" fill="#a8750f"/>') +
      path('M17 -31Q14 -38 18 -42Q22 -37 22 -32ZM28 -32Q30 -39 34 -40Q34 -34 32 -29Z', '#e6d3ae', '#94794a') +
      path('M14 -20C14 -32 32 -36 37 -24C40 -17 47 -14 46 -7C45 1 34 2 28 -1C20 -4 14 -10 14 -20Z', coat, edge) +
      path('M37 -14C42 -15 47 -12 46 -7C45 0 38 1 34 -1C31 -6 32 -13 37 -14Z', '#f3c0ac', edge, 0.8) + oval(42, -9, 1.2, 1.7, '#84592f') + path('M35 -4Q39 -2 43 -4', 'none', edge) +
      eye(30, -18, 2.9) +
      rock(16, -25, -12, 14, 1.3, path('M18 -26C10 -34 0 -30 0 -24C4 -17 13 -18 18 -22Z', patch, edge) + path('M14 -25C9 -29 4 -27 4 -24', 'none', '#f3c0ac', 2))
    );
  },

  butterfly: (v) => {
    const [main, soft, edge] = [['#f08a24', '#ffd15c', '#5c2c0c'], ['#3f8fe0', '#a9dcff', '#173a6b'], ['#d9518f', '#ffc1da', '#6b1840']][v % 3];
    const wing =
      path('M1 -4C8 -34 34 -42 43 -30C48 -18 30 0 2 2Z', main, edge, 2) + path('M2 2C24 2 34 14 28 27C20 38 5 24 1 8Z', main, edge, 2) +
      path('M7 -6C14 -25 30 -32 36 -26C38 -18 24 -6 7 -3Z', soft) + path('M7 6C20 7 26 14 22 21C16 26 8 16 7 6Z', soft) +
      '<circle cx="38" cy="-29" r="1.9" fill="#fff"/><circle cx="41" cy="-23" r="1.5" fill="#fff"/><circle cx="26" cy="26" r="1.7" fill="#fff"/>';
    return (
      `<g transform="rotate(24)"><g transform="scale(-1 1)"><g class="flap">${wing}</g></g><g class="flap">${wing}</g>` +
      path('M-1 -14Q-3 -26 -10 -30M1 -14Q3 -26 10 -30', 'none', edge, 1.4) + `<circle cx="-10" cy="-30" r="1.8" fill="${edge}"/><circle cx="10" cy="-30" r="1.8" fill="${edge}"/>` +
      oval(0, 4, 3.2, 16, edge) + `<circle cy="-13" r="4.2" fill="${edge}"/></g>`
    );
  },

  deer: () => {
    const [coat, edge, cream] = ['#cf8a4a', '#824e20', '#fff1da'];
    const hoof = (x) => path(`M${x - 2.2} 40H${x + 2.5}V44H${x - 2.2}Z`, '#4a3524');
    return (
      rock(-31, 2, -10, 18, 0.9, path('M-29 -1C-38 -4 -42 4 -39 11C-34 11 -30 8 -28 5Z', cream, edge)) +
      leg(-19, 14, 4.6, '#b3743a', edge, true, hoof(-19)) + leg(10, 14, 4.6, '#b3743a', edge, false, hoof(10)) +
      leg(-25, 12, 5, coat, edge, false, hoof(-25)) + leg(4, 14, 5, coat, edge, true, hoof(4)) +
      path('M-31 4C-32 -9 -18 -8 -6 -6C4 -5 8 -14 13 -24L25 -16C21 -4 20 10 10 18C0 22 -12 17 -20 19C-28 19 -31 13 -31 4Z', coat, edge) +
      path('M-18 18C-10 13 0 17 8 17C2 22 -10 18 -18 18Z', cream) + path('M20 -14C18 -4 17 4 12 11C13 0 14 -8 16 -14Z', cream) +
      [[-24, 0], [-17, -3], [-10, -1], [-3, -1], [-21, 7], [-13, 5], [-6, 6], [2, 5], [6, -4], [-16, 12], [-1, 11]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${cream}"/>`).join('') +
      path('M17 -32C12 -38 11 -43 14 -49M14 -40L8 -45M22 -33C24 -39 28 -42 27 -49M24 -40L31 -43', 'none', '#7c5a36', 2.2) +
      path('M12 -25C12 -34 24 -36 29 -29C33 -25 41 -24 41 -19C40 -14 32 -13 26 -14C18 -14 12 -18 12 -25Z', coat, edge) +
      path('M41 -19C40 -14 32 -13 27 -14C30 -18 35 -20 41 -19Z', cream) + oval(40, -21, 2, 1.7, '#33241a') + eye(27, -25, 2.5) +
      rock(14, -28, -12, 14, 1.2, path('M16 -28C10 -36 1 -35 0 -30C4 -25 11 -24 16 -25Z', coat, edge) + path('M12 -28C8 -31 5 -31 4 -30', 'none', cream, 1.8))
    );
  },

  duck: (v) => {
    const [main, wing, edge] = [['#fffdf5', '#f0ead6', '#a89c78'], ['#f8d24a', '#efbd28', '#a87c0f']][v % 2];
    const foot = (x) => path(`M${x - 1} 41L${x + 8} 44H${x - 4}Z`, '#ee8a24', '#a8560c', 0.8);
    return (
      leg(-6, 30, 2.6, '#ee8a24', '#a8560c', true, foot(-6)) + leg(3, 30, 2.6, '#ee8a24', '#a8560c', false, foot(3)) +
      rock(0, 34, -3, 3, 0.7,
        path('M-42 4C-34 8 -24 4 -14 4C-2 4 6 2 8 -8C9 -14 8 -18 10 -22L30 -18C28 -8 30 0 28 12C26 28 10 34 -8 34C-28 34 -40 22 -42 4Z', main, edge) +
        `<circle cx="20" cy="-23" r="13" fill="${main}" stroke="${edge}"/>` +
        path('M31 -27C38 -26 42 -23 47 -22C47 -16 38 -14 31 -17Z', '#ee8a24', '#a8560c') + path('M33 -20Q40 -19 46 -21', 'none', '#a8560c') + eye(24, -26, 2.6) +
        rock(6, 12, -4, 10, 0.9, path('M8 12C2 2 -18 4 -32 12C-26 26 4 32 8 12Z', wing, edge) + path('M-24 14C-16 18 -8 18 -2 16M-16 21C-10 23 -4 22 0 20', 'none', edge)))
    );
  },

  cat: (v) => {
    const [fur, stripe, edge] = [['#f0a04b', '#cc7223', '#8a4a12'], ['#8f949c', '#686d76', '#474b53'], ['#fff8ea', '#eccfa2', '#a08358']][v % 3];
    const tail = 'M-28 10C-44 4 -34 -14 -42 -24';
    return (
      rock(-28, 10, -12, 16, 1.6, path(tail, 'none', edge, 8) + path(tail, 'none', fur, 6)) +
      leg(-17, 20, 7, stripe, edge, true) + leg(13, 20, 7, stripe, edge) + leg(-24, 18, 8, fur, edge) + leg(6, 20, 8, fur, edge, true) +
      path('M-31 14C-32 -2 -16 -3 -2 -2C10 -2 20 2 20 12C20 26 6 27 -6 27C-22 28 -30 26 -31 14Z', fur, edge) +
      path('M-22 -1Q-19 6 -21 12M-13 -2Q-10 6 -12 12M-4 -2Q-1 5 -3 11', 'none', stripe, 3) +
      path('M10 -20L9 -38L22 -29ZM29 -29L40 -36L39 -18Z', fur, edge) + path('M12.5 -24L12 -33L19 -28ZM32 -28L37.5 -32L37 -23Z', '#f3b5b0') +
      oval(25, -13, 18, 16, fur, edge) + path('M25 -29V-22M19 -28L20 -22M31 -28L30 -22', 'none', stripe, 2.4) +
      oval(27, -6, 9, 6, '#fff8ec') + eye(19, -14, 2.9) + eye(34, -14, 2.9) +
      path('M25 -9.500H30L27.5 -7Z', '#d9717a') + path('M27.5 -7V-5Q25 -2 22.5 -4M27.5 -5Q30 -2 32.5 -4', 'none', edge) +
      path('M16 -7L4 -9M16 -4L5 -2M38 -7L48 -9M38 -4L48 -2', 'none', edge, 0.7)
    );
  },

  frog: () => {
    const [skin, edge, pale] = ['#69b84a', '#377524', '#dcefb0'];
    const bulge = (x) => `<circle cx="${x}" cy="-9" r="9" fill="${skin}" stroke="${edge}"/><circle cx="${x + 0.5}" cy="-9.5" r="6" fill="#fffbe6"/>` + eye(x + 1.5, -9.5, 3.2);
    return (
      kick(-20, 16, 12, 1.45, path('M-24 38C-44 44 -46 16 -26 12L-10 34Z', '#57a03b', edge) + path('M-34 40L-46 44H-14L-20 38Z', skin, edge)) +
      kick(22, 16, -12, 1.45, path('M26 38C44 42 44 18 30 14L14 34Z', '#57a03b', edge) + path('M32 40L44 44H14L20 38Z', skin, edge)) +
      oval(1, 18, 30, 24, skin, edge) + `<g class="puff" style="transform-origin:2px 26px">${oval(2, 27, 20, 14, pale)}</g>` +
      bulge(-13) + bulge(15) +
      path('M-17 10Q2 24 21 10', 'none', edge, 1.8) + oval(-18, 13, 3.4, 2.2, '#f2a58c') + oval(23, 13, 3.4, 2.2, '#f2a58c') +
      [[-20, 24], [23, 24], [2, -3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${edge}" opacity="0.45"/>`).join('') +
      kick(-8, 30, 26, 1.1, path('M-10 30L-14 44H-4L-5 32Z', skin, edge)) + kick(15, 30, -26, 1.1, path('M13 32L12 44H22L17 30Z', skin, edge))
    );
  },
};

export const ANIMAL_KINDS = Object.keys(DRAW);

// Which animal came with a level, or undefined.
export const animalName = (n) => (n % EVERY ? undefined : VISITORS[(n / EVERY - 1) % VISITORS.length]);

export const animalArt = (kind, variant = 0) =>
  `<svg class="animal ${kind}" viewBox="-50 -50 100 100" aria-hidden="true">${DRAW[kind](variant)}</svg>`;

// Who comes to see a board finished without a mistake: one animal, or two, one on
// each side, if it was also quick. On a lucky quick one, butterflies instead.
export function guests(n, { clean, quick, lucky }) {
  if (!clean) return '';
  const first = animalName(n) ?? VISITORS[(n * 5) % VISITORS.length];
  const guest = (side, kind) => `<div class="guest ${side}">${animalArt(kind)}</div>`;
  if (quick && lucky) {
    return Array.from({ length: 5 }, (_, i) => `<div class="guest swarm" style="--i:${i}">${animalArt('butterfly', i)}</div>`).join('');
  }
  if (quick) return guest('left', VISITORS[(VISITORS.indexOf(first) + 7) % VISITORS.length]) + guest('right', first);
  return guest('right', first);
}

export const animalSvg = (n) => animalArt(animalName(n), Math.floor((n / EVERY - 1) / VISITORS.length));
