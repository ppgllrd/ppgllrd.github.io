import { useCallback, useEffect, useRef, useState } from 'react';
import { SceneEngine } from './SceneEngine';
import { CORE_THEMES } from './themes';
import type {
  LayoutEngine,
  PlaybackStatus,
  SceneCompiler,
  TraceSnapshot,
  VisualizerEngineHandle
} from './types';

export interface UseVisualizerSessionOptions<TState, TMeta, TViewOpts, TResolved> {
  pluginId: string;
  initialState: TState;
  initialViewOpts: TViewOpts;
  layoutEngine: LayoutEngine<TState, TMeta, TViewOpts, TResolved>;
  sceneCompiler: SceneCompiler<TState, TMeta, TViewOpts, TResolved>;
  onRecordClick?: (payload: unknown, engine: VisualizerEngineHandle<TState, TMeta, TViewOpts>) => void;
  onRecordRightClick?: (payload: unknown, engine: VisualizerEngineHandle<TState, TMeta, TViewOpts>) => void;
  onCanvasClick?: (point: { x: number; y: number }, engine: VisualizerEngineHandle<TState, TMeta, TViewOpts>) => void;
  onRecordDrag?: (payload: unknown, point: { x: number; y: number }, phase: 'start' | 'move' | 'end',
    engine: VisualizerEngineHandle<TState, TMeta, TViewOpts>) => boolean;
  onAnimationFinished?: () => void;
  initialSnapshots?: TraceSnapshot<TState, TMeta>[];
  initialStatus?: string;
  isDark?: boolean;
}

const DEFAULT_PLAYBACK: PlaybackStatus = {
  state: 'IDLE',
  isPaused: false,
  stepMode: false,
  isBusy: false,
  index: 0,
  total: 0
};

