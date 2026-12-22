(function (root) {
  const AlgoStruct = root.AlgoStruct;
  const core = AlgoStruct.core;
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});
  const port = core.linkedJavaPort;

  ui.createLinkedJavaWorkspace = function createLinkedJavaWorkspace(domain, mode = false) {
    const isQueue = mode === true || mode === 'queue';
    const isCircularDouble =
      mode === 'circularDouble' ||
      mode === 'circulardoublelinkedlist' ||
      Boolean(domain.CircularDoubleLinkedListModel);
    const isDouble =
      isCircularDouble ||
      mode === 'double' ||
      mode === 'doublelinkedlist' ||
      Boolean(domain.DoubleLinkedListModel);
    const Model = isQueue
      ? domain.LinkedQueueModel
      : isCircularDouble
        ? domain.CircularDoubleLinkedListModel
        : isDouble
          ? domain.DoubleLinkedListModel
          : domain.LinkedListModel;
    const Item = isQueue
      ? domain.QueueItem
      : isCircularDouble
        ? domain.CircularDoubleListItem
        : isDouble
          ? domain.DoubleListItem
          : domain.ListItem;
    const State = isQueue
      ? domain.LinkedQueueState
      : isCircularDouble
        ? domain.CircularDoubleLinkedListState
        : isDouble
          ? domain.DoubleLinkedListState
          : domain.LinkedListState;
    const Utils = isQueue
      ? domain.QueueUtils
      : isCircularDouble
        ? domain.CircularDoubleListUtils
        : isDouble
          ? domain.DoubleListUtils
          : domain.ListUtils;
    const name = isQueue
      ? 'LinkedQueue'
      : isCircularDouble
        ? 'CircularDoubleLinkedList'
        : isDouble
          ? 'DoubleLinkedList'
          : 'LinkedList';
    const appId = isQueue
      ? 'linkedqueue'
      : isCircularDouble
        ? 'circulardoublelinkedlist'
        : isDouble
          ? 'doublelinkedlist'
          : 'linkedlist';
    const kind = isQueue ? 'queue' : 'list';
    const random = (rng = Math.random) => port.randomState(Item, State, !isQueue, rng);
    const idle = (state, text, isTransition = false) => port.idle(domain, Model, state, text, isTransition);

    const PRESETS_BY_APP = {
      linkedqueue: [
        { id: 'sample', name: 'Sample (2 nodes)', values: [6, 8] },
        { id: 'line', name: 'FIFO Queue (5 nodes)', values: [11, 24, 37, 45, 58] },
        { id: 'single', name: 'Single Element', values: [42] },
        { id: 'empty', name: 'Empty Queue', values: [] }
      ],
      linkedlist: [
        { id: 'sample', name: 'Sample (5 nodes)', values: [5, 6, 4, 7, 9] },
        { id: 'sorted', name: 'Ascending (3 nodes)', values: [10, 20, 30] },
        { id: 'single', name: 'Single Node', values: [42] },
        { id: 'empty', name: 'Empty List', values: [] }
      ],
      doublelinkedlist: [
        { id: 'sample', name: 'Sample (5 nodes)', values: [5, 7, 9, 2, 1] },
        { id: 'palindrome', name: 'Palindrome', values: [ 8, 15, 8] },
        { id: 'single', name: 'Single Node', values: [42] },
        { id: 'empty', name: 'Empty List', values: [] }
      ],
      circulardoublelinkedlist: [
        { id: 'sample', name: 'Sample Ring (3)', values: [5, 7, 9] },
        { id: 'ring5', name: 'Ring (5 nodes)', values: [12, 24, 36, 48, 60] },
        { id: 'single', name: 'Self-Loop (1)', values: [42] },
        { id: 'empty', name: 'Empty Ring', values: [] }
      ]
    };
    const PRESETS = PRESETS_BY_APP[appId] || PRESETS_BY_APP.linkedlist;
    const stateFromPreset = preset =>
      new State(Object.freeze((preset.values || []).map(v => new Item(v))));

    const plugin = {
      descriptor: domain.descriptor,
      layoutEngine: domain.layout,
      sceneCompiler: domain.sceneCompiler,
      initialViewOpts: {},
      viewOptionDefs: [],
      buildInitial() {
        const state = stateFromPreset(PRESETS[0]);
        return { state, snapshots: idle(state, `Visualization only: a sample ${name} is displayed.`, true) };
      },
      undo: {
        instant: true,
        buildSnapshots: restored => idle(restored, 'Undo successful.')
      },
      getStats(state) {
        const values = Utils.toArray(state);
        const first = Utils.getFirst(state);
        if (isCircularDouble) {
          return {
            metaText: `Size: ${values.length} | First: ${first !== null ? first : '-'}`,
            rows: [
              { label: 'Elements', value: values.length ? values.join(' ⇄ ') : 'empty' },
              { label: 'Size', value: String(values.length) },
              { label: 'First', value: first !== null ? String(first) : 'null' }
            ]
          };
        }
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
        let toolbar;

        function run(method, args, log, clearInputsOnSuccess = false) {
          if (engine.isBusy()) return;
          const previous = getState();
          const model = new Model();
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

        function indexOperation(method) {
          if (engine.isBusy()) return;
          const allowEnd = method === 'insert';
          const size = getState().items.length;
          const max = size - (allowEnd ? 0 : 1);
          const rangeMsg = `Please enter an index in [0, ${max}].`;
          const i = ui.parseIndexInput(toolbar.refs.index.input, engine, size, {
            allowEnd,
            emptyListMessage: 'The list is empty.',
            invalidMessage: rangeMsg,
            outOfBoundsMessage: rangeMsg,
            duration: 600
          });
          const needsValue = method === 'insert' || method === 'set';
          const n = needsValue
            ? ui.parseIntInput(toolbar.refs.value.input, engine, {
                duration: 600,
                emptyMessage: 'Please enter an element integer.',
                invalidMessage: 'Please enter an element integer.'
              })
            : null;
          if (i === null || (needsValue && n === null)) return;
          const args = n === null ? [i] : [i, n];
          const log = method === 'insert' ? `Insert ${n} at index ${i}`
            : method === 'set' ? `Set(${i}, ${n})`
            : method === 'get' ? result => `Get(${i}) -> ${result}`
            : result => `Delete index ${i} (removed ${result})`;
          run(method, args, log, method !== 'get');
        }

        function replace(state, text, log, isTransition = false) {
          if (engine.isBusy()) return;
          const previous = getState();
          engine.runOperation(idle(state, text, isTransition), {
            instant: true, recordHistory: previous !== state,
            prevStateForHistory: previous, nextState: state, logText: log
          });
        }

        const whenEmpty = ({ domainState }) => !domainState?.items?.length;
        const emptyHint = `Disabled: the ${kind} is empty.`;
        const clearHint = `Disabled: the ${kind} is already empty.`;
        const btn = (label, color, title, onClick, isDisabled, disabledTitle) => ({
          type: 'button', label, color, title, onClick, isDisabled, disabledTitle
        });

        toolbar = ui.createToolbarFromSchema([
          {
            type: 'input', preset: 'intValue', ref: 'value', id: `${kind}-value`,
            title: `Integer value (-9999..99999). Enter = ${isQueue ? 'Enqueue' : 'Append'}.`,
            onEnter: () => valueOperation(isQueue ? 'enqueue' : 'append')
          },
          !isQueue && {
            type: 'input', preset: 'index', ref: 'index', id: 'list-index',
            onEnter: () => indexOperation(toolbar.refs.value.input.value.trim() ? 'insert' : 'get')
          },
          ...(isQueue ? [
            btn('Enqueue', 'emerald', 'Enqueue the element at the end of the queue in O(1)', () => valueOperation('enqueue')),
            btn('Dequeue', 'rose', 'Dequeue the first element in O(1)', () => run('dequeue', [], n => `Dequeue -> ${n}`, true), whenEmpty, emptyHint),
            btn('First', 'violet', 'Get the first element without removing it in O(1)', () => run('first', [], n => `First -> ${n}`), whenEmpty, emptyHint)
          ] : [
            btn('Append', 'emerald', 'Append the element at the end of the list in O(1)', () => valueOperation('append')),
            btn('Prepend', 'emerald', 'Prepend the element at the beginning of the list in O(1)', () => valueOperation('prepend')),
            btn('Insert', 'sky', 'Insert the element at the selected index in O(n)', () => indexOperation('insert')),
            btn('Get', 'violet', 'Get the element at the selected index', () => indexOperation('get'), whenEmpty, emptyHint),
            btn('Set', 'sky', 'Replace the element at the selected index', () => indexOperation('set'), whenEmpty, emptyHint),
            btn('Delete', 'rose', 'Delete the node at the selected index in O(n)', () => indexOperation('del'), whenEmpty, emptyHint),
            btn('Iterate', 'violet', `Iterate over all elements using ${isCircularDouble ? 'CircularDoubleLinkedListIterator' : (isDouble ? 'DoubleLinkedListIterator' : 'LinkedListIterator')} in O(n)`, () => run('iterate', [], out => `Iterate -> [${out.join(', ')}]`), whenEmpty, emptyHint)
          ]),
          { type: 'divider' },
          {
            type: 'preset',
            ref: 'preset',
            id: `${appId}-preset-select`,
            presets: PRESETS,
            title: 'Load a preset configuration.',
            onSelect: preset => {
              if (engine.isBusy()) return false;
              const next = stateFromPreset(preset);
              replace(next, `Loaded preset "${preset.name}".`, `Preset: ${preset.name}`, true);
            }
          },
          btn('Empty', 'amber', `Create a new empty ${kind}`, () => replace(domain.EMPTY_STATE,
            isQueue ? 'A new empty queue object is represented with first = null, last = null, and size = 0.'
              : isCircularDouble ? 'A new empty circular list has first = null and size = 0.'
                : 'A new empty list has first = null, last = null, and size = 0.', `Empty ${kind}`)),
          btn('Clear', 'slate', `Clear the ${kind} in O(1)`, () => run('clear', [], getState().items.length ? `Clear ${kind}` : null), whenEmpty, clearHint),
          btn('Build Random', 'amber', `Build a random sample ${kind}`, () => {
            if (engine.isBusy()) return;
            const state = random();
            replace(state, `Visualization only: a random ${name} is displayed.`, `Build random [${Utils.toArray(state).join(', ')}]`, true);
          }),
          { type: 'instant', onChange: checked => { instant = checked; } },
          { type: 'divider' },
          { type: 'undo', plugin, title: 'Undo the last modification (Ctrl+Z)' }
        ], { engine, getState, plugin });

        return {
          element: toolbar.element,
          clearInputs: toolbar.clearInputs,
          setNode(node) {
            toolbar.refs.value.input.value = String(node.e);
            if (toolbar.refs.index) toolbar.refs.index.input.value = node.index ?? '';
          },
          update: toolbar.update
        };
      }
    };
    return plugin;
  };
})(globalThis);
