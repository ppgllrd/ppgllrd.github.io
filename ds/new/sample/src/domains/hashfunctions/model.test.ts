import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { HashSceneCompiler } from './adapter';
import { HashLayout } from './layout';
import { factorize, hashKey, makeWords, simulateHash, validateHashConfig, type HashConfig } from './model';

const base: HashConfig = { mode: 'MODULAR', m: 70, n: 100, pattern: '10', offset: 'fixed',
  prime: 1009, a: 59, b: 17, base: 31, dataset: 'unique' };

test('modular patterns expose common-factor clustering and preserve counts and samples', () => {
  const frames = simulateHash(base), final = frames.at(-1)!.state;
  assert.equal(final.stats.n, 100);
  assert.equal(final.stats.empty, 63);
  assert.equal(final.buckets.reduce((a, b) => a + b, 0), 100);
  assert.deepEqual(final.samples[3], [3, 73, 143, 213]);
  assert.equal(frames[0].state.stats.n, 0);
  assert.equal(frames[0].state.buckets[3], 0);
  assert.deepEqual(factorize(70), [{ prime: 2, exp: 1 }, { prime: 5, exp: 1 }, { prime: 7, exp: 1 }]);
});

test('MAD uses exact integer arithmetic and polynomial hashes show expected collisions', () => {
  const mad: HashConfig = { ...base, mode: 'MAD', prime: 10007, a: 10006, b: 9999 };
  assert.equal(hashKey(49999903, mad), Number(((10006n * 49999903n + 9999n) % 10007n) % 70n));
  const poly: HashConfig = { ...base, mode: 'POLY', m: 97, base: 1 };
  assert.equal(hashKey('abc', poly), hashKey('cba', poly));
  const bad = { ...poly, m: 100, base: 20 };
  assert.equal(hashKey('foo_tion', bad), hashKey('bar_tion', bad));
  const words = makeWords(12, 'anagrams');
  assert.ok(words.every(word => [...word].sort().join('') === 'abcdefghij'));
});

test('invalid configurations are rejected and histogram frames compile in both themes', () => {
  assert.ok(validateHashConfig({ ...base, m: 1 }));
  assert.ok(validateHashConfig({ ...base, mode: 'MAD', m: 1009 }));
  assert.ok(validateHashConfig({ ...base, mode: 'MAD', a: 0 }));
  assert.ok(validateHashConfig({ ...base, mode: 'POLY', base: 0 }));
  for (const snapshot of simulateHash(base)) {
    const resolved = HashLayout.resolve(snapshot, {});
    for (const theme of Object.values(CORE_THEMES)) {
      const scene = HashSceneCompiler.compile({ snapA: { ...snapshot, resolved }, snapB: null, t: 1,
        rawMorphProgress: 1, playbackState: 'IDLE', theme, viewOpts: {}, hoveredRecordId: null, dimGroupIds: null });
      assert.equal(scene.records.filter(r => r.id.startsWith('bucket:')).length, base.m);
      assert.ok(scene.records.every(r => Number.isFinite(r.x) && Number.isFinite(r.y)));
    }
  }
});

test('histogram bars stay anchored during interpolation', () => {
  const [a, b] = simulateHash(base);
  const scene = HashSceneCompiler.compile({
    snapA: { ...a, resolved: HashLayout.resolve(a, {}) }, snapB: { ...b, resolved: HashLayout.resolve(b, {}) },
    t: 0.5, rawMorphProgress: 0.5, playbackState: 'MORPH', theme: CORE_THEMES.light,
    viewOpts: {}, hoveredRecordId: null, dimGroupIds: null
  });
  const bar = scene.records.find(record => record.id === 'bucket:3')!;
  assert.ok(bar.h! > 0);
  assert.equal(bar.y + bar.h!, 400);
  assert.equal(bar.cells![0].h, bar.h);
});
