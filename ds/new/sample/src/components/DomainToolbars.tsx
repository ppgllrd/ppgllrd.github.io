import { useState } from 'react';
import { TraceRecorder } from '../core/trace';
import type { VisualizerEngineHandle } from '../core/types';
import {
  AVLNode,
  type AVLTraceMeta,
  AVLTree,
  emptyAVLMeta
} from '../domains/avl/model';
import type { AVLViewOptions } from '../domains/avl/layout';
import {
  EMPTY_PLAYLIST,
  ListUtils,
  PlayListModel,
  PlayListState,
  SongNode,
  createPlayListTrace
} from '../domains/playlist/model';
import type { PlayListViewOptions } from '../domains/playlist/layout';
import {
  type HeapItem,
  type HeapTraceMeta,
  MinHeapModel,
  emptyHeapMeta
} from '../domains/heap/model';
import type { HeapViewOptions } from '../domains/heap/layout';
import {
  EMPTY_SLL_ITEMS,
  SINGLY_VISUAL,
  SinglyLinkedListModel,
  SinglyListNode,
  SinglyListUtils,
  SinglySnapshotRecorder,
  type SinglyListState,
  type SinglyTraceMeta
} from '../domains/singly/model';
import type { SinglyViewOptions } from '../domains/singly/layout';

/* ============================================================================
 * AVL TREE TOOLBAR
 * ========================================================================== */
interface AVLToolbarProps {
  inputValue: string;
  onInputChange: (v: string) => void;
  instant: boolean;
  onInstantChange: (v: boolean) => void;
  isBusy: boolean;
  canUndo: boolean;
  domainState: AVLNode | null;
  engine: VisualizerEngineHandle<AVLNode | null, AVLTraceMeta, AVLViewOptions>;
}

