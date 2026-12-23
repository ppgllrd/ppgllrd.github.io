(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.separatechaininggeneric;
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
    const flying = Boolean(meta.rehashMode && meta.phase === 'FLYING');
    const pause = flying ? 0.08 * 0.55 : meta.isCleanup ? 0.25 : meta.pause ? 0.7 : 0.35;
    return AlgoStruct.core.createStepSnapshot(data, {
      meta: { ...meta, shouldFit: true },
      text: meta.text ?? '',
      pause,
      speed: flying ? 0.55 : 1,
      shouldFit: true
    });
  }

  const PRESETS = [
    { id: 'sample', name: 'Sample (Cap 5)', cap: 5, lf: 2, keys: ['ape', 'dog', 'fox', 'ant', 'bee','owl','bug','gnu','fly','cow'] },
    { id: 'chains', name: 'Cluster Chains (Cap 5)', cap: 5, lf: 2, keys: ['a', 'f', 'k', 'p', 'u', 'b', 'g'] },
    { id: 'rehash', name: 'Rehash Cascade (Cap 5)', cap: 5, lf: 0.75, keys: ['10', '20', '30', '40', '50'] },
    { id: 'words', name: 'Mixed Buckets (Cap 7)', cap: 7, lf: 1.5, keys: ['cat', 'dog', 'fox', 'ant', 'bee', 'owl', 'yak'] }
  ];

  AlgoStruct.registerApp('separatechaininggeneric', {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const p0 = PRESETS[0];
      const model = new SeparateChainingHashTable(p0.cap, p0.lf);
      const silent = () => {};
      for (const key of p0.keys) model.insert(key, silent, false);
      const state = model.getSnapshotData();
      return { state, snapshots: [wrap(state, { text: domain.descriptor.defaultStatus })] };
    },
    undo: {
      instant: false,
      buildSnapshots: (restored, state) => [wrap(state), wrap(restored, { text: 'Undo successful.' })],
      onRestored: restored => syncControls(restored)
    },
    getStats(state) {
      return {
        metaText: `Size: ${state.size} | Cap: ${state.capacity} | α: ${(state.size / state.capacity).toFixed(2)} | Max Chain: ${state.maxDepth}`,
        rows: state.table.map((chain, index) => ({
          label: `[${index}]`,
          value: chain.length ? chain.map(n => n.key).join(' → ') : 'null'
        }))
      };
    },
    onRecordClick(item, engine, toolbar) {
      toolbar.setKey(item.key);
      engine.setStatus(`Selected '${item.key}' (${item.desc})`);
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar;
      let toolbarApi;

      syncControls = state => {
        if ([5, 7, 11].includes(state.capacity)) toolbar.refs.capacity.select.value = String(state.capacity);
        toolbar.refs.maxLoad.select.value = String(state.maxLoadFactor);
      };

      function execute(model, previous, work, options = {}) {
        const snaps = [wrap(model.getSnapshotData())];
        const rec = (data, meta) => snaps.push(wrap(data, meta));
        const result = work(rec);
        engine.runOperation(snaps, {
          instant: options.instant ?? instant,
          clearInputsOnSuccess: Boolean(options.clearInputsOnSuccess),
          nextState: model.getSnapshotData(),
          prevStateForHistory: previous,
          recordHistory: model.history.length > 0,
          logText: typeof options.log === 'function' ? options.log(result) : options.log
        });
      }

      function operate(kind) {
        if (engine.isBusy()) return;
        const keys = ui.parseKeyListInput(toolbar.refs.input.input, engine, {
          singleOnly: kind === 'search',
          maxLength: 6,
          duration: 700
        });
        if (!keys) return;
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
        }, {
          clearInputsOnSuccess: kind !== 'search',
          log: result => kind === 'search' ? `Search '${keys[0]}' -> ${result ? 'Hit' : 'Miss'}` : `${kind === 'insert' ? 'Insert' : 'Delete'} (${keys.join(', ')})`
        });
      }

      function replace(model, previous, text, log) {
        const data = model.getSnapshotData();
        engine.runOperation([wrap(data, { text })], {
          instant: true,
          nextState: data,
          recordHistory: previous.size > 0,
          prevStateForHistory: previous,
          logText: log
        });
      }

      function reconfigure() {
        if (engine.isBusy()) return;
        const previous = getState();
        const cap = Number(toolbar.refs.capacity.select.value);
        const lf = Number(toolbar.refs.maxLoad.select.value);
        replace(
          new SeparateChainingHashTable(cap, lf),
          previous,
          `Table reset (Cap=${cap}, Max α=${lf}).`,
          `Reset capacity -> ${cap}`
        );
      }

      function changeLoad() {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = modelFrom(previous);
        const lf = Number(toolbar.refs.maxLoad.select.value);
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
        const previous = getState();
        const model = modelFrom(previous);
        model.clear();
        replace(model, previous, `Table cleared (Cap=${model.capacity}, Max α=${model.maxLoadFactor}).`, 'Cleared table');
      }

      function random() {
        if (engine.isBusy()) return;
        const previous = getState();
        const cap = Number(toolbar.refs.capacity.select.value);
        const lf = Number(toolbar.refs.maxLoad.select.value);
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

      function handlePreset(preset) {
        if (!preset || engine.isBusy()) return false;
        const previous = getState();
        toolbar.refs.capacity.select.value = String(preset.cap);
        toolbar.refs.maxLoad.select.value = String(preset.lf);
        const model = new SeparateChainingHashTable(preset.cap, preset.lf);
        if (previous.size > 0 || preset.keys.length > 0) model.saveToHistory();
        if (preset.keys.length === 0) {
          const data = model.getSnapshotData();
          engine.runOperation(
            [wrap(data, { text: `Table reset (Cap=${preset.cap}, Max α=${preset.lf}).` })],
            {
              instant,
              nextState: data,
              recordHistory: previous.size > 0,
              prevStateForHistory: previous,
              logText: `Preset: ${preset.name}`
            }
          );
          return;
        }
        execute(
          model,
          previous,
          rec => {
            for (const key of preset.keys) model.insert(key, rec, false);
          },
          { log: `Preset: ${preset.name}` }
        );
      }

      function iterate() {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = modelFrom(previous);
        execute(model, previous, rec => model.iterate(rec), {
          log: visited => `Iterate -> [${visited.join(', ')}]`
        });
      }

      const whenEmpty = ({ domainState }) => !(domainState?.size > 0);
      toolbar = ui.createToolbarFromSchema([
        {
          type: 'input',
          preset: 'hashKeyList',
          ref: 'input',
          id: 'chaining-generic-key',
          onEnter: () => operate('insert')
        },
        { type: 'button', label: 'Insert', color: 'emerald', title: 'Insert or update key(s)', onClick: () => operate('insert') },
        { type: 'button', label: 'Delete', color: 'rose', title: 'Delete key(s)', onClick: () => operate('delete'), isDisabled: whenEmpty, disabledTitle: 'Disabled: the hash table is empty.' },
        { type: 'button', label: 'Search', color: 'sky', title: 'Search for a key', onClick: () => operate('search'), isDisabled: whenEmpty, disabledTitle: 'Disabled: the hash table is empty.' },
        { type: 'button', label: 'Iterate', color: 'teal', title: 'Iterate over all keys using the current node pointer', onClick: iterate },
        { type: 'divider' },
        {
          type: 'select',
          preset: 'selectCap',
          ref: 'capacity',
          id: 'chaining-generic-capacity',
          value: '5',
          options: [5, 7, 11].map(n => ({ value: String(n), label: String(n) })),
          onChange: () => reconfigure()
        },
        {
          type: 'select',
          preset: 'selectMaxLoad',
          ref: 'maxLoad',
          id: 'chaining-generic-load',
          value: '2',
          options: [0.75, 1, 1.5, 2].map(n => ({ value: String(n), label: n.toFixed(n === 0.75 ? 2 : 1) })),
          onChange: () => changeLoad()
        },
        {
          type: 'preset',
          ref: 'preset',
          id: 'chaining-generic-preset',
          presets: PRESETS,
          value: PRESETS[0].id,
          title: 'Load a preset hash table configuration.',
          onSelect: preset => handlePreset(preset)
        },
        { type: 'button', label: 'Random', color: 'amber', title: 'Fill with random keys', onClick: random },
        { type: 'instant', onChange: checked => { instant = checked; } },
        { type: 'divider' },
        { type: 'undo', appId: 'separatechaininggeneric', toolbarApi: () => toolbarApi },
        { type: 'button', label: 'Clear', color: 'slate', title: 'Clear the table', onClick: clear, isDisabled: whenEmpty, disabledTitle: 'Disabled: the hash table is already empty.' }
      ], { engine, getState });

      toolbarApi = {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        setKey(key) { toolbar.refs.input.input.value = key; },
        syncControls,
        update: toolbar.update
      };
      return toolbarApi;
    }
  });
})(globalThis);
