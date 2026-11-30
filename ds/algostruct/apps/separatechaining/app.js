(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.separatechaining;
  const { Node, SeparateChainingHashTable } = domain;
  let syncControls = () => {};

  function modelFrom(state) {
    const model = new SeparateChainingHashTable(state.capacity, state.maxLoadFactor);
    model.size = state.size;
    model.table = state.table.map(chain => {
      let next = null;
      for (let i = chain.length - 1; i >= 0; i--) {
        const node = Object.create(Node.prototype);
        Object.assign(node, { key: chain[i].key, id: chain[i].id, next });
        next = node;
      }
      return next;
    });
    return model;
  }
  function wrap(data, meta = {}) {
    const flying = meta.rehashMode && meta.phase === 'FLYING';
    const pause = flying ? 0.08 * 0.55 : meta.isCleanup ? 0.25 : meta.pause ? 0.7 : 0.35;
    return { state: data, meta: { ...meta, shouldFit: true, speedScale: flying ? 0.55 : 1 }, text: meta.text, pause };
  }
  function undo(engine, state) {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (restored === undefined) return;
    syncControls(restored);
    engine.runOperation([wrap(state), wrap(restored, { text: 'Undo successful.' })], {
      nextState: restored, logText: 'Undo'
    });
  }

  AlgoStruct.registerApp('separatechaining', {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    themes: domain.themes,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const state = new SeparateChainingHashTable(5, 2).getSnapshotData();
      return { state, snapshots: [wrap(state, { text: 'Ready.' })] };
    },
    onUndo: undo,
    getStats(state) {
      return {
        metaText: `Size: ${state.size} | Cap: ${state.capacity} | α: ${(state.size / state.capacity).toFixed(2)} | Max Chain: ${state.maxDepth}`,
        rows: state.table.map((chain, index) => ({
          label: `[${index}]`, value: chain.length ? chain.map(n => n.key).join(' → ') : 'null'
        }))
      };
    },
    onRecordClick(item, engine, toolbar) {
      toolbar.setKey(item.key);
      engine.setStatus(`Selected '${item.key}' (${item.desc})`);
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      const input = ui.createLabeledInput({
        id: 'chaining-key', label: 'Key', placeholder: 'A, 42, cat',
        title: 'Key or comma-separated keys (maximum 6 characters). Enter inserts.',
        onEnter: () => operate('insert')
      });
      const capacity = ui.createSelect({
        id: 'chaining-capacity', label: 'Cap', title: 'Initial number of chains',
        value: '5', options: [5, 7, 11].map(n => ({ value: String(n), label: String(n) })),
        onChange: () => reconfigure()
      });
      const maxLoad = ui.createSelect({
        id: 'chaining-load', label: 'Max α', title: 'Maximum load factor before rehashing',
        value: '2', options: [0.75, 1, 1.5, 2].map(n => ({ value: String(n), label: n.toFixed(n === 0.75 ? 2 : 1) })),
        onChange: () => changeLoad()
      });
      syncControls = state => {
        if ([5, 7, 11].includes(state.capacity)) capacity.select.value = String(state.capacity);
        maxLoad.select.value = String(state.maxLoadFactor);
      };
      function parseKeys(single) {
        const raw = input.input.value.trim();
        let error = '';
        const keys = raw.split(/[\s,;]+/).filter(Boolean);
        if (!keys.length) error = 'Please enter a key first.';
        else if (single && keys.length > 1) error = 'Search accepts a single key.';
        else {
          const invalid = keys.find(k => k.length > 6);
          if (invalid) error = `Key "${invalid}" is too long (max 6 chars).`;
        }
        if (error) {
          ui.flashInputError(input.input, 700);
          engine.setStatus(error);
          return null;
        }
        return keys;
      }
      function execute(model, previous, work, options = {}) {
        const snaps = [wrap(model.getSnapshotData())];
        const rec = (data, meta) => snaps.push(wrap(data, meta));
        const result = work(rec);
        engine.runOperation(snaps, {
          instant: options.instant ?? instant,
          nextState: model.getSnapshotData(),
          prevStateForHistory: previous,
          recordHistory: model.history.length > 0,
          logText: typeof options.log === 'function' ? options.log(result) : options.log
        });
      }
      function operate(kind) {
        if (engine.isBusy()) return;
        const keys = parseKeys(kind === 'search');
        if (!keys) return;
        if (kind !== 'search') input.input.value = '';
        const prev = getState();
        const model = modelFrom(prev);
        execute(model, prev, rec => {
          if (kind === 'search') return model.search(keys[0], rec);
          if (keys.length > 1) model.saveToHistory();
          let deleted = false;
          for (const key of keys) {
            if (kind === 'insert') model.insert(key, rec, keys.length === 1);
            else deleted = model.delete(key, rec, keys.length === 1) || deleted;
          }
          if (kind === 'delete' && keys.length > 1 && !deleted) model.discardLastHistory();
        }, { log: result => kind === 'search' ? `Search '${keys[0]}' -> ${result ? 'Hit' : 'Miss'}` : `${kind === 'insert' ? 'Insert' : 'Delete'} (${keys.join(', ')})` });
      }
      function replace(model, previous, text, log) {
        const data = model.getSnapshotData();
        engine.runOperation([wrap(data, { text })], {
          instant: true, nextState: data, recordHistory: previous.size > 0,
          prevStateForHistory: previous, logText: log
        });
      }
      function reconfigure() {
        if (engine.isBusy()) return;
        const previous = getState();
        const cap = Number(capacity.select.value), lf = Number(maxLoad.select.value);
        replace(new SeparateChainingHashTable(cap, lf), previous,
          `Table reset (Cap=${cap}, Max α=${lf}).`, `Reset capacity -> ${cap}`);
      }
      function changeLoad() {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = modelFrom(previous);
        const lf = Number(maxLoad.select.value);
        model.maxLoadFactor = lf;
        if (model.loadFactor() > lf) {
          execute(model, { ...previous, maxLoadFactor: lf }, rec => {
            model.saveToHistory();
            model.rehash(rec);
            model.cleanUp(rec, `Rehashed for Max α = ${lf}. Ready.`);
          }, { log: `Max α -> ${lf} (rehash)` });
        } else {
          const data = model.getSnapshotData();
          engine.runOperation([wrap(data, { text: `Max Load Factor set to ${lf}.` })], { instant: true, nextState: data });
        }
      }
      function clear() {
        if (engine.isBusy()) return;
        const previous = getState(), model = modelFrom(previous);
        model.clear();
        replace(model, previous, `Table cleared (Cap=${model.capacity}, Max α=${model.maxLoadFactor}).`, 'Cleared table');
      }
      function random() {
        if (engine.isBusy()) return;
        const previous = getState();
        const cap = Number(capacity.select.value), lf = Number(maxLoad.select.value);
        const model = new SeparateChainingHashTable(cap, lf);
        if (previous.size > 0) model.saveToHistory();
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!?+-*&%$'.split('');
        for (let i = chars.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [chars[i], chars[j]] = [chars[j], chars[i]];
        }
        const chosen = chars.slice(0, Math.max(5, Math.min(11, Math.floor(cap * lf))));
        execute(model, previous, rec => {
          for (const key of chosen) model.insert(key, rec, false);
        }, { log: `Random Fill (${chosen.join(', ')})` });
      }
      const button = (label, color, title, action) => ui.createBtn({ label, color, title, onClick: action });
      const buttons = [
        button('Insert', 'emerald', 'Insert or update key(s)', () => operate('insert')),
        button('Delete', 'rose', 'Delete key(s)', () => operate('delete')),
        button('Search', 'sky', 'Search for a key', () => operate('search')),
        button('Random Fill', 'amber', 'Fill with random keys', random),
        button('Clear', 'slate', 'Clear the table', clear)
      ];
      const toggle = ui.createInstantToggle({ onChange: checked => { instant = checked; } });
      const undoBtn = button('Undo', 'violet', 'Undo last modification (Ctrl+Z)', () => undo(engine, getState()));
      return {
        element: ui.el('div', { className: 'toolbar-row' }, [
          input.wrapper, ...buttons.slice(0, 3), ui.createDivider(), capacity.wrapper, maxLoad.wrapper,
          buttons[3], toggle.wrapper, ui.createDivider(), undoBtn, buttons[4]
        ]),
        setKey(key) { input.input.value = key; },
        update({ isBusy, canUndo }) {
          for (const b of buttons) b.disabled = isBusy;
          undoBtn.disabled = isBusy || !canUndo;
          capacity.select.disabled = maxLoad.select.disabled = isBusy;
        }
      };
    }
  });
})(globalThis);
