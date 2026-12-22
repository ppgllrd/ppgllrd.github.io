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
import { LINKED_VISUAL, LinkedListModel, LinkedSnapshotRecorder, type LinkedTraceMeta } from '../domains/linked/model';
import { ARRAYLIST_VISUAL, ArrayListModel, ArrayListState, ArraySnapshotRecorder, type ArrayTraceMeta } from '../domains/arraylist/model';
import type { ArrayListViewOptions } from '../domains/arraylist/layout';
import { EMPTY_STATE as EMPTY_SCHEDULER, SchedulerState, SnapshotRecorder as SchedulerRecorder,
  TaskNode, schedulerModel, schedulerSnapshots, type SchedulerMeta } from '../domains/scheduler/model';
import type { SchedulerViewOptions } from '../domains/scheduler/layout';
import { EMPTY_HEAP as EMPTY_BINARY_HEAP, SnapshotRecorder as BinaryHeapRecorder, heapModel, heapSnapshots,
  type HeapRawSnapshot, type HeapState } from '../domains/binaryheap/model';
import type { BinaryHeapViewOptions } from '../domains/binaryheap/layout';
import { AVLSetModel } from '../domains/avlset/model';
import { BSTModel } from '../domains/bst/model';
import { DictionaryModel, DictionaryNode } from '../domains/avldictionary/model';
import { EMPTY_STATE as EMPTY_STACK, LinkedStackState, StackItem, SnapshotRecorder as StackRecorder,
  stackModel, stackSnapshots, type StackMeta } from '../domains/linkedstack/model';
import type { StackViewOptions } from '../domains/linkedstack/layout';
import { EMPTY_STATE as EMPTY_QUEUE, LinkedQueueState, QueueItem, SnapshotRecorder as QueueRecorder,
  queueModel, queueSnapshots, type QueueMeta } from '../domains/linkedqueue/model';
import type { QueueViewOptions } from '../domains/linkedqueue/layout';
import { EMPTY_STATE as EMPTY_JAVA_LIST, LinkedListState as JavaListState, ListItem as JavaListItem,
  SnapshotRecorder as JavaListRecorder, listModel, listSnapshots, type JavaListMeta } from '../domains/javalinkedlist/model';
import type { JavaListViewOptions } from '../domains/javalinkedlist/layout';
import { arrayStackModel, arrayStackSnapshots, arrayStackState, type ArrayStackSnapshot, type ArrayStackState } from '../domains/javaarraystack/model';
import type { ArrayStackViewOptions } from '../domains/javaarraystack/layout';
import { arrayQueueModel, arrayQueueSnapshots, arrayQueueState, queueValues, type ArrayQueueSnapshot, type ArrayQueueState } from '../domains/javaarrayqueue/model';
import type { ArrayQueueViewOptions } from '../domains/javaarrayqueue/layout';
import { javaArrayListModel, javaArrayListSnapshots, javaArrayListState, type JavaArrayListSnapshot, type JavaArrayListState } from '../domains/javaarraylist/model';
import type { JavaArrayListViewOptions } from '../domains/javaarraylist/layout';
import { heapFactory, heapIds, heapRecorder, mergeHeapSnapshots, singleton, type HeapKind, type HeapNode, type HeapSnapshot } from '../domains/mergeheap/model';
import type { MergeHeapViewOptions } from '../domains/mergeheap/layout';

/* ============================================================================
 * AVL TREE TOOLBAR
 * ========================================================================== */
