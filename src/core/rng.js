/**
 * src/core/rng.js - Generador pseudoaleatorio determinista (Mulberry32) y utilidades puras
 */

export function createSeededRng(seed = 1337) {
  let a = Number(seed) >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomFloat(rng = Math.random) {
  return rng();
}

export function randomInt(min, max, rng = Math.random) {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  return Math.floor(rng() * (high - low + 1)) + low;
}

export function chance(probability, rng = Math.random) {
  return rng() < probability;
}

export function pickRandom(items, rng = Math.random) {
  if (!Array.isArray(items) || items.length === 0) return undefined;
  return items[Math.floor(rng() * items.length)];
}
