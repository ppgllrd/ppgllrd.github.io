import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function extractPageScripts(htmlRelPath) {
  const html = fs.readFileSync(path.join(ROOT_DIR, htmlRelPath), 'utf8');
  const scripts = [];
  const re = /<script\b[^>]*\bsrc="([^"]+)"/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    scripts.push(m[1]);
  }
  return scripts;
}

function loadAppFromHtml(appId) {
  const scripts = extractPageScripts(`${appId}.html`).filter(
    src =>
      src !== 'shared/js/bootstrap.js' &&
      src !== 'shared/js/core/SceneEngine.js'
  );
  globalThis.AlgoStruct = {};
  if (typeof globalThis.window === 'undefined') {
    globalThis.window = globalThis;
  }
  for (const relPath of scripts) {
    const code = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
    vm.runInThisContext(code, { filename: relPath });
  }
  return globalThis.AlgoStruct;
}

function makeFakeEl(tag) {
  const listeners = new Map();
  let _value = '';
  const node = {
    tagName: tag.toUpperCase(),
    className: '',
    children: [],
    attributes: {},
    style: {},
    disabled: false,
    checked: false,
    hidden: false,
    textContent: '',
    title: '',
    options: [],
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() { return false; }
    },
    get value() {
      return _value;
    },
    set value(v) {
      _value = v === undefined || v === null ? '' : String(v);
    },
    setAttribute(k, v) {
      const s = String(v);
      this.attributes[k] = s;
      if (k === 'id' || k === 'type' || k === 'title' || k === 'placeholder' || k === 'value') {
        this[k] = s;
      }
    },
    getAttribute(k) {
      return this.attributes[k] ?? null;
    },
    addEventListener(evt, fn) {
      const key = String(evt).toLowerCase();
      if (!listeners.has(key)) listeners.set(key, []);
      listeners.get(key).push(fn);
    },
    dispatchEvent(evt) {
      const type = typeof evt === 'string' ? evt : evt?.type;
      const fns = listeners.get(String(type).toLowerCase()) || [];
      for (const fn of fns) fn(evt);
    },
    triggerChange(nextValue) {
      if (nextValue !== undefined) this.value = nextValue;
      this.dispatchEvent({ type: 'change', target: this });
    },
    click() {
      if (this.disabled) return;
      this.dispatchEvent({ type: 'click', target: this });
    },
    appendChild(child) {
      if (typeof child === 'string') {
        this.textContent += child;
        return child;
      }
      this.children.push(child);
      if (this.tagName === 'SELECT' && child?.tagName === 'OPTION') {
        this.options.push(child);
        if (this.options.length === 1 && !_value) {
          _value = child.value;
        }
      }
      return child;
    },
    append(...items) {
      for (const it of items) {
        if (typeof it === 'string') this.textContent += it;
        else if (it) this.appendChild(it);
      }
    },
    removeChild(child) {
      this.children = this.children.filter(c => c !== child);
      if (this.tagName === 'SELECT') {
        this.options = this.options.filter(o => o !== child);
      }
      return child;
    },
    set innerHTML(val) {
      if (!val) {
        this.children = [];
        this.options = [];
        _value = '';
      }
    },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
  return node;
}

function findPresetControl(toolbarEl) {
  let found = null;
  function walk(node) {
    if (!node || typeof node !== 'object' || found) return;
    if (node.tagName === 'LABEL' && node.className.includes('input-group')) {
      const span = node.children.find(c => c.tagName === 'SPAN');
      const select = node.children.find(c => c.tagName === 'SELECT');
      const labelText = span?.textContent?.trim() || '';
      if (select && (labelText === 'Preset' || labelText === 'Graph')) {
        found = { label: labelText, select };
        return;
      }
    }
    for (const c of node.children || []) walk(c);
  }
  walk(toolbarEl);
  return found;
}

function findButtonByLabels(toolbarEl, candidates) {
  const buttons = [];
  function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (node.tagName === 'BUTTON') buttons.push(node);
    for (const c of node.children || []) walk(c);
  }
  walk(toolbarEl);
  for (const label of candidates) {
    const wanted = label.toLowerCase();
    const match = buttons.find(b => (b.textContent?.trim().toLowerCase() || '') === wanted);
    if (match) return match;
  }
  return null;
}

const ANIMATED_BUILD_APPS = new Set([
  'heap', 'leftist', 'maxiphobic', 'skewheap', 'pairingheap',
  'bst', 'avl', 'avlset', 'avldictionary', 'avlbag', 'rbtree', 'splaytree', 'treap',
  'twothreetree', 'bplustree', 'trie', 'patriciatrie', 'skiplist', 'segmenttree', 'quadtree',
  'separatechaining', 'separatechaininggeneric', 'separatechainingdictionary', 'separatechainingset', 'separatechainingbag', 'linearprobing', 'linearprobingtombstones', 'linearprobingdictionary', 'linearprobingset', 'linearprobingbag', 'robinhood'
]);