interface AVLToolbarProps {
  variant?: 'avl' | 'avlset' | 'bst';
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
  variant = 'avl',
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
  const treeFor = (root: AVLNode | null) => variant === 'avlset' ? new AVLSetModel(root)
    : variant === 'bst' ? new BSTModel(root) : new AVLTree(root);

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
    const tree = treeFor(domainState);
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(tree.root, emptyAVLMeta());
    for (const v of values) tree.insert(v, recorder);
    engine.runOperation(recorder.snapshots, {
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
    const tree = treeFor(domainState);
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(tree.root, emptyAVLMeta());
    for (const v of values) tree.delete(v, recorder);
    engine.runOperation(recorder.snapshots, {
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
    const tree = treeFor(domainState);
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(tree.root, emptyAVLMeta());
    tree.search(values[0], recorder);
    engine.runOperation(recorder.snapshots, {
      instant,
      recordHistory: false,
      clearInputsOnSuccess: true,
      logText: `Search: ${values[0]}`
    });
  };

  const handleExtreme = (side: 'L' | 'R') => {
    if (engine.isBusy()) return;
    const tree = variant === 'bst' ? new BSTModel(domainState) : new AVLSetModel(domainState);
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(tree.root, emptyAVLMeta());
    const result = tree.findExtreme(side, recorder);
    engine.runOperation(recorder.snapshots, { instant, recordHistory: false,
      logText: `${side === 'L' ? 'minimum' : 'maximum'}() → ${result ?? 'empty'}` });
  };

  const handleInOrder = () => {
    if (engine.isBusy()) return;
    const tree = new BSTModel(domainState);
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(tree.root, emptyAVLMeta());
    const result = tree.inOrder(recorder);
    engine.runOperation(recorder.snapshots, { instant, recordHistory: false, logText: `InOrder: ${result.join(', ')}` });
  };

  const handleSkewed = () => {
    if (engine.isBusy()) return;
    const tree = new BSTModel();
    const values = [10, 20, 30, 40, 50, 60];
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta(),
      'Inserting sorted values [10..60] -> Worst-case O(n) height!');
    for (const value of values) tree.insert(value, recorder);
    engine.runOperation(recorder.snapshots, { instant, recordHistory: true, prevStateForHistory: domainState,
      logText: `Skewed O(n) demo (${values.join(', ')})` });
  };

  const runDemo = (
    setupValues: number[],
    actionFn: (tree: AVLTree, rec: TraceRecorder<AVLNode | null, AVLTraceMeta>) => void,
    setupMsg: string,
    logMsg: string
  ) => {
    if (engine.isBusy()) return;
    const tree = treeFor(null);
    const silent = { emit() {} };
    for (const v of setupValues) tree.insert(v, silent);
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(tree.root, emptyAVLMeta(), setupMsg);
    actionFn(tree, recorder);
    engine.runOperation(recorder.snapshots, {
      instant: false,
      recordHistory: true,
      prevStateForHistory: domainState,
      logText: logMsg
    });
  };

  const handleRandom = () => {
    if (engine.isBusy()) return;
    const tree = treeFor(null);
    const values = new Set<number>();
    while (values.size < 12) values.add(Math.floor(Math.random() * 99) + 1);
    const arr = [...values];
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
    for (const v of arr) tree.insert(v, recorder);
    engine.runOperation(recorder.snapshots, {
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
        {variant === 'avlset' ? 'insert' : 'Insert'}
      </Btn>
      <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={handleDelete}>
        {variant === 'avlset' ? 'delete' : 'Delete'}
      </Btn>
      <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={handleSearch}>
        {variant === 'avlset' ? 'contains' : 'Search'}
      </Btn>
      {variant !== 'avl' && <>
        <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => handleExtreme('L')}>{variant === 'bst' ? 'Min' : 'minimum'}</Btn>
        <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => handleExtreme('R')}>{variant === 'bst' ? 'Max' : 'maximum'}</Btn>
        {variant === 'bst' && <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={handleInOrder}>InOrder</Btn>}
      </>}

      <Divider />

      {variant !== 'bst' && <>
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
      </>}

      <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={handleRandom}>
        Random
      </Btn>
      {variant === 'bst' && <Btn color="bg-purple-700 hover:bg-purple-600" disabled={isBusy} onClick={handleSkewed}>Skewed O(n)</Btn>}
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

interface DictionaryToolbarProps extends Omit<AVLToolbarProps, 'variant'> {
  valueInput: string;
  onValueChange: (value: string) => void;
}

export function DictionaryToolbar({
  inputValue, onInputChange, valueInput, onValueChange, instant, onInstantChange,
  isBusy, canUndo, domainState, engine
}: DictionaryToolbarProps) {
  const [error, setError] = useState<'key' | 'value' | null>(null);
  const root = domainState instanceof DictionaryNode ? domainState : null;
  const fail = (field: 'key' | 'value', message: string) => {
    setError(field);
    engine.setStatus(message);
    setTimeout(() => setError(null), 900);
  };
  const keyOf = (text: string): number | null => {
    if (!/^-?\d+$/.test(text)) {
      fail('key', `Invalid integer key: "${text}"`);
      return null;
    }
    const key = Number(text);
    if (key < -9999 || key > 99999) {
      fail('key', 'Keys must be between -9999 and 99999.');
      return null;
    }
    return key;
  };
  const keys = (single: boolean): number[] | null => {
    const parts = inputValue.trim().split(/[\s,;]+/).filter(Boolean);
    if (!parts.length) { fail('key', 'Please enter an integer key first.'); return null; }
    if (single && parts.length > 1) { fail('key', 'This query accepts a single integer key.'); return null; }
    const result: number[] = [];
    for (const part of parts) {
      const key = keyOf(part);
      if (key === null) return null;
      result.push(key);
    }
    return result;
  };
  const entries = (): Array<[number, string]> | null => {
    const raw = inputValue.trim();
    if (!raw) { fail('key', 'Enter an integer key (or key:value pairs).'); return null; }
    if (/[:=,]/.test(raw)) {
      const result: Array<[number, string]> = [];
      for (const token of raw.split(/[,;]+/).map(s => s.trim()).filter(Boolean)) {
        const match = token.match(/^(-?\d+)\s*[:=]\s*(.+)$/);
        if (!match) { fail('key', `Invalid format "${token}". Use key:value.`); return null; }
        const key = keyOf(match[1]);
        if (key === null) return null;
        const value = match[2].trim();
        if (!value) { fail('key', `Missing value for key ${key}.`); return null; }
        result.push([key, value]);
      }
      return result;
    }
    const key = keyOf(raw);
    if (key === null) return null;
    if (!valueInput.trim()) { fail('value', `Enter a value for key ${key}.`); return null; }
    return [[key, valueInput.trim()]];
  };
  const run = (action: (model: DictionaryModel, rec: TraceRecorder<AVLNode | null, AVLTraceMeta>) => void,
    logText: string, mutate: boolean, start = root, runInstant = instant, initialText?: string) => {
    if (engine.isBusy()) return;
    const model = new DictionaryModel(start);
    const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(start, emptyAVLMeta(), initialText);
    action(model, rec);
    engine.runOperation(rec.snapshots, { instant: runInstant, recordHistory: mutate,
      prevStateForHistory: domainState, clearInputsOnSuccess: true, logText });
  };
  const insert = () => {
    const values = entries();
    if (values) run((tree, rec) => values.forEach(([key, value]) => tree.insert(key, value, rec)),
      `insert: ${values.map(([k, v]) => `${k}:${v}`).join(', ')}`, true);
  };
  const remove = () => {
    const values = keys(false);
    if (values) run((tree, rec) => values.forEach(key => tree.delete(key, rec)), `delete: ${values.join(', ')}`, true);
  };
  const query = (mode: 'valueOf' | 'isDefinedAt') => {
    const values = keys(true);
    if (values) run((tree, rec) => tree[mode](values[0], rec), `${mode}(${values[0]})`, false);
  };
  const extreme = (side: 'L' | 'R') => run((tree, rec) => tree.findExtreme(side, rec),
    side === 'L' ? 'minimum()' : 'maximum()', false);
  const demo = (setup: Array<[number, string]>, key: number, value: string | null, title: string) => {
    const model = new DictionaryModel();
    const silent = { emit() {} };
    for (const [k, v] of setup) model.insert(k, v, silent);
    run((tree, rec) => value === null ? tree.delete(key, rec) : tree.insert(key, value, rec),
      title, true, model.root, false, `${title}: setup ${setup.map(([k, v]) => `${k}:${v}`).join(', ')}`);
  };
  const random = () => {
    const keys = new Set<number>();
    while (keys.size < 10) keys.add(Math.floor(Math.random() * 99) + 1);
    const words = ['ant', 'sun', 'sea', 'sky', 'fox', 'owl', 'bee', 'cat', 'dog', 'oak', 'gem', 'ice', 'ray', 'dew', 'elm', 'ivy', 'map', 'key']
      .sort(() => Math.random() - 0.5);
    run((tree, rec) => [...keys].forEach((key, index) => tree.insert(key, words[index], rec)),
      'Random dictionary', true, null);
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (restored === undefined) return;
    const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(domainState, emptyAVLMeta());
    rec.emit(restored, { meta: emptyAVLMeta(), text: 'Undo successful.' });
    engine.runOperation(rec.snapshots, { nextState: restored, recordHistory: false, logText: 'Undo' });
  };
  const clear = () => {
    if (engine.isBusy()) return;
    if (domainState) engine.pushHistory(domainState);
    engine.resetView(null, 'Dictionary cleared. Ready.', domainState ? 'Cleared dictionary' : undefined);
  };
  const inputClass = (field: 'key' | 'value') => `rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none ${
    error === field ? 'animate-shake-error border-rose-600' : 'border-slate-300 dark:border-slate-600 focus:border-sky-600'}`;

  return <div className="flex flex-wrap items-center gap-1.5">
    <input aria-label="Key" className={`w-40 ${inputClass('key')}`} value={inputValue}
      onChange={e => onInputChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') insert(); }}
      placeholder="Key or 10:a,20:b" />
    <input aria-label="Value" className={`w-28 ${inputClass('value')}`} value={valueInput}
      onChange={e => onValueChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') insert(); }}
      placeholder="Value" />
    <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={insert}>insert</Btn>
    <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={remove}>delete</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => query('valueOf')}>valueOf</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => query('isDefinedAt')}>isDefinedAt</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => extreme('L')}>minimum</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => extreme('R')}>maximum</Btn>
    <Divider />
    <Btn color="bg-purple-700 hover:bg-purple-600" disabled={isBusy} onClick={() => demo([[30, 'sun'], [20, 'sea']], 10, 'sky', 'Right Rotation (LL)')}>Right</Btn>
    <Btn color="bg-purple-700 hover:bg-purple-600" disabled={isBusy} onClick={() => demo([[30, 'sun'], [10, 'sky']], 20, 'sea', 'Left-Right Rotation (LR)')}>Left-Right</Btn>
    <Btn color="bg-purple-700 hover:bg-purple-600" disabled={isBusy} onClick={() => demo([[10, 'sky'], [20, 'sea']], 30, 'sun', 'Left Rotation (RR)')}>Left</Btn>
    <Btn color="bg-purple-700 hover:bg-purple-600" disabled={isBusy} onClick={() => demo([[10, 'sky'], [30, 'sun']], 20, 'sea', 'Right-Left Rotation (RL)')}>Right-Left</Btn>
    <Btn color="bg-purple-700 hover:bg-purple-600" disabled={isBusy} onClick={() => demo([[20, 'sea'], [10, 'sky'], [30, 'sun'], [40, 'fox']], 10, null, 'Delete triggering rotation')}>Del Rot</Btn>
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={random}>Random</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={clear}>Clear</Btn>
  </div>;
}

interface StackToolbarProps {
  valueInput: string;
  onValueChange: (value: string) => void;
  instant: boolean;
  onInstantChange: (value: boolean) => void;
  isBusy: boolean;
  canUndo: boolean;
  domainState: LinkedStackState;
  engine: VisualizerEngineHandle<LinkedStackState, StackMeta, StackViewOptions>;
}

export function randomStack(): LinkedStackState {
  const values = new Set<number>();
  const count = 2 + Math.floor(Math.random() * 4);
  while (values.size < count) values.add(1 + Math.floor(Math.random() * 9));
  return new LinkedStackState([...values].map(value => new StackItem(value)));
}

export function StackToolbar({ valueInput, onValueChange, instant, onInstantChange, isBusy, canUndo, domainState, engine }: StackToolbarProps) {
  const [inputError, setInputError] = useState(false);
  const run = (action: 'push' | 'pop' | 'top' | 'clear') => {
    if (engine.isBusy()) return;
    const model = stackModel(domainState);
    const recorder = new StackRecorder(domainState);
    let result: number | null | undefined;
    if (action === 'push') {
      const value = Number.parseInt(valueInput, 10);
      if (Number.isNaN(value)) {
        setInputError(true);
        engine.setStatus('Please enter an element integer.');
        setTimeout(() => setInputError(false), 600);
        return;
      }
      model.push(value, recorder);
      onValueChange('');
    } else if (action === 'pop') result = model.pop(recorder);
    else if (action === 'top') result = model.getTop(recorder);
    else model.clear(recorder);
    engine.runOperation(stackSnapshots(recorder), {
      instant, recordHistory: model.state !== domainState, prevStateForHistory: domainState,
      logText: action === 'push' ? `Push ${valueInput}` : action === 'clear' ? 'Clear stack'
        : result != null ? `${action === 'pop' ? 'Pop' : 'Top'} → ${result}` : undefined
    });
  };
  const setState = (state: LinkedStackState, text: string, logText: string) => {
    if (engine.isBusy()) return;
    const model = stackModel(state), rec = new StackRecorder(state);
    rec.emit(text, model.buildNodes(), { size: state.items.length, topId: state.items[0]?.id ?? null,
      statsState: state, visualOnly: false });
    engine.runOperation(stackSnapshots(rec), { instant: true, recordHistory: state !== domainState,
      prevStateForHistory: domainState, logText });
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (!restored) return;
    const model = stackModel(restored), rec = new StackRecorder(restored);
    rec.emit('Undo successful.', model.buildNodes(), { size: restored.items.length,
      topId: restored.items[0]?.id ?? null, statsState: restored });
    engine.runOperation(stackSnapshots(rec), { instant: true, recordHistory: false, logText: 'Undo' });
  };
  return <div className="flex flex-wrap items-center gap-1.5">
    <label className="text-xs font-semibold">Element <input aria-label="Element" type="number" value={valueInput}
      onChange={e => onValueChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') run('push'); }}
      placeholder="#" className={`w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 ${inputError ? 'animate-shake-error border-rose-600' : 'border-slate-300 dark:border-slate-600'}`} /></label>
    <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={() => run('push')}>Push</Btn>
    <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={() => run('pop')}>Pop</Btn>
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy} onClick={() => run('top')}>Top</Btn>
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => setState(EMPTY_STACK, 'A new empty stack has top = null and size = 0.', 'Empty stack')}>Empty</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => run('clear')}>Clear</Btn>
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => setState(randomStack(), 'A random LinkedStack is displayed.', 'Build random')}>Build random</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
  </div>;
}

