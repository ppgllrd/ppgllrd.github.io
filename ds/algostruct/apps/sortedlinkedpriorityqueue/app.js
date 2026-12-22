(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.sortedlinkedpriorityqueue;
  const port = core.linkedJavaPort;

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample [2, 8]', values: [2, 8] },
    { id: 'linear', name: 'Priorities [1, 3, 5, 7, 9]', values: [1, 3, 5, 7, 9] },
    { id: 'duplicates', name: 'With Ties [4, 4, 12, 12, 20]', values: [4, 4, 12, 12, 20] },
    { id: 'empty', name: 'Empty Queue', values: [] }
  ]);

  function stateFromPreset(preset) {
    const vals = [...(preset?.values || [])].sort((a, b) => a - b);
    if (!vals.length) return domain.EMPTY_STATE;
    return new domain.SortedLinkedPriorityQueueState(vals.map(v => new domain.QueueItem(v)));
  }

  function randomState(rng = Math.random) {
    const count = 2 + Math.floor(rng() * 4);
    const values = core.pickUniqueInts(count, 1, 9, rng).sort((a, b) => a - b);
    return new domain.SortedLinkedPriorityQueueState(values.map(v => new domain.QueueItem(v)));
  }

  function idle(state, text, isTransition = false) {
    return port.idle(domain, domain.SortedLinkedPriorityQueueModel, state, text, isTransition);
  }

  AlgoStruct.registerApp('sortedlinkedpriorityqueue', {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const state = stateFromPreset(PRESETS[0]);
      return {
        state,
        snapshots: idle(state, 'Visualization only: a sample SortedLinkedPriorityQueue is displayed.', true)
      };
    },
    undo: {
      instant: true,
      buildSnapshots: restored => idle(restored, 'Undo successful.')
    },
    getStats(state) {
      const values = domain.QueueUtils.toArray(state);
      const first = domain.QueueUtils.getFirst(state);
      const last = domain.QueueUtils.getLast(state);
      return {
        metaText: `Size: ${values.length} | First: ${first !== null ? first : '-'} | Last: ${last !== null ? last : '-'}`,
        rows: [
          { label: 'Queue (first → last)', value: values.length ? values.join(' → ') : 'empty' },
          { label: 'First', value: first !== null ? String(first) : 'null' },
          { label: 'Last', value: last !== null ? String(last) : 'null' },
          { label: 'Size', value: String(values.length) }
        ]
      };
    },
    onRecordClick(node, engine, toolbar) {
      if (!node) return;
      toolbar.setNode(node);
      engine.setStatus(`Selected node (element ${node.e})`);
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar;

      function run(method, args, log, clearInputsOnSuccess = false) {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = new domain.SortedLinkedPriorityQueueModel();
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

      function handleEnqueue() {
        if (engine.isBusy()) return;
        const n = ui.parseIntInput(toolbar.refs.value.input, engine, {
          duration: 600,
          emptyMessage: 'Please enter an element integer.',
          invalidMessage: 'Please enter an element integer.'
        });
        if (n === null) return;
        run('enqueue', [n], `Enqueue(${n})`, true);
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
      const emptyHint = 'Disabled: the priority queue is empty.';
      const clearHint = 'Disabled: the priority queue is already empty.';
      const btn = (label, color, title, onClick, isDisabled, disabledTitle) => ({
        type: 'button', label, color, title, onClick, isDisabled, disabledTitle
      });

      toolbar = ui.createToolbarFromSchema([
        {
          type: 'input',
          preset: 'intValue',
          ref: 'value',
          id: 'slpq-value',
          title: 'Integer value (-9999..99999). Enter = Enqueue.',
          onEnter: handleEnqueue
        },
        btn('Enqueue', 'emerald', 'Traverse with previous and current to insert in ascending order', handleEnqueue),
        btn(
          'Dequeue',
          'rose',
          'Remove the first element in O(1) without returning a value',
          () => {
            const hadItems = (getState()?.items?.length ?? 0) > 0;
            run('dequeue', [], () => (hadItems ? 'Dequeue()' : 'Dequeue() (empty)'), true);
          },
          whenEmpty,
          emptyHint
        ),
        btn(
          'First',
          'violet',
          'Return the first (highest-priority) element without removing it in O(1)',
          () => run('first', [], n => (n !== null ? `First() -> ${n}` : 'First() -> empty')),
          whenEmpty,
          emptyHint
        ),
        { type: 'divider' },
        {
          type: 'preset',
          ref: 'preset',
          id: 'slpq-preset-select',
          presets: PRESETS,
          onSelect: preset =>
            replace(
              stateFromPreset(preset),
              `Loaded preset "${preset.name}".`,
              `Preset "${preset.name}"`,
              true
            )
        },
        btn(
          'Empty',
          'amber',
          'Create a new empty SortedLinkedPriorityQueue',
          () => replace(domain.EMPTY_STATE, 'A new empty priority queue is represented with first = null and size = 0.', 'Empty queue')
        ),
        btn(
          'Clear',
          'slate',
          'Clear the priority queue in O(1)',
          () => run('clear', [], getState().items.length ? 'Clear()' : null),
          whenEmpty,
          clearHint
        ),
        btn('Build Random', 'amber', 'Build a random sorted sample priority queue', () => {
          if (engine.isBusy()) return;
          const state = randomState();
          replace(
            state,
            'Visualization only: a random SortedLinkedPriorityQueue is displayed.',
            `Build Random [${domain.QueueUtils.toArray(state).join(', ')}]`,
            true
          );
        }),
        { type: 'instant', onChange: checked => { instant = checked; } },
        { type: 'divider' },
        { type: 'undo', appId: 'sortedlinkedpriorityqueue', title: 'Undo the last modification (Ctrl+Z)' }
      ], { engine, getState });

      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        setValue(text) { toolbar.refs.value.input.value = text; },
        setNode(node) { toolbar.refs.value.input.value = String(node.e); },
        update: toolbar.update
      };
    }
  });
})(globalThis);
