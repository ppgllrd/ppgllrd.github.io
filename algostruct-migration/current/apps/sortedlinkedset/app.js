(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.sortedlinkedset;
  let nextId = 0;

  function snapshots(scenes, state) {
    return scenes.map(scene => ({
      state, meta: scene, text: scene.text, pause: scene.pause,
      visualOnly: scene.visualOnly, keepStatus: true
    }));
  }

  function idle(state, text) {
    const model = domain.createModel(state);
    model.showCurrent(text);
    return snapshots(model.scenes, state);
  }

  function undo(engine) {
    if (engine.isBusy()) return;
    const state = engine.restoreHistory();
    if (state === undefined) return;
    engine.runOperation(idle(state, 'Undo successful. Restored previous SortedLinkedSet state.'), {
      nextState: state, instant: true, logText: 'Undo'
    });
  }

  AlgoStruct.registerApp('sortedlinkedset', {
    descriptor: domain.descriptor,
    layoutEngine: domain.layout,
    sceneCompiler: domain.sceneCompiler,
    themes: domain.themes,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial() {
      const model = domain.createModel({ values: [], ids: [], nextId: 0 });
      model.random();
      const state = model.result().state;
      nextId = state.nextId;
      return { state, snapshots: idle(state, domain.descriptor.defaultStatus) };
    },
    onUndo: undo,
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
      const value = ui.createLabeledInput({
        id: 'sortedlinkedset-value', label: 'Element', placeholder: '15 or 5,12',
        title: 'Single integer or comma/space-separated integers (-9999..99999). Press Enter to insert.',
        onEnter: () => run('insert')
      });
      const other = ui.createLabeledInput({
        id: 'sortedlinkedset-other', label: 'Other set', placeholder: '2, 5, 9',
        title: 'Comma or space-separated integers for set operations.',
        onEnter: () => run('setOperation', 'Union')
      });
      other.input.value = '1, 6, 12, 21';

      function run(method, arg) {
        if (engine.isBusy()) return;
        const previous = getState();
        const model = domain.createModel({ ...previous, nextId: Math.max(previous.nextId, nextId) });
        model.input = value.input.value;
        model.other = other.input.value;
        if (arg === undefined) model[method]();
        else model[method](arg);
        const result = model.result();
        if (result.error) {
          ui.flashInputError(result.error.id === 'val' ? value.input : other.input, 600);
          engine.setStatus(result.error.message);
          return;
        }
        nextId = result.state.nextId;
        value.input.value = model.input;
        engine.runOperation(snapshots(result.scenes, result.state), {
          instant: method === 'newList' || method === 'random' || instant,
          recordHistory: result.changed,
          prevStateForHistory: previous,
          nextState: result.state,
          logText: result.log
        });
      }

      const button = (label, color, title, action) => ui.createBtn({ label, color, title, onClick: action });
      const buttons = [
        button('Insert', 'emerald', 'Insert element(s) into the sorted set', () => run('insert')),
        button('Delete', 'rose', 'Delete element(s) from the set', () => run('del')),
        button('Contains', 'violet', 'Check if an element is in the set in O(n)', () => run('contains')),
        button('Iterate', 'violet', 'Iterate with SortedLinkedSetIterator in O(n)', () => run('iterate')),
        button('Empty', 'amber', 'Create a new empty set', () => run('newList')),
        button('Clear', 'slate', 'Clear the set by dropping its reference in O(1)', () => run('clear')),
        button('Random', 'amber', 'Build a random sample sorted set', () => run('random')),
        button('Union', 'sky', 'Combine elements from either set in O(n + m)', () => run('setOperation', 'Union')),
        button('Intersection', 'sky', 'Find elements in both sets in O(n + m)', () => run('setOperation', 'Intersection')),
        button('Difference', 'sky', 'Find elements in this set but not the other in O(n + m)', () => run('setOperation', 'Difference'))
      ];
      const toggle = ui.createInstantToggle({ onChange: checked => { instant = checked; } });
      const undoBtn = button('Undo', 'violet', 'Undo the last modification (Ctrl+Z)', () => undo(engine));
      return {
        element: ui.el('div', { className: 'toolbar-row' }, [
          value.wrapper, ...buttons.slice(0, 7), other.wrapper, ...buttons.slice(7),
          toggle.wrapper, ui.createDivider(), undoBtn
        ]),
        setValue(text) { value.input.value = text; },
        update({ isBusy, canUndo }) {
          for (const b of buttons) b.disabled = isBusy;
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