export function AVLToolbar({
  inputValue,
  onInputChange,
  instant,
  onInstantChange,
  isBusy,
  canUndo,
  domainState,
  engine
}: AVLToolbarProps) {
  const [inputError, setInputError] = useState(false);

  const flashError = (msg: string) => {
    setInputError(true);
    engine.setStatus(msg);
    setTimeout(() => setInputError(false), 750);
  };

  const parseInputValues = (singleOnly = false): number[] | null => {
    const raw = inputValue.trim();
    if (!raw) {
      flashError('Please enter an integer first.');
      return null;
    }
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    if (singleOnly && parts.length > 1) {
      flashError('Search accepts a single integer.');
      return null;
    }
    const values: number[] = [];
    for (const p of parts) {
      if (!/^-?\d+$/.test(p)) {
        flashError(`Invalid integer: "${p}"`);
        return null;
      }
      const num = parseInt(p, 10);
      if (num < -9999 || num > 99999) {
        flashError('Values must be between -9999 and 99999.');
        return null;
      }
      values.push(num);
    }
    return values;
  };

  const handleInsert = () => {
    const values = parseInputValues(false);
    if (!values || engine.isBusy()) return;
    const tree = new AVLTree(domainState);
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(tree.root, emptyAVLMeta());
    for (const v of values) tree.insert(v, recorder);
    engine.runOperation(recorder.snapshots, {
      nextState: tree.root,
      instant,
      recordHistory: true,
      prevStateForHistory: domainState,
      clearInputsOnSuccess: true,
      logText: `Insert: ${values.join(', ')}`
    });
  };

  const handleDelete = () => {
    const values = parseInputValues(false);
    if (!values || engine.isBusy()) return;
    const tree = new AVLTree(domainState);
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(tree.root, emptyAVLMeta());
    for (const v of values) tree.delete(v, recorder);
    engine.runOperation(recorder.snapshots, {
      nextState: tree.root,
      instant,
      recordHistory: true,
      prevStateForHistory: domainState,
      clearInputsOnSuccess: true,
      logText: `Delete: ${values.join(', ')}`
    });
  };

  const handleSearch = () => {
    const values = parseInputValues(true);
    if (!values || engine.isBusy()) return;
    const tree = new AVLTree(domainState);
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(tree.root, emptyAVLMeta());
    tree.search(values[0], recorder);
    engine.runOperation(recorder.snapshots, {
      nextState: tree.root,
      instant,
      recordHistory: false,
      clearInputsOnSuccess: true,
      logText: `Search: ${values[0]}`
    });
  };

  const runDemo = (
    setupValues: number[],
    actionFn: (tree: AVLTree, rec: TraceRecorder<AVLNode | null, AVLTraceMeta>) => void,
    setupMsg: string,
    logMsg: string
  ) => {
    if (engine.isBusy()) return;
    const tree = new AVLTree(null);
    const silent = { emit() {} };
    for (const v of setupValues) tree.insert(v, silent);
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(tree.root, emptyAVLMeta(), setupMsg);
    actionFn(tree, recorder);
    engine.runOperation(recorder.snapshots, {
      nextState: tree.root,
      instant: false,
      recordHistory: true,
      prevStateForHistory: domainState,
      logText: logMsg
    });
  };

  const handleRandom = () => {
    if (engine.isBusy()) return;
    const tree = new AVLTree(null);
    const values = new Set<number>();
    while (values.size < 12) values.add(Math.floor(Math.random() * 99) + 1);
    const arr = [...values];
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
    for (const v of arr) tree.insert(v, recorder);
    engine.runOperation(recorder.snapshots, {
      nextState: tree.root,
      instant,
      recordHistory: true,
      prevStateForHistory: domainState,
      logText: `Random tree (${arr.join(', ')})`
    });
  };

  const handleUndo = () => {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (restored === undefined) return;
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(domainState, emptyAVLMeta());
    recorder.emit(restored, { meta: emptyAVLMeta(), text: 'Undo successful.' });
    engine.runOperation(recorder.snapshots, {
      nextState: restored,
      instant: false,
      recordHistory: false,
      logText: 'Undo'
    });
  };

  const handleClear = () => {
    if (engine.isBusy()) return;
    if (domainState !== null) {
      engine.pushHistory(domainState);
      engine.resetView(null, 'Tree cleared. Ready.', 'Cleared tree');
    } else {
      engine.resetView(null, 'Tree cleared. Ready.');
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="sr-only" htmlFor="avl-value-input">
        Integer value(s)
      </label>
      <input
        id="avl-value-input"
        type="text"
        value={inputValue}
        onChange={e => onInputChange(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') handleInsert();
        }}
        placeholder="e.g. 25 or 10,20,30"
        title="Enter an integer or comma-separated integers (Enter = Insert)"
        className={`w-36 rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none ${
          inputError
            ? 'animate-shake-error border-rose-600'
            : 'border-slate-300 dark:border-slate-600 focus:border-sky-600'
        }`}
      />
      <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={handleInsert}>
        Insert
      </Btn>
      <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={handleDelete}>
        Delete
      </Btn>
      <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={handleSearch}>
        Search
      </Btn>

      <Divider />

      <Btn
        color="bg-purple-700 hover:bg-purple-600"
        disabled={isBusy}
        onClick={() =>
          runDemo(
            [30, 20],
            (t, r) => t.insert(10, r),
            'Setup: 30 -> 20. Next: Insert 10 (LL Case -> Right Rotation)',
            'Demo: Right Rotation (LL)'
          )
        }
      >
        Right
      </Btn>
      <Btn
        color="bg-purple-700 hover:bg-purple-600"
        disabled={isBusy}
        onClick={() =>
          runDemo(
            [30, 10],
            (t, r) => t.insert(20, r),
            'Setup: 30 -> 10. Next: Insert 20 (LR Case -> Double Rotation)',
            'Demo: Left-Right Rotation (LR)'
          )
        }
      >
        Left-Right
      </Btn>
      <Btn
        color="bg-purple-700 hover:bg-purple-600"
        disabled={isBusy}
        onClick={() =>
          runDemo(
            [10, 20],
            (t, r) => t.insert(30, r),
            'Setup: 10 -> 20. Next: Insert 30 (RR Case -> Left Rotation)',
            'Demo: Left Rotation (RR)'
          )
        }
      >
        Left
      </Btn>
      <Btn
        color="bg-purple-700 hover:bg-purple-600"
        disabled={isBusy}
        onClick={() =>
          runDemo(
            [10, 30],
            (t, r) => t.insert(20, r),
            'Setup: 10 -> 30. Next: Insert 20 (RL Case -> Double Rotation)',
            'Demo: Right-Left Rotation (RL)'
          )
        }
      >
        Right-Left
      </Btn>
      <Btn
        color="bg-purple-700 hover:bg-purple-600"
        disabled={isBusy}
        onClick={() =>
          runDemo(
            [20, 10, 30, 40],
            (t, r) => t.delete(10, r),
            'Setup: [20, 10, 30, 40]. Next: Delete 10 (Triggers Left Rotation at 20)',
            'Demo: Delete triggering rotation'
          )
        }
      >
        Del Rot
      </Btn>

      <Divider />

      <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={handleRandom}>
        Random
      </Btn>
      <InstantToggle checked={instant} onChange={onInstantChange} />

      <Divider />

      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={handleUndo}>
        Undo
      </Btn>
      <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={handleClear}>
        Clear
      </Btn>
    </div>
  );
}

/* ============================================================================
 * SINGLY LINKED LIST TOOLBAR
 * ========================================================================== */
interface SinglyToolbarProps {
  valueInput: string;
  onValueChange: (v: string) => void;
  indexInput: string;
  onIndexChange: (v: string) => void;
  instant: boolean;
  onInstantChange: (v: boolean) => void;
  isBusy: boolean;
  canUndo: boolean;
  domainState: SinglyListState;
  engine: VisualizerEngineHandle<SinglyListState, SinglyTraceMeta, SinglyViewOptions>;
}

export function SinglyToolbar({
  valueInput,
  onValueChange,
  indexInput,
  onIndexChange,
  instant,
  onInstantChange,
  isBusy,
  canUndo,
  domainState,
  engine
}: SinglyToolbarProps) {
  const [valErr, setValErr] = useState(false);
  const [idxErr, setIdxErr] = useState(false);

  const flashErr = (setter: (b: boolean) => void, msg: string) => {
    setter(true);
    engine.setStatus(msg);
    setTimeout(() => setter(false), 600);
  };

  const parseVal = (): number | null => {
    const raw = valueInput.trim();
    if (!raw || !/^-?\d+$/.test(raw)) {
      flashErr(setValErr, 'Please enter a valid integer value.');
      return null;
    }
    const num = parseInt(raw, 10);
    if (num < -9999 || num > 99999) {
      flashErr(setValErr, 'Value must be between -9999 and 99999.');
      return null;
    }
    return num;
  };

  const parseIdx = (allowEnd: boolean): number | null => {
    const size = domainState.length;
    const maxAllowed = allowEnd ? size : size - 1;
    const raw = indexInput.trim();

    if (!allowEnd && size === 0) {
      flashErr(setIdxErr, 'List is empty.');
      return null;
    }
    if (!raw || !/^-?\d+$/.test(raw)) {
      flashErr(setIdxErr, `Please enter a valid index (0..${maxAllowed}).`);
      return null;
    }
    const idx = parseInt(raw, 10);
    if (idx < 0 || idx > maxAllowed) {
      flashErr(setIdxErr, `Index out of bounds (expected 0..${maxAllowed}).`);
      return null;
    }
    return idx;
  };

  const runOp = <T,>(
    fn: (model: SinglyLinkedListModel, recorder: SinglySnapshotRecorder) => T,
    opts: {
      instant?: boolean;
      recordHistory: boolean;
      clearInputs?: boolean;
      logText: string | null | ((res: T) => string | null);
    }
  ) => {
    if (engine.isBusy()) return;
    const model = new SinglyLinkedListModel(domainState);
    const recorder = new SinglySnapshotRecorder(domainState);
    const result = fn(model, recorder);
    const logMsg = typeof opts.logText === 'function' ? opts.logText(result) : opts.logText;

    if (opts.clearInputs) {
      onValueChange('');
      onIndexChange('');
    }

    engine.runOperation(recorder.snapshots, {
      instant: opts.instant ?? instant,
      recordHistory: opts.recordHistory,
      prevStateForHistory: domainState,
      logText: logMsg
    });
  };

  const handleAppend = () => {
    if (engine.isBusy()) return;
    const val = parseVal();
    if (val === null) return;
    runOp((m, r) => m.append(val, r), {
      recordHistory: true,
      clearInputs: true,
      logText: `Append(${val})`
    });
  };

  const handlePrepend = () => {
    if (engine.isBusy()) return;
    const val = parseVal();
    if (val === null) return;
    runOp((m, r) => m.prepend(val, r), {
      recordHistory: true,
      clearInputs: true,
      logText: `Prepend(${val})`
    });
  };

  const handleInsert = () => {
    if (engine.isBusy()) return;
    const idx = parseIdx(true);
    const val = parseVal();
    if (idx === null || val === null) return;
    runOp((m, r) => m.insert(idx, val, r), {
      recordHistory: true,
      clearInputs: true,
      logText: `Insert(${idx}, ${val})`
    });
  };

  const handleSortedInsert = () => {
    if (engine.isBusy() || !SinglyListUtils.isSortedAscending(domainState)) return;
    const val = parseVal();
    if (val === null) return;
    runOp((m, r) => m.sortedInsert(val, r), {
      recordHistory: true,
      clearInputs: true,
      logText: `SortedInsert(${val})`
    });
  };

  const handleGet = () => {
    if (engine.isBusy()) return;
    const idx = parseIdx(false);
    if (idx === null) return;
    runOp((m, r) => m.get(idx, r), {
      recordHistory: false,
      logText: got => `Get(${idx}) -> ${got}`
    });
  };

  const handleSet = () => {
    if (engine.isBusy()) return;
    const idx = parseIdx(false);
    const val = parseVal();
    if (idx === null || val === null) return;
    runOp((m, r) => m.set(idx, val, r), {
      recordHistory: true,
      clearInputs: true,
      logText: `Set(${idx}, ${val})`
    });
  };

  const handleDelete = () => {
    if (engine.isBusy()) return;
    const idx = parseIdx(false);
    if (idx === null) return;
    runOp((m, r) => m.deleteAt(idx, r), {
      recordHistory: true,
      clearInputs: true,
      logText: removed => `Delete(${idx}) -> ${removed}`
    });
  };

  const handleSize = () => {
    if (engine.isBusy()) return;
    runOp((m, r) => m.length(r), {
      recordHistory: false,
      logText: size => `Size() -> ${size}`
    });
  };

  const handleNew = () => {
    if (engine.isBusy()) return;
    const recorder = new SinglySnapshotRecorder(EMPTY_SLL_ITEMS);
    recorder.emit('Visualization only: a new empty list has been initialized for practice.', [], {
      firstId: null,
      statsItems: EMPTY_SLL_ITEMS,
      preserveLinks: true
    });
    engine.runOperation(recorder.snapshots, {
      instant: true,
      recordHistory: true,
      prevStateForHistory: domainState,
      logText: 'New() -> empty list'
    });
  };

  const handleClear = () => {
    if (engine.isBusy()) return;
    const hadItems = domainState.length > 0;
    runOp((m, r) => m.clear(r), {
      recordHistory: hadItems,
      logText: 'Clear()'
    });
  };

  const handleBuildRandom = () => {
    if (engine.isBusy()) return;
    const sz = Math.floor(Math.random() * SINGLY_VISUAL.random.sizeRange) + SINGLY_VISUAL.random.minSize;
    const vals: number[] = [];
    while (vals.length < sz) {
      const v = Math.floor(Math.random() * SINGLY_VISUAL.random.valueRange) + SINGLY_VISUAL.random.minValue;
      if (!vals.includes(v)) vals.push(v);
    }
    if (Math.random() < SINGLY_VISUAL.random.sortedProbability) vals.sort((a, b) => a - b);

    const nextItems: SinglyListState = Object.freeze(vals.map(v => new SinglyListNode(v)));
    const model = new SinglyLinkedListModel(nextItems);
    const recorder = new SinglySnapshotRecorder(nextItems);
    recorder.emit(
      'Visualization only: a random sample list has been created for practice.',
      model.buildBaseNodes(),
      {
        statsItems: nextItems,
        preserveLinks: true
      }
    );

    engine.runOperation(recorder.snapshots, {
      instant: true,
      recordHistory: true,
      prevStateForHistory: domainState,
      logText: `Build Random [${vals.join(', ')}]`
    });
  };

  const handleUndo = () => {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (!restored) return;
    const model = new SinglyLinkedListModel(restored);
    const recorder = new SinglySnapshotRecorder(restored);
    recorder.emit('Undo successful.', model.buildBaseNodes(), {
      statsItems: restored,
      visualOnly: false,
      preserveLinks: true
    });
    engine.runOperation(recorder.snapshots, {
      instant: true,
      recordHistory: false,
      logText: 'Undo'
    });
  };

  const sortedOk = SinglyListUtils.isSortedAscending(domainState);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <span>Value</span>
        <input
          id="singly-value-input"
          type="text"
          value={valueInput}
          onChange={e => onValueChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') handleAppend();
          }}
          placeholder="value"
          title="Integer value (-9999..99999). Press Enter to Append."
          className={`w-20 rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none ${
            valErr
              ? 'animate-shake-error border-rose-600'
              : 'border-slate-300 dark:border-slate-600 focus:border-sky-600'
          }`}
        />
      </label>

      <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <span>Index</span>
        <input
          id="singly-index-input"
          type="text"
          value={indexInput}
          onChange={e => onIndexChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              if (valueInput.trim() !== '') handleInsert();
              else handleGet();
            }
          }}
          placeholder="index"
          title="0-based index. Press Enter to Insert (if Value set) or Get."
          className={`w-16 rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none ${
            idxErr
              ? 'animate-shake-error border-rose-600'
              : 'border-slate-300 dark:border-slate-600 focus:border-sky-600'
          }`}
        />
      </label>

      <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={handleAppend}>
        Append
      </Btn>
      <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={handlePrepend}>
        Prepend
      </Btn>
      <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={handleInsert}>
        Insert
      </Btn>
      <Btn
        color="bg-sky-700 hover:bg-sky-600"
        disabled={isBusy || !sortedOk}
        title={
          sortedOk
            ? 'Sorted Insert: insert value preserving ascending order'
            : 'Disabled: the current list is not sorted ascending'
        }
        onClick={handleSortedInsert}
      >
        Sorted Insert
      </Btn>
      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy} onClick={handleGet}>
        Get
      </Btn>
      <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={handleSet}>
        Set
      </Btn>
      <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={handleDelete}>
        Delete
      </Btn>
      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy} onClick={handleSize}>
        Size
      </Btn>

      <Divider />

      <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={handleNew}>
        New
      </Btn>
      <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={handleClear}>
        Clear
      </Btn>
      <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={handleBuildRandom}>
        Build Random
      </Btn>
      <InstantToggle checked={instant} onChange={onInstantChange} />

      <Divider />

      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={handleUndo}>
        Undo
      </Btn>
    </div>
  );
}

