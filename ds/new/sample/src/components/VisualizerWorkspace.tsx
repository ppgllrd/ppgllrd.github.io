import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { TraceRecorder } from '../core/trace';
import { useVisualizerSession } from '../core/useVisualizerSession';
import type { InspectorRow, ViewOptionToggleDef } from '../core/types';
import { AVLSceneCompiler, type FlattenedAVLNode } from '../domains/avl/adapter';
import { AVLLayout, type AVLViewOptions } from '../domains/avl/layout';
import { AVLNode, type AVLTraceMeta, AVLTree, TreeUtils, emptyAVLMeta } from '../domains/avl/model';
import { HeapSceneCompiler } from '../domains/heap/adapter';
import { HeapLayout, type HeapNodePos, type HeapViewOptions } from '../domains/heap/layout';
import { type HeapItem, type HeapTraceMeta, HeapUtils, MinHeapModel, emptyHeapMeta } from '../domains/heap/model';
import { PlayListSceneCompiler } from '../domains/playlist/adapter';
import { DoublyLinkedListLayout, type PlayListViewOptions } from '../domains/playlist/layout';
import { PlayListState, SongNode, ListUtils, createPlayListTrace } from '../domains/playlist/model';
import { SinglySceneCompiler } from '../domains/singly/adapter';
import { SinglyLayout, type SinglyViewOptions } from '../domains/singly/layout';
import { LinkedSceneCompiler } from '../domains/linked/adapter';
import { LinkedLayout } from '../domains/linked/layout';
import { LinkedListModel, LinkedSnapshotRecorder } from '../domains/linked/model';
import { ArrayListSceneCompiler } from '../domains/arraylist/adapter';
import { ArrayListLayout, type ArrayListViewOptions } from '../domains/arraylist/layout';
import { ArrayListState, ArraySnapshotRecorder, type ArrayCell } from '../domains/arraylist/model';
import { SchedulerSceneCompiler } from '../domains/scheduler/adapter';
import { SchedulerLayout, type SchedulerViewOptions } from '../domains/scheduler/layout';
import { SchedulerState, SnapshotRecorder as SchedulerRecorder, SchedulerUtils, TaskNode,
  schedulerModel, schedulerSnapshots, type SchedulerVisualNode } from '../domains/scheduler/model';
import { BinaryHeapSceneCompiler } from '../domains/binaryheap/adapter';
import { BinaryHeapLayout, type BinaryHeapViewOptions, type HeapPosition } from '../domains/binaryheap/layout';
import { EMPTY_HEAP as EMPTY_BINARY_HEAP, HeapUtils as BinaryHeapUtils, SnapshotRecorder as BinaryHeapRecorder,
  heapSnapshots } from '../domains/binaryheap/model';
import { StackSceneCompiler } from '../domains/linkedstack/adapter';
import { StackLayout, type StackViewOptions } from '../domains/linkedstack/layout';
import { SnapshotRecorder as StackRecorder, StackUtils, stackModel, stackSnapshots,
  type StackVisualNode } from '../domains/linkedstack/model';
import { QueueSceneCompiler } from '../domains/linkedqueue/adapter';
import { QueueLayout } from '../domains/linkedqueue/layout';
import { SnapshotRecorder as QueueRecorder, QueueUtils, queueModel, queueSnapshots } from '../domains/linkedqueue/model';
import { JavaListSceneCompiler } from '../domains/javalinkedlist/adapter';
import { JavaListLayout } from '../domains/javalinkedlist/layout';
import { SnapshotRecorder as JavaListRecorder, ListUtils as JavaListUtils, listModel, listSnapshots } from '../domains/javalinkedlist/model';
import { ArrayStackSceneCompiler } from '../domains/javaarraystack/adapter';
import { ArrayStackLayout } from '../domains/javaarraystack/layout';
import { arrayStackModel, arrayStackSnapshots, type ArrayStackCell } from '../domains/javaarraystack/model';
import { ArrayQueueSceneCompiler } from '../domains/javaarrayqueue/adapter';
import { ArrayQueueLayout } from '../domains/javaarrayqueue/layout';
import { arrayQueueModel, arrayQueueSnapshots, queueValues } from '../domains/javaarrayqueue/model';
import { JavaArrayListSceneCompiler } from '../domains/javaarraylist/adapter';
import { JavaArrayListLayout } from '../domains/javaarraylist/layout';
import { javaArrayListModel, javaArrayListSnapshots, type Item as JavaArrayListItem } from '../domains/javaarraylist/model';
import { TraversalSceneCompiler } from '../domains/traversal/adapter';
import { TraversalLayout } from '../domains/traversal/layout';
import { makeGraph, traversalSnapshots, type Graph } from '../domains/traversal/model';
import { MergeHeapSceneCompiler } from '../domains/mergeheap/adapter';
import { MergeHeapLayout, type MergeHeapViewOptions } from '../domains/mergeheap/layout';
import { heapRecorder, mergeHeapSnapshots, type HeapKind, type HeapNode } from '../domains/mergeheap/model';
import { HashSceneCompiler } from '../domains/hashfunctions/adapter';
import { HashLayout } from '../domains/hashfunctions/layout';
import { emptyHashState, hashSnapshot, makeWords, simulateHash, validateHashConfig, type HashConfig, type HashStats } from '../domains/hashfunctions/model';
import { HashToolbar } from '../domains/hashfunctions/Toolbar';
import { DijkstraSceneCompiler } from '../domains/dijkstra/adapter';
import { DijkstraLayout } from '../domains/dijkstra/layout';
import { copyGraph, dijkstra, dijkstraSnapshot, GRAPH_PRESETS, initialDijkstra, pathTo, type Graph as WeightedGraph } from '../domains/dijkstra/model';
import { DijkstraToolbar } from '../domains/dijkstra/Toolbar';
import { TableSceneCompiler } from '../domains/hashtable/adapter';
import { TableLayout } from '../domains/hashtable/layout';
import { emptyTable, snapshotTable, type ChainItem, type TableKind } from '../domains/hashtable/model';
import { TableToolbar } from '../domains/hashtable/Toolbar';
import { LinearProbingHashTable } from '../domains/hashtable/linear';
import { SetSceneCompiler } from '../domains/sortedset/adapter';
import { SetLayout } from '../domains/sortedset/layout';
import { initialSet, setSnapshot, type SetKind } from '../domains/sortedset/model';
import { SetToolbar } from '../domains/sortedset/Toolbar';
import {
  SinglyLinkedListModel,
  SinglyListNode,
  SinglyListUtils,
  SinglySnapshotRecorder,
  type SinglyVisualNode
} from '../domains/singly/model';
import { DOMAIN_DESCRIPTORS, type VisualizerDomainId } from '../domains/registry';
import { ArrayListToolbar, AVLToolbar, BinaryHeapToolbar, DictionaryToolbar, HeapToolbar, JavaArrayListToolbar, JavaArrayQueueToolbar, JavaArrayStackToolbar, JavaListToolbar, LinkedToolbar, MergeHeapToolbar, PlayListToolbar, QueueToolbar, SchedulerToolbar, SinglyToolbar, StackToolbar, randomArrayQueue, randomArrayStack, randomJavaArrayList, randomJavaList, randomQueue, randomStack } from './DomainToolbars';
import { InspectorDrawer } from './InspectorDrawer';
import { LegendPanel } from './LegendPanel';
import { PlaybackBar } from './PlaybackBar';

interface WorkspaceShellProps {
  domainId: VisualizerDomainId;
  isDark: boolean;
  drawerOpen: boolean;
  helpOpen: boolean;
  standalone?: boolean;
}

function buildInitialAVL() {
  const tree = new AVLTree(null);
  const silent = { emit() {} };
  for (const v of [30, 15, 45, 10, 25]) tree.insert(v, silent);
  const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(
    tree.root,
    emptyAVLMeta(),
    DOMAIN_DESCRIPTORS.avl.defaultStatus
  );
  return { root: tree.root, snapshots: rec.snapshots };
}

function buildInitialPlayList() {
  const items = ['Aurora', 'Coda', 'Echo'].map(name => new SongNode(name));
  const state = new PlayListState(items, items[0]?.id ?? null);
  const trace = createPlayListTrace(state);
  trace.visual(DOMAIN_DESCRIPTORS.playlist.defaultStatus, { statsState: state });
  return { state, snapshots: trace.snapshots };
}

function buildInitialHeap() {
  const model = new MinHeapModel([]);
  const silent = new TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>([], emptyHeapMeta());
  model.buildHeap([8, 15, 22, 30, 18, 25], silent);
  const rec = new TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>(
    model.items,
    emptyHeapMeta(),
    DOMAIN_DESCRIPTORS.heap.defaultStatus
  );
  return { items: model.items, snapshots: rec.snapshots };
}

function buildInitialSingly() {
  const items = Object.freeze([12, 24, 37, 45].map(val => new SinglyListNode(val)));
  const model = new SinglyLinkedListModel(items);
  const recorder = new SinglySnapshotRecorder(items);
  recorder.emit(DOMAIN_DESCRIPTORS.singly.defaultStatus, model.buildBaseNodes(), {
    statsItems: items,
    keepStatus: true,
    preserveLinks: true
  });
  return { state: items, snapshots: recorder.snapshots };
}

export function VisualizerWorkspace({ domainId, isDark, drawerOpen, helpOpen, standalone }: WorkspaceShellProps) {
  if (domainId === 'avl') {
    return <AVLWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} standalone={standalone} variant="avl" />;
  }
  if (domainId === 'avlset') {
    return <AVLWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} standalone variant="avlset" />;
  }
  if (domainId === 'bst') {
    return <AVLWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} standalone variant="bst" />;
  }
  if (domainId === 'avldictionary') {
    return <AVLWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} standalone variant="avldictionary" />;
  }
  if (domainId === 'linkedstack') {
    return <StackWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'linkedqueue') {
    return <QueueWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'javalinkedlist') {
    return <JavaListWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'javaarraystack') {
    return <JavaArrayStackWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'javaarrayqueue') {
    return <JavaArrayQueueWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'javaarraylist') {
    return <JavaArrayListWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'bft' || domainId === 'dft') {
    return <TraversalWorkspace key={domainId} isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} depthFirst={domainId === 'dft'} />;
  }
  if (domainId === 'leftist' || domainId === 'maxiphobic') {
    return <MergeHeapWorkspace kind={domainId} isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'hashfunctions') {
    return <HashWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'dijkstra' || domainId === 'dijkstraopt') {
    return <DijkstraWorkspace optimized={domainId === 'dijkstraopt'} isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'linearprobing' || domainId === 'separatechaining') {
    return <TableWorkspace key={domainId} kind={domainId} isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'sortedarrayset' || domainId === 'sortedlinkedset') {
    return <SortedSetWorkspace key={domainId} kind={domainId} isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'singly') {
    return <SinglyWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'linked') {
    return <LinkedWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'arraylist') {
    return <ArrayListWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'scheduler') {
    return <SchedulerWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'binaryheap') {
    return <BinaryHeapWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'playlist') {
    return <PlayListWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  return <HeapWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
}

