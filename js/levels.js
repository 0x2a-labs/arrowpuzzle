// Level generator. The same level number always gives the same board, on every
// phone, so nothing has to be stored or downloaded and the campaign never ends.
//
// An arrow is a list of cells from tail to head, plus the direction it leaves in.
// It can leave when every cell between its head and the board edge is empty.
// Removing an arrow can only ever open lanes, never close them, so a board is
// solvable exactly when no group of arrows blocks itself in a circle. We check
// that before accepting each arrow, which means the player can never get stuck.
//
// The harder settings add three things, and each keeps that promise because it
// too can only be opened, never closed:
//   leaves  lie across a cell and turn any arrow that reaches them
//   key     one arrow carries it; locked arrows wait until that arrow has left
//   pairs   two arrows tied together, which leave together when both are clear

// Bump this if a change makes existing level numbers produce different boards:
// it makes half-finished boards restart cleanly instead of resuming wrongly.
export const GENERATOR_VERSION = 1;

// Easy is the original game and its boards must never change. The others grow
// taller first, because that adds arrows without making them smaller.
export const DIFFICULTIES = [
  { name: 'Easy' },
  { name: 'Medium', cols: 11, start: 3.6, growth: 0.9, breather: 0.5, length: 11, tangle: 0.3, free: 0.09, locks: 3, pairs: 2,
    extras: [[], ['leaves'], ['key'], ['pairs']] },
  { name: 'Hard', cols: 13, start: 4, growth: 1.05, breather: 0.7, length: 13, tangle: 0.7, free: 0.065, locks: 4, pairs: 3,
    extras: [['leaves'], ['key'], ['pairs'], ['leaves', 'key'], ['key', 'pairs'], ['leaves', 'pairs']] },
  { name: 'Expert', cols: 15, start: 5, growth: 1.2, breather: 1, length: 15, tangle: 1, free: 0, locks: 6, pairs: 4,
    extras: [['leaves', 'key'], ['key', 'pairs'], ['leaves', 'pairs'], ['leaves', 'key', 'pairs']] },
];

export const DIRS = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Picture boards. x and y run from -1 to 1 across the board.
const SHAPES = {
  heart: (x, y) => {
    const px = x * 1.18;
    const py = -y * 1.2 + 0.12;
    const a = px * px + py * py - 1;
    return a * a * a - px * px * py * py * py <= 0.02;
  },
  diamond: (x, y) => Math.abs(x) + Math.abs(y) <= 1.12,
  circle: (x, y) => x * x + y * y <= 1.08,
  flower: (x, y) => {
    const r = Math.hypot(x, y);
    return r <= 0.93 + 0.27 * Math.cos(4 * Math.atan2(y, x) + Math.PI);
  },
  hourglass: (x, y) => Math.abs(x) <= 0.4 + 0.65 * Math.abs(y),
};
const SHAPE_NAMES = Object.keys(SHAPES);

export function levelPlan(n, difficulty) {
  return difficulty ? harderPlan(n, DIFFICULTIES[difficulty]) : easyPlan(n);
}

function harderPlan(n, mode) {
  const rng = mulberry32(n * 6271 + mode.cols);
  let effective = n > 100 ? 65 + Math.floor(rng() * 45) : n;
  if (n > 10 && n % 5 === 3) effective = Math.ceil(effective * mode.breather);
  let cols = Math.max(4, Math.min(mode.cols, Math.round(mode.start + mode.growth * Math.sqrt(effective))));
  let rows = Math.round(cols * 1.6);
  let shape = null;
  if (n % 5 === 0) {
    shape = SHAPE_NAMES[(n / 5 - 1) % SHAPE_NAMES.length];
    cols = Math.max(8, cols);
    rows = shape === 'hourglass' ? Math.round(cols * 1.4) : cols + 2;
  }
  const progress = Math.min(1, effective / 60);
  return {
    cols,
    rows,
    shape,
    maxLength: Math.round(5 + (mode.length - 5) * progress),
    tangle: mode.tangle * (0.4 + 0.6 * progress),
    // Share of arrows that can leave at a typical moment. Small boards need more.
    free: mode.free + 0.15 * (1 - progress),
    extras: n < 6 ? [] : mode.extras[n % mode.extras.length],
    locks: mode.locks,
    pairs: mode.pairs,
  };
}

