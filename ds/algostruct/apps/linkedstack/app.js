(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const stack = AlgoStruct.domains.linkedstack;

  function snapshots(recorder) {
    return core.TraceRecorder.fromMetaSnapshots(recorder.snapshots, {
      getState: scene => scene.statsState
    });
  }

  function idle(state, text, isTransition = false) {
    const model = new stack.LinkedStackModel();
    model.state = state;
    const recorder = new stack.SnapshotRecorder(state);
    recorder.emit(text, model.buildNodes(), {
      topId: state.items[0]?.id ?? null,
      size: state.items.length,
      statsState: state,
      kind: isTransition ? 'transition' : 'step',
      status: isTransition ? 'clear' : 'update'
    });
    return snapshots(recorder);
  }

  function randomState(rng = Math.random) {
    const count = 2 + Math.floor(rng() * 4);
    const values = core.pickUniqueInts(count, 1, 9, rng);
    return new stack.LinkedStackState(values.map(value => new stack.StackItem(value)));
  }

  AlgoStruct.registerApp('linkedstack', {
    descriptor: stack.descriptor,
    layoutEngine: stack.layout,
    sceneCompiler: stack.sceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const rng = core.createSeededRng(core.resolveInitialSeed('linkedstack'));
      const state = randomState(rng);
      return { state, snapshots: idle(state, 'Visualization only: a sample LinkedStack is displayed.', true) };
    },
    undo: {
      instant: true,
      buildSnapshots: restored => idle(restored, 'Undo successful.')
    },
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
      let toolbar;

      function run(method, args, log, clearInputsOnSuccess = false) {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = new stack.LinkedStackModel();
        model.state = previous;
        const recorder = new stack.SnapshotRecorder(previous);
        const result = model[method](...args, recorder);
        engine.runOperation(snapshots(recorder), {
          instant,
          clearInputsOnSuccess,
          recordHistory: model.state !== previous,
          prevStateForHistory: previous,
          nextState: model.state,
          logText: typeof log === 'function' ? log(result) : log
        });
      }

      function push() {
        if (engine.isBusy()) return;
        const n = ui.parseIntInput(toolbar.refs.value.input, engine, {
          duration: 600,
          emptyMessage: 'Please enter an element integer.',
          invalidMessage: 'Please enter an element integer.'
        });
        if (n === null) return;
        run('push', [n], `Push ${n}`, true);
      }

      function replace(state, text, log, isTransition = false) {
        if (engine.isBusy()) return;
        const previous = getState();
        engine.runOperation(idle(state, text, isTransition), {
          instant: true, recordHistory: previous !== state,
          prevStateForHistory: previous, nextState: state, logText: log
        });
      }

      const whenEmpty = ({ domainState }) => stack.StackUtils.toArray(domainState).length === 0;
      toolbar = ui.createToolbarFromSchema([
        {
          type: 'input', preset: 'intValue', ref: 'value', id: 'linkedstack-value',
          title: 'Integer value (-9999..99999). Enter = Push.',
          onEnter: push
        },
        { type: 'button', label: 'Push', color: 'emerald', title: 'Push a value onto the stack', onClick: push },
        { type: 'button', label: 'Pop', color: 'rose', title: 'Remove the top element', onClick: () => run('pop', [], n => n !== null ? `Pop -> ${n}` : null), isDisabled: whenEmpty, disabledTitle: 'Disabled: the stack is empty.' },
        { type: 'button', label: 'Top', color: 'violet', title: 'Read the top element', onClick: () => run('getTop', [], n => n !== null ? `Top -> ${n}` : null), isDisabled: whenEmpty, disabledTitle: 'Disabled: the stack is empty.' },
        { type: 'button', label: 'Empty', color: 'amber', title: 'Create a new empty stack', onClick: () => replace(stack.EMPTY_STATE, 'A new empty stack has top = null and size = 0.', 'Empty stack') },
        { type: 'button', label: 'Clear', color: 'slate', title: 'Clear the stack', onClick: () => run('clear', [], 'Clear stack'), isDisabled: whenEmpty, disabledTitle: 'Disabled: the stack is already empty.' },
        {
          type: 'button', label: 'Build Random', color: 'amber', title: 'Build a random stack',
          onClick: () => {
            if (engine.isBusy()) return;
            const state = randomState();
            replace(state, 'Visualization only: a random LinkedStack is displayed.', `Build random [${stack.StackUtils.toArray(state).join(', ')}]`, true);
          }
        },
        { type: 'instant', onChange: checked => { instant = checked; } },
        { type: 'divider' },
        { type: 'undo', appId: 'linkedstack', title: 'Undo the last modification (Ctrl+Z)' }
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
