(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});
  const domain = AlgoStruct.domains.unrolledlinkedlist;

  function toSnapshots(scenes, nextState) {
    return (scenes || []).map(snap => ({
      ...snap,
      state: snap.state || nextState
    }));
  }

  function buildInitial() {
    const state = domain.createEmptyState('sample');
    const model = domain.createModel(state);
    const snaps = model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: toSnapshots(snaps, model.getState())
    };
  }

  AlgoStruct.registerApp('unrolledlinkedlist', {
    descriptor: domain.descriptor,
    layoutEngine: domain.UnrolledLinkedListLayout,
    sceneCompiler: domain.UnrolledLinkedListSceneCompiler,

    initialViewOpts: {
      showGlobalIdx: true
    },
    viewOptionDefs: [
      {
        key: 'showGlobalIdx',
        label: 'Global idx',
        title: 'Show global list indices [0..size-1] beneath chunk array slots',
        relayout: true
      }
    ],

    buildInitial,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        return model.showCurrent('Undo successful.');
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('sample');
      const nodes = st.nodes || [];
      const cap = st.capacity || domain.DEFAULT_CAPACITY;
      const totalSlots = nodes.length * cap;
      const fillPct = totalSlots > 0 ? Math.round((st.size / totalSlots) * 100) : 0;
      const chunksText = nodes.length
        ? nodes.map(n => `#${n.id}[${n.elements.slice(0, n.count).join(', ')}]`).join(' → ')
        : '∅';
      return {
        metaText: `Size: ${st.size} | Nodes: ${nodes.length} | K: ${cap}`,
        rows: [
          { label: 'Elements', value: chunksText },
          { label: 'Size', value: String(st.size) },
          { label: 'Nodes', value: `${nodes.length} (cap K = ${cap})` },
          { label: 'Min fill invariant', value: `⌈${cap}/2⌉ = ${domain.minFillFor(cap)} per node` },
          { label: 'Memory utilization', value: totalSlots > 0 ? `${fillPct}% (${st.size}/${totalSlots} slots)` : '0%' },
          { label: 'Max pointer hops', value: `${Math.max(0, nodes.length - 1)} (vs ${Math.max(0, st.size - 1)} in LinkedList)` }
        ]
      };
    },

    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || !payload.isOccupied || engine.isBusy()) return;
      toolbarApi?.setNode?.({ e: payload.value, index: payload.globalIdx });
      engine.setStatus?.(`Selected node at index ${payload.globalIdx} (element ${payload.value})`);
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;

      const syncControls = st => {
        if (!toolbar || !st) return;
        const capEl = toolbar.refs?.capSelect?.select;
        if (capEl && st.capacity && capEl.value !== String(st.capacity)) {
          capEl.value = String(st.capacity);
        }
      };

      const runSnapshots = (scenes, model, prevState, logText, opts = {}) => {
        if (!scenes.length) return;
        const nextState = model.getState();
        engine.runOperation(toSnapshots(scenes, nextState), {
          instant: opts.forceInstant || instant,
          clearInputsOnSuccess: Boolean(opts.clearInputsOnSuccess),
          recordHistory: opts.recordHistory ?? false,
          prevStateForHistory: prevState,
          nextState,
          logText
        });
      };

      const valueOp = method => {
        if (engine.isBusy()) return;
        const n = ui.parseIntInput(toolbar.refs.value.input, engine, {
          duration: 600,
          emptyMessage: 'Please enter an element integer.',
          invalidMessage: 'Please enter an element integer.'
        });
        if (n === null) return;
        const prevState = getState();
        const model = domain.createModel(prevState);
        const scenes = method === 'prepend' ? model.prepend(n) : model.append(n);
        const label = method[0].toUpperCase() + method.slice(1);
        runSnapshots(scenes, model, prevState, `${label} ${n}`, {
          clearInputsOnSuccess: true,
          recordHistory: model.getState().size !== prevState.size
        });
      };

      const indexOp = method => {
        if (engine.isBusy()) return;
        const prevState = getState();
        const allowEnd = method === 'insert';
        const size = prevState.size || 0;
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

        const model = domain.createModel(prevState);
        let scenes = [];
        let logText = '';
        let recordHistory = false;

        if (method === 'insert') {
          scenes = model.insertAt(i, n);
          recordHistory = model.getState().size !== prevState.size;
          logText = `Insert ${n} at index ${i}`;
        } else if (method === 'set') {
          scenes = model.setAt(i, n);
          recordHistory = true;
          logText = `Set(${i}, ${n})`;
        } else if (method === 'get') {
          scenes = model.getAt(i);
          logText = `Get(${i})`;
        } else if (method === 'del') {
          scenes = model.removeAt(i);
          recordHistory = model.getState().size !== prevState.size;
          logText = `Delete index ${i}`;
        }

        runSnapshots(scenes, model, prevState, logText, {
          clearInputsOnSuccess: method !== 'get',
          recordHistory
        });
      };

      const simpleOp = (method, opts = {}) => {
        if (engine.isBusy()) return;
        const prevState = getState();
        const model = domain.createModel(prevState);
        let scenes = [];
        let logText = '';
        let recordHistory = false;

        if (method === 'iterate') {
          scenes = model.iterate();
          logText = 'Iterate';
        } else if (method === 'empty') {
          scenes = model.clearAll();
          recordHistory = prevState.size > 0;
          logText = 'Empty list';
        } else if (method === 'clear') {
          if (!prevState.size && !(prevState.nodes || []).length) return;
          scenes = model.clearAnimated();
          recordHistory = true;
          logText = 'Clear list';
        } else if (method === 'random') {
          scenes = model.randomize();
          recordHistory = true;
          logText = 'Build random';
        } else if (method === 'capacity') {
          const newCap = Number(opts.value ?? toolbar?.refs?.capSelect?.select?.value ?? domain.DEFAULT_CAPACITY);
          scenes = model.setCapacity(newCap);
          recordHistory = newCap !== prevState.capacity;
          logText = `Capacity K = ${newCap}`;
        } else if (method === 'preset') {
          scenes = model.selectPreset(opts.value);
          recordHistory = true;
          const label = domain.PRESETS.find(p => p.id === opts.value)?.name || opts.value;
          logText = `Preset: ${label}`;
        }

        runSnapshots(scenes, model, prevState, logText, {
          forceInstant: Boolean(opts.forceInstant),
          recordHistory
        });
      };

      const whenEmpty = ({ domainState }) => !(domainState?.size > 0);
      const emptyHint = 'Disabled: the list is empty.';
      const clearHint = 'Disabled: the list is already empty.';
      const btn = (label, color, title, onClick, isDisabled, disabledTitle) => ({
        type: 'button',
        label,
        color,
        title,
        onClick,
        isDisabled,
        disabledTitle
      });

      toolbar = ui.createToolbarFromSchema(
        [
          {
            type: 'input',
            preset: 'intValue',
            ref: 'value',
            id: 'list-value',
            title: 'Integer value (-9999..99999). Enter = Append.',
            onEnter: () => valueOp('append')
          },
          {
            type: 'input',
            preset: 'index',
            ref: 'index',
            id: 'list-index',
            onEnter: () => indexOp(toolbar.refs.value.input.value.trim() ? 'insert' : 'get')
          },
          btn('Append', 'emerald', 'Append the element at the end of the list (splits last node if full)', () => valueOp('append')),
          btn('Prepend', 'emerald', 'Prepend the element at the beginning of the list (splits first node if full)', () => valueOp('prepend')),
          btn('Insert', 'sky', 'Insert the element at the selected index (shifts array references or splits node)', () => indexOp('insert')),
          btn('Get', 'violet', 'Get the element at the selected index', () => indexOp('get'), whenEmpty, emptyHint),
          btn('Set', 'sky', 'Replace the element at the selected index (garbage-collects old object)', () => indexOp('set'), whenEmpty, emptyHint),
          btn('Delete', 'rose', 'Delete the element at the selected index (shifts refs left, borrows or merges)', () => indexOp('del'), whenEmpty, emptyHint),
          btn('Iterate', 'violet', 'Iterate over all elements sequentially across contiguous node arrays', () => simpleOp('iterate'), whenEmpty, emptyHint),
          { type: 'divider' },
          {
            type: 'preset',
            ref: 'preset',
            id: 'ull-preset-select',
            presets: domain.PRESETS,
            onSelect: preset => simpleOp('preset', { value: preset.id, forceInstant: true })
          },
          btn('Empty', 'amber', 'Create a new empty list with first = null, last = null, and size = 0', () => simpleOp('empty', { forceInstant: true })),
          btn('Clear', 'slate', 'Clear the list by nulling first/last and garbage-collecting each node left to right', () => simpleOp('clear'), whenEmpty, clearHint),
          btn('Random', 'amber', 'Build a random sample UnrolledLinkedList', () => simpleOp('random', { forceInstant: true })),
          {
            ref: 'capSelect',
            type: 'select',
            id: 'ull-cap-select',
            label: 'K',
            className: 'w-select-sm',
            value: String(domain.DEFAULT_CAPACITY),
            options: domain.CAPACITY_OPTIONS.map(k => ({ value: String(k), label: `K = ${k}` })),
            title: 'Fixed array capacity K per node chunk (repacks existing elements).',
            onChange: val => simpleOp('capacity', { value: val, forceInstant: true })
          },
          {
            type: 'instant',
            onChange: checked => {
              instant = Boolean(checked);
            }
          },
          { type: 'divider' },
          {
            type: 'undo',
            appId: 'unrolledlinkedlist',
            title: 'Undo the last modification (Ctrl+Z)'
          }
        ],
        { engine, getState }
      );

      syncControls(getState());
      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        syncControls,
        setNode(node) {
          toolbar.refs.value.input.value = String(node.e);
          if (toolbar.refs.index) toolbar.refs.index.input.value = node.index ?? '';
        },
        update(info) {
          syncControls(info?.domainState || getState());
          toolbar.update(info);
        }
      };
    }
  });
})(globalThis);
