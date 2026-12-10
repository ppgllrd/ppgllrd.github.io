import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from '../core/Scene.js';

function box(id, x, zIndex = 0) {
  return {
    id, x, zIndex,
    bounds() { return { minX: this.x, minY: 0, maxX: this.x + 10, maxY: 10 }; },
    draw(ctx) { ctx.drawn.push([this.id, ctx.globalAlpha]); },
    hitTest(point) { return point.x >= this.x && point.x <= this.x + 10; },
    interpolateTo(other, t) { return box(this.id, this.x + (other.x - this.x) * t, other.zIndex); }
  };
}

test('bounds are the union of object bounds, including an empty scene', () => {
  assert.equal(new Scene().bounds(), null);
  assert.deepEqual(new Scene([box('a', -10), box('b', 20)]).bounds(),
    { minX: -10, minY: 0, maxX: 30, maxY: 10 });
});

test('interpolation matches ids and fades entering and departing objects', () => {
  const from = new Scene([box('shared', 0), box('old', 30)]);
  const to = new Scene([box('shared', 10), box('new', 50)]);
  const scene = Scene.interpolate(from, to, 0.25);
  assert.equal(scene.get('shared').x, 2.5);
  const ctx = {
    globalAlpha: 1, drawn: [], stack: [],
    save() { this.stack.push(this.globalAlpha); },
    restore() { this.globalAlpha = this.stack.pop(); }
  };
  scene.draw(ctx);
  assert.deepEqual(ctx.drawn, [['shared', 1], ['old', 0.75], ['new', 0.25]]);
  assert.equal(ctx.globalAlpha, 1);
});

test('hit testing uses reverse draw order and ignores fully transparent objects', () => {
  const scene = new Scene([box('front', 0, 2), box('back', 0, 1)]);
  assert.equal(scene.hitTest({ x: 5 }).id, 'front');
  const faded = Scene.interpolate(scene, new Scene(), 1);
  assert.equal(faded.hitTest({ x: 5 }), null);
});

test('custom transitions can replace default interpolation', () => {
  const result = new Scene([box('custom', 3)]);
  assert.equal(Scene.interpolate(new Scene(), new Scene(), 0.5, {
    transition: () => result
  }), result);
  assert.throws(() => Scene.interpolate(new Scene(), new Scene(), 0.5, {
    transition: () => null
  }), /must return a Scene/);
});

test('duplicate ids and invalid interpolation results are rejected', () => {
  assert.throws(() => new Scene([box('a', 0), box('a', 1)]), /Duplicate/);
  const broken = box('a', 0);
  broken.interpolateTo = () => box('different', 0);
  assert.throws(() => Scene.interpolate(new Scene([broken]), new Scene([box('a', 1)]), 0.5),
    /changed visual object id/);
});
