// The pieces that appear above Easy: how they look and the pictures that explain them.
// Everything is drawn around 0,0 on a board where one cell is 10 units wide.

export const leafSvg = (lies) =>
  `<g class="leaf" transform="rotate(${lies === '/' ? -45 : 45})">` +
  '<path d="M-6 0Q-1 -4.4 6 0Q-1 4.4 -6 0Z"/><path class="vein" d="M-5.4 0H4.4"/></g>';

export const keySvg =
  '<circle class="badge gold" r="4.3"/><g class="mark"><circle cx="-1.3" r="1.3"/><path d="M0 0H2.9M1.5 0V1.4M2.7 0V1.4"/></g>';

export const lockSvg =
  '<circle class="badge" r="4.3"/><g class="mark"><rect class="solid" x="-1.9" y="-0.5" width="3.8" height="2.9" rx="0.6"/><path d="M-1.2 -0.6V-1.4A1.2 1.2 0 0 1 1.2 -1.4V-0.6"/></g>';

export const tieSvg =
  '<circle class="badge" r="4.3"/><g class="jasmine">' +
  [0, 72, 144, 216, 288].map((turn) => `<ellipse cy="-1.9" rx="1.05" ry="1.6" transform="rotate(${turn})"/>`).join('') +
  '<circle class="middle" r="0.8"/></g>';

const at = (x, y, inner) => `<g transform="translate(${x} ${y})">${inner}</g>`;
const arrow = (colour, d, tip) =>
  `<g class="arrow c${colour}"><path class="body" d="${d}"/><path class="tip" d="M4 0L-1 -2.6L-1 2.6Z" transform="${tip}"/></g>`;
const picture = (inner) => `<svg viewBox="0 0 80 34" aria-hidden="true">${inner}</svg>`;

// In the order they are explained. The words are in words.js.
export const EXTRAS = {
  leaves: picture(
    '<path class="trail" d="M34 26H52Q56 26 56 22V5"/>' +
      at(56, 26, leafSvg('/')) +
      arrow(0, 'M12 26H27', 'translate(27 26)'),
  ),
  key: picture(
    arrow(3, 'M8 17H30', 'translate(30 17)') +
      at(16, 17, keySvg) +
      `<g class="locked">${arrow(0, 'M48 10H70', 'translate(70 10)')}${arrow(0, 'M48 25H70', 'translate(70 25)')}</g>` +
      at(56, 10, lockSvg) +
      at(56, 25, lockSvg),
  ),
  pairs: picture(
    arrow(1, 'M30 8H52', 'translate(52 8)') +
      arrow(1, 'M50 26H28', 'translate(28 26) rotate(180)') +
      '<path class="thread" d="M38 8Q34 17 42 26"/>' +
      at(38, 8, tieSvg) +
      at(42, 26, tieSvg),
  ),
  zoom: '',
};

export const card = (name, { title, text }) => `<section class="card">${EXTRAS[name]}<h3>${title}</h3><p>${text}</p></section>`;
