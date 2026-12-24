import { createLevel, firstBlocker, DIRS, GENERATOR_VERSION } from './levels.js';
import { Soundscape } from './audio.js';
import { cheer, playingTime } from './messages.js';
import { flowerName, flowerSvg, garlandSvg } from './flowers.js';

const $ = (id) => document.getElementById(id);
const CELL = 10;
const TILES = 20;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const darkPhone = matchMedia('(prefers-color-scheme: dark)');

// --- Saved progress ----------------------------------------------------------

const SAVE_KEY = 'gentle-arrows';
const save = {
  current: 1,
  finished: [],
  board: null, // { level, version, removed, elapsed, mistakes } for a half-finished board
  cheers: {}, // how many finish messages have been shown
  music: 0.6,
  sounds: 0.7,
  theme: 'auto',
  lanes: false,
  assist: false, // easier tapping
};
try {
  Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)));
} catch {
  // Unreadable save: start fresh rather than fail to open.
}
const finished = new Set(save.finished);

function store() {
  save.finished = [...finished];
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage full or blocked: the game still works, it just will not remember.
  }
}

// --- Sound ---------------------------------------------------------------------

let sound = null;

// Phones only allow sound after the first touch, so this runs on every tap.
function wakeSound() {
  if (!sound) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    sound = new Soundscape(new Context(), save);
    sound.setLevel(save.current);
    if (save.music > 0) sound.startMusic();
  }
  if (sound.ctx.state !== 'running' && !document.hidden) sound.ctx.resume().catch(() => {});
}
document.addEventListener('pointerup', wakeSound, true);
document.addEventListener('click', wakeSound, true);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    sound?.ctx.suspend();
    putAway();
  } else {
    sound?.ctx.resume().catch(() => {});
    if (screenName() === 'level') startClock();
  }
  keepScreenOn();
});

// --- Keep the screen on while thinking (lets go after five quiet minutes) -------

let wakeLock = null;
let quietTimer = 0;

async function keepScreenOn() {
  clearTimeout(quietTimer);
  const wanted = !document.hidden && screenName() === 'level';
  if (!wanted) {
    wakeLock?.release();
    wakeLock = null;
    return;
  }
  quietTimer = setTimeout(() => {
    wakeLock?.release();
    wakeLock = null;
  }, 5 * 60 * 1000);
  if (wakeLock && !wakeLock.released) return;
  try {
    wakeLock = await navigator.wakeLock?.request('screen');
  } catch {
    // Not allowed right now, for example in battery saver.
  }
}

// --- Moving between screens. Uses the address so the phone's back button works. --

const screenName = () => location.hash.slice(1) || 'home';

function showScreen() {
  clearTimeout(cheerTimer);
  putAway();
  const name = ['garden', 'level'].includes(screenName()) ? screenName() : 'home';
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== name;
  if (name === 'home') renderHome();
  if (name === 'garden') renderGarden();
  if (name === 'level') openLevel();
  keepScreenOn();
}
window.addEventListener('hashchange', showScreen);

const go = (name) => (location.hash = name);

function goBack() {
  // Replace rather than add, so the phone's back button never bounces around.
  history.replaceState(null, '', location.pathname + location.search);
  showScreen();
}

function renderHome() {
  const count = finished.size;
  $('home-flower').innerHTML = flowerSvg(count ? Math.max(...finished) : 1);
  $('home-note').textContent = count
    ? `${count} ${count === 1 ? 'flower' : 'flowers'} grown so far`
    : 'No time limits. No lives. Just arrows.';
  $('play').textContent = count || save.board ? `Continue level ${save.current}` : 'Play';
}

let page = 0;

function renderGarden(keepPage = false) {
  if (!keepPage) page = Math.floor((save.current - 1) / TILES);
  const first = page * TILES + 1;
  $('garden-note').textContent = `Levels ${first} to ${first + TILES - 1}`;
  $('earlier').disabled = page === 0;
  $('tiles').replaceChildren(
    ...Array.from({ length: TILES }, (_, i) => {
      const n = first + i;
      const tile = document.createElement('button');
      const grown = finished.has(n);
      tile.className = `tile${grown ? ' grown' : ''}${n === save.current ? ' current' : ''}`;
      tile.innerHTML = (grown ? flowerSvg(n) : '') + `<span>${n}</span>`;
      tile.setAttribute('aria-label', `Level ${n}${grown ? `, ${flowerName(n)}` : ''}`);
      tile.onclick = () => {
        sound?.tap();
        save.current = n;
        store();
        go('level');
      };
      return tile;
    }),
  );
  $('tiles').scrollTop = 0;
}

// --- The board -------------------------------------------------------------------

let level = null;
let present = new Set();
let views = new Map();
let noteTimer = 0;
let cheerTimer = 0;