/* ============================================================================
 * AVL WORKSPACE
 * ========================================================================== */
const AVL_VIEW_OPTIONS: AVLViewOptions = {
  structView: false,
  showBalanceFactor: true,
  showNulls: false
};

const AVL_VIEW_DEFS: ViewOptionToggleDef<AVLViewOptions>[] = [
  { key: 'showBalanceFactor', label: 'BF', title: 'Toggle Balance Factor badges', relayout: false },
  { key: 'showNulls', label: 'Nulls', title: 'Toggle Null child indicators', relayout: false },
  { key: 'structView', label: 'Implementation', title: 'Toggle memory struct layout', relayout: true }
];

const BST_VIEW_DEFS: ViewOptionToggleDef<AVLViewOptions>[] = [
  { key: 'showBalanceFactor', label: 'D / H', title: 'Show depth and height badges' },
  { key: 'showNulls', label: 'Nulls', title: 'Toggle null child indicators' },
  { key: 'structView', label: 'Implementation', title: 'Toggle memory struct layout', relayout: true }
];

function AVLWorkspace({ isDark, drawerOpen, helpOpen, standalone, variant }: Omit<WorkspaceShellProps, 'domainId'> & { variant: 'avl' | 'avlset' | 'bst' | 'avldictionary' }) {
  const seed = useMemo(() => standalone
    ? { root: null, snapshots: new TraceRecorder<AVLNode | null, AVLTraceMeta>(
      null, emptyAVLMeta(), DOMAIN_DESCRIPTORS[variant].defaultStatus).snapshots }
    : buildInitialAVL(), [standalone, variant]);
  const [inputValue, setInputValue] = useState('');
  const [valueInput, setValueInput] = useState('');
  const [instant, setInstant] = useState(false);

  const session = useVisualizerSession({
    pluginId: variant,
    isDark,
    initialState: seed.root,
    initialViewOpts: standalone ? { structView: false, showBalanceFactor: false, showNulls: true,
      bst: variant === 'bst', dictionary: variant === 'avldictionary' } : AVL_VIEW_OPTIONS,
    layoutEngine: AVLLayout,
    sceneCompiler: AVLSceneCompiler,
    initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS[variant].defaultStatus,
    onAnimationFinished: () => { setInputValue(''); if (variant === 'avldictionary') setValueInput(''); },
    onRecordClick: (payload, engine) => {
      const node = payload as FlattenedAVLNode | undefined;
      if (node && typeof node.value === 'number') {
        setInputValue(String(node.value));
        if (variant === 'avldictionary') setValueInput(node.entryValue ?? '');
        engine.setStatus(variant === 'avldictionary'
          ? `Copied (${node.value}, "${node.entryValue ?? ''}") into inputs.`
          : `Copied node value ${node.value} into input.`);
      }
    }
  });

  const handleUndo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (restored === undefined) return;
    const recorder = new TraceRecorder<AVLNode | null, AVLTraceMeta>(session.domainState, emptyAVLMeta());
    recorder.emit(restored, { meta: emptyAVLMeta(), text: 'Undo successful.' });
    session.engineHandle.runOperation(recorder.snapshots, {
      nextState: restored,
      instant: false,
      recordHistory: false,
      logText: 'Undo'
    });
  }, [session.domainState, session.engineHandle]);

  usePlaybackShortcuts({
    helpOpen,
    onTogglePause: session.togglePause,
    onStepForward: session.stepForward,
    onStepBackward: session.stepBackward,
    onUndo: handleUndo
  });

  const stats = useMemo(() => TreeUtils.formatSummary(session.domainState), [session.domainState]);
  const rows: InspectorRow[] = variant === 'avldictionary' ? (() => {
    const nodes: AVLNode[] = [];
    const visit = (node: AVLNode | null) => {
      if (!node) return;
      visit(node.left); nodes.push(node); visit(node.right);
    };
    visit(session.domainState);
    const level: AVLNode[] = session.domainState ? [session.domainState] : [];
    for (let i = 0; i < level.length; i++) {
      if (level[i].left) level.push(level[i].left!);
      if (level[i].right) level.push(level[i].right!);
    }
    return [
      { label: 'Keys', value: nodes.map(n => n.value).join(', ') || '-' },
      { label: 'Values', value: nodes.map(n => `"${n.entryValue ?? ''}"`).join(', ') || '-' },
      { label: 'Entries', value: nodes.map(n => `(${n.value}, "${n.entryValue ?? ''}")`).join(', ') || '-' },
      { label: 'Level-order', value: level.map(n => `${n.value}:"${n.entryValue ?? ''}"`).join(', ') || '-' }
    ];
  })() : [
    { label: 'Inorder (Sorted)', value: stats.inorder },
    { label: 'Preorder', value: stats.preorder },
    { label: 'Postorder', value: stats.postorder },
    { label: 'Level-order (BFS)', value: stats.level }
  ];
  const legendItems = useMemo(
    () => DOMAIN_DESCRIPTORS[variant].getLegendItems(session.viewOpts as unknown as Record<string, boolean>),
    [session.viewOpts, variant]
  );

  return (
    <WorkspaceChrome
      canvasRef={session.canvasRef}
      playback={session.playback}
      speed={session.speed}
      onSpeedChange={session.setSpeed}
      onStepBack={session.stepBackward}
      onTogglePause={session.togglePause}
      onStepFwd={session.stepForward}
      onSkip={session.skipToEnd}
      stepMode={session.stepMode}
      onStepModeChange={session.setStepMode}
      autoFit={session.autoFit}
      onAutoFitChange={session.setAutoFit}
      viewOpts={session.viewOpts}
      viewOptionDefs={variant === 'bst' ? BST_VIEW_DEFS : AVL_VIEW_DEFS}
      onToggleViewOption={(k, relayout) =>
        session.updateViewOption({ [k]: !session.viewOpts[k] } as Partial<AVLViewOptions>, relayout)
      }
      statusText={session.statusText}
      metaText={stats.summary}
      legendItems={legendItems}
      onZoomOut={() => session.zoomBy(1 / 1.18)}
      onFitView={session.fitView}
      onZoomIn={() => session.zoomBy(1.18)}
      drawerOpen={drawerOpen}
      drawerTitle={DOMAIN_DESCRIPTORS[variant].drawerTitle}
      inspectorRows={rows}
      logs={session.logs}
      onClearLogs={session.clearLogs}
      toolbar={
        variant === 'avldictionary' ? <DictionaryToolbar
          inputValue={inputValue}
          onInputChange={setInputValue}
          valueInput={valueInput}
          onValueChange={setValueInput}
          instant={instant}
          onInstantChange={setInstant}
          isBusy={session.playback.isBusy}
          canUndo={session.canUndo}
          domainState={session.domainState}
          engine={session.engineHandle}
        /> : <AVLToolbar
          variant={variant}
          inputValue={inputValue}
          onInputChange={setInputValue}
          instant={instant}
          onInstantChange={setInstant}
          isBusy={session.playback.isBusy}
          canUndo={session.canUndo}
          domainState={session.domainState}
          engine={session.engineHandle}
        />
      }
    />
  );
}

/* ============================================================================
 * SINGLY LINKED LIST WORKSPACE
 * ========================================================================== */
const SINGLY_VIEW_OPTIONS: SinglyViewOptions = {};
const SINGLY_VIEW_DEFS: ViewOptionToggleDef<SinglyViewOptions>[] = [];
const STACK_VIEW_OPTIONS: StackViewOptions = {};
const STACK_VIEW_DEFS: ViewOptionToggleDef<StackViewOptions>[] = [];

function StackWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => {
    const state = randomStack(), model = stackModel(state), rec = new StackRecorder(state);
    rec.emit('Ready. Click a node to copy its element.', model.buildNodes(), { statsState: state });
    return { state, snapshots: stackSnapshots(rec) };
  }, []);
  const [valueInput, setValueInput] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: 'linkedstack', isDark, initialState: seed.state, initialViewOpts: STACK_VIEW_OPTIONS,
    layoutEngine: StackLayout, sceneCompiler: StackSceneCompiler, initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.linkedstack.defaultStatus,
    onRecordClick: (payload, engine) => {
      const node = payload as StackVisualNode | undefined;
      if (node) { setValueInput(String(node.e)); engine.setStatus(`Copied element ${node.e}.`); }
    }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (!restored) return;
    const model = stackModel(restored), rec = new StackRecorder(restored);
    rec.emit('Undo successful.', model.buildNodes(), { statsState: restored });
    session.engineHandle.runOperation(stackSnapshots(rec), { instant: true, recordHistory: false, logText: 'Undo' });
  }, [session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const st = session.domainState, size = StackUtils.getSize(st), top = StackUtils.getTop(st), bottom = StackUtils.getBottom(st);
  const rows: InspectorRow[] = [
    { label: 'Elements', value: StackUtils.toArray(st).join(' → ') || 'empty' },
    { label: 'Size', value: String(size) },
    { label: 'Top', value: top === null ? 'null' : String(top) },
    { label: 'Bottom', value: bottom === null ? 'null' : String(bottom) }
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={STACK_VIEW_DEFS} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Size: ${size} | Top: ${top ?? '-'}`}
    legendItems={DOMAIN_DESCRIPTORS.linkedstack.getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.linkedstack.drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<StackToolbar valueInput={valueInput} onValueChange={setValueInput} instant={instant}
      onInstantChange={setInstant} isBusy={session.playback.isBusy} canUndo={session.canUndo}
      domainState={st} engine={session.engineHandle} />} />;
}

function QueueWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => {
    const state = randomQueue(), model = queueModel(state), rec = new QueueRecorder(state);
    rec.emit('Ready. Click a node to copy its element.', model.buildNodes(), { statsState: state });
    return { state, snapshots: queueSnapshots(rec) };
  }, []);
  const [valueInput, setValueInput] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: 'linkedqueue', isDark, initialState: seed.state, initialViewOpts: STACK_VIEW_OPTIONS,
    layoutEngine: QueueLayout, sceneCompiler: QueueSceneCompiler, initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.linkedqueue.defaultStatus,
    onRecordClick: (payload, engine) => {
      const node = payload as StackVisualNode | undefined;
      if (node) { setValueInput(String(node.e)); engine.setStatus(`Copied element ${node.e}.`); }
    }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (!restored) return;
    const model = queueModel(restored), rec = new QueueRecorder(restored);
    rec.emit('Undo successful.', model.buildNodes(), { statsState: restored });
    session.engineHandle.runOperation(queueSnapshots(rec), { instant: true, recordHistory: false, logText: 'Undo' });
  }, [session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const st = session.domainState, size = QueueUtils.getSize(st), first = QueueUtils.getFirst(st), last = QueueUtils.getLast(st);
  const rows: InspectorRow[] = [
    { label: 'Elements', value: QueueUtils.toArray(st).join(' → ') || 'empty' },
    { label: 'Size', value: String(size) },
    { label: 'First', value: first === null ? 'null' : String(first) },
    { label: 'Last', value: last === null ? 'null' : String(last) }
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={STACK_VIEW_DEFS} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Size: ${size} | First: ${first ?? '-'} | Last: ${last ?? '-'}`}
    legendItems={DOMAIN_DESCRIPTORS.linkedqueue.getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.linkedqueue.drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<QueueToolbar valueInput={valueInput} onValueChange={setValueInput} instant={instant}
      onInstantChange={setInstant} isBusy={session.playback.isBusy} canUndo={session.canUndo}
      domainState={st} engine={session.engineHandle} />} />;
}

function JavaListWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => {
    const state = randomJavaList(), model = listModel(state), rec = new JavaListRecorder(state);
    rec.emit('Ready. Click a node to copy its element.', model.buildNodes(), { statsState: state });
    return { state, snapshots: listSnapshots(rec) };
  }, []);
  const [valueInput, setValueInput] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: 'javalinkedlist', isDark, initialState: seed.state, initialViewOpts: STACK_VIEW_OPTIONS,
    layoutEngine: JavaListLayout, sceneCompiler: JavaListSceneCompiler, initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.javalinkedlist.defaultStatus,
    onRecordClick: (payload, engine) => {
      const node = payload as StackVisualNode | undefined;
      if (node) { setValueInput(String(node.e)); engine.setStatus(`Copied element ${node.e}.`); }
    }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (!restored) return;
    const model = listModel(restored), rec = new JavaListRecorder(restored);
    rec.emit('Undo successful.', model.buildNodes(), { statsState: restored });
    session.engineHandle.runOperation(listSnapshots(rec), { instant: true, recordHistory: false, logText: 'Undo' });
  }, [session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const st = session.domainState, size = JavaListUtils.getSize(st), first = JavaListUtils.getFirst(st), last = JavaListUtils.getLast(st);
  const rows: InspectorRow[] = [
    { label: 'Elements', value: JavaListUtils.toArray(st).join(' → ') || 'empty' },
    { label: 'Size', value: String(size) },
    { label: 'First', value: first === null ? 'null' : String(first) },
    { label: 'Last', value: last === null ? 'null' : String(last) }
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={STACK_VIEW_DEFS} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Size: ${size} | First: ${first ?? '-'} | Last: ${last ?? '-'}`}
    legendItems={DOMAIN_DESCRIPTORS.javalinkedlist.getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.javalinkedlist.drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<JavaListToolbar valueInput={valueInput} onValueChange={setValueInput} instant={instant}
      onInstantChange={setInstant} isBusy={session.playback.isBusy} canUndo={session.canUndo}
      domainState={st} engine={session.engineHandle} />} />;
}

function JavaArrayStackWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => {
    const state = randomArrayStack(), model = arrayStackModel(state);
    const snapshot = model.snapshot('Ready. Click a value to copy it.', model.values, model.capacity, { storage: model.storage });
    return { state, snapshots: arrayStackSnapshots([snapshot]) };
  }, []);
  const [valueInput, setValueInput] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: 'javaarraystack', isDark, initialState: seed.state, initialViewOpts: STACK_VIEW_OPTIONS,
    layoutEngine: ArrayStackLayout, sceneCompiler: ArrayStackSceneCompiler, initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.javaarraystack.defaultStatus,
    onRecordClick: (payload, engine) => {
      const cell = payload as ArrayStackCell | undefined;
      const value = cell?.v ?? cell?.garbageV;
      if (value != null) { setValueInput(String(value)); engine.setStatus(`Copied element ${value}.`); }
    }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const state = session.engineHandle.restoreHistory();
    if (!state) return;
    const model = arrayStackModel(state);
    const snapshot = model.snapshot('Undo successful.', model.values, model.capacity, { storage: model.storage });
    session.engineHandle.runOperation(arrayStackSnapshots([snapshot]), { instant: true, recordHistory: false, logText: 'Undo' });
  }, [session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const st = session.domainState, size = st.values.length, top = st.values.at(-1);
  const rows: InspectorRow[] = [
    { label: 'Elements', value: st.values.join(' → ') || 'empty' },
    { label: 'Size', value: String(size) }, { label: 'Capacity', value: String(st.capacity) },
    { label: 'Top', value: top === undefined ? 'empty' : String(top) }
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={STACK_VIEW_DEFS} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Size: ${size} | Capacity: ${st.capacity} | Top: ${top ?? '-'}`}
    legendItems={DOMAIN_DESCRIPTORS.javaarraystack.getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.javaarraystack.drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<JavaArrayStackToolbar valueInput={valueInput} onValueChange={setValueInput} instant={instant}
      onInstantChange={setInstant} isBusy={session.playback.isBusy} canUndo={session.canUndo}
      domainState={st} engine={session.engineHandle} />} />;
}

function JavaArrayQueueWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => {
    const state = randomArrayQueue(), model = arrayQueueModel(state);
    return { state, snapshots: arrayQueueSnapshots([model.snapshot('Ready. Click a value to copy it.')]) };
  }, []);
  const [valueInput, setValueInput] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: 'javaarrayqueue', isDark, initialState: seed.state, initialViewOpts: STACK_VIEW_OPTIONS,
    layoutEngine: ArrayQueueLayout, sceneCompiler: ArrayQueueSceneCompiler, initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.javaarrayqueue.defaultStatus,
    onRecordClick: (payload, engine) => {
      const cell = payload as ArrayStackCell | undefined;
      const value = cell?.v ?? cell?.garbageV;
      if (value != null) { setValueInput(String(value)); engine.setStatus(`Copied element ${value}.`); }
    }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const state = session.engineHandle.restoreHistory();
    if (!state) return;
    const model = arrayQueueModel(state);
    session.engineHandle.runOperation(arrayQueueSnapshots([model.snapshot('Undo successful.')]), { instant: true, recordHistory: false, logText: 'Undo' });
  }, [session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const st = session.domainState, values = queueValues(st), first = values[0], last = values.at(-1);
  const rows: InspectorRow[] = [
    { label: 'Elements', value: values.join(' → ') || 'empty' },
    { label: 'Size', value: String(st.size) }, { label: 'Capacity', value: String(st.capacity) },
    { label: 'First index', value: String(st.first) }, { label: 'Last index', value: String(st.last) }
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={STACK_VIEW_DEFS} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Size: ${st.size} | First: ${first ?? '-'} | Last: ${last ?? '-'} | Capacity: ${st.capacity}`}
    legendItems={DOMAIN_DESCRIPTORS.javaarrayqueue.getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.javaarrayqueue.drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<JavaArrayQueueToolbar valueInput={valueInput} onValueChange={setValueInput} instant={instant}
      onInstantChange={setInstant} isBusy={session.playback.isBusy} canUndo={session.canUndo}
      domainState={st} engine={session.engineHandle} />} />;
}

function JavaArrayListWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => {
    const state = randomJavaArrayList(), model = javaArrayListModel(state);
    return { state, snapshots: javaArrayListSnapshots([model.snapshot('Ready. Click a slot to copy its index and value.',
      model.values, model.capacity, { size: model.values.length })]) };
  }, []);
  const [valueInput, setValueInput] = useState('');
  const [indexInput, setIndexInput] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: 'javaarraylist', isDark, initialState: seed.state, initialViewOpts: STACK_VIEW_OPTIONS,
    layoutEngine: JavaArrayListLayout, sceneCompiler: JavaArrayListSceneCompiler, initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.javaarraylist.defaultStatus,
    onRecordClick: (payload, engine) => {
      const cell = payload as JavaArrayListItem | undefined;
      if (cell) { setIndexInput(String(cell.i)); setValueInput(cell.v === '?' ? '' : String(cell.v)); engine.setStatus(`Selected index ${cell.i}.`); }
    }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const state = session.engineHandle.restoreHistory();
    if (!state) return;
    const model = javaArrayListModel(state);
    const snapshot = model.snapshot('Undo successful.', model.values, model.capacity, { size: model.values.length });
    session.engineHandle.runOperation(javaArrayListSnapshots([snapshot]), { instant: true, recordHistory: false, logText: 'Undo' });
  }, [session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const st = session.domainState;
  const rows: InspectorRow[] = [
    { label: 'Elements', value: st.values.join(' → ') || 'empty' },
    { label: 'Size', value: String(st.values.length) }, { label: 'Capacity', value: String(st.capacity) }
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={STACK_VIEW_DEFS} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Size: ${st.values.length} | Capacity: ${st.capacity}`}
    legendItems={DOMAIN_DESCRIPTORS.javaarraylist.getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.javaarraylist.drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<JavaArrayListToolbar valueInput={valueInput} onValueChange={setValueInput} indexInput={indexInput} onIndexChange={setIndexInput}
      instant={instant} onInstantChange={setInstant} isBusy={session.playback.isBusy} canUndo={session.canUndo}
      domainState={st} engine={session.engineHandle} />} />;
}

