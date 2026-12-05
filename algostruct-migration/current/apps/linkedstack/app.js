(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;
  const stack = AlgoStruct.domains.linkedstack;

  function snapshots(recorder) {
    return recorder.snapshots.map(scene => ({
      state: scene.statsState,
      meta: scene,
      text: scene.text,
      pause: scene.pause,
      visualOnly: scene.visualOnly,
      keepStatus: scene.keepStatus
    }));
  }

  function idle(state, text, visualOnly = false) {
    const model = new stack.LinkedStackModel();
    model.state = state;
    const recorder = new stack.SnapshotRecorder(state);
    recorder.emit(text, model.buildNodes(), {
      topId: state.items[0]?.id ?? null,
      size: state.items.length,
      statsState: state,
      visualOnly
    });
    return snapshots(recorder);
  }

  function randomState() {
    const count = 2 + Math.floor(Math.random() * 4);
    const values = [];
    while (values.length < count) {
      const value = 1 + Math.floor(Math.random() * 9);
      if (!values.includes(value)) values.push(value);
    }
    return new stack.LinkedStackState(values.map(value => new stack.StackItem(value)));
  }

  function undo(engine) {
    if (engine.isBusy()) return;
    const state = engine.restoreHistory();
    if (state === undefined) return;
    engine.runOperation(idle(state, 'Undo successful.'), {
      instant: true, nextState: state, logText: 'Undo'
    });
  }

  AlgoStruct.registerApp('linkedstack', {
    descriptor: stack.descriptor,
    layoutEngine: stack.layout,
    sceneCompiler: stack.sceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const state = randomState();
      return { state, snapshots: idle(state, 'Visualization only: a random LinkedStack is displayed.', true) };
    },
    onUndo: undo,
    getStats(state) {
      const values = stack.StackUtils.toArray(state);
      const top = stack.StackUtils.getTop(state);
      const bottom = stack.StackUtils.getBottom(state);
      return {
        metaText: `Size: ${values.length} | Top: ${top !== null ? top : '-'}`,
        rows: [
          { label: 'Elements (top → bottom)', value: values.length ? values.join(' → ') : 'empty' },
          { label: 'Size', value: String(values.length) },
          { label: 'Top', value: top !== null ? String(top) : 'null' },
          { label: 'Bottom', value: bottom !== null ? String(bottom) : 'null' }
        ]
      };
    },
    onRecordClick(node, engine, toolbar) {
      if (!node) return;
      toolbar.setValue(String(node.e));
      engine.setStatus(`Copied element ${node.e}.`);
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      const value = ui.createLabeledInput({
        id: 'linkedstack-value',
        label: 'Element',
        placeholder: '#',
        title: 'Element integer (Enter = Push)',
        onEnter: push
      });
      value.input.type = 'number';

      function run(method, args, log) {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = new stack.LinkedStackModel();
        model.state = previous;
        const recorder = new stack.SnapshotRecorder(previous);
        const result = model[method](...args, recorder);
        engine.runOperation(snapshots(recorder), {
          instant,
          recordHistory: model.state !== previous,
          prevStateForHistory: previous,
          nextState: model.state,
          logText: typeof log === 'function' ? log(result) : log
        });
      }

      function push() {
        if (engine.isBusy()) return;
        const n = parseInt(value.input.value, 10);
        if (Number.isNaN(n)) {
          ui.flashInputError(value.input, 600);
          engine.setStatus('Please enter an element integer.');
          return;
        }
        value.input.value = '';
        run('push', [n], `Push ${n}`);
      }

      function replace(state, text, log, visualOnly = false) {
        if (engine.isBusy()) return;
        const previous = getState();
        engine.runOperation(idle(state, text, visualOnly), {
          instant: true, recordHistory: previous !== state,
          prevStateForHistory: previous, nextState: state, logText: log
        });
      }

      const buttons = [
        ui.createBtn({ label: 'Push', color: 'emerald', title: 'Push a value onto the stack', onClick: push }),
        ui.createBtn({ label: 'Pop', color: 'rose', title: 'Remove the top element', onClick: () => run('pop', [], n => n !== null ? `Pop -> ${n}` : null) }),
        ui.createBtn({ label: 'Top', color: 'violet', title: 'Read the top element', onClick: () => run('getTop', [], n => n !== null ? `Top -> ${n}` : null) }),
        ui.createBtn({ label: 'Empty', color: 'amber', title: 'Create a new empty stack', onClick: () => replace(stack.EMPTY_STATE, 'A new empty stack has top = null and size = 0.', 'Empty stack') }),
        ui.createBtn({ label: 'Clear', color: 'slate', title: 'Clear the stack', onClick: () => run('clear', [], 'Clear stack') }),
        ui.createBtn({ label: 'Build Random', color: 'amber', title: 'Build a random stack', onClick: () => {
          if (engine.isBusy()) return;
          const state = randomState();
          replace(state, 'Visualization only: a random LinkedStack is displayed.', `Build random [${stack.StackUtils.toArray(state).join(', ')}]`, true);
        } })
      ];
      const toggle = ui.createInstantToggle({ onChange: checked => { instant = checked; } });
      const undoBtn = ui.createBtn({ label: 'Undo', color: 'violet', title: 'Undo the last modification (Ctrl+Z)', onClick: () => undo(engine) });
      return {
        element: ui.el('div', { className: 'toolbar-row' }, [
          value.wrapper, ...buttons, toggle.wrapper, ui.createDivider(), undoBtn
        ]),
        setValue(text) { value.input.value = text; },
        update({ isBusy, canUndo }) {
          for (const button of buttons) button.disabled = isBusy;
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
