(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.taskscheduler;
  const { TaskNode, SchedulerState, SchedulerModel, SnapshotRecorder, SchedulerUtils, EMPTY_STATE } = domain;

  function snapshots(recorder) {
    return AlgoStruct.core.TraceRecorder.fromMetaSnapshots(recorder.snapshots, {
      getState: scene => scene.statsState,
      defaultPauseSec: 0.68
    });
  }

  function showState(state, text, isTransition = false) {
    const model = new SchedulerModel();
    model.state = state;
    const recorder = new SnapshotRecorder(state);
    recorder.emit(text, model.buildNodes(), {
      lastUid: state.items.at(-1)?.uid ?? null,
      statsState: state,
      kind: isTransition ? 'transition' : 'step',
      status: isTransition ? 'clear' : 'update'
    });
    return snapshots(recorder);
  }

  const PRESETS = Object.freeze([
    {
      id: 'sample',
      name: 'Sample WRR (3 tasks)',
      tasks: [[1, 'cmd', 2], [2, 'excel', 1], [3, 'twitter', 3]]
    },
    {
      id: 'balanced',
      name: 'Equal Quanta (4 tasks)',
      tasks: [[1, 'shell', 2], [2, 'editor', 2], [3, 'build', 2], [4, 'sync', 2]]
    },
    {
      id: 'heavy',
      name: 'Heavy Batch (q=1..5)',
      tasks: [[10, 'backup', 5], [11, 'ping', 1], [12, 'gcc', 3]]
    },
    {
      id: 'single',
      name: 'Single Task',
      tasks: [[1, 'daemon', 4]]
    },
    {
      id: 'empty',
      name: 'Empty Scheduler',
      tasks: []
    }
  ]);

  function stateFromPreset(preset) {
    if (!preset?.tasks?.length) return EMPTY_STATE;
    return new SchedulerState(preset.tasks.map(([id, name, q]) => new TaskNode(id, name, q)));
  }

  AlgoStruct.registerApp('taskscheduler', {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const state = stateFromPreset(PRESETS[0]);
      return { state, snapshots: showState(state, 'Visualization only: initial WRR scheduler.', true) };
    },
    undo: {
      instant: true,
      buildSnapshots: restored => showState(restored, 'Undo successful.')
    },
    getStats(state) {
      const first = SchedulerUtils.getFirst(state);
      const last = SchedulerUtils.getLast(state);
      const task = t => t ? `#${t.id} "${t.name}" (q=${t.quantum})` : 'NULL';
      const arr = SchedulerUtils.toArray(state);
      return {
        metaText: `Tasks: ${SchedulerUtils.getSize(state)} | First: ${first ? `#${first.id} ${first.name}` : '-'}`,
        rows: [
          { label: 'Scheduler', value: arr.length ? `${arr.join(' → ')} ↺` : 'empty' },
          { label: 'Tasks', value: String(SchedulerUtils.getSize(state)) },
          { label: 'First', value: task(first) },
          { label: 'Last', value: task(last) },
          { label: 'Total Quantum', value: String(SchedulerUtils.getTotalQuantum(state)) }
        ]
      };
    },
    onRecordClick(node, engine, toolbar) {
      toolbar.setTask(node);
      engine.setStatus(`Selected task #${node.id} "${node.name}" (quantum ${node.quantum})`);
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar;

      function run(method, args = [], logText = null, recordHistory = true, clearInputsOnSuccess = false) {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = new SchedulerModel();
        model.state = previous;
        const recorder = new SnapshotRecorder(previous);
        const result = model[method](...args, recorder);
        const message = typeof logText === 'function' ? logText(result) : logText;
        engine.runOperation(snapshots(recorder), {
          instant,
          clearInputsOnSuccess,
          nextState: model.state,
          recordHistory: recordHistory && previous !== model.state,
          prevStateForHistory: previous,
          logText: message
        });
      }

      function enqueue() {
        if (engine.isBusy()) return;
        const idInput = toolbar.refs.id.input;
        const nameInput = toolbar.refs.name.input;
        const qInput = toolbar.refs.quantum.input;
        const taskId = ui.parseIntInput(idInput, engine, { min: 0, allowNegative: false, duration: 600, label: 'task ID (>= 0)' });
        const taskName = ui.parseShortStringInput(nameInput, engine, { maxLength: 20, duration: 600, label: 'task name' });
        const q = ui.parseIntInput(qInput, engine, { min: 1, allowNegative: false, duration: 600, label: 'quantum (>= 1)' });
        if (taskId === null || taskName === null || q === null) {
          engine.setStatus('Please enter a valid ID (>= 0), Name, and Quantum (>= 1).');
          return;
        }
        run('enqueue', [taskId, taskName, q], `Enqueue #${taskId} "${taskName}" (q=${q})`, true, true);
      }

      function replaceState(state, text, logText, isTransition = false) {
        if (engine.isBusy()) return;
        const previous = getState();
        engine.runOperation(showState(state, text, isTransition), {
          instant: true, nextState: state, recordHistory: previous !== state,
          prevStateForHistory: previous, logText
        });
      }

      function random() {
        if (engine.isBusy()) return;
        const pool = ['cmd', 'excel', 'twitter', 'gcc', 'chrome', 'backup', 'python'];
        const count = 1 + Math.floor(Math.random() * 4);
        const chosen = [...pool].sort(() => Math.random() - 0.5).slice(0, count);
        const items = chosen.map((n, i) => new TaskNode(i + 1, n, 1 + Math.floor(Math.random() * 4)));
        replaceState(new SchedulerState(items), 'Visualization only: a random scheduler is displayed.',
          `Build random [${items.map(t => `#${t.id}:${t.name}(${t.quantum})`).join(', ')}]`, true);
      }

      const whenEmpty = ({ domainState }) => SchedulerUtils.getSize(domainState) === 0;
      const emptyHint = 'Disabled: the scheduler is empty.';
      const btn = (label, color, title, action, isDisabled, disabledTitle) => ({
        type: 'button', label, color, title, onClick: action, isDisabled, disabledTitle
      });
      toolbar = ui.createToolbarFromSchema([
        { type: 'input', preset: 'compactInt', ref: 'id', id: 'scheduler-id', label: 'ID', placeholder: '1', title: 'Non-negative integer task ID. Enter = Enqueue.', onEnter: enqueue },
        { type: 'input', preset: 'shortText', ref: 'name', id: 'scheduler-name', label: 'Name', placeholder: 'e.g. cmd', title: 'Task name (max 20 chars). Enter = Enqueue.', maxLength: 20, onEnter: enqueue },
        { type: 'input', preset: 'compactInt', ref: 'quantum', id: 'scheduler-quantum', label: 'Quantum', placeholder: '2', title: 'Positive integer quantum. Enter = Enqueue.', onEnter: enqueue },
        btn('Enqueue', 'emerald', 'Insert a copied task at the end in O(1)', enqueue),
        btn('First', 'violet', 'Return an independent copy of the first task in O(1)', () => run('first', [], t => t ? `First -> #${t.id} "${t.name}" (q=${t.quantum})` : null, false), whenEmpty, emptyHint),
        btn('Dequeue', 'rose', 'Remove the first node in O(1)', () => run('dequeue', [], t => t ? `Dequeue (#${t.id} "${t.name}")` : null), whenEmpty, emptyHint),
        btn('Size', 'violet', 'Traverse the circular list to count nodes in O(n)', () => run('size', [], n => `Size -> ${n}`, false)),
        btn('Print', 'sky', 'Traverse and print every task in O(n)', () => run('printScheduler', [], out => `Print -> [${out.join(', ')}]`, false), whenEmpty, emptyHint),
        btn('Run first', 'sky', 'Simulate one WRR turn by rotating p_last in O(1)', () => run('runFirst', [], t => t ? `Run first (#${t.id} "${t.name}", q=${t.quantum})` : null), whenEmpty, emptyHint),
        {
          type: 'preset',
          ref: 'preset',
          id: 'scheduler-preset-select',
          presets: PRESETS,
          onSelect: preset =>
            replaceState(
              stateFromPreset(preset),
              `Loaded preset "${preset.name}".`,
              `Preset "${preset.name}"`,
              true
            )
        },
        btn('New', 'amber', 'Create a new empty scheduler', () => replaceState(EMPTY_STATE, 'A new empty scheduler is represented by a NULL p_last pointer.', 'New empty scheduler')),
        btn('Clear', 'slate', 'Free every node from the scheduler', () => run('clear', [], getState().items.length ? 'Clear scheduler' : null), whenEmpty, 'Disabled: the scheduler is already empty.'),
        btn('Build random', 'amber', 'Build a random scheduler', random),
        { type: 'instant', onChange: checked => { instant = checked; } },
        { type: 'divider' },
        { type: 'undo', appId: 'taskscheduler', title: 'Undo the last modification (Ctrl+Z)' }
      ], { engine, getState });
      toolbar.refs.id.input.min = '0';
      toolbar.refs.quantum.input.min = '1';

      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        setTask(task) {
          toolbar.refs.id.input.value = String(task.id);
          toolbar.refs.name.input.value = task.name;
          toolbar.refs.quantum.input.value = String(task.quantum);
        },
        update: toolbar.update
      };
    }
  });
})(globalThis);
