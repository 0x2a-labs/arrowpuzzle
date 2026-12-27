import { badgeCell, createLevel, together, whatBlocks, DIRS, GENERATOR_VERSION } from './levels.js';
import { prepareSounds, Soundscape } from './audio.js';
import { cheerText, nextCheer, playingTime } from './messages.js';
import { LANGUAGES, setLanguage, words } from './words.js';
import { card, EXTRAS, keySvg, leafSvg, lockSvg, tieSvg } from './extras.js';
import { flowerName, flowerSvg, garlandSvg } from './flowers.js';
import { animalArt, animalName, animalSvg, cloudArt, guests } from './animals.js';

// Shown in Settings. Keep it the same as VERSION in sw.js.
const VERSION = '9';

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
  early: null, // levels finished before version 6, which keep the flowers they grew
  board: null, // { level, difficulty, version, removed, elapsed, mistakes } for a half-finished board
  difficulty: 1, // place in DIFFICULTIES
  met: [], // which new pieces have been explained
  cheers: {}, // how many finish messages have been shown
  music: 0.6,
  sounds: 0.7,
  theme: 'auto',
  language: 'en',
  lanes: false,
  assist: false, // easier tapping
  limit: 0, // minutes of play before the garden rests, 0 for no limit
  play: { time: 0, freshAt: 0 }, // milliseconds played, and when that starts again from nothing
};
try {
  Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)));
} catch {
  // Unreadable save: start fresh rather than fail to open.
}
const finished = new Set(save.finished);
save.early ??= [...finished];
const early = new Set(save.early);

function store() {
  save.finished = [...finished];
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage full or blocked: the game still works, it just will not remember.
  }
}

// Set when a new version of the game has arrived. See the end of this file.
let updateReady = false;
let updateNow = false;

// --- Sound ---------------------------------------------------------------------

let sound = null;
// The game works without sound, so a phone that cannot do this just stays quiet.
prepareSounds(save.current, save.music > 0).catch(() => {});

