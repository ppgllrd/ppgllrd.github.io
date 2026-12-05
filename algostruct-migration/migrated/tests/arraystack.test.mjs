import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from '../core/Scene.js';
import { Timeline } from '../core/Timeline.js';
import { VISUAL_STANDARD } from '../core/theme.js';
import { buildArrayStackScene } from '../apps/arraystack/scene.js';

globalThis.AlgoStruct = { core: { VISUAL_STANDARD }, domains: {} };
await import('../apps/arraystack/model.js');
const api = globalThis.AlgoStruct.domains.arraystack;

test('the migrated model retains its original source and models all stack operations', () => {
  let state = api.createEmptyState(2);
  let model = new api.ArrayStackModel(state);
  assert.equal(model.top().result, null);
  assert.equal(model.pop().result, null);
  assert.equal(model.isEmpty().result, true);

  let result = model.push(11);
  state = result.nextState;
  state = new api.ArrayStackModel(state).push(22).nextState;
  result = new api.ArrayStackModel(state).push(33);
  state = result.nextState;
  assert.deepEqual(state.values, [11, 22, 33]);
  assert.equal(state.capacity, 4);
  assert.ok(result.snapshots.some(snapshot => snapshot.meta.labels?.some(label => label.text === 'old elements')));
  assert.equal(new api.ArrayStackModel(state).top().result, 33);
  assert.equal(new api.ArrayStackModel(state).sizeOp().result, 3);
  assert.equal(new api.ArrayStackModel(state).isEmpty().result, false);

  result = new api.ArrayStackModel(state).pop();
  assert.equal(result.result, 33);
  assert.deepEqual(result.nextState.values, [11, 22]);
  assert.ok(result.snapshots.some(snapshot => snapshot.meta.crossCells?.includes(2)));
  assert.deepEqual(new api.ArrayStackModel(result.nextState).clear().nextState.values, []);
});

test('scenes own component geometry and derive bounds from their actual objects', () => {
  const idle = new api.ArrayStackModel(api.createSampleState(6)).buildIdleSnapshot();
  const scene = buildArrayStackScene(idle);
  assert.ok(scene instanceof Scene);
  assert.equal(scene.get('struct:size').parts[2].text, '4');
  assert.equal(scene.get('cell:c0').payload.v, 3);
  const bounds = scene.bounds();
  assert.ok(bounds.minX < 100 && bounds.maxX > 690);
  assert.ok(bounds.minY < 80 && bounds.maxY > 340);
  assert.equal(scene.hitTest({ x: 354, y: 287 }).payload.v, 3);
});

test('stack scenes preserve labels, garbage collection, and stable reallocation identities', () => {
  const sampleState = api.createSampleState(6);
  const pop = new api.ArrayStackModel(sampleState).pop();
  const garbage = buildArrayStackScene(pop.snapshots[3]);
  assert.ok(garbage.get('cross:c3'));
  let state = api.createEmptyState(1);
  state = new api.ArrayStackModel(state).push(5).nextState;
  state = new api.ArrayStackModel(state).push(8).nextState;
  const growth = new api.ArrayStackModel(state).push(9);
  assert.ok(growth.snapshots.some(snapshot => snapshot.meta.labels?.some(label => label.text === 'new elements')));
  const scene = buildArrayStackScene(growth.snapshots[2]);
  assert.ok(scene.get('cell:c0'));
  assert.ok(scene.get('cell:new0'));
  assert.ok(scene.get('arrow:cell:c0'));
});

test('timeline plays, pauses, steps in both directions, jumps to end, and changes speed', () => {
  const frame = box => new Scene([box]);
  const a = object('a', 0), b = object('b', 10), c = object('c', 20);
  const visited = [];
  const timeline = new Timeline(scene => visited.push(scene.get('box').x));
  timeline.setSteps([{ scene: frame(a), pause: true }, { scene: frame(b) }], frame(c));
  timeline.setSpeed(2);
  assert.equal(timeline.speed, 2);
  timeline.stepForward();
  timeline.tick(performance.now() + 1000);
  assert.equal(visited.at(-1), 0);
  assert.equal(timeline.index, 1);
  timeline.stepForward();
  timeline.tick(performance.now() + 1000);
  assert.equal(visited.at(-1), 10);
  timeline.stepBackward();
  assert.equal(visited.at(-1), 0);
  timeline.jumpToEnd();
  assert.equal(visited.at(-1), 10);
});

test('timeline advances through ordinary frames and waits at step-mode boundaries', () => {
  const frames = [];
  const scene = x => new Scene([object('box', x)]);
  const timeline = new Timeline(current => frames.push(current.get('box').x));
  timeline.setSteps([{ scene: scene(1) }, { scene: scene(2), pause: true }, { scene: scene(3) }], scene(0));
  timeline.setStepMode(true);
  const now = performance.now();
  timeline.play();
  timeline.tick(now + 1000);
  assert.equal(timeline.index, 2);
  timeline.tick(now + 2000);
  assert.equal(frames.at(-1), 2);

  assert.equal(timeline.waiting, true);
  assert.equal(timeline.playing, false);
  timeline.stepForward();
  timeline.tick(performance.now() + 1000);
  assert.equal(frames.at(-1), 3);
});

function object(id, x) {
  return {
    id: 'box', x, zIndex: 0,
    bounds() { return { minX: this.x, minY: 0, maxX: this.x + 1, maxY: 1 }; },
    draw() {}, hitTest() { return false; },
    interpolateTo(other, t) { return object(id, this.x + (other.x - this.x) * t); }
  };
}