// Playing time and wrong taps, shown only on the finish page. The clock stands
// still whenever the board is not on screen.
let elapsed = 0;
let clockStart = null;
let mistakes = 0;

function startClock() {
  if (present.size) clockStart ??= performance.now();
}

function stopClock() {
  if (clockStart !== null) elapsed += performance.now() - clockStart;
  clockStart = null;
}

function saveBoard() {
  const removed = level.arrows.filter((a) => !present.has(a.id)).map((a) => a.id);
  // Only looking at a board must not replace another half-finished one.
  if (!present.size || (!removed.length && !mistakes)) return;
  const running = clockStart === null ? 0 : performance.now() - clockStart;
  save.board = {
    level: level.number,
    version: GENERATOR_VERSION,
    removed,
    elapsed: Math.round(elapsed + running),
    mistakes,
  };
  store();
}

function putAway() {
  if (clockStart === null) return;
  stopClock();
  saveBoard();
}

const SVG = 'http://www.w3.org/2000/svg';
const make = (name, attrs, parent) => {
  const el = document.createElementNS(SVG, name);
  for (const key in attrs) el.setAttribute(key, attrs[key]);
  parent?.append(el);
  return el;
};
const centre = (c) => ({
  x: ((c % level.cols) + 0.5) * CELL,
  y: (Math.floor(c / level.cols) + 0.5) * CELL,
});

// A line through the cells with softly rounded corners.
function bodyPath(points) {
  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [p, q, r] = [points[i - 1], points[i], points[i + 1]];
    const round = 0.4;
    const ax = q.x + (p.x - q.x) * round;
    const ay = q.y + (p.y - q.y) * round;
    const bx = q.x + (r.x - q.x) * round;
    const by = q.y + (r.y - q.y) * round;
    d += `L${ax} ${ay}Q${q.x} ${q.y} ${bx} ${by}`;
  }
  const end = points.at(-1);
  return `${d}L${end.x} ${end.y}`;
}

function openLevel() {
  const n = save.current;
  level = createLevel(n);
  sound?.setLevel(n);
  present = new Set(level.arrows.map((a) => a.id));
  elapsed = 0;
  mistakes = 0;
  clockStart = null;
  const board = save.board;
  if (board?.level === n && board.version === GENERATOR_VERSION) {
    for (const id of board.removed) present.delete(id);
    elapsed = board.elapsed ?? 0;
    mistakes = board.mistakes ?? 0;
  }
  if (!present.size) present = new Set(level.arrows.map((a) => a.id));
  drawBoard();
  if (!document.hidden) startClock();
}

function drawBoard() {
  clearTimeout(cheerTimer);
  const svg = $('board');
  svg.replaceChildren();
  svg.style.visibility = '';
  $('done').hidden = true;
  $('done-tools').hidden = true;
  $('play-tools').hidden = false;
  // Small boards get extra room around them so their arrows do not look huge.
  const width = level.cols * CELL;
  const height = level.rows * CELL;
  const spare = Math.max(2, (66 - width) / 2);
  svg.setAttribute('viewBox', `${-spare} -2 ${width + spare * 2} ${height + 4}`);
  svg.classList.toggle('show-lanes', save.lanes);
  $('lanes').setAttribute('aria-pressed', save.lanes);
  $('level-title').textContent = `Level ${level.number}`;

  const dots = make('g', {}, svg);
  const covered = new Set(level.arrows.filter((a) => present.has(a.id)).flatMap((a) => a.cells));
  level.mask.forEach((inside, c) => {
    if (!inside) return;
    const name = covered.has(c) ? 'dot under' : 'dot';
    make('circle', { class: name, 'data-cell': c, cx: centre(c).x, cy: centre(c).y, r: 0.7 }, dots);
  });

  views = new Map();
  for (const arrow of level.arrows) if (present.has(arrow.id)) drawArrow(arrow, svg);
  restNote();
}

function drawArrow(arrow, svg) {
  const { dx, dy } = DIRS[arrow.dir];
  const points = arrow.cells.map(centre);
  const head = points.at(-1);
  const group = make('g', { class: `arrow c${arrow.colour}` }, svg);
  const d = bodyPath(points);
  make('path', { class: 'halo', d }, group);
  if (arrow.lane.length) {
    const end = centre(arrow.lane.at(-1));
    make('path', { class: 'lane', d: `M${head.x + dx * 7} ${head.y + dy * 7}L${end.x + dx * 5} ${end.y + dy * 5}` }, group);
  }
  const body = make('path', { class: 'body', d }, group);
  const length = body.getTotalLength();
  // The line carries on straight out of the board. Only the arrow's own length
  // is drawn, and moving it slides the whole body around its own corners.
  const run = length + (level.cols + level.rows) * CELL;
  body.setAttribute('d', `${d}L${head.x + dx * run} ${head.y + dy * run}`);
  body.style.strokeDasharray = `${length} ${length + run * 2}`;
  const turn = make('g', { transform: `translate(${head.x} ${head.y}) rotate(${arrow.dir * 90 - 90})` }, group);
  const tip = make('path', { class: 'tip', d: 'M4 0L-1 -2.6L-1 2.6Z' }, turn);
  views.set(arrow.id, { group, body, tip, length, points });
}