/* ============================================================================
 * PLAYLIST TOOLBAR
 * ========================================================================== */
interface PlayListToolbarProps {
  songInput: string;
  onSongChange: (v: string) => void;
  targetInput: string;
  onTargetChange: (v: string) => void;
  instant: boolean;
  onInstantChange: (v: boolean) => void;
  isBusy: boolean;
  canUndo: boolean;
  domainState: PlayListState;
  engine: VisualizerEngineHandle<PlayListState, any, PlayListViewOptions>;
}

export function PlayListToolbar({
  songInput,
  onSongChange,
  targetInput,
  onTargetChange,
  instant,
  onInstantChange,
  isBusy,
  canUndo,
  domainState,
  engine
}: PlayListToolbarProps) {
  const [songErr, setSongErr] = useState(false);
  const [targetErr, setTargetErr] = useState(false);

  const readRequired = (val: string, label: string, setErr: (b: boolean) => void): string | null => {
    const trimmed = val.trim();
    if (!trimmed) {
      setErr(true);
      engine.setStatus(`Please enter a ${label}.`);
      setTimeout(() => setErr(false), 600);
      return null;
    }
    return trimmed;
  };

  const runModelOp = <T,>(
    fn: (model: PlayListModel, trace: ReturnType<typeof createPlayListTrace>) => T,
    opts: {
      recordHistory: boolean;
      clearInputs?: boolean;
      logText: string | null | ((res: T) => string | null);
    }
  ) => {
    if (engine.isBusy()) return;
    const model = new PlayListModel(domainState);
    const trace = createPlayListTrace(domainState);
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
    const song = readRequired(songInput, 'song name', setSongErr);
    if (!song) return;
    runModelOp((m, tr) => m.insertFront(song, tr), {
      recordHistory: true,
      clearInputs: true,
      logText: `Insert front "${song}"`
    });
  };

  const handleInsertEnd = () => {
    const song = readRequired(songInput, 'song name', setSongErr);
    if (!song) return;
    runModelOp((m, tr) => m.insertEnd(song, tr), {
      recordHistory: true,
      clearInputs: true,
      logText: `Insert end "${song}"`
    });
  };

  const handleInsertOrder = () => {
    if (!ListUtils.isSorted(domainState)) return;
    const song = readRequired(songInput, 'song name', setSongErr);
    if (!song) return;
    runModelOp((m, tr) => m.insertOrder(song, tr), {
      recordHistory: true,
      clearInputs: true,
      logText: `Insert in order "${song}"`
    });
  };

  const handleInsertRelative = (after: boolean) => {
    const song = readRequired(songInput, 'song name', setSongErr);
    const target = readRequired(targetInput, 'target song', setTargetErr);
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
    const song = readRequired(songInput, 'song name', setSongErr);
    if (!song) return;
    runModelOp((m, tr) => m.deleteSong(song, tr), {
      recordHistory: true,
      clearInputs: true,
      logText: ok => `Delete song "${song}" -> ${ok}`
    });
  };

  const handleMovePlaying = (dir: -1 | 1) => {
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
    const hadItems = domainState.items.length > 0;
    runModelOp((m, tr) => m.sortList(tr), {
      recordHistory: hadItems,
      logText: hadItems ? 'Sort playlist' : null
    });
  };

  const handleDeleteAll = () => {
    const hadItems = domainState.items.length > 0;
    runModelOp((m, tr) => m.deleteAll(tr), {
      recordHistory: hadItems,
      logText: hadItems ? 'Delete all' : null
    });
  };

  const handleNew = () => {
    if (engine.isBusy()) return;
    const tr = createPlayListTrace(EMPTY_PLAYLIST);
    tr.emit('A new PlayList object is allocated with p_first and p_playing set to NULL.', [], {
      first: null,
      playing: null,
      statsState: EMPTY_PLAYLIST,
      visualOnly: false
    });
    engine.runOperation(tr.snapshots, {
      nextState: EMPTY_PLAYLIST,
      instant: true,
      recordHistory: true,
      prevStateForHistory: domainState,
      logText: 'New empty playlist'
    });
  };

  const handleBuildRandom = () => {
    if (engine.isBusy()) return;
    const pool = ['Aurora', 'Blue Sky', 'Coda', 'Drift', 'Echo', 'Fable', 'Glow'];
    const length = 1 + Math.floor(Math.random() * 4);
    const names = [...pool].sort(() => Math.random() - 0.5).slice(0, length);
    if (Math.random() < 1 / 3) names.sort((a, b) => a.localeCompare(b));
    const items = names.map(nm => new SongNode(nm));
    const nextState = new PlayListState(items, items[0]?.id ?? null);
    const tr = createPlayListTrace(nextState);
    tr.visual('Visualization only: a random playlist is displayed.', { statsState: nextState });

    engine.runOperation(tr.snapshots, {
      nextState,
      instant: true,
      recordHistory: true,
      prevStateForHistory: domainState,
      logText: `Build random [${names.join(', ')}]`
    });
  };

  const handleUndo = () => {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (!restored) return;
    const tr = createPlayListTrace(restored);
    tr.emit('Undo successful.', tr.nodes, {
      first: restored.items[0]?.id ?? null,
      playing: restored.playingId,
      statsState: restored,
      visualOnly: false
    });
    engine.runOperation(tr.snapshots, {
      nextState: restored,
      instant: true,
      recordHistory: false,
      logText: 'Undo'
    });
  };

  const sortedOk = ListUtils.isSorted(domainState);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <span>Song</span>
        <input
          type="text"
          maxLength={24}
          value={songInput}
          onChange={e => onSongChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') handleInsertEnd();
          }}
          placeholder="song name"
          className={`w-28 rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none ${
            songErr
              ? 'animate-shake-error border-rose-600'
              : 'border-slate-300 dark:border-slate-600 focus:border-sky-600'
          }`}
        />
      </label>

      <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <span>Target</span>
        <input
          type="text"
          maxLength={24}
          value={targetInput}
          onChange={e => onTargetChange(e.target.value)}
          placeholder="existing song"
          className={`w-28 rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none ${
            targetErr
              ? 'animate-shake-error border-rose-600'
              : 'border-slate-300 dark:border-slate-600 focus:border-sky-600'
          }`}
        />
      </label>

      <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={handleInsertFront}>
        Insert front
      </Btn>
      <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={handleInsertEnd}>
        Insert end
      </Btn>
      <Btn
        color="bg-sky-700 hover:bg-sky-600"
        disabled={isBusy || !sortedOk}
        title={sortedOk ? 'Insert a new song in alphabetical order' : 'Disabled: playlist is not sorted alphabetically'}
        onClick={handleInsertOrder}
      >
        Insert in order
      </Btn>
      <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => handleInsertRelative(true)}>
        Insert after
      </Btn>
      <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => handleInsertRelative(false)}>
        Insert before
      </Btn>
      <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={handleDeleteFront}>
        Delete front
      </Btn>
      <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={handleDeleteSong}>
        Delete song
      </Btn>

      <Divider />

      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy} onClick={() => handleMovePlaying(-1)}>
        Previous
      </Btn>
      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy} onClick={() => handleMovePlaying(1)}>
        Next
      </Btn>
      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy} onClick={handlePlayingSong}>
        Playing song
      </Btn>

      <Divider />

      <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={handlePrint}>
        Print
      </Btn>
      <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={handleSort}>
        Sort
      </Btn>
      <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={handleDeleteAll}>
        Delete all
      </Btn>
      <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={handleNew}>
        New
      </Btn>
      <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={handleBuildRandom}>
        Build random
      </Btn>

      <InstantToggle checked={instant} onChange={onInstantChange} />

      <Divider />

      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={handleUndo}>
        Undo
      </Btn>
    </div>
  );
}

