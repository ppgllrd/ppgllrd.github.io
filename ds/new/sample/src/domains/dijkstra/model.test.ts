import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { DijkstraSceneCompiler } from './adapter';
import { DijkstraLayout } from './layout';
import { copyGraph, dijkstra, GRAPH_PRESETS, pathTo } from './model';

for (const optimized of [false, true]) {
  test(`Dijkstra ${optimized ? 'optimized' : 'basic'} finds shortest paths in the sample`, () => {
    const steps = dijkstra(GRAPH_PRESETS.sample, 'a', optimized), final = steps.at(-1)!.state;
    assert.deepEqual(Object.fromEntries(Object.entries(final.optimal).map(([v, c]) => [v, c.cost])), { a: 0, b: 3, d: 5, c: 7, e: 9 });
    assert.deepEqual(pathTo(final, 'e'), ['a', 'b', 'd', 'e']);
    assert.equal(Object.keys(steps[0].state.optimal).length, 1);
    assert.ok(steps.some(s => s.state.queue.length > 0));
    for (const step of steps) for (const theme of Object.values(CORE_THEMES)) {
      const resolved = DijkstraLayout.resolve(step, {});
      const scene = DijkstraSceneCompiler.compile({ snapA: { ...step, resolved }, snapB: null, t: 1,
        rawMorphProgress: 1, playbackState: 'IDLE', theme, viewOpts: {}, hoveredRecordId: null, dimGroupIds: null });
      assert.equal(scene.records.filter(r => r.id.startsWith('node:')).length, 5);
    }
  });
}
test('optimized Dijkstra skips stale paths and handles directed and disconnected graphs', () => {
  const graph = copyGraph(GRAPH_PRESETS.disconnected);
  const frames = dijkstra(graph, 'a', true), final = frames.at(-1)!;
  assert.equal(Object.keys(final.state.optimal).length, 4);
  assert.match(final.text, /3 vertices unreachable/);
  assert.ok(frames.some(s => s.state.action === 'DISCARD'));
  graph.directed = true;
  const reverse = dijkstra(graph, 'z', true).at(-1)!.state;
  assert.deepEqual(Object.keys(reverse.optimal), ['z']);
  assert.throws(() => dijkstra(graph, 'missing', true), RangeError);
});

test('basic Dijkstra never traverses a directed edge backwards', () => {
  const graph = { directed: true, nodes: { a: { x: 0, y: 0 }, b: { x: 1, y: 0 } },
    edges: [{ u: 'a', v: 'b', w: 4 }] };
  assert.deepEqual(Object.keys(dijkstra(graph, 'b', false).at(-1)!.state.optimal), ['b']);
  assert.equal(dijkstra(graph, 'a', false).at(-1)!.state.optimal.b.cost, 4);
});

test('hovered optimal paths highlight only their constituent edges', () => {
  const step = dijkstra(GRAPH_PRESETS.sample, 'a', true).at(-1)!;
  const scene = DijkstraSceneCompiler.compile({ snapA: { ...step, resolved: DijkstraLayout.resolve(step, {}) },
    snapB: null, t: 1, rawMorphProgress: 1, playbackState: 'IDLE', theme: CORE_THEMES.light,
    viewOpts: { hoveredPath: 'e' }, hoveredRecordId: null, dimGroupIds: null });
  const highlighted = scene.backConnectors!.filter(c => c.color === CORE_THEMES.light.TRAV_CONSIDERED);
  assert.deepEqual(highlighted.map(c => c.id), ['edge:0', 'edge:3', 'edge:5']);
});