// Phones only allow sound after the first touch, so this runs on every tap.
function wakeSound() {
  if (!sound) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    // A little slack, so that a busy phone does not leave gaps, which crackle.
    sound = new Soundscape(new Context({ latencyHint: 0.06 }), save);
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
    if (updateReady) location.reload();
  } else {
    sound?.ctx.resume().catch(() => {});
    if (screenName() === 'level') startClock();
    // The garden may have finished resting.
    refreshRest();
    lookForUpdate();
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
  if (name === 'level' && !mayPlay(save.current)) return goBack();
  if (name === 'home' && updateReady) return location.reload();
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

// Levels whose animal has come, newest first, each kind of animal once.
function visitors() {
  const kinds = new Map();
  for (const n of [...finished].sort((a, b) => b - a)) {
    const kind = animalName(n);
    if (kind && !kinds.has(kind)) kinds.set(kind, n);
  }
  return [...kinds.values()];
}

let homeScene = '';
let restTimer = 0;

// Counts down on the first screen while the garden rests, then opens it.
function countDown() {
  clearTimeout(restTimer);
  if (screenName() !== 'home') return;
  const wait = save.play.freshAt - Date.now();
  if (wait <= 0) return renderHome();
  const seconds = Math.ceil(wait / 1000);
  const two = (n) => String(n).padStart(2, '0');
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  $('home-rest').textContent = words.opensIn(h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`);
  // Wake just as the next second begins.
  restTimer = setTimeout(countDown, wait % 1000 || 1000);
}

function renderHome() {
  const count = finished.size;
  const newest = count ? Math.max(...finished) : 1;
  const animals = visitors();
  // Drawn again only when something is new, so nothing on the page starts over.
  const scene = `${newest} ${animals}`;
  if (scene !== homeScene) {
    homeScene = scene;
    $('home-bloom').innerHTML = flowerSvg(newest, early.has(newest));
    const walking = animals.slice(0, 4);
    $('parade').innerHTML = walking
      .map((n, i) => `<div class="walker" style="--i:${i};--of:${walking.length}">${animalSvg(n)}</div>`)
      .join('');
    $('parade').hidden = !walking.length;
  }
  const rests = !mayPlay(save.current);
  $('home-note').textContent = rests ? words.resting : count ? words.grown(count, animals.length) : words.welcome;
  $('play').hidden = rests;
  $('home-rest').hidden = !rests;
  if (rests) countDown();
  else clearTimeout(restTimer);
  $('play').textContent = count || save.board ? words.carryOn(save.current) : words.play;
}

let page = 0;

function renderGarden(keepPage = false) {
  if (!keepPage) page = Math.floor((save.current - 1) / TILES);
  const first = page * TILES + 1;
  $('garden-note').textContent = words.levels(first, first + TILES - 1);
  $('earlier').disabled = page === 0;
  $('tiles').replaceChildren(
    ...Array.from({ length: TILES }, (_, i) => {
      const n = first + i;
      const tile = document.createElement('button');
      const grown = finished.has(n);
      tile.className = `tile${grown ? ' grown' : ''}${n === save.current ? ' current' : ''}`;
      const animal = grown && animalName(n);
      tile.style.setProperty('--i', i);
      tile.innerHTML = (grown ? flowerSvg(n, early.has(n)) : '') + (animal ? animalSvg(n) : '') + `<span>${n}</span>`;
      const living = grown ? [words.flowers[flowerName(n, early.has(n))], ...(animal ? [words.animals[animal]] : [])] : [];
      tile.setAttribute('aria-label', [words.level(n), ...living].join(', '));
      tile.onclick = () => {
        sound?.tap();
        if (!mayPlay(n)) return goBack();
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
let result = null; // { cheer, isNew } once the board is finished

function startClock() {
  if (present.size && !$('news').open) clockStart ??= performance.now();
}

function stopClock() {
  if (clockStart === null) return;
  countPlay();
  elapsed += performance.now() - clockStart;
  clockStart = null;
  store();
}

// --- The time limit. Off unless someone chooses one. Nothing about it shows
// during play and it never stops a board: it only keeps the next one until the garden
// has rested. ---------------------------------------------------------------------

const LIMITS = [0, 15, 30, 45, 60, 90, 120, 180];
const MINUTE = 60 * 1000;

const REST = 5 * 60 * MINUTE;

function playedSoFar() {
  const running = clockStart === null ? 0 : performance.now() - clockStart;
  const sinceFresh = Date.now() - save.play.freshAt;
  return sinceFresh < 0 ? save.play.time + running : Math.min(running, sinceFresh);
}

// The time starts again five hours after the limit was reached, or after a break
// that long. Finishing a board while the garden rests does not make the rest longer.
function countPlay() {
  const time = playedSoFar();
  const limit = save.limit ? save.limit * MINUTE : Infinity;
  const wasResting = Date.now() < save.play.freshAt && save.play.time >= limit;
  const freshAt = wasResting ? save.play.freshAt : Date.now() - Math.max(0, time - limit) + REST;
  save.play = { time, freshAt };
}

const resting = () => save.limit > 0 && playedSoFar() >= save.limit * MINUTE;

// A board that was already begun can always be finished.
const mayPlay = (n) => !resting() || (save.board?.level === n && save.board.version === GENERATOR_VERSION);

function refreshRest() {
  if (screenName() === 'home') renderHome();
  if (screenName() === 'level' && result) describeResult();
}

function saveBoard() {
  const removed = level.arrows.filter((a) => !present.has(a.id)).map((a) => a.id);
  // Only looking at a board must not replace another half-finished one.
  if (!present.size || (!removed.length && !mistakes)) return;
  const running = clockStart === null ? 0 : performance.now() - clockStart;
  save.board = {
    level: level.number,
    difficulty: level.difficulty,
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
    // The same small corner however long the stretches on either side are.
    const before = (0.4 * CELL) / Math.max(CELL, Math.hypot(p.x - q.x, p.y - q.y));
    const after = (0.4 * CELL) / Math.max(CELL, Math.hypot(r.x - q.x, r.y - q.y));
    const ax = q.x + (p.x - q.x) * before;
    const ay = q.y + (p.y - q.y) * before;
    const bx = q.x + (r.x - q.x) * after;
    const by = q.y + (r.y - q.y) * after;
    d += `L${ax} ${ay}Q${q.x} ${q.y} ${bx} ${by}`;
  }
  const end = points.at(-1);
  return `${d}L${end.x} ${end.y}`;
}

function openLevel() {
  const n = save.current;
  // A half-finished board stays the way it was, whatever the setting says now.
  // Boards saved before there was a setting are all Easy.
  const board = save.board?.level === n && save.board.version === GENERATOR_VERSION ? save.board : null;
  level = createLevel(n, board ? (board.difficulty ?? 0) : save.difficulty);
  sound?.setLevel(n);
  present = new Set(level.arrows.map((a) => a.id));
  elapsed = 0;
  mistakes = 0;
  clockStart = null;
  if (board) {
    for (const id of board.removed) present.delete(id);
    elapsed = board.elapsed ?? 0;
    mistakes = board.mistakes ?? 0;
  }
  if (!present.size) present = new Set(level.arrows.map((a) => a.id));
  result = null;
  $('cloud').replaceChildren();
  drawBoard();
  introduce();
  if (!document.hidden) startClock();
}

// The first time a new kind of piece appears, say what it does.
function introduce() {
  const here = {
    leaves: Object.keys(level.leaves).length > 0,
    key: level.arrows.some((a) => a.key),
    pairs: level.arrows.some((a) => a.partner !== undefined),
    zoom: level.cols >= 13,
  };
  const fresh = Object.keys(EXTRAS).filter((name) => here[name] && !save.met.includes(name));
  if (!fresh.length) return;
  save.met = [...save.met, ...fresh];
  store();
  $('news-cards').innerHTML = fresh.map((name) => card(name, words.pieces[name])).join('');
  $('news').showModal();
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
  whole = { x: -spare, y: -2, w: width + spare * 2, h: height + 4 };
  showWhole();
  svg.classList.toggle('show-lanes', save.lanes);
  $('lanes').setAttribute('aria-pressed', save.lanes);
  $('level-title').textContent = words.level(level.number);

  const dots = make('g', {}, svg);
  const covered = new Set(level.arrows.filter((a) => present.has(a.id)).flatMap((a) => a.cells));
  level.mask.forEach((inside, c) => {
    if (!inside) return;
    const name = covered.has(c) ? 'dot under' : 'dot';
    make('circle', { class: name, 'data-cell': c, cx: centre(c).x, cy: centre(c).y, r: 0.7 }, dots);
  });

  for (const [c, lies] of Object.entries(level.leaves)) {
    const { x, y } = centre(Number(c));
    make('g', { transform: `translate(${x} ${y})` }, svg).innerHTML = leafSvg(lies);
  }

  views = new Map();
  for (const arrow of level.arrows) if (present.has(arrow.id)) drawArrow(arrow, svg);
  for (const arrow of level.arrows) {
    if (present.has(arrow.id) && arrow.partner > arrow.id) drawThread(arrow, level.arrows[arrow.partner], svg);
  }
  restNote();
}

function drawArrow(arrow, svg) {
  const points = arrow.cells.map(centre);
  const head = points.at(-1);
  const lane = arrow.lane.map(centre);
  // Leaves turn the arrow, so the way out of the board can differ from arrow.dir.
  const last = lane.at(-1) ?? head;
  const before = lane.at(-2) ?? (lane.length ? head : points.at(-2));
  const out = { x: (last.x - before.x) / CELL, y: (last.y - before.y) / CELL };
  const turns = lane.filter((_, i) => level.leaves[arrow.lane[i]]);

  const locked = arrow.lock !== undefined && present.has(arrow.lock);
  const group = make('g', { class: `arrow c${arrow.colour}${locked ? ' locked' : ''}` }, svg);
  const d = bodyPath(points);
  make('path', { class: 'halo', d }, group);
  if (lane.length) {
    const { dx, dy } = DIRS[arrow.dir];
    const from = { x: head.x + dx * 7, y: head.y + dy * 7 };
    make('path', { class: 'lane', d: bodyPath([from, ...turns, { x: last.x + out.x * 5, y: last.y + out.y * 5 }]) }, group);
  }
  const body = make('path', { class: 'body', d }, group);
  const length = body.getTotalLength();
  // The line carries on along the lane and out of the board. Only the arrow's own
  // length is drawn, and moving it slides the whole body around the corners.
  const beyond = length + 10 * CELL;
  body.setAttribute('d', bodyPath([...points, ...turns, { x: last.x + out.x * beyond, y: last.y + out.y * beyond }]));
  body.style.strokeDasharray = `${length} ${body.getTotalLength() * 2}`;

  const tip = make('path', { class: 'tip', d: 'M4 0L-1 -2.6L-1 2.6Z' }, group);
  tip.setAttribute('transform', `translate(${head.x} ${head.y}) rotate(${arrow.dir * 90 - 90})`);
  const view = { group, body, tip, length, points, riders: [{ el: tip, along: length, turns: true }] };

  const badge = arrow.key ? keySvg : locked ? lockSvg : arrow.partner !== undefined ? tieSvg : null;
  if (badge) {
    const spot = centre(badgeCell(arrow));
    const el = make('g', { transform: `translate(${spot.x} ${spot.y})` }, group);
    el.innerHTML = badge;
    // How far along the body it sits, so that it can ride along.
    let along = 0;
    let closest = Infinity;
    for (let s = 0; s <= length; s++) {
      const p = body.getPointAtLength(s);
      const distance = Math.hypot(p.x - spot.x, p.y - spot.y);
      if (distance < closest) [closest, along] = [distance, s];
    }
    view.badge = el;
    view.spot = spot;
    view.riders.push({ el, along });
  }
  views.set(arrow.id, view);
}

// The jasmine thread between two arrows that leave together.
function drawThread(a, b, svg) {
  const [p, q] = [views.get(a.id), views.get(b.id)];
  const mid = { x: (p.spot.x + q.spot.x) / 2 + (q.spot.y - p.spot.y) * 0.12, y: (p.spot.y + q.spot.y) / 2 + (p.spot.x - q.spot.x) * 0.12 };
  const thread = make('path', { class: 'thread', d: `M${p.spot.x} ${p.spot.y}Q${mid.x} ${mid.y} ${q.spot.x} ${q.spot.y}` });
  // Above the other arrows, below the two flowers it joins.
  svg.append(thread, p.group, q.group);
  p.thread = q.thread = thread;
}

// Where something `along` the arrow's path sits, as a CSS transform.
function placeOn(body, along, turns, last) {
  const p = body.getPointAtLength(along);
  if (!turns) return { css: `translate(${p.x}px, ${p.y}px)` };
  const a = body.getPointAtLength(along - 0.6);
  const b = body.getPointAtLength(along + 0.6);
  let angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  // Take the short way round between one frame and the next.
  if (last !== undefined) angle = last + ((((angle - last + 180) % 360) + 360) % 360) - 180;
  return { css: `translate(${p.x}px, ${p.y}px) rotate(${angle}deg)`, angle };
}

function slide(view, frames, options) {
  view.body.animate(frames.map((f) => ({ strokeDashoffset: `${-f.at}px`, offset: f.offset })), options);
  for (const rider of view.riders) {
    const steps = [];
    let angle;
    const add = (at, offset) => {
      const place = placeOn(view.body, rider.along + at, rider.turns, angle);
      angle = place.angle;
      steps.push({ transform: place.css, offset });
    };
    add(frames[0].at, 0);
    for (let i = 1; i < frames.length; i++) {
      const [from, to] = [frames[i - 1], frames[i]];
      const [start, end] = [from.offset ?? 0, to.offset ?? 1];
      const count = Math.max(1, Math.ceil(Math.abs(to.at - from.at) / 3));
      for (let k = 1; k <= count; k++) {
        add(from.at + ((to.at - from.at) * k) / count, start + ((end - start) * k) / count);
      }
    }
    rider.el.animate(steps, options);
  }
}

function tapArrow(arrow) {
  const blocked = whatBlocks(level, arrow, present);
  if (blocked) {
    mistakes++;
    saveBoard();
    sound?.blocked();
    const reach = Math.max(2.2, blocked.distance * CELL - 6.5);
    const duration = calm.matches ? 200 : 260 + reach * 7;
    slide(views.get(blocked.mover.id), [{ at: 0 }, { at: reach, offset: 0.45 }, { at: 0 }], { duration, easing: 'ease-in-out' });
    views.get(blocked.arrow.id).group.animate(
      [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }],
      { duration: 500, delay: duration * 0.4 },
    );
    if (blocked.locked) say(blocked.mover === arrow ? words.locked : words.partnerLocked);
    else say(blocked.mover === arrow ? words.inTheWay : words.partnerInTheWay);
    return;
  }

  let longest = 0;
  const leaving = together(level, arrow);
  for (const one of leaving) longest = Math.max(longest, sendAway(one));
  sound?.arrowAway(level.arrows.length - present.size - 1);

  if (!present.size) {
    finishLevel(longest);
    return;
  }
  saveBoard();
  restNote();
  const opened = level.arrows.filter((a) => present.has(a.id) && leaving.some((one) => one.id === a.lock));
  if (opened.length) {
    for (const one of opened) {
      const view = views.get(one.id);
      view.group.classList.remove('locked');
      view.badge.remove();
      view.riders = view.riders.filter((rider) => rider.el !== view.badge);
    }
    sound?.hint();
    say(words.locksOpen);
  }
}

// Slides one arrow off the board and says how long that takes.
function sendAway(arrow) {
  const view = views.get(arrow.id);
  present.delete(arrow.id);
  views.delete(arrow.id);
  for (const c of arrow.cells) $('board').querySelector(`[data-cell="${c}"]`).classList.remove('under');
  view.thread?.remove();
  view.group.classList.add('leaving');
  view.group.classList.remove('hinted');
  const travel = view.length + (arrow.lane.length + 5) * CELL;
  const duration = calm.matches ? 250 : Math.min(1300, 380 + travel * 5);
  slide(view, [{ at: 0 }, { at: travel }], { duration, easing: 'cubic-bezier(0.45, 0, 0.75, 0.6)', fill: 'forwards' });
  view.group
    .animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration, fill: 'forwards' })
    .finished.then(() => view.group.remove(), () => {});
  return duration;
}

const QUICK = 30; // seconds
const LUCKY = 0.1; // how often butterflies come to a quick one

// Each butterfly of the cloud is gone for good once it has flown off.
$('cloud').addEventListener('animationend', (event) => {
  if (event.animationName === 'cross') event.target.remove();
});

function finishLevel(delay) {
  stopClock();
  const n = level.number;
  result = { cheer: nextCheer(mistakes, save.cheers), isNew: !finished.has(n) };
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
    $('done-bloom').innerHTML = flowerSvg(n, early.has(n));
    // Counted in whole seconds, as the page shows them.
    $('done-guests').innerHTML = guests(n, {
      clean: !mistakes,
      quick: Math.round(elapsed / 1000) < QUICK,
      lucky: Math.random() < LUCKY,
    });
    if ($('done-guests').querySelector('.swarm') && !calm.matches) $('cloud').innerHTML = cloudArt();
    describeResult();
    $('done').hidden = false;
    $('play-tools').hidden = true;
    $('done-tools').hidden = false;
    sound?.levelDone();
  }, delay * 0.8);
}

function describeResult() {
  const flower = words.flowers[flowerName(level.number, early.has(level.number))];
  $('done-title').textContent = cheerText(result.cheer);
  $('done-time').textContent = playingTime(elapsed);
  $('done-mistakes').textContent = mistakes || words.noMistakes;
  $('done-note').textContent = result.isNew ? words.newFlower(flower) : words.sameFlower(flower);
  const rests = !mayPlay(save.current);
  $('done-rest').hidden = !rests;
  $('next').textContent = rests ? words.seeYou : words.nextLevel;
}

function restNote() {
  clearTimeout(noteTimer);
  const left = present.size;
  let text = words.left(left);
  if (!left) text = words.allClear;
  else if (level.number === 1 && left === level.arrows.length) text = words.firstTap;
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

// --- A closer look: two fingers zoom the board, one finger then moves it --------

const CLOSEST = 3;
let whole = null; // the part of the drawing that shows the full board
let view = null; // the part being shown now
const fingers = new Map();
let gesture = false; // the touch was a zoom or a move, not a tap

function showWhole() {
  view = { ...whole };
  $('board').setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
  $('whole').hidden = true;
}

const middleOf = (list) => ({
  x: list.reduce((sum, p) => sum + p.x, 0) / list.length,
  y: list.reduce((sum, p) => sum + p.y, 0) / list.length,
});

// Keep the spot that was under `from` under `to`, `closer` times as large.
function moveView(from, to, closer) {
  const box = $('board').getBoundingClientRect();
  const fit = () => Math.max(view.w / box.width, view.h / box.height); // drawing units per pixel
  const boxMiddle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const held = {
    x: view.x + view.w / 2 + (from.x - boxMiddle.x) * fit(),
    y: view.y + view.h / 2 + (from.y - boxMiddle.y) * fit(),
  };
  view.w = Math.max(whole.w / CLOSEST, Math.min(whole.w, view.w / closer));
  view.h = (view.w * whole.h) / whole.w;
  if (view.w > whole.w * 0.98) return showWhole();
  const unit = fit();
  const within = (middle, start, size, shown) =>
    shown >= size ? start + size / 2 : Math.max(start + shown / 2, Math.min(start + size - shown / 2, middle));
  // Room at the bottom, so the button there never hides the last row.
  const room = 64 * unit;
  const x = within(held.x - (to.x - boxMiddle.x) * unit, whole.x, whole.w, box.width * unit);
  const y = within(held.y - (to.y - boxMiddle.y) * unit, whole.y, whole.h + room, box.height * unit);
  view.x = x - view.w / 2;
  view.y = y - view.h / 2;
  $('board').setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
  $('whole').hidden = false;
}

$('stage').addEventListener('pointerdown', (event) => {
  if (event.isPrimary) {
    fingers.clear();
    gesture = false;
  }
  fingers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
});
window.addEventListener('pointermove', (event) => {
  const finger = fingers.get(event.pointerId);
  if (!finger || !present.size || fingers.size > 2) return;
  const zoomed = view.w < whole.w;
  const far = Math.hypot(event.clientX - finger.startX, event.clientY - finger.startY) > 12;
  if (fingers.size === 2 || (zoomed && far)) gesture = true;
  if (!gesture) return;
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return b ? Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) : 1;
  };
  const [from, wide] = [middleOf([...fingers.values()]), spread()];
  finger.x = event.clientX;
  finger.y = event.clientY;
  moveView(from, middleOf([...fingers.values()]), spread() / wide);
});
for (const name of ['pointerup', 'pointercancel']) {
  window.addEventListener(name, (event) => fingers.delete(event.pointerId));
}
$('stage').addEventListener('wheel', (event) => {
  if (!present.size) return;
  const at = { x: event.clientX, y: event.clientY };
  moveView(at, at, Math.exp(-event.deltaY / 300));
}, { passive: true });
$('whole').onclick = showWhole;

// Taps go to the closest arrow, so there is no need to hit the line exactly.
// With easier tapping on, a nearby arrow that can leave wins over a blocked one.
$('board').addEventListener('click', (event) => {
  if (!level || !present.size || gesture) return;
  keepScreenOn();
  const at = new DOMPoint(event.clientX, event.clientY).matrixTransform($('board').getScreenCTM().inverse());
  const canLeave = (arrow) => !whatBlocks(level, arrow, present);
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
      if (!present.has(arrow.id) || whatBlocks(level, arrow, present)) continue;
      const helps = level.arrows.filter(
        (a) => present.has(a.id) && a !== arrow && whatBlocks(level, a, present)?.arrow === arrow,
      ).length;
      if (helps > most) {
        most = helps;
        hinted = arrow;
      }
    }
    for (const one of together(level, hinted)) views.get(one.id).group.classList.add('hinted');
  }
  sound?.hint();
  say(hinted.partner === undefined ? words.hintOne : words.hintPair);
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
  openLevel();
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
  if (!mayPlay(save.current)) return goBack();
  openLevel();
};

for (const el of document.querySelectorAll('[data-open]')) {
  el.onclick = () => {
    if (el.dataset.open === 'settings') {
      showDifficulty();
      showLimit();
      $('update-note').textContent = words.version(VERSION);
    }
    $(el.dataset.open).showModal();
  };
}
$('news').addEventListener('close', startClock);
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

const percent = (v) => (v ? `${Math.round(v * 100)}%` : words.off);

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

function showDifficulty() {
  $('difficulty').value = save.difficulty;
  $('difficulty').setAttribute('aria-valuetext', words.difficulties[save.difficulty]);
  $('difficulty-value').textContent = words.difficulties[save.difficulty];
  const waiting = screenName() === 'level' && present.size && !untouched() && level.difficulty !== save.difficulty;
  $('difficulty-about').textContent = words.difficultyAbout[save.difficulty] + (waiting ? ` ${words.fromNextBoard}` : '');
}
$('difficulty').oninput = () => {
  save.difficulty = Number($('difficulty').value);
  store();
  showDifficulty();
};
// A board nobody has touched yet can change straight away.
const untouched = () => present.size === level?.arrows.length && !mistakes;
$('settings').addEventListener('close', () => {
  refreshRest();
  if (screenName() === 'level' && untouched() && level.difficulty !== save.difficulty) openLevel();
});

$('assist').checked = save.assist;
$('assist').onchange = () => {
  save.assist = $('assist').checked;
  store();
};

function showLimit() {
  const value = save.limit ? playingTime(save.limit * MINUTE) : words.off;
  $('limit').value = Math.max(0, LIMITS.indexOf(save.limit));
  $('limit').setAttribute('aria-valuetext', value);
  $('limit-value').textContent = value;
  const played = Math.floor(playedSoFar() / MINUTE) * MINUTE;
  $('limit-played').textContent = played ? words.playedSoFar(playingTime(played)) : '';
}
$('limit').max = LIMITS.length - 1;
$('limit').oninput = () => {
  save.limit = LIMITS[$('limit').value];
  store();
  showLimit();
};
$('limit-reset').onclick = () => {
  // Settings can be open over a board, with its clock running.
  const running = clockStart !== null;
  stopClock();
  save.play = { time: 0, freshAt: 0 };
  store();
  if (running) startClock();
  $('limit-played').textContent = words.resetDone;
};

function applyLanguage() {
  setLanguage(save.language);
  document.documentElement.lang = LANGUAGES[save.language] ? save.language : 'en';
  for (const el of document.querySelectorAll('[data-t]')) el.innerHTML = words[el.dataset.t];
  for (const el of document.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', words[el.dataset.tLabel]);
  $('help-extras').innerHTML = Object.keys(EXTRAS).map((name) => card(name, words.pieces[name])).join('');
  $('update-note').textContent = words.version(VERSION);
  showVolumes();
  showDifficulty();
  showLimit();
}
for (const radio of document.querySelectorAll('[name="language"]')) {
  radio.checked = radio.value === save.language;
  radio.onchange = () => {
    save.language = radio.value;
    store();
    applyLanguage();
    // Whatever is behind the panel, without disturbing the board.
    if (screenName() === 'level') {
      $('level-title').textContent = words.level(level.number);
      restNote();
      if (result) describeResult();
    } else renderHome();
  };
}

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

// A new version installs itself in the background. The page then has to load
// again to use it, which happens where it cannot interrupt: on the first screen
// or while the app is out of sight. Progress is already saved by then.
const workers = navigator.serviceWorker;
const registered = workers?.register('sw.js').catch(() => null);
let lastLook = Date.now();
if (workers?.controller) {
  workers.addEventListener('controllerchange', () => {
    updateReady = true;
    if (updateNow || document.hidden || screenName() === 'home') {
      putAway();
      location.reload();
    }
  });
}

async function lookForUpdate() {
  if (Date.now() - lastLook < 60 * 60 * 1000) return;
  lastLook = Date.now();
  (await registered)?.update().catch(() => {});
}

$('update').onclick = async () => {
  const note = (text) => ($('update-note').textContent = text);
  if (updateReady) return location.reload();
  note(words.looking);
  try {
    const registration = await registered;
    await registration.update();
    const coming = registration.installing ?? registration.waiting;
    if (!coming && !updateReady) return note(words.newest(VERSION));
    updateNow = true;
    note(words.updating);
    coming?.addEventListener('statechange', () => {
      if (coming.state === 'redundant') note(words.updateFailed);
    });
  } catch {
    note(words.updateOffline);
  }
};

$('garland').innerHTML = garlandSvg();
$('flutter').innerHTML = animalArt('butterfly');
$('drift').innerHTML = ['#fffdf4', '#ffa41c', '#ee93b3', '#ffd23a', '#fffdf4', '#ee6f93', '#ffa41c']
  .map((fill, i) => `<i style="--i:${i};--x:${(i * 41 + 6) % 97};--fill:${fill}"></i>`)
  .join('');
applyTheme();
applyLanguage();
showScreen();