/* ============================================================================
 * BINARY MIN-HEAP TOOLBAR
 * ========================================================================== */
interface HeapToolbarProps {
  inputValue: string;
  onInputChange: (v: string) => void;
  instant: boolean;
  onInstantChange: (v: boolean) => void;
  isBusy: boolean;
  canUndo: boolean;
  domainState: ReadonlyArray<HeapItem>;
  engine: VisualizerEngineHandle<ReadonlyArray<HeapItem>, HeapTraceMeta, HeapViewOptions>;
}

export function HeapToolbar({
  inputValue,
  onInputChange,
  instant,
  onInstantChange,
  isBusy,
  canUndo,
  domainState,
  engine
}: HeapToolbarProps) {
  const [inputError, setInputError] = useState(false);

  const flashError = (msg: string) => {
    setInputError(true);
    engine.setStatus(msg);
    setTimeout(() => setInputError(false), 750);
  };

  const parseNums = (): number[] | null => {
    const raw = inputValue.trim();
    if (!raw) {
      flashError('Please enter integer value(s) first.');
      return null;
    }
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    const out: number[] = [];
    for (const p of parts) {
      if (!/^-?\d+$/.test(p)) {
        flashError(`Invalid integer: "${p}"`);
        return null;
      }
      const num = parseInt(p, 10);
      if (num < -9999 || num > 99999) {
        flashError('Values must be between -9999 and 99999.');
        return null;
      }
      out.push(num);
    }
    return out;
  };

  const handleInsert = () => {
    const vals = parseNums();
    if (!vals || engine.isBusy()) return;
    const model = new MinHeapModel(domainState);
    const rec = new TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>(model.items, emptyHeapMeta());
    for (const v of vals) model.insert(v, rec);
    engine.runOperation(rec.snapshots, {
      nextState: model.items,
      instant,
      recordHistory: true,
      prevStateForHistory: domainState,
      clearInputsOnSuccess: true,
      logText: `Insert: ${vals.join(', ')}`
    });
  };

  const handleBuildHeap = () => {
    const vals = parseNums();
    if (!vals || engine.isBusy()) return;
    const model = new MinHeapModel([]);
    const rec = new TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>([], emptyHeapMeta());
    model.buildHeap(vals, rec);
    engine.runOperation(rec.snapshots, {
      nextState: model.items,
      instant,
      recordHistory: true,
      prevStateForHistory: domainState,
      clearInputsOnSuccess: true,
      logText: `Build Heap [${vals.join(', ')}]`
    });
  };

  const handleExtractMin = () => {
    if (engine.isBusy()) return;
    const model = new MinHeapModel(domainState);
    const rec = new TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>(model.items, emptyHeapMeta());
    const min = model.extractMin(rec);
    engine.runOperation(rec.snapshots, {
      nextState: model.items,
      instant,
      recordHistory: min !== null,
      prevStateForHistory: domainState,
      logText: min !== null ? `Extract Min (${min})` : null
    });
  };

  const handleRandom = () => {
    if (engine.isBusy()) return;
    const count = 9;
    const vals: number[] = [];
    const seen = new Set<number>();
    while (vals.length < count) {
      const n = Math.floor(Math.random() * 90) + 5;
      if (!seen.has(n)) {
        seen.add(n);
        vals.push(n);
      }
    }
    const model = new MinHeapModel([]);
    const rec = new TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>([], emptyHeapMeta());
    model.buildHeap(vals, rec);
    engine.runOperation(rec.snapshots, {
      nextState: model.items,
      instant,
      recordHistory: true,
      prevStateForHistory: domainState,
      logText: `Random Heap [${vals.join(', ')}]`
    });
  };

  const handleUndo = () => {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (!restored) return;
    const rec = new TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>(domainState, emptyHeapMeta());
    rec.emit(restored, { meta: emptyHeapMeta(), text: 'Undo successful.' });
    engine.runOperation(rec.snapshots, {
      nextState: restored,
      instant: false,
      recordHistory: false,
      logText: 'Undo'
    });
  };

  const handleClear = () => {
    if (engine.isBusy()) return;
    if (domainState.length > 0) {
      engine.pushHistory(domainState);
      engine.resetView([], 'Heap cleared. Ready.', 'Cleared heap');
    } else {
      engine.resetView([], 'Heap cleared. Ready.');
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="sr-only" htmlFor="heap-value-input">
        Integer value(s)
      </label>
      <input
        id="heap-value-input"
        type="text"
        value={inputValue}
        onChange={e => onInputChange(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') handleInsert();
        }}
        placeholder="e.g. 12 or 40,15,25,8"
        className={`w-40 rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none ${
          inputError
            ? 'animate-shake-error border-rose-600'
            : 'border-slate-300 dark:border-slate-600 focus:border-sky-600'
        }`}
      />
      <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={handleInsert}>
        Insert
      </Btn>
      <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={handleExtractMin}>
        Extract Min
      </Btn>
      <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={handleBuildHeap}>
        Build Heap
      </Btn>

      <Divider />

      <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={handleRandom}>
        Random
      </Btn>
      <InstantToggle checked={instant} onChange={onInstantChange} />

      <Divider />

      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={handleUndo}>
        Undo
      </Btn>
      <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={handleClear}>
        Clear
      </Btn>
    </div>
  );
}

/* ============================================================================
 * SHARED ATOMIC CONTROLS
 * ========================================================================== */
function Btn({
  children,
  color,
  disabled,
  title,
  onClick
}: {
  children: React.ReactNode;
  color: string;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`rounded px-2.5 py-1.5 text-xs font-semibold text-white transition-all whitespace-nowrap shrink-0 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${color}`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span aria-hidden="true" className="mx-0.5 hidden h-5 w-px bg-slate-300 dark:bg-slate-700 sm:inline-block" />;
}

function InstantToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label
      title="Run operations instantly without step animation"
      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        className="m-0 cursor-pointer accent-sky-600"
      />
      <span>Instant</span>
    </label>
  );
}