export function useVisualizerSession<TState, TMeta, TViewOpts, TResolved>(
  options: UseVisualizerSessionOptions<TState, TMeta, TViewOpts, TResolved>
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SceneEngine<TState, TMeta, TViewOpts, TResolved> | null>(null);
  const historyRef = useRef<TState[]>([]);
  const pendingClearRef = useRef(false);

  const [internalDark, setInternalDark] = useState(false);
  const isDark = options.isDark ?? internalDark;
  const [domainState, setDomainState] = useState<TState>(options.initialState);
  const [viewOpts, setViewOpts] = useState<TViewOpts>(options.initialViewOpts);
  const [playback, setPlayback] = useState<PlaybackStatus>(DEFAULT_PLAYBACK);
  const [statusText, setStatusText] = useState(options.initialStatus ?? 'Ready.');
  const [logs, setLogs] = useState<string[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [speed, setSpeedState] = useState(1);
  const [autoFit, setAutoFitState] = useState(true);
  const [stepMode, setStepModeState] = useState(false);

  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  const addLog = useCallback((entry: string) => {
    const time = new Date().toLocaleTimeString([], {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    setLogs(prev => [`[${time}] ${entry}`, ...prev].slice(0, 40));
  }, []);

  const clearLogs = useCallback(() => setLogs([]), []);

  const syncUndoFlag = useCallback((busy: boolean) => {
    setCanUndo(!busy && historyRef.current.length > 0);
  }, []);

  const handle: VisualizerEngineHandle<TState, TMeta, TViewOpts> = {
    isBusy: () => engineRef.current?.isBusy() ?? false,
    setStatus: (text: string) => setStatusText(text),
    canUndo: () => historyRef.current.length > 0,
    pushHistory: (prevState: TState) => {
      historyRef.current.push(prevState);
      if (historyRef.current.length > 30) historyRef.current.shift();
      syncUndoFlag(engineRef.current?.isBusy() ?? false);
    },
    restoreHistory: () => {
      if (historyRef.current.length === 0) return undefined;
      const prev = historyRef.current.pop();
      syncUndoFlag(engineRef.current?.isBusy() ?? false);
      return prev;
    },
    resetView: (nextState: TState, nextStatus: string, logText?: string) => {
      setDomainState(nextState);
      engineRef.current?.reset(nextStatus);
      syncUndoFlag(false);
      if (logText) addLog(logText);
    },
    runOperation: (snapshots, opOpts = {}) => {
      const engine = engineRef.current;
      if (!engine || engine.isBusy()) return;

      if (opOpts.recordHistory && opOpts.prevStateForHistory !== undefined) {
        historyRef.current.push(opOpts.prevStateForHistory);
        if (historyRef.current.length > 30) historyRef.current.shift();
      }

      pendingClearRef.current = Boolean(opOpts.clearInputsOnSuccess);
      engine.enqueueOperation(snapshots, Boolean(opOpts.instant));

      if (opOpts.nextState !== undefined) {
        setDomainState(opOpts.nextState);
      }
      syncUndoFlag(engine.isBusy());
      if (opOpts.logText) addLog(opOpts.logText);
    }
  };

  const handleRef = useRef(handle);
  handleRef.current = handle;

  // Mount SceneEngine once when canvas mounts
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new SceneEngine<TState, TMeta, TViewOpts, TResolved>(canvas, {
      theme: isDark ? CORE_THEMES.dark : CORE_THEMES.light,
      layoutEngine: callbacksRef.current.layoutEngine,
      sceneCompiler: callbacksRef.current.sceneCompiler,
      viewOpts: callbacksRef.current.initialViewOpts,
      callbacks: {
        onStatus: text => setStatusText(text),
        onSnapshotChange: st => setDomainState(st),
        onStateChange: pb => {
          if (
            pendingClearRef.current &&
            pb.state === 'IDLE' &&
            pb.total > 0 &&
            pb.index >= pb.total - 1
          ) {
            pendingClearRef.current = false;
            callbacksRef.current.onAnimationFinished?.();
          }
          setPlayback(pb);
          setCanUndo(!pb.isBusy && historyRef.current.length > 0);
        },
        onRecordClick: payload => callbacksRef.current.onRecordClick?.(payload, handleRef.current),
        onRecordRightClick: payload =>
          callbacksRef.current.onRecordRightClick?.(payload, handleRef.current),
        onCanvasClick: point => callbacksRef.current.onCanvasClick?.(point, handleRef.current),
        onRecordDrag: (payload, point, phase) => callbacksRef.current.onRecordDrag?.(payload, point, phase, handleRef.current) ?? false
      }
    });

    engineRef.current = engine;
    if (callbacksRef.current.initialSnapshots && callbacksRef.current.initialSnapshots.length > 0) {
      engine.enqueueOperation(callbacksRef.current.initialSnapshots, true);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconfigure engine cleanly when switching plugins
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    historyRef.current = [];
    pendingClearRef.current = false;
    setLogs([]);
    setCanUndo(false);
    setViewOpts(options.initialViewOpts);
    setDomainState(options.initialState);
    setStepModeState(false);
    engine.setStepMode(false);
    engine.setPlugin(options.layoutEngine, options.sceneCompiler, options.initialViewOpts);

    if (options.initialSnapshots && options.initialSnapshots.length > 0) {
      engine.enqueueOperation(options.initialSnapshots, true);
    }
    if (options.initialStatus) {
      setStatusText(options.initialStatus);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.pluginId]);

  useEffect(() => {
    if (options.isDark === undefined) {
      document.documentElement.classList.toggle('dark', isDark);
    }
    engineRef.current?.setTheme(isDark ? CORE_THEMES.dark : CORE_THEMES.light);
  }, [isDark, options.isDark]);

  const updateViewOption = useCallback((patch: Partial<TViewOpts>, relayout = false) => {
    setViewOpts(prev => {
      const next = { ...prev, ...patch };
      engineRef.current?.setViewOptions(patch, relayout);
      return next;
    });
  }, []);

  const setSpeed = useCallback((val: number) => {
    setSpeedState(val);
    engineRef.current?.setSpeed(val);
  }, []);

  const setAutoFit = useCallback((enabled: boolean) => {
    setAutoFitState(enabled);
    engineRef.current?.setAutoFit(enabled);
  }, []);

  const setStepMode = useCallback((enabled: boolean) => {
    setStepModeState(enabled);
    engineRef.current?.setStepMode(enabled);
  }, []);

  return {
    canvasRef,
    engineHandle: handle,
    isDark,
    toggleDark: () => setInternalDark(d => !d),
    domainState,
    setDomainState,
    viewOpts,
    updateViewOption,
    playback,
    statusText,
    setStatusText,
    logs,
    addLog,
    clearLogs,
    canUndo,
    speed,
    setSpeed,
    autoFit,
    setAutoFit,
    stepMode,
    setStepMode,
    togglePause: () => engineRef.current?.togglePause(),
    stepForward: () => engineRef.current?.stepForward(),
    stepBackward: () => engineRef.current?.stepBackward(),
    seek: (index: number) => engineRef.current?.seek(index),
    skipToEnd: () => engineRef.current?.skipToEnd(),
    zoomBy: (mult: number) => engineRef.current?.zoomBy(mult),
    fitView: () => engineRef.current?.fitCurrentScene()
  };
}
