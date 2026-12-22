(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.sortedlinkedset;
  let nextId = 0;

  function snapshots(scenes, state) {
    return core.TraceRecorder.fromMetaSnapshots(scenes, {
      getState: () => state,
      defaultStatus: 'keep'
    });
  }

  function idle(state, text) {
    const model = domain.createModel(state);
    model.showCurrent(text);
    return snapshots(model.scenes, state);
  }

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample {6, 10, 18, 24, 27}', values: [6, 10, 18, 24, 27] },
    { id: 'odds', name: 'Odds {1, 3, 5, 7, 9, 11}', values: [1, 3, 5, 7, 9, 11] },
    { id: 'powers', name: 'Powers of 2 {2, 4, 8, 16, 32}', values: [2, 4, 8, 16, 32] },
    { id: 'empty', name: 'Empty Set {}', values: [] }
  ]);

  function buildSetState(preset, startId = 1) {
    const values = [...new Set(preset?.values || [])].sort((a, b) => a - b);
    const ids = values.map((_, i) => startId + i);
    return { values, ids, nextId: startId + values.length };
  }

  AlgoStruct.registerApp('sortedlinkedset', {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const state = buildSetState(PRESETS[0], 1);
      nextId = state.nextId;
      return { state, snapshots: idle(state, domain.descriptor.defaultStatus) };
    },
    undo: {
      instant: true,
      buildSnapshots: restored => idle(restored, 'Undo successful. Restored previous SortedLinkedSet state.')
    },
    getStats(state) {
      const values = state?.values || [];
      return {
        metaText: `Size: ${values.length}`,
        rows: [
          { label: 'Set Elements', value: `{${values.join(', ')}}` },
          { label: 'References', value: values.length ? `first → ${values.join(' → ')} → null` : 'first → null' },
          { label: 'Size', value: String(values.length) }
        ]
      };
    },
    onRecordClick(hit, engine, toolbar) {
      if (!hit) return;
      toolbar.setValue(String(hit.value));
      engine.setStatus(`Selected node with element ${hit.value} (next -> ${hit.nextVal ?? 'null'}).`);
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar;

      function run(method, arg) {
        if (engine.isBusy()) return;
        const valInput = toolbar.refs.value.input;
        const otherInput = toolbar.refs.other.input;
        const previous = getState();
        const model = domain.createModel({ ...previous, nextId: Math.max(previous.nextId, nextId) });
        model.input = valInput.value;
        model.other = otherInput.value;
        if (arg === undefined) model[method]();
        else model[method](arg);
        const result = model.result();
        if (result.error) {
          ui.failInput(result.error.id === 'val' ? valInput : otherInput, engine, result.error.message, 600);
          return;
        }
        nextId = result.state.nextId;
        const shouldClear = model.input === '' && valInput.value !== '';
        engine.runOperation(snapshots(result.scenes, result.state), {
          instant: method === 'newList' || method === 'random' || instant,
          clearInputsOnSuccess: shouldClear,
          recordHistory: result.changed,
          prevStateForHistory: previous,
          nextState: result.state,
          logText: result.log
        });
      }

      const whenEmpty = ({ domainState }) => !(domainState?.values?.length > 0);
      const emptyHint = 'Disabled: the set is empty.';
      const btn = (label, color, title, action, isDisabled, disabledTitle) => ({
        type: 'button', label, color, title, onClick: action, isDisabled, disabledTitle
      });
      toolbar = ui.createToolbarFromSchema([
        {
          type: 'input', preset: 'intList', ref: 'value', id: 'sortedlinkedset-value',
          onEnter: () => run('insert')
        },
        btn('Insert', 'emerald', 'Insert element(s) into the sorted set', () => run('insert')),
        btn('Delete', 'rose', 'Delete element(s) from the set', () => run('del'), whenEmpty, emptyHint),
        btn('Contains', 'violet', 'Check if an element is in the set in O(n)', () => run('contains'), whenEmpty, emptyHint),
        btn('Minimum', 'violet', 'Return smallest element in O(1) via set.first', () => run('minimum'), whenEmpty, emptyHint),
        btn('Maximum', 'violet', 'Return largest element in O(n) by traversing to the last node', () => run('maximum'), whenEmpty, emptyHint),
        btn('Iterate', 'violet', 'Iterate with SortedLinkedSetIterator in O(n)', () => run('iterate'), whenEmpty, emptyHint),
        {
          type: 'preset',
          ref: 'preset',
          id: 'sortedlinkedset-preset-select',
          presets: PRESETS,
          onSelect: preset => {
            if (engine.isBusy()) return false;
            const prev = getState();
            const startId = Math.max(prev?.nextId || 1, nextId, 1);
            const nextState = buildSetState(preset, startId);
            nextId = nextState.nextId;
            engine.runOperation(idle(nextState, `Loaded preset "${preset.name}".`), {
              instant: true,
              recordHistory: true,
              prevStateForHistory: prev,
              nextState,
              logText: `Preset "${preset.name}"`
            });
          }
        },
        btn('Empty', 'amber', 'Create a new empty set', () => run('newList')),
        btn('Clear', 'slate', 'Clear the set by dropping its reference in O(1)', () => run('clear'), whenEmpty, 'Disabled: the set is already empty.'),
        btn('Random', 'amber', 'Build a random sample sorted set', () => run('random')),
        {
          type: 'input', preset: 'otherSet', ref: 'other', id: 'sortedlinkedset-other',
          defaultValue: '1, 6, 12, 21', clearable: false,
          onEnter: () => run('setOperation', 'Union')
        },
        btn('Union', 'sky', 'Combine elements from either set in O(n + m)', () => run('setOperation', 'Union')),
        btn('Intersection', 'sky', 'Find elements in both sets in O(n + m)', () => run('setOperation', 'Intersection')),
        btn('Difference', 'sky', 'Find elements in this set but not the other in O(n + m)', () => run('setOperation', 'Difference')),
        { type: 'instant', onChange: checked => { instant = checked; } },
        { type: 'divider' },
        { type: 'undo', appId: 'sortedlinkedset', title: 'Undo the last modification (Ctrl+Z)' }
      ], { engine, getState });

      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        setValue(text) { toolbar.refs.value.input.value = text; },
        update: toolbar.update
      };
    }
  });
})(globalThis);
