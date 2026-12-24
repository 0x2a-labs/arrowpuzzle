// Level generator. The same level number always gives the same board, on every
// phone, so nothing has to be stored or downloaded and the campaign never ends.
//
// An arrow is a list of cells from tail to head, plus the direction it leaves in.
// It can leave when every cell between its head and the board edge is empty.
// Removing an arrow can only ever open lanes, never close them, so a board is
// solvable exactly when no group of arrows blocks itself in a circle. We check
// that before accepting each arrow, which means the player can never get stuck.

// Bump this if a change makes existing level numbers produce different boards:
// it makes half-finished boards restart cleanly instead of resuming wrongly.
export const GENERATOR_VERSION = 1;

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

export function levelPlan(n) {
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

function laneCells(arrow, cols, rows) {
  const { dx, dy } = DIRS[arrow.dir];
  const head = arrow.cells[arrow.cells.length - 1];
  const lane = [];
  let x = (head % cols) + dx;
  let y = Math.floor(head / cols) + dy;
  while (x >= 0 && y >= 0 && x < cols && y < rows) {
    lane.push(y * cols + x);
    x += dx;
    y += dy;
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

  const tryPlace = (cells) => {
    const [a, b] = cells.slice(-2);
    const step = b - a;
    const dir = step === -cols ? 0 : step === 1 ? 1 : step === cols ? 2 : 3;
    const arrow = { cells, dir };
    arrow.lane = laneCells(arrow, cols, rows);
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
        if (rng() < 0.5) cells.reverse();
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

export function createLevel(n) {
  const plan = levelPlan(n);
  const rng = mulberry32(n * 104729 + 71);
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < 8; i++) {
    const board = attempt(plan, rng);
    const score = board.coverage * 3 - Math.abs(board.openShare - plan.openness);
    if (score > bestScore) {
      bestScore = score;
      best = board;
    }
  }
  colourArrows(best.arrows, plan.cols, plan.rows, COLOUR_COUNT, rng);
  return {
    number: n,
    cols: plan.cols,
    rows: plan.rows,
    shape: plan.shape,
    mask: best.mask,
    arrows: best.arrows.map((a, id) => ({ id, ...a })),
    coverage: best.coverage,
    openShare: best.openShare,
  };
}

// The first arrow in the way, or null when the lane is clear. `present` is the
// set of arrow ids still on the board.
export function firstBlocker(level, arrow, present) {
  for (let i = 0; i < arrow.lane.length; i++) {
    for (const other of level.arrows) {
      if (present.has(other.id) && other.cells.includes(arrow.lane[i])) {
        return { arrow: other, distance: i + 1 };
      }
    }
  }
  return null;
}
