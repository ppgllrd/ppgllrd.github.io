(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});

  const THEME_STORAGE_KEY = 'algostruct-theme';
  const THEME_MODES = Object.freeze(['light', 'dark', 'highContrast']);
  ui.THEME_MODES = THEME_MODES;

  function normalizeThemeMode(val) {
    if (val === true || val === 'dark') return 'dark';
    if (val === 'highContrast' || val === 'high-contrast') return 'highContrast';
    return 'light';
  }

  ui.getNextThemeMode = function getNextThemeMode(currentMode) {
    const mode = normalizeThemeMode(currentMode);
    const idx = THEME_MODES.indexOf(mode);
    return THEME_MODES[(idx + 1) % THEME_MODES.length];
  };

  ui.getThemeUiMeta = function getThemeUiMeta(currentMode) {
    const mode = normalizeThemeMode(currentMode);
    if (mode === 'light') {
      return {
        currentLabel: 'Light',
        nextMode: 'dark',
        nextLabel: 'Dark',
        icon: 'moon',
        title: 'Theme: Light. Click to switch to Dark theme'
      };
    }
    if (mode === 'dark') {
      return {
        currentLabel: 'Dark',
        nextMode: 'highContrast',
        nextLabel: 'Contrast',
        icon: 'contrast',
        title: 'Theme: Dark. Click to switch to High Contrast theme'
      };
    }
    return {
      currentLabel: 'High Contrast',
      nextMode: 'light',
      nextLabel: 'Light',
      icon: 'sun',
      title: 'Theme: High Contrast. Click to switch to Light theme'
    };
  };

  ui.applyThemeClass = function applyThemeClass(doc, currentMode) {
    const mode = normalizeThemeMode(currentMode);
    const html = doc?.documentElement;
    if (!html?.classList) return mode;
    html.classList.toggle('dark', mode === 'dark');
    html.classList.toggle('high-contrast', mode === 'highContrast');
    return mode;
  };

  ui.readSavedThemeMode = function readSavedThemeMode() {
    try {
      return normalizeThemeMode(root.localStorage?.getItem(THEME_STORAGE_KEY));
    } catch {
      return 'light';
    }
  };

  ui.saveThemeMode = function saveThemeMode(mode) {
    const normalized = normalizeThemeMode(mode);
    try {
      root.localStorage?.setItem(
        THEME_STORAGE_KEY,
        normalized === 'highContrast' ? 'high-contrast' : normalized
      );
    } catch {
      // Ignore storage failures under restricted file:// contexts
    }
    return normalized;
  };

  ui.readSavedTheme = function readSavedTheme() {
    return ui.readSavedThemeMode() !== 'light';
  };

  ui.saveTheme = function saveTheme(modeOrIsDark) {
    ui.saveThemeMode(modeOrIsDark);
  };

  ui.createSession = function createSession(canvas, config) {
    const SceneEngine = core.SceneEngine;
    const CORE_THEMES = core.CORE_THEMES;

    let themeMode = ui.readSavedThemeMode();
    ui.applyThemeClass(document, themeMode);
    const resolveCanvasTheme = mode =>
      typeof core.getThemeByName === 'function'
        ? core.getThemeByName(mode)
        : mode === 'dark'
          ? CORE_THEMES.dark
          : mode === 'highContrast'
            ? CORE_THEMES.highContrast
            : CORE_THEMES.light;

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
    let scriptQueue = [];
    let scriptInstant = false;
    let scriptOnComplete = null;
    let scriptAdvancing = false;
    let scriptTimer = null;

    const listeners = new Set();
    const notify = () => {
      for (const fn of listeners) fn();
    };

    const finishScript = () => {
      if (scriptTimer) {
        clearTimeout(scriptTimer);
        scriptTimer = null;
      }
      const cb = scriptOnComplete;
      scriptQueue = [];
      scriptOnComplete = null;
      scriptInstant = false;
      if (typeof cb === 'function') {
        const prevAdvancing = scriptAdvancing;
        scriptAdvancing = true;
        try {
          cb();
        } finally {
          scriptAdvancing = prevAdvancing;
        }
      }
    };

    const cancelScript = () => {
      if (scriptTimer) {
        clearTimeout(scriptTimer);
        scriptTimer = null;
      }
      scriptQueue = [];
      scriptOnComplete = null;
      scriptInstant = false;
    };

    const pumpScript = () => {
      if (scriptAdvancing || scriptQueue.length === 0) return;
      if (engine.isBusy()) return;
      scriptAdvancing = true;
      try {
        if (scriptInstant) {
          while (scriptQueue.length > 0 && !engine.isBusy()) {
            const item = scriptQueue.shift();
            item?.run?.();
          }
          if (scriptQueue.length === 0) {
            finishScript();
          }
        } else {
          const item = scriptQueue.shift();
          item?.run?.();
          if (scriptQueue.length === 0) {
            if (!engine.isBusy()) finishScript();
          } else if (!engine.isBusy()) {
            // Command completed synchronously (e.g. validation warning, instant op, or toggle) → continue next tick
            scriptTimer = setTimeout(() => {
              scriptTimer = null;
              pumpScript();
            }, 30);
          }
        }
      } finally {
        scriptAdvancing = false;
      }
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
      theme: resolveCanvasTheme(themeMode),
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
          if (pb.state === 'IDLE' && !pb.isBusy && scriptQueue.length > 0 && !scriptAdvancing) {
            if (scriptTimer) clearTimeout(scriptTimer);
            if (scriptInstant) {
              pumpScript();
            } else {
              scriptTimer = setTimeout(() => {
                scriptTimer = null;
                pumpScript();
              }, 120);
            }
          } else if (pb.state === 'IDLE' && !pb.isBusy && scriptQueue.length === 0 && scriptOnComplete) {
            finishScript();
          }
        },
        onRecordClick: payload => config.onRecordClick?.(payload, engineHandle),
        onRecordRightClick: payload => config.onRecordRightClick?.(payload, engineHandle),
        onBackgroundClick: () => config.onBackgroundClick?.(engineHandle)
      }
    });

    if (config.initialSnapshots && config.initialSnapshots.length > 0) {
      engine.enqueueOperation(config.initialSnapshots, true);
    }

    const setThemeMode = nextMode => {
      themeMode = ui.saveThemeMode(nextMode);
      ui.applyThemeClass(document, themeMode);
      engine.setTheme(resolveCanvasTheme(themeMode));
      notify();
    };

    return {
      engine,
      engineHandle,
      subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      getSnapshot() {
        return {
          themeMode,
          isDark: themeMode !== 'light',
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
      setThemeMode,
      cycleTheme() {
        setThemeMode(ui.getNextThemeMode(themeMode));
      },
      toggleDark() {
        setThemeMode(ui.getNextThemeMode(themeMode));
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
      startScript(items, opts = {}) {
        cancelScript();
        scriptQueue = Array.isArray(items) ? items.slice() : [];
        scriptInstant = Boolean(opts.instant);
        scriptOnComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null;
        if (scriptQueue.length > 0) {
          pumpScript();
        } else {
          finishScript();
        }
      },
      cancelScript,
      isScriptRunning: () => scriptQueue.length > 0 || Boolean(scriptTimer),
      isScriptDispatching: () => scriptAdvancing,
      destroy: () => {
        cancelScript();
        engine.destroy();
      }
    };
  };
})(globalThis);
