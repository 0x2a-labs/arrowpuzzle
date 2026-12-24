// What the finish page says. Each list is shown in order and starts over only
// when every message has been seen, so nothing repeats for a long while.

// Finished without tapping a blocked arrow.
const CLEAN = [
  'Every tap was right',
  'What a sharp eye',
  'Flawless',
  'Neat as a garland',
  'Beautifully done',
  'You make it look easy',
  'Not a petal out of place',
  'Wonderful focus',
  'A perfect bloom',
  'Clever and calm',
  'Smooth from start to finish',
  'Superb',
  'You saw every path',
  'Steady and sure',
  'Simply lovely',
  'Right every time',
  'That was graceful',
  'Spotless',
  'Well spotted, every one',
  'Masterful',
  'A clean sweep',
  'Perfectly clear',
  'Your garden is proud',
  'Brilliant',
];

// Finished after a few wrong taps: just as warm, about patience and solving it.
const PERSISTED = [
  'You worked it out',
  'Patience pays off',
  'Nicely untangled',
  'You found the way',
  'Well done, you got there',
  'Good thinking',
  'Every arrow is free',
  'You stayed with it',
  'Look at it bloom',
  'One step at a time',
  'You cracked it',
  'Lovely finish',
  'Persistence suits you',
  'Well solved',
  'Slow and steady wins',
  'Bravo',
  'Calmly done',
  'Another one blooms',
  'That is how it is done',
  'You always find a way',
  'Well played',
  'All clear, wonderful',
  'Your garden is growing',
  'Good things take time',
];

export function cheer(mistakes, seen) {
  const kind = mistakes ? 'persisted' : 'clean';
  const list = mistakes ? PERSISTED : CLEAN;
  const count = seen[kind] ?? 0;
  seen[kind] = count + 1;
  return list[count % list.length];
}

export function playingTime(ms) {
  const seconds = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  if (!minutes) return `${seconds} sec`;
  if (minutes < 60) return seconds % 60 ? `${minutes} min ${seconds % 60} sec` : `${minutes} min`;
  return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}