function TraversalWorkspace({ isDark, drawerOpen, helpOpen, depthFirst }: Omit<WorkspaceShellProps, 'domainId'> & { depthFirst: boolean }) {
  const seed = useMemo(() => {
    const graph = makeGraph('graph1'), start = graph.nodes[0].id;
    const snapshots = traversalSnapshots(graph, start, depthFirst);
    return { state: snapshots[0].state, snapshots: [snapshots[0]] };
  }, [depthFirst]);
  const [graphChoice, setGraphChoice] = useState('graph1');
  const [instant, setInstant] = useState(false);
  const domainId = depthFirst ? 'dft' : 'bft';
  const session = useVisualizerSession({
    pluginId: domainId, isDark, initialState: seed.state, initialViewOpts: STACK_VIEW_OPTIONS,
    layoutEngine: TraversalLayout, sceneCompiler: TraversalSceneCompiler, initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS[domainId].defaultStatus
  });
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: () => {} });
  const st = session.domainState, step = st.step;
  const label = (id: number | null) => id === null ? 'null' : st.graph.nodes.find(n => n.id === id)?.label.trim() ?? String(id);
  const display = (graph: Graph, start: number) => {
    const first = traversalSnapshots(graph, start, depthFirst)[0];
    session.engineHandle.runOperation([first], { instant: true, recordHistory: false });
  };
  const changeGraph = (choice: string) => {
    if (session.engineHandle.isBusy()) return;
    const graph = makeGraph(choice);
    setGraphChoice(choice);
    display(graph, graph.nodes[0].id);
  };
  const run = () => {
    if (session.engineHandle.isBusy()) return;
    session.engineHandle.runOperation(traversalSnapshots(st.graph, st.start, depthFirst),
      { instant, recordHistory: false, logText: `${depthFirst ? 'DFT' : 'BFT'} from ${label(st.start)}` });
  };
  const rows: InspectorRow[] = [
    { label: depthFirst ? 'Stack' : 'Queue', value: step.pending.map(p => `${label(p.src)} → ${label(p.dest)}`).join(', ') || 'empty' },
    { label: 'Visited sequence', value: step.visitedSequence.map(label).join(' → ') || 'empty' },
    { label: 'Parents', value: [...step.parentMap].map(([id, parent]) => `${label(id)}: ${label(parent)}`).join(', ') || 'empty' },
    { label: 'v / w / u', value: [step.currentV, step.currentW, step.currentU].map(label).join(' / ') }
  ];
  const pseudocode: Array<[number, string]> = [
    [0, `Initialize ${depthFirst ? 'stack S' : 'queue Q'} with null → source`],
    [2, 'Initialize Parents as empty'], [4, `While ${depthFirst ? 'S' : 'Q'} is not empty:`],
    [5, `  ${depthFirst ? 'Destack' : 'Dequeue'} v → w`], [6, '  If w is not visited:'],
    [7, '    Mark w as visited'], [9, '    Parent[w] = v'], [10, '    For each neighbor u of w:'],
    [11, '      If u is not visited:'], [12, `        ${depthFirst ? 'Enstack' : 'Enqueue'} w → u`]
  ];
  const panel = <aside aria-label="Traversal state" className="w-56 shrink-0 overflow-auto border-l border-slate-200 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-900 sm:w-64">
    <div className="font-semibold">{depthFirst ? 'DFT' : 'BFT'} pseudocode</div>
    <pre className="my-1 whitespace-pre-wrap font-mono">{pseudocode.map(([line, text]) =>
      <div key={line} className={line === step.line ? 'bg-amber-300 text-black' : ''}>{text}</div>)}</pre>
    {rows.map(row => <div key={row.label} className="break-words"><strong>{row.label}:</strong> {row.value}</div>)}
  </aside>;
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={STACK_VIEW_DEFS} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Visited: ${step.visited.size} / ${st.graph.nodes.length}`}
    legendItems={DOMAIN_DESCRIPTORS[domainId].getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS[domainId].drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs} scenePanel={panel}
    toolbar={<div className="flex flex-wrap items-center gap-2 text-xs">
      <label>Graph <select aria-label="Graph" value={graphChoice} disabled={session.playback.isBusy}
        onChange={e => changeGraph(e.target.value)} className="rounded border bg-white p-1 dark:bg-slate-950">
        {([['graph1', 'Sample'], ['weightedRandom', 'Random'], ['complete7', 'Complete'], ['cycle10', 'Cycle'],
          ['star12', 'Star'], ['grid5x5', 'Grid'], ['tree5', 'Binary Tree'], ['bridge8', 'Bridge Graph']] as const)
          .map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>Start <select aria-label="Start vertex" value={st.start} disabled={session.playback.isBusy}
        onChange={e => display(st.graph, Number(e.target.value))} className="rounded border bg-white p-1 dark:bg-slate-950">
        {st.graph.nodes.map(n => <option key={n.id} value={n.id}>{n.label.trim()}</option>)}
      </select></label>
      <button disabled={session.playback.isBusy} onClick={run} className="rounded bg-emerald-700 px-3 py-1 font-semibold text-white disabled:opacity-50">Start</button>
      <button disabled={session.playback.isBusy} onClick={() => display(st.graph, st.start)} className="rounded bg-slate-600 px-3 py-1 font-semibold text-white disabled:opacity-50">Reset</button>
      <label><input type="checkbox" checked={instant} onChange={e => setInstant(e.target.checked)} /> Instant</label>
    </div>} />;
}

const ARRAY_VIEW_OPTIONS: ArrayListViewOptions = {};
const ARRAY_VIEW_DEFS: ViewOptionToggleDef<ArrayListViewOptions>[] = [];

const BINARY_HEAP_OPTIONS: BinaryHeapViewOptions = { showIndices: true, showNulls: true };
const BINARY_HEAP_DEFS: ViewOptionToggleDef<BinaryHeapViewOptions>[] = [
  { key: 'showIndices', label: 'Idx', title: 'Toggle index badges' },
  { key: 'showNulls', label: 'Nulls', title: 'Toggle null child links' }
];

function SortedSetWorkspace({ kind, isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'> & { kind: SetKind }) {
  const seed = useMemo(() => initialSet(kind, [3, 8, 14, 21]), [kind]);
  const [value, setValue] = useState('');
  const session = useVisualizerSession({
    pluginId: kind, isDark, initialState: seed, initialViewOpts: {}, layoutEngine: SetLayout, sceneCompiler: SetSceneCompiler,
    initialSnapshots: [setSnapshot(seed, DOMAIN_DESCRIPTORS[kind].defaultStatus)],
    initialStatus: DOMAIN_DESCRIPTORS[kind].defaultStatus,
    onRecordClick: (payload, engine) => { if (typeof payload === 'number') { setValue(String(payload)); engine.setStatus(`Selected ${payload}.`); } }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (restored) session.engineHandle.runOperation([setSnapshot(restored, 'Undo successful.')], { instant: true, logText: 'Undo' });
  }, [session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const state = session.domainState;
  const rows: InspectorRow[] = [
    { label: 'Set', value: `{${state.items.map(item => item.value).join(', ')}}` },
    { label: 'Size', value: String(state.displaySize ?? state.items.length) },
    ...(kind === 'sortedarrayset' ? [{ label: 'Capacity', value: String(state.capacity) }] : [])
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={[]} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Size: ${state.displaySize ?? state.items.length}${kind === 'sortedarrayset' ? ` | Capacity: ${state.capacity}` : ''}`}
    legendItems={DOMAIN_DESCRIPTORS[kind].getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS[kind].drawerTitle} inspectorRows={rows} logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<SetToolbar state={state} engine={session.engineHandle} value={value} setValue={setValue}
      busy={session.playback.isBusy} canUndo={session.canUndo} undo={undo} />} />;
}

