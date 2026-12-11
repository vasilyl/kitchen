/**
 * Deterministic seeded PRNG (Mulberry32) + string seed hashing.
 * Ensures the same seed produces the exact same kitchen layout and orders
 * so family members and friends can compete on identical runs.
 */

export function hashSeed(str) {
  const clean = String(str || '2027').trim().toUpperCase();
  let h = 2166136261 >>> 0;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createPRNG(seedStr) {
  let state = hashSeed(seedStr) || 1;

  function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next,
    int(min, maxInclusive) {
      return Math.floor(next() * (maxInclusive - min + 1)) + min;
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    shuffle(arr) {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

export function randomSeedCode() {
  const words = ['OLIVIE', 'RUBY', 'BANYA', '2027', 'MANDARIN', 'ELKA', 'SALUT', 'MOROZ'];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${word}-${num}`;
}