function easyPlan(n) {
  const rng = mulberry32(n * 7919 + 17);
  // Sizes grow gently, then vary within a comfortable range for a phone.
  let effective = n;
  if (n > 100) effective = 60 + Math.floor(rng() * 50);
  // A breather every few levels.
  if (n > 10 && n % 5 === 3) effective = Math.ceil(effective * 0.4);

  let cols = Math.max(4, Math.min(11, Math.round(3.4 + 0.78 * Math.sqrt(effective))));
  let rows = Math.round(cols * 1.35);
  let shape = null;
  if (n % 5 === 0) {
    shape = SHAPE_NAMES[(n / 5 - 1) % SHAPE_NAMES.length];
    cols = Math.max(7, cols);
    rows = shape === 'hourglass' ? Math.round(cols * 1.3) : cols + (shape === 'diamond' ? 2 : 0);
  }
  const progress = Math.min(1, effective / 90);
  return {
    cols,
    rows,
    shape,
    maxLength: Math.round(5 + 5 * progress),
    // Share of arrows that can already leave at the start: high is easier.
    openness: 0.6 - 0.4 * progress,
  };
}

// Direction after meeting a leaf. '/' and '\\' say which way the leaf lies.
const TURNS = { '/': [1, 0, 3, 2], '\\': [3, 2, 1, 0] };

// Every cell the arrow will cross on its way out, following any leaves.
function laneCells(cells, dir, cols, rows, leaves) {
  const head = cells[cells.length - 1];
  const lane = [];
  let x = (head % cols) + DIRS[dir].dx;
  let y = Math.floor(head / cols) + DIRS[dir].dy;
  while (x >= 0 && y >= 0 && x < cols && y < rows) {
    const c = y * cols + x;
    lane.push(c);
    // Led back to where it began. Its own cell in the lane marks it as stuck.
    if (c === head) break;
    if (leaves[c]) dir = TURNS[leaves[c]][dir];
    x += DIRS[dir].dx;
    y += DIRS[dir].dy;
  }
  return lane;
}

function attempt(plan, rng) {
  const { cols, rows } = plan;
  const size = cols * rows;
  const mask = new Array(size).fill(true);
  if (plan.shape) {
    const inside = SHAPES[plan.shape];
    for (let i = 0; i < size; i++) {
      const x = (((i % cols) + 0.5) / cols) * 2 - 1;
      const y = ((Math.floor(i / cols) + 0.5) / rows) * 2 - 1;
      mask[i] = inside(x, y);
    }
  }
  const leaves = {};
  if (plan.extras?.includes('leaves')) placeLeaves(leaves, mask, plan, rng);
  const owner = new Array(size).fill(-1);
  const arrows = [];
  const isFree = (c) => mask[c] && owner[c] === -1;
  const neighbours = (c) => {
    const x = c % cols;
    const y = Math.floor(c / cols);
    const out = [];
    if (y > 0) out.push(c - cols);
    if (x < cols - 1) out.push(c + 1);
    if (y < rows - 1) out.push(c + cols);
    if (x > 0) out.push(c - 1);
    return out;
  };

  // Would the arrow with this id end up (indirectly) waiting for itself?
  const waitsForItself = (id) => {
    const seen = new Set();
    const stack = [id];
    while (stack.length) {
      for (const c of arrows[stack.pop()].lane) {
        const other = owner[c];
        if (other === id) return true;
        if (other !== -1 && !seen.has(other)) {
          seen.add(other);
          stack.push(other);
        }
      }
    }
    return false;
  };

  const pointed = (cells) => {
    const [a, b] = cells.slice(-2);
    const step = b - a;
    const dir = step === -cols ? 0 : step === 1 ? 1 : step === cols ? 2 : 3;
    return { cells, dir, lane: laneCells(cells, dir, cols, rows, leaves) };
  };

  const tryPlace = (cells) => {
    const arrow = pointed(cells);
    const id = arrows.length;
    arrows.push(arrow);
    for (const c of cells) owner[c] = id;
    if (!waitsForItself(id)) return true;
    for (const c of cells) owner[c] = -1;
    arrows.pop();
    return false;
  };

  const walk = (start, length) => {
    const cells = [start];
    let current = start;
    while (cells.length < length) {
      const options = neighbours(current).filter((c) => isFree(c) && !cells.includes(c));
      if (!options.length) break;
      // Prefer tight corners so we do not leave little unusable pockets behind.
      let best = null;
      let bestScore = Infinity;
      for (const c of options) {
        const exits = neighbours(c).filter((m) => isFree(m) && !cells.includes(m)).length;
        const score = exits + rng() * 2.2;
        if (score < bestScore) {
          bestScore = score;
          best = c;
        }
      }
      cells.push(best);
      current = best;
    }
    return cells;
  };

  for (let pass = 0; pass < 4; pass++) {
    const minLength = pass < 2 ? 3 : 2;
    const order = [];
    for (let c = 0; c < size; c++) if (isFree(c)) order.push([rng(), c]);
    order.sort((p, q) => p[0] - q[0]);
    for (const [, cell] of order) {
      for (let tries = 0; tries < 4 && isFree(cell); tries++) {
        const length = minLength + Math.floor(rng() * (plan.maxLength - minLength + 1));
        const cells = walk(cell, length);
        if (cells.length < minLength) break;
        if (plan.tangle && rng() < plan.tangle) {
          // Point it across the board rather than straight out of it.
          const other = cells.slice().reverse();
          if (pointed(other).lane.length > pointed(cells).lane.length) cells.reverse();
        } else if (rng() < 0.5) cells.reverse();
        if (!tryPlace(cells)) tryPlace(cells.slice().reverse());
      }
    }
  }

  // Let tails grow into any gaps that are left.
  let grew = true;
  while (grew) {
    grew = false;
    for (let id = 0; id < arrows.length; id++) {
      const arrow = arrows[id];
      if (arrow.cells.length >= plan.maxLength + 3) continue;
      for (const c of neighbours(arrow.cells[0])) {
        if (!isFree(c)) continue;
        owner[c] = id;
        if (waitsForItself(id)) {
          owner[c] = -1;
          continue;
        }
        arrow.cells.unshift(c);
        grew = true;
        break;
      }
    }
  }

  const total = mask.filter(Boolean).length;
  const covered = owner.filter((o) => o !== -1).length;
  const open = arrows.filter((a) => a.lane.every((c) => owner[c] === -1)).length;
  return {
    arrows,
    mask,
    leaves,
    owner,
    coverage: covered / total,
    openShare: open / Math.max(1, arrows.length),
  };
}

