(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});

  const THEME_STORAGE_KEY = 'algostruct-theme';

  ui.readSavedTheme = function readSavedTheme() {
    try {
      return root.localStorage?.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  };

  ui.saveTheme = function saveTheme(isDark) {
    try {
      root.localStorage?.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures under restricted file:// contexts
    }
  };

  ui.createSession = function createSession(canvas, config) {
    const SceneEngine = core.SceneEngine;
    const CORE_THEMES = core.CORE_THEMES;

    let isDark = ui.readSavedTheme();
    document.documentElement.classList.toggle('dark', isDark);

    let domainState = config.initialState;
    let viewOpts = { ...(config.initialViewOpts || {}) };
    let playback = {
      state: 'IDLE',
      isPaused: false,
      stepMode: false,
      isBusy: false,
      index: 0,
      total: 0
    };
    let statusText = config.initialStatus || 'Ready.';
    let logs = [];
    const history = [];
    let pendingClear = false;
    let speed = 1;
    let autoFit = true;
    let stepMode = false;

    const listeners = new Set();
    const notify = () => {
      for (const fn of listeners) fn();
    };

    const addLog = entry => {
      const time = new Date().toLocaleTimeString([], {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      logs = [`[${time}] ${entry}`, ...logs].slice(0, 40);
    };

    const engineHandle = {
      isBusy: () => engine.isBusy(),
      setStatus: text => {
        statusText = text;
        notify();
      },
      canUndo: () => history.length > 0,
      pushHistory: prevState => {
        history.push(prevState);
        if (history.length > 30) history.shift();
        notify();
      },
      restoreHistory: () => {
        if (history.length === 0) return undefined;
        const prev = history.pop();
        notify();
        return prev;
      },
      resetView: (nextState, nextStatus, logText) => {
        domainState = nextState;
        engine.reset(nextStatus);
        if (logText) addLog(logText);
        notify();
      },
      runOperation: (snapshots, opOpts = {}) => {
        if (engine.isBusy()) return;

        if (opOpts.recordHistory && opOpts.prevStateForHistory !== undefined) {
          history.push(opOpts.prevStateForHistory);
          if (history.length > 30) history.shift();
        }

        pendingClear = Boolean(opOpts.clearInputsOnSuccess);
        engine.enqueueOperation(snapshots, Boolean(opOpts.instant));

        if (opOpts.nextState !== undefined) {
          domainState = opOpts.nextState;
        }
        if (opOpts.logText) addLog(opOpts.logText);
        notify();
      },
      undo: () => config.onUndo?.(engineHandle, domainState)
    };

    const engine = new SceneEngine(canvas, {
      theme: isDark ? CORE_THEMES.dark : CORE_THEMES.light,
      layoutEngine: config.layoutEngine,
      sceneCompiler: config.sceneCompiler,
      viewOpts,
      cleanMetaTemplate: config.cleanMetaTemplate,
      finalHoldPauseSec: config.finalHoldPauseSec,
      callbacks: {
        onStatus: text => {
          statusText = text;
          notify();
        },
        onSnapshotChange: st => {
          domainState = st;
          notify();
        },
        onStateChange: pb => {
          if (pendingClear && pb.state === 'IDLE' && pb.total > 0 && pb.index >= pb.total - 1) {
            pendingClear = false;
            config.onAnimationFinished?.();
          }
          playback = pb;
          notify();
        },
        onRecordClick: payload => config.onRecordClick?.(payload, engineHandle),
        onRecordRightClick: payload => config.onRecordRightClick?.(payload, engineHandle),
        onBackgroundClick: () => config.onBackgroundClick?.(engineHandle)
      }
    });

    if (config.initialSnapshots && config.initialSnapshots.length > 0) {
      engine.enqueueOperation(config.initialSnapshots, true);
    }

    return {
      engine,
      engineHandle,
      subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      getSnapshot() {
        return {
          isDark,
          domainState,
          viewOpts,
          playback,
          statusText,
          logs,
          canUndo: !playback.isBusy && history.length > 0,
          speed,
          autoFit,
          stepMode
        };
      },
      toggleDark() {
        isDark = !isDark;
        document.documentElement.classList.toggle('dark', isDark);
        ui.saveTheme(isDark);
        engine.setTheme(isDark ? CORE_THEMES.dark : CORE_THEMES.light);
        notify();
      },
      updateViewOption(patch, relayout = false) {
        viewOpts = { ...viewOpts, ...patch };
        engine.setViewOptions(patch, relayout);
        notify();
      },
      setSpeed(val) {
        speed = val;
        engine.setSpeed(val);
        notify();
      },
      setAutoFit(enabled) {
        autoFit = Boolean(enabled);
        engine.setAutoFit(autoFit);
        notify();
      },
      setStepMode(enabled) {
        stepMode = Boolean(enabled);
        engine.setStepMode(stepMode);
        notify();
      },
      clearLogs() {
        logs = [];
        notify();
      },
      togglePause: () => engine.togglePause(),
      stepForward: () => engine.stepForward(),
      stepBackward: () => engine.stepBackward(),
      skipToEnd: () => engine.skipToEnd(),
      undo: () => engineHandle.undo(),
      zoomBy: mult => engine.zoomBy(mult),
      fitView: () => engine.fitCurrentScene(),
      exportSvg: opts => engine.exportSvg(opts),
      destroy: () => engine.destroy()
    };
  };
})(globalThis);
