import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/families/hashCommon.js',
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

test('SeparateChaining iterator exposes single current pointer (or null) and routes polyline in empty gutters without overlapping nodes', () => {
  domain.Node.nextId = 0;
  const model = new domain.SeparateChainingHashTable(5, 3.0);
  // Populate ALL 5 adjacent buckets including multi-node chains so both flanked and edge gutters are tested
  for (const k of ['0', '5', '10', '1', '6', '2', '7', '12', '3', '4', '9']) {
    model.insert(k, () => {}, false);
  }
  const snaps = [];
  const rec = (data, meta) => snaps.push({ state: data, meta });
  const visited = model.iterate(rec);

  const expected = model.getSnapshotData().table.flatMap(chain => chain.map(n => n.key));
  assert.deepEqual(visited, expected);
  assert.ok(snaps.some(s => s.meta.iterator?.flashCurrent));
  assert.ok(snaps.some(s => s.meta.iterator && s.meta.iterator.current === null && !s.meta.iterator.cross));
  assert.ok(snaps.some(s => s.meta.iterator?.cross));
  assert.equal(snaps[snaps.length - 1].meta.iterator ?? null, null);

  const resolved = snaps.map(s => ({ ...s, resolved: domain.layout.resolve(s) }));

  // Helper: check open segment interior does not intersect expanded node rect
  function segIntersectsRect(ax, ay, bx, by, rx, ry, rw, rh) {
    const eps = 0.5;
    const minX = rx + eps;
    const maxX = rx + rw - eps;
    const minY = ry + eps;
    const maxY = ry + rh - eps;
    if (Math.abs(ax - bx) < 0.01) {
      if (ax <= minX || ax >= maxX) return false;
      return Math.max(ay, by) > minY && Math.min(ay, by) < maxY;
    }
    if (Math.abs(ay - by) < 0.01) {
      if (ay <= minY || ay >= maxY) return false;
      return Math.max(ax, bx) > minX && Math.min(ax, bx) < maxX;
    }
    return false;
  }

  for (let i = 0; i < resolved.length; i++) {
    const cur = resolved[i];
    const prev = i > 0 ? resolved[i - 1] : null;
    for (const rawMorphProgress of prev ? [0.2, 0.5, 0.8, 1] : [1]) {
      const compiled = domain.sceneCompiler.compile({
        snapA: prev || cur,
        snapB: prev ? cur : null,
        rawMorphProgress,
        theme: CORE_THEMES.light,
        hoveredRecordId: null
      });
      const iterPtr = compiled.pointers.find(p => p.id === 'sc:ptr:iter:current');
      const arrow = compiled.connectors.find(c => c.id === 'sc:ptr:iter:arrow');
      if (rawMorphProgress === 1 && cur.meta.iterator) {
        assert.ok(iterPtr, 'current pointer variable should render');
        assert.ok(compiled.pointers.some(p => p.id === 'sc:ptr:iter:handle'), 'iterator handle should render');
        if (cur.meta.iterator.current === null) {
          assert.equal(arrow, undefined, 'current arrow must be absent when current is null');
        } else {
          assert.ok(arrow && arrow.route === 'polyline', 'current arrow must use orthogonal polyline');
          const pts = arrow.points;
          if (pts.length >= 2) {
            const lastSegLen = Math.hypot(pts[pts.length - 1].x - pts[pts.length - 2].x, pts[pts.length - 1].y - pts[pts.length - 2].y);
            assert.ok(lastSegLen > arrow.head * 1.4, `final segment (${lastSegLen}) must be noticeably longer than arrowhead (${arrow.head})`);
          }
          assert.ok(
            compiled.drawOrder.some(item => item.kind === 'connector' && item.value.id === 'sc:ptr:iter:arrow'),
            'current arrow must be recorded in drawOrder so SceneEngine renders it'
          );
        }
        if (cur.meta.iterator.flashYieldNode) {
          const nf = compiled.overlays.find(o => o.id === 'sc:iter:flash:next');
          assert.equal(nf?.kind, 'circleFlash');
        }
        // Iterator must sit strictly below hashTable struct AND all chain nodes
        const structBottom = Math.max(...compiled.records.filter(r => r.id.startsWith('struct:')).map(r => r.y + r.h));
        const nodeRecs = compiled.records.filter(r => /^\d+$/.test(r.id));
        const nodesBottom = Math.max(...nodeRecs.map(r => r.y + r.h));
        assert.ok(iterPtr.y > structBottom + 20, 'Iterator must sit below hashTable struct panel');
        assert.ok(iterPtr.y > nodesBottom + 20, 'Iterator must sit below all chain nodes');
      }
      if (arrow) {
        const nodeRecs = compiled.records.filter(r => /^\d+$/.test(r.id));
        for (let k = 0; k < arrow.points.length - 1; k++) {
          const p1 = arrow.points[k];
          const p2 = arrow.points[k + 1];
          assert.ok(Number.isFinite(p1.x) && Number.isFinite(p1.y));
          for (const nr of nodeRecs) {
            assert.equal(
              segIntersectsRect(p1.x, p1.y, p2.x, p2.y, nr.x, nr.y, nr.w, nr.h),
              false,
              `Iterator arrow segment (${p1.x},${p1.y})->(${p2.x},${p2.y}) overlapped node ${nr.id} at (${nr.x},${nr.y},${nr.w},${nr.h})`
            );
          }
        }
      }
    }
  }

  // Empty table test
  const empty = new domain.SeparateChainingHashTable(5, 2);
  const emptySnaps = [];
  const emptyVisited = empty.iterate((d, m) => emptySnaps.push({ state: d, meta: m }));
  assert.deepEqual(emptyVisited, []);
  assert.ok(emptySnaps.some(s => s.meta.iterator && s.meta.iterator.current === null));
});

