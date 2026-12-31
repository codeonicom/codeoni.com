// The same numbers every run, so a game can be played again and a failure repeated.
export function seededRandom(seed) {
  let state = seed;
  return () => (state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}