function TableWorkspace({ kind, isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'> & { kind: TableKind }) {
  const seed = useMemo(() => emptyTable(kind), [kind]);
  const [input, setInput] = useState(''), [instant, setInstant] = useState(false);
  const [cap, setCap] = useState(seed.capacity);
  const session = useVisualizerSession({
    pluginId: kind, isDark, initialState: seed, initialViewOpts: {}, layoutEngine: TableLayout, sceneCompiler: TableSceneCompiler,
    initialSnapshots: [snapshotTable(seed, { text: DOMAIN_DESCRIPTORS[kind].defaultStatus })],
    initialStatus: DOMAIN_DESCRIPTORS[kind].defaultStatus,
    onRecordClick: (payload, engine) => { if (typeof payload === 'string') { setInput(payload); engine.setStatus(`Selected '${payload}'.`); } }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (!restored) return;
    if ((kind === 'linearprobing' ? [7, 11, 17] : [5, 7, 11]).includes(restored.capacity)) setCap(restored.capacity);
    session.engineHandle.runOperation([snapshotTable(session.domainState), snapshotTable(restored, { text: 'Undo successful.' })],
      { instant: true, logText: 'Undo' });
  }, [kind, session.domainState, session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const state = session.domainState, linear = kind === 'linearprobing';
  const cluster = linear ? (() => {
    const ht = new LinearProbingHashTable(state.capacity, state.maxLoadFactor);
    ht.table = [...state.table as (string | null)[]]; ht.size = state.size; return ht.getMaxCluster();
  })() : state.maxDepth ?? 0;
  const rows: InspectorRow[] = state.table.map((entry, index) => ({
    label: String(index), value: Array.isArray(entry) ? (entry as ChainItem[]).map(item => item.key).join(' → ') || 'null' : entry ?? 'null'
  }));
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={[]} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Size: ${state.size} | Cap: ${state.capacity} | α: ${(state.size / state.capacity).toFixed(2)} | ${linear ? 'Max Cluster' : 'Max Depth'}: ${cluster}`}
    legendItems={DOMAIN_DESCRIPTORS[kind].getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS[kind].drawerTitle} inspectorRows={rows} logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<TableToolbar state={state} engine={session.engineHandle} input={input} setInput={setInput} busy={session.playback.isBusy}
      canUndo={session.canUndo} instant={instant} setInstant={setInstant} undo={undo} cap={cap} setCap={setCap} />} />;
}

function DijkstraWorkspace({ optimized, isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'> & { optimized: boolean }) {
  const [graph, setGraph] = useState(() => copyGraph(GRAPH_PRESETS.sample));
  const [source, setSource] = useState('a');
  const [locked, setLocked] = useState(false);
  const [mode, setMode] = useState<'select' | 'addNode' | 'addEdge' | 'delete'>('select');
  const [edgeSource, setEdgeSource] = useState<string | null>(null);
  const [editingEdge, setEditingEdge] = useState<{ u: string; v: string; weight: string } | null>(null);
  const [edgeError, setEdgeError] = useState('');
  const [timeline, setTimeline] = useState<string[]>([]);
  const graphRef = useRef(graph);
  graphRef.current = graph;
  const dragOffset = useRef({ x: 0, y: 0 });
  const initial = useMemo(() => initialDijkstra(GRAPH_PRESETS.sample), []);
  const id = optimized ? 'dijkstraopt' : 'dijkstra';
  const session = useVisualizerSession({
    pluginId: id, isDark, initialState: initial, initialViewOpts: {}, layoutEngine: DijkstraLayout,
    sceneCompiler: DijkstraSceneCompiler,
    initialSnapshots: [dijkstraSnapshot(initial, DOMAIN_DESCRIPTORS[id].defaultStatus)],
    initialStatus: DOMAIN_DESCRIPTORS[id].defaultStatus,
    onCanvasClick: (point, engine) => {
      if (!optimized || locked || mode !== 'addNode') return;
      const next = copyGraph(graphRef.current);
      let n = 1; while (Object.hasOwn(next.nodes, `v${n}`)) n++;
      next.nodes[`v${n}`] = { x: Math.round(point.x), y: Math.round(point.y) };
      graphRef.current = next; setGraph(next);
      if (!source) setSource(`v${n}`);
      engine.runOperation([dijkstraSnapshot(initialDijkstra(next), `Added vertex v${n}.`)], { instant: true });
    },
    onRecordClick: (payload, engine) => {
      if (!optimized || locked || !payload || typeof payload !== 'object') return;
      const data = payload as { type?: string; id?: string; index?: number };
      const next = copyGraph(graphRef.current);
      if (data.type === 'node' && data.id && Object.hasOwn(next.nodes, data.id)) {
        if (mode === 'delete') {
          delete next.nodes[data.id]; next.edges = next.edges.filter(e => e.u !== data.id && e.v !== data.id);
          graphRef.current = next; setGraph(next);
          if (source === data.id) setSource(Object.keys(next.nodes)[0] ?? '');
          engine.runOperation([dijkstraSnapshot(initialDijkstra(next), `Deleted vertex ${data.id}.`)], { instant: true });
        } else if (mode === 'addEdge') {
          if (!edgeSource) { setEdgeSource(data.id); engine.setStatus(`Select a target for ${data.id}.`); }
          else if (edgeSource === data.id) setEdgeSource(null);
          else {
            const edge = next.edges.find(e => e.u === edgeSource && e.v === data.id || !next.directed && e.v === edgeSource && e.u === data.id);
            setEdgeError(''); setEditingEdge({ u: edgeSource, v: data.id, weight: String(edge?.w ?? 4) }); setEdgeSource(null);
          }
        }
      } else if (data.type === 'edge' && data.index !== undefined && next.edges[data.index]) {
        const edge = next.edges[data.index];
        if (mode === 'delete') {
          next.edges.splice(data.index, 1); graphRef.current = next; setGraph(next);
          engine.runOperation([dijkstraSnapshot(initialDijkstra(next), 'Deleted edge.')], { instant: true });
        } else if (mode === 'select' || mode === 'addEdge') {
          setEdgeError(''); setEditingEdge({ u: edge.u, v: edge.v, weight: String(edge.w) });
        }
      }
    },
    onRecordDrag: (payload, point, phase, engine) => {
      if (!optimized || locked || mode !== 'select' || !payload || typeof payload !== 'object') return false;
      const data = payload as { type?: string; id?: string };
      if (data.type !== 'node' || !data.id || !Object.hasOwn(graphRef.current.nodes, data.id)) return false;
      if (phase === 'start') {
        const node = graphRef.current.nodes[data.id]; dragOffset.current = { x: node.x - point.x, y: node.y - point.y };
      } else if (phase === 'move') {
        const next = copyGraph(graphRef.current);
        next.nodes[data.id] = { x: Math.round(point.x + dragOffset.current.x), y: Math.round(point.y + dragOffset.current.y) };
        graphRef.current = next; setGraph(next);
        engine.runOperation([dijkstraSnapshot(initialDijkstra(next), `Moved vertex ${data.id}.`)], { instant: true });
      }
      return true;
    }
  });
  const showGraph = (next: WeightedGraph) => {
    graphRef.current = next; setGraph(next); setEdgeSource(null);
    const state = initialDijkstra(next);
    session.engineHandle.runOperation([dijkstraSnapshot(state, DOMAIN_DESCRIPTORS[id].defaultStatus)], { instant: true });
  };
  const reset = () => {
    setLocked(false); setTimeline([]); setEdgeSource(null);
    const state = initialDijkstra(graph);
    session.engineHandle.resetView(state, DOMAIN_DESCRIPTORS[id].defaultStatus);
    session.engineHandle.runOperation([dijkstraSnapshot(state, DOMAIN_DESCRIPTORS[id].defaultStatus)], { instant: true });
  };
  const start = () => {
    if (!Object.hasOwn(graph.nodes, source)) { session.engineHandle.setStatus('Please add a source vertex.'); return; }
    const snapshots = dijkstra(graph, source, optimized);
    setTimeline(snapshots.map(snapshot => snapshot.text));
    setLocked(true); session.setStepMode(true);
    session.engineHandle.runOperation(snapshots);
  };
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: session.stepBackward });
  const state = session.domainState;
  const rows: InspectorRow[] = Object.entries(state.optimal).map(([v, c]) => ({
    label: v, value: `${c.cost} : ${pathTo(state, v).join(' → ')}`
  }));
  const side = <aside aria-label="Dijkstra state" className="w-80 shrink-0 overflow-auto border-l border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-900">
    <h2 className="mb-1 font-bold">Priority Queue (Extensions)</h2>
    <table className="w-full text-left"><thead><tr><th>Source</th><th>Dest</th><th>Cost</th></tr></thead>
      <tbody>{state.queue.map((ext, i) => <tr key={i} className={state.sortingIndex === i ? 'bg-amber-200 text-slate-900' : ''}>
        <td>{ext.src}</td><td>{ext.dst}</td><td>{ext.cost}</td></tr>)}</tbody></table>
    {state.selected && <p className="my-2">Selected: {state.selected.src} → {state.selected.dst} ({state.selected.cost})</p>}
    <h2 className="mb-1 mt-4 font-bold">costOpt (Optimal Paths)</h2>
    <table className="w-full text-left"><thead><tr><th>Vertex</th><th>Cost</th><th>Path</th></tr></thead>
      <tbody>{Object.entries(state.optimal).map(([vertex, cost]) => <tr key={vertex}
        onMouseEnter={() => session.updateViewOption({ hoveredPath: vertex })}
        onMouseLeave={() => session.updateViewOption({ hoveredPath: null })}>
        <td>{vertex}</td><td>{cost.cost}</td><td>{pathTo(state, vertex).join(' → ')}</td></tr>)}</tbody></table>
    {optimized && timeline.length > 0 && <div className="mt-4">
      <label className="font-bold" htmlFor="dijkstra-timeline">Timeline ({session.playback.index + 1} / {timeline.length})</label>
      <input id="dijkstra-timeline" aria-label="Algorithm timeline scrubber" type="range" min="0" max={timeline.length - 1}
        value={session.playback.index} onChange={e => session.seek(Number(e.target.value))} className="w-full" />
      <ol className="max-h-48 overflow-auto">{timeline.map((text, i) => <li key={i}>
        <button type="button" className={`w-full px-1 py-1 text-left ${i === session.playback.index ? 'bg-sky-200 text-slate-900' : ''}`}
          onClick={() => session.seek(i)}>#{i + 1} {text}</button></li>)}</ol>
    </div>}
  </aside>;
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={[]} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Optimized: ${Object.keys(state.optimal).length} / ${Object.keys(state.graph.nodes).length}`}
    legendItems={DOMAIN_DESCRIPTORS[id].getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS[id].drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs} scenePanel={side}
    toolbar={<>
      <DijkstraToolbar graph={graph} setGraph={showGraph} source={source} setSource={setSource}
        optimized={optimized} locked={locked} start={start} reset={reset} setStatus={session.engineHandle.setStatus} />
      {optimized && <div className="mt-1 flex flex-wrap items-center gap-1 text-xs">
        {(['select', 'addNode', 'addEdge', 'delete'] as const).map(item => <button key={item} type="button" disabled={locked}
          aria-pressed={mode === item} className={`rounded border px-2 py-1 disabled:opacity-40 ${mode === item ? 'bg-sky-700 text-white' : 'bg-white text-slate-900'}`}
          onClick={() => { setMode(item); setEdgeSource(null); }}>{({ select: 'Select / Drag', addNode: 'Add Node', addEdge: 'Add Edge', delete: 'Delete' })[item]}</button>)}
        <span>{mode === 'addEdge' && edgeSource ? `Select target for ${edgeSource}` : 'Use the canvas to edit the graph.'}</span>
      </div>}
      {editingEdge && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" role="dialog" aria-modal="true" aria-label="Edge weight">
        <form className="rounded bg-white p-4 text-slate-900 shadow-xl" onSubmit={e => {
          e.preventDefault(); const weight = Number(editingEdge.weight);
          if (!/^\d+$/.test(editingEdge.weight) || weight < 1 || weight > 999) {
            setEdgeError('Enter an integer edge weight between 1 and 999.'); return;
          }
          const next = copyGraph(graphRef.current);
          const edge = next.edges.find(e => e.u === editingEdge.u && e.v === editingEdge.v ||
            !next.directed && e.u === editingEdge.v && e.v === editingEdge.u);
          if (edge) edge.w = weight; else next.edges.push({ u: editingEdge.u, v: editingEdge.v, w: weight });
          showGraph(next); setEditingEdge(null);
        }}>
          <label>Weight {editingEdge.u} → {editingEdge.v} <input aria-label="Edge weight" type="number" min="1" max="999"
            className="ml-2 w-20 rounded border p-1" value={editingEdge.weight}
            onChange={e => setEditingEdge({ ...editingEdge, weight: e.target.value })} /></label>
          {edgeError && <p role="alert" className="mt-2 text-red-700">{edgeError}</p>}
          <div className="mt-3 flex gap-2"><button type="submit" className="rounded bg-sky-700 px-3 py-1 text-white">Save</button>
            <button type="button" onClick={() => setEditingEdge(null)}>Cancel</button></div>
        </form></div>}
    </>} />;
}

function HashWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const [config, setConfig] = useState<HashConfig>({ mode: 'MODULAR', m: 101, n: 50000, pattern: 'random',
    offset: 'fixed', prime: 1009, a: 59, b: 17, base: 31, dataset: 'unique' });
  const [instant, setInstant] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<Array<{ config: HashConfig; stats: HashStats }>>([]);
  const cache = useRef(new Map<string, string[]>());
  const pending = useRef<HashConfig | null>(null);
  const seed = useMemo(() => emptyHashState(), []);
  const session = useVisualizerSession({
    pluginId: 'hashfunctions', isDark, initialState: seed, initialViewOpts: {},
    layoutEngine: HashLayout, sceneCompiler: HashSceneCompiler,
    initialSnapshots: [hashSnapshot(seed, DOMAIN_DESCRIPTORS.hashfunctions.defaultStatus)],
    initialStatus: DOMAIN_DESCRIPTORS.hashfunctions.defaultStatus
  });
  useEffect(() => {
    const c = pending.current, { playback, domainState } = session;
    if (c && playback.state === 'IDLE' && !playback.isBusy && domainState.stats.n === c.n && playback.index === playback.total - 1) {
      pending.current = null;
      setHistory(previous => [{ config: c, stats: domainState.stats }, ...previous].slice(0, 20));
    }
  }, [session.playback, session.domainState]);
  const reset = () => {
    pending.current = null;
    session.engineHandle.resetView(emptyHashState(), DOMAIN_DESCRIPTORS.hashfunctions.defaultStatus);
  };
  const run = () => {
    if (session.engineHandle.isBusy()) return;
    const error = validateHashConfig(config);
    if (error) { session.engineHandle.setStatus(error); return; }
    let words: string[] | undefined;
    if (config.mode === 'POLY') {
      const key = `${config.dataset}:${config.n}`;
      words = cache.current.get(key);
      if (!words) { words = makeWords(config.n, config.dataset); cache.current.set(key, words); }
    }
    const snapshots = simulateHash(config, Math.random, words);
    pending.current = { ...config };
    session.engineHandle.runOperation(snapshots, { instant });
  };
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: () => {} });
  const stats = session.domainState.stats;
  const rows: InspectorRow[] = [
    { label: 'Table size', value: String(stats.m) }, { label: 'Keys', value: String(stats.n) },
    { label: 'Load', value: stats.mean.toFixed(2) }, { label: 'Empty buckets', value: String(stats.empty) },
    { label: 'Maximum bucket', value: String(stats.max) }, { label: 'Standard deviation', value: stats.std.toFixed(2) },
    { label: 'Coefficient of variation', value: stats.cv.toFixed(2) }
  ];
  const formula = config.mode === 'MODULAR' ? 'hash(k) = k mod M' : config.mode === 'MAD'
    ? 'hash(k) = ((a · k + b) mod p) mod M' : 'hash(s) = Σ s[i] · p^(n−1−i) mod M';
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={[]} onToggleViewOption={() => {}}
    statusText={`${formula} — ${session.statusText}`}
    metaText={`M: ${stats.m} | N: ${stats.n} | Load: ${stats.mean.toFixed(2)} | Empty: ${stats.empty} | Max: ${stats.max} | σ: ${stats.std.toFixed(2)} | CV: ${stats.cv.toFixed(2)}`}
    legendItems={DOMAIN_DESCRIPTORS.hashfunctions.getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.hashfunctions.drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<HashToolbar config={config} setConfig={setConfig} instant={instant} setInstant={setInstant}
      busy={session.playback.isBusy} onRun={run} onReset={reset} historyOpen={historyOpen} setHistoryOpen={setHistoryOpen} historyCount={history.length} />}
    scenePanel={historyOpen ? <aside aria-label="Simulation history" className="w-80 shrink-0 overflow-auto border-l border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-900">
      <h2 className="font-bold">Simulation history</h2>
      {history.map((item, i) => <div key={i} className="border-b border-slate-200 py-2 dark:border-slate-700">
        <strong>{item.config.mode}</strong> · M={item.stats.m}, N={item.stats.n}<br />
        {item.config.mode === 'POLY' ? `p=${item.config.base}, ${item.config.dataset}` : item.config.mode === 'MAD'
          ? `p=${item.config.prime}, a=${item.config.a}, b=${item.config.b}, ${item.config.pattern}` : `${item.config.pattern}, ${item.config.offset}`}<br />
        Empty: {item.stats.empty} · Max: {item.stats.max} · σ: {item.stats.std.toFixed(2)} · CV: {item.stats.cv.toFixed(2)}
      </div>)}
    </aside> : undefined} />;
}