// Neighbouring arrows get different colours so they are easy to tell apart.
function colourArrows(arrows, cols, rows, colours, rng) {
  const owner = new Array(cols * rows).fill(-1);
  arrows.forEach((a, id) => a.cells.forEach((c) => (owner[c] = id)));
  const used = new Array(colours).fill(0);
  arrows.forEach((arrow, id) => {
    const touching = new Array(colours).fill(0);
    for (const c of arrow.cells) {
      const x = c % cols;
      for (const m of [c - cols, c + cols, x > 0 ? c - 1 : -1, x < cols - 1 ? c + 1 : -1]) {
        const other = owner[m];
        if (other === undefined || other === -1 || other >= id) continue;
        touching[arrows[other].colour]++;
      }
    }
    let best = 0;
    let bestScore = Infinity;
    for (let k = 0; k < colours; k++) {
      const score = touching[k] * 100 + used[k] + rng() * 0.9;
      if (score < bestScore) {
        bestScore = score;
        best = k;
      }
    }
    arrow.colour = best;
    used[best]++;
  });
}

export const COLOUR_COUNT = 6;

// Leaves go inside the board, never side by side, so each one is easy to read.
function placeLeaves(leaves, mask, { cols, rows }, rng) {
  const wanted = Math.max(2, Math.round(mask.filter(Boolean).length / 42));
  const placed = [];
  for (let tries = 0; tries < 200 && placed.length < wanted; tries++) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    const c = y * cols + x;
    if (!mask[c] || placed.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 3)) continue;
    placed.push({ x, y });
    leaves[c] = rng() < 0.5 ? '/' : '\\';
    mask[c] = false;
  }
}

// Share of the leaves that turn at least one arrow.
function leafUse({ leaves, arrows }) {
  const all = Object.keys(leaves);
  const used = all.filter((c) => arrows.some((a) => a.lane.includes(Number(c))));
  return all.length ? used.length / all.length : 0;
}

// How many arrows can leave at a typical moment, playing one arrow at a time.
// Returns null if the board cannot be finished. Because leaving never closes a
// lane, one attempt is enough to know.
export function averageFree(level) {
  const present = new Set(level.arrows.map((a) => a.id));
  let total = 0;
  let steps = 0;
  while (present.size) {
    const free = level.arrows.filter((a) => present.has(a.id) && !whatBlocks(level, a, present));
    if (!free.length) return null;
    total += free.length;
    for (const one of together(level, free[(steps * 7) % free.length])) present.delete(one.id);
    steps++;
  }
  return total / steps;
}

const shuffled = (list, rng) =>
  list
    .map((item) => [rng(), item])
    .sort((p, q) => p[0] - q[0])
    .map(([, item]) => item);

// Where an arrow wears its key, lock or flower: halfway, and never on the head.
export const badgeCell = (arrow) => arrow.cells[Math.floor((arrow.cells.length - 1) / 2)];

const plain = (arrow) => arrow.lock === undefined && !arrow.key && arrow.partner === undefined;

