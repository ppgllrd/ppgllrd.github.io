(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.separatechainingbag;
  const { SeparateChainingHashBag } = domain;
  let syncControls = () => {};

  function modelFrom(state) {
    return new SeparateChainingHashBag(state.capacity, state.maxLoadFactor, state);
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
    {
      id: 'sample',
      name: 'Sample (Cap 5)',
      cap: 5,
      lf: 1.5,
      items: ['ape', 'dog', 'ape', 'fox', 'fox', 'fox', 'ant', 'bee', 'bee', 'owl']
    },
    {
      id: 'chains',
      name: 'Collision Chains (Cap 5)',
      cap: 5,
      lf: 2,
      items: ['a', 'f', 'a', 'k', 'k', 'p', 'u', 'b', 'b', 'g']
    },
    {
      id: 'rehash',
      name: 'Rehash Cascade (Cap 5)',
      cap: 5,
      lf: 0.75,
      items: ['10', '20', '10', '30', '40', '40', '50']
    },
    {
      id: 'numbers',
      name: 'Multiplicity Bag (Cap 7)',
      cap: 7,
      lf: 1.5,
      items: ['12', '19', '12', '5', '19', '12', '26', '33', '5']
    }
  ];

  const RANDOM_WORDS = ['ant', 'bee', 'cat', 'dog', 'elk', 'fox', 'gem', 'owl', 'ram', 'sky'];

  AlgoStruct.registerApp('separatechainingbag', {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const p0 = PRESETS[0];
      const model = new SeparateChainingHashBag(p0.cap, p0.lf);
      const silent = () => {};
      for (const item of p0.items) model.insert(item, silent, false);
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
        metaText: `Size: ${state.size} | Distinct: ${state.distinct} | Cap: ${state.capacity} | α: ${(state.distinct / state.capacity).toFixed(2)} | Max Chain: ${state.maxDepth}`,
        rows: state.table.map((chain, index) => ({
          label: `[${index}]`,
          value: chain.length ? chain.map(n => `${n.elem} (×${n.count})`).join(' → ') : 'null'
        }))
      };
    },
    onRecordClick(item, engine, toolbarApi) {
      if (item && item.elem !== undefined) {
        toolbarApi?.setInputValue?.(String(item.elem));
        engine.setStatus(`Selected '${item.elem}' (×${item.count}) · ${item.desc}, depth ${item.depth}`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbarApi;

      const elemCtrl = ui.createLabeledInput({
        preset: 'hashKey',
        id: 'scb-elem-input',
        label: 'Value',
        placeholder: '12, cat or a:3',
        title: 'Element or comma-separated values / value:count pairs (max 14 chars). Enter = Insert.',
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createSelect({
        preset: 'selectCap',
        id: 'scb-cap-select',
        value: String(PRESETS[0].cap),
        options: [5, 7, 11].map(n => ({ value: String(n), label: String(n) })),
        onChange: () => reconfigure()
      });

      const lfCtrl = ui.createSelect({
        preset: 'selectMaxLoad',
        id: 'scb-lf-select',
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

      const flashError = (input, msg) => {
        ui.flashInputError(input, engine, msg, 700);
      };

      const readSingleElem = () =>
        ui.parseShortStringInput(elemCtrl.input, engine, {
          maxLength: 14,
          label: 'value',
          duration: 700,
          emptyMessage: 'Please enter a value first.'
        });

      const parseInsertItems = () => {
        const raw = elemCtrl.input.value.trim();
        if (!raw) {
          flashError(elemCtrl.input, 'Enter a value (or comma-separated values / value:count).');
          return null;
        }
        const tokens = raw.split(/[,;]+/).map(s => s.trim()).filter(Boolean);
        const items = [];
        for (const tok of tokens) {
          if (tok.includes(':') || tok.includes('*')) {
            const parts = tok.split(/[:*]/).map(s => s.trim());
            const val = parts[0];
            const rep = parseInt(parts[1], 10);
            if (!val || val.length > 14 || !Number.isInteger(rep) || rep < 1 || rep > 6) {
              flashError(elemCtrl.input, `Invalid bag entry "${tok}" (count 1..6).`);
              return null;
            }
            for (let c = 0; c < rep; c++) items.push(val);
          } else {
            if (tok.length > 14) {
              flashError(elemCtrl.input, `Value "${tok}" exceeds 14 chars.`);
              return null;
            }
            items.push(tok);
          }
        }
        return items.length ? items : null;
      };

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
        const items = parseInsertItems();
        if (!items) return;
        const prev = getState();
        const model = modelFrom(prev);
        let lastRes = null;

        execute(
          model,
          prev,
          rec => {
            if (items.length > 1) model.saveToHistory();
            for (const x of items) {
              lastRes = model.insert(x, rec, items.length === 1);
            }
          },
          {
            clearInputsOnSuccess: true,
            log: () =>
              items.length === 1
                ? (lastRes?.incremented
                    ? `Increment('${items[0]}') -> ×${lastRes.count}`
                    : `Insert('${items[0]}') -> [${lastRes?.idx}]`)
                : `Insert: ${items.join(', ')}`
          }
        );
      };

      const handleDelete = () => {
        if (engine.isBusy()) return;
        const val = readSingleElem();
        if (!val) return;
        const prev = getState();
        const model = modelFrom(prev);
        let res = false;
        execute(
          model,
          prev,
          rec => {
            res = model.delete(val, rec, true);
            return res;
          },
          {
            clearInputsOnSuccess: Boolean(res),
            log: () => (res ? `Delete('${val}')` : undefined)
          }
        );
      };

      const handleOccurrences = () => {
        if (engine.isBusy()) return;
        const val = readSingleElem();
        if (!val) return;
        const prev = getState();
        const model = modelFrom(prev);
        execute(
          model,
          prev,
          rec => model.occurrences(val, rec),
          {
            keepState: true,
            recordHistory: false,
            clearInputsOnSuccess: true,
            log: count => `occurrences('${val}') -> ${count}`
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
            log: visited => `Iterate -> [${visited.join(', ')}]`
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
          new SeparateChainingHashBag(cap, lf),
          previous,
          `Bag reset (Cap=${cap}, Max α=${lf}).`,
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
        replace(model, previous, `Bag cleared (Cap=${model.capacity}, Max α=${model.maxLoadFactor}).`, 'Cleared bag');
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const previous = getState();
        const cap = Number(capCtrl.select.value) || 5;
        const lf = Number(lfCtrl.select.value) || 1.5;
        const model = new SeparateChainingHashBag(cap, lf);
        if (previous.size > 0) model.saveToHistory();
        const targetDistinct = Math.max(4, Math.min(7, Math.floor(cap * lf)));
        const pool = [...RANDOM_WORDS].sort(() => Math.random() - 0.5).slice(0, targetDistinct);
        const items = [];
        for (const w of pool) {
          const copies = 1 + Math.floor(Math.random() * 3);
          for (let c = 0; c < copies; c++) items.push(w);
        }
        execute(
          model,
          previous,
          rec => {
            for (const x of items) model.insert(x, rec, false);
          },
          { log: `Random Fill (${pool.join(', ')})` }
        );
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const previous = getState();
        capCtrl.select.value = String(preset.cap);
        lfCtrl.select.value = String(preset.lf);
        const model = new SeparateChainingHashBag(preset.cap, preset.lf);
        if (previous.size > 0 || preset.items.length > 0) model.saveToHistory();
        if (preset.items.length === 0) {
          const data = model.getSnapshotData();
          engine.runOperation(
            [wrap(data, { text: `Bag reset (Cap=${preset.cap}, Max α=${preset.lf}).` })],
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
            for (const x of preset.items) model.insert(x, rec, false);
          },
          { log: `Preset: ${preset.name}` }
        );
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert element into the bag (increments count if present; rehashes distinct nodes when α > Max α)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Remove one occurrence of value (decrements count or unlinks node on last copy)',
        onClick: handleDelete
      });
      const occurrencesBtn = ui.createBtn({
        label: 'Occurrences',
        color: 'sky',
        title: 'Search bucket chain to return occurrence count of value (or 0)',
        onClick: handleOccurrences
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate over all bag elements across non-empty buckets, yielding each copy count times',
        onClick: handleIterate
      });
      const presetCtrl = ui.createPresetControl({
        id: 'scb-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Fill bag with random elements and multiplicities using selected capacity and Max α',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: checked => {
          instant = checked;
        }
      });
      const undoBtn = ui.createUndoButton({
        appId: 'separatechainingbag',
        engine,
        getState,
        toolbarApi: () => toolbarApi
      });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the hash bag',
        onClick: handleClear
      });

      const actionControls = [
        insertBtn,
        deleteBtn,
        occurrencesBtn,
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
        occurrencesBtn,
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
          const emptyHint = 'Disabled: the hash bag is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(occurrencesBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the hash bag is already empty.');
          undoBtn.disabled = isBusy || !canUndo;
          syncControls(domainState);
        }
      };
      return toolbarApi;
    }
  });
})(globalThis);
