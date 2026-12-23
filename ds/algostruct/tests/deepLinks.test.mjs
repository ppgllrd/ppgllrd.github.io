import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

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

function makeFakeElement(tag) {
  const listeners = new Map();
  const captureListeners = new Map();
  let _value = '';
  const classes = new Set();

  const node = {
    tagName: tag.toUpperCase(),
    id: '',
    type: '',
    placeholder: '',
    title: '',
    className: '',
    children: [],
    parentNode: null,
    attributes: {},
    style: {},
    disabled: false,
    checked: false,
    hidden: false,
    textContent: '',
    options: [],
    classList: {
      add(...cs) {
        for (const c of cs) classes.add(c);
      },
      remove(...cs) {
        for (const c of cs) classes.delete(c);
      },
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) classes.add(c);
        else classes.delete(c);
      },
      contains(c) {
        return classes.has(c);
      }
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
    closest(selector) {
      const want = selector.toUpperCase();
      let cur = this;
      while (cur) {
        if (cur.tagName === want) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    addEventListener(evt, fn, useCapture = false) {
      const key = String(evt).toLowerCase();
      const map = useCapture ? captureListeners : listeners;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(fn);
    },
    removeEventListener(evt, fn, useCapture = false) {
      const key = String(evt).toLowerCase();
      const map = useCapture ? captureListeners : listeners;
      const list = map.get(key);
      if (list) map.set(key, list.filter(f => f !== fn));
    },
    dispatchEvent(evt) {
      const type = String(typeof evt === 'string' ? evt : evt?.type).toLowerCase();
      const eventObj = typeof evt === 'string' ? { type, target: this } : { target: this, ...evt };
      // Capture phase from root to target
      const chain = [];
      let cur = this;
      while (cur) {
        chain.unshift(cur);
        cur = cur.parentNode;
      }
      for (const n of chain) {
        const cap = n._captureListeners?.get(type) || [];
        for (const fn of cap) fn(eventObj);
      }
      // Bubble phase from target to root
      for (let i = chain.length - 1; i >= 0; i--) {
        const n = chain[i];
        const fns = n._listeners?.get(type) || [];
        for (const fn of fns) fn(eventObj);
      }
    },
    _listeners: listeners,
    _captureListeners: captureListeners,
    click() {
      if (this.disabled) return;
      this.dispatchEvent({ type: 'click', target: this });
    },
    appendChild(child) {
      if (child === null || child === undefined || child === false) return child;
      if (typeof child === 'string' || typeof child === 'number') {
        const textNode = { tagName: '#TEXT', textContent: String(child), parentNode: this, children: [] };
        this.children.push(textNode);
        this.textContent += String(child);
        return textNode;
      }
      child.parentNode = this;
      this.children.push(child);
      if (child.tagName === '#TEXT') {
        this.textContent += child.textContent || '';
      }
      if (this.tagName === 'SELECT' && child?.tagName === 'OPTION') {
        this.options.push(child);
        if (this.options.length === 1 && !_value) _value = child.value;
      }
      return child;
    },
    removeChild(child) {
      this.children = this.children.filter(c => c !== child);
      if (child && typeof child === 'object') child.parentNode = null;
      if (this.tagName === 'SELECT') {
        this.options = this.options.filter(o => o !== child);
      }
      return child;
    },
    get firstChild() {
      return this.children[0] || null;
    },
    set innerHTML(val) {
      if (val === '') {
        this.children = [];
        this.options = [];
        this.textContent = '';
      }
    },
    get innerHTML() {
      return '';
    },
    querySelectorAll(sel) {
      const want = sel.toUpperCase();
      const out = [];
      const walk = n => {
        if (!n || typeof n !== 'object') return;
        if (n.tagName === want) out.push(n);
        for (const c of n.children || []) walk(c);
      };
      walk(this);
      return out;
    }
  };
  return node;
}

function loadApp(appId) {
  const prevDoc = globalThis.document;
  globalThis.document = {
    documentElement: makeFakeElement('html'),
    head: makeFakeElement('head'),
    body: makeFakeElement('body'),
    createElement: tag => makeFakeElement(tag),
    createElementNS: (_ns, tag) => makeFakeElement(tag),
    createTextNode: text => ({ tagName: '#TEXT', textContent: String(text), children: [], parentNode: null }),
    getElementById: () => null
  };
  globalThis.window = globalThis;
  globalThis.AlgoStruct = {};

  const scripts = extractPageScripts(`${appId}.html`).filter(
    s => s !== 'shared/js/bootstrap.js' && s !== 'shared/js/core/SceneEngine.js'
  );
  for (const rel of scripts) {
    const code = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    vm.runInThisContext(code, { filename: rel });
  }
  const AlgoStruct = globalThis.AlgoStruct;
  return {
    AlgoStruct,
    cleanup() {
      globalThis.document = prevDoc;
    }
  };
}

function mountFakeApp(appId) {
  const { AlgoStruct, cleanup } = loadApp(appId);
  const plugin = AlgoStruct.getApp(appId);
  assert.ok(plugin, `App plugin not registered for ${appId}`);

  const seed = plugin.buildInitial();
  let domainState = seed.state;
  let lastStatus = plugin.descriptor.defaultStatus || '';
  const opsLog = [];
  const instantFlags = [];
  let speed = 1;
  let stepMode = false;
  let themeMode = 'light';
  let scriptQueue = [];

  const engineHandle = {
    isBusy: () => false,
    setStatus(msg) {
      lastStatus = msg;
    },
    canUndo: () => false,
    pushHistory() {},
    restoreHistory: () => undefined,
    resetView(nextState, status) {
      domainState = nextState;
      if (status) lastStatus = status;
    },
    runOperation(snapshots, opts = {}) {
      if (opts.nextState !== undefined) domainState = opts.nextState;
      instantFlags.push(Boolean(opts.instant));
      opsLog.push(opts.logText || '');
      if (snapshots?.length) {
        const last = snapshots[snapshots.length - 1];
        if (last?.text) lastStatus = last.text;
      }
      if (opts.clearInputsOnSuccess) {
        toolbarApi?.clearInputs?.();
      }
    },
    undo() {}
  };

  let viewOpts = { ...(plugin.initialViewOpts || {}) };
  let toolbarApi = plugin.createToolbar({
    engine: engineHandle,
    getState: () => domainState,
    getViewOpts: () => viewOpts,
    setViewOption(patch) {
      viewOpts = { ...viewOpts, ...patch };
    }
  });
  toolbarApi.update?.({ isBusy: false, canUndo: false, domainState, viewOpts });

  const session = {
    engineHandle,
    getSnapshot: () => ({ domainState, viewOpts, speed, stepMode, themeMode }),
    setSpeed(v) { speed = v; },
    setStepMode(v) { stepMode = Boolean(v); },
    setAutoFit() {},
    setThemeMode(m) { themeMode = m; },
    updateViewOption(patch) { viewOpts = { ...viewOpts, ...patch }; },
    undo() { plugin.onUndo?.(engineHandle, domainState, toolbarApi); },
    startScript(items, opts = {}) {
      scriptQueue = items.slice();
      if (opts.instant) {
        while (scriptQueue.length) scriptQueue.shift().run();
        opts.onComplete?.();
      } else {
        // Record that default run was NOT instant; drain step by step synchronously for assertions
        while (scriptQueue.length) scriptQueue.shift().run();
        opts.onComplete?.();
      }
    },
    cancelScript() {
      scriptQueue = [];
    },
    isScriptRunning: () => scriptQueue.length > 0
  };

  return {
    AlgoStruct,
    plugin,
    toolbarApi,
    session,
    getState: () => domainState,
    getStatus: () => lastStatus,
    getLogs: () => opsLog,
    getInstantFlags: () => instantFlags,
    getSpeed: () => speed,
    getStepMode: () => stepMode,
    getThemeMode: () => themeMode,
    cleanup
  };
}

test('all catalog html pages load shared/js/core/deepLink.js before session.js', () => {
  const htmlFiles = fs
    .readdirSync(ROOT_DIR)
    .filter(f => f.endsWith('.html') && f !== 'index.html')
    .sort();
  assert.ok(htmlFiles.length >= 60, `Expected >= 60 app HTML pages, found ${htmlFiles.length}`);
  for (const file of htmlFiles) {
    const scripts = extractPageScripts(file);
    const dlIdx = scripts.indexOf('shared/js/core/deepLink.js');
    const sessIdx = scripts.indexOf('shared/js/ui/session.js');
    assert.ok(dlIdx >= 0, `${file} is missing shared/js/core/deepLink.js`);
    assert.ok(sessIdx > dlIdx, `${file} must load deepLink.js before session.js`);
  }
});

test('parseDeepLink & buildDeepLinkUrl handle aliases, escaping, and round-trip', () => {
  const { AlgoStruct, cleanup } = loadApp('separatechaining');
  try {
    const dl = AlgoStruct.core.deepLink;
    const parsed = dl.parseDeepLink(
      '?cap=7&alpha=0.75&del=backward&empty=1&theme=high-contrast&speed=2&step=1&view=nulls:0,bh&setup=ins:1,ins:2&ops=ins:10:a\\:b,del:10,ins:24\\,x'
    );
    assert.equal(parsed.empty, true);
    assert.equal(parsed.config.cap, '7');
    assert.equal(parsed.config.alpha, '0.75');
    assert.equal(parsed.config.delMode, 'backward');
    assert.equal(parsed.playback.theme, 'highContrast');
    assert.equal(parsed.playback.speed, 2);
    assert.equal(parsed.playback.step, true);
    assert.equal(parsed.playback.instant, undefined);
    assert.deepEqual(parsed.view, [
      { key: 'nulls', value: false },
      { key: 'bh', value: true }
    ]);
    assert.equal(parsed.setup.length, 2);
    assert.equal(parsed.ops.length, 3);
    assert.deepEqual(parsed.ops[0].args, ['10', 'a:b']);
    assert.deepEqual(parsed.ops[1].args, ['10']);
    assert.deepEqual(parsed.ops[2].args, ['24,x']);

    const url = dl.buildDeepLinkUrl('https://example.com/separatechaining.html', {
      empty: true,
      config: { cap: '7', alpha: '0.75' },
      ops: [
        { cmd: 'ins', args: ['10'] },
        { cmd: 'ins', args: ['24'] },
        { cmd: 'del', args: ['10'] }
      ],
      theme: 'highContrast',
      step: true
    });
    assert.equal(
      url,
      'https://example.com/separatechaining.html?empty=1&cap=7&alpha=0.75&ops=ins:10,ins:24,del:10&theme=high-contrast&step=1'
    );
    const rt = dl.parseDeepLink(url);
    assert.equal(rt.empty, true);
    assert.equal(rt.config.cap, '7');
    assert.equal(rt.config.alpha, '0.75');
    assert.equal(rt.playback.theme, 'highContrast');
    assert.equal(rt.playback.step, true);
    assert.deepEqual(
      rt.ops.map(o => [o.name, o.args]),
      [['ins', ['10']], ['ins', ['24']], ['del', ['10']]]
    );
  } finally {
    cleanup();
  }
});

test('separatechaining executes cap, alpha, empty, animated ops by default, and instant=1', () => {
  const ctx = mountFakeApp('separatechaining');
  try {
    const dl = ctx.AlgoStruct.core.deepLink;
    dl.runDeepLink(
      {
        appPlugin: ctx.plugin,
        descriptor: ctx.plugin.descriptor,
        toolbarEl: ctx.toolbarApi.element,
        session: ctx.session
      },
      '?cap=7&alpha=1&empty=1&setup=ins:3&ops=ins:10,ins:24,del:10,ins:31'
    );
    const st = ctx.getState();
    assert.equal(st.capacity, 7);
    assert.equal(st.maxLoadFactor, 1);
    const keys = st.table.flat().map(e => String(e.key)).sort();
    assert.deepEqual(keys, ['24', '3', '31']);
    // First op was setup (instant=true); subsequent ops animated (instant=false)
    assert.equal(ctx.getInstantFlags()[0], true);
    assert.ok(ctx.getInstantFlags().slice(1).some(f => f === false));
  } finally {
    ctx.cleanup();
  }
});

test('linearprobing applies cap, alpha, del=backward, empty, and ops', () => {
  const ctx = mountFakeApp('linearprobing');
  try {
    const dl = ctx.AlgoStruct.core.deepLink;
    dl.runDeepLink(
      {
        appPlugin: ctx.plugin,
        descriptor: ctx.plugin.descriptor,
        toolbarEl: ctx.toolbarApi.element,
        session: ctx.session
      },
      '?cap=11&alpha=0.5&del=backward&empty=1&instant=1&ops=ins:10,ins:21,del:10'
    );
    const st = ctx.getState();
    assert.equal(st.capacity, 11);
    assert.equal(st.maxLoadFactor, 0.5);
    const delSel = dl.collectControls(ctx.toolbarApi.element).selects.find(s => s.id === 'lp-del-select');
    assert.equal(delSel.el.value, 'backward');
    const keys = st.table.filter(s => s !== null && s !== undefined).map(s => String(typeof s === 'object' ? s.key : s));
    assert.deepEqual(keys, ['21']);
  } finally {
    ctx.cleanup();
  }
});

test('linearprobingtombstones executes insert, delete (tombstone), and rehash', () => {
  const ctx = mountFakeApp('linearprobingtombstones');
  try {
    const dl = ctx.AlgoStruct.core.deepLink;
    dl.runDeepLink(
      {
        appPlugin: ctx.plugin,
        descriptor: ctx.plugin.descriptor,
        toolbarEl: ctx.toolbarApi.element,
        session: ctx.session
      },
      '?cap=7&alpha=0.75&empty=1&instant=1&ops=ins:7,ins:14,del:7,rehash'
    );
    const st = ctx.getState();
    assert.equal(st.capacity, 7);
    const occupied = st.table
      .filter(s => s !== null && s !== undefined && s !== '__TOMBSTONE__' && !(typeof s === 'object' && s.tombstone))
      .map(s => String(typeof s === 'object' ? s.key : s));
    assert.deepEqual(occupied, ['14']);
    assert.equal(st.tombstones, 0);
  } finally {
    ctx.cleanup();
  }
});

test('robinhood executes cap, alpha, Robin Hood insert swaps, search, and backward-shift delete via URL params', () => {
  const ctx = mountFakeApp('robinhood');
  try {
    const dl = ctx.AlgoStruct.core.deepLink;
    dl.runDeepLink(
      {
        appPlugin: ctx.plugin,
        descriptor: ctx.plugin.descriptor,
        toolbarEl: ctx.toolbarApi.element,
        session: ctx.session
      },
      '?cap=11&alpha=0.75&empty=1&instant=1&ops=ins:12,ins:2,ins:23,search:99,del:23'
    );
    const st = ctx.getState();
    assert.equal(st.capacity, 11);
    assert.equal(st.maxLoadFactor, 0.75);
    const keys = st.table.filter(s => s !== null && s !== undefined).map(String).sort();
    assert.deepEqual(keys, ['12', '2']);
  } finally {
    ctx.cleanup();
  }
});

test('avl, heap, sortedarraydictionary, unionfind, and weightedgraph execute URL scripts', () => {
  // AVL
  {
    const ctx = mountFakeApp('avl');
    try {
      ctx.AlgoStruct.core.deepLink.runDeepLink(
        { appPlugin: ctx.plugin, descriptor: ctx.plugin.descriptor, toolbarEl: ctx.toolbarApi.element, session: ctx.session },
        '?empty=1&instant=1&ops=ins:30,ins:20,ins:10'
      );
      const st = ctx.getState();
      assert.equal(st?.value, 20);
      assert.equal(st?.left?.value, 10);
      assert.equal(st?.right?.value, 30);
    } finally {
      ctx.cleanup();
    }
  }

  // Min-Heap
  {
    const ctx = mountFakeApp('heap');
    try {
      ctx.AlgoStruct.core.deepLink.runDeepLink(
        { appPlugin: ctx.plugin, descriptor: ctx.plugin.descriptor, toolbarEl: ctx.toolbarApi.element, session: ctx.session },
        '?empty=1&instant=1&ops=ins:40,ins:20,ins:10,delMin'
      );
      const st = ctx.getState();
      const vals = st.map(x => (typeof x === 'object' ? x.value : x)).sort((a, b) => a - b);
      assert.deepEqual(vals, [20, 40]);
    } finally {
      ctx.cleanup();
    }
  }

  // Sorted Array Dictionary (multi-arg key:value)
  {
    const ctx = mountFakeApp('sortedarraydictionary');
    try {
      ctx.AlgoStruct.core.deepLink.runDeepLink(
        { appPlugin: ctx.plugin, descriptor: ctx.plugin.descriptor, toolbarEl: ctx.toolbarApi.element, session: ctx.session },
        '?empty=1&instant=1&ops=ins:10:alpha,ins:5:beta'
      );
      const st = ctx.getState();
      assert.deepEqual(st.pairs, [
        [5, 'beta'],
        [10, 'alpha']
      ]);
    } finally {
      ctx.cleanup();
    }
  }

  // Union-Find
  {
    const ctx = mountFakeApp('unionfind');
    try {
      ctx.AlgoStruct.core.deepLink.runDeepLink(
        { appPlugin: ctx.plugin, descriptor: ctx.plugin.descriptor, toolbarEl: ctx.toolbarApi.element, session: ctx.session },
        '?n=6&strategy=rank&compress=1&instant=1&ops=union:0:1,union:2:3,find:1'
      );
      const st = ctx.getState();
      assert.equal(st.n, 6);
      assert.equal(st.pathCompression, true);
      assert.equal(st.parent[1] === st.parent[0] || st.parent[0] === st.parent[1], true);
    } finally {
      ctx.cleanup();
    }
  }

  // Weighted Graph
  {
    const ctx = mountFakeApp('weightedgraph');
    try {
      ctx.AlgoStruct.core.deepLink.runDeepLink(
        { appPlugin: ctx.plugin, descriptor: ctx.plugin.descriptor, toolbarEl: ctx.toolbarApi.element, session: ctx.session },
        '?empty=1&instant=1&ops=addV:A,addV:B,addE:A:B:5'
      );
      const st = ctx.getState();
      assert.ok(st.vertices.includes('A') && st.vertices.includes('B'));
      const edge = (st.adj?.A || []).find(e => e.v === 'B');
      assert.equal(edge?.w, 5);
    } finally {
      ctx.cleanup();
    }
  }
});

test('unknown URL command reports status without throwing or halting valid ops', () => {
  const ctx = mountFakeApp('separatechaining');
  try {
    const dl = ctx.AlgoStruct.core.deepLink;
    dl.runDeepLink(
      {
        appPlugin: ctx.plugin,
        descriptor: ctx.plugin.descriptor,
        toolbarEl: ctx.toolbarApi.element,
        session: ctx.session
      },
      '?cap=7&empty=1&instant=1&ops=ins:10,nonexistentop:99,ins:20'
    );
    const keys = ctx.getState().table.flat().map(e => String(e.key)).sort();
    assert.deepEqual(keys, ['10', '20']);
  } finally {
    ctx.cleanup();
  }
});

test('scriptRecorder captures user operations before clearInputs and builds shareable URL', () => {
  const ctx = mountFakeApp('separatechaining');
  try {
    const dl = ctx.AlgoStruct.core.deepLink;
    const rec = dl.createScriptRecorder({
      toolbarEl: ctx.toolbarApi.element,
      session: ctx.session
    });

    const controls = dl.collectControls(ctx.toolbarApi.element);
    const capSel = controls.selects.find(s => s.id === 'chaining-capacity');
    const lfSel = controls.selects.find(s => s.id === 'chaining-load');
    const keyInp = controls.inputs[0];
    const insBtn = controls.buttons.find(b => b.normLabel === 'insert');
    const delBtn = controls.buttons.find(b => b.normLabel === 'delete');

    capSel.el.value = '7';
    capSel.el.dispatchEvent({ type: 'change', target: capSel.el });
    lfSel.el.value = '1';
    lfSel.el.dispatchEvent({ type: 'change', target: lfSel.el });

    keyInp.el.value = '10';
    insBtn.el.click();
    keyInp.el.value = '24';
    insBtn.el.click();
    keyInp.el.value = '10';
    delBtn.el.click();

    const shared = rec.buildUrl('https://example.com/separatechaining.html');
    assert.equal(
      shared,
      'https://example.com/separatechaining.html?empty=1&cap=7&alpha=1&ops=ins:10,ins:24,del:10'
    );
    rec.destroy();
  } finally {
    ctx.cleanup();
  }
});

test('dijkstra applies src, dst, and run from URL params', () => {
  const ctx = mountFakeApp('dijkstra');
  try {
    const dl = ctx.AlgoStruct.core.deepLink;
    dl.runDeepLink(
      {
        appPlugin: ctx.plugin,
        descriptor: ctx.plugin.descriptor,
        toolbarEl: ctx.toolbarApi.element,
        session: ctx.session
      },
      '?src=A&dst=D&instant=1&ops=run'
    );
    const controls = dl.collectControls(ctx.toolbarApi.element);
    const srcSel = controls.selects.find(s => s.id === 'dijkstra-source-select');
    const dstSel = controls.selects.find(s => s.id === 'dijkstra-dest-select');
    assert.equal(srcSel?.el.value, 'A');
    assert.equal(dstSel?.el.value, 'D');
    assert.ok(ctx.getLogs().length > 0);
  } finally {
    ctx.cleanup();
  }
});

test('every catalog app mounts scriptRecorder and serializes a valid share URL', () => {
  const htmlFiles = fs
    .readdirSync(ROOT_DIR)
    .filter(f => f.endsWith('.html') && f !== 'index.html')
    .sort();
  for (const file of htmlFiles) {
    const appId = file.replace(/\.html$/, '');
    const ctx = mountFakeApp(appId);
    try {
      const dl = ctx.AlgoStruct.core.deepLink;
      const rec = dl.createScriptRecorder({
        toolbarEl: ctx.toolbarApi.element,
        session: ctx.session
      });
      const url = rec.buildUrl(`https://example.com/${file}`);
      assert.ok(url.startsWith(`https://example.com/${file}`), `${appId} produced invalid URL: ${url}`);
      const parsed = dl.parseDeepLink(url);
      assert.equal(typeof parsed.hasParams, 'boolean');
      rec.destroy();
    } finally {
      ctx.cleanup();
    }
  }
});

test('async animated script executes all operations (>2) without cancelling or duplicating recorded ops', async () => {
  const ctx = mountFakeApp('separatechaining');
  try {
    const dl = ctx.AlgoStruct.core.deepLink;
    const parsed = dl.parseDeepLink('?cap=7&alpha=1&empty=1&ops=ins:10,ins:24,del:10,ins:31,ins:45');
    let domainState = ctx.getState();
    let busy = false;
    let queue = [];
    let advancing = false;
    let onDone = null;

    const asyncSession = {
      engineHandle: {
        ...ctx.session.engineHandle,
        isBusy: () => busy,
        resetView(next) { domainState = next; },
        runOperation(snaps, opts = {}) {
          if (opts.nextState !== undefined) domainState = opts.nextState;
          busy = true;
          setTimeout(() => {
            busy = false;
            if (queue.length > 0 && !advancing) {
              setTimeout(pump, 5);
            } else if (queue.length === 0 && onDone) {
              const cb = onDone;
              onDone = null;
              cb();
            }
          }, 5);
        }
      },
      getSnapshot: () => ({ domainState, viewOpts: {}, speed: 1, stepMode: false, themeMode: 'light' }),
      setSpeed() {},
      setStepMode() {},
      setAutoFit() {},
      setThemeMode() {},
      startScript(items, opts = {}) {
        queue = items.slice();
        onDone = opts.onComplete || null;
        pump();
      },
      cancelScript() { queue = []; onDone = null; },
      isScriptRunning: () => queue.length > 0,
      isScriptDispatching: () => advancing
    };

    const toolbar = ctx.plugin.createToolbar({
      engine: asyncSession.engineHandle,
      getState: () => domainState
    });
    toolbar.update?.({ isBusy: false, canUndo: false, domainState });

    let finishedResolve;
    const finished = new Promise(r => { finishedResolve = r; });

    function pump() {
      if (advancing || queue.length === 0 || busy) return;
      advancing = true;
      try {
        const item = queue.shift();
        item.run();
        if (queue.length === 0 && !busy) {
          onDone?.();
          finishedResolve();
        }
      } finally {
        advancing = false;
      }
    }

    const origStart = asyncSession.startScript;
    asyncSession.startScript = (items, opts = {}) => {
      const prevComplete = opts.onComplete;
      origStart(items, {
        ...opts,
        onComplete: () => {
          prevComplete?.();
          finishedResolve();
        }
      });
    };

    const rec = dl.createScriptRecorder({
      toolbarEl: toolbar.element,
      session: asyncSession,
      initialParsed: parsed
    });

    rec.withSuppressed(() =>
      dl.runDeepLink(
        {
          appPlugin: ctx.plugin,
          descriptor: ctx.plugin.descriptor,
          toolbarEl: toolbar.element,
          session: asyncSession
        },
        parsed
      )
    );

    await finished;
    const keys = domainState.table.flat().map(e => String(e.key)).sort();
    assert.deepEqual(keys, ['24', '31', '45']);
    assert.equal(rec.getState().ops.length, 5);
    rec.destroy();
  } finally {
    ctx.cleanup();
  }
});

test('avl executes Min, Max, and InOrder via UI and deep links', () => {
  const ctx = mountFakeApp('avl');
  try {
    const dl = ctx.AlgoStruct.core.deepLink;
    dl.runDeepLink(
      {
        appPlugin: ctx.plugin,
        descriptor: ctx.plugin.descriptor,
        toolbarEl: ctx.toolbarApi.element,
        session: ctx.session
      },
      '?empty=1&instant=1&ops=ins:30,ins:10,ins:50,ins:20,min,max,inOrder'
    );
    const logs = ctx.getLogs();
    assert.ok(logs.includes('Min -> 10'), `Expected Min -> 10 log, got ${JSON.stringify(logs)}`);
    assert.ok(logs.includes('Max -> 50'), `Expected Max -> 50 log, got ${JSON.stringify(logs)}`);
    assert.ok(logs.includes('InOrder -> [10, 20, 30, 50]'), `Expected InOrder log, got ${JSON.stringify(logs)}`);
  } finally {
    ctx.cleanup();
  }
});

test('avlset exposes sorted set interface without two-set ops and runs operations & deep links', () => {
  const ctx = mountFakeApp('avlset');
  try {
    const dl = ctx.AlgoStruct.core.deepLink;
    const controls = dl.collectControls(ctx.toolbarApi.element);
    const labels = new Set(controls.buttons.map(b => b.label));
    for (const expected of ['Insert', 'Delete', 'Contains', 'Minimum', 'Maximum', 'Iterate', 'Empty', 'Clear', 'Random']) {
      assert.ok(labels.has(expected), `avlset missing expected button ${expected}`);
    }
    for (const forbidden of ['Union', 'Intersection', 'Difference']) {
      assert.equal(labels.has(forbidden), false, `avlset must not include two-set button ${forbidden}`);
    }

    dl.runDeepLink(
      {
        appPlugin: ctx.plugin,
        descriptor: ctx.plugin.descriptor,
        toolbarEl: ctx.toolbarApi.element,
        session: ctx.session
      },
      '?empty=1&instant=1&ops=ins:30,ins:10,ins:10,ins:50,ins:20,contains:20,min,max,iter,del:10'
    );
    const stats = ctx.plugin.getStats(ctx.getState());
    assert.equal(stats.rows[0].value, '{20, 30, 50}');
    const logs = ctx.getLogs();
    assert.ok(logs.includes('Update: 10'), `Expected duplicate insert Update: 10 log, got ${JSON.stringify(logs)}`);
    assert.ok(logs.includes('Contains(20) -> true'));
    assert.ok(logs.includes('Minimum -> 10'));
    assert.ok(logs.includes('Maximum -> 50'));
    assert.ok(logs.includes('Iterate -> {10, 20, 30, 50}'));
  } finally {
    ctx.cleanup();
  }
});

