(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.separatechainingdictionary;
  const { DictionaryNode, SeparateChainingHashDictionary } = domain;
  let syncControls = () => {};

  function modelFrom(state) {
    const model = new SeparateChainingHashDictionary(state.capacity, state.maxLoadFactor, state);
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
    {
      id: 'sample',
      name: 'Sample (Cap 5)',
      cap: 5,
      lf: 2,
      entries: [
        ['ape', 'one'], ['dog', 'two'], ['fox', 'tri'], ['ant', 'for'],
        ['bee', 'fiv'], ['owl', 'six'], ['bug', 'svn'], ['gnu', 'eit']
      ]
    },
    {
      id: 'chains',
      name: 'Collision Chains (Cap 5)',
      cap: 5,
      lf: 2,
      entries: [
        ['a', 'ant'], ['f', 'fox'], ['k', 'koi'], ['p', 'pig'],
        ['u', 'urn'], ['b', 'bee'], ['g', 'gem']
      ]
    },
    {
      id: 'rehash',
      name: 'Rehash Cascade (Cap 5)',
      cap: 5,
      lf: 0.75,
      entries: [
        ['10', 'oak'], ['20', 'bee'], ['30', 'owl'], ['40', 'ram'], ['50', 'sky']
      ]
    },
    {
      id: 'words',
      name: 'String Keys (Cap 7)',
      cap: 7,
      lf: 1.5,
      entries: [
        ['cat', 'miau'], ['dog', 'woof'], ['fox', 'yipp'], ['ant', 'tiny'],
        ['bee', 'buzz'], ['owl', 'hoot'], ['yak', 'roam']
      ]
    }
  ];

  const RANDOM_VALUES = ['ant', 'bee', 'cat', 'dog', 'elk', 'fox', 'gem', 'owl', 'ram', 'sky', 'sun', 'yak'];

  AlgoStruct.registerApp('separatechainingdictionary', {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const p0 = PRESETS[0];
      const model = new SeparateChainingHashDictionary(p0.cap, p0.lf);
      const silent = () => {};
      for (const [k, v] of p0.entries) model.insert(k, v, silent, false);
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
          value: chain.length ? chain.map(n => `(${n.key}, ${n.value})`).join(' → ') : 'null'
        }))
      };
    },
    onRecordClick(item, engine, toolbarApi) {
      if (item && item.key !== undefined) {
        toolbarApi?.setEntryValues?.(String(item.key), String(item.value ?? ''));
        engine.setStatus(`Selected (${item.key}, ${item.value}) · ${item.desc}, depth ${item.depth}`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbarApi;

      const keyCtrl = ui.createLabeledInput({
        preset: 'hashKey',
        id: 'scd-key-input',
        placeholder: '12, cat or 10:ant',
        title: 'Key or comma-separated key:value pairs (max 14 chars). Enter = Insert.',
        onEnter: () => handleInsert()
      });

      const valCtrl = ui.createLabeledInput({
        preset: 'shortText',
        id: 'scd-val-input',
        label: 'Value',
        placeholder: 'e.g. ant',
        title: 'Value string for the key (max 14 chars). Enter = Insert.',
        maxLength: 14,
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createSelect({
        preset: 'selectCap',
        id: 'scd-cap-select',
        value: String(PRESETS[0].cap),
        options: [5, 7, 11].map(n => ({ value: String(n), label: String(n) })),
        onChange: () => reconfigure()
      });

      const lfCtrl = ui.createSelect({
        preset: 'selectMaxLoad',
        id: 'scd-lf-select',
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

      const readKey = () =>
        ui.parseShortStringInput(keyCtrl.input, engine, {
          maxLength: 14,
          label: 'key',
          duration: 700,
          emptyMessage: 'Please enter a key first.'
        });

      const parseInsertEntries = () => {
        const rawKey = keyCtrl.input.value.trim();
        const rawVal = valCtrl.input.value.trim();
        if (!rawKey) {
          flashError(keyCtrl.input, 'Enter a key (and Value, or key:value pairs).');
          return null;
        }

        if (rawKey.includes(':') || rawKey.includes('=') || rawKey.includes(',') || rawKey.includes(';')) {
          const tokens = rawKey.split(/[,;]+/).map(s => s.trim()).filter(Boolean);
          const entries = [];
          for (const tok of tokens) {
            const parts = tok.split(/[:=]/).map(s => s.trim());
            const k = parts[0];
            const v = parts[1] || rawVal || 'val';
            if (!k || k.length > 14) {
              flashError(keyCtrl.input, `Invalid key "${k}" (1..14 chars).`);
              return null;
            }
            entries.push([k, v.slice(0, 14)]);
          }
          return entries.length ? entries : null;
        }

        if (rawKey.length > 14) {
          flashError(keyCtrl.input, 'Key must be at most 14 characters.');
          return null;
        }
        return [[rawKey, (rawVal || 'val').slice(0, 14)]];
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
        const entries = parseInsertEntries();
        if (!entries) return;
        const prev = getState();
        const model = modelFrom(prev);
        let anyChanged = false;
        let lastRes = null;

        execute(
          model,
          prev,
          rec => {
            if (entries.length > 1) model.saveToHistory();
            for (const [k, v] of entries) {
              lastRes = model.insert(k, v, rec, entries.length === 1);
              if (lastRes.changed) anyChanged = true;
            }
            if (entries.length > 1 && !anyChanged) model.discardLastHistory();
          },
          {
            clearInputsOnSuccess: true,
            log: () =>
              entries.length === 1
                ? (lastRes?.updated
                    ? `Update(${entries[0][0]}, ${entries[0][1]})`
                    : `Insert(${entries[0][0]}, ${entries[0][1]}) -> [${lastRes?.idx}]`)
                : `Insert: ${entries.map(([k, v]) => `(${k}, ${v})`).join(', ')}`
          }
        );
      };

      const handleDelete = () => {
        if (engine.isBusy()) return;
        const key = readKey();
        if (!key) return;
        const prev = getState();
        const model = modelFrom(prev);
        let deleted = false;
        execute(
          model,
          prev,
          rec => {
            deleted = model.delete(key, rec, true);
            return deleted;
          },
          {
            clearInputsOnSuccess: deleted,
            log: () => (deleted ? `Delete('${key}')` : undefined)
          }
        );
      };

      const handleValueOf = () => {
        if (engine.isBusy()) return;
        const key = readKey();
        if (!key) return;
        const prev = getState();
        const model = modelFrom(prev);
        execute(
          model,
          prev,
          rec => model.valueOf(key, rec),
          {
            keepState: true,
            recordHistory: false,
            clearInputsOnSuccess: true,
            log: res => (res !== null ? `valueOf('${key}') -> '${res}'` : `valueOf('${key}') -> null`)
          }
        );
      };

      const handleIsDefinedAt = () => {
        if (engine.isBusy()) return;
        const key = readKey();
        if (!key) return;
        const prev = getState();
        const model = modelFrom(prev);
        execute(
          model,
          prev,
          rec => model.isDefinedAt(key, rec),
          {
            keepState: true,
            recordHistory: false,
            clearInputsOnSuccess: true,
            log: found => `isDefinedAt('${key}') -> ${found}`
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
            log: visited => `Iterate -> [${visited.map(e => `(${e.key}, ${e.value})`).join(', ')}]`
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
          new SeparateChainingHashDictionary(cap, lf),
          previous,
          `Dictionary reset (Cap=${cap}, Max α=${lf}).`,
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
        replace(model, previous, `Dictionary cleared (Cap=${model.capacity}, Max α=${model.maxLoadFactor}).`, 'Cleared dictionary');
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const previous = getState();
        const cap = Number(capCtrl.select.value) || 5;
        const lf = Number(lfCtrl.select.value) || 1.5;
        const model = new SeparateChainingHashDictionary(cap, lf);
        if (previous.size > 0) model.saveToHistory();
        const count = Math.max(5, Math.min(10, Math.floor(cap * lf)));
        const used = new Set();
        while (used.size < count) {
          used.add(String(Math.floor(Math.random() * 90) + 10));
        }
        const entries = [...used].map((k, idx) => [k, RANDOM_VALUES[idx % RANDOM_VALUES.length]]);
        execute(
          model,
          previous,
          rec => {
            for (const [k, v] of entries) model.insert(k, v, rec, false);
          },
          { log: `Random Fill (${entries.map(([k, v]) => `${k}:${v}`).join(', ')})` }
        );
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const previous = getState();
        capCtrl.select.value = String(preset.cap);
        lfCtrl.select.value = String(preset.lf);
        const model = new SeparateChainingHashDictionary(preset.cap, preset.lf);
        if (previous.size > 0 || preset.entries.length > 0) model.saveToHistory();
        if (preset.entries.length === 0) {
          const data = model.getSnapshotData();
          engine.runOperation(
            [wrap(data, { text: `Dictionary reset (Cap=${preset.cap}, Max α=${preset.lf}).` })],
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
            for (const [k, v] of preset.entries) model.insert(k, v, rec, false);
          },
          { log: `Preset: ${preset.name}` }
        );
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert or update (key, value) mapping (rehashes when α > Max α)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete entry for key from its bucket chain',
        onClick: handleDelete
      });
      const valueOfBtn = ui.createBtn({
        label: 'valueOf',
        color: 'sky',
        title: 'Search bucket chain to return the value mapped to key (or null)',
        onClick: handleValueOf
      });
      const isDefinedAtBtn = ui.createBtn({
        label: 'isDefinedAt',
        color: 'purple',
        title: 'Check whether key is defined in the dictionary',
        onClick: handleIsDefinedAt
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate over all active (key, value) entries across non-empty buckets',
        onClick: handleIterate
      });
      const presetCtrl = ui.createPresetControl({
        id: 'scd-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Fill dictionary with random entries using selected capacity and Max α',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: checked => {
          instant = checked;
        }
      });
      const undoBtn = ui.createUndoButton({
        appId: 'separatechainingdictionary',
        engine,
        getState,
        toolbarApi: () => toolbarApi
      });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the hash dictionary',
        onClick: handleClear
      });

      const actionControls = [
        insertBtn,
        deleteBtn,
        valueOfBtn,
        isDefinedAtBtn,
        iterateBtn,
        randomBtn,
        clearBtn,
        capCtrl.select,
        lfCtrl.select
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        keyCtrl.wrapper,
        valCtrl.wrapper,
        insertBtn,
        deleteBtn,
        valueOfBtn,
        isDefinedAtBtn,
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
          keyCtrl.input.value = '';
          valCtrl.input.value = '';
        },
        setKey(key) {
          keyCtrl.input.value = key;
        },
        setEntryValues(k, v) {
          keyCtrl.input.value = k;
          valCtrl.input.value = v;
        },
        syncControls,
        update({ isBusy, canUndo, domainState }) {
          for (const c of actionControls) c.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);
          const isEmpty = !(domainState?.size > 0);
          const emptyHint = 'Disabled: the hash dictionary is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(valueOfBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(isDefinedAtBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the hash dictionary is already empty.');
          undoBtn.disabled = isBusy || !canUndo;
          syncControls(domainState);
        }
      };
      return toolbarApi;
    }
  });
})(globalThis);
