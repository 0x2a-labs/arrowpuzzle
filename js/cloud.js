// The cloud of butterflies. They rise from the bottom middle to every part of the
// screen, then flutter off. All are drawn on one canvas, so that even a slow
// phone can keep up with this many.

import { animalArt } from './animals.js';

const [ACROSS, DOWN] = [8, 13];
const COUNT = ACROSS * DOWN;
const COLOURS = 3;
const LARGEST = 100;
const LEAN = (24 * Math.PI) / 180; // how far the drawing leans to the right
const [RISE, LEAVE, GONE, SPREAD] = [1.9, 2.8, 4.4, 1.4]; // seconds

const FLYERS = Array.from({ length: COUNT }, (_, i) => {
  const order = (i * 17) % COUNT;
  return {
    // Where it goes: a place on a loose grid, in parts of the screen.
    x: ((i % ACROSS) + 0.5 + Math.sin(i * 7) * 0.4) / ACROSS - 0.5,
    y: (Math.floor(i / ACROSS) + 0.5 + Math.sin(i * 11) * 0.4) / DOWN,
    size: 0.12 + ((i * 5) % 9) * 0.01,
    wait: (order / COUNT) * SPREAD,
    colour: order % COLOURS,
    phase: i * 2.4,
  };
});

// Each colour is turned into a picture once and then only copied.
let pictures = null;
const paint = (scale) =>
  Promise.all(
    Array.from({ length: COLOURS }, async (_, colour) => {
      const side = Math.round(LARGEST * scale);
      const image = new Image();
      const svg = animalArt('butterfly', colour)
        .replace('viewBox="-50 -50 100 100"', `viewBox="-54 -54 108 108" xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"`);
      image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      await image.decode();
      const picture = document.createElement('canvas');
      picture.width = picture.height = side;
      picture.getContext('2d').drawImage(image, 0, 0, side, side);
      return picture;
    }),
  );

const part = (t, from, to) => Math.max(0, Math.min(1, (t - from) / (to - from)));
const ease = (p) => p * p * (3 - 2 * p);

let frame = 0;
let flight = 0;

export function stopCloud(canvas) {
  flight++;
  cancelAnimationFrame(frame);
  canvas.hidden = true;
}

export async function startCloud(canvas) {
  stopCloud(canvas);
  const mine = flight;
  const scale = Math.min(2, devicePixelRatio || 1);
  try {
    pictures ??= await paint(scale);
  } catch {
    return; // No butterflies then, but the finish page is complete without them.
  }
  if (mine !== flight) return; // the page was left meanwhile
  const [width, height] = [innerWidth, innerHeight];
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.hidden = false;
  const pen = canvas.getContext('2d');
  let started = null;

  const draw = (now) => {
    started ??= now;
    const time = (now - started) / 1000;
    if (time > GONE + SPREAD) return stopCloud(canvas);
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    for (const one of FLYERS) {
      const t = time - one.wait;
      if (t <= 0 || t >= GONE) continue;
      const up = ease(part(t, 0, RISE));
      const off = part(t, LEAVE, GONE);
      const size = Math.min(LARGEST, one.size * Math.min(width, height) * 1.2) * (0.35 + 0.65 * up);
      // Sideways a little later than up, so that they fan out in curves.
      const x = width * (0.5 + one.x * (up * up + off * off * 0.7)) + Math.sin(t * 2.6 + one.phase) * 14 * up;
      const y = height * (1 + (one.y - 1) * up - off * off * 0.3) + size * 0.5 * (1 - up) + Math.cos(t * 3.1 + one.phase) * 10 * up;
      const turn = one.x * 2 * (1 - up + off) + Math.sin(t * 2.2 + one.phase) * 0.3;
      const wings = 0.3 + 0.7 * Math.abs(Math.cos(t * 7.5 + one.phase));
      pen.globalAlpha = 1 - off;
      pen.setTransform(scale, 0, 0, scale, x * scale, y * scale);
      pen.rotate(turn + LEAN);
      pen.scale(wings, 1); // closing the wings narrows it about its body
      pen.rotate(-LEAN);
      pen.drawImage(pictures[one.colour], -size / 2, -size / 2, size, size);
    }
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
}

// The few that stay. Each wanders by itself between places on and near the flower,
// and now and then sits down for a moment.
export function flyAround(box, moving) {
  const spot = () => {
    const angle = Math.random() * 2 * Math.PI;
    const far = Math.sqrt(Math.random()) * 0.6 * box.clientWidth;
    return { x: Math.cos(angle) * far, y: Math.sin(angle) * far };
  };
  const pose = ({ x, y }, turn, size = 1) =>
    `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn.toFixed()}deg) scale(${size})`;

  for (const one of box.querySelectorAll('.swarm')) {
    let at = moving ? { x: (Math.random() - 0.5) * 80, y: innerHeight * 0.75 } : spot();
    let turn = moving ? 0 : Math.random() * 90 - 60;
    let size = moving ? 0.4 : 1;
    one.style.transform = pose(at, turn, size);
    const fly = () => {
      if (!one.offsetParent) return; // the finish page has gone
      const to = spot();
      const [dx, dy] = [to.x - at.x, to.y - at.y];
      const far = Math.hypot(dx, dy);
      // Turn the short way round to look where it is going. The drawing leans by itself.
      const heading = (Math.atan2(dx, -dy) * 180) / Math.PI - 24;
      const turned = turn + ((((heading - turn) % 360) + 540) % 360) - 180;
      const bend = (Math.random() - 0.5) * 0.7;
      const middle = { x: at.x + dx / 2 - dy * bend, y: at.y + dy / 2 + dx * bend };
      const end = turned + Math.random() * 50 - 25;
      one.classList.remove('sits');
      const trip = one.animate(
        [{ transform: pose(at, turn, size) }, { transform: pose(middle, turned) }, { transform: pose(to, end) }],
        { duration: 500 + Math.min(far, 260) * (7 + Math.random() * 6), easing: 'ease-in-out' },
      );
      one.style.transform = pose(to, end);
      [at, turn, size] = [to, end, 1];
      trip.onfinish = () => {
        const sits = Math.random() < 0.5;
        one.classList.toggle('sits', sits);
        setTimeout(fly, sits ? 700 + Math.random() * 2600 : 0);
      };
    };
    if (moving) setTimeout(fly, Math.random() * 1200);
  }
}