function slide(view, frames, options) {
  view.body.animate(frames.map((f) => ({ strokeDashoffset: `${-f.at}px`, offset: f.offset })), options);
  return view.tip.animate(frames.map((f) => ({ transform: `translateX(${f.at}px)`, offset: f.offset })), options);
}

function tapArrow(arrow) {
  const view = views.get(arrow.id);
  const blocker = firstBlocker(level, arrow, present);
  if (blocker) {
    mistakes++;
    saveBoard();
    sound?.blocked();
    const reach = Math.max(2.2, blocker.distance * CELL - 6.5);
    const duration = calm.matches ? 200 : 260 + reach * 7;
    slide(view, [{ at: 0 }, { at: reach, offset: 0.45 }, { at: 0 }], { duration, easing: 'ease-in-out' });
    views.get(blocker.arrow.id).group.animate(
      [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }],
      { duration: 500, delay: duration * 0.4 },
    );
    say('Another arrow is in the way');
    return;
  }

  present.delete(arrow.id);
  views.delete(arrow.id);
  sound?.arrowAway(level.arrows.length - present.size - 1);
  for (const c of arrow.cells) $('board').querySelector(`[data-cell="${c}"]`).classList.remove('under');
  view.group.classList.add('leaving');
  view.group.classList.remove('hinted');
  const travel = view.length + (arrow.lane.length + 5) * CELL;
  const duration = calm.matches ? 250 : Math.min(1300, 380 + travel * 5);
  slide(view, [{ at: 0 }, { at: travel }], { duration, easing: 'cubic-bezier(0.45, 0, 0.75, 0.6)', fill: 'forwards' });
  view.group
    .animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration, fill: 'forwards' })
    .finished.then(() => view.group.remove(), () => {});

  if (present.size) {
    saveBoard();
    restNote();
  } else {
    finishLevel(duration);
  }
}

function finishLevel(delay) {
  stopClock();
  const n = level.number;
  const message = cheer(mistakes, save.cheers);
  const isNew = !finished.has(n);
  finished.add(n);
  save.board = null;
  // Remember the next level now, in case the app is closed on this screen.
  // After replaying an old level, carry on from the next unfinished one.
  save.current = n + 1;
  while (finished.has(save.current)) save.current++;
  store();
  restNote();
  cheerTimer = setTimeout(() => {
    $('board').style.visibility = 'hidden';
    $('done-flower').innerHTML = flowerSvg(n);
    $('done-title').textContent = message;
    $('done-time').textContent = playingTime(elapsed);
    $('done-mistakes').textContent = mistakes || 'None';
    $('done-note').textContent = isNew
      ? `A new ${flowerName(n)} for your garden`
      : `This ${flowerName(n)} is already in your garden`;
    $('done').hidden = false;
    $('play-tools').hidden = true;
    $('done-tools').hidden = false;
    sound?.levelDone();
  }, delay * 0.8);
}

function restNote() {
  clearTimeout(noteTimer);
  const left = present.size;
  let text = left === 1 ? '1 arrow left' : `${left} arrows left`;
  if (!left) text = 'All clear';
  else if (level.number === 1 && left === level.arrows.length) text = 'Tap an arrow to set it free';
  $('level-note').textContent = text;
}

function say(text) {
  $('level-note').textContent = text;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(restNote, 2200);
}

// How far a tap may be from an arrow, in cells.
const REACH = 0.95;
const ASSISTED_REACH = 1.6;

function closestArrow(at, reach, allowed) {
  let nearest = null;
  let nearestDistance = CELL * reach;
  for (const arrow of level.arrows) {
    const view = views.get(arrow.id);
    if (!view || !allowed(arrow)) continue;
    for (let i = 1; i < view.points.length; i++) {
      const p = view.points[i - 1];
      const q = view.points[i];
      const t = Math.max(0, Math.min(1, ((at.x - p.x) * (q.x - p.x) + (at.y - p.y) * (q.y - p.y)) / CELL ** 2));
      const distance = Math.hypot(at.x - p.x - t * (q.x - p.x), at.y - p.y - t * (q.y - p.y));
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = arrow;
      }
    }
  }
  return nearest;
}