interface QueueToolbarProps extends Omit<StackToolbarProps, 'domainState' | 'engine'> {
  domainState: LinkedQueueState;
  engine: VisualizerEngineHandle<LinkedQueueState, QueueMeta, QueueViewOptions>;
}

export function randomQueue(): LinkedQueueState {
  const values = new Set<number>();
  const count = 2 + Math.floor(Math.random() * 4);
  while (values.size < count) values.add(1 + Math.floor(Math.random() * 9));
  return new LinkedQueueState([...values].map(value => new QueueItem(value)));
}

export function QueueToolbar({ valueInput, onValueChange, instant, onInstantChange, isBusy, canUndo, domainState, engine }: QueueToolbarProps) {
  const [inputError, setInputError] = useState(false);
  const run = (action: 'enqueue' | 'dequeue' | 'first' | 'clear') => {
    if (engine.isBusy()) return;
    if ((action === 'dequeue' || action === 'first') && !domainState.items.length) {
      engine.setStatus('The queue is empty.');
      return;
    }
    const model = queueModel(domainState), recorder = new QueueRecorder(domainState);
    let result: number | null | undefined;
    if (action === 'enqueue') {
      const value = Number.parseInt(valueInput, 10);
      if (Number.isNaN(value)) {
        setInputError(true);
        engine.setStatus('Please enter an element integer.');
        setTimeout(() => setInputError(false), 600);
        return;
      }
      model.enqueue(value, recorder);
      onValueChange('');
    } else if (action === 'dequeue') result = model.dequeue(recorder);
    else if (action === 'first') result = model.first(recorder);
    else model.clear(recorder);
    engine.runOperation(queueSnapshots(recorder), {
      instant, recordHistory: model.state !== domainState, prevStateForHistory: domainState,
      logText: action === 'enqueue' ? `Enqueue ${valueInput}` : action === 'clear' ? 'Clear queue'
        : result != null ? `${action === 'dequeue' ? 'Dequeue' : 'First'} → ${result}` : undefined
    });
  };
  const setState = (state: LinkedQueueState, text: string, logText: string) => {
    if (engine.isBusy()) return;
    const model = queueModel(state), rec = new QueueRecorder(state);
    rec.emit(text, model.buildNodes(), { size: state.items.length, firstId: state.items[0]?.id ?? null,
      lastId: state.items.at(-1)?.id ?? null, statsState: state, visualOnly: false });
    engine.runOperation(queueSnapshots(rec), { instant: true, recordHistory: state !== domainState,
      prevStateForHistory: domainState, logText });
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (!restored) return;
    const model = queueModel(restored), rec = new QueueRecorder(restored);
    rec.emit('Undo successful.', model.buildNodes(), { size: restored.items.length,
      firstId: restored.items[0]?.id ?? null, lastId: restored.items.at(-1)?.id ?? null, statsState: restored });
    engine.runOperation(queueSnapshots(rec), { instant: true, recordHistory: false, logText: 'Undo' });
  };
  return <div className="flex flex-wrap items-center gap-1.5">
    <label className="text-xs font-semibold">Element <input aria-label="Element" type="number" value={valueInput}
      onChange={e => onValueChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') run('enqueue'); }}
      placeholder="#" className={`w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 ${inputError ? 'animate-shake-error border-rose-600' : 'border-slate-300 dark:border-slate-600'}`} /></label>
    <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={() => run('enqueue')}>Enqueue</Btn>
    <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy || !domainState.items.length} onClick={() => run('dequeue')}>Dequeue</Btn>
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !domainState.items.length} onClick={() => run('first')}>First</Btn>
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => setState(EMPTY_QUEUE, 'A new empty queue has first = null, last = null and size = 0.', 'Empty queue')}>Empty</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => run('clear')}>Clear</Btn>
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => setState(randomQueue(), 'A random LinkedQueue is displayed.', 'Build random')}>Build random</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
  </div>;
}

