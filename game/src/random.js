// Sky Courier — seeded random numbers.
// One job: deterministic randomness so a seed always builds the same world.

/** Mulberry32: a small, fast seeded PRNG. Returns a function giving [0, 1). */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a seeded rng. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Float in [min, max] from a seeded rng. */
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of an array from a seeded rng. */
export function randPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** Smoothstep helper used by the value-noise interpolation. */
export function smooth(t) {
  return t * t * (3 - 2 * t);
}

/** 2D value noise: a hash of integer lattice points, smoothly interpolated. */
export function valueNoise(x, z, seed) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const hash = (ix, iz) => {
    let h = (ix * 374761393 + iz * 668265263 + seed * 974634721) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (((h ^ (h >>> 16)) >>> 0) % 10000) / 10000;
  };
  const a = hash(xi, zi);
  const b = hash(xi + 1, zi);
  const c = hash(xi, zi + 1);
  const d = hash(xi + 1, zi + 1);
  const u = smooth(xf);
  const v = smooth(zf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal noise: several octaves of value noise, for rolling hills. */
export function fbmNoise(x, z, seed, octaves) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(x * freq, z * freq, seed + o * 101) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
}

/** A slow, smooth gust factor in [-1, 1] for the wind at time t (seconds). */
export function gustAt(t, seed) {
  const slow = Math.sin(t * 0.45 + seed * 1.7);
  const fast = Math.sin(t * 1.31 + seed * 0.6) * 0.5;
  return (slow + fast) / 1.5;
}
