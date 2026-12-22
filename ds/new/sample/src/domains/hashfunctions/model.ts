import type { TraceSnapshot } from '../../core/types';

export type HashMode = 'MODULAR' | 'MAD' | 'POLY';
export type Dataset = 'unique' | 'suffix' | 'anagrams';
export interface HashConfig {
  mode: HashMode; m: number; n: number; pattern: string; offset: 'fixed' | 'mult10';
  prime: number; a: number; b: number; base: number; dataset: Dataset;
}
export interface HashStats { m: number; n: number; mean: number; empty: number; max: number; std: number; cv: number; }
export interface HashState { buckets: number[]; samples: (number | string)[][]; stats: HashStats; }
export type HashSnapshot = TraceSnapshot<HashState, Record<string, never>>;

export function factorize(n: number): { prime: number; exp: number }[] {
  if (!Number.isInteger(n) || n < 2) return [];
  const result: { prime: number; exp: number }[] = [];
  for (let d = 2; d * d <= n; d += d === 2 ? 1 : 2) {
    let exp = 0;
    while (n % d === 0) { n /= d; exp++; }
    if (exp) result.push({ prime: d, exp });
  }
  if (n > 1) result.push({ prime: n, exp: 1 });
  return result;
}
export function factorDescription(n: number): string {
  const factors = factorize(n);
  if (!factors.length) return 'Invalid (< 2)';
  if (factors.length === 1 && factors[0].exp === 1) return `${n} is prime`;
  return `Composite: ${n} = ${factors.map(f => f.exp > 1 ? `${f.prime}^${f.exp}` : f.prime).join(' × ')}`;
}
export function validateHashConfig(c: HashConfig): string | null {
  if (!Number.isInteger(c.n) || c.n < 10 || c.n > 500000) return 'Input size N must be an integer between 10 and 500,000.';
  if (!Number.isInteger(c.m) || c.m < 2 || c.m > 5000) return 'Table size M must be an integer between 2 and 5,000.';
  if (c.mode === 'MAD') {
    if (!Number.isInteger(c.prime) || c.prime <= c.m || factorize(c.prime).length !== 1 || factorize(c.prime)[0].exp !== 1)
      return 'Prime p must be prime and strictly greater than M.';
    if (!Number.isInteger(c.a) || c.a < 1 || c.a >= c.prime) return `Constant a must be an integer in [1, ${c.prime - 1}].`;
    if (!Number.isInteger(c.b) || c.b < 0 || c.b >= c.prime) return `Constant b must be an integer in [0, ${c.prime - 1}].`;
  }
  if (c.mode === 'POLY' && (!Number.isInteger(c.base) || c.base < 1 || c.base > 10000))
    return 'Polynomial base p must be an integer in [1, 10,000].';
  if (c.mode !== 'POLY' && c.pattern !== 'random' && (!/^\d+$/.test(c.pattern) || Number(c.pattern) < 1))
    return 'Pattern step must be a positive integer.';
  return null;
}
export function hashKey(key: number | string, c: HashConfig): number {
  if (c.mode === 'POLY') {
    if (typeof key !== 'string') throw new TypeError('Polynomial hashing requires a string key.');
    let hash = 0;
    for (let i = 0; i < key.length; i++) hash = (hash * c.base + key.charCodeAt(i)) % c.m;
    return hash;
  }
  if (typeof key !== 'number' || !Number.isSafeInteger(key)) throw new TypeError('Integer hashing requires a safe integer key.');
  if (c.mode === 'MAD') return Number(((BigInt(c.a) * BigInt(key) + BigInt(c.b)) % BigInt(c.prime) + BigInt(c.prime)) % BigInt(c.prime) % BigInt(c.m));
  return ((key % c.m) + c.m) % c.m;
}
export function hashStats(buckets: readonly number[], n: number): HashStats {
  const m = buckets.length;
  if (!m) return { m: 0, n: 0, mean: 0, empty: 0, max: 0, std: 0, cv: 0 };
  const mean = n / m;
  let sum = 0, empty = 0, max = 0;
  for (const count of buckets) { sum += (count - mean) ** 2; if (!count) empty++; max = Math.max(max, count); }
  const std = Math.sqrt(sum / m);
  return { m, n, mean, empty, max, std, cv: mean ? std / mean : 0 };
}
export function emptyHashState(): HashState {
  return { buckets: [], samples: [], stats: hashStats([], 0) };
}
export function hashSnapshot(state: HashState, text: string): HashSnapshot {
  return { state, meta: {}, text, pause: false, visualOnly: false, keepStatus: false };
}
const syllables = ['la', 'de', 'que', 'el', 'en', 'un', 'ser', 'se', 'no', 'por', 'con', 'su', 'pa', 'ra', 'qui', 'xo', 'te', 'man', 'cha', 'san', 'cho', 'pan', 'za', 'dul', 'ci', 'ne', 'ca', 'ba', 'lle', 'ro', 'an', 'dan'];
export function makeWords(n: number, mode: Dataset, random: () => number = Math.random): string[] {
  const result: string[] = [], used = new Set<string>();
  for (let i = 0; i < n; i++) {
    if (mode === 'anagrams') {
      const chars = 'abcdefghij'.split('');
      for (let j = chars.length - 1; j > 0; j--) {
        const k = Math.floor(random() * (j + 1));
        [chars[j], chars[k]] = [chars[k], chars[j]];
      }
      result.push(chars.join(''));
    } else {
      let stem = '';
      for (let attempt = 0; attempt < 8; attempt++) {
        const len = 3 + Math.floor(random() * 3);
        let word = '';
        for (let j = 0; j < len; j++) word += syllables[Math.floor(random() * syllables.length)];
        if (!used.has(word)) { stem = word; break; }
      }
      if (!stem) stem = `w${i.toString(36)}`;
      used.add(stem); result.push(mode === 'suffix' ? `${stem}_tion` : stem);
    }
  }
  return result;
}
export function simulateHash(c: HashConfig, random: () => number = Math.random, words?: string[]): HashSnapshot[] {
  const error = validateHashConfig(c);
  if (error) throw new RangeError(error);
  const buckets = Array<number>(c.m).fill(0), samples = Array.from({ length: c.m }, () => [] as (number | string)[]);
  const keys = c.mode === 'POLY' ? words ?? makeWords(c.n, c.dataset, random) : null;
  if (keys && keys.length !== c.n) throw new RangeError('Dataset length must match N.');
  const snapshots: HashSnapshot[] = [];
  const save = (n: number) => {
    const state = { buckets: [...buckets], samples: samples.map(s => [...s]), stats: hashStats(buckets, n) };
    snapshots.push({ ...hashSnapshot(state, n === c.n ? `Simulation complete: ${n} keys.` : `Processing ${n} / ${c.n} keys.`),
      morphDurationSeconds: 1 / 60 });
  };
  save(0);
  const batch = Math.max(50, Math.round(c.n / 55));
  for (let i = 0; i < c.n; i++) {
    const key = keys ? keys[i] : c.pattern === 'random' ? Math.floor(random() * c.n * 100)
      : i * Number(c.pattern) + (c.mode === 'MAD' || c.offset === 'fixed' ? 3 : Math.floor(random() * 10) * 10);
    const index = hashKey(key, c);
    buckets[index]++;
    if (samples[index].length < 4) samples[index].push(key);
    if ((i + 1) % batch === 0 || i + 1 === c.n) save(i + 1);
  }
  return snapshots;
}