interface JavaListToolbarProps extends Omit<StackToolbarProps, 'domainState' | 'engine'> {
  domainState: JavaListState;
  engine: VisualizerEngineHandle<JavaListState, JavaListMeta, JavaListViewOptions>;
}
export function randomJavaList(): JavaListState {
  const values = new Set<number>();
  const count = 2 + Math.floor(Math.random() * 4);
  while (values.size < count) values.add(1 + Math.floor(Math.random() * 9));
  return new JavaListState([...values].map(value => new JavaListItem(value)));
}
export function JavaListToolbar({ valueInput, onValueChange, instant, onInstantChange, isBusy, canUndo, domainState, engine }: JavaListToolbarProps) {
  const [indexInput, setIndexInput] = useState('');
  const run = (action: 'append' | 'prepend' | 'insert' | 'get' | 'set' | 'delete' | 'iterate' | 'clear') => {
    if (engine.isBusy()) return;
    const indexed = ['insert', 'get', 'set', 'delete'].includes(action);
    const withValue = ['append', 'prepend', 'insert', 'set'].includes(action);
    const index = Number.parseInt(indexInput, 10), value = Number.parseInt(valueInput, 10);
    const max = domainState.items.length - (action === 'insert' ? 0 : 1);
    if (indexed && (Number.isNaN(index) || index < 0 || index > max)) {
      engine.setStatus(max < 0 ? 'The list is empty.' : `Please enter an index in [0, ${max}].`);
      return;
    }
    if (withValue && Number.isNaN(value)) {
      engine.setStatus('Please enter an element integer.');
      return;
    }
    const model = listModel(domainState), rec = new JavaListRecorder(domainState);
    let result: number | number[] | undefined;
    if (action === 'append') model.append(value, rec);
    else if (action === 'prepend') model.prepend(value, rec);
    else if (action === 'insert') model.insert(index, value, rec);
    else if (action === 'get') result = model.get(index, rec);
    else if (action === 'set') model.set(index, value, rec);
    else if (action === 'delete') result = model.del(index, rec);
    else if (action === 'iterate') result = model.iterate(rec);
    else model.clear(rec);
    if (indexed || withValue) { onValueChange(''); setIndexInput(''); }
    const logText = Array.isArray(result) ? `Iterate → [${result.join(', ')}]`
      : action === 'get' || action === 'delete' ? `${action}(${index}) → ${result}`
        : action === 'insert' || action === 'set' ? `${action}(${index}, ${value})`
          : withValue ? `${action} ${value}` : 'Clear list';
    engine.runOperation(listSnapshots(rec), { instant, recordHistory: model.state !== domainState,
      prevStateForHistory: domainState, logText });
  };
  const display = (state: JavaListState, text: string, logText: string, recordHistory: boolean) => {
    const model = listModel(state), rec = new JavaListRecorder(state);
    rec.emit(text, model.buildNodes(), { statsState: state, visualOnly: false });
    engine.runOperation(listSnapshots(rec), { instant: true, recordHistory, prevStateForHistory: domainState, logText });
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const state = engine.restoreHistory();
    if (state) display(state, 'Undo successful.', 'Undo', false);
  };
  return <div className="flex flex-wrap items-center gap-1.5">
    <label className="text-xs font-semibold">Element <input aria-label="Element" type="number" value={valueInput}
      onChange={e => onValueChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') run('append'); }}
      placeholder="#" className="w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600" /></label>
    <label className="text-xs font-semibold">Index <input aria-label="Index" type="number" value={indexInput}
      onChange={e => setIndexInput(e.target.value)} placeholder="#" className="w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600" /></label>
    {(['append', 'prepend', 'insert', 'get', 'set', 'delete', 'iterate'] as const).map(action =>
      <Btn key={action} color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run(action)}>{action[0].toUpperCase() + action.slice(1)}</Btn>)}
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => display(EMPTY_JAVA_LIST, 'A new empty list has first = null, last = null, and size = 0.', 'Empty list', true)}>Empty</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => run('clear')}>Clear</Btn>
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => display(randomJavaList(), 'A random LinkedList is displayed.', 'Build random', true)}>Build random</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
  </div>;
}

interface JavaArrayStackToolbarProps extends Omit<StackToolbarProps, 'domainState' | 'engine'> {
  domainState: ArrayStackState;
  engine: VisualizerEngineHandle<ArrayStackState, ArrayStackSnapshot, ArrayStackViewOptions>;
}
export function randomArrayStack(capacity = 6): ArrayStackState {
  const count = 1 + Math.floor(Math.random() * Math.floor(2 * capacity / 3));
  const values: number[] = [];
  while (values.length < count) {
    const value = 1 + Math.floor(Math.random() * 9);
    if (!values.includes(value) || capacity > 9) values.push(value);
  }
  return arrayStackState(values, capacity);
}
export function JavaArrayStackToolbar({ valueInput, onValueChange, instant, onInstantChange, isBusy, canUndo, domainState, engine }: JavaArrayStackToolbarProps) {
  const [capacityInput, setCapacityInput] = useState('6');
  const display = (state: ArrayStackState, text: string, logText: string, recordHistory: boolean) => {
    const model = arrayStackModel(state);
    const snapshot = model.snapshot(text, model.values, model.capacity, { storage: model.storage });
    engine.runOperation(arrayStackSnapshots([snapshot]), { instant: true, recordHistory, prevStateForHistory: domainState, logText });
  };
  const run = (action: 'push' | 'pop' | 'top' | 'isEmpty' | 'showSize' | 'clear') => {
    if (engine.isBusy()) return;
    const model = arrayStackModel(domainState);
    const value = Number.parseInt(valueInput, 10);
    if (action === 'push' && Number.isNaN(value)) { engine.setStatus('Please enter an element integer.'); return; }
    if (action === 'push') { model.push(value); onValueChange(''); }
    else model[action]();
    const changes = action === 'push' || action === 'clear' || (action === 'pop' && domainState.values.length > 0);
    const last = domainState.values.at(-1);
    const logText = action === 'push' ? `Push ${value}` : action === 'pop' || action === 'top'
      ? last === undefined ? 'The stack is empty.' : `${action} → ${last}`
      : action === 'isEmpty' ? `isEmpty → ${domainState.values.length === 0}`
        : action === 'showSize' ? `Size → ${domainState.values.length}` : 'Clear stack';
    engine.runOperation(arrayStackSnapshots(model.snapshots), { instant, recordHistory: changes,
      prevStateForHistory: domainState, logText });
  };
  const reset = (random: boolean) => {
    if (engine.isBusy()) return;
    let capacity = Number.parseInt(capacityInput, 10);
    if (!Number.isInteger(capacity) || capacity < 1) { engine.setStatus('Please enter a positive capacity.'); return; }
    if (random) capacity = Math.max(6, capacity);
    display(random ? randomArrayStack(capacity) : arrayStackState([], capacity),
      random ? 'A random ArrayStack is displayed.' : `A new empty ArrayStack has capacity ${capacity}.`,
      random ? 'Build random' : 'Empty stack', true);
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const state = engine.restoreHistory();
    if (state) display(state, 'Undo successful.', 'Undo', false);
  };
  return <div className="flex flex-wrap items-center gap-1.5">
    <label className="text-xs font-semibold">Element <input aria-label="Element" type="number" value={valueInput}
      onChange={e => onValueChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') run('push'); }}
      className="w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600" /></label>
    <label className="text-xs font-semibold">Capacity <input aria-label="Capacity" type="number" min="1" value={capacityInput}
      onChange={e => setCapacityInput(e.target.value)} className="w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600" /></label>
    <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={() => run('push')}>Push</Btn>
    <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={() => run('pop')}>Pop</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run('top')}>Top</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run('isEmpty')}>isEmpty</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run('showSize')}>Size</Btn>
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => reset(false)}>Empty</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => run('clear')}>Clear</Btn>
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => reset(true)}>Build random</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
  </div>;
}

