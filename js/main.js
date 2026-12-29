import { openBoard } from './board.js';
import { prepareSounds, Soundscape } from './audio.js';
import { cheerText, nextCheer, playingTime } from './messages.js';
import { LANGUAGES, setLanguage, words } from './words.js';
import { card, EXTRAS } from './extras.js';
import { flowerName, flowerSvg, garlandSvg } from './flowers.js';
import { animalArt, animalName, animalSvg, guests } from './animals.js';
import { flyAround, startCloud, stopCloud } from './cloud.js';

// Shown in Settings. Keep it the same as VERSION in sw.js.
const VERSION = '11';

const $ = (id) => document.getElementById(id);
const TILES = 20;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const darkPhone = matchMedia('(prefers-color-scheme: dark)');

// --- Saved progress ----------------------------------------------------------

const SAVE_KEY = 'gentle-arrows';
// Raise this if level numbers start to give different boards, so that a
// half-finished one starts again instead of coming back wrong.
const BOARDS = 1;
const save = {
  current: 1,
  finished: [],
  early: null, // levels finished before version 6, which keep the flowers they grew
  board: null, // { level, difficulty, version, removed, elapsed, mistakes } for a half-finished board
  difficulty: 1, // 0 Easy, 1 Medium, 2 Hard, 3 Expert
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

// The rules of the game and everything on the canvas are written in Blood.
let board = null;

function applyLook() {
  const evening = save.theme === 'evening' || (save.theme === 'auto' && darkPhone.matches);
  document.documentElement.dataset.theme = evening ? 'evening' : 'day';
  document.querySelector('meta[name="theme-color"]').content = evening ? '#05060f' : '#ece9f1';
  board?.settings({ evening, lanes: save.lanes, assist: save.assist });
}

applyLook();
setLanguage(save.language);
try {
  board = await openBoard($('silk'));
} catch (error) {
  $('home-note').textContent = words.cannotDraw;
  $('play').hidden = true;
  throw error;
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
  else arrange();
  keepScreenOn();
}
window.addEventListener('hashchange', showScreen);

// Tells the canvas what is where. The light gathers around a flower, or lies
// behind the board.
function arrange() {
  const name = screenName();
  const done = name === 'level' && !$('done').hidden;
  board.layout(
    done ? { flower: $('done-flower') }
      : name === 'level' ? { pane: $('stage'), board: $('board') }
      : name === 'home' ? { flower: $('home-flower') }
      : {},
  );
}
new ResizeObserver(arrange).observe($('silk'));
new ResizeObserver(arrange).observe($('stage'));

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

let level = null; // { number, difficulty }
let noteTimer = 0;
let cheerTimer = 0;

// Playing time and wrong taps, shown only on the finish page. The clock stands
// still whenever the board is not on screen.
let elapsed = 0;
let clockStart = null;
let result = null; // { cheer, isNew } once the board is finished

function startClock() {
  if (board.left && !$('news').open) clockStart ??= performance.now();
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
const begunBoard = (n) => (save.board?.level === n && save.board.version === BOARDS ? save.board : null);
const mayPlay = (n) => !resting() || begunBoard(n) !== null;

function refreshRest() {
  if (screenName() === 'home') renderHome();
  if (screenName() === 'level' && result) describeResult();
}

function saveBoard() {
  const { removed, mistakes } = board;
  // Only looking at a board must not replace another half-finished one.
  if (!board.left || (!removed.length && !mistakes)) return;
  const running = clockStart === null ? 0 : performance.now() - clockStart;
  save.board = {
    level: level.number,
    difficulty: level.difficulty,
    version: BOARDS,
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

function openLevel() {
  const n = save.current;
  // A half-finished board stays the way it was, whatever the setting says now.
  // Boards saved before there was a setting are all Easy.
  const begun = begunBoard(n);
  level = { number: n, difficulty: begun ? (begun.difficulty ?? 0) : save.difficulty };
  elapsed = begun?.elapsed ?? 0;
  clockStart = null;
  result = null;
  sound?.setLevel(n);

  clearTimeout(cheerTimer);
  stopCloud($('cloud'));
  $('done').hidden = true;
  $('done-tools').hidden = true;
  $('play-tools').hidden = false;
  $('whole').hidden = true;
  $('lanes').setAttribute('aria-pressed', save.lanes);
  $('level-title').textContent = words.level(n);
  arrange();
  const pieces = board.open(n, level.difficulty, begun ?? {});
  restNote();
  introduce(pieces);
  if (!document.hidden) startClock();
}

// The first time a new kind of piece appears, say what it does.
function introduce(pieces) {
  const fresh = pieces.filter((name) => !save.met.includes(name));
  if (!fresh.length) return;
  save.met = [...save.met, ...fresh];
  store();
  $('news-cards').innerHTML = fresh.map((name) => card(name, words.pieces[name])).join('');
  $('news').showModal();
}

function tapBoard(x, y) {
  const { what, takes } = board.tap(x, y);
  if (what === 'nothing') return;
  if (what === 'left' || what === 'locksOpen' || what === 'finished') {
    sound?.arrowAway(board.total - board.left - 1);
    if (what === 'finished') return finishLevel(takes);
    saveBoard();
    restNote();
    if (what === 'locksOpen') {
      sound?.hint();
      say(words.locksOpen);
    }
    return;
  }
  saveBoard();
  sound?.blocked();
  say(words[what]);
}

const QUICK = 30; // seconds
const LUCKY = 0.1; // how often butterflies come to a quick one

function finishLevel(delay) {
  stopClock();
  const n = level.number;
  result = { cheer: nextCheer(board.mistakes, save.cheers), isNew: !finished.has(n) };
  finished.add(n);
  save.board = null;
  // Remember the next level now, in case the app is closed on this screen.
  // After replaying an old level, carry on from the next unfinished one.
  save.current = n + 1;
  while (finished.has(save.current)) save.current++;
  store();
  restNote();
  board.celebrate();
  cheerTimer = setTimeout(() => {
    $('done-bloom').innerHTML = flowerSvg(n, early.has(n));
    // Counted in whole seconds, as the page shows them.
    $('done-guests').innerHTML = guests(n, {
      clean: !board.mistakes,
      quick: Math.round(elapsed / 1000) < QUICK,
      lucky: Math.random() < LUCKY,
    });
    describeResult();
    $('done').hidden = false;
    if ($('done-guests').querySelector('.swarm')) {
      flyAround($('done-flower'), !calm.matches);
      if (!calm.matches) startCloud($('cloud'));
    }
    $('play-tools').hidden = true;
    $('done-tools').hidden = false;
    $('whole').hidden = true;
    arrange();
    sound?.levelDone();
  }, delay * 0.8);
}

function describeResult() {
  const flower = words.flowers[flowerName(level.number, early.has(level.number))];
  $('done-title').textContent = cheerText(result.cheer);
  $('done-time').textContent = playingTime(elapsed);
  $('done-mistakes').textContent = board.mistakes || words.noMistakes;
  $('done-note').textContent = result.isNew ? words.newFlower(flower) : words.sameFlower(flower);
  const rests = !mayPlay(save.current);
  $('done-rest').hidden = !rests;
  $('next').textContent = rests ? words.seeYou : words.nextLevel;
}

function restNote() {
  clearTimeout(noteTimer);
  const { left } = board;
  let text = words.left(left);
  if (!left) text = words.allClear;
  else if (level.number === 1 && left === board.total) text = words.firstTap;
  $('level-note').textContent = text;
}

function say(text) {
  $('level-note').textContent = text;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(restNote, 2200);
}

// --- A closer look: two fingers zoom the board, one finger then moves it --------

const fingers = new Map();
let gesture = false; // the touch was a zoom or a move, not a tap

const middleOf = (list) => ({
  x: list.reduce((sum, p) => sum + p.x, 0) / list.length,
  y: list.reduce((sum, p) => sum + p.y, 0) / list.length,
});

function zoom(from, to, closer) {
  board.zoom(from, to, closer);
  $('whole').hidden = !board.zoomed;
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
  if (!finger || !board.left || fingers.size > 2) return;
  const far = Math.hypot(event.clientX - finger.startX, event.clientY - finger.startY) > 12;
  if (fingers.size === 2 || (board.zoomed && far)) gesture = true;
  if (!gesture) return;
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return b ? Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) : 1;
  };
  const [from, wide] = [middleOf([...fingers.values()]), spread()];
  finger.x = event.clientX;
  finger.y = event.clientY;
  zoom(from, middleOf([...fingers.values()]), spread() / wide);
});
for (const name of ['pointerup', 'pointercancel']) {
  window.addEventListener(name, (event) => fingers.delete(event.pointerId));
}
$('stage').addEventListener('wheel', (event) => {
  if (!board.left) return;
  const at = { x: event.clientX, y: event.clientY };
  zoom(at, at, Math.exp(-event.deltaY / 300));
}, { passive: true });
$('whole').onclick = () => {
  board.showWhole();
  $('whole').hidden = true;
};

// Blood works out which arrow was meant.
$('board').addEventListener('click', (event) => {
  if (!level || !board.left || gesture) return;
  keepScreenOn();
  tapBoard(event.clientX, event.clientY);
});

// --- The film catches the light as the phone leans, or as the mouse moves --------

window.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse') board.tilt((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
});
let held = null; // how the phone is usually held, which changes slowly
window.addEventListener('deviceorientation', ({ beta, gamma }) => {
  if (beta === null || gamma === null) return;
  held ??= { beta, gamma };
  held.beta += (beta - held.beta) * 0.01;
  held.gamma += (gamma - held.gamma) * 0.01;
  board.tilt((gamma - held.gamma) / 22, (beta - held.beta) / 22);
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
  if (!board.left) return;
  const glowing = board.hint();
  sound?.hint();
  say(glowing === 'pair' ? words.hintPair : words.hintOne);
};

$('lanes').onclick = () => {
  save.lanes = !save.lanes;
  store();
  sound?.tap();
  applyLook();
  $('lanes').setAttribute('aria-pressed', save.lanes);
};

function restart() {
  save.board = null;
  store();
  openLevel();
}
$('restart').onclick = () => {
  if (!board.left) return;
  sound?.tap();
  if (board.total - board.left > 2) $('confirm-restart').showModal();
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
  const waiting = screenName() === 'level' && board.left && !untouched() && level.difficulty !== save.difficulty;
  $('difficulty-about').textContent = words.difficultyAbout[save.difficulty] + (waiting ? ` ${words.fromNextBoard}` : '');
}
$('difficulty').oninput = () => {
  save.difficulty = Number($('difficulty').value);
  store();
  showDifficulty();
};
// A board nobody has touched yet can change straight away.
const untouched = () => board.left === board.total && !board.mistakes;
$('settings').addEventListener('close', () => {
  refreshRest();
  if (screenName() === 'level' && untouched() && level.difficulty !== save.difficulty) openLevel();
});

$('assist').checked = save.assist;
$('assist').onchange = () => {
  save.assist = $('assist').checked;
  store();
  applyLook();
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

darkPhone.addEventListener('change', applyLook);
calm.addEventListener('change', applyLook);
for (const radio of document.querySelectorAll('[name="theme"]')) {
  radio.checked = radio.value === save.theme;
  radio.onchange = () => {
    save.theme = radio.value;
    store();
    applyLook();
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
applyLook();
$('flutter').innerHTML = animalArt('butterfly');
$('drift').innerHTML = ['#fffdf4', '#ffa41c', '#ee93b3', '#ffd23a', '#fffdf4', '#ee6f93', '#ffa41c']
  .map((fill, i) => `<i style="--i:${i};--x:${(i * 41 + 6) % 97};--fill:${fill}"></i>`)
  .join('');
applyLanguage();
showScreen();
