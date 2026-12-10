(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});
  const domain = AlgoStruct.domains.unionfind;

  function toSnapshots(scenes, nextState) {
    return (scenes || []).map(snap => ({
      ...snap,
      state: snap.state || nextState
    }));
  }

  function buildInitialUnionFind() {
    const state = domain.createEmptyState('sample', domain.DEFAULT_N, 'size', true);
    const model = domain.createModel(state);
    const snaps = model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: toSnapshots(snaps, model.getState())
    };
  }

  AlgoStruct.registerApp('unionfind', {
    descriptor: domain.descriptor,
    layoutEngine: domain.UnionFindLayout,
    sceneCompiler: domain.UnionFindSceneCompiler,
    initialViewOpts: { showMeta: true },
    viewOptionDefs: [
      {
        key: 'showMeta',
        label: 'Size / Rank',
        type: 'checkbox',
        relayout: false,
        title: 'Show or hide size/rank badges on roots and below parent[] array cells.'
      }
    ],

    buildInitial: buildInitialUnionFind,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        return model.showCurrent('Undo successful.');
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('sample');
      const classes = domain.getEquivalenceClasses(st);
      const classSummary = classes.map(c => `{${c.members.join(', ')}}`).join('  ');
      const stratLabel =
        domain.STRATEGIES.find(s => s.id === st.strategy)?.label || st.strategy;

      const rows = [
        { label: 'Elements (n)', value: `${st.n} (0..${st.n - 1})` },
        { label: 'Equivalence Classes', value: `${classes.length}: ${classSummary}` },
        { label: 'parent[]', value: `[${st.parent.join(', ')}]` },
        {
          label: 'Config',
          value: `${stratLabel} · Path Compression: ${st.pathCompression ? 'On' : 'Off'}`
        }
      ];

      if (st.strategy === 'size') {
        rows.push({
          label: 'size[] (at roots)',
          value: classes.map(c => `${c.root}→${st.size[c.root]}`).join(', ')
        });
      } else if (st.strategy === 'rank') {
        rows.push({
          label: 'rank[] (at roots)',
          value: classes.map(c => `${c.root}→${st.rank[c.root]}`).join(', ')
        });
      }

      return {
        metaText: `n=${st.n} · ${classes.length} ${classes.length === 1 ? 'class' : 'classes'} · ${stratLabel}`,
        rows
      };
    },

    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || payload.element === undefined || engine.isBusy()) return;
      toolbarApi?.handleElementClick?.(payload.element, false);
    },

    onRecordRightClick(payload, engine, toolbarApi) {
      if (!payload || payload.element === undefined || engine.isBusy()) return;
      toolbarApi?.handleElementClick?.(payload.element, true);
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;
      let nextClickToY = false;

      const syncControls = st => {
        if (!toolbar || !st) return;
        const sizeEl = toolbar.refs?.size?.select;
        const stratEl = toolbar.refs?.strategy?.select;
        const presetEl = toolbar.refs?.preset?.select;
        const compCb = toolbar.refs?.compress?.checkbox;

        if (sizeEl && sizeEl.value !== String(st.n)) {
          sizeEl.value = String(st.n);
        }
        if (stratEl && stratEl.value !== st.strategy) {
          stratEl.value = st.strategy;
        }
        if (presetEl && st.presetId && st.presetId !== 'random' && presetEl.value !== st.presetId) {
          presetEl.value = st.presetId;
        }
        if (compCb && compCb.checked !== Boolean(st.pathCompression)) {
          compCb.checked = Boolean(st.pathCompression);
        }
      };

      const execute = (action, overrideVal) => {
        if (engine.isBusy()) return;
        const prevState = getState();
        const model = domain.createModel(prevState);

        let scenes = [];
        let isMutating = false;
        let forceInstant = false;
        let logText = '';

        const xInput = toolbar?.refs?.x?.input;
        const yInput = toolbar?.refs?.y?.input;

        if (action === 'find') {
          const x = ui.parseIntInput(xInput, engine, {
            min: 0,
            max: prevState.n - 1,
            label: `element (0..${prevState.n - 1})`
          });
          if (x === null) return;
          scenes = model.runFind(x);
          isMutating = Boolean(prevState.pathCompression);
          logText = `find(${x})`;
        } else if (action === 'union') {
          const x = ui.parseIntInput(xInput, engine, {
            min: 0,
            max: prevState.n - 1,
            label: `x (0..${prevState.n - 1})`
          });
          if (x === null) return;
          const y = ui.parseIntInput(yInput, engine, {
            min: 0,
            max: prevState.n - 1,
            label: `y (0..${prevState.n - 1})`
          });
          if (y === null) return;
          scenes = model.runUnion(x, y);
          isMutating = true;
          logText = `union(${x}, ${y})`;
        } else if (action === 'connected') {
          const x = ui.parseIntInput(xInput, engine, {
            min: 0,
            max: prevState.n - 1,
            label: `x (0..${prevState.n - 1})`
          });
          if (x === null) return;
          const y = ui.parseIntInput(yInput, engine, {
            min: 0,
            max: prevState.n - 1,
            label: `y (0..${prevState.n - 1})`
          });
          if (y === null) return;
          scenes = model.runConnected(x, y);
          isMutating = Boolean(prevState.pathCompression);
          logText = `connected(${x}, ${y})`;
        } else if (action === 'size') {
          const nextN = overrideVal ?? toolbar?.refs?.size?.select?.value;
          scenes = model.setSize(nextN);
          isMutating = true;
          forceInstant = true;
          logText = `size(${nextN})`;
        } else if (action === 'strategy') {
          const nextStrat = overrideVal ?? toolbar?.refs?.strategy?.select?.value;
          scenes = model.setStrategy(nextStrat);
          isMutating = false;
          forceInstant = true;
          logText = `strategy(${nextStrat})`;
        } else if (action === 'compress') {
          const enabled = Boolean(overrideVal);
          scenes = model.setPathCompression(enabled);
          isMutating = false;
          forceInstant = true;
          logText = `pathCompression(${enabled})`;
        } else if (action === 'preset') {
          const pId = overrideVal ?? toolbar?.refs?.preset?.select?.value ?? 'sample';
          scenes = model.selectPreset(pId);
          isMutating = true;
          forceInstant = true;
          logText = `preset(${pId})`;
        } else if (action === 'random') {
          scenes = model.randomize();
          isMutating = true;
          forceInstant = true;
          logText = 'random()';
        } else if (action === 'reset') {
          if (domain.isAllSingletons(prevState)) return;
          scenes = model.resetToSingletons();
          isMutating = true;
          logText = 'reset()';
        }

        if (!scenes.length) return;
        const nextState = model.getState();
        const snaps = toSnapshots(scenes, nextState);
        engine.runOperation(snaps, {
          instant: forceInstant || instant,
          recordHistory: isMutating,
          prevStateForHistory: prevState,
          nextState,
          logText
        });
      };

      const sizeOptions = [];
      for (let n = domain.MIN_N; n <= domain.MAX_N; n++) {
        sizeOptions.push({ value: String(n), label: String(n) });
      }
      const strategyOptions = domain.STRATEGIES.map(s => ({ value: s.id, label: s.label }));
      const presetOptions = domain.PRESETS.map(p => ({ value: p.id, label: p.name }));

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'size',
            type: 'select',
            id: 'uf-size-select',
            label: 'n',
            className: 'w-select-sm',
            value: String(domain.DEFAULT_N),
            options: sizeOptions,
            title: 'Select number of elements (0 to n - 1).',
            onChange: val => execute('size', val)
          },
          {
            ref: 'strategy',
            type: 'select',
            id: 'uf-strategy-select',
            label: 'Union',
            className: 'w-select-md',
            value: 'size',
            options: strategyOptions,
            title: 'Select root attachment heuristic used by union(x, y).',
            onChange: val => execute('strategy', val)
          },
          {
            ref: 'compress',
            type: 'toggle',
            label: 'Compress',
            checked: true,
            title: 'Enable path compression during find(x).',
            onChange: checked => execute('compress', checked)
          },
          { type: 'divider' },
          {
            ref: 'x',
            type: 'input',
            preset: 'compactInt',
            id: 'uf-x-input',
            label: 'x',
            placeholder: '3',
            defaultValue: '3',
            maxLength: 2,
            clearable: false,
            title: 'First element index (0..n-1). Enter = Find(x).',
            onEnter: () => execute('find')
          },
          {
            ref: 'y',
            type: 'input',
            preset: 'compactInt',
            id: 'uf-y-input',
            label: 'y',
            placeholder: '6',
            defaultValue: '6',
            maxLength: 2,
            clearable: false,
            title: 'Second element index (0..n-1). Enter = Union(x, y).',
            onEnter: () => execute('union')
          },
          {
            ref: 'union',
            type: 'button',
            label: 'Union',
            color: 'emerald',
            title: 'Merge the equivalence classes containing x and y.',
            onClick: () => execute('union')
          },
          {
            ref: 'find',
            type: 'button',
            label: 'Find(x)',
            color: 'sky',
            title: 'Find the root representative of element x (with optional path compression).',
            onClick: () => execute('find')
          },
          {
            ref: 'connected',
            type: 'button',
            label: 'Connected?',
            color: 'purple',
            title: 'Check whether elements x and y belong to the same equivalence class.',
            onClick: () => execute('connected')
          },
          { type: 'divider' },
          {
            ref: 'preset',
            type: 'select',
            id: 'uf-preset-select',
            label: 'Preset',
            className: 'w-select-md',
            value: 'sample',
            options: presetOptions,
            title: 'Load a prebuilt Union-Find forest.',
            onChange: val => execute('preset', val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'indigo',
            title: 'Generate a random forest of equivalence classes.',
            onClick: () => execute('random')
          },
          {
            ref: 'reset',
            type: 'button',
            label: 'Reset',
            color: 'rose',
            title: 'Reset all elements into singleton equivalence classes (parent[i] = i).',
            onClick: () => execute('reset'),
            isDisabled: ({ domainState }) => domain.isAllSingletons(domainState),
            disabledTitle: 'Disabled: All elements are already singletons.'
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
            appId: 'unionfind',
            title: 'Undo the last Union-Find operation (Ctrl+Z).'
          }
        ],
        { engine, getState }
      );

      syncControls(getState());
      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        syncControls,
        handleElementClick(elementIndex, forceY = false) {
          const xInput = toolbar?.refs?.x?.input;
          const yInput = toolbar?.refs?.y?.input;
          if (forceY && yInput) {
            yInput.value = String(elementIndex);
            nextClickToY = false;
            return;
          }
          if (!nextClickToY && xInput) {
            xInput.value = String(elementIndex);
            nextClickToY = true;
          } else if (yInput) {
            yInput.value = String(elementIndex);
            nextClickToY = false;
          }
        },
        update(info) {
          syncControls(info?.domainState || getState());
          toolbar.update(info);
        }
      };
    }
  });
})(globalThis);
