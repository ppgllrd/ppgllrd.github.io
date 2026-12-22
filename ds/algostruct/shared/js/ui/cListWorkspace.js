(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;

  ui.createCListWorkspace = function createCListWorkspace(domain, isArray) {
    const { SnapshotRecorder, VISUAL } = domain;
    const prefix = isArray ? 'carraylist' : 'clinkedlist';
    const values = state => isArray ? state.values : state.map(item => item.val);

    function modelFor(state) {
      const model = isArray ? new domain.ArrayListModel() : new domain.LinkedList();
      if (isArray) model.state = state;
      else model.items = state;
      return model;
    }

    function wrap(recorder) {
      return core.TraceRecorder.fromMetaSnapshots(recorder.snapshots, {
        getState: scene => (isArray ? scene.statsState : scene.statsItems),
        defaultPauseSec: core.DEFAULT_PAUSE_SEC
      });
    }

    function show(state, text, isTransition) {
      const model = modelFor(state);
      const recorder = new SnapshotRecorder(state);
      const kind = isTransition ? 'transition' : 'step';
      const status = isTransition ? 'clear' : 'update';
      if (isArray) {
        recorder.emit(text, [...state.values], state.capacity, {
          size: state.values.length, storage: state.storage, statsState: state, kind, status
        });
      } else {
        recorder.emit(text, model.buildBaseNodes(), { statsItems: state, preserveLinks: true, kind, status });
      }
      return wrap(recorder);
    }

    function random(capacity, rng = Math.random) {
      const size = isArray
        ? Math.max(1, Math.floor(rng() * Math.max(1, Math.floor((2 * capacity) / 3))) + 1)
        : Math.floor(rng() * VISUAL.random.sizeRange) + VISUAL.random.minSize;
      const vals = [];
      while (vals.length < size) {
        const n = Math.floor(rng() * VISUAL.random.valueRange) + VISUAL.random.minValue;
        if (!vals.includes(n) || (isArray && capacity > 9)) vals.push(n);
      }
      if (rng() < VISUAL.random.sortedProbability) vals.sort((a, b) => a - b);
      return isArray
        ? new domain.ArrayListState(vals, capacity)
        : Object.freeze(vals.map(n => new domain.ListNode(n)));
    }

    const PRESETS = isArray
      ? [
          { id: 'sample', name: 'Sample (Cap 6)', values: [7, 9], capacity: 6 },
          { id: 'nearlyFull', name: 'Near Resize (5/6)', values: [10, 22, 35, 48, 60], capacity: 6 },
          { id: 'sorted', name: 'Sorted (Cap 8)', values: [5, 12, 19, 27, 34, 41], capacity: 8 },
          { id: 'single', name: 'Single Element', values: [42], capacity: 4 },
          { id: 'empty', name: 'Empty (Cap 6)', values: [], capacity: 6 }
        ]
      : [
          { id: 'sample', name: 'Sample (5 nodes)', values: [1, 3, 9, 5, 4] },
          { id: 'sorted', name: 'Sorted Sequence', values: [10, 20, 30, 40,] },
          { id: 'palindrome', name: 'Palindrome', values: [3, 7, 12, 7, 3] },
          { id: 'single', name: 'Single Node', values: [42] },
          { id: 'empty', name: 'Empty List', values: [] }
        ];

    function stateFromPreset(preset) {
      return isArray
        ? new domain.ArrayListState(preset.values, preset.capacity ?? 6)
        : Object.freeze(preset.values.map(n => new domain.ListNode(n)));
    }

    const plugin = {
      descriptor: domain.descriptor,
      layoutEngine: domain.layout,
      sceneCompiler: domain.sceneCompiler,
      initialViewOpts: {},
      viewOptionDefs: [],
      buildInitial() {
        const state = stateFromPreset(PRESETS[0]);
        const text = isArray
          ? 'Visualization only: a sample ArrayList is displayed.'
          : 'Visualization only: a sample list has been created for practice.';
        return { state, snapshots: show(state, text, true) };
      },
      undo: {
        instant: true,
        buildSnapshots: restored => show(restored, 'Undo successful.', false)
      },
      getStats(state) {
        const arr = values(state);
        if (isArray) return {
          metaText: `Size: ${arr.length} | Cap: ${state.capacity}`,
          rows: [
            { label: 'Elements', value: arr.length ? `[${arr.join(', ')}]` : 'empty' },
            { label: 'Size / Capacity', value: `${arr.length} / ${state.capacity}` },
            { label: 'Physical storage', value: `[${state.storage.join(', ')}]` }
          ]
        };
        const first = arr[0];
        const last = arr.at(-1);
        return {
          metaText: `Size: ${arr.length} | First: ${first ?? '-'} | Last: ${last ?? '-'}`,
          rows: [
            { label: 'Elements', value: arr.length ? `[${arr.join(', ')}]` : 'empty' },
            { label: 'Size', value: String(arr.length) },
            { label: 'p_first', value: first === undefined ? 'NULL' : String(first) },
            { label: 'p_last', value: last === undefined ? 'NULL' : String(last) }
          ]
        };
      },
      onRecordClick(item, engine, toolbar) {
        if (isArray) {
          toolbar.setInputs(item.v === '?' ? '' : String(item.v), String(item.i));
          engine.setStatus(`Selected cell [${item.i}] = ${item.v}`);
        } else {
          toolbar.setInputs(String(item.e), item.index == null ? '' : String(item.index));
          engine.setStatus(`Selected node ${item.e} at index ${item.index ?? '-'}`);
        }
      },
      createToolbar({ engine, getState }) {
        let instant = false;
        let toolbar;

        function replace(state, text, log) {
          const prev = getState();
          engine.runOperation(show(state, text, true), {
            instant: true, nextState: state, recordHistory: prev !== state,
            prevStateForHistory: prev, logText: log
          });
        }

        function action(kind) {
          if (engine.isBusy()) return;
          const valInput = toolbar.refs.val.input;
          const idxInput = toolbar.refs.idx.input;
          const capInput = toolbar.refs.cap?.input;

          if (kind === 'new' || kind === 'random') {
            const capacity = isArray
              ? ui.parseIntInput(capInput, engine, {
                  min: 1, max: 30, allowNegative: false, duration: 600,
                  emptyMessage: 'Initial capacity must be a positive integer.',
                  invalidMessage: 'Initial capacity must be a positive integer.',
                  rangeMessage: 'Initial capacity must be between 1 and 30.'
                })
              : null;
            if (isArray && capacity === null) return;
            if (kind === 'new') {
              const next = isArray ? new domain.ArrayListState([], capacity) : domain.EMPTY_ITEMS;
              const text = isArray
                ? `Visualization only: a new empty ArrayList has been allocated with capacity ${capacity}.`
                : 'Visualization only: a new empty list has been initialized for practice.';
              replace(next, text, isArray ? `New(capacity=${capacity})` : 'New() -> empty list');
            } else {
              const next = random(capacity);
              const text = isArray
                ? 'Visualization only: a random sample ArrayList is displayed.'
                : 'Visualization only: a random sample list has been created for practice.';
              replace(next, text, `Build Random [${values(next).join(', ')}]${isArray ? ` (cap=${capacity})` : ''}`);
            }
            return;
          }

          const usesIndex = ['insert', 'get', 'set', 'delete'].includes(kind);
          const usesValue = ['append', 'prepend', 'insert', 'set'].includes(kind);
          const index = usesIndex
            ? ui.parseIndexInput(idxInput, engine, values(getState()).length, {
                allowEnd: kind === 'insert',
                emptyListMessage: isArray ? 'ArrayList is empty.' : 'List is empty.',
                duration: 600
              })
            : null;
          const value = usesValue
            ? ui.parseIntInput(valInput, engine, {
                min: -9999, max: 99999, duration: 600,
                emptyMessage: 'Please enter a valid integer value.',
                invalidMessage: 'Please enter a valid integer value.',
                rangeMessage: 'Value must be between -9999 and 99999.'
              })
            : null;
          if ((usesIndex && index === null) || (usesValue && value === null)) return;

          const prev = getState();
          const model = modelFor(prev);
          const recorder = new SnapshotRecorder(prev);
          let result;
          if (kind === 'append') result = model.append(value, recorder);
          else if (kind === 'prepend') result = isArray ? model.insert(0, value, recorder) : model.prepend(value, recorder);
          else if (kind === 'insert') result = model.insert(index, value, recorder);
          else if (kind === 'set') result = model.set(index, value, recorder);
          else if (kind === 'get') result = model.get(index, recorder);
          else if (kind === 'delete') result = model.deleteAt(index, recorder);
          else result = model.clear(recorder);
          const next = isArray ? model.state : model.items;
          const log = kind === 'clear' ? 'Clear()'
            : kind === 'get' || kind === 'delete' ? `${kind === 'get' ? 'Get' : 'Delete'}(${index}) -> ${result}`
            : kind === 'append' || kind === 'prepend' ? `${kind === 'append' ? 'Append' : 'Prepend'}(${value})`
            : `${kind === 'insert' ? 'Insert' : 'Set'}(${index}, ${value})`;
          engine.runOperation(wrap(recorder), {
            instant, nextState: next,
            clearInputsOnSuccess: kind !== 'get' && kind !== 'clear',
            recordHistory: kind !== 'get' && next !== prev && (kind !== 'clear' || values(prev).length > 0),
            prevStateForHistory: prev, logText: log
          });
        }

        const whenEmpty = ({ domainState }) => !domainState || values(domainState).length === 0;
        const emptyHint = isArray ? 'Disabled: the ArrayList is empty.' : 'Disabled: the list is empty.';
        const clearHint = isArray ? 'Disabled: the ArrayList is already empty.' : 'Disabled: the list is already empty.';
        const btn = (label, color, title, kind, isDisabled, disabledTitle) => ({
          type: 'button', label, color, title, onClick: () => action(kind), isDisabled, disabledTitle
        });
        toolbar = ui.createToolbarFromSchema([
          {
            type: 'input', preset: 'intValue', ref: 'val', id: `${prefix}-value`,
            title: 'Integer value (-9999..99999). Enter = Append.', onEnter: () => action('append')
          },
          {
            type: 'input', preset: 'index', ref: 'idx', id: `${prefix}-index`,
            onEnter: () => action(toolbar.refs.val.input.value.trim() ? 'insert' : 'get')
          },
          isArray && {
            type: 'input', preset: 'capacity', ref: 'cap', id: `${prefix}-capacity`,
            title: 'Initial array capacity (1..30) used by New / Build Random. Enter = New.',
            defaultValue: '6', clearable: false,
            onEnter: () => action('new')
          },
          btn('Append', 'emerald', 'Append the value at the end of the list', 'append'),
          btn('Prepend', 'emerald', 'Insert the value at the beginning of the list', 'prepend'),
          btn('Insert', 'sky', 'Insert the value at the selected index', 'insert'),
          btn('Get', 'violet', 'Get the value at the selected index', 'get', whenEmpty, emptyHint),
          btn('Set', 'sky', 'Replace the value at the selected index', 'set', whenEmpty, emptyHint),
          btn('Delete', 'rose', 'Delete the element at the selected index', 'delete', whenEmpty, emptyHint),
          {
            type: 'preset',
            ref: 'preset',
            id: `${prefix}-preset-select`,
            presets: PRESETS,
            title: 'Load a preset configuration.',
            onSelect: preset => {
              if (engine.isBusy()) return false;
              const next = stateFromPreset(preset);
              if (isArray && toolbar.refs.cap?.input) toolbar.refs.cap.input.value = String(next.capacity);
              replace(next, `Loaded preset "${preset.name}".`, `Preset: ${preset.name}`);
            }
          },
          btn('New', 'amber', 'Create a new empty list', 'new'),
          btn('Clear', 'slate', isArray ? 'Reset size while retaining array and capacity' : 'Free all nodes and clear the list', 'clear', whenEmpty, clearHint),
          btn('Build Random', 'amber', 'Build a random sample list', 'random'),
          { type: 'instant', onChange: checked => { instant = checked; } },
          { type: 'divider' },
          { type: 'undo', plugin, title: 'Undo the last modification (Ctrl+Z)' }
        ], { engine, getState, plugin });

        return {
          element: toolbar.element,
          clearInputs: toolbar.clearInputs,
          setInputs(value, index) {
            toolbar.refs.val.input.value = value;
            toolbar.refs.idx.input.value = index;
          },
          update: toolbar.update
        };
      }
    };
    return plugin;
  };
})(globalThis);