interface JavaArrayQueueToolbarProps extends Omit<StackToolbarProps, 'domainState' | 'engine'> {
  domainState: ArrayQueueState;
  engine: VisualizerEngineHandle<ArrayQueueState, ArrayQueueSnapshot, ArrayQueueViewOptions>;
}
export function randomArrayQueue(capacity = 6): ArrayQueueState {
  const count = 1 + Math.floor(Math.random() * Math.floor(2 * capacity / 3));
  const values: number[] = [];
  while (values.length < count) {
    const value = 1 + Math.floor(Math.random() * 9);
    if (!values.includes(value) || capacity > 9) values.push(value);
  }
  const p = Math.random();
  const first = p < 0.25 ? 0 : p < 0.5 ? 1 : p < 0.75 ? capacity - 2 : Math.floor(Math.random() * capacity);
  const storage: (number | null)[] = Array(capacity).fill(null);
  values.forEach((value, i) => { storage[(first + i) % capacity] = value; });
  return arrayQueueState(capacity, storage, first, (first + count - 1) % capacity, count);
}
export function JavaArrayQueueToolbar({ valueInput, onValueChange, instant, onInstantChange, isBusy, canUndo, domainState, engine }: JavaArrayQueueToolbarProps) {
  const [capacityInput, setCapacityInput] = useState('6');
  const display = (state: ArrayQueueState, text: string, logText: string, recordHistory: boolean) => {
    const model = arrayQueueModel(state);
    engine.runOperation(arrayQueueSnapshots([model.snapshot(text)]), { instant: true, recordHistory, prevStateForHistory: domainState, logText });
  };
  const run = (action: 'enqueue' | 'dequeue' | 'firstOp' | 'isEmpty' | 'showSize' | 'clear') => {
    if (engine.isBusy()) return;
    const model = arrayQueueModel(domainState), value = Number.parseInt(valueInput, 10);
    if (action === 'enqueue' && Number.isNaN(value)) { engine.setStatus('Please enter an element integer.'); return; }
    if (action === 'enqueue') { model.enqueue(value); onValueChange(''); }
    else model[action]();
    const changes = action === 'enqueue' || action === 'clear' || (action === 'dequeue' && domainState.size > 0);
    const first = queueValues(domainState)[0];
    const logText = action === 'enqueue' ? `Enqueue ${value}` : action === 'dequeue' || action === 'firstOp'
      ? domainState.size === 0 ? 'The queue is empty.' : `${action === 'firstOp' ? 'First' : 'Dequeue'} → ${first}`
      : action === 'isEmpty' ? `isEmpty → ${domainState.size === 0}`
        : action === 'showSize' ? `Size → ${domainState.size}` : 'Clear queue';
    engine.runOperation(arrayQueueSnapshots(model.snapshots), { instant, recordHistory: changes,
      prevStateForHistory: domainState, logText });
  };
  const reset = (random: boolean) => {
    if (engine.isBusy()) return;
    let capacity = Number.parseInt(capacityInput, 10);
    if (!Number.isInteger(capacity) || capacity < 1) { engine.setStatus('Please enter a positive capacity.'); return; }
    if (random) capacity = Math.max(6, capacity);
    display(random ? randomArrayQueue(capacity) : arrayQueueState(capacity),
      random ? 'A random ArrayQueue is displayed.' : `A new empty ArrayQueue has capacity ${capacity}.`,
      random ? 'Build random' : 'Empty queue', true);
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const state = engine.restoreHistory();
    if (state) display(state, 'Undo successful.', 'Undo', false);
  };
  return <div className="flex flex-wrap items-center gap-1.5">
    <label className="text-xs font-semibold">Element <input aria-label="Element" type="number" value={valueInput}
      onChange={e => onValueChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') run('enqueue'); }}
      className="w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600" /></label>
    <label className="text-xs font-semibold">Capacity <input aria-label="Capacity" type="number" min="1" value={capacityInput}
      onChange={e => setCapacityInput(e.target.value)} className="w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600" /></label>
    <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={() => run('enqueue')}>Enqueue</Btn>
    <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={() => run('dequeue')}>Dequeue</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run('firstOp')}>First</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run('isEmpty')}>isEmpty</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run('showSize')}>Size</Btn>
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => reset(false)}>Empty</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => run('clear')}>Clear</Btn>
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => reset(true)}>Build random</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
  </div>;
}

interface JavaArrayListToolbarProps extends Omit<StackToolbarProps, 'domainState' | 'engine'> {
  indexInput: string;
  onIndexChange: (value: string) => void;
  domainState: JavaArrayListState;
  engine: VisualizerEngineHandle<JavaArrayListState, JavaArrayListSnapshot, JavaArrayListViewOptions>;
}
export function randomJavaArrayList(capacity = 6): JavaArrayListState {
  const count = 1 + Math.floor(Math.random() * Math.floor(2 * capacity / 3));
  const values: number[] = [];
  while (values.length < count) {
    const value = 1 + Math.floor(Math.random() * 9);
    if (!values.includes(value) || capacity > 9) values.push(value);
  }
  if (Math.random() < 0.33) values.sort();
  return javaArrayListState(values, capacity);
}
export function JavaArrayListToolbar({ valueInput, onValueChange, indexInput, onIndexChange, instant, onInstantChange,
  isBusy, canUndo, domainState, engine }: JavaArrayListToolbarProps) {
  const [capacityInput, setCapacityInput] = useState('6');
  const display = (state: JavaArrayListState, text: string, logText: string, recordHistory: boolean) => {
    const model = javaArrayListModel(state);
    engine.runOperation(javaArrayListSnapshots([model.snapshot(text, model.values, model.capacity, { size: model.values.length })]),
      { instant: true, recordHistory, prevStateForHistory: domainState, logText });
  };
  const run = (action: 'append' | 'prepend' | 'insert' | 'get' | 'set' | 'delete' | 'iterate' | 'clear') => {
    if (engine.isBusy()) return;
    const indexed = ['insert', 'get', 'set', 'delete'].includes(action);
    const withValue = ['append', 'prepend', 'insert', 'set'].includes(action);
    const index = Number.parseInt(indexInput, 10), value = Number.parseInt(valueInput, 10);
    const max = domainState.values.length - (action === 'insert' ? 0 : 1);
    if (indexed && (Number.isNaN(index) || index < 0 || index > max)) {
      engine.setStatus(max < 0 ? 'The list is empty.' : `Please enter an index in [0, ${max}].`); return;
    }
    if (withValue && Number.isNaN(value)) { engine.setStatus('Please enter an element integer.'); return; }
    const model = javaArrayListModel(domainState);
    if (action === 'append') model.append(value);
    else if (action === 'prepend') model.insert(0, value);
    else if (action === 'insert') model.insert(index, value);
    else if (action === 'get') model.get(index);
    else if (action === 'set') model.set(index, value);
    else if (action === 'delete') model.del(index);
    else if (action === 'iterate') model.iterate();
    else model.clear();
    const changes = !['get', 'iterate'].includes(action);
    const logText = action === 'iterate' ? `Iterate → [${domainState.values.join(', ')}]`
      : action === 'get' || action === 'delete' ? `${action}(${index}) → ${domainState.values[index]}`
        : action === 'insert' || action === 'set' ? `${action}(${index}, ${value})`
          : withValue ? `${action} ${value}` : 'Clear list';
    if (indexed || withValue) { onValueChange(''); onIndexChange(''); }
    engine.runOperation(javaArrayListSnapshots(model.snapshots), { instant, recordHistory: changes,
      prevStateForHistory: domainState, logText });
  };
  const reset = (random: boolean) => {
    if (engine.isBusy()) return;
    let capacity = Number.parseInt(capacityInput, 10);
    if (!Number.isInteger(capacity) || capacity < 1) { engine.setStatus('Please enter a positive capacity.'); return; }
    if (random) capacity = Math.max(6, capacity);
    display(random ? randomJavaArrayList(capacity) : javaArrayListState([], capacity),
      random ? 'A random ArrayList is displayed.' : `A new empty ArrayList has capacity ${capacity}.`,
      random ? 'Build random' : 'New list', true);
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const state = engine.restoreHistory();
    if (state) display(state, 'Undo successful.', 'Undo', false);
  };
  return <div className="flex flex-wrap items-center gap-1.5">
    <label className="text-xs font-semibold">Element <input aria-label="Element" type="number" value={valueInput}
      onChange={e => onValueChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') run('append'); }}
      className="w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600" /></label>
    <label className="text-xs font-semibold">Index <input aria-label="Index" type="number" value={indexInput}
      onChange={e => onIndexChange(e.target.value)} className="w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600" /></label>
    <label className="text-xs font-semibold">Capacity <input aria-label="Capacity" type="number" min="1" value={capacityInput}
      onChange={e => setCapacityInput(e.target.value)} className="w-20 rounded border px-2 py-1 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600" /></label>
    {(['append', 'prepend', 'insert', 'get', 'set', 'delete', 'iterate'] as const).map(action =>
      <Btn key={action} color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run(action)}>{action[0].toUpperCase() + action.slice(1)}</Btn>)}
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => reset(false)}>New</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => run('clear')}>Clear</Btn>
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => reset(true)}>Build random</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
  </div>;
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

interface BinaryHeapToolbarProps {
  inputValue: string; onInputChange: (value: string) => void; instant: boolean; onInstantChange: (value: boolean) => void;
  isBusy: boolean; canUndo: boolean; domainState: HeapState;
  engine: VisualizerEngineHandle<HeapState, HeapRawSnapshot, BinaryHeapViewOptions>;
}

