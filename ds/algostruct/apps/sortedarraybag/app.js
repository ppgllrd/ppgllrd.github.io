(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.sortedarraybag;

  function snapshots(scenes, state) {
    return core.TraceRecorder.fromMetaSnapshots(scenes, {
      getState: () => state,
      defaultStatus: 'keep'
    });
  }

  const PRESETS = Object.freeze([
    {
      id: 'sample',
      name: 'Sample [10×2, 20×1, 35×3] (Cap 6)',
      entries: [[10, 2], [20, 1], [35, 3]],
      capacity: 6
    },
    {
      id: 'highMult',
      name: 'High Multiplicity (Cap 6)',
      entries: [[5, 4], [15, 2], [25, 5], [40, 3]],
      capacity: 6
    },
    {
      id: 'full',
      name: 'Full Bag (6 distinct, Cap 6)',
      entries: [[2, 1], [8, 2], [14, 1], [22, 3], [30, 1], [44, 2]],
      capacity: 6
    },
    {
      id: 'empty',
      name: 'Empty (Cap 6)',
      entries: [],
      capacity: 6
    }
  ]);

  function buildBagState(preset) {
    const entries = [...(preset.entries || [])].sort((a, b) => a[0] - b[0]).map(e => [Number(e[0]), Math.max(1, Number(e[1]))]);
    const cap = Math.max(2, preset.capacity ?? 6, entries.length);
    const ids = entries.map((_, i) => i + 1);
    return {
      entries,
      ids,
      capacity: cap,
      nextId: ids.length + 1
    };
  }

  function buildInitialSortedArrayBag() {
    const state = buildBagState(PRESETS[0]);
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: snapshots(model.scenes, model.getState())
    };
  }

  function expandElements(entries) {
    const out = [];
    for (const [elem, count] of entries || []) {
      for (let i = 0; i < count; i++) out.push(elem);
    }
    return out;
  }

  AlgoStruct.registerApp('sortedarraybag', {
    descriptor: domain.descriptor,
    layoutEngine: domain.SortedArrayBagLayout,
    sceneCompiler: domain.SortedArrayBagSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],

    buildInitial: buildInitialSortedArrayBag,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        model.showCurrent('Undo successful.');
        return snapshots(model.scenes, restored);
      }
    },

    getStats(domainState) {
      const entries = domainState?.entries || [];
      const cap = domainState?.capacity ?? 6;
      const total = entries.reduce((acc, e) => acc + (e[1] || 0), 0);
      const expanded = expandElements(entries);
      const counts = entries.map(e => `${e[0]} (×${e[1]})`).join(', ') || '∅';
      return {
        metaText: `Size: ${total} · Distinct: ${entries.length} / ${cap}`,
        rows: [
          { label: 'capacity', value: String(cap) },
          { label: 'elements()', value: expanded.length ? expanded.join(', ') : '∅' },
          { label: 'multiplicities()', value: counts },
          { label: 'size()', value: String(total) }
        ]
      };
    },

    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.elem === 'number') {
        toolbarApi?.setValue?.(String(payload.elem));
        engine.setStatus(`Selected Element ${payload.elem} (occurrences = ${payload.count}).`);
      }
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;

      const parseIntList = (raw, singleOnly = false) => {
        const trimmed = (raw || '').trim();
        if (!trimmed) return { error: 'Please enter an integer first.' };
        const parts = trimmed.split(/[\s,;]+/).filter(Boolean);
        if (singleOnly && parts.length > 1) {
          return { error: 'This operation accepts a single integer.' };
        }
        const nums = [];
        for (const p of parts) {
          if (!/^-?\d+$/.test(p)) return { error: `Invalid integer: "${p}"` };
          const n = parseInt(p, 10);
          if (n < -9999 || n > 99999) return { error: 'Values must be between -9999 and 99999.' };
          nums.push(n);
        }
        return { nums };
      };

      const run = action => {
        if (engine.isBusy()) return;
        const state = getState();
        const model = domain.createModel(state);
        const rawVal = toolbar?.refs?.value?.input?.value ?? '';

        const flashError = msg => {
          ui.failInput(toolbar?.refs?.value?.input, engine, msg, 750);
        };

        let allScenes = [];
        let isMutating = false;
        let logText = '';

        if (action === 'insert') {
          const parsed = parseIntList(rawVal, false);
          if (parsed.error) {
            flashError(parsed.error);
            return;
          }
          for (const val of parsed.nums) {
            model.insert(val);
            allScenes.push(...model.scenes);
          }
          isMutating = true;
          logText = parsed.nums.map(v => `insert(${v})`).join(', ');
        } else if (action === 'delete') {
          if (model.entries.length === 0) return;
          const parsed = parseIntList(rawVal, false);
          if (parsed.error) {
            flashError(parsed.error);
            return;
          }
          const prevJson = JSON.stringify(model.entries);
          for (const val of parsed.nums) {
            model.delete(val);
            allScenes.push(...model.scenes);
          }
          isMutating = JSON.stringify(model.entries) !== prevJson;
          logText = parsed.nums.map(v => `delete(${v})`).join(', ');
        } else if (action === 'occurrences') {
          if (model.entries.length === 0) return;
          const parsed = parseIntList(rawVal, true);
          if (parsed.error) {
            flashError(parsed.error);
            return;
          }
          const count = model.occurrences(parsed.nums[0]);
          allScenes = model.scenes;
          logText = `occurrences(${parsed.nums[0]}) -> ${count}`;
        } else if (action === 'minimum') {
          if (model.entries.length === 0) return;
          const elem = model.minimum();
          allScenes = model.scenes;
          logText = elem != null ? `minimum() -> ${elem}` : 'minimum()';
        } else if (action === 'maximum') {
          if (model.entries.length === 0) return;
          const elem = model.maximum();
          allScenes = model.scenes;
          logText = elem != null ? `maximum() -> ${elem}` : 'maximum()';
        } else if (action === 'iterate') {
          if (model.entries.length === 0) return;
          model.iterate();
          allScenes = model.scenes;
          logText = 'iterate()';
        } else if (action === 'clear') {
          if (model.entries.length === 0) return;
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

      const whenEmpty = ({ domainState }) => !(domainState?.entries?.length > 0);
      const emptyHint = 'Disabled: Bag is empty.';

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
            preset: 'intList',
            ref: 'value',
            id: 'sortedarraybag-value',
            onEnter: () => run('insert')
          },
          btn('Insert', 'emerald', 'Ensure capacity if full, then binary search to increment count or insert Entry.', () => run('insert')),
          btn('Delete', 'rose', 'Decrement occurrence count (or shift and reclaim Entry when count reaches 0).', () => run('delete'), whenEmpty, emptyHint),
          btn('occurrences', 'sky', 'Binary search for total occurrences of element (0 if absent).', () => run('occurrences'), whenEmpty, emptyHint),
          btn('minimum', 'sky', 'Return smallest element in O(1) via elements[0].', () => run('minimum'), whenEmpty, emptyHint),
          btn('maximum', 'sky', 'Return largest element in O(1) via last occupied slot.', () => run('maximum'), whenEmpty, emptyHint),
          btn('Iterate', 'violet', 'Traverse all copies of each element in ascending order.', () => run('iterate'), whenEmpty, emptyHint),
          btn('Clear', 'indigo', 'Remove all entries and reclaim via GC left to right.', () => run('clear'), whenEmpty, emptyHint),
          btn('Random', 'indigo', 'Generate random sorted bag elements.', () => run('random')),
          {
            type: 'preset',
            ref: 'preset',
            id: 'sortedarraybag-preset-select',
            presets: PRESETS,
            onSelect: preset => {
              if (engine.isBusy()) return false;
              const prev = getState();
              const nextState = buildBagState(preset);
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
          { type: 'undo', appId: 'sortedarraybag', title: 'Undo the last modification (Ctrl+Z)' }
        ],
        { engine, getState }
      );

      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        setValue(text) {
          if (toolbar?.refs?.value?.input) toolbar.refs.value.input.value = text;
        },
        update: toolbar.update
      };
    }
  });
})(globalThis);
