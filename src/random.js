// A random number generator that starts from a seed.
// Math.random() gives different numbers every time. This one gives the same
// numbers for the same seed, so the same seed always builds the same house.
// (The formula is a well-known small generator called mulberry32.)
export function createRandom(seed) {
  let state = seed >>> 0;

  // Returns a decimal from 0 up to (but not including) 1, like Math.random().
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = state;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  }

  return {
    // True with the given chance: chance(0.25) is true about 1 time in 4.
    chance: (probability) => next() < probability,

    // One random item from a list.
    pick: (list) => list[Math.floor(next() * list.length)],

    // A shuffled copy of a list. The original list is not changed.
    shuffle(list) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}