const MERGE_HEAP_DEFS: ViewOptionToggleDef<MergeHeapViewOptions>[] = [
  { key: 'showNulls', label: 'Nulls', title: 'Toggle null child indicators' },
  { key: 'structView', label: 'Implementation', title: 'Toggle implementation layout', relayout: true }
];

function MergeHeapWorkspace({ kind, isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'> & { kind: HeapKind }) {
  const seed = useMemo(() => mergeHeapSnapshots(heapRecorder(kind)), [kind]);
  const [inputValue, setInputValue] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: kind, isDark, initialState: null as HeapNode | null, initialViewOpts: { structView: false, showNulls: true },
    layoutEngine: MergeHeapLayout, sceneCompiler: MergeHeapSceneCompiler, initialSnapshots: seed,
    initialStatus: DOMAIN_DESCRIPTORS[kind].defaultStatus,
    onRecordClick: (payload, engine) => {
      const node = payload as HeapNode | undefined;
      if (node && !node.isEmptySlot) { setInputValue(String(node.val)); engine.setStatus(`Selected value ${node.val}.`); }
    }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (restored === undefined) return;
    const rec = heapRecorder(kind, session.domainState ? [session.domainState] : [], session.domainState);
    rec.emit(restored ? [restored] : [], { statsRoot: restored, text: 'Undo successful.' });
    session.engineHandle.runOperation(mergeHeapSnapshots(rec), { instant: true, logText: 'Undo' });
  }, [kind, session.domainState, session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const root = session.domainState;
  const inorder: (number | string)[] = [], preorder: (number | string)[] = [], postorder: (number | string)[] = [];
  const visit = (n: HeapNode | null): number => {
    if (!n) return 0;
    preorder.push(n.val); const left = visit(n.left); inorder.push(n.val);
    const right = visit(n.right); postorder.push(n.val); return 1 + Math.max(left, right);
  };
  const height = visit(root), level: HeapNode[] = root ? [root] : [];
  for (let i = 0; i < level.length; i++) { if (level[i].left) level.push(level[i].left!); if (level[i].right) level.push(level[i].right!); }
  const rows: InspectorRow[] = [
    { label: 'Inorder', value: inorder.join(', ') || '-' }, { label: 'Preorder', value: preorder.join(', ') || '-' },
    { label: 'Postorder', value: postorder.join(', ') || '-' }, { label: 'Level-order', value: level.map(n => n.val).join(', ') || '-' }
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={MERGE_HEAP_DEFS}
    onToggleViewOption={(key, relayout) => session.updateViewOption({ [key]: !session.viewOpts[key] }, relayout)}
    statusText={session.statusText} metaText={`Nodes: ${root?.weight ?? 0} | Height: ${height} | Min: ${root?.val ?? '-'}`}
    legendItems={DOMAIN_DESCRIPTORS[kind].getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS[kind].drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<MergeHeapToolbar kind={kind} inputValue={inputValue} onInputChange={setInputValue} instant={instant}
      onInstantChange={setInstant} isBusy={session.playback.isBusy} canUndo={session.canUndo} domainState={root} engine={session.engineHandle} />} />;
}

function BinaryHeapWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => heapSnapshots(new BinaryHeapRecorder(EMPTY_BINARY_HEAP)), []);
  const [inputValue, setInputValue] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: 'binaryheap', isDark, initialState: EMPTY_BINARY_HEAP, initialViewOpts: BINARY_HEAP_OPTIONS,
    layoutEngine: BinaryHeapLayout, sceneCompiler: BinaryHeapSceneCompiler, initialSnapshots: seed,
    initialStatus: DOMAIN_DESCRIPTORS.binaryheap.defaultStatus,
    onRecordClick: (payload, engine) => {
      const n = payload as HeapPosition | undefined;
      if (n) { setInputValue(String(n.value)); engine.setStatus(`Selected value ${n.value} at index ${n.index}.`); }
    }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (!restored) return;
    const recorder = new BinaryHeapRecorder(session.domainState);
    recorder.emit(restored, { text: 'Undo successful.' });
    session.engineHandle.runOperation(heapSnapshots(recorder), { instant: true, logText: 'Undo' });
  }, [session.domainState, session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const st = session.domainState;
  const traversals = BinaryHeapUtils.getTraversals(st);
  const rows: InspectorRow[] = [
    { label: 'Array', value: traversals.array.length ? `[${traversals.array.join(', ')}]` : '-' },
    { label: 'Inorder', value: traversals.inorder.join(', ') || '-' },
    { label: 'Preorder', value: traversals.preorder.join(', ') || '-' },
    { label: 'Postorder', value: traversals.postorder.join(', ') || '-' }
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={BINARY_HEAP_DEFS}
    onToggleViewOption={key => session.updateViewOption({ [key]: !session.viewOpts[key] }, false)}
    statusText={session.statusText} metaText={`Nodes: ${st.length} | Height: ${BinaryHeapUtils.getHeight(st)} | Min: ${BinaryHeapUtils.getMin(st) ?? '-'}`}
    legendItems={DOMAIN_DESCRIPTORS.binaryheap.getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.binaryheap.drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<BinaryHeapToolbar inputValue={inputValue} onInputChange={setInputValue} instant={instant}
      onInstantChange={setInstant} isBusy={session.playback.isBusy} canUndo={session.canUndo}
      domainState={st} engine={session.engineHandle} />} />;
}

const SCHEDULER_VIEW_OPTIONS: SchedulerViewOptions = {};
const SCHEDULER_VIEW_DEFS: ViewOptionToggleDef<SchedulerViewOptions>[] = [];

function SchedulerWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => {
    const state = new SchedulerState([new TaskNode(1, 'cmd', 2), new TaskNode(2, 'excel', 1), new TaskNode(3, 'twitter', 3)]);
    const recorder = new SchedulerRecorder(state);
    recorder.emit(DOMAIN_DESCRIPTORS.scheduler.defaultStatus, schedulerModel(state).buildNodes(),
      { lastUid: state.items.at(-1)?.uid ?? null, statsState: state });
    return { state, snapshots: schedulerSnapshots(recorder) };
  }, []);
  const [idInput, setIdInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [quantumInput, setQuantumInput] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: 'scheduler', isDark, initialState: seed.state, initialViewOpts: SCHEDULER_VIEW_OPTIONS,
    layoutEngine: SchedulerLayout, sceneCompiler: SchedulerSceneCompiler, initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.scheduler.defaultStatus,
    onRecordClick: (payload, engine) => {
      const task = payload as SchedulerVisualNode | undefined;
      if (task) {
        setIdInput(String(task.id)); setNameInput(task.name); setQuantumInput(String(task.quantum));
        engine.setStatus(`Selected task #${task.id} "${task.name}" (quantum ${task.quantum})`);
      }
    }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const state = session.engineHandle.restoreHistory();
    if (!state) return;
    const recorder = new SchedulerRecorder(state);
    recorder.emit('Undo successful.', schedulerModel(state).buildNodes(), { statsState: state });
    session.engineHandle.runOperation(schedulerSnapshots(recorder), { instant: true, logText: 'Undo' });
  }, [session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const st = session.domainState;
  const first = SchedulerUtils.getFirst(st), last = SchedulerUtils.getLast(st);
  const describe = (task: TaskNode | null) => task ? `#${task.id} "${task.name}" (q=${task.quantum})` : 'NULL';
  const rows: InspectorRow[] = [
    { label: 'Tasks', value: SchedulerUtils.toArray(st).join(' → ') || 'empty' },
    { label: 'Size', value: String(st.items.length) },
    { label: 'First', value: describe(first) }, { label: 'Last', value: describe(last) },
    { label: 'Total quantum', value: String(SchedulerUtils.getTotalQuantum(st)) }
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={SCHEDULER_VIEW_DEFS} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Tasks: ${st.items.length} | First: ${first ? `#${first.id} ${first.name}` : '-'}`}
    legendItems={DOMAIN_DESCRIPTORS.scheduler.getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.scheduler.drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<SchedulerToolbar idInput={idInput} onIdChange={setIdInput} nameInput={nameInput} onNameChange={setNameInput}
      quantumInput={quantumInput} onQuantumChange={setQuantumInput} instant={instant} onInstantChange={setInstant}
      isBusy={session.playback.isBusy} canUndo={session.canUndo} domainState={st} engine={session.engineHandle} />} />;
}

function ArrayListWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => {
    const state = new ArrayListState([2, 4, 6, 8], 6);
    const recorder = new ArraySnapshotRecorder(state);
    recorder.emit(DOMAIN_DESCRIPTORS.arraylist.defaultStatus, state.values, state.capacity, { statsState: state });
    return { state, snapshots: recorder.snapshots };
  }, []);
  const [valueInput, setValueInput] = useState('');
  const [indexInput, setIndexInput] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: 'arraylist', isDark, initialState: seed.state, initialViewOpts: ARRAY_VIEW_OPTIONS,
    layoutEngine: ArrayListLayout, sceneCompiler: ArrayListSceneCompiler, initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.arraylist.defaultStatus,
    onRecordClick: (payload, engine) => {
      const cell = payload as ArrayCell | undefined;
      if (cell) {
        setIndexInput(String(cell.i));
        if (typeof cell.v === 'number') setValueInput(String(cell.v));
        engine.setStatus(`Selected index ${cell.i}: ${cell.v}`);
      }
    }
  });
  const undo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const state = session.engineHandle.restoreHistory();
    if (!state) return;
    const recorder = new ArraySnapshotRecorder(state);
    recorder.emit('Undo successful.', state.values, state.capacity, { statsState: state });
    session.engineHandle.runOperation(recorder.snapshots, { instant: true, logText: 'Undo' });
  }, [session.engineHandle]);
  usePlaybackShortcuts({ helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: undo });
  const st = session.domainState;
  const rows: InspectorRow[] = [
    { label: 'Elements', value: st.values.length ? `[${st.values.join(', ')}]` : 'empty' },
    { label: 'Size', value: String(st.values.length) },
    { label: 'Capacity', value: String(st.capacity) },
    { label: 'Storage', value: `[${st.storage.join(', ')}]` }
  ];
  return <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
    onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
    onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
    onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
    viewOpts={session.viewOpts} viewOptionDefs={ARRAY_VIEW_DEFS} onToggleViewOption={() => {}}
    statusText={session.statusText} metaText={`Size: ${st.values.length} | Capacity: ${st.capacity}`}
    legendItems={DOMAIN_DESCRIPTORS.arraylist.getLegendItems({})}
    onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
    drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.arraylist.drawerTitle} inspectorRows={rows}
    logs={session.logs} onClearLogs={session.clearLogs}
    toolbar={<ArrayListToolbar valueInput={valueInput} onValueChange={setValueInput} indexInput={indexInput}
      onIndexChange={setIndexInput} instant={instant} onInstantChange={setInstant} isBusy={session.playback.isBusy}
      canUndo={session.canUndo} domainState={st} engine={session.engineHandle} />} />;
}

function LinkedWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => {
    const items = Object.freeze([12, 24, 37, 45].map(value => new SinglyListNode(value)));
    const recorder = new LinkedSnapshotRecorder(items);
    recorder.emit(DOMAIN_DESCRIPTORS.linked.defaultStatus, new LinkedListModel(items).buildBaseNodes(),
      { statsItems: items, preserveLinks: true });
    return { items, snapshots: recorder.snapshots };
  }, []);
  const [valueInput, setValueInput] = useState('');
  const [indexInput, setIndexInput] = useState('');
  const [instant, setInstant] = useState(false);
  const session = useVisualizerSession({
    pluginId: 'linked', isDark, initialState: seed.items, initialViewOpts: SINGLY_VIEW_OPTIONS,
    layoutEngine: LinkedLayout, sceneCompiler: LinkedSceneCompiler, initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.linked.defaultStatus,
    onRecordClick: (payload, engine) => {
      const node = payload as SinglyVisualNode | undefined;
      if (node && typeof node.e === 'number') {
        setValueInput(String(node.e));
        setIndexInput(node.index !== undefined ? String(node.index) : '');
        engine.setStatus(`Selected node ${node.e} at index ${node.index ?? '-'}`);
      }
    }
  });
  const handleUndo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (!restored) return;
    const recorder = new LinkedSnapshotRecorder(restored);
    recorder.emit('Undo successful.', new LinkedListModel(restored).buildBaseNodes(),
      { statsItems: restored, preserveLinks: true });
    session.engineHandle.runOperation(recorder.snapshots, { instant: true, recordHistory: false, logText: 'Undo' });
  }, [session.engineHandle]);
  usePlaybackShortcuts({
    helpOpen, onTogglePause: session.togglePause, onStepForward: session.stepForward,
    onStepBackward: session.stepBackward, onUndo: handleUndo
  });
  const st = session.domainState;
  const first = st[0]?.val;
  const last = st.at(-1)?.val;
  const rows: InspectorRow[] = [
    { label: 'Elements', value: st.length ? `[${st.map(n => n.val).join(', ')}]` : 'empty' },
    { label: 'Size', value: String(st.length) },
    { label: 'p_first', value: first === undefined ? 'NULL' : String(first) },
    { label: 'p_last', value: last === undefined ? 'NULL' : String(last) }
  ];
  return (
    <WorkspaceChrome canvasRef={session.canvasRef} playback={session.playback} speed={session.speed}
      onSpeedChange={session.setSpeed} onStepBack={session.stepBackward} onTogglePause={session.togglePause}
      onStepFwd={session.stepForward} onSkip={session.skipToEnd} stepMode={session.stepMode}
      onStepModeChange={session.setStepMode} autoFit={session.autoFit} onAutoFitChange={session.setAutoFit}
      viewOpts={session.viewOpts} viewOptionDefs={SINGLY_VIEW_DEFS} onToggleViewOption={() => {}}
      statusText={session.statusText} metaText={`Size: ${st.length} | First: ${first ?? '-'} | Last: ${last ?? '-'}`}
      legendItems={DOMAIN_DESCRIPTORS.linked.getLegendItems({})}
      onZoomOut={() => session.zoomBy(1 / 1.18)} onFitView={session.fitView} onZoomIn={() => session.zoomBy(1.18)}
      drawerOpen={drawerOpen} drawerTitle={DOMAIN_DESCRIPTORS.linked.drawerTitle} inspectorRows={rows}
      logs={session.logs} onClearLogs={session.clearLogs}
      toolbar={<LinkedToolbar valueInput={valueInput} onValueChange={setValueInput}
        indexInput={indexInput} onIndexChange={setIndexInput} instant={instant} onInstantChange={setInstant}
        isBusy={session.playback.isBusy} canUndo={session.canUndo} domainState={st} engine={session.engineHandle} />} />
  );
}

function SinglyWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => buildInitialSingly(), []);
  const [valueInput, setValueInput] = useState('');
  const [indexInput, setIndexInput] = useState('');
  const [instant, setInstant] = useState(false);

  const session = useVisualizerSession({
    pluginId: 'singly',
    isDark,
    initialState: seed.state,
    initialViewOpts: SINGLY_VIEW_OPTIONS,
    layoutEngine: SinglyLayout,
    sceneCompiler: SinglySceneCompiler,
    initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.singly.defaultStatus,
    onRecordClick: (payload, engine) => {
      const node = payload as SinglyVisualNode | undefined;
      if (node && typeof node.e === 'number') {
        setValueInput(String(node.e));
        setIndexInput(node.index !== undefined ? String(node.index) : '');
        engine.setStatus(`Selected node ${node.e} at index ${node.index ?? '-'}`);
      }
    }
  });

  const handleUndo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (!restored) return;
    const model = new SinglyLinkedListModel(restored);
    const recorder = new SinglySnapshotRecorder(restored);
    recorder.emit('Undo successful.', model.buildBaseNodes(), {
      statsItems: restored,
      visualOnly: false,
      preserveLinks: true
    });
    session.engineHandle.runOperation(recorder.snapshots, {
      instant: true,
      recordHistory: false,
      logText: 'Undo'
    });
  }, [session.engineHandle]);

  usePlaybackShortcuts({
    helpOpen,
    onTogglePause: session.togglePause,
    onStepForward: session.stepForward,
    onStepBackward: session.stepBackward,
    onUndo: handleUndo
  });

  const st = session.domainState;
  const size = SinglyListUtils.getSize(st);
  const first = SinglyListUtils.getFirst(st);
  const arr = SinglyListUtils.toArray(st);
  const sorted = SinglyListUtils.isSortedAscending(st);

  const metaText = `Size: ${size} | First: ${first !== null ? first : '-'}`;
  const rows: InspectorRow[] = [
    { label: 'Elements', value: arr.length ? `[${arr.join(', ')}]` : 'empty' },
    { label: 'Length', value: String(size) },
    { label: 'p_first', value: first !== null ? String(first) : 'NULL' },
    { label: 'Sorted ascending', value: sorted ? 'Yes' : 'No' }
  ];
  const legendItems = useMemo(() => DOMAIN_DESCRIPTORS.singly.getLegendItems({}), []);

  return (
    <WorkspaceChrome
      canvasRef={session.canvasRef}
      playback={session.playback}
      speed={session.speed}
      onSpeedChange={session.setSpeed}
      onStepBack={session.stepBackward}
      onTogglePause={session.togglePause}
      onStepFwd={session.stepForward}
      onSkip={session.skipToEnd}
      stepMode={session.stepMode}
      onStepModeChange={session.setStepMode}
      autoFit={session.autoFit}
      onAutoFitChange={session.setAutoFit}
      viewOpts={session.viewOpts}
      viewOptionDefs={SINGLY_VIEW_DEFS}
      onToggleViewOption={() => {}}
      statusText={session.statusText}
      metaText={metaText}
      legendItems={legendItems}
      onZoomOut={() => session.zoomBy(1 / 1.18)}
      onFitView={session.fitView}
      onZoomIn={() => session.zoomBy(1.18)}
      drawerOpen={drawerOpen}
      drawerTitle={DOMAIN_DESCRIPTORS.singly.drawerTitle}
      inspectorRows={rows}
      logs={session.logs}
      onClearLogs={session.clearLogs}
      toolbar={
        <SinglyToolbar
          valueInput={valueInput}
          onValueChange={setValueInput}
          indexInput={indexInput}
          onIndexChange={setIndexInput}
          instant={instant}
          onInstantChange={setInstant}
          isBusy={session.playback.isBusy}
          canUndo={session.canUndo}
          domainState={session.domainState}
          engine={session.engineHandle}
        />
      }
    />
  );
}

/* ============================================================================
 * PLAYLIST WORKSPACE
 * ========================================================================== */
const PLAYLIST_VIEW_OPTIONS: PlayListViewOptions = { stepMode: false };
const PLAYLIST_VIEW_DEFS: ViewOptionToggleDef<PlayListViewOptions>[] = [];

function PlayListWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => buildInitialPlayList(), []);
  const [songInput, setSongInput] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [instant, setInstant] = useState(false);

  const session = useVisualizerSession({
    pluginId: 'playlist',
    isDark,
    initialState: seed.state,
    initialViewOpts: PLAYLIST_VIEW_OPTIONS,
    layoutEngine: DoublyLinkedListLayout,
    sceneCompiler: PlayListSceneCompiler,
    initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.playlist.defaultStatus,
    onAnimationFinished: () => {
      setSongInput('');
      setTargetInput('');
    },
    onRecordClick: (payload, engine) => {
      const node = payload as { name?: string | symbol } | undefined;
      if (node && typeof node.name === 'string') {
        setTargetInput(node.name);
        engine.setStatus(`Copied "${node.name}" into Target input.`);
      }
    },
    onRecordRightClick: (payload, engine) => {
      const node = payload as { name?: string | symbol } | undefined;
      if (node && typeof node.name === 'string') {
        setSongInput(node.name);
        engine.setStatus(`Copied "${node.name}" into Song input.`);
      }
    }
  });

  const handleUndo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (!restored) return;
    const tr = createPlayListTrace(restored);
    tr.emit('Undo successful.', tr.nodes, {
      first: restored.items[0]?.id ?? null,
      playing: restored.playingId,
      statsState: restored,
      visualOnly: false
    });
    session.engineHandle.runOperation(tr.snapshots, {
      nextState: restored,
      instant: true,
      recordHistory: false,
      logText: 'Undo'
    });
  }, [session.engineHandle]);

  usePlaybackShortcuts({
    helpOpen,
    onTogglePause: session.togglePause,
    onStepForward: session.stepForward,
    onStepBackward: session.stepBackward,
    onUndo: handleUndo
  });

  const st = session.domainState;
  const size = ListUtils.getSize(st);
  const first = ListUtils.getFirst(st);
  const playing = ListUtils.getPlayingName(st);
  const seq = ListUtils.toArray(st);
  const sorted = ListUtils.isSorted(st);

  const metaText = `Size: ${size} | First: ${first ?? 'NULL'} | Playing: ${playing ?? 'NULL'}`;
  const rows: InspectorRow[] = [
    { label: 'Count', value: `${size} node${size === 1 ? '' : 's'}` },
    { label: 'p_first', value: first ?? 'NULL' },
    { label: 'p_playing', value: playing ?? 'NULL' },
    { label: 'Alphabetical', value: sorted ? 'Yes' : 'No' },
    { label: 'Sequence', value: seq.length ? seq.join(' <-> ') : 'empty' }
  ];
  const legendItems = useMemo(() => DOMAIN_DESCRIPTORS.playlist.getLegendItems({}), []);

  return (
    <WorkspaceChrome
      canvasRef={session.canvasRef}
      playback={session.playback}
      speed={session.speed}
      onSpeedChange={session.setSpeed}
      onStepBack={session.stepBackward}
      onTogglePause={session.togglePause}
      onStepFwd={session.stepForward}
      onSkip={session.skipToEnd}
      stepMode={session.stepMode}
      onStepModeChange={session.setStepMode}
      autoFit={session.autoFit}
      onAutoFitChange={session.setAutoFit}
      viewOpts={session.viewOpts}
      viewOptionDefs={PLAYLIST_VIEW_DEFS}
      onToggleViewOption={() => {}}
      statusText={session.statusText}
      metaText={metaText}
      legendItems={legendItems}
      onZoomOut={() => session.zoomBy(1 / 1.18)}
      onFitView={session.fitView}
      onZoomIn={() => session.zoomBy(1.18)}
      drawerOpen={drawerOpen}
      drawerTitle={DOMAIN_DESCRIPTORS.playlist.drawerTitle}
      inspectorRows={rows}
      logs={session.logs}
      onClearLogs={session.clearLogs}
      toolbar={
        <PlayListToolbar
          songInput={songInput}
          onSongChange={setSongInput}
          targetInput={targetInput}
          onTargetChange={setTargetInput}
          instant={instant}
          onInstantChange={setInstant}
          isBusy={session.playback.isBusy}
          canUndo={session.canUndo}
          domainState={session.domainState}
          engine={session.engineHandle}
        />
      }
    />
  );
}

/* ============================================================================
 * BINARY MIN-HEAP WORKSPACE
 * ========================================================================== */
const HEAP_VIEW_OPTIONS: HeapViewOptions = {
  showArray: true,
  showIndices: true
};

const HEAP_VIEW_DEFS: ViewOptionToggleDef<HeapViewOptions>[] = [
  { key: 'showArray', label: 'Show Array', title: 'Toggle backing contiguous array view', relayout: true },
  { key: 'showIndices', label: 'Show Indices', title: 'Toggle array index badges [i]', relayout: false }
];

function HeapWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => buildInitialHeap(), []);
  const [inputValue, setInputValue] = useState('');
  const [instant, setInstant] = useState(false);

  const session = useVisualizerSession({
    pluginId: 'heap',
    isDark,
    initialState: seed.items,
    initialViewOpts: HEAP_VIEW_OPTIONS,
    layoutEngine: HeapLayout,
    sceneCompiler: HeapSceneCompiler,
    initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.heap.defaultStatus,
    onAnimationFinished: () => setInputValue(''),
    onRecordClick: (payload, engine) => {
      const node = payload as HeapNodePos | undefined;
      if (node && typeof node.value === 'number') {
        setInputValue(String(node.value));
        engine.setStatus(`Copied heap value ${node.value} (index ${node.index}) into input.`);
      }
    }
  });

  const handleUndo = useCallback(() => {
    if (session.engineHandle.isBusy()) return;
    const restored = session.engineHandle.restoreHistory();
    if (!restored) return;
    const rec = new TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>(session.domainState, emptyHeapMeta());
    rec.emit(restored, { meta: emptyHeapMeta(), text: 'Undo successful.' });
    session.engineHandle.runOperation(rec.snapshots, {
      nextState: restored,
      instant: false,
      recordHistory: false,
      logText: 'Undo'
    });
  }, [session.domainState, session.engineHandle]);

  usePlaybackShortcuts({
    helpOpen,
    onTogglePause: session.togglePause,
    onStepForward: session.stepForward,
    onStepBackward: session.stepBackward,
    onUndo: handleUndo
  });

  const stats = useMemo(() => HeapUtils.formatSummary(session.domainState), [session.domainState]);
  const rows: InspectorRow[] = [
    { label: 'Array [0..n-1]', value: stats.array },
    { label: 'Min Root (idx 0)', value: stats.minVal },
    { label: 'Min-Heap Invariant', value: stats.valid }
  ];
  const legendItems = useMemo(() => DOMAIN_DESCRIPTORS.heap.getLegendItems({}), []);

  return (
    <WorkspaceChrome
      canvasRef={session.canvasRef}
      playback={session.playback}
      speed={session.speed}
      onSpeedChange={session.setSpeed}
      onStepBack={session.stepBackward}
      onTogglePause={session.togglePause}
      onStepFwd={session.stepForward}
      onSkip={session.skipToEnd}
      stepMode={session.stepMode}
      onStepModeChange={session.setStepMode}
      autoFit={session.autoFit}
      onAutoFitChange={session.setAutoFit}
      viewOpts={session.viewOpts}
      viewOptionDefs={HEAP_VIEW_DEFS}
      onToggleViewOption={(k, relayout) =>
        session.updateViewOption({ [k]: !session.viewOpts[k] } as Partial<HeapViewOptions>, relayout)
      }
      statusText={session.statusText}
      metaText={stats.summary}
      legendItems={legendItems}
      onZoomOut={() => session.zoomBy(1 / 1.18)}
      onFitView={session.fitView}
      onZoomIn={() => session.zoomBy(1.18)}
      drawerOpen={drawerOpen}
      drawerTitle={DOMAIN_DESCRIPTORS.heap.drawerTitle}
      inspectorRows={rows}
      logs={session.logs}
      onClearLogs={session.clearLogs}
      toolbar={
        <HeapToolbar
          inputValue={inputValue}
          onInputChange={setInputValue}
          instant={instant}
          onInstantChange={setInstant}
          isBusy={session.playback.isBusy}
          canUndo={session.canUndo}
          domainState={session.domainState}
          engine={session.engineHandle}
        />
      }
    />
  );
}

/* ============================================================================
 * SHARED WORKSPACE CHROME & KEYBOARD SHORTCUTS
 * ========================================================================== */
function usePlaybackShortcuts(opts: {
  helpOpen: boolean;
  onTogglePause: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onUndo: () => void;
}) {
  const ref = useRef(opts);
  ref.current = opts;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (ref.current.helpOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        ref.current.onUndo();
        return;
      }

      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        ref.current.onTogglePause();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        ref.current.onStepForward();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        ref.current.onStepBackward();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

interface WorkspaceChromeProps<TViewOpts extends object> {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  toolbar: React.ReactNode;
  playback: ReturnType<typeof useVisualizerSession>['playback'];
  speed: number;
  onSpeedChange: (val: number) => void;
  onStepBack: () => void;
  onTogglePause: () => void;
  onStepFwd: () => void;
  onSkip: () => void;
  stepMode: boolean;
  onStepModeChange: (v: boolean) => void;
  autoFit: boolean;
  onAutoFitChange: (v: boolean) => void;
  viewOpts: TViewOpts;
  viewOptionDefs: ViewOptionToggleDef<TViewOpts>[];
  onToggleViewOption: (key: keyof TViewOpts, relayout?: boolean) => void;
  statusText: string;
  metaText: string;
  legendItems: ReturnType<typeof DOMAIN_DESCRIPTORS['avl']['getLegendItems']>;
  onZoomOut: () => void;
  onFitView: () => void;
  onZoomIn: () => void;
  drawerOpen: boolean;
  drawerTitle: string;
  inspectorRows: InspectorRow[];
  logs: string[];
  onClearLogs: () => void;
  scenePanel?: React.ReactNode;
}

function WorkspaceChrome<TViewOpts extends object>({
  canvasRef,
  toolbar,
  playback,
  speed,
  onSpeedChange,
  onStepBack,
  onTogglePause,
  onStepFwd,
  onSkip,
  stepMode,
  onStepModeChange,
  autoFit,
  onAutoFitChange,
  viewOpts,
  viewOptionDefs,
  onToggleViewOption,
  statusText,
  metaText,
  legendItems,
  onZoomOut,
  onFitView,
  onZoomIn,
  drawerOpen,
  drawerTitle,
  inspectorRows,
  logs,
  onClearLogs,
  scenePanel
}: WorkspaceChromeProps<TViewOpts>) {
  const stepLabel =
    playback.total > 0 ? `Step ${playback.index + 1} / ${playback.total}` : 'Step 0 / 0';

  return (
    <>
      <section
        aria-label="Algorithm Operations and Playback"
        className="shrink-0 space-y-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2"
      >
        <div>{toolbar}</div>
        <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5">
          <PlaybackBar
            playback={playback}
            speed={speed}
            onSpeedChange={onSpeedChange}
            onStepBack={onStepBack}
            onTogglePause={onTogglePause}
            onStepFwd={onStepFwd}
            onSkip={onSkip}
            stepMode={stepMode}
            onStepModeChange={onStepModeChange}
            autoFit={autoFit}
            onAutoFitChange={onAutoFitChange}
            viewOpts={viewOpts}
            viewOptionDefs={viewOptionDefs}
            onToggleViewOption={onToggleViewOption}
          />
        </div>
      </section>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-4 py-1.5 text-xs">
        <div
          aria-live="polite"
          data-testid="status-message"
          className="min-w-[200px] flex-1 font-medium text-sky-800 dark:text-sky-300"
        >
          {statusText}
        </div>
        <div className="flex items-center gap-3 font-mono text-[11.5px] font-medium text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
          <span data-testid="step-counter">{stepLabel}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            |
          </span>
          <span data-testid="domain-meta">{metaText}</span>
        </div>
      </div>

      <main className="relative flex flex-1 overflow-hidden bg-white dark:bg-[#0d1117]">
        <div className="relative min-w-0 flex-1">
        <canvas
          ref={canvasRef}
          data-testid="visualizer-canvas"
          className="block h-full w-full cursor-grab active:cursor-grabbing"
        />

        <LegendPanel items={legendItems} />

        <div className="absolute right-3.5 bottom-3.5 z-10 flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 p-1">
          <button
            type="button"
            onClick={onZoomOut}
            title="Zoom out"
            aria-label="Zoom out"
            className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onFitView}
            title="Fit structure in viewport"
            aria-label="Fit view"
            className="flex h-7 items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <Maximize2 className="h-3 w-3" />
            <span>Fit</span>
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            title="Zoom in"
            aria-label="Zoom in"
            className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
        </div>
        {scenePanel}
      </main>

      <InspectorDrawer
        open={drawerOpen}
        title={drawerTitle}
        rows={inspectorRows}
        logs={logs}
        onClearLogs={onClearLogs}
      />
    </>
  );
}
