(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.sortedlinkeddictionary;

  function snapshots(scenes, state) {
    return core.TraceRecorder.fromMetaSnapshots(scenes, {
      getState: () => state,
      defaultStatus: 'keep'
    });
  }

  const PRESETS = Object.freeze([
    {
      id: 'sample',
      name: 'Sample (4 entries)',
      pairs: [[10, 'ant'], [20, 'fox'], [30, 'sun'], [50, 'sky']]
    },
    {
      id: 'animals',
      name: 'Alphabet (6 entries)',
      pairs: [[5, 'owl'], [12, 'bee'], [18, 'cat'], [24, 'elk'], [31, 'ram'], [45, 'yak']]
    },
    {
      id: 'sparse',
      name: 'Sparse Keys (3 entries)',
      pairs: [[100, 'gem'], [250, 'oak'], [500, 'sea']]
    },
    {
      id: 'empty',
      name: 'Empty Dictionary',
      pairs: []
    }
  ]);

  function buildDictState(preset) {
    const pairs = [...(preset?.pairs || [])].sort((a, b) => a[0] - b[0]).map(p => [p[0], String(p[1])]);
    const ids = pairs.map((_, i) => i + 1);
    return {
      pairs,
      ids,
      nextId: ids.length + 1
    };
  }

  function buildInitialSortedLinkedDict() {
    const state = buildDictState(PRESETS[0]);
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    const snaps = snapshots(model.scenes, model.getState());
    return {
      state: model.getState(),
      snapshots: snaps
    };
  }

  AlgoStruct.registerApp('sortedlinkeddictionary', {
    descriptor: domain.descriptor,
    layoutEngine: domain.SortedLinkedDictLayout,
    sceneCompiler: domain.SortedLinkedDictSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],

    buildInitial: buildInitialSortedLinkedDict,

    undo: {
      instant: false,
      buildSnapshots(restored, _domainState) {
        const model = domain.createModel(restored);
        model.showCurrent('Undo successful.');
        return snapshots(model.scenes, restored);
      }
    },

    getStats(domainState) {
      const pairs = domainState?.pairs || [];
      const keys = pairs.map(p => p[0]).join(', ') || '∅';
      const vals = pairs.map(p => `"${p[1]}"`).join(', ') || '∅';
      const entries = pairs.map(p => `(${p[0]}, "${p[1]}")`).join(', ') || '∅';
      return {
        metaText: `Size: ${pairs.length}`,
        rows: [
          { label: 'entries()', value: entries },
          { label: 'keys()', value: keys },
          { label: 'values()', value: vals }
        ]
      };
    },

    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.key === 'number') {
        toolbarApi?.setEntryValues?.(String(payload.key), String(payload.value ?? payload.val ?? ''));
        engine.setStatus(`Selected Entry(${payload.key}, "${payload.value ?? payload.val ?? ''}").`);
      }
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;

      const run = (action, valOverride) => {
        if (engine.isBusy()) return;
        const state = getState();
        const model = domain.createModel(state);

        const keyVal = toolbar?.refs?.key?.input?.value?.trim() ?? '';
        const valVal = toolbar?.refs?.val?.input?.value?.trim() ?? '';

        const flashError = (input, msg) => {
          input?.classList?.add('input-error');
          input?.focus?.();
          engine.setStatus(msg);
          setTimeout(() => input?.classList?.remove('input-error'), 850);
        };

        let allScenes = [];
        let isMutating = false;
        let logText = '';

        if (action === 'insert') {
          if (!keyVal) {
            flashError(toolbar?.refs?.key?.input, 'Enter an integer key (or key:value pairs).');
            return;
          }
          const parseEntries = () => {
            if (keyVal.includes(':') || keyVal.includes('=') || keyVal.includes(',') || keyVal.includes(';')) {
              const tokens = keyVal.split(/[,;]+/).map(s => s.trim()).filter(Boolean);
              const pairs = [];
              for (const tok of tokens) {
                const parts = tok.split(/[:=]/).map(s => s.trim());
                const kStr = parts[0];
                const vStr = parts[1] || valVal || 'val';
                if (!/^-?\d+$/.test(kStr)) return null;
                const k = parseInt(kStr, 10);
                if (k < -9999 || k > 99999) return null;
                pairs.push([k, vStr.slice(0, 10)]);
              }
              return pairs;
            }
            if (!/^-?\d+$/.test(keyVal)) return null;
            const k = parseInt(keyVal, 10);
            if (k < -9999 || k > 99999) return null;
            return [[k, (valVal || 'val').slice(0, 10)]];
          };
          const entries = parseEntries();
          if (!entries) {
            flashError(toolbar?.refs?.key?.input, 'Invalid key or integer range (-9999..99999).');
            return;
          }
          for (const [k, v] of entries) {
            model.insert(k, v);
            allScenes.push(...model.scenes);
          }
          isMutating = true;
          logText = entries.map(([k, v]) => `insert(${k}, "${v}")`).join(', ');
        } else if (action === 'delete' || action === 'valueOf' || action === 'isDefinedAt') {
          if (!keyVal || !/^-?\d+$/.test(keyVal)) {
            flashError(toolbar?.refs?.key?.input, 'Enter a valid integer key first.');
            return;
          }
          const k = parseInt(keyVal, 10);
          if (action === 'delete') {
            const prevLen = model.pairs.length;
            model.delete(k);
            isMutating = model.pairs.length !== prevLen;
            logText = `delete(${k})`;
          } else if (action === 'valueOf') {
            model.valueOf(k);
            logText = `valueOf(${k})`;
          } else if (action === 'isDefinedAt') {
            model.isDefinedAt(k);
            logText = `isDefinedAt(${k})`;
          }
          allScenes = model.scenes;
        } else if (action === 'minimum') {
          if (model.pairs.length === 0) return;
          const pair = model.minimum();
          allScenes = model.scenes;
          logText = pair ? `minimum() -> (${pair[0]}, "${pair[1]}")` : 'minimum()';
        } else if (action === 'maximum') {
          if (model.pairs.length === 0) return;
          const pair = model.maximum();
          allScenes = model.scenes;
          logText = pair ? `maximum() -> (${pair[0]}, "${pair[1]}")` : 'maximum()';
        } else if (action === 'iterate') {
          model.iterate();
          allScenes = model.scenes;
          logText = 'iterate()';
        } else if (action === 'clear') {
          if (model.pairs.length === 0) return;
          model.clear();
          allScenes = model.scenes;
          isMutating = true;
          logText = 'clear()';
        } else if (action === 'random') {
          model.random();
          allScenes = model.scenes;
          isMutating = true;
          logText = 'random()';
        }

        if (!allScenes.length) return;
        const nextState = model.getState();
        engine.runOperation(snapshots(allScenes, nextState), {
          instant: action === 'random' || instant,
          clearInputsOnSuccess: action === 'insert',
          recordHistory: isMutating,
          prevStateForHistory: state,
          nextState,
          logText
        });
      };

      const whenEmpty = ({ domainState }) => !(domainState?.pairs?.length > 0);
      const emptyHint = 'Disabled: Dictionary is empty.';

      const btn = (label, color, title, action, isDisabled, disabledTitle) => ({
        type: 'button', label, color, title, onClick: action, isDisabled, disabledTitle
      });

      toolbar = ui.createToolbarFromSchema([
        {
          type: 'input', preset: 'dictKeyList', ref: 'key', id: 'dict-key-input',
          onEnter: () => run('insert')
        },
        {
          type: 'input', preset: 'shortText', ref: 'val', id: 'dict-val-input',
          label: 'Value', placeholder: 'e.g. cat',
          title: 'Value string for the key (Enter = Insert).',
          defaultValue: '', clearable: true,
          onEnter: () => run('insert')
        },
        btn('Insert', 'emerald', 'Insert or update key-value mapping(s). Enter key or key:value list.', () => run('insert')),
        btn('Delete', 'rose', 'Delete mapping for the given key.', () => run('delete'), whenEmpty, emptyHint),
        btn('valueOf', 'sky', 'Find and return the value associated with key.', () => run('valueOf'), whenEmpty, emptyHint),
        btn('isDefinedAt', 'purple', 'Check if key is present in dictionary.', () => run('isDefinedAt'), whenEmpty, emptyHint),
        btn('minimum', 'sky', 'Return the (key, value) pair with the smallest key in O(1) via dict.first.', () => run('minimum'), whenEmpty, emptyHint),
        btn('maximum', 'sky', 'Return the (key, value) pair with the largest key in O(1) via dict.last.', () => run('maximum'), whenEmpty, emptyHint),
        btn('Iterate', 'violet', 'Traverse all dictionary entries in ascending order.', () => run('iterate'), whenEmpty, emptyHint),
        btn('Clear', 'indigo', 'Remove all entries from dictionary.', () => run('clear'), whenEmpty, emptyHint),
        btn('Random', 'indigo', 'Generate random sorted entries.', () => run('random')),
        {
          type: 'preset',
          ref: 'preset',
          id: 'sldict-preset-select',
          presets: PRESETS,
          onSelect: preset => {
            if (engine.isBusy()) return false;
            const prev = getState();
            const nextState = buildDictState(preset);
            const model = domain.createModel(nextState);
            model.showCurrent(`Loaded preset "${preset.name}".`);
            const stateOut = model.getState();
            engine.runOperation(snapshots(model.scenes, stateOut), {
              instant: true,
              recordHistory: true,
              prevStateForHistory: prev,
              nextState: stateOut,
              logText: `Preset "${preset.name}"`
            });
          }
        },
        { type: 'instant', onChange: checked => { instant = checked; } },
        { type: 'divider' },
        { type: 'undo', appId: 'sortedlinkeddictionary', title: 'Undo the last modification (Ctrl+Z)' }
      ], { engine, getState });

      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        setEntryValues(k, v) {
          if (toolbar?.refs?.key?.input) toolbar.refs.key.input.value = k;
          if (toolbar?.refs?.val?.input) toolbar.refs.val.input.value = v;
        },
        update: toolbar.update
      };
    }
  });
})(globalThis);