export function MergeHeapToolbar({ kind, inputValue, onInputChange, instant, onInstantChange, isBusy, canUndo, domainState, engine }: {
  kind: HeapKind; inputValue: string; onInputChange: (v: string) => void; instant: boolean; onInstantChange: (v: boolean) => void;
  isBusy: boolean; canUndo: boolean; domainState: HeapNode | null;
  engine: VisualizerEngineHandle<HeapNode | null, HeapSnapshot, MergeHeapViewOptions>;
}) {
  const [inputError, setInputError] = useState(false);
  const run = (action: (heap: ReturnType<typeof heapFactory>, rec: ReturnType<typeof heapRecorder>) => void,
    logText: string, history = true, reset = false) => {
    if (engine.isBusy()) return;
    const root = reset ? null : domainState, heap = heapFactory(kind, root);
    const rec = heapRecorder(kind, root ? [root] : [], root);
    action(heap, rec);
    engine.runOperation(mergeHeapSnapshots(rec), { instant, recordHistory: history && heap.root !== domainState,
      prevStateForHistory: domainState, logText });
  };
  const insert = () => {
    const parts = inputValue.trim().split(/[\s,;]+/).filter(Boolean), values = parts.map(Number);
    if (!parts.length || parts.some(p => !/^-?\d+$/.test(p)) || values.some(v => v < -9999 || v > 99999)) {
      setInputError(true); engine.setStatus('Please enter integers between -9999 and 99999.');
      setTimeout(() => setInputError(false), 600); return;
    }
    run((heap, rec) => {
      for (const value of values) heap.insert(value, rec, values.length > 1 ? `Insert ${value}: ` : '');
      rec.emit(heap.root ? [heap.root] : [], { statsRoot: heap.root, text: `Inserted ${values.join(', ')}. Ready.` });
    }, `Insert: ${values.join(', ')}`);
    onInputChange('');
  };
  const show = (root: HeapNode | null, text: string, history: boolean) => {
    const rec = heapRecorder(kind, domainState ? [domainState] : [], domainState);
    rec.emit(root ? [root] : [], { statsRoot: root, text });
    engine.runOperation(mergeHeapSnapshots(rec), { instant: true, recordHistory: history && root !== domainState,
      prevStateForHistory: domainState, logText: text });
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const root = engine.restoreHistory();
    if (root !== undefined) show(root, 'Undo successful.', false);
  };
  const values = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 99) + 1);
  return <div className="flex flex-wrap items-center gap-1.5">
    <label className="sr-only" htmlFor="merge-heap-values">Integer value(s)</label>
    <input id="merge-heap-values" type="text" value={inputValue} onChange={e => onInputChange(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') insert(); }} placeholder="e.g. 25 or 10,20,30"
      className={`w-40 rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${inputError ? 'animate-shake-error border-rose-600' : 'border-slate-300 dark:border-slate-600'}`} />
    <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={insert}>Insert</Btn>
    <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={() => run((h, r) => { h.deleteMin(r); }, 'Delete Min')}>Delete Min</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run((h, r) => { h.minimum(r); }, 'Minimum', false)}>Minimum</Btn>
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => run((h, r) => {
      for (const v of values(9)) h.insert(v, r, `Insert ${v}: `);
      r.emit(h.root ? [h.root] : [], { statsRoot: h.root, text: 'Random Heap Ready.' });
    }, 'Build Random', true, true)}>Random</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run((h, r) => {
      const make = (n: number) => {
        const temp = heapFactory(kind), silent = heapRecorder(kind);
        for (const v of values(n)) temp.insert(v, silent);
        return temp.root;
      };
      const a = make(6), b = make(5);
      h.root = h.mergeWithSteps(a, b, r, { tree2Ids: heapIds(kind, b), statsRoot: null });
      r.emit(h.root ? [h.root] : [], { statsRoot: h.root, text: 'Merge complete. Ready.' });
    }, 'Merged two new random heaps', true, true)}>Merge</Btn>
    <Btn color="bg-orange-700 hover:bg-orange-600" disabled={isBusy} onClick={() => run((h, r) => {
      const queue = values(12).map(v => singleton(kind, v));
      r.emit(queue, { statsRoot: null, text: 'Initial queue of one-node heaps.', shouldFit: true });
      while (queue.length > 1) {
        const a = queue.shift()!, b = queue.shift()!;
        r.emit([a, b, ...queue], { statsRoot: null, tree2Ids: heapIds(kind, b), focusIndices: [0, 1],
          shouldFit: true, text: `Merging roots ${a.val} and ${b.val}.`, pause: 0.45 });
        const merged = h.mergeWithSteps(a, b, r, { tree2Ids: heapIds(kind, b), shouldFit: true, speedScale: 2.6, statsRoot: null });
        if (merged) queue.push(merged);
        r.emit(queue, { statsRoot: null, shouldFit: true, text: 'Moved merged heap to end of queue.', pause: 0.45 });
      }
      h.root = queue[0] ?? null;
      r.emit(h.root ? [h.root] : [], { statsRoot: h.root, shouldFit: true, text: 'Bottom-Up Build complete. Ready.' });
    }, 'Build Bottom-Up', true, true)}>Bottom-Up</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => show(null, 'Heap cleared. Ready.', true)}>Clear</Btn>
  </div>;
}

export function BinaryHeapToolbar({ inputValue, onInputChange, instant, onInstantChange, isBusy, canUndo,
  domainState, engine }: BinaryHeapToolbarProps) {
  const [inputError, setInputError] = useState(false);
  const run = <T,>(action: (model: ReturnType<typeof heapModel>, recorder: BinaryHeapRecorder) => T,
    history: boolean, log: (result: T) => string | null, reset = false) => {
    if (engine.isBusy()) return;
    const model = heapModel(reset ? EMPTY_BINARY_HEAP : domainState);
    const recorder = new BinaryHeapRecorder(model.heap);
    const result = action(model, recorder);
    engine.runOperation(heapSnapshots(recorder), { instant, recordHistory: history && model.heap !== domainState,
      prevStateForHistory: domainState, logText: log(result) });
  };
  const insert = () => {
    const raw = inputValue.trim();
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    const values = parts.map(Number);
    if (!parts.length || parts.some(p => !/^-?\d+$/.test(p)) || values.some(n => n < -9999 || n > 99999)) {
      setInputError(true); engine.setStatus('Please enter integers between -9999 and 99999.');
      setTimeout(() => setInputError(false), 600); return;
    }
    run((m, r) => values.forEach(n => m.insert(n, r)), true, () => `Insert: ${values.join(', ')}`);
    onInputChange('');
  };
  const randomValues = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 99) + 1);
  const show = (state: HeapState, text: string, history: boolean) => {
    if (engine.isBusy()) return;
    const rec = new BinaryHeapRecorder(domainState);
    rec.emit(state, { text });
    engine.runOperation(heapSnapshots(rec), { instant: true, recordHistory: history && state !== domainState,
      prevStateForHistory: domainState, logText: text });
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (restored) show(restored, 'Undo successful.', false);
  };
  return <div className="flex flex-wrap items-center gap-1.5">
    <label className="sr-only" htmlFor="binary-heap-values">Integer value(s)</label>
    <input id="binary-heap-values" type="text" value={inputValue} onChange={e => onInputChange(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') insert(); }} placeholder="e.g. 25 or 10,20,30"
      className={`w-40 rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${inputError ? 'animate-shake-error border-rose-600' : 'border-slate-300 dark:border-slate-600'}`} />
    <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={insert}>Insert</Btn>
    <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={() => run((m, r) => m.extractMin(r), true, v => v === null ? null : `Delete Min (${v})`)}>Delete Min</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run((m, r) => m.minimum(r), false, v => v === null ? null : `Minimum -> ${v}`)}>Minimum</Btn>
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => {
      const values = randomValues(12);
      run((m, r) => values.forEach(v => m.insert(v, r)), true, () => `Random Heap (${values.join(', ')})`, true);
    }}>Random</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => {
      const values = randomValues(13);
      run((m, r) => m.buildHeap(values, r), true, () => `Build Heap (${values.join(', ')})`, true);
    }}>Build Heap</Btn>
    <Btn color="bg-orange-700 hover:bg-orange-600" disabled={isBusy} onClick={() => run((m, r) => {
      if (!m.heap.length) {
        const silent = new BinaryHeapRecorder();
        randomValues(15).forEach(v => m.insert(v, silent));
        r.snapshots[0].heap = m.heap;
      }
      m.visualizeArrayMapping(r);
    }, true, () => 'Array Mapping visualization')}>Array Mapping</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => show(EMPTY_BINARY_HEAP, 'Heap cleared. Ready.', domainState.length > 0)}>Clear</Btn>
  </div>;
}

