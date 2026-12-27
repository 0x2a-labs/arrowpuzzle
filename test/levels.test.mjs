// Run with: npm test
// Plays 1000 levels on every difficulty from start to finish, using the game's
// own rules, and checks the things that would hurt phones already in use.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { FLOWER_KINDS, flowerName } from '../js/flowers.js';
import { ANIMAL_KINDS, animalName, guests } from '../js/animals.js';
import { createLevel, together, whatBlocks, DIFFICULTIES, DIRS } from '../js/levels.js';
import { LANGUAGES } from '../js/words.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

const KNOWN = {
  Easy: '34511157151415d0',
  Medium: '1ebe63a08d080f3f',
  Hard: '238e55e0d29a177e',
  Expert: '3effff326a8c1e5c',
};

function checkShape(level, name) {
  const seen = new Set();
  for (const arrow of level.arrows) {
    assert(arrow.cells.length >= 2, `${name}: arrow too short`);
    for (const [i, c] of arrow.cells.entries()) {
      assert(level.mask[c] && !level.leaves[c] && !seen.has(c), `${name}: overlap, leaf or outside the shape`);
      assert.equal(level.owner[c], arrow.id, `${name}: owner list is wrong`);
      seen.add(c);
      if (!i) continue;
      const p = arrow.cells[i - 1];
      const dist =
        Math.abs((p % level.cols) - (c % level.cols)) +
        Math.abs(Math.floor(p / level.cols) - Math.floor(c / level.cols));
      assert.equal(dist, 1, `${name}: broken body`);
    }
    const [a, b] = arrow.cells.slice(-2);
    const { dx, dy } = DIRS[arrow.dir];
    assert.equal(b - a, dy * level.cols + dx, `${name}: head points the wrong way`);

    // Walk the lane: straight on, turning only on leaves, ending at the edge.
    let step = dy * level.cols + dx;
    let at = b;
    for (const c of arrow.lane) {
      assert.equal(c, at + step, `${name}: broken lane`);
      if (level.leaves[c]) step = Math.abs(step) === 1 ? step * level.cols : step / level.cols;
      if (level.leaves[c] === '/') step = -step;
      at = c;
    }
    const [x, y] = [at % level.cols, Math.floor(at / level.cols)];
    const outside =
      step === 1 ? x === level.cols - 1 : step === -1 ? x === 0 : step > 0 ? y === level.rows - 1 : y === 0;
    assert(outside, `${name}: lane stops inside the board`);

    if (arrow.partner !== undefined) assert.equal(level.arrows[arrow.partner].partner, arrow.id, `${name}: one-sided pair`);
    if (arrow.lock !== undefined) assert(level.arrows[arrow.lock].key, `${name}: lock without a key`);
    assert([arrow.key, arrow.lock !== undefined, arrow.partner !== undefined].filter(Boolean).length < 2, `${name}: two badges`);
  }
}

DIFFICULTIES.forEach((mode, difficulty) => {
  let slowest = 0;
  let worstCoverage = 1;
  const boards = createHash('sha256');
  for (let n = 1; n <= 1000; n++) {
    const name = `${mode.name} ${n}`;
    const started = performance.now();
    const level = createLevel(n, difficulty);
    slowest = Math.max(slowest, performance.now() - started);
    worstCoverage = Math.min(worstCoverage, level.coverage);
    boards.update(JSON.stringify(level.arrows.map((a) => [a.cells, a.dir, a.colour])));
    checkShape(level, name);

    const present = new Set(level.arrows.map((a) => a.id));
    while (present.size) {
      const movable = level.arrows.find((a) => present.has(a.id) && !whatBlocks(level, a, present));
      assert(movable, `${name}: stuck with ${present.size} arrows left`);
      for (const one of together(level, movable)) present.delete(one.id);
    }
    if (n <= 5) assert.deepEqual(createLevel(n, difficulty), level, 'same number must give the same board');
  }
  // Half-finished boards on phones depend on this. If it changes on purpose,
  // raise GENERATOR_VERSION and put the new value here.
  const known = KNOWN[mode.name];
  assert.equal(boards.digest('hex').slice(0, 16), known, `${mode.name} boards are not the same as before`);
  console.log(`${mode.name}: 1000 levels solved. Slowest ${slowest.toFixed(1)} ms, emptiest ${Math.round(worstCoverage * 100)}% filled.`);
});

