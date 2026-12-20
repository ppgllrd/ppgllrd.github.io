(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const pt = AlgoStruct.domains.patriciatrie;

  function buildInitial() {
    const t = new pt.PatriciaTrie(null);
    const silent = { emit() {} };
    for (const w of pt.PRESETS[0].words) t.insert(w, silent);
    const rec = new core.TraceRecorder(t.root, pt.emptyMeta(), pt.descriptor.defaultStatus);
    return { state: t.root, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('patriciatrie', {
    descriptor: pt.descriptor,
    layoutEngine: pt.PatriciaLayout,
    sceneCompiler: pt.PatriciaSceneCompiler,
    initialViewOpts: {
      showEndBadges: true,
      showPrefixes: false,
      structView: false
    },
    viewOptionDefs: [
      { key: 'showEndBadges', label: 'End ●', title: 'Toggle end-of-word dot markers on nodes', relayout: false },
      { key: 'showPrefixes', label: 'Prefix', title: 'Toggle full accumulated prefix labels below nodes', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle memory struct layout [isEnd | label | children]', relayout: true }
    ],
    buildInitial,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = new core.TraceRecorder(domainState, pt.emptyMeta());
        rec.emit(restored, { meta: pt.emptyMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = pt.countStats(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Words Stored', value: String(stats.words) },
          { label: 'Patricia Nodes', value: String(stats.nodes) },
          { label: 'Plain Trie Nodes', value: `${stats.plainNodes} (saved ${stats.savedNodes})` },
          { label: 'Max Depth (h)', value: String(Math.max(0, stats.height)) },
          { label: 'Dictionary (sorted)', value: stats.wordList.length ? stats.wordList.join(', ') : '∅' }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || engine.isBusy()) return;
      if (payload.prefix) {
        toolbarApi?.setInputValue?.(payload.prefix);
        engine.setStatus?.(
          `Selected prefix "${payload.prefix}" (edge: "${payload.label}", isEnd: ${payload.isEnd}, words below: ${payload.wordCount}).`
        );
      } else {
        engine.setStatus?.(`Selected root node (∅, words stored: ${payload.wordCount ?? 0}).`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;

      const parseWords = (singleOnly = false, label = 'Search') => {
        const inputEl = toolbar?.refs?.word?.input;
        const raw = inputEl ? inputEl.value.trim() : '';
        if (!raw) {
          if (inputEl) ui.flashInputError(inputEl, 700);
          engine.setStatus('Please enter lowercase word(s) using letters a–z.');
          return null;
        }
        const parts = raw.split(/[\s,;]+/).filter(Boolean);
        if (singleOnly && parts.length > 1) {
          if (inputEl) ui.flashInputError(inputEl, 700);
          engine.setStatus(`${label} accepts a single word or prefix.`);
          return null;
        }
        const words = [];
        for (const p of parts) {
          const norm = pt.normalizeWord(p);
          if (!norm) {
            if (inputEl) ui.flashInputError(inputEl, 700);
            engine.setStatus(`Invalid word "${p}". Use letters a–z (max ${pt.MAX_WORD_LEN} chars).`);
            return null;
          }
          words.push(norm);
        }
        return words;
      };

      const handleInsert = () => {
        const words = parseWords(false, 'Insert');
        if (!words || engine.isBusy()) return;
        const prevState = getState();
        const t = new pt.PatriciaTrie(prevState);
        const rec = new core.TraceRecorder(t._snap(), pt.emptyMeta());
        let anyChanged = false;
        for (const w of words) {
          if (t.insert(w, rec, words.length > 1 ? `[${w}] ` : '')) anyChanged = true;
        }
        engine.runOperation(rec.snapshots, {
          nextState: t.root,
          instant,
          recordHistory: anyChanged,
          prevStateForHistory: prevState,
          clearInputsOnSuccess: true,
          logText: `Insert: ${words.join(', ')}`
        });
      };

      const handleDelete = () => {
        const words = parseWords(false, 'Delete');
        if (!words || engine.isBusy()) return;
        const prevState = getState();
        const t = new pt.PatriciaTrie(prevState);
        const rec = new core.TraceRecorder(t._snap(), pt.emptyMeta());
        let anyChanged = false;
        for (const w of words) {
          if (t.delete(w, rec, words.length > 1 ? `[${w}] ` : '')) anyChanged = true;
        }
        engine.runOperation(rec.snapshots, {
          nextState: t.root,
          instant,
          recordHistory: anyChanged,
          prevStateForHistory: prevState,
          clearInputsOnSuccess: true,
          logText: `Delete: ${words.join(', ')}`
        });
      };

      const handleSearch = () => {
        const words = parseWords(true, 'Search');
        if (!words || engine.isBusy()) return;
        const prevState = getState();
        const t = new pt.PatriciaTrie(prevState);
        const rec = new core.TraceRecorder(t._snap(), pt.emptyMeta());
        const found = t.search(words[0], rec);
        engine.runOperation(rec.snapshots, {
          nextState: t.root,
          instant,
          recordHistory: false,
          logText: `Search "${words[0]}" -> ${found ? 'Found' : 'Not found'}`
        });
      };

      const handlePrefix = () => {
        const words = parseWords(true, 'StartsWith');
        if (!words || engine.isBusy()) return;
        const prevState = getState();
        const t = new pt.PatriciaTrie(prevState);
        const rec = new core.TraceRecorder(t._snap(), pt.emptyMeta());
        const matches = t.startsWith(words[0], rec);
        engine.runOperation(rec.snapshots, {
          nextState: t.root,
          instant,
          recordHistory: false,
          logText: `Prefix "${words[0]}*" -> ${matches.length} match(es)`
        });
      };

      const handleLongest = () => {
        const words = parseWords(true, 'Longest Prefix');
        if (!words || engine.isBusy()) return;
        const prevState = getState();
        const t = new pt.PatriciaTrie(prevState);
        const rec = new core.TraceRecorder(t._snap(), pt.emptyMeta());
        const best = t.longestPrefix(words[0], rec);
        engine.runOperation(rec.snapshots, {
          nextState: t.root,
          instant,
          recordHistory: false,
          logText: `LongestPrefix "${words[0]}" -> ${best ?? 'none'}`
        });
      };

      const handleAllWords = () => {
        if (engine.isBusy()) return;
        const prevState = getState();
        const t = new pt.PatriciaTrie(prevState);
        const rec = new core.TraceRecorder(t._snap(), pt.emptyMeta());
        const list = t.allWords(rec);
        engine.runOperation(rec.snapshots, {
          nextState: t.root,
          instant,
          recordHistory: false,
          logText: `Words -> [${list.join(', ')}]`
        });
      };

      const handlePreset = presetId => {
        if (engine.isBusy()) return;
        const preset = pt.PRESETS.find(p => p.id === presetId) || pt.PRESETS[0];
        const prevState = getState();
        const t = new pt.PatriciaTrie(null);
        const silent = { emit() {} };
        for (const w of preset.words) t.insert(w, silent);
        const rec = new core.TraceRecorder(t.root, pt.emptyMeta(), `Loaded preset "${preset.name}".`);
        engine.runOperation(rec.snapshots, {
          nextState: t.root,
          instant: true,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Preset: ${preset.name}`
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const prevState = getState();
        const pool = pt.RANDOM_WORD_BANK.slice();
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        const chosen = pool.slice(0, 8).sort((a, b) => a.localeCompare(b));
        const t = new pt.PatriciaTrie(null);
        const rec = new core.TraceRecorder(t._snap(), pt.emptyMeta(), 'Building random Patricia Trie...');
        for (const w of chosen) t.insert(w, rec);
        engine.runOperation(rec.snapshots, {
          nextState: t.root,
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Random Patricia Trie (${chosen.join(', ')})`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevState = getState();
        const stats = pt.countStats(prevState);
        if (stats.words === 0 && stats.nodes <= 1) return;
        engine.pushHistory(prevState);
        engine.resetView(pt.createEmptyState(), 'Patricia Trie cleared. Ready.', 'Cleared Patricia Trie');
      };

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'word',
            type: 'input',
            preset: 'shortText',
            id: 'patricia-word-input',
            label: 'Word',
            className: 'w-entry-md',
            placeholder: 'romane, ruber',
            defaultValue: '',
            maxLength: 60,
            clearable: true,
            title: 'Lowercase word(s) separated by spaces or commas (a–z). Enter = Insert.',
            onEnter: handleInsert
          },
          {
            ref: 'insert',
            type: 'button',
            label: 'Insert',
            color: 'emerald',
            title: 'Insert word(s) with automatic edge splitting',
            onClick: handleInsert
          },
          {
            ref: 'delete',
            type: 'button',
            label: 'Delete',
            color: 'rose',
            title: 'Delete word(s), pruning leaves and merging unary edges',
            onClick: handleDelete
          },
          {
            ref: 'search',
            type: 'button',
            label: 'Search',
            color: 'sky',
            title: 'Search for an exact stored word',
            onClick: handleSearch
          },
          { type: 'divider' },
          {
            ref: 'prefix',
            type: 'button',
            label: 'StartsWith',
            color: 'teal',
            title: 'Autocomplete all words sharing this prefix (supports mid-edge matches)',
            onClick: handlePrefix
          },
          {
            ref: 'longest',
            type: 'button',
            label: 'Longest',
            color: 'cyan',
            title: 'Find the longest stored word that is a prefix of the query',
            onClick: handleLongest
          },
          {
            ref: 'words',
            type: 'button',
            label: 'Words',
            color: 'purple',
            title: 'Alphabetical DFS listing all stored words',
            onClick: handleAllWords
          },
          { type: 'divider' },
          {
            ref: 'preset',
            type: 'select',
            id: 'patricia-preset-select',
            label: 'Preset',
            className: 'w-select-md',
            value: 'romane',
            options: pt.PRESETS.map(p => ({ value: p.id, label: p.name })),
            title: 'Load a curated Patricia Trie word set.',
            onChange: val => handlePreset(val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'slate',
            title: 'Generate a random Patricia Trie from shared-prefix words',
            onClick: handleRandom
          },
          {
            ref: 'clear',
            type: 'button',
            label: 'Clear',
            color: 'rose',
            title: 'Remove all words (reset to empty root ∅)',
            onClick: handleClear,
            isDisabled: ({ domainState }) => pt.countStats(domainState).words === 0,
            disabledTitle: 'Disabled: Patricia Trie is already empty.'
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
            appId: 'patriciatrie',
            title: 'Undo the last Patricia Trie change (Ctrl+Z).'
          }
        ],
        { engine, getState }
      );

      const wordEl = toolbar.refs?.word?.input;
      if (wordEl) {
        wordEl.addEventListener('input', () => {
          wordEl.classList.remove('is-invalid');
          const lower = wordEl.value.toLowerCase();
          if (wordEl.value !== lower) wordEl.value = lower;
        });
      }

      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        setInputValue(val) {
          if (wordEl) {
            wordEl.classList.remove('is-invalid');
            wordEl.value = String(val ?? '');
          }
        },
        update(info) {
          toolbar.update(info);
        }
      };
    }
  });
})(globalThis);
