import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { TraversalSceneCompiler } from './adapter';
import { TraversalLayout } from './layout';
import { makeGraph, traversal, traversalSnapshots, type Graph } from './model';

test('breadth-first and depth-first traces preserve the original visitation order and parents', () => {
  const graph: Graph = { nodes: [1, 2, 3, 4].map(id => ({ id, label: String(id) })),
    edges: [{ from: 1, to: 2 }, { from: 1, to: 3 }, { from: 2, to: 4 }, { from: 3, to: 4 }] };
  const bfs = traversal(graph, 1, false).at(-1)!, dfs = traversal(graph, 1, true).at(-1)!;
  assert.deepEqual(bfs.visitedSequence, [1, 2, 3, 4]);
  assert.deepEqual(dfs.visitedSequence, [1, 3, 4, 2]);
  assert.equal(bfs.parentMap.get(4), 2);
  assert.equal(dfs.parentMap.get(4), 3);
  assert.equal(graph.edges[0].id, undefined);
});
test('all graph types and their traversal frames compile', () => {
  for (const kind of ['graph1', 'weightedRandom', 'complete7', 'cycle10', 'star12', 'grid5x5', 'tree5', 'bridge8']) {
    const graph = makeGraph(kind), start = graph.nodes[0].id, opts = {};
    for (const depthFirst of [false, true]) {
      const snaps = traversalSnapshots(graph, start, depthFirst);
      assert.ok(snaps.length > 1);
      for (const snap of snaps) {
        const scene = TraversalSceneCompiler.compile({
          snapA: { ...snap, resolved: TraversalLayout.resolve(snap, opts) }, snapB: null, t: 0, rawMorphProgress: 0,
          playbackState: 'IDLE', theme: CORE_THEMES.light, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
        });
        for (const c of scene.backConnectors || []) assert.ok([c.x1, c.y1, c.x2, c.y2].every(Number.isFinite));
      }
    }
  }
});