// What phones download.
const worker = read('sw.js');
const version = /VERSION = '(.+?)'/;
assert.equal(read('js/main.js').match(version)[1], worker.match(version)[1], 'main.js and sw.js show different versions');
const files = [...worker.match(/FILES = \[([^\]]+)/)[1].matchAll(/'(.+?)'/g)].map((m) => m[1]);
for (const file of files) assert(existsSync(new URL(`../${file}`, import.meta.url)), `${file} is missing`);
for (const [, file] of read('js/main.js').matchAll(/from '\.\/(.+?)'/g)) assert(files.includes(`js/${file}`), `${file} is not in sw.js`);
console.log('Versions match and every file is there.');

// The garden. Every kind turns up, and flowers grown long ago never change.
const first = (count, name) => Array.from({ length: count }, (_, i) => name(i + 1));
assert.deepEqual(new Set(first(26, (n) => flowerName(n))), new Set(FLOWER_KINDS));
assert.deepEqual(new Set(first(36, animalName).filter(Boolean)), new Set(ANIMAL_KINDS));
assert.equal(
  first(15, (n) => flowerName(n, true)).join(),
  'jasmine,marigold,hibiscus,lotus,jasmine,crossandra,marigold,plumeria,ixora,jasmine,chrysanthemum,marigold,rose,butterfly pea,champak',
);
// Who comes to a finished board.
const coming = (n, how) => [...guests(n, how).matchAll(/class="animal (\w+)"/g)].map((m) => m[1]);
for (let n = 1; n <= 72; n++) {
  for (const quick of [false, true]) for (const lucky of [false, true]) assert.equal(coming(n, { clean: false, quick, lucky }).length, 0);
  const alone = coming(n, { clean: true, quick: false });
  assert.equal(alone.length, 1);
  if (animalName(n)) assert.equal(alone[0], animalName(n));
  const quick = coming(n, { clean: true, quick: true });
  assert.equal(new Set(quick).size, 2);
  if (animalName(n)) assert(quick.includes(animalName(n)));
  assert.equal(coming(n, { clean: true, quick: false, lucky: true }).length, 1);
  assert.equal(coming(n, { clean: true, quick: true, lucky: true }).join(), Array(5).fill('butterfly').join());
}
console.log(`${FLOWER_KINDS.length} flowers and ${ANIMAL_KINDS.length} animals.`);

// Words. Every language needs everything English has, in the same form.
const outline = (value) =>
  value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, outline(inner)]))
    : typeof value;
for (const [code, list] of Object.entries(LANGUAGES)) {
  assert.deepEqual(outline(list), outline(LANGUAGES.en), `${code}: something is missing or extra`);
  for (const kind of FLOWER_KINDS) assert(list.flowers[kind], `${code}: no name for ${kind}`);
  for (const kind of ANIMAL_KINDS) assert(list.animals[kind], `${code}: no name for ${kind}`);
  for (const lines of Object.values(list.cheers)) assert.equal(new Set(lines).size, lines.length, `${code}: repeated message`);
  assert.equal(list.difficulties.length, DIFFICULTIES.length);
}
const used = [
  ...[...read('index.html').matchAll(/data-t(?:-label)?="(.+?)"/g)].map((m) => m[1]),
  ...[...(read('js/main.js') + read('js/messages.js')).matchAll(/\bwords\.(\w+)/g)].map((m) => m[1]).filter((k) => k !== 'js'),
];
for (const key of used) assert(key in LANGUAGES.en, `no words for ${key}`);
for (const key of Object.keys(LANGUAGES.en)) assert(used.includes(key), `${key} is never shown`);
console.log(`${Object.keys(LANGUAGES).length} languages complete.`);
