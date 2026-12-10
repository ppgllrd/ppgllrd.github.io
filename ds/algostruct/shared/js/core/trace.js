(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  /**
   * Snapshot recording and pointer-trace helpers.
   * TraceRecorder stores sequential algorithm states; PointerTraceBuilder adds node, pointer,
   * scope, highlight, and mutation metadata used by linked-list visualizations.
   */
  /**
   * Canonical pause duration in seconds used whenever a step requests a default pause.
   * All recorded step snapshots unify `pause` strictly to non-negative finite seconds.
   */
  const DEFAULT_PAUSE_SEC = 0.72;
  const SWAP_SPEED_SCALE = 0.38;
  const DEFAULT_INITIAL_SEED = 202604;
  const UNINITIALIZED = '__UNINITIALIZED__';

  function normalizePause(raw, defaultSec = DEFAULT_PAUSE_SEC) {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return raw > 0 ? raw : 0;
    }
    if (raw === true) {
      return defaultSec > 0 ? defaultSec : DEFAULT_PAUSE_SEC;
    }
    return 0;
  }

  function normalizeSpeed(raw, fallback = 1) {
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      return raw;
    }
    return typeof fallback === 'number' && Number.isFinite(fallback) && fallback > 0 ? fallback : 1;
  }

  function inferTransition(options, originalText) {
    if (options.kind === 'transition') return true;
    if (options.kind === 'step') return false;
    if (options.visualOnly !== undefined) return Boolean(options.visualOnly);
    return /^\s*Visualization only\b/i.test(originalText);
  }

  function resolveStatusMode(options, isTransition) {
    if (options.status === 'update' || options.status === 'keep' || options.status === 'clear') {
      return options.status;
    }
    if (isTransition) {
      return options.keepStatus ? 'keep' : 'clear';
    }
    return 'update';
  }

  function sanitizeMeta(rawMeta) {
    if (!rawMeta || typeof rawMeta !== 'object') return {};
    if (
      !Object.prototype.hasOwnProperty.call(rawMeta, 'visualOnly') &&
      !Object.prototype.hasOwnProperty.call(rawMeta, 'keepStatus') &&
      !Object.prototype.hasOwnProperty.call(rawMeta, 'speedScale')
    ) {
      return rawMeta;
    }
    const clean = { ...rawMeta };
    delete clean.visualOnly;
    delete clean.keepStatus;
    delete clean.speedScale;
    return clean;
  }

  /**
   * Builds a strict canonical trace step snapshot:
   * - `state`: domain state object/value at this step
   * - `meta`: clean domain-specific rendering metadata
   * - `text`: display status message ('' when `status === 'clear'`)
   * - `pause`: unified pause duration in seconds (number >= 0)
   * - `kind`: 'step' | 'transition' (replaces redundant `visualOnly`)
   * - `status`: 'update' | 'keep' | 'clear' (replaces `keepStatus` + `visualOnly`)
   * - `speed`: positive morph speed multiplier (replaces `speedScale` & engine-level `swapMove` timing)
   * - `shouldFit`: boolean triggering dynamic camera fit during playback
   * - `layoutKey`: optional standardized layout cache key
   */
  function createStepSnapshot(state, options = {}) {
    const rawMeta = options.meta && typeof options.meta === 'object' ? options.meta : {};
    const originalText = String(options.text ?? '');
    const isTransition = inferTransition(options, originalText);
    const kind = isTransition ? 'transition' : 'step';
    const status = resolveStatusMode(options, isTransition);
    const text = status === 'clear' ? '' : originalText;
    const defaultPauseSec = options.defaultPauseSec ?? DEFAULT_PAUSE_SEC;
    const pause =
      kind === 'transition' && options.pause === undefined
        ? 0
        : normalizePause(options.pause, defaultPauseSec);

    const inferredSpeed =
      options.speed !== undefined
        ? options.speed
        : options.speedScale !== undefined
          ? options.speedScale
          : rawMeta.speedScale !== undefined
            ? rawMeta.speedScale
            : rawMeta.swapMove
              ? SWAP_SPEED_SCALE
              : 1;
    const speed = normalizeSpeed(inferredSpeed, 1);
    const shouldFit = Boolean(options.shouldFit ?? rawMeta.shouldFit);
    const focusBounds = options.focusBounds !== undefined ? options.focusBounds : undefined;
    const layoutKey = options.layoutKey !== undefined ? options.layoutKey : undefined;

    const snap = {
      state,
      meta: sanitizeMeta(rawMeta),
      text,
      pause,
      kind,
      status,
      speed,
      shouldFit
    };
    if (focusBounds !== undefined) {
      snap.focusBounds = focusBounds;
    }
    if (layoutKey !== undefined) {
      snap.layoutKey = layoutKey;
    }
    return snap;
  }

  /**
   * Normalizes any raw/partial snapshot object into the strict canonical schema.
   */
  function normalizeStepSnapshot(snap, defaultPauseSec = DEFAULT_PAUSE_SEC) {
    if (!snap || typeof snap !== 'object') {
      return createStepSnapshot(null, { defaultPauseSec });
    }
    return createStepSnapshot(snap.state, {
      meta: snap.meta,
      text: snap.text,
      pause: snap.pause,
      kind: snap.kind,
      status: snap.status,
      visualOnly: snap.visualOnly,
      keepStatus: snap.keepStatus,
      speed: snap.speed,
      speedScale: snap.speedScale,
      shouldFit: snap.shouldFit,
      focusBounds: snap.focusBounds,
      layoutKey: snap.layoutKey,
      defaultPauseSec
    });
  }

  /**
   * Deterministic Mulberry32 PRNG and controllable initial-seed policy.
   * Supports `?seed=<value>` URL override for reproducible classroom demos & tests.
   */
  function hashSeedString(str) {
    let h = 2166136261 >>> 0;
    const text = String(str ?? '');
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createSeededRng(seed = DEFAULT_INITIAL_SEED) {
    let a = (typeof seed === 'number' && Number.isFinite(seed) ? seed >>> 0 : hashSeedString(seed)) || 1;
    return function nextRandom() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function resolveInitialSeed(appId = '', explicitSeed) {
    if (explicitSeed !== undefined && explicitSeed !== null && explicitSeed !== '') {
      const asNum = Number(explicitSeed);
      return Number.isFinite(asNum) ? asNum >>> 0 : hashSeedString(explicitSeed);
    }
    try {
      const search = root.location?.search;
      if (search && typeof URLSearchParams !== 'undefined') {
        const param = new URLSearchParams(search).get('seed');
        if (param !== null && param.trim() !== '') {
          const asNum = Number(param);
          return Number.isFinite(asNum) ? asNum >>> 0 : hashSeedString(param.trim());
        }
      }
    } catch {
      // Ignore restricted location contexts
    }
    return hashSeedString(`${DEFAULT_INITIAL_SEED}:${appId}`);
  }

  function pickUniqueInts(count, minVal, maxVal, rng = Math.random, { allowDuplicates = false } = {}) {
    const out = [];
    const span = Math.max(1, maxVal - minVal + 1);
    const maxUnique = allowDuplicates ? count : Math.min(count, span);
    let guard = 0;
    while (out.length < maxUnique && guard < maxUnique * 40) {
      guard++;
      const n = minVal + Math.floor(rng() * span);
      if (allowDuplicates || !out.includes(n)) out.push(n);
    }
    return out;
  }

  /**
   * Single unified generic trace recorder used by all AlgoStruct domains.
   */
  class TraceRecorder {
    constructor(initialState, initialMeta, initialText = '', pause = 0, options = {}) {
      this.defaultState = initialState;
      this.defaultPauseSec = options.defaultPauseSec ?? DEFAULT_PAUSE_SEC;
      this.getLayoutKey = typeof options.getLayoutKey === 'function' ? options.getLayoutKey : null;
      this.snapshots = [];

      if (!options.empty) {
        const layoutKey =
          options.layoutKey !== undefined
            ? options.layoutKey
            : this.getLayoutKey
              ? this.getLayoutKey(initialState, initialMeta)
              : undefined;
        this.snapshots.push(
          createStepSnapshot(initialState, {
            meta: initialMeta ?? {},
            text: initialText,
            pause,
            kind: options.kind || 'step',
            status: options.status || 'update',
            speed: options.speed,
            shouldFit: options.shouldFit,
            layoutKey,
            defaultPauseSec: this.defaultPauseSec
          })
        );
      }
    }

    emit(state, options = {}) {
      const meta = options.meta ?? {};
      const layoutKey =
        options.layoutKey !== undefined
          ? options.layoutKey
          : this.getLayoutKey
            ? this.getLayoutKey(state, meta)
            : undefined;
      const snap = createStepSnapshot(state, {
        ...options,
        meta,
        layoutKey,
        defaultPauseSec: this.defaultPauseSec
      });
      this.snapshots.push(snap);
      return snap;
    }

    step(state, text, options = {}) {
      return this.emit(state, {
        ...options,
        text,
        kind: 'step',
        status: options.status || 'update',
        pause: options.pause !== undefined ? options.pause : this.defaultPauseSec
      });
    }

    transition(state, text = '', options = {}) {
      return this.emit(state, {
        ...options,
        text,
        kind: 'transition',
        status: options.status || (options.keepStatus ? 'keep' : 'clear'),
        pause: options.pause !== undefined ? options.pause : 0
      });
    }

    pushSnapshot(snap) {
      const normalized = normalizeStepSnapshot(snap, this.defaultPauseSec);
      if (normalized.layoutKey === undefined && this.getLayoutKey) {
        const key = this.getLayoutKey(normalized.state, normalized.meta);
        if (key !== undefined) normalized.layoutKey = key;
      }
      this.snapshots.push(normalized);
      return normalized;
    }

    toSnapshots(mapper) {
      if (typeof mapper === 'function') {
        return this.snapshots.map(s => normalizeStepSnapshot(mapper(s), this.defaultPauseSec));
      }
      return this.snapshots.map(s => normalizeStepSnapshot(s, this.defaultPauseSec));
    }

    static fromMetaSnapshots(scenes, { getState, defaultPauseSec = DEFAULT_PAUSE_SEC, defaultStatus } = {}) {
      return (scenes || []).map(scene => {
        const state = typeof getState === 'function' ? getState(scene) : scene.statsState ?? scene.state;
        const isTransition =
          scene.kind === 'transition' ||
          Boolean(scene.visualOnly) ||
          /^\s*Visualization only\b/i.test(String(scene.text ?? ''));
        const status =
          scene.status ||
          (isTransition ? (scene.keepStatus || defaultStatus === 'keep' ? 'keep' : 'clear') : 'update');
        return createStepSnapshot(state, {
          meta: scene,
          text: scene.text ?? '',
          pause: scene.pause,
          kind: isTransition ? 'transition' : 'step',
          status,
          speed: scene.speed ?? scene.speedScale ?? 1,
          shouldFit: scene.shouldFit,
          layoutKey: scene.layoutKey,
          defaultPauseSec
        });
      });
    }
  }

  /**
   * Shared strict 4-phase pointer/reference assignment emitter:
   * - Case A (direct variable assignment): 1) source green; 2) source green + target flash; 3) target red, source green; 4) clear transition.
   * - Case B (field via reference): 1) access green + target flash; 2) source green + target flash; 3) target red, source green; 4) clear transition.
   */
  function emitFourPhaseAssignment(recorder, opts) {
    const {
      baseBefore,
      baseAfter,
      sources,
      sourcesAfter = sources,
      targets,
      isCaseB,
      accessList,
      phase1Text,
      phase2Text,
      phase3Text,
      keepAccessOnPhase2 = false,
      defaultPauseSec = DEFAULT_PAUSE_SEC,
      pushRaw = false
    } = opts;

    const pushPhase = (snap, text, kind, status, pause) => {
      if (pushRaw) {
        snap.text = text;
        snap.kind = kind;
        snap.status = status;
        snap.pause = normalizePause(pause, defaultPauseSec);
        recorder.snapshots.push(snap);
      } else {
        recorder.pushSnapshot({
          ...snap,
          text,
          kind,
          status,
          pause: normalizePause(pause, defaultPauseSec)
        });
      }
    };

    const p1 = recorder.cloneSnap(baseBefore);
    if (isCaseB) {
      accessList.forEach(ap => recorder.applyColor(p1, ap, 'green'));
      targets.forEach(t => recorder.applyFlash(p1, t));
    } else {
      sources.forEach(src => recorder.applyColor(p1, src, 'green'));
    }
    pushPhase(p1, phase1Text, 'step', 'update', defaultPauseSec);

    const p2 = recorder.cloneSnap(baseBefore);
    if (isCaseB && keepAccessOnPhase2) {
      accessList.forEach(ap => recorder.applyColor(p2, ap, 'green'));
    }
    sources.forEach(src => recorder.applyColor(p2, src, 'green'));
    targets.forEach(t => recorder.applyFlash(p2, t));
    pushPhase(p2, phase2Text, 'step', 'update', defaultPauseSec);

    const p3 = recorder.cloneSnap(baseAfter);
    sourcesAfter.forEach(src => recorder.applyColor(p3, src, 'green'));
    targets.forEach(t => recorder.applyColor(p3, t, 'red'));
    pushPhase(p3, phase3Text, 'step', 'update', defaultPauseSec);

    const p4 = recorder.cloneSnap(baseAfter);
    pushPhase(p4, phase3Text, 'transition', 'keep', 0);
  }

  core.DEFAULT_PAUSE_SEC = DEFAULT_PAUSE_SEC;
  core.UNINITIALIZED = UNINITIALIZED;
  core.normalizePause = normalizePause;
  core.normalizeSpeed = normalizeSpeed;
  core.createStepSnapshot = createStepSnapshot;
  core.normalizeStepSnapshot = normalizeStepSnapshot;
  core.createSeededRng = createSeededRng;
  core.resolveInitialSeed = resolveInitialSeed;
  core.pickUniqueInts = pickUniqueInts;
  core.emitFourPhaseAssignment = emitFourPhaseAssignment;
  core.TraceRecorder = TraceRecorder;
})(globalThis);