// Taps go to the closest arrow, so there is no need to hit the line exactly.
// With easier tapping on, a nearby arrow that can leave wins over a blocked one.
$('board').addEventListener('click', (event) => {
  if (!level || !present.size) return;
  keepScreenOn();
  const at = new DOMPoint(event.clientX, event.clientY).matrixTransform($('board').getScreenCTM().inverse());
  const canLeave = (arrow) => !firstBlocker(level, arrow, present);
  const arrow =
    (save.assist && closestArrow(at, ASSISTED_REACH, canLeave)) || closestArrow(at, REACH, () => true);
  if (arrow) tapArrow(arrow);
});

// --- Buttons ----------------------------------------------------------------------

$('play').onclick = () => {
  sound?.tap();
  go('level');
};
$('to-garden').onclick = () => {
  sound?.tap();
  go('garden');
};
$('earlier').onclick = () => {
  page = Math.max(0, page - 1);
  renderGarden(true);
};
$('later').onclick = () => {
  page++;
  renderGarden(true);
};
for (const el of document.querySelectorAll('[data-back]')) el.onclick = goBack;

$('hint').onclick = () => {
  if (!present.size) return;
  let hinted = level.arrows.find((a) => views.get(a.id)?.group.classList.contains('hinted'));
  if (!hinted) {
    // Suggest the free arrow that opens the way for the most others.
    let most = -1;
    for (const arrow of level.arrows) {
      if (!present.has(arrow.id) || firstBlocker(level, arrow, present)) continue;
      const helps = level.arrows.filter(
        (a) => present.has(a.id) && a !== arrow && firstBlocker(level, a, present)?.arrow === arrow,
      ).length;
      if (helps > most) {
        most = helps;
        hinted = arrow;
      }
    }
    views.get(hinted.id).group.classList.add('hinted');
  }
  sound?.hint();
  say('The glowing arrow can leave');
};

$('lanes').onclick = () => {
  save.lanes = !save.lanes;
  store();
  sound?.tap();
  $('board').classList.toggle('show-lanes', save.lanes);
  $('lanes').setAttribute('aria-pressed', save.lanes);
};

function restart() {
  save.board = null;
  store();
  present = new Set(level.arrows.map((a) => a.id));
  elapsed = 0;
  mistakes = 0;
  clockStart = null;
  drawBoard();
  startClock();
}
$('restart').onclick = () => {
  if (!present.size) return;
  sound?.tap();
  const removed = level.arrows.length - present.size;
  if (removed > 2) $('confirm-restart').showModal();
  else restart();
};
$('confirm-yes').onclick = () => {
  $('confirm-restart').close();
  restart();
};

$('next').onclick = () => {
  sound?.tap();
  openLevel();
};

for (const el of document.querySelectorAll('[data-open]')) {
  el.onclick = () => $(el.dataset.open).showModal();
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) dialog.close();
  });
}

// --- Settings ----------------------------------------------------------------------

const percent = (v) => (v ? `${Math.round(v * 100)}%` : 'Off');

function showVolumes() {
  $('music').value = save.music * 100;
  $('sounds').value = save.sounds * 100;
  $('music-value').textContent = percent(save.music);
  $('sounds-value').textContent = percent(save.sounds);
}
$('music').oninput = (event) => {
  save.music = event.target.value / 100;
  store();
  showVolumes();
  sound?.setMusicVolume(save.music);
  if (save.music > 0) sound?.startMusic();
  else sound?.stopMusic();
};
$('sounds').oninput = (event) => {
  save.sounds = event.target.value / 100;
  store();
  showVolumes();
  sound?.setSoundVolume(save.sounds);
};
$('sounds').onchange = () => sound?.arrowAway(3);

$('assist').checked = save.assist;
$('assist').onchange = () => {
  save.assist = $('assist').checked;
  store();
};

function applyTheme() {
  const evening = save.theme === 'evening' || (save.theme === 'auto' && darkPhone.matches);
  document.documentElement.dataset.theme = evening ? 'evening' : 'day';
  document.querySelector('meta[name="theme-color"]').content = evening ? '#13211f' : '#dbe7e3';
}
darkPhone.addEventListener('change', applyTheme);
for (const radio of document.querySelectorAll('[name="theme"]')) {
  radio.checked = radio.value === save.theme;
  radio.onchange = () => {
    save.theme = radio.value;
    store();
    applyTheme();
  };
}

// --- Install and offline -------------------------------------------------------------

let installPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  $('install').hidden = false;
});
$('install').onclick = async () => {
  await installPrompt?.prompt();
  installPrompt = null;
  $('install').hidden = true;
};
window.addEventListener('appinstalled', () => {
  $('install').hidden = true;
  navigator.storage?.persist?.();
});
if (matchMedia('(display-mode: standalone)').matches) navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js');

$('garland').innerHTML = garlandSvg();
applyTheme();
showVolumes();
showScreen();
