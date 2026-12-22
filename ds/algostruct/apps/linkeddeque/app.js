(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const port = core.linkedJavaPort;
  const domain = AlgoStruct.domains.linkeddeque;

  const idle = (state, text, isTransition = false) =>
    port.idle(domain, domain.LinkedDequeModel, state, text, isTransition);

  const random = (rng = Math.random) =>
    port.randomState(domain.DequeItem, domain.LinkedDequeState, false, rng);

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample [2, 7, 9, 8, 6]', values: [2, 7, 9, 8, 6] },
    { id: 'palindrome', name: 'Palindrome [3, 7, 9, 7, 3]', values: [3, 7, 9, 7, 3] },
    { id: 'ascending', name: 'Ascending [10, 20, 30, 40]', values: [10, 20, 30, 40] },
    { id: 'empty', name: 'Empty Deque', values: [] }
  ]);

  function stateFromPreset(preset) {
    const vals = preset?.values || [];
    if (!vals.length) return domain.EMPTY_STATE;
    return new domain.LinkedDequeState(vals.map(v => new domain.DequeItem(v)));
  }

  const plugin = {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const state = stateFromPreset(PRESETS[0]);
      return { state, snapshots: idle(state, 'Visualization only: a sample LinkedDeque is displayed.', true) };
    },
    undo: {
      instant: true,
      buildSnapshots: restored => idle(restored, 'Undo successful.')
    },
    getStats(state) {
      const values = domain.DequeUtils.toArray(state);
      const first = domain.DequeUtils.getFirst(state);
      const last = domain.DequeUtils.getLast(state);
      return {
        metaText: `Size: ${values.length} | First: ${first !== null ? first : '-'} | Last: ${last !== null ? last : '-'}`,
        rows: [
          { label: 'Elements (first → last)', value: values.length ? values.join(' ⇄ ') : 'empty' },
          { label: 'Size', value: String(values.length) },
          { label: 'First', value: first !== null ? String(first) : 'null' },
          { label: 'Last', value: last !== null ? String(last) : 'null' }
        ]
      };
    },
    onRecordClick(node, engine, toolbar) {
      if (!node) return;
      toolbar.setValue(String(node.e));
      engine.setStatus(`Selected node (element ${node.e})`);
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar;

      function run(method, args, log, clearInputsOnSuccess = false) {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = new domain.LinkedDequeModel();
        model.state = previous;
        const recorder = new domain.SnapshotRecorder(previous);
        const result = model[method](...args, recorder);
        engine.runOperation(port.snapshots(recorder), {
          instant,
          clearInputsOnSuccess,
          recordHistory: model.state !== previous,
          prevStateForHistory: previous,
          nextState: model.state,
          logText: typeof log === 'function' ? log(result) : log
        });
      }

      function valueOperation(method) {
        if (engine.isBusy()) return;
        const n = ui.parseIntInput(toolbar.refs.value.input, engine, {
          duration: 600,
          emptyMessage: 'Please enter an element integer.',
          invalidMessage: 'Please enter an element integer.'
        });
        if (n === null) return;
        const label = method[0].toUpperCase() + method.slice(1);
        run(method, [n], `${label} ${n}`, true);
      }

      function replace(state, text, log, isTransition = false) {
        if (engine.isBusy()) return;
        const previous = getState();
        engine.runOperation(idle(state, text, isTransition), {
          instant: true,
          recordHistory: previous !== state,
          prevStateForHistory: previous,
          nextState: state,
          logText: log
        });
      }

      const whenEmpty = ({ domainState }) => !domainState?.items?.length;
      const emptyHint = 'Disabled: the deque is empty.';
      const clearHint = 'Disabled: the deque is already empty.';
      const btn = (label, color, title, onClick, isDisabled, disabledTitle) => ({
        type: 'button', label, color, title, onClick, isDisabled, disabledTitle
      });

      toolbar = ui.createToolbarFromSchema([
        {
          type: 'input',
          preset: 'intValue',
          ref: 'value',
          id: 'deque-value',
          title: 'Integer value (-9999..99999). Enter = Append.',
          onEnter: () => valueOperation('append')
        },
        btn('Prepend', 'emerald', 'Prepend the element at the front (first) of the deque in O(1)', () => valueOperation('prepend')),
        btn('Append', 'teal', 'Append the element at the rear (last) of the deque in O(1)', () => valueOperation('append')),
        btn('First', 'sky', 'Get the first element without removing it in O(1)', () => run('first', [], n => `First -> ${n}`), whenEmpty, emptyHint),
        btn('Last', 'cyan', 'Get the last element without removing it in O(1)', () => run('last', [], n => `Last -> ${n}`), whenEmpty, emptyHint),
        btn('Del First', 'rose', 'Delete the first element in O(1)', () => run('deleteFirst', [], n => `DeleteFirst -> ${n}`, true), whenEmpty, emptyHint),
        btn('Del Last', 'orange', 'Delete the last element in O(1)', () => run('deleteLast', [], n => `DeleteLast -> ${n}`, true), whenEmpty, emptyHint),
        { type: 'divider' },
        {
          type: 'preset',
          ref: 'preset',
          id: 'linkeddeque-preset-select',
          presets: PRESETS,
          onSelect: preset =>
            replace(
              stateFromPreset(preset),
              `Loaded preset "${preset.name}".`,
              `Preset "${preset.name}"`,
              true
            )
        },
        btn('Empty', 'amber', 'Create a new empty deque', () => replace(domain.EMPTY_STATE, 'A new empty deque object is represented with first = null, last = null, and size = 0.', 'Empty deque')),
        btn('Clear', 'slate', 'Clear the deque in O(1)', () => run('clear', [], getState().items.length ? 'Clear deque' : null), whenEmpty, clearHint),
        btn('Build Random', 'amber', 'Build a random sample deque', () => {
          if (engine.isBusy()) return;
          const state = random();
          replace(state, 'Visualization only: a random LinkedDeque is displayed.', `Build random [${domain.DequeUtils.toArray(state).join(', ')}]`, true);
        }),
        { type: 'instant', onChange: checked => { instant = checked; } },
        { type: 'divider' },
        { type: 'undo', plugin, title: 'Undo the last modification (Ctrl+Z)' }
      ], { engine, getState, plugin });

      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        setValue(valStr) {
          toolbar.refs.value.input.value = String(valStr);
        },
        update: toolbar.update
      };
    }
  };

  AlgoStruct.registerApp('linkeddeque', plugin);
})(globalThis);