const GRAPH_TRAVERSAL_ONLY_APPS = new Set(['dft', 'bft']);
const RANDOMIZED_GRAPH_ALGO_APPS = new Set([
  'dijkstra', 'prim', 'kruskal', 'isforest', 'bicolor', 'findcycle', 'kahn'
]);

test('all 70 apps provide a preset dropdown seeded from presets[0], step-by-step animated rebuilds, and __custom__ re-selection', () => {
  const base = loadAlgoStruct([]);
  assert.equal(base.CATALOG.length, 70, 'Expected 70 apps in AlgoStruct.CATALOG');

  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: tag => makeFakeEl(tag),
    createTextNode: s => String(s)
  };

  try {
    for (const entry of base.CATALOG) {
      const appId = entry.id;
      const runtime = loadAppFromHtml(appId);
      const plugin = runtime.getApp(appId);
      const init = plugin.buildInitial();
      let currentState = init.state;
      const runs = [];

      const mockEngine = {
        isBusy: () => false,
        setStatus() {},
        pushHistory() {},
        resetView(nextState) {
          if (nextState !== undefined) currentState = nextState;
          toolbar.update({ isBusy: false, canUndo: true, domainState: currentState });
        },
        recordLog() {},
        enqueueOperation(snaps, instant) {
          this.runOperation(snaps, { instant: Boolean(instant) });
        },
        runOperation(snaps, opts) {
          runs.push({ snaps, opts });
          if (opts && Object.prototype.hasOwnProperty.call(opts, 'nextState')) {
            currentState = opts.nextState;
          } else if (Array.isArray(snaps) && snaps.length) {
            currentState = snaps[snaps.length - 1].state;
          }
          toolbar.update({ isBusy: false, canUndo: true, domainState: currentState });
        },
        restoreHistory: () => undefined,
        undo() {}
      };

      const toolbar = plugin.createToolbar({
        engine: mockEngine,
        getState: () => currentState,
        getViewOpts: () => plugin.initialViewOpts,
        setViewOption() {},
        onViewOptionChange() {}
      });

      toolbar.update({ isBusy: false, canUndo: false, domainState: currentState });

      const found = findPresetControl(toolbar.element);
      assert.ok(found, `${appId}: toolbar must include a Preset/Graph dropdown`);
      const { select } = found;
      const presetOptions = select.options.filter(o => o.value !== '__custom__');
      assert.ok(
        presetOptions.length >= 3,
        `${appId}: expected at least 3 presets, found ${presetOptions.length}`
      );
      const uniqueValues = new Set(presetOptions.map(o => o.value));
      assert.equal(
        uniqueValues.size,
        presetOptions.length,
        `${appId}: preset values must be unique`
      );

      // Requirement 1: presets[0] is the initial preset loaded on startup.
      assert.equal(
        select.value,
        presetOptions[0].value,
        `${appId}: initial selected preset must be presets[0] (${presetOptions[0].value})`
      );

      // Requirement 1b (animated apps with non-empty presets[0]): mutating right after boot
      // (via Clear) switches to __custom__ so presets[0] can be re-selected and animates step-by-step.
      if (ANIMATED_BUILD_APPS.has(appId) && appId !== 'separatechaining') {
        const bootClearBtn = findButtonByLabels(toolbar.element, ['Clear']);
        assert.ok(bootClearBtn, `${appId}: expected a Clear button`);
        bootClearBtn.click();
        assert.equal(
          select.value,
          '__custom__',
          `${appId}: Clear from initial presets[0] must switch dropdown to __custom__`
        );
        const runsBefore = runs.length;
        select.triggerChange(presetOptions[0].value);
        assert.equal(runs.length, runsBefore + 1);
        const bootReload = runs[runs.length - 1];
        assert.equal(
          Boolean(bootReload.opts?.instant),
          false,
          `${appId}: re-selecting presets[0] after Clear right after boot must animate step-by-step`
        );
        assert.ok(
          bootReload.snaps.length > 1,
          `${appId}: re-selecting presets[0] after Clear right after boot must emit > 1 snapshot`
        );
        assert.equal(select.value, presetOptions[0].value);
      }

      // Requirement 2: Switching to presets[1] runs cleanly and stays selected.
      const runCountBeforeSecond = runs.length;
      select.triggerChange(presetOptions[1].value);
      assert.equal(
        runs.length,
        runCountBeforeSecond + 1,
        `${appId}: selecting preset[1] (${presetOptions[1].value}) must run an operation`
      );
      const secondRun = runs[runs.length - 1];
      assert.ok(secondRun.snaps.length >= 1, `${appId}: preset[1] must emit snapshots`);
      assert.equal(
        select.value,
        presetOptions[1].value,
        `${appId}: preset[1] must remain selected after update`
      );

      // Requirement 3: Animated construction apps always construct presets step-by-step (never instant).
      if (ANIMATED_BUILD_APPS.has(appId)) {
        assert.equal(
          Boolean(secondRun.opts?.instant),
          false,
          `${appId}: selecting preset[1] must animate step-by-step (instant: false)`
        );
        assert.ok(
          secondRun.snaps.length > 1,
          `${appId}: preset[1] must construct step-by-step (> 1 snapshot), got ${secondRun.snaps.length}`
        );

        // Re-selecting presets[0] after startup must also be animated step-by-step (when presets[0] is non-empty).
        select.triggerChange(presetOptions[0].value);
        const firstReloadRun = runs[runs.length - 1];
        assert.equal(
          Boolean(firstReloadRun.opts?.instant),
          false,
          `${appId}: re-selecting preset[0] later must animate step-by-step`
        );
        if (appId !== 'separatechaining') {
          assert.ok(
            firstReloadRun.snaps.length > 1,
            `${appId}: re-selecting preset[0] (${presetOptions[0].value}) must emit > 1 snapshot`
          );
          assert.deepEqual(
            plugin.getStats(currentState),
            plugin.getStats(init.state),
            `${appId}: re-selecting preset[0] should reproduce initial preset stats`
          );
        }

        // Load a populated preset, then Clear to trigger __custom__, then re-select that same preset!
        const nonEmptyIdx = appId === 'separatechaining' ? 1 : 1;
        select.triggerChange(presetOptions[nonEmptyIdx].value);
        assert.equal(select.value, presetOptions[nonEmptyIdx].value);

        const clearBtn = findButtonByLabels(toolbar.element, ['Clear']);
        assert.ok(clearBtn, `${appId}: expected a Clear button to test __custom__ transition`);
        clearBtn.click();
        assert.equal(
          select.value,
          '__custom__',
          `${appId}: mutating via Clear after preset selection must mark dropdown __custom__`
        );

        // Re-selecting the last-used preset must trigger change and animate step-by-step (never instant).
        const runsBeforeLastReclick = runs.length;
        select.triggerChange(presetOptions[nonEmptyIdx].value);
        assert.equal(
          runs.length,
          runsBeforeLastReclick + 1,
          `${appId}: re-selecting the last-used preset after mutation must execute again`
        );
        const reclickRun = runs[runs.length - 1];
        assert.equal(
          Boolean(reclickRun.opts?.instant),
          false,
          `${appId}: re-selecting last-used preset must remain non-instant`
        );
        assert.ok(
          reclickRun.snaps.length > 1,
          `${appId}: re-selecting last-used preset must build step-by-step`
        );
        assert.equal(select.value, presetOptions[nonEmptyIdx].value);
      } else if (RANDOMIZED_GRAPH_ALGO_APPS.has(appId)) {
        const randomBtn = findButtonByLabels(toolbar.element, ['Random']);
        assert.ok(randomBtn, `${appId}: expected Random button`);
        randomBtn.click();
        assert.equal(
          select.value,
          '__custom__',
          `${appId}: clicking Random must switch preset select to __custom__`
        );
        select.triggerChange(presetOptions[1].value);
        assert.equal(select.value, presetOptions[1].value);
      } else if (GRAPH_TRAVERSAL_ONLY_APPS.has(appId)) {
        select.triggerChange(presetOptions[0].value);
        assert.equal(select.value, presetOptions[0].value);
      } else {
        // Remaining 31 apps (C/Array/Linked/Workspaces/Editable Graphs/UnionFind):
        // verify mutating via Clear / Delete all / Random / MakeSet/Union switches to __custom__
        // and lets you re-select the exact same last-used preset again.
        const mutBtn = findButtonByLabels(toolbar.element, ['Clear All', 'Delete all', 'Random', 'Clear']);
        assert.ok(mutBtn, `${appId}: expected a Clear / Delete all / Random button`);
        mutBtn.click();
        assert.equal(
          select.value,
          '__custom__',
          `${appId}: mutating via ${mutBtn.textContent} must mark preset dropdown __custom__`
        );
        const runsBeforeReclick = runs.length;
        select.triggerChange(presetOptions[1].value);
        assert.equal(
          runs.length,
          runsBeforeReclick + 1,
          `${appId}: must be able to re-select last-used preset after ${mutBtn.textContent}`
        );
        assert.equal(select.value, presetOptions[1].value);
      }
    }
  } finally {
    globalThis.document = prevDoc;
  }
});
