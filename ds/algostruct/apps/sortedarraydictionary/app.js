(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.sortedarraydictionary;

  function snapshots(scenes, state) {
    return core.TraceRecorder.fromMetaSnapshots(scenes, {
      getState: () => state,
      defaultStatus: 'keep'
    });
  }

  const PRESETS = Object.freeze([
    {
      id: 'sample',
      name: 'Sample (4 entries, Cap 6)',
      pairs: [[10, 'ant'], [20, 'fox'], [30, 'sun'], [50, 'sky']],
      capacity: 6
    },
    {
      id: 'full',
      name: 'Full Table (6 entries, Cap 6)',
      pairs: [[5, 'oak'], [12, 'bee'], [18, 'owl'], [24, 'gem'], [31, 'ram'], [45, 'yak']],
      capacity: 6
    },
    {
      id: 'sparse',
      name: 'Sparse Keys (Cap 8)',
      pairs: [[100, 'cat'], [250, 'dog'], [500, 'elk'], [750, 'pig']],
      capacity: 8
    },
    {
      id: 'empty',
      name: 'Empty (Cap 6)',
      pairs: [],
      capacity: 6
    }
  ]);

  function buildDictState(preset) {
    const pairs = [...(preset.pairs || [])].sort((a, b) => a[0] - b[0]).map(p => [p[0], String(p[1])]);
    const cap = Math.max(2, preset.capacity ?? 6, pairs.length);
    const ids = pairs.map((_, i) => i + 1);
    return {
      pairs,
      ids,
      capacity: cap,
      nextId: ids.length + 1
    };
  }

  function buildInitialSortedArrayDict() {
    const state = buildDictState(PRESETS[0]);
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: snapshots(model.scenes, model.getState())
    };
  }

  AlgoStruct.registerApp('sortedarraydictionary', {
    descriptor: domain.descriptor,
    layoutEngine: domain.SortedArrayDictLayout,
    sceneCompiler: domain.SortedArrayDictSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],

    buildInitial: buildInitialSortedArrayDict,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        model.showCurrent('Undo successful.');
        return snapshots(model.scenes, restored);
      }
    },

    getStats(domainState) {
      const pairs = domainState?.pairs || [];
      const cap = domainState?.capacity ?? 6;
      const keys = pairs.map(p => p[0]).join(', ') || '∅';
      const vals = pairs.map(p => String(p[1])).join(', ') || '∅';
      const entries = pairs.map(p => `(${p[0]}, ${p[1]})`).join(', ') || '∅';
      return {
        metaText: `Size: ${pairs.length} / ${cap}`,
        rows: [
          { label: 'capacity', value: String(cap) },
          { label: 'entries()', value: entries },
          { label: 'keys()', value: keys },
          { label: 'values()', value: vals }
        ]
      };
    },

    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.key === 'number') {
        const val = String(payload.value ?? payload.val ?? '');
        toolbarApi?.setEntryValues?.(String(payload.key), val);
        engine.setStatus(`Selected Entry(${payload.key}, ${val}).`);
      }
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;

      const run = action => {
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
          logText = entries.map(([k, v]) => `insert(${k}, ${v})`).join(', ');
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
          logText = pair ? `minimum() -> (${pair[0]}, ${pair[1]})` : 'minimum()';
        } else if (action === 'maximum') {
          if (model.pairs.length === 0) return;
          const pair = model.maximum();
          allScenes = model.scenes;
          logText = pair ? `maximum() -> (${pair[0]}, ${pair[1]})` : 'maximum()';
        } else if (action === 'iterate') {
          if (model.pairs.length === 0) return;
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
        type: 'button',
        label,
        color,
        title,
        onClick: action,
        isDisabled,
        disabledTitle
      });

      toolbar = ui.createToolbarFromSchema(
        [
          {
            type: 'input',
            preset: 'dictKeyList',
            ref: 'key',
            id: 'sadict-key-input',
            onEnter: () => run('insert')
          },
          {
            type: 'input',
            preset: 'shortText',
            ref: 'val',
            id: 'sadict-val-input',
            label: 'Value',
            placeholder: 'e.g. cat',
            title: 'Value string for the key (Enter = Insert).',
            defaultValue: '',
            clearable: true,
            onEnter: () => run('insert')
          },
          btn('Insert', 'emerald', 'Insert or update key-value mapping(s) using binary search.', () => run('insert')),
          btn('Delete', 'rose', 'Delete mapping for the given key.', () => run('delete'), whenEmpty, emptyHint),
          btn('valueOf', 'sky', 'Binary search for the value mapped to key.', () => run('valueOf'), whenEmpty, emptyHint),
          btn('isDefinedAt', 'purple', 'Check via binary search if key is defined.', () => run('isDefinedAt'), whenEmpty, emptyHint),
          btn('minimum', 'sky', 'Return the smallest-key (key, value) pair in O(1) via elements[0].', () => run('minimum'), whenEmpty, emptyHint),
          btn('maximum', 'sky', 'Return the largest-key (key, value) pair in O(1) via elements[size - 1].', () => run('maximum'), whenEmpty, emptyHint),
          btn('Iterate', 'violet', 'Traverse all entries in ascending order by index.', () => run('iterate'), whenEmpty, emptyHint),
          btn('Clear', 'indigo', 'Remove all entries and reclaim via GC left to right.', () => run('clear'), whenEmpty, emptyHint),
          btn('Random', 'indigo', 'Generate random sorted entries.', () => run('random')),
          {
            type: 'preset',
            ref: 'preset',
            id: 'sadict-preset-select',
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
          { type: 'undo', appId: 'sortedarraydictionary', title: 'Undo the last modification (Ctrl+Z)' }
        ],
        { engine, getState }
      );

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
