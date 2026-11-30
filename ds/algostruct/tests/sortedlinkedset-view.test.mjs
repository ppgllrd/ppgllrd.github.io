import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const domain = loadAlgoStruct(['apps/sortedlinkedset/view.js']).domains.sortedlinkedset;
const source = fs.readFileSync(new URL('../../SortedLinkedSet.html', import.meta.url), 'utf8');
const constants = source.slice(source.indexOf('            const LIGHT_THEME = {'), source.indexOf('            class VisualizationEngine {'));
const view = source.slice(source.indexOf('            class SortedLinkedSetView {'), source.indexOf('            class Viz extends VisualizationEngine {'));
const original = vm.runInNewContext(`${constants}\n${view}
  ({ scene(snapshot, dark) { K = dark ? DARK_THEME : LIGHT_THEME; return new SortedLinkedSetView().scene(snapshot); } })`);

test('SortedLinkedSet retains original scene geometry and colors for finder and set operations', () => {
  const snapshots = [
    { firstId: 1, size: 2, nodes: [{ id: 1, e: 3, x: 380, y: 170, next: 2 }, { id: 2, e: 9, x: 560, y: 170, next: null }] },
    { firstId: 1, size: 1, nodes: [{ id: 1, e: 3, x: 380, y: 170, next: null, flashElement: true }],
      finder: { x: 280, y: 410, previous: null, current: 1, found: true }, greenRefs: ['finder:current'], flashFinderFound: true },
    { hideMainStruct: true, firstId: null, size: 0, nodes: [{ id: 3, e: 7, x: 380, y: 730, next: null }],
      opLabels: [{ text: 'Union', x: 60, y: 20 }], opSetStructs: [{ label: 'set', x: 220, y: 170, firstId: null, size: 0 }],
      builderStruct: { x: 220, y: 730, firstId: 3, lastId: 3, size: 1 }, crossBuilder: true },
    { firstId: null, size: 0, nodes: [], iterator: { x: 460, y: 20, target: domain.UNINITIALIZED } }
  ];
  for (const dark of [false, true]) {
    const port = domain.createView(dark);
    for (const snapshot of snapshots) {
      assert.deepEqual(JSON.parse(JSON.stringify(port.scene(snapshot))), JSON.parse(JSON.stringify(original.scene(snapshot, dark))));
    }
  }
});