interface SchedulerToolbarProps {
  idInput: string; onIdChange: (value: string) => void;
  nameInput: string; onNameChange: (value: string) => void;
  quantumInput: string; onQuantumChange: (value: string) => void;
  instant: boolean; onInstantChange: (value: boolean) => void;
  isBusy: boolean; canUndo: boolean; domainState: SchedulerState;
  engine: VisualizerEngineHandle<SchedulerState, SchedulerMeta, SchedulerViewOptions>;
}

export function SchedulerToolbar({ idInput, onIdChange, nameInput, onNameChange, quantumInput, onQuantumChange,
  instant, onInstantChange, isBusy, canUndo, domainState, engine }: SchedulerToolbarProps) {
  const [errors, setErrors] = useState<string[]>([]);
  const run = <T,>(action: (model: ReturnType<typeof schedulerModel>, recorder: SchedulerRecorder) => T,
    history: boolean, log: (result: T) => string | null) => {
    if (engine.isBusy()) return;
    const model = schedulerModel(domainState);
    const recorder = new SchedulerRecorder(domainState);
    const result = action(model, recorder);
    engine.runOperation(schedulerSnapshots(recorder), { instant, recordHistory: history && model.state !== domainState,
      prevStateForHistory: domainState, logText: log(result) });
  };
  const enqueue = () => {
    const id = parseInt(idInput, 10), quantum = parseInt(quantumInput, 10), name = nameInput.trim();
    const invalid = [Number.isNaN(id) || id < 0 ? 'id' : '', !name || name.length > 20 ? 'name' : '',
      Number.isNaN(quantum) || quantum <= 0 ? 'quantum' : ''].filter(Boolean);
    if (invalid.length) {
      setErrors(invalid); engine.setStatus('Please enter a valid ID (>= 0), Name, and Quantum (>= 1).');
      setTimeout(() => setErrors([]), 600); return;
    }
    run((m, r) => m.enqueue(id, name, quantum, r), true, () => `Enqueue #${id} "${name}" (q=${quantum})`);
    onIdChange(''); onNameChange(''); onQuantumChange('');
  };
  const show = (state: SchedulerState, text: string, history: boolean) => {
    if (engine.isBusy()) return;
    const rec = new SchedulerRecorder(state);
    rec.emit(text, schedulerModel(state).buildNodes(), { lastUid: state.items.at(-1)?.uid ?? null, statsState: state });
    engine.runOperation(schedulerSnapshots(rec), { instant: true, recordHistory: history && state !== domainState,
      prevStateForHistory: domainState, logText: text });
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const state = engine.restoreHistory();
    if (state) show(state, 'Undo successful.', false);
  };
  const random = () => {
    const pool = ['cmd', 'excel', 'twitter', 'gcc', 'chrome', 'backup', 'python'];
    const count = 1 + Math.floor(Math.random() * 4);
    const items = pool.sort(() => Math.random() - 0.5).slice(0, count)
      .map((name, i) => new TaskNode(i + 1, name, 1 + Math.floor(Math.random() * 4)));
    show(new SchedulerState(items), `Build random [${items.map(t => `#${t.id}:${t.name}(${t.quantum})`).join(', ')}]`, true);
  };
  const field = (label: string, key: string, text: string, onChange: (value: string) => void, width: string) =>
    <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{label}
      <input type="text" value={text} onChange={e => onChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') enqueue(); }}
        className={`${width} rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${errors.includes(key) ? 'animate-shake-error border-rose-600' : 'border-slate-300 dark:border-slate-600'}`} /></label>;
  return <div className="flex flex-wrap items-center gap-1.5">
    {field('ID', 'id', idInput, onIdChange, 'w-16')}
    {field('Name', 'name', nameInput, onNameChange, 'w-24')}
    {field('Quantum', 'quantum', quantumInput, onQuantumChange, 'w-16')}
    <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={enqueue}>Enqueue</Btn>
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy} onClick={() => run((m, r) => m.first(r), false, t => t ? `First -> #${t.id} "${t.name}" (q=${t.quantum})` : null)}>First</Btn>
    <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={() => run((m, r) => m.dequeue(r), true, t => t ? `Dequeue #${t.id} "${t.name}"` : null)}>Dequeue</Btn>
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy} onClick={() => run((m, r) => m.size(r), false, n => `Size -> ${n}`)}>Size</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run((m, r) => m.printScheduler(r), false, out => `Print -> [${out.join(', ')}]`)}>Print</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={() => run((m, r) => m.runFirst(r), true, t => t ? `Run first #${t.id} "${t.name}"` : null)}>Run first</Btn>
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => show(EMPTY_SCHEDULER, 'New empty scheduler', true)}>New</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => run((m, r) => m.clear(r), true, () => 'Clear scheduler')}>Clear</Btn>
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={random}>Build random</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
  </div>;
}

interface ArrayListToolbarProps {
  valueInput: string; onValueChange: (value: string) => void;
  indexInput: string; onIndexChange: (value: string) => void;
  instant: boolean; onInstantChange: (value: boolean) => void;
  isBusy: boolean; canUndo: boolean; domainState: ArrayListState;
  engine: VisualizerEngineHandle<ArrayListState, ArrayTraceMeta, ArrayListViewOptions>;
}

export function ArrayListToolbar({ valueInput, onValueChange, indexInput, onIndexChange, instant, onInstantChange,
  isBusy, canUndo, domainState, engine }: ArrayListToolbarProps) {
  const [capInput, setCapInput] = useState('6');
  const [errorField, setErrorField] = useState('');
  const invalid = (field: string, message: string) => {
    setErrorField(field); engine.setStatus(message); setTimeout(() => setErrorField(''), 600);
    return null;
  };
  const value = () => {
    const raw = valueInput.trim();
    const n = Number(raw);
    return /^-?\d+$/.test(raw) && n >= -9999 && n <= 99999
      ? n : invalid('value', 'Please enter an integer between -9999 and 99999.');
  };
  const index = (allowEnd: boolean) => {
    const raw = indexInput.trim();
    const n = Number(raw);
    const max = domainState.values.length - (allowEnd ? 0 : 1);
    return /^\d+$/.test(raw) && n <= max ? n
      : invalid('index', max < 0 ? 'List is empty.' : `Index out of bounds (expected 0..${max}).`);
  };
  const capacity = () => {
    const raw = capInput.trim();
    const n = Number(raw);
    return /^\d+$/.test(raw) && n >= 1 && n <= 30 ? n
      : invalid('cap', 'Initial capacity must be between 1 and 30.');
  };
  const run = <T,>(action: (model: ArrayListModel, rec: ArraySnapshotRecorder) => T,
    history: boolean, log: (result: T) => string) => {
    if (engine.isBusy()) return;
    const model = new ArrayListModel(domainState);
    const recorder = new ArraySnapshotRecorder(domainState);
    const result = action(model, recorder);
    engine.runOperation(recorder.snapshots, { instant, recordHistory: history, prevStateForHistory: domainState, logText: log(result) });
  };
  const append = () => { const n = value(); if (n !== null) run((m, r) => m.append(n, r), true, () => `Append(${n})`); };
  const prepend = () => { const n = value(); if (n !== null) run((m, r) => m.insert(0, n, r), true, () => `Prepend(${n})`); };
  const insert = () => { const i = index(true); const n = value(); if (i !== null && n !== null) run((m, r) => m.insert(i, n, r), true, () => `Insert(${i}, ${n})`); };
  const get = () => { const i = index(false); if (i !== null) run((m, r) => m.get(i, r), false, v => `Get(${i}) -> ${v}`); };
  const set = () => { const i = index(false); const n = value(); if (i !== null && n !== null) run((m, r) => m.set(i, n, r), true, () => `Set(${i}, ${n})`); };
  const remove = () => { const i = index(false); if (i !== null) run((m, r) => m.deleteAt(i, r), true, v => `Delete(${i}) -> ${v}`); };
  const show = (state: ArrayListState, text: string, history: boolean) => {
    if (engine.isBusy()) return;
    const recorder = new ArraySnapshotRecorder(state);
    recorder.emit(text, state.values, state.capacity, { statsState: state, storage: state.storage });
    engine.runOperation(recorder.snapshots, { instant: true, recordHistory: history, prevStateForHistory: domainState, logText: text });
  };
  const random = () => {
    const cap = capacity(); if (cap === null) return;
    const size = Math.max(1, Math.floor(Math.random() * Math.max(1, Math.floor(2 * cap / 3))) + 1);
    const values: number[] = [];
    while (values.length < size) {
      const n = Math.floor(Math.random() * ARRAYLIST_VISUAL.random.valueRange) + ARRAYLIST_VISUAL.random.minValue;
      if (!values.includes(n) || cap > 9) values.push(n);
    }
    if (Math.random() < ARRAYLIST_VISUAL.random.sortedProbability) values.sort((a, b) => a - b);
    show(new ArrayListState(values, cap), `Build Random [${values.join(', ')}]`, true);
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (restored) show(restored, 'Undo successful.', false);
  };
  const inputClass = (field: string, width: string) => `${width} rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${errorField === field ? 'animate-shake-error border-rose-600' : 'border-slate-300 dark:border-slate-600'}`;
  return <div className="flex flex-wrap items-center gap-1.5">
    <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Value
      <input type="text" value={valueInput} onChange={e => onValueChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') append(); }} className={inputClass('value', 'w-20')} /></label>
    <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Index
      <input type="text" value={indexInput} onChange={e => onIndexChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { if (valueInput.trim()) insert(); else get(); } }} className={inputClass('index', 'w-16')} /></label>
    <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Initial cap
      <input type="text" value={capInput} onChange={e => setCapInput(e.target.value)} className={inputClass('cap', 'w-14')} /></label>
    <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={append}>Append</Btn>
    <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={prepend}>Prepend</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={insert}>Insert</Btn>
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy} onClick={get}>Get</Btn>
    <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={set}>Set</Btn>
    <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={remove}>Delete</Btn>
    <Divider />
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => { const c = capacity(); if (c !== null) show(new ArrayListState([], c), 'New empty ArrayList.', true); }}>New</Btn>
    <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => run((m, r) => m.clear(r), domainState.values.length > 0, () => 'Clear()')}>Clear</Btn>
    <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={random}>Build Random</Btn>
    <InstantToggle checked={instant} onChange={onInstantChange} />
    <Divider />
    <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
  </div>;
}

