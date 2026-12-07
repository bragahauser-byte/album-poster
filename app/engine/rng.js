// Deterministic randomness. Every random choice in a poster comes from a
// stream seeded by the recipe (seed + what the choice is about), so the same
// data, seed and algorithm version always give the same poster.

/** FNV-1a 32-bit hash of a string. */
export function hash(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** mulberry32: small, fast, good enough for composition choices. */
export function stream(...parts) {
  let a = hash(parts.join("␟"))
  const next = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    /** approximately normal, mean 0, sd 1 */
    gauss: () => (next() + next() + next() + next() - 2) * 1.7320508,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
  }
}
