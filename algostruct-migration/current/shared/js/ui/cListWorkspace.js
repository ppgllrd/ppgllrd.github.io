(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;

  ui.createCListWorkspace = function createCListWorkspace(domain, isArray) {
    const { SnapshotRecorder, VISUAL } = domain;
    const values = state => isArray ? state.values : state.map(item => item.val);

    function modelFor(state) {
      const model = isArray ? new domain.ArrayListModel() : new domain.LinkedList();
      if (isArray) model.state = state;
      else model.items = state;
      return model;
    }

    function wrap(recorder) {
      return recorder.snapshots.map(scene => ({
        state: isArray ? scene.statsState : scene.statsItems,
        meta: scene, text: scene.text, pause: scene.pause ? 0.72 : 0,
        visualOnly: scene.visualOnly, keepStatus: scene.keepStatus
      }));
    }

    function show(state, text, visualOnly) {
      const model = modelFor(state);
      const recorder = new SnapshotRecorder(state);
      if (isArray) {
        recorder.emit(text, [...state.values], state.capacity, {
          size: state.values.length, storage: state.storage, statsState: state, visualOnly
        });
      } else {
        recorder.emit(text, model.buildBaseNodes(), { statsItems: state, preserveLinks: true, visualOnly });
      }
      return wrap(recorder);
    }

    function random(capacity) {
      const size = isArray
        ? Math.max(1, Math.floor(Math.random() * Math.max(1, Math.floor((2 * capacity) / 3))) + 1)
        : Math.floor(Math.random() * VISUAL.random.sizeRange) + VISUAL.random.minSize;
      const vals = [];
      while (vals.length < size) {
        const n = Math.floor(Math.random() * VISUAL.random.valueRange) + VISUAL.random.minValue;
        if (!vals.includes(n) || (isArray && capacity > 9)) vals.push(n);
      }
      if (Math.random() < VISUAL.random.sortedProbability) vals.sort((a, b) => a - b);
      return isArray
        ? new domain.ArrayListState(vals, capacity)
        : Object.freeze(vals.map(n => new domain.ListNode(n)));
    }

    function undo(engine) {
      if (engine.isBusy()) return;
      const state = engine.restoreHistory();
      if (state === undefined) return;
      engine.runOperation(show(state, 'Undo successful.', false), {
        nextState: state, instant: true, logText: 'Undo'
      });
    }

    return {
      descriptor: domain.descriptor,
      layoutEngine: domain.layout,
      sceneCompiler: domain.sceneCompiler,
      themes: domain.themes,
      initialViewOpts: {},
      viewOptionDefs: [],
      buildInitial() {
        const state = random(6);
        const text = isArray
          ? 'Visualization only: a random sample ArrayList is displayed.'
          : 'Visualization only: a random sample list has been created for practice.';
        return { state, snapshots: show(state, text, true) };
      },
      onUndo: undo,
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
        const prefix = isArray ? 'carraylist' : 'clinkedlist';
        const val = ui.createLabeledInput({
          id: `${prefix}-value`, label: 'Value', placeholder: '#',
          title: 'Integer value (-9999..99999). Press Enter to append.', onEnter: () => action('append')
        });
        const idx = ui.createLabeledInput({
          id: `${prefix}-index`, label: 'Index', placeholder: 'i', title: '0-based index',
          onEnter: () => action(val.input.value.trim() ? 'insert' : 'get')
        });
        const cap = isArray ? ui.createLabeledInput({
          id: `${prefix}-capacity`, label: 'Initial cap', title: 'Initial backing array capacity (1..30)',
          onEnter: () => action('new')
        }) : null;
        if (cap) cap.input.value = '6';

        function fail(input, message) {
          ui.flashInputError(input, 600);
          engine.setStatus(message);
          return null;
        }
        function parseValue() {
          const raw = val.input.value.trim();
          if (!raw || !/^-?\d+$/.test(raw)) return fail(val.input, 'Please enter a valid integer value.');
          const n = parseInt(raw, 10);
          if (n < -9999 || n > 99999) return fail(val.input, 'Value must be between -9999 and 99999.');
          return n;
        }
        function parseIndex(allowEnd) {
          const size = values(getState()).length;
          const max = allowEnd ? size : size - 1;
          const raw = idx.input.value.trim();
          if (!allowEnd && size === 0) return fail(idx.input, isArray ? 'ArrayList is empty.' : 'List is empty.');
          if (!raw || !/^-?\d+$/.test(raw)) return fail(idx.input, `Please enter a valid index (0..${max}).`);
          const n = parseInt(raw, 10);
          if (n < 0 || n > max) return fail(idx.input, `Index out of bounds (expected 0..${max}).`);
          return n;
        }
        function parseCapacity() {
          const raw = cap.input.value.trim();
          if (!raw || !/^\d+$/.test(raw)) return fail(cap.input, 'Initial capacity must be a positive integer.');
          const n = parseInt(raw, 10);
          if (n < 1 || n > 30) return fail(cap.input, 'Initial capacity must be between 1 and 30.');
          return n;
        }
        function replace(state, text, log) {
          const prev = getState();
          engine.runOperation(show(state, text, true), {
            instant: true, nextState: state, recordHistory: prev !== state,
            prevStateForHistory: prev, logText: log
          });
        }
        function action(kind) {
          if (engine.isBusy()) return;
          if (kind === 'new' || kind === 'random') {
            const capacity = isArray ? parseCapacity() : null;
            if (isArray && capacity === null) return;
            if (kind === 'new') {
              const next = isArray ? new domain.ArrayListState([], capacity) : domain.EMPTY_ITEMS;
              const text = isArray
                ? `Visualization only: a new empty ArrayList has been allocated with capacity ${capacity}.`
                : 'Visualization only: a new empty list has been initialized for practice.';
              replace(next, text, isArray ? `New(capacity=${capacity})` : 'New() -> empty list');
            } else {
              const next = random(capacity);
              const text = isArray ? 'Visualization only: a random sample ArrayList is displayed.' : 'Visualization only: a random sample list has been created for practice.';
              replace(next, text, `Build Random [${values(next).join(', ')}]${isArray ? ` (cap=${capacity})` : ''}`);
            }
            return;
          }
          const usesIndex = ['insert', 'get', 'set', 'delete'].includes(kind);
          const usesValue = ['append', 'prepend', 'insert', 'set'].includes(kind);
          const index = usesIndex ? parseIndex(kind === 'insert') : null;
          const value = usesValue ? parseValue() : null;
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
          if (kind !== 'get' && kind !== 'clear') val.input.value = idx.input.value = '';
          const log = kind === 'clear' ? 'Clear()'
            : kind === 'get' || kind === 'delete' ? `${kind === 'get' ? 'Get' : 'Delete'}(${index}) -> ${result}`
            : kind === 'append' || kind === 'prepend' ? `${kind === 'append' ? 'Append' : 'Prepend'}(${value})`
            : `${kind === 'insert' ? 'Insert' : 'Set'}(${index}, ${value})`;
          engine.runOperation(wrap(recorder), {
            instant, nextState: next, recordHistory: kind !== 'get' && next !== prev && (kind !== 'clear' || values(prev).length > 0),
            prevStateForHistory: prev, logText: log
          });
        }
        const button = (label, color, title, kind) => ui.createBtn({ label, color, title, onClick: () => action(kind) });
        const buttons = [
          button('Append', 'emerald', 'Append the value at the end of the list', 'append'),
          button('Prepend', 'emerald', 'Insert the value at the beginning of the list', 'prepend'),
          button('Insert', 'sky', 'Insert the value at the selected index', 'insert'),
          button('Get', 'violet', 'Get the value at the selected index', 'get'),
          button('Set', 'sky', 'Replace the value at the selected index', 'set'),
          button('Delete', 'rose', 'Delete the element at the selected index', 'delete'),
          button('New', 'amber', 'Create a new empty list', 'new'),
          button('Clear', 'slate', isArray ? 'Reset size while retaining array and capacity' : 'Free all nodes and clear the list', 'clear'),
          button('Build Random', 'amber', 'Build a random sample list', 'random')
        ];
        const toggle = ui.createInstantToggle({ onChange: checked => { instant = checked; } });
        const undoBtn = ui.createBtn({ label: 'Undo', color: 'violet', title: 'Undo the last modification (Ctrl+Z)', onClick: () => undo(engine) });
        return {
          element: ui.el('div', { className: 'toolbar-row' }, [
            val.wrapper, idx.wrapper, cap?.wrapper, ...buttons, toggle.wrapper, ui.createDivider(), undoBtn
          ]),
          setInputs(value, index) { val.input.value = value; idx.input.value = index; },
          update({ isBusy, canUndo }) {
            for (const b of buttons) b.disabled = isBusy;
            undoBtn.disabled = isBusy || !canUndo;
          }
        };
      }
    };
  };
})(globalThis);
