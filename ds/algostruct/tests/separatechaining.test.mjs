import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'apps/separatechaining/model.js',
  'apps/separatechaining/layout.js',
  'apps/separatechaining/adapter.js'
]);

const { CORE_THEMES } = AlgoStruct.core;
const domain = AlgoStruct.domains.separatechaining;

function runTrace() {
  domain.Node.nextId = 0;
  const model = new domain.SeparateChainingHashTable(5, 0.75);
  const scenes = [];
  const record = (data, meta) => scenes.push({ state: data, meta });
  for (const [method, key] of [
    ['insert', 'a'], ['insert', 'f'], ['insert', 'k'], ['search', 'f'],
    ['search', 'x'], ['insert', '3'], ['insert', 'cat'], ['insert', 'a'],
    ['delete', 'f'], ['delete', 'missing']
  ]) {
    model[method](key, record);
  }
  return { model, scenes };
}

test('SeparateChaining model handles collision chains, updates, deletes, and prime rehashing', () => {
  const { model, scenes } = runTrace();
  assert.equal(model.capacity, 11);
  assert.equal(model.size, 4);
  assert.equal(model.search('f', () => {}), false);
  assert.equal(model.search('a', () => {}), true);
  assert.equal(model.search('cat', () => {}), true);
  assert.ok(scenes.some(s => s.meta.rehashMode && s.meta.phase === 'FLYING'));
  assert.ok(scenes.some(s => s.meta.animation === 'slideDown'));
  assert.ok(scenes.some(s => s.meta.animation === 'slideUp'));
  assert.ok(scenes.some(s => s.meta.missIndex !== undefined));

  model.clear();
  assert.equal(model.size, 0);
  assert.equal(model.capacity, 11);
  assert.ok(model.getSnapshotData().table.every(chain => chain.length === 0));
});

test('SeparateChainingLayout resolves bounds and legend-safe camera in normal and rehash modes', () => {
  const { scenes } = runTrace();
  const normal = scenes.find(s => !s.meta.rehashMode && s.state.size > 0);
  const rehash = scenes.find(s => s.meta.rehashMode && s.meta.phase === 'FLYING');

  for (const snap of [normal, rehash]) {
    const resolved = domain.layout.resolve(snap);
    assert.equal(resolved.bounds.hasNodes, true);
    const cam = AlgoStruct.core.computeFittedCamera(domain.layout, resolved.bounds, 1440, 900);
    assert.ok(cam.scale >= 0.15 && cam.scale <= 1.8);
    assert.ok(resolved.bounds.minX * cam.scale + cam.x >= 247.9);
  }

  const defCam = AlgoStruct.core.computeDefaultCamera(domain.layout, 1440, 900);
  assert.ok(defCam.scale >= 0.15 && defCam.scale <= 1.8);
});

test('SeparateChainingSceneCompiler emits declarative primitives for struct, buckets, chains, hash box, rehash, and hover', () => {
  const { scenes } = runTrace();
  const resolvedSnaps = scenes.map(s => ({ ...s, resolved: domain.layout.resolve(s) }));

  // Normal collision chain scene with hashCalc and node highlight
  const hitSnap = resolvedSnaps.find(s => s.meta.highlightNode?.type === 'HIT');
  assert.ok(hitSnap);
  const hitNodeId = String(hitSnap.state.table[hitSnap.meta.highlightNode.col][hitSnap.meta.highlightNode.depth].id);

  const compiledNormal = domain.sceneCompiler.compile({
    snapA: hitSnap,
    snapB: null,
    rawMorphProgress: 1,
    theme: CORE_THEMES.light,
    hoveredRecordId: hitNodeId
  });

  assert.equal(compiledNormal.drawWorld, undefined);
  assert.notEqual(compiledNormal.hideGrid, true);
  assert.ok(compiledNormal.drawOrder.length > 0);
  assert.ok(compiledNormal.pointers.some(p => p.id === 'ptr:table'));
  assert.ok(compiledNormal.records.some(r => r.id === 'struct:table'));
  assert.ok(compiledNormal.records.some(r => r.id === 'struct:size'));
  assert.ok(compiledNormal.records.some(r => r.id === 'struct:maxLoadFactor'));
  assert.ok(compiledNormal.connectors.some(c => c.id === 'struct:table:arrow'));
  assert.ok(compiledNormal.records.some(r => r.id === 'hash:box'));
  assert.ok(compiledNormal.overlays.some(o => o.id === 'hash:key'));

  const hoveredRec = compiledNormal.records.find(r => r.id === hitNodeId);
  assert.ok(hoveredRec && hoveredRec.interactive);
  assert.equal(hoveredRec.ringColor, CORE_THEMES.light.RING_FOCUS);
  assert.ok(hoveredRec.tooltip.text.includes('mod'));

  // SlideDown / SlideUp transitions and Rehash flying frames in light & dark themes
  const flyingIdx = resolvedSnaps.findIndex(s => s.meta.rehashMode && s.meta.phase === 'FLYING');
  assert.ok(flyingIdx > 0);
  for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    const compiledFly = domain.sceneCompiler.compile({
      snapA: resolvedSnaps[flyingIdx - 1],
      snapB: resolvedSnaps[flyingIdx],
      rawMorphProgress: 0.75,
      theme,
      hoveredRecordId: null
    });
    assert.equal(compiledFly.drawWorld, undefined);
    assert.ok(compiledFly.overlays.some(o => o.text === 'Old Table'));
    assert.ok(compiledFly.overlays.some(o => o.text === 'New Table'));
    assert.ok(compiledFly.connectors.some(c => c.id === 'rehash:arrow'));
    assert.ok(compiledFly.connectors.some(c => c.id === 'rehash:flying:trail' && c.dashed === true));
    assert.ok(compiledFly.records.some(r => r.id.startsWith('rehash:flying:')));
  }
});