interface LinkedToolbarProps extends Omit<SinglyToolbarProps, 'engine'> {
  engine: VisualizerEngineHandle<SinglyListState, LinkedTraceMeta, SinglyViewOptions>;
}

export function LinkedToolbar({
  valueInput, onValueChange, indexInput, onIndexChange, instant, onInstantChange,
  isBusy, canUndo, domainState, engine
}: LinkedToolbarProps) {
  const [valueError, setValueError] = useState(false);
  const [indexError, setIndexError] = useState(false);
  const error = (set: (value: boolean) => void, message: string) => {
    set(true);
    engine.setStatus(message);
    setTimeout(() => set(false), 600);
  };
  const value = () => {
    const raw = valueInput.trim();
    const n = Number(raw);
    if (!/^-?\d+$/.test(raw) || n < -9999 || n > 99999) {
      error(setValueError, 'Please enter an integer between -9999 and 99999.');
      return null;
    }
    return n;
  };
  const index = (allowEnd: boolean) => {
    const max = domainState.length - (allowEnd ? 0 : 1);
    const raw = indexInput.trim();
    const n = Number(raw);
    if (!/^\d+$/.test(raw) || n > max) {
      error(setIndexError, max < 0 ? 'List is empty.' : `Index out of bounds (expected 0..${max}).`);
      return null;
    }
    return n;
  };
  const run = <T,>(action: (model: LinkedListModel, recorder: LinkedSnapshotRecorder) => T,
    history: boolean, log: (result: T) => string, clear = false) => {
    if (engine.isBusy()) return;
    const model = new LinkedListModel(domainState);
    const recorder = new LinkedSnapshotRecorder(domainState);
    const result = action(model, recorder);
    if (clear) { onValueChange(''); onIndexChange(''); }
    engine.runOperation(recorder.snapshots, {
      instant, recordHistory: history, prevStateForHistory: domainState, logText: log(result)
    });
  };
  const append = () => { const n = value(); if (n !== null) run((m, r) => m.append(n, r), true, () => `Append(${n})`, true); };
  const prepend = () => { const n = value(); if (n !== null) run((m, r) => m.prepend(n, r), true, () => `Prepend(${n})`, true); };
  const insert = () => {
    const i = index(true); const n = value();
    if (i !== null && n !== null) run((m, r) => m.insert(i, n, r), true, () => `Insert(${i}, ${n})`, true);
  };
  const get = () => { const i = index(false); if (i !== null) run((m, r) => m.get(i, r), false, v => `Get(${i}) -> ${v}`); };
  const set = () => {
    const i = index(false); const n = value();
    if (i !== null && n !== null) run((m, r) => m.set(i, n, r), true, () => `Set(${i}, ${n})`, true);
  };
  const remove = () => {
    const i = index(false);
    if (i !== null) run((m, r) => m.deleteAt(i, r), true, v => `Delete(${i}) -> ${v}`, true);
  };
  const showState = (items: SinglyListState, text: string, logText: string, recordHistory: boolean) => {
    if (engine.isBusy()) return;
    const model = new LinkedListModel(items);
    const recorder = new LinkedSnapshotRecorder(items);
    recorder.emit(text, model.buildBaseNodes(), { statsItems: items, preserveLinks: true });
    engine.runOperation(recorder.snapshots, {
      instant: true, recordHistory, prevStateForHistory: domainState, logText
    });
  };
  const random = () => {
    const { minSize, sizeRange, minValue, valueRange, sortedProbability } = LINKED_VISUAL.random;
    const length = Math.floor(Math.random() * sizeRange) + minSize;
    const values: number[] = [];
    while (values.length < length) {
      const n = Math.floor(Math.random() * valueRange) + minValue;
      if (!values.includes(n)) values.push(n);
    }
    if (Math.random() < sortedProbability) values.sort((a, b) => a - b);
    showState(Object.freeze(values.map(n => new SinglyListNode(n))),
      'Visualization only: a random sample list has been created for practice.', `Build Random [${values.join(', ')}]`, true);
  };
  const undo = () => {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (restored) showState(restored, 'Undo successful.', 'Undo', false);
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <span>Value</span><input type="text" value={valueInput} onChange={e => onValueChange(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') append(); }} placeholder="value"
          className={`w-20 rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${valueError ? 'animate-shake-error border-rose-600' : 'border-slate-300 dark:border-slate-600'}`} />
      </label>
      <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <span>Index</span><input type="text" value={indexInput} onChange={e => onIndexChange(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { if (valueInput.trim()) insert(); else get(); } }} placeholder="index"
          className={`w-16 rounded border px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${indexError ? 'animate-shake-error border-rose-600' : 'border-slate-300 dark:border-slate-600'}`} />
      </label>
      <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={append}>Append</Btn>
      <Btn color="bg-emerald-700 hover:bg-emerald-600" disabled={isBusy} onClick={prepend}>Prepend</Btn>
      <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={insert}>Insert</Btn>
      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy} onClick={get}>Get</Btn>
      <Btn color="bg-sky-700 hover:bg-sky-600" disabled={isBusy} onClick={set}>Set</Btn>
      <Btn color="bg-rose-700 hover:bg-rose-600" disabled={isBusy} onClick={remove}>Delete</Btn>
      <Divider />
      <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={() => showState(EMPTY_SLL_ITEMS, 'New empty list.', 'New() -> empty list', true)}>New</Btn>
      <Btn color="bg-slate-600 hover:bg-slate-500" disabled={isBusy} onClick={() => run((m, r) => m.clear(r), domainState.length > 0, () => 'Clear()')}>Clear</Btn>
      <Btn color="bg-amber-700 hover:bg-amber-600" disabled={isBusy} onClick={random}>Build Random</Btn>
      <InstantToggle checked={instant} onChange={onInstantChange} />
      <Divider />
      <Btn color="bg-violet-800 hover:bg-violet-700" disabled={isBusy || !canUndo} onClick={undo}>Undo</Btn>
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
