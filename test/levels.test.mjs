// Run with: node test/levels.test.mjs
// Plays the first 1000 levels from start to finish using the game's own rules.
import assert from 'node:assert/strict';
import { createLevel, firstBlocker, DIRS } from '../js/levels.js';

let slowest = 0;
let worstCoverage = 1;
for (let n = 1; n <= 1000; n++) {
  const started = performance.now();
  const level = createLevel(n);
  slowest = Math.max(slowest, performance.now() - started);
  worstCoverage = Math.min(worstCoverage, level.coverage);

  const seen = new Set();
  for (const arrow of level.arrows) {
    assert(arrow.cells.length >= 2, `level ${n}: arrow too short`);
    for (const [i, c] of arrow.cells.entries()) {
      assert(level.mask[c] && !seen.has(c), `level ${n}: overlap or outside the shape`);
      seen.add(c);
      if (!i) continue;
      const p = arrow.cells[i - 1];
      const dist =
        Math.abs((p % level.cols) - (c % level.cols)) +
        Math.abs(Math.floor(p / level.cols) - Math.floor(c / level.cols));
      assert.equal(dist, 1, `level ${n}: broken body`);
    }
    const [a, b] = arrow.cells.slice(-2);
    const { dx, dy } = DIRS[arrow.dir];
    assert.equal(b - a, dy * level.cols + dx, `level ${n}: head points the wrong way`);
  }

  const present = new Set(level.arrows.map((a) => a.id));
  while (present.size) {
    const movable = level.arrows.find((a) => present.has(a.id) && !firstBlocker(level, a, present));
    assert(movable, `level ${n}: stuck with ${present.size} arrows left`);
    present.delete(movable.id);
  }
  if (n <= 5) assert.deepEqual(createLevel(n), level, 'same number must give the same board');
  if ([1, 2, 3, 5, 10, 13, 20, 40, 70, 100, 200].includes(n)) {
    console.log(
      `level ${n}: ${level.cols}x${level.rows} ${level.shape ?? ''} ${level.arrows.length} arrows, ` +
        `${Math.round(level.coverage * 100)}% filled, ${Math.round(level.openShare * 100)}% open at start`,
    );
  }
}
console.log(`1000 levels solved. Slowest ${slowest.toFixed(1)} ms, emptiest ${Math.round(worstCoverage * 100)}% filled.`);
