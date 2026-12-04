(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.taskscheduler;
  const { TaskNode, SchedulerState, SchedulerModel, SnapshotRecorder, SchedulerUtils, EMPTY_STATE } = domain;

  function snapshots(recorder) {
    return recorder.snapshots.map(scene => ({
      state: scene.statsState, meta: scene, text: scene.text,
      pause: scene.pause ? 0.68 : 0, visualOnly: scene.visualOnly, keepStatus: scene.keepStatus
    }));
  }

  function showState(state, text, visualOnly = false) {
    const model = new SchedulerModel();
    model.state = state;
    const recorder = new SnapshotRecorder(state);
    recorder.emit(text, model.buildNodes(), {
      lastUid: state.items.at(-1)?.uid ?? null, statsState: state, visualOnly
    });
    return snapshots(recorder);
  }

  function undo(engine) {
    if (engine.isBusy()) return;
    const state = engine.restoreHistory();
    if (state === undefined) return;
    engine.runOperation(showState(state, 'Undo successful.'), {
      nextState: state, instant: true, logText: 'Undo'
    });
  }

  AlgoStruct.registerApp('taskscheduler', {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    themes: domain.themes,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const state = new SchedulerState([
        new TaskNode(1, 'cmd', 2), new TaskNode(2, 'excel', 1), new TaskNode(3, 'twitter', 3)
      ]);
      return { state, snapshots: showState(state, 'Visualization only: initial WRR scheduler.', true) };
    },
    onUndo: undo,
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
      const id = ui.createLabeledInput({ id: 'scheduler-id', label: 'ID', placeholder: '1', title: 'Non-negative task ID', onEnter: enqueue });
      const name = ui.createLabeledInput({ id: 'scheduler-name', label: 'Name', placeholder: 'cmd', title: 'Task name (up to 20 characters)', maxLength: 20, onEnter: enqueue });
      const quantum = ui.createLabeledInput({ id: 'scheduler-quantum', label: 'Quantum', placeholder: '2', title: 'Positive quantum', onEnter: enqueue });
      id.input.type = quantum.input.type = 'number';
      id.input.min = '0';
      quantum.input.min = '1';

      function run(method, args = [], logText = null, recordHistory = true) {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = new SchedulerModel();
        model.state = previous;
        const recorder = new SnapshotRecorder(previous);
        const result = model[method](...args, recorder);
        const message = typeof logText === 'function' ? logText(result) : logText;
        engine.runOperation(snapshots(recorder), {
          instant, nextState: model.state, recordHistory: recordHistory && previous !== model.state,
          prevStateForHistory: previous, logText: message
        });
      }

      function enqueue() {
        if (engine.isBusy()) return;
        const taskId = parseInt(id.input.value, 10);
        const taskName = name.input.value.trim();
        const q = parseInt(quantum.input.value, 10);
        let valid = true;
        if (Number.isNaN(taskId) || taskId < 0) { ui.flashInputError(id.input, 600); valid = false; }
        if (!taskName || taskName.length > 20) { ui.flashInputError(name.input, 600); valid = false; }
        if (Number.isNaN(q) || q <= 0) { ui.flashInputError(quantum.input, 600); valid = false; }
        if (!valid) {
          engine.setStatus('Please enter a valid ID (>= 0), Name, and Quantum (>= 1).');
          return;
        }
        id.input.value = name.input.value = quantum.input.value = '';
        run('enqueue', [taskId, taskName, q], `Enqueue #${taskId} "${taskName}" (q=${q})`);
      }

      function replaceState(state, text, logText, visualOnly = false) {
        if (engine.isBusy()) return;
        const previous = getState();
        engine.runOperation(showState(state, text, visualOnly), {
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

      const button = (label, color, title, action) => ui.createBtn({ label, color, title, onClick: action });
      const buttons = [
        button('Enqueue', 'emerald', 'Insert a copied task at the end in O(1)', enqueue),
        button('First', 'violet', 'Return an independent copy of the first task in O(1)', () => run('first', [], t => t ? `First -> #${t.id} "${t.name}" (q=${t.quantum})` : null, false)),
        button('Dequeue', 'rose', 'Remove the first node in O(1)', () => run('dequeue', [], t => t ? `Dequeue (#${t.id} "${t.name}")` : null)),
        button('Size', 'violet', 'Traverse the circular list to count nodes in O(n)', () => run('size', [], n => `Size -> ${n}`, false)),
        button('Print', 'sky', 'Traverse and print every task in O(n)', () => run('printScheduler', [], out => `Print -> [${out.join(', ')}]`, false)),
        button('Run first', 'sky', 'Simulate one WRR turn by rotating p_last in O(1)', () => run('runFirst', [], t => t ? `Run first (#${t.id} "${t.name}", q=${t.quantum})` : null)),
        button('New', 'amber', 'Create a new empty scheduler', () => replaceState(EMPTY_STATE, 'A new empty scheduler is represented by a NULL p_last pointer.', 'New empty scheduler')),
        button('Clear', 'slate', 'Free every node from the scheduler', () => run('clear', [], getState().items.length ? 'Clear scheduler' : null)),
        button('Build random', 'amber', 'Build a random scheduler', random)
      ];
      const toggle = ui.createInstantToggle({ onChange: checked => { instant = checked; } });
      const undoBtn = button('Undo', 'violet', 'Undo the last modification (Ctrl+Z)', () => undo(engine));
      return {
        element: ui.el('div', { className: 'toolbar-row' }, [
          id.wrapper, name.wrapper, quantum.wrapper, ...buttons, toggle.wrapper, ui.createDivider(), undoBtn
        ]),
        setTask(task) {
          id.input.value = String(task.id);
          name.input.value = task.name;
          quantum.input.value = String(task.quantum);
        },
        update({ isBusy, canUndo }) {
          for (const b of buttons) b.disabled = isBusy;
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
