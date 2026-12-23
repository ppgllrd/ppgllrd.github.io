(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.separatechainingset;
  const { SeparateChainingHashSet } = domain;
  let syncControls = () => {};

  function modelFrom(state) {
    return new SeparateChainingHashSet(state.capacity, state.maxLoadFactor, state);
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
    { id: 'sample', name: 'Sample (Cap 5)', cap: 5, lf: 2, elems: ['ape', 'dog', 'fox', 'ant', 'bee', 'owl', 'bug', 'gnu', 'fly', 'cow'] },
    { id: 'chains', name: 'Collision Chains (Cap 5)', cap: 5, lf: 2, elems: ['a', 'f', 'k', 'p', 'u', 'b', 'g'] },
    { id: 'rehash', name: 'Auto-Rehash (Cap 5)', cap: 5, lf: 0.75, elems: ['10', '20', '30', '40', '50'] },
    { id: 'numbers', name: 'Integer Set (Cap 7)', cap: 7, lf: 1.5, elems: ['12', '19', '5', '26', '33', '8', '15'] }
  ];

  const RANDOM_POOL = [
    'ape', 'ant', 'bee', 'bug', 'cat', 'cow', 'dog', 'elk', 'fly', 'fox',
    'gnu', 'owl', 'pig', 'ram', 'yak', '12', '19', '27', '34', '42'
  ];

  AlgoStruct.registerApp('separatechainingset', {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const p0 = PRESETS[0];
      const model = new SeparateChainingHashSet(p0.cap, p0.lf);
      const silent = () => {};
      for (const elem of p0.elems) model.insert(elem, silent, false);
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
          value: chain.length ? chain.map(n => n.elem).join(' → ') : 'null'
        }))
      };
    },
    onRecordClick(item, engine, toolbarApi) {
      if (item && item.elem !== undefined) {
        toolbarApi?.setInputValue?.(String(item.elem));
        engine.setStatus(`Selected '${item.elem}' (${item.desc}, depth ${item.depth}).`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbarApi;

      const elemCtrl = ui.createLabeledInput({
        preset: 'hashKey',
        id: 'scs-elem-input',
        label: 'Value',
        placeholder: 'e.g. 42 or a, b, c',
        title: 'Element or comma-separated elements (max 14 chars). Enter = Insert.',
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createSelect({
        preset: 'selectCap',
        id: 'scs-cap-select',
        value: String(PRESETS[0].cap),
        options: [5, 7, 11].map(n => ({ value: String(n), label: String(n) })),
        onChange: () => reconfigure()
      });

      const lfCtrl = ui.createSelect({
        preset: 'selectMaxLoad',
        id: 'scs-lf-select',
        value: String(PRESETS[0].lf),
        options: [0.75, 1, 1.5, 2].map(n => ({ value: String(n), label: n.toFixed(n === 0.75 ? 2 : 1) })),
        onChange: () => changeLoad()
      });

      syncControls = state => {
        if (!state) return;
        const capVal = String(state.capacity);
        if ([...(capCtrl.select.options || [])].some(o => o.value === capVal)) {
          capCtrl.select.value = capVal;
        }
        const lfVal = String(state.maxLoadFactor);
        if ([...(lfCtrl.select.options || [])].some(o => o.value === lfVal)) {
          lfCtrl.select.value = lfVal;
        }
      };

      const readSingleElem = () =>
        ui.parseShortStringInput(elemCtrl.input, engine, {
          maxLength: 14,
          label: 'value',
          duration: 700,
          emptyMessage: 'Please enter a value first.'
        });

      const readElemList = () =>
        ui.parseKeyListInput(elemCtrl.input, engine, {
          maxLength: 14,
          label: 'value',
          duration: 700,
          emptyMessage: 'Please enter a value (or comma-separated list).'
        });

      function execute(model, previous, work, options = {}) {
        const snaps = [wrap(model.getSnapshotData())];
        const rec = (data, meta) => snaps.push(wrap(data, meta));
        const result = work(rec);
        const nextState = options.keepState ? previous : model.getSnapshotData();
        engine.runOperation(snaps, {
          instant: options.instant ?? instant,
          clearInputsOnSuccess: Boolean(options.clearInputsOnSuccess),
          nextState,
          prevStateForHistory: previous,
          recordHistory: options.recordHistory !== undefined ? options.recordHistory : model.history.length > 0,
          logText: typeof options.log === 'function' ? options.log(result) : options.log
        });
      }

      const handleInsert = () => {
        if (engine.isBusy()) return;
        const elems = readElemList();
        if (!elems) return;
        const prev = getState();
        const model = modelFrom(prev);
        let anyChanged = false;
        let lastRes = null;

        execute(
          model,
          prev,
          rec => {
            if (elems.length > 1) model.saveToHistory();
            for (const x of elems) {
              lastRes = model.insert(x, rec, elems.length === 1);
              if (lastRes?.changed) anyChanged = true;
            }
            if (elems.length > 1 && !anyChanged) model.discardLastHistory();
          },
          {
            clearInputsOnSuccess: true,
            log: () =>
              elems.length === 1
                ? (lastRes?.updated ? `Update('${elems[0]}')` : `Insert('${elems[0]}') -> [${lastRes?.idx}]`)
                : `Insert: {${elems.join(', ')}}`
          }
        );
      };

      const handleDelete = () => {
        if (engine.isBusy()) return;
        const elems = readElemList();
        if (!elems) return;
        const prev = getState();
        const model = modelFrom(prev);
        let deleted = false;
        execute(
          model,
          prev,
          rec => {
            if (elems.length > 1) model.saveToHistory();
            for (const x of elems) {
              deleted = model.delete(x, rec, elems.length === 1) || deleted;
            }
            if (elems.length > 1 && !deleted) model.discardLastHistory();
            return deleted;
          },
          {
            clearInputsOnSuccess: true,
            log: () => (deleted ? `Delete(${elems.join(', ')})` : undefined)
          }
        );
      };

      const handleContains = () => {
        if (engine.isBusy()) return;
        const val = readSingleElem();
        if (!val) return;
        const prev = getState();
        const model = modelFrom(prev);
        execute(
          model,
          prev,
          rec => model.contains(val, rec),
          {
            keepState: true,
            recordHistory: false,
            clearInputsOnSuccess: true,
            log: found => `Contains('${val}') -> ${found}`
          }
        );
      };

      const handleIterate = () => {
        if (engine.isBusy()) return;
        const prev = getState();
        const model = modelFrom(prev);
        execute(
          model,
          prev,
          rec => model.iterate(rec),
          {
            keepState: true,
            recordHistory: false,
            log: visited => `Iterate -> {${visited.join(', ')}}`
          }
        );
      };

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
        const cap = Number(capCtrl.select.value);
        const lf = Number(lfCtrl.select.value);
        replace(
          new SeparateChainingHashSet(cap, lf),
          previous,
          `Set reset (Cap=${cap}, Max α=${lf}).`,
          `Reset capacity -> ${cap}`
        );
      }

      function changeLoad() {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = modelFrom(previous);
        const lf = Number(lfCtrl.select.value);
        model.maxLoadFactor = lf;
        if (model.loadFactor() > lf) {
          execute(
            model,
            previous,
            rec => {
              model.saveToHistory();
              model.rehash(rec);
              model.cleanUp(rec, `Rehashed for Max α = ${lf}. Ready.`);
            },
            { log: `Max α -> ${lf} (rehash)` }
          );
        } else {
          const data = model.getSnapshotData();
          engine.runOperation([wrap(data, { text: `Max Load Factor set to ${lf}.` })], {
            instant: true,
            nextState: data
          });
        }
      }

      const handleClear = () => {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = modelFrom(previous);
        model.clear();
        replace(model, previous, `Set cleared (Cap=${model.capacity}, Max α=${model.maxLoadFactor}).`, 'Cleared set');
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const previous = getState();
        const cap = Number(capCtrl.select.value) || 5;
        const lf = Number(lfCtrl.select.value) || 2;
        const model = new SeparateChainingHashSet(cap, lf);
        if (previous.size > 0) model.saveToHistory();
        const targetCount = Math.max(5, Math.min(11, Math.floor(cap * lf)));
        const chosen = [...RANDOM_POOL].sort(() => Math.random() - 0.5).slice(0, targetCount);
        execute(
          model,
          previous,
          rec => {
            for (const x of chosen) model.insert(x, rec, false);
          },
          { log: `Random Set {${chosen.join(', ')}}` }
        );
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const previous = getState();
        capCtrl.select.value = String(preset.cap);
        lfCtrl.select.value = String(preset.lf);
        const model = new SeparateChainingHashSet(preset.cap, preset.lf);
        if (previous.size > 0 || preset.elems.length > 0) model.saveToHistory();
        if (preset.elems.length === 0) {
          const data = model.getSnapshotData();
          engine.runOperation(
            [wrap(data, { text: `Set reset (Cap=${preset.cap}, Max α=${preset.lf}).` })],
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
            for (const x of preset.elems) model.insert(x, rec, false);
          },
          { log: `Preset: ${preset.name}` }
        );
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert element(s) into the set (duplicates update in place; rehashes when α > Max α)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete element(s) from the set',
        onClick: handleDelete
      });
      const containsBtn = ui.createBtn({
        label: 'Contains',
        color: 'sky',
        title: 'Check whether an element belongs to the set',
        onClick: handleContains
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate over all set elements across non-empty buckets',
        onClick: handleIterate
      });
      const presetCtrl = ui.createPresetControl({
        id: 'scs-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Fill set with random unique elements using selected capacity and Max α',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: checked => {
          instant = checked;
        }
      });
      const undoBtn = ui.createUndoButton({
        appId: 'separatechainingset',
        engine,
        getState,
        toolbarApi: () => toolbarApi
      });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the hash set',
        onClick: handleClear
      });

      const actionControls = [
        insertBtn,
        deleteBtn,
        containsBtn,
        iterateBtn,
        randomBtn,
        clearBtn,
        capCtrl.select,
        lfCtrl.select
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        elemCtrl.wrapper,
        insertBtn,
        deleteBtn,
        containsBtn,
        iterateBtn,
        ui.createDivider(),
        presetCtrl.wrapper,
        randomBtn,
        capCtrl.wrapper,
        lfCtrl.wrapper,
        ui.createDivider(),
        instantCtrl.wrapper,
        ui.createDivider(),
        undoBtn,
        clearBtn
      ]);

      toolbarApi = {
        element: row,
        clearInputs() {
          elemCtrl.input.value = '';
        },
        setInputValue(val) {
          elemCtrl.input.value = val;
        },
        setKey(key) {
          elemCtrl.input.value = key;
        },
        syncControls,
        update({ isBusy, canUndo, domainState }) {
          for (const c of actionControls) c.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);
          const isEmpty = !(domainState?.size > 0);
          const emptyHint = 'Disabled: the hash set is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(containsBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the hash set is already empty.');
          undoBtn.disabled = isBusy || !canUndo;
          syncControls(domainState);
        }
      };
      return toolbarApi;
    }
  });
})(globalThis);