// Everything that has to leave before this arrow can.
function waitsFor(level, arrow) {
  const seen = new Set();
  const stack = [arrow];
  while (stack.length) {
    const next = stack.pop();
    const needs = next.lane.map((c) => level.owner[c]).filter((id) => id !== -1);
    if (next.lock !== undefined) needs.push(next.lock);
    for (const id of needs) {
      if (seen.has(id)) continue;
      seen.add(id);
      stack.push(level.arrows[id]);
    }
  }
  return seen;
}

function addKey(level, wanted, rng) {
  // The key belongs on an arrow that takes some work to reach.
  const candidates = shuffled(level.arrows.filter(plain), rng)
    .map((arrow) => ({ arrow, needs: waitsFor(level, arrow) }))
    .sort((p, q) => q.needs.size - p.needs.size);
  const pick = candidates[Math.floor(candidates.length * 0.25)];
  if (!pick) return;
  const { arrow: key, needs } = pick;
  let locked = 0;
  for (const arrow of shuffled(level.arrows.filter(plain), rng)) {
    if (locked === wanted) break;
    if (arrow === key || needs.has(arrow.id)) continue;
    arrow.lock = key.id;
    if (averageFree(level) === null) delete arrow.lock;
    else locked++;
  }
  if (locked) key.key = true;
}

function addPairs(level, wanted, rng) {
  const middle = (a) => {
    const c = badgeCell(a);
    return [c % level.cols, Math.floor(c / level.cols)];
  };
  // Distance from an arrow's badge to the thread between two others.
  const toThread = (arrow, a, b) => {
    const [[px, py], [ax, ay], [bx, by]] = [middle(arrow), middle(a), middle(b)];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  };
  const threads = [];
  // No thread may run past a badge that is not its own.
  const readable = (a, b) =>
    level.arrows.every((c) => c === a || c === b || plain(c) || toThread(c, a, b) >= 1.2) &&
    threads.every(([c, d]) => toThread(a, c, d) >= 1.2 && toThread(b, c, d) >= 1.2);
  let made = 0;
  for (const a of shuffled(level.arrows, rng)) {
    if (made === wanted) return;
    if (!plain(a)) continue;
    const [ax, ay] = middle(a);
    // Close together, so the thread between them is short and easy to follow.
    const near = level.arrows.filter((b) => {
      const [bx, by] = middle(b);
      const apart = Math.hypot(ax - bx, ay - by);
      return b !== a && plain(b) && apart >= 1.4 && apart <= 4.5 && readable(a, b);
    });
    for (const b of shuffled(near, rng)) {
      a.partner = b.id;
      b.partner = a.id;
      if (averageFree(level) !== null) {
        b.colour = a.colour;
        threads.push([a, b]);
        made++;
        break;
      }
      delete a.partner;
      delete b.partner;
    }
  }
}

export function createLevel(n, difficulty) {
  const plan = levelPlan(n, difficulty);
  const rng = mulberry32(n * 104729 + 71 + difficulty * 15485863);
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < 8; i++) {
    const board = attempt(plan, rng);
    board.arrows.forEach((arrow, id) => (arrow.id = id));
    const score = difficulty
      ? board.coverage * 3 - 4 * Math.abs(averageFree(board) / board.arrows.length - plan.free) + leafUse(board)
      : board.coverage * 3 - Math.abs(board.openShare - plan.openness);
    if (score > bestScore) {
      bestScore = score;
      best = board;
    }
  }
  colourArrows(best.arrows, plan.cols, plan.rows, COLOUR_COUNT, rng);
  const level = { number: n, difficulty, cols: plan.cols, rows: plan.rows, shape: plan.shape, ...best };
  if (plan.extras?.includes('key')) addKey(level, plan.locks, rng);
  if (plan.extras?.includes('pairs')) addPairs(level, plan.pairs, rng);
  return level;
}

// The arrow itself, and the one it is tied to if it has one.
export function together(level, arrow) {
  return arrow.partner === undefined ? [arrow] : [arrow, level.arrows[arrow.partner]];
}

// What stops this arrow from leaving, or null when it can go. `present` is the
// set of arrow ids still on the board. `mover` is the arrow that is held up,
// which can be the partner of the one asked about.
export function whatBlocks(level, arrow, present) {
  for (const mover of together(level, arrow)) {
    if (mover.lock !== undefined && present.has(mover.lock)) {
      return { mover, arrow: level.arrows[mover.lock], locked: true, distance: 0 };
    }
    for (let i = 0; i < mover.lane.length; i++) {
      const other = level.owner[mover.lane[i]];
      if (other !== -1 && present.has(other)) {
        return { mover, arrow: level.arrows[other], locked: false, distance: i + 1 };
      }
    }
  }
  return null;
}
