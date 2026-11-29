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
import {
  SinglyLinkedListModel,
  SinglyListNode,
  SinglyListUtils,
  SinglySnapshotRecorder,
  type SinglyVisualNode
} from '../domains/singly/model';
import { DOMAIN_DESCRIPTORS, type VisualizerDomainId } from '../domains/registry';
import { AVLToolbar, HeapToolbar, PlayListToolbar, SinglyToolbar } from './DomainToolbars';
import { InspectorDrawer } from './InspectorDrawer';
import { LegendPanel } from './LegendPanel';
import { PlaybackBar } from './PlaybackBar';

interface WorkspaceShellProps {
  domainId: VisualizerDomainId;
  isDark: boolean;
  drawerOpen: boolean;
  helpOpen: boolean;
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

export function VisualizerWorkspace({ domainId, isDark, drawerOpen, helpOpen }: WorkspaceShellProps) {
  if (domainId === 'avl') {
    return <AVLWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
  }
  if (domainId === 'singly') {
    return <SinglyWorkspace isDark={isDark} drawerOpen={drawerOpen} helpOpen={helpOpen} />;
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

function AVLWorkspace({ isDark, drawerOpen, helpOpen }: Omit<WorkspaceShellProps, 'domainId'>) {
  const seed = useMemo(() => buildInitialAVL(), []);
  const [inputValue, setInputValue] = useState('');
  const [instant, setInstant] = useState(false);

  const session = useVisualizerSession({
    pluginId: 'avl',
    isDark,
    initialState: seed.root,
    initialViewOpts: AVL_VIEW_OPTIONS,
    layoutEngine: AVLLayout,
    sceneCompiler: AVLSceneCompiler,
    initialSnapshots: seed.snapshots,
    initialStatus: DOMAIN_DESCRIPTORS.avl.defaultStatus,
    onAnimationFinished: () => setInputValue(''),
    onRecordClick: (payload, engine) => {
      const node = payload as FlattenedAVLNode | undefined;
      if (node && typeof node.value === 'number') {
        setInputValue(String(node.value));
        engine.setStatus(`Copied node value ${node.value} into input.`);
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
  const rows: InspectorRow[] = [
    { label: 'Inorder (Sorted)', value: stats.inorder },
    { label: 'Preorder', value: stats.preorder },
    { label: 'Postorder', value: stats.postorder },
    { label: 'Level-order (BFS)', value: stats.level }
  ];
  const legendItems = useMemo(
    () => DOMAIN_DESCRIPTORS.avl.getLegendItems(session.viewOpts as unknown as Record<string, boolean>),
    [session.viewOpts]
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
      viewOptionDefs={AVL_VIEW_DEFS}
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
      drawerTitle={DOMAIN_DESCRIPTORS.avl.drawerTitle}
      inspectorRows={rows}
      logs={session.logs}
      onClearLogs={session.clearLogs}
      toolbar={
        <AVLToolbar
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
  onClearLogs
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

      <main className="relative flex-1 overflow-hidden bg-white dark:bg-[#0d1117]">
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
