(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const ui = AlgoStruct.ui;
  const port = AlgoStruct.core.linkedJavaPort;

  ui.createLinkedJavaWorkspace = function createLinkedJavaWorkspace(domain, isQueue) {
    const Model = isQueue ? domain.LinkedQueueModel : domain.LinkedListModel;
    const Item = isQueue ? domain.QueueItem : domain.ListItem;
    const State = isQueue ? domain.LinkedQueueState : domain.LinkedListState;
    const Utils = isQueue ? domain.QueueUtils : domain.ListUtils;
    const name = isQueue ? 'LinkedQueue' : 'LinkedList';
    const kind = isQueue ? 'queue' : 'list';
    const random = () => port.randomState(Item, State, !isQueue);
    const idle = (state, text, visualOnly = false) => port.idle(domain, Model, state, text, visualOnly);
    const undo = engine => port.undo(domain, Model, engine);

    return {
      descriptor: domain.descriptor,
      layoutEngine: domain.layout,
      sceneCompiler: domain.sceneCompiler,
      themes: domain.themes,
      initialViewOpts: {},
      viewOptionDefs: [],
      buildInitial() {
        const state = random();
        return { state, snapshots: idle(state, `Visualization only: a random ${name} is displayed.`, true) };
      },
      onUndo: undo,
      getStats(state) {
        const values = Utils.toArray(state);
        const first = Utils.getFirst(state);
        const last = Utils.getLast(state);
        return {
          metaText: `Size: ${values.length} | First: ${first !== null ? first : '-'} | Last: ${last !== null ? last : '-'}`,
          rows: [
            { label: 'Elements', value: values.length ? values.join(' → ') : 'empty' },
            { label: 'Size', value: String(values.length) },
            { label: 'First', value: first !== null ? String(first) : 'null' },
            { label: 'Last', value: last !== null ? String(last) : 'null' }
          ]
        };
      },
      onRecordClick(node, engine, toolbar) {
        if (!node) return;
        toolbar.setNode(node);
        engine.setStatus(isQueue
          ? `Selected node (element ${node.e})`
          : `Selected node at index ${node.index} (element ${node.e})`);
      },
      createToolbar({ engine, getState }) {
        let instant = false;
        const value = ui.createLabeledInput({
          id: `${kind}-value`, label: 'Element', placeholder: '#',
          title: `Element integer (Enter = ${isQueue ? 'Enqueue' : 'Append'})`,
          onEnter: () => valueOperation(isQueue ? 'enqueue' : 'append')
        });
        value.input.type = 'number';
        const index = isQueue ? null : ui.createLabeledInput({
          id: 'list-index', label: 'Index', placeholder: '#', title: 'Zero-based list index'
        });
        if (index) index.input.type = 'number';

        function parseValue() {
          const n = parseInt(value.input.value, 10);
          if (Number.isNaN(n)) {
            ui.flashInputError(value.input, 600);
            engine.setStatus('Please enter an element integer.');
            return null;
          }
          return n;
        }

        function parseIndex(allowEnd) {
          const n = parseInt(index.input.value, 10);
          const max = getState().items.length - (allowEnd ? 0 : 1);
          if (Number.isNaN(n) || n < 0 || n > max) {
            ui.flashInputError(index.input, 600);
            engine.setStatus(max < 0 ? 'The list is empty.' : `Please enter an index in [0, ${max}].`);
            return null;
          }
          return n;
        }

        function clearInputs() {
          value.input.value = '';
          if (index) index.input.value = '';
        }

        function run(method, args, log) {
          if (engine.isBusy()) return;
          const previous = getState();
          const model = new Model();
          model.state = previous;
          const recorder = new domain.SnapshotRecorder(previous);
          const result = model[method](...args, recorder);
          engine.runOperation(port.snapshots(recorder), {
            instant, recordHistory: model.state !== previous, prevStateForHistory: previous,
            nextState: model.state, logText: typeof log === 'function' ? log(result) : log
          });
        }

        function valueOperation(method) {
          if (engine.isBusy()) return;
          const n = parseValue();
          if (n === null) return;
          clearInputs();
          const label = method[0].toUpperCase() + method.slice(1);
          run(method, [n], `${label} ${n}`);
        }

        function indexOperation(method) {
          if (engine.isBusy()) return;
          const i = parseIndex(method === 'insert');
          const n = method === 'insert' || method === 'set' ? parseValue() : null;
          if (i === null || ((method === 'insert' || method === 'set') && n === null)) return;
          clearInputs();
          const args = n === null ? [i] : [i, n];
          const log = method === 'insert' ? `Insert ${n} at index ${i}`
            : method === 'set' ? `Set(${i}, ${n})`
            : method === 'get' ? result => `Get(${i}) -> ${result}`
            : result => `Delete index ${i} (removed ${result})`;
          run(method, args, log);
        }

        function replace(state, text, log, visualOnly = false) {
          if (engine.isBusy()) return;
          const previous = getState();
          engine.runOperation(idle(state, text, visualOnly), {
            instant: true, recordHistory: previous !== state,
            prevStateForHistory: previous, nextState: state, logText: log
          });
        }

        const button = (label, color, title, onClick) => ui.createBtn({ label, color, title, onClick });
        const actions = isQueue ? [
          button('Enqueue', 'emerald', 'Enqueue the element at the end of the queue in O(1)', () => valueOperation('enqueue')),
          button('Dequeue', 'rose', 'Dequeue the first element in O(1)', () => { clearInputs(); run('dequeue', [], n => `Dequeue -> ${n}`); }),
          button('First', 'violet', 'Get the first element without removing it in O(1)', () => run('first', [], n => `First -> ${n}`))
        ] : [
          button('Append', 'emerald', 'Append the element at the end of the list in O(1)', () => valueOperation('append')),
          button('Prepend', 'emerald', 'Prepend the element at the beginning of the list in O(1)', () => valueOperation('prepend')),
          button('Insert', 'sky', 'Insert the element at the selected index in O(n)', () => indexOperation('insert')),
          button('Get', 'violet', 'Get the element at the selected index', () => indexOperation('get')),
          button('Set', 'sky', 'Replace the element at the selected index', () => indexOperation('set')),
          button('Delete', 'rose', 'Delete the node at the selected index in O(n)', () => indexOperation('del')),
          button('Iterate', 'violet', 'Iterate over all elements using LinkedListIterator in O(n)', () => run('iterate', [], out => `Iterate -> [${out.join(', ')}]`))
        ];
        const extras = [
          button('Empty', 'amber', `Create a new empty ${kind}`, () => replace(domain.EMPTY_STATE,
            isQueue ? 'A new empty queue object is represented with first = null, last = null, and size = 0.'
              : 'A new empty list has first = null, last = null, and size = 0.', `Empty ${kind}`)),
          button('Clear', 'slate', `Clear the ${kind} in O(1)`, () => run('clear', [], getState().items.length ? `Clear ${kind}` : null)),
          button('Build Random', 'amber', `Build a random sample ${kind}`, () => {
            if (engine.isBusy()) return;
            const state = random();
            replace(state, `Visualization only: a random ${name} is displayed.`, `Build random [${Utils.toArray(state).join(', ')}]`, true);
          })
        ];
        const toggle = ui.createInstantToggle({ onChange: checked => { instant = checked; } });
        const undoBtn = button('Undo', 'violet', 'Undo the last modification (Ctrl+Z)', () => undo(engine));
        return {
          element: ui.el('div', { className: 'toolbar-row' }, [
            value.wrapper, index?.wrapper, ...actions, ui.createDivider(), ...extras,
            toggle.wrapper, ui.createDivider(), undoBtn
          ]),
          setNode(node) {
            value.input.value = String(node.e);
            if (index) index.input.value = node.index ?? '';
          },
          update({ isBusy, canUndo, domainState }) {
            for (const b of [...actions, ...extras]) b.disabled = isBusy;
            if (isQueue && !domainState.items.length) {
              actions[1].disabled = true;
              actions[2].disabled = true;
            }
            undoBtn.disabled = isBusy || !canUndo;
          }
        };
      }
    };
  };
})(globalThis);
