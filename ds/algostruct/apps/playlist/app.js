(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const playlist = AlgoStruct.domains.playlist;

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample (Aurora, Coda, Echo)', songs: ['Aurora', 'Coda', 'Echo'], playingIdx: 0 },
    { id: 'sorted', name: 'Alphabetical (5 tracks)', songs: ['Aurora', 'Drift', 'Echo', 'Nova', 'Vesper'], playingIdx: 2 },
    { id: 'unsorted', name: 'Mixed Queue (4 tracks)', songs: ['Pulse', 'Aurora', 'Zenith', 'Echo'], playingIdx: 1 },
    { id: 'single', name: 'Single Track (Solo)', songs: ['Solo'], playingIdx: 0 },
    { id: 'empty', name: 'Empty Playlist', songs: [], playingIdx: -1 }
  ]);

  function buildPlaylistState(preset) {
    const items = (preset?.songs || []).map(name => new playlist.SongNode(name));
    if (!items.length) return playlist.EMPTY_PLAYLIST;
    const pIdx = Math.max(0, Math.min(items.length - 1, preset.playingIdx ?? 0));
    return new playlist.PlayListState(items, items[pIdx]?.id ?? null);
  }

  function buildInitialPlayList() {
    const state = buildPlaylistState(PRESETS[0]);
    const trace = playlist.createPlayListTrace(state);
    trace.visual(playlist.descriptor.defaultStatus, { statsState: state });
    return { state, snapshots: trace.snapshots };
  }

  AlgoStruct.registerApp('playlist', {
    descriptor: playlist.descriptor,
    layoutEngine: playlist.DoublyLinkedListLayout,
    sceneCompiler: playlist.PlayListSceneCompiler,
    initialViewOpts: { stepMode: false },
    viewOptionDefs: [],
    buildInitial: buildInitialPlayList,
    undo: {
      instant: true,
      buildSnapshots(restored) {
        const tr = playlist.createPlayListTrace(restored);
        tr.emit('Undo successful.', tr.nodes, {
          first: restored.items[0]?.id ?? null,
          playing: restored.playingId,
          statsState: restored,
          visualOnly: false
        });
        return tr.snapshots;
      }
    },
    getStats(domainState) {
      const size = playlist.ListUtils.getSize(domainState);
      const first = playlist.ListUtils.getFirst(domainState);
      const playing = playlist.ListUtils.getPlayingName(domainState);
      const seq = playlist.ListUtils.toArray(domainState);
      const sorted = playlist.ListUtils.isSorted(domainState);

      return {
        metaText: `Size: ${size} | First: ${first ?? 'NULL'} | Playing: ${playing ?? 'NULL'}`,
        rows: [
          { label: 'Count', value: `${size} node${size === 1 ? '' : 's'}` },
          { label: 'p_first', value: first ?? 'NULL' },
          { label: 'p_playing', value: playing ?? 'NULL' },
          { label: 'Alphabetical', value: sorted ? 'Yes' : 'No' },
          { label: 'Sequence', value: seq.length ? seq.join(' <-> ') : 'empty' }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.name === 'string') {
        toolbarApi?.setTargetInput(payload.name);
        engine.setStatus(`Copied "${payload.name}" into Target input.`);
      }
    },
    onRecordRightClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.name === 'string') {
        toolbarApi?.setSongInput(payload.name);
        engine.setStatus(`Copied "${payload.name}" into Song input.`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const songCtrl = ui.createLabeledInput({
        preset: 'shortText',
        id: 'playlist-song-input',
        label: 'Song',
        maxLength: 24,
        placeholder: 'song title',
        title: 'Song title (max 24 chars). Enter = Insert end.',
        onEnter: () => handleInsertEnd()
      });

      const targetCtrl = ui.createLabeledInput({
        preset: 'shortText',
        id: 'playlist-target-input',
        label: 'Target',
        maxLength: 24,
        placeholder: 'existing song',
        title: 'Existing song title used by Insert after / Insert before.'
      });

      const readRequired = (ctrl, label) => {
        const trimmed = ctrl.input.value.trim();
        if (!trimmed) {
          ui.flashInputError(ctrl.input, 600);
          engine.setStatus(`Please enter a ${label}.`);
          return null;
        }
        return trimmed;
      };

      const runModelOp = (fn, opts) => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const model = new playlist.PlayListModel(domainState);
        const trace = playlist.createPlayListTrace(domainState);
        const res = fn(model, trace);
        const logMsg = typeof opts.logText === 'function' ? opts.logText(res) : opts.logText;

        engine.runOperation(trace.snapshots, {
          nextState: model.state,
          instant,
          recordHistory: opts.recordHistory,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: opts.clearInputs,
          logText: logMsg
        });
      };

      const handleInsertFront = () => {
        const song = readRequired(songCtrl, 'song name');
        if (!song) return;
        runModelOp((m, tr) => m.insertFront(song, tr), {
          recordHistory: true,
          clearInputs: true,
          logText: `Insert front "${song}"`
        });
      };

      const handleInsertEnd = () => {
        const song = readRequired(songCtrl, 'song name');
        if (!song) return;
        runModelOp((m, tr) => m.insertEnd(song, tr), {
          recordHistory: true,
          clearInputs: true,
          logText: `Insert end "${song}"`
        });
      };

      const handleInsertOrder = () => {
        if (!playlist.ListUtils.isSorted(getState())) return;
        const song = readRequired(songCtrl, 'song name');
        if (!song) return;
        runModelOp((m, tr) => m.insertOrder(song, tr), {
          recordHistory: true,
          clearInputs: true,
          logText: `Insert in order "${song}"`
        });
      };

      const handleInsertRelative = after => {
        const song = readRequired(songCtrl, 'song name');
        const target = readRequired(targetCtrl, 'target song');
        if (!song || !target) return;
        runModelOp((m, tr) => m.insertRelative(song, target, after, tr), {
          recordHistory: true,
          clearInputs: true,
          logText: ok => `${after ? 'Insert after' : 'Insert before'} "${target}" ("${song}") -> ${ok}`
        });
      };

      const handleDeleteFront = () => {
        runModelOp((m, tr) => m.deleteFront(tr), {
          recordHistory: true,
          logText: removed => (removed !== null ? `Delete front ("${removed}")` : null)
        });
      };

      const handleDeleteSong = () => {
        const song = readRequired(songCtrl, 'song name');
        if (!song) return;
        runModelOp((m, tr) => m.deleteSong(song, tr), {
          recordHistory: true,
          clearInputs: true,
          logText: ok => `Delete song "${song}" -> ${ok}`
        });
      };

      const handleMovePlaying = dir => {
        runModelOp((m, tr) => m.movePlaying(dir, tr), {
          recordHistory: true,
          logText: ok => (ok ? (dir > 0 ? 'Next song' : 'Previous song') : null)
        });
      };

      const handlePlayingSong = () => {
        runModelOp((m, tr) => m.playingSong(tr), {
          recordHistory: false,
          logText: s => (s ? `Playing -> "${s}"` : null)
        });
      };

      const handlePrint = () => {
        runModelOp((m, tr) => m.printList(tr), {
          recordHistory: false,
          logText: 'Print playlist'
        });
      };

      const handleSort = () => {
        const hadItems = getState().items.length > 0;
        runModelOp((m, tr) => m.sortList(tr), {
          recordHistory: hadItems,
          logText: hadItems ? 'Sort playlist' : null
        });
      };

      const handleDeleteAll = () => {
        const hadItems = getState().items.length > 0;
        runModelOp((m, tr) => m.deleteAll(tr), {
          recordHistory: hadItems,
          logText: hadItems ? 'Delete all' : null
        });
      };

      const handleNew = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tr = playlist.createPlayListTrace(playlist.EMPTY_PLAYLIST);
        tr.emit('A new PlayList object is allocated with p_first and p_playing set to NULL.', [], {
          first: null,
          playing: null,
          statsState: playlist.EMPTY_PLAYLIST,
          visualOnly: false
        });
        engine.runOperation(tr.snapshots, {
          nextState: playlist.EMPTY_PLAYLIST,
          instant: true,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: 'New empty playlist'
        });
      };

      const handleBuildRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const pool = ['Aurora', 'Blue Sky', 'Coda', 'Drift', 'Echo', 'Fable', 'Glow'];
        const length = 1 + Math.floor(Math.random() * 4);
        const names = [...pool].sort(() => Math.random() - 0.5).slice(0, length);
        if (Math.random() < 1 / 3) names.sort((a, b) => a.localeCompare(b));
        const items = names.map(nm => new playlist.SongNode(nm));
        const nextState = new playlist.PlayListState(items, items[0]?.id ?? null);
        const tr = playlist.createPlayListTrace(nextState);
        tr.visual('Visualization only: a random playlist is displayed.', { statsState: nextState });

        engine.runOperation(tr.snapshots, {
          nextState,
          instant: true,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Build random [${names.join(', ')}]`
        });
      };

      const handlePreset = preset => {
        if (engine.isBusy()) return false;
        const domainState = getState();
        const nextState = buildPlaylistState(preset);
        const tr = playlist.createPlayListTrace(nextState);
        tr.visual(`Loaded preset "${preset.name}".`, { statsState: nextState });
        engine.runOperation(tr.snapshots, {
          nextState,
          instant: true,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Preset "${preset.name}"`
        });
      };

      const presetCtrl = ui.createPresetControl({
        presets: PRESETS,
        id: 'playlist-preset-select',
        getState,
        onSelect: handlePreset
      });

      const insertFrontBtn = ui.createBtn({
        label: 'Insert front',
        color: 'emerald',
        title: 'Insert song at the front of the playlist',
        onClick: handleInsertFront
      });
      const insertEndBtn = ui.createBtn({
        label: 'Insert end',
        color: 'emerald',
        title: 'Insert song at the end of the playlist',
        onClick: handleInsertEnd
      });
      const insertOrderBtn = ui.createBtn({
        label: 'Insert in order',
        color: 'sky',
        title: 'Insert a new song in alphabetical order',
        onClick: handleInsertOrder
      });
      const insertAfterBtn = ui.createBtn({
        label: 'Insert after',
        color: 'sky',
        title: 'Insert song immediately after the target song',
        onClick: () => handleInsertRelative(true)
      });
      const insertBeforeBtn = ui.createBtn({
        label: 'Insert before',
        color: 'sky',
        title: 'Insert song immediately before the target song',
        onClick: () => handleInsertRelative(false)
      });
      const delFrontBtn = ui.createBtn({
        label: 'Delete front',
        color: 'rose',
        title: 'Delete the first song in the playlist',
        onClick: handleDeleteFront
      });
      const delSongBtn = ui.createBtn({
        label: 'Delete song',
        color: 'rose',
        title: 'Delete the specified song from the playlist',
        onClick: handleDeleteSong
      });

      const prevBtn = ui.createBtn({
        label: 'Previous',
        color: 'violet',
        title: 'Move p_playing to the previous song',
        onClick: () => handleMovePlaying(-1)
      });
      const nextBtn = ui.createBtn({
        label: 'Next',
        color: 'violet',
        title: 'Move p_playing to the next song',
        onClick: () => handleMovePlaying(1)
      });
      const playingBtn = ui.createBtn({
        label: 'Playing song',
        color: 'violet',
        title: 'Show the currently playing song',
        onClick: handlePlayingSong
      });

      const printBtn = ui.createBtn({
        label: 'Print',
        color: 'slate',
        title: 'Traverse and print all songs in the playlist',
        onClick: handlePrint
      });
      const sortBtn = ui.createBtn({
        label: 'Sort',
        color: 'slate',
        title: 'Sort the playlist alphabetically',
        onClick: handleSort
      });
      const delAllBtn = ui.createBtn({
        label: 'Delete all',
        color: 'slate',
        title: 'Delete all songs from the playlist',
        onClick: handleDeleteAll
      });
      const newBtn = ui.createBtn({
        label: 'New',
        color: 'amber',
        title: 'Create a new empty playlist',
        onClick: handleNew
      });
      const randomBtn = ui.createBtn({
        label: 'Build random',
        color: 'amber',
        title: 'Generate a random sample playlist',
        onClick: handleBuildRandom
      });

      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'playlist', engine, getState });

      const baseButtons = [
        insertFrontBtn,
        insertEndBtn,
        insertAfterBtn,
        insertBeforeBtn,
        delFrontBtn,
        delSongBtn,
        prevBtn,
        nextBtn,
        playingBtn,
        printBtn,
        sortBtn,
        delAllBtn,
        newBtn,
        randomBtn
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        songCtrl.wrapper,
        targetCtrl.wrapper,
        insertFrontBtn,
        insertEndBtn,
        insertOrderBtn,
        insertAfterBtn,
        insertBeforeBtn,
        delFrontBtn,
        delSongBtn,
        ui.createDivider(),
        prevBtn,
        nextBtn,
        playingBtn,
        ui.createDivider(),
        presetCtrl.wrapper,
        printBtn,
        sortBtn,
        delAllBtn,
        newBtn,
        randomBtn,
        instantCtrl.wrapper,
        ui.createDivider(),
        undoBtn
      ]);

      return {
        element: row,
        clearInputs() {
          songCtrl.input.value = '';
          targetCtrl.input.value = '';
        },
        setSongInput(val) {
          songCtrl.input.value = val;
        },
        setTargetInput(val) {
          targetCtrl.input.value = val;
        },
        update({ isBusy, canUndo, domainState }) {
          for (const b of baseButtons) b.disabled = isBusy;
          const size = playlist.ListUtils.getSize(domainState);
          const isEmpty = size === 0;
          const sortedOk = playlist.ListUtils.isSorted(domainState);
          const emptyHint = 'Disabled: the playlist is empty.';
          ui.setBtnAvailability(
            insertOrderBtn,
            isBusy,
            !sortedOk,
            'Disabled: playlist is not sorted alphabetically.'
          );
          ui.setBtnAvailability(insertAfterBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(insertBeforeBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(delFrontBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(delSongBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(prevBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(nextBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(playingBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(printBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(
            sortBtn,
            isBusy,
            size < 2 || sortedOk,
            isEmpty
              ? emptyHint
              : size === 1
                ? 'Disabled: add another song to sort.'
                : 'Disabled: playlist is already sorted alphabetically.'
          );
          ui.setBtnAvailability(delAllBtn, isBusy, isEmpty, 'Disabled: the playlist is already empty.');
          presetCtrl.sync(domainState, isBusy);
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
