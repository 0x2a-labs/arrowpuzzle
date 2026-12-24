import { words } from './words.js';

// Which finish message comes next. Nothing repeats until all have been seen.
export function nextCheer(mistakes, seen) {
  const kind = mistakes ? 'persisted' : 'clean';
  const count = seen[kind] ?? 0;
  seen[kind] = count + 1;
  return { kind, count };
}

export function cheerText({ kind, count }) {
  const list = words.cheers[kind];
  return list[count % list.length];
}

export function playingTime(ms) {
  const seconds = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  if (!minutes) return words.seconds(seconds);
  if (minutes < 60) return words.minutes(minutes, seconds % 60);
  return words.hours(Math.floor(minutes / 60), minutes % 60);
}
