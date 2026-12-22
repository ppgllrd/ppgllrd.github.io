(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});
  const domain = AlgoStruct.domains.bitset;

  function toSnapshots(scenes, nextState) {
    return (scenes || []).map(snap => ({
      ...snap,
      state: snap.state || nextState
    }));
  }

  function buildInitialBitSet() {
    const state = domain.createEmptyState('sample');
    const model = domain.createModel(state);
    const snaps = model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: toSnapshots(snaps, model.getState())
    };
  }

  AlgoStruct.registerApp('bitset', {
    descriptor: domain.descriptor,
    layoutEngine: domain.BitSetLayout,
    sceneCompiler: domain.BitSetSceneCompiler,

    initialViewOpts: {
      showSetB: false
    },
    viewOptionDefs: [
      {
        key: 'showSetB',
        label: 'Show B',
        title: 'Keep companion set B bit array visible on canvas',
        relayout: true
      }
    ],

    buildInitial: buildInitialBitSet,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        return model.showCurrent('Undo successful.');
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('sample');
      const words = st.words || [];
      const elems = domain.toElements(words);
      const hexList = words.map((w, i) => `w[${i}]=${domain.formatHexByte(w)}`).join(' · ');
      const bElems = Array.isArray(st.bElements) ? st.bElements : Array.from(domain.COMPANION_B_DEFAULT);
      const bWordLen = Math.max(words.length, bElems.length ? domain.wordIndexOf(bElems[bElems.length - 1]) + 1 : 1);
      const bWords = domain.wordsFromElements(bElems, bWordLen).slice(0, domain.MAX_WORDS);
      const bHexList = bWords.map((w, i) => `w[${i}]=${domain.formatHexByte(w)}`).join(' · ');
      return {
        metaText: `size=${elems.length} · ${words.length}w`,
        rows: [
          { label: 'size() (popcount)', value: String(elems.length) },
          { label: 'words.length', value: `${words.length} (${words.length * domain.WORD_BITS} bits)` },
          { label: 'Elements', value: domain.formatSet(elems) },
          { label: 'words[] (hex)', value: hexList || '∅' },
          { label: 'Set B', value: domain.formatSet(bElems) },
          { label: 'B words[] (hex)', value: bHexList || '∅' }
        ]
      };
    },

    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || engine.isBusy()) return;
      if (Number.isInteger(payload.value)) {
        toolbarApi?.toggleValue?.(payload.value);
      }
    },

    onRecordRightClick(payload, engine, toolbarApi) {
      if (!payload || engine.isBusy()) return;
      if (Number.isInteger(payload.value)) {
        toolbarApi?.loadValue?.(payload.value);
      }
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;

      const syncControls = st => {
        if (!toolbar || !st) return;
        const bEl = toolbar.refs?.bInput?.input;
        if (bEl && document.activeElement !== bEl && Array.isArray(st.bElements)) {
          const nextStr = st.bElements.join(', ');
          if (bEl.value !== nextStr) {
            bEl.value = nextStr;
            bEl.classList.remove('is-invalid');
          }
        }
      };

      const readX = () => {
        const inputEl = toolbar?.refs?.x?.input;
        const raw = inputEl ? inputEl.value : '';
        const x = domain.normalizeValue(raw);
        if (x === null) {
          inputEl?.classList.add('is-invalid');
          engine.setStatus?.(`Enter an integer in [0..${domain.MAX_VALUE}].`);
          return null;
        }
        inputEl.classList.remove('is-invalid');
        inputEl.value = String(x);
        return x;
      };

      const readB = () => {
        const bEl = toolbar?.refs?.bInput?.input;
        const raw = bEl ? bEl.value : '';
        const parsed = domain.parseElementList(raw);
        if (parsed === null) {
          bEl?.classList.add('is-invalid');
          engine.setStatus?.(`Set B: enter comma-separated integers in [0..${domain.MAX_VALUE}].`);
          return null;
        }
        if (bEl) {
          bEl.classList.remove('is-invalid');
          bEl.value = parsed.join(', ');
        }
        return parsed;
      };

      const execute = (action, overrideVal) => {
        if (engine.isBusy()) return;
        const prevState = getState();
        const model = domain.createModel(prevState);

        let scenes = [];
        let isMutating = false;
        let forceInstant = false;
        let logText = '';

        if (action === 'set' || action === 'toggleDirect') {
          const x = overrideVal !== undefined ? overrideVal : readX();
          if (x === null) return;
          const wi = domain.wordIndexOf(x);
          const bi = domain.bitIndexOf(x);
          const isCurrentlySet = wi < prevState.words.length && ((prevState.words[wi] & (1 << bi)) !== 0);
          if (action === 'toggleDirect') {
            scenes = isCurrentlySet ? model.clearBit(x) : model.setBit(x);
            isMutating = true;
            logText = isCurrentlySet ? `clear(${x})` : `set(${x})`;
          } else {
            scenes = model.setBit(x);
            isMutating = !isCurrentlySet;
            logText = `set(${x})`;
          }
        } else if (action === 'clearBit') {
          const x = readX();
          if (x === null) return;
          const wi = domain.wordIndexOf(x);
          const bi = domain.bitIndexOf(x);
          const wasSet = wi < prevState.words.length && ((prevState.words[wi] & (1 << bi)) !== 0);
          scenes = model.clearBit(x);
          isMutating = wasSet;
          logText = `clear(${x})`;
        } else if (action === 'flip') {
          const x = readX();
          if (x === null) return;
          scenes = model.flipBit(x);
          isMutating = true;
          logText = `flip(${x})`;
        } else if (action === 'contains') {
          const x = readX();
          if (x === null) return;
          scenes = model.containsBit(x);
          isMutating = false;
          logText = `contains(${x})`;
        } else if (action === 'iterator') {
          scenes = model.iterate();
          isMutating = false;
          logText = 'iterator()';
        } else if (action === 'size') {
          scenes = model.querySize();
          isMutating = false;
          logText = 'size()';
        } else if (action === 'min') {
          scenes = model.queryMin();
          isMutating = false;
          logText = 'min()';
        } else if (action === 'max') {
          scenes = model.queryMax();
          isMutating = false;
          logText = 'max()';
        } else if (action === 'setB') {
          const parsedB = readB();
          if (parsedB === null) return;
          scenes = model.setSecondSet(parsedB);
          isMutating = true;
          logText = `setB(${domain.formatSet(parsedB)})`;
        } else if (action === 'setOp') {
          const parsedB = readB();
          if (parsedB === null) return;
          const opId = toolbar?.refs?.setOp?.select?.value || 'union';
          scenes = model.applySetOp(opId, parsedB);
          isMutating = true;
          logText = `setOp(${opId})`;
        } else if (action === 'preset') {
          const pId = overrideVal ?? toolbar?.refs?.preset?.select?.value ?? 'sample';
          scenes = model.selectPreset(pId);
          isMutating = true;
          forceInstant = true;
          const label = domain.PRESETS.find(p => p.id === pId)?.name || pId;
          logText = `Preset: ${label}`;
        } else if (action === 'random') {
          scenes = model.randomize();
          isMutating = true;
          forceInstant = true;
          logText = 'random()';
        } else if (action === 'clearAll') {
          if (domain.countBits(prevState.words) === 0) return;
          scenes = model.clearAll();
          isMutating = true;
          logText = 'clearAll()';
        }

        if (!scenes.length) return;
        const nextState = model.getState();
        engine.runOperation(toSnapshots(scenes, nextState), {
          instant: forceInstant || instant,
          recordHistory: isMutating,
          prevStateForHistory: prevState,
          nextState,
          logText
        });
      };

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'x',
            type: 'input',
            preset: 'int',
            id: 'bs-x-input',
            label: 'x',
            className: 'w-entry-xs',
            placeholder: '14',
            defaultValue: '14',
            maxLength: 2,
            clearable: false,
            title: 'Non-negative integer x (0..63). Enter = Set(x).',
            onEnter: () => execute('set')
          },
          {
            ref: 'setBtn',
            type: 'button',
            label: 'Set',
            color: 'emerald',
            title: 'Insert x by setting bit x (words[x >>> 3] |= 1 << (x & 7)).',
            onClick: () => execute('set')
          },
          {
            ref: 'clearBtn',
            type: 'button',
            label: 'Clear',
            color: 'rose',
            title: 'Remove x by clearing bit x (words[x >>> 3] &= ~(1 << (x & 7))).',
            onClick: () => execute('clearBit')
          },
          {
            ref: 'containsBtn',
            type: 'button',
            label: 'Contains',
            color: 'sky',
            title: 'Test whether bit x is 1 ((words[x >>> 3] & (1 << (x & 7))) != 0).',
            onClick: () => execute('contains')
          },
          {
            ref: 'flipBtn',
            type: 'button',
            label: 'Flip',
            color: 'amber',
            title: 'Toggle bit x using XOR (words[x >>> 3] ^= 1 << (x & 7)).',
            onClick: () => execute('flip')
          },
          { type: 'divider' },
          {
            ref: 'iteratorBtn',
            type: 'button',
            label: 'Iterator',
            color: 'teal',
            title: 'Yield each element whose bit is 1 in ascending order, skipping zero words.',
            onClick: () => execute('iterator')
          },
          {
            ref: 'sizeBtn',
            type: 'button',
            label: 'Size',
            color: 'indigo',
            title: 'Compute cardinality by summing popcount(words[i]).',
            onClick: () => execute('size')
          },
          {
            ref: 'minBtn',
            type: 'button',
            label: 'Min',
            color: 'violet',
            title: 'Find the smallest set bit (lowestOneBit in the first non-zero word).',
            onClick: () => execute('min')
          },
          {
            ref: 'maxBtn',
            type: 'button',
            label: 'Max',
            color: 'purple',
            title: 'Find the largest set bit (highestOneBit in the last non-zero word).',
            onClick: () => execute('max')
          },
          { type: 'divider' },
          {
            ref: 'bInput',
            type: 'input',
            preset: 'shortText',
            id: 'bs-b-input',
            label: 'B',
            className: 'w-entry-lg',
            maxLength: 80,
            defaultValue: domain.COMPANION_B_DEFAULT.join(', '),
            placeholder: 'e.g. 2, 5, 7, 13',
            title: 'Elements of companion set B (comma-separated integers 0..63). Enter = update B.',
            onEnter: () => execute('setB')
          },
          {
            ref: 'setOp',
            type: 'select',
            id: 'bs-setop-select',
            label: 'Op',
            className: 'w-select-sm',
            value: 'union',
            options: [
              { value: 'union', label: 'Union (|)' },
              { value: 'intersect', label: 'Intersect (&)' },
              { value: 'diff', label: 'Diff (& ~)' },
              { value: 'xor', label: 'XOR (^)' }
            ],
            title: 'Choose a word-by-word bitwise set operation against companion set B.',
            onChange: () => {}
          },
          {
            ref: 'applySetOpBtn',
            type: 'button',
            label: 'Apply vs B',
            color: 'cyan',
            title: 'Apply the selected bitwise operation word-by-word against the elements entered in B.',
            onClick: () => execute('setOp')
          },
          { type: 'divider' },
          {
            ref: 'preset',
            type: 'preset',
            id: 'bs-preset-select',
            label: 'Preset',
            className: 'w-select-md',
            value: 'sample',
            presets: domain.PRESETS,
            title: 'Load a prebuilt BitSet.',
            onSelect: preset => execute('preset', preset.id)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'slate',
            title: 'Generate a random BitSet.',
            onClick: () => execute('random')
          },
          {
            ref: 'clearAll',
            type: 'button',
            label: 'Clear',
            color: 'rose',
            title: 'Reset every word in words[] to 0.',
            onClick: () => execute('clearAll'),
            isDisabled: ({ domainState }) => domain.countBits(domainState?.words || []) === 0,
            disabledTitle: 'Disabled: BitSet is already empty.'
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
            appId: 'bitset',
            title: 'Undo the last BitSet change (Ctrl+Z).'
          }
        ],
        { engine, getState }
      );

      const xEl = toolbar.refs?.x?.input;
      if (xEl) {
        xEl.addEventListener('input', () => xEl.classList.remove('is-invalid'));
      }
      const bEl = toolbar.refs?.bInput?.input;
      if (bEl) {
        bEl.addEventListener('input', () => bEl.classList.remove('is-invalid'));
      }

      syncControls(getState());
      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        syncControls,
        loadValue(val) {
          if (xEl) {
            xEl.classList.remove('is-invalid');
            xEl.value = String(val);
          }
        },
        toggleValue(val) {
          if (xEl) {
            xEl.classList.remove('is-invalid');
            xEl.value = String(val);
          }
          execute('toggleDirect', val);
        },
        update(info) {
          syncControls(info?.domainState || getState());
          toolbar.update(info);
        }
      };
    }
  });
})(globalThis);
