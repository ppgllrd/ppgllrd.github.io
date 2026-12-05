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

  const STEP_SCHEMA_KEYS = Object.freeze([
    'state',
    'meta',
    'text',
    'pause',
    'kind',
    'status',
    'speed',
    'shouldFit',
    'focusBounds',
    'layoutKey'
  ]);

  const Ref = Object.freeze({
    ptr: key => ({ kind: 'ptr', key }),
    struct: key => ({ kind: 'struct', key }),
    prev: key => ({ kind: 'prev', key }),
    next: key => ({ kind: 'next', key }),
    element: key => ({ kind: 'element', key }),
    pnode: () => ({ kind: 'pnode' }),
    iterator: () => ({ kind: 'iterator' })
  });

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

  /**
   * Doubly-linked C-style pointer trace recorder built directly on top of TraceRecorder.
   */
  class PointerTraceBuilder extends TraceRecorder {
    constructor(initialState, extract, options = {}) {
      super(initialState, {}, '', 0, { ...options, empty: true });
      this.ptrs = [];
      this.ghostIds = [];
      this.firstAnchorId = null;
      this.playingAnchorId = null;
      this.firstDangling = false;
      this.playingDangling = false;

      this.defaultStats = initialState;
      const { items, playingId } = extract(initialState);
      this.nodes = items.map((item, i, arr) => ({
        id: item.id,
        name: item.name,
        slot: i,
        floating: false,
        prev: i > 0 ? arr[i - 1].id : null,
        next: i < arr.length - 1 ? arr[i + 1].id : null
      }));
      this.first = items[0]?.id ?? null;
      this.playing = playingId ?? null;
    }

    cloneNodes(list = this.nodes) {
      return list.map(n => ({ ...n }));
    }

    clonePtrs(list = this.ptrs) {
      return list.map(p => ({ ...p, anchor: { ...p.anchor } }));
    }

    stateExtra(extra = {}) {
      return {
        first: this.first,
        playing: this.playing,
        ptrs: this.clonePtrs(),
        ...(this.ghostIds.length ? { ghostIds: [...this.ghostIds] } : {}),
        ...(this.firstAnchorId != null ? { firstAnchorId: this.firstAnchorId } : {}),
        ...(this.playingAnchorId != null ? { playingAnchorId: this.playingAnchorId } : {}),
        ...(this.firstDangling ? { firstDangling: true } : {}),
        ...(this.playingDangling ? { playingDangling: true } : {}),
        ...extra
      };
    }

    buildSnap(text, nodes = this.nodes, extra = {}) {
      const statsState = extra.statsState !== undefined ? extra.statsState : this.defaultStats;
      if (extra.statsState !== undefined) this.defaultStats = extra.statsState;

      const meta = {
        nodes: this.cloneNodes(nodes),
        first: extra.first !== undefined ? extra.first : nodes[0]?.id ?? null,
        playing: extra.playing !== undefined ? extra.playing : this.playing,
        ptrs: this.clonePtrs(extra.ptrs || []),
        redPtrs: [],
        redStruct: [],
        redPrev: [],
        redNext: [],
        greenPtrs: [...(extra.greenPtrs || []), ...(extra.redPtrs || [])],
        greenStruct: [...(extra.greenStruct || []), ...(extra.redStruct || [])],
        greenPrev: [...(extra.greenPrev || []), ...(extra.redPrev || [])],
        greenNext: [...(extra.greenNext || []), ...(extra.redNext || [])],
        flashPtrs: [...(extra.flashPtrs || [])],
        flashStruct: extra.flashStruct,
        flashPrev: extra.flashPrev,
        flashNext: extra.flashNext,
        flashNode: extra.flashNode,
        flashName: extra.flashName,
        flashNameBox: extra.flashNameBox,
        flashNameBoxes: extra.flashNameBoxes ? [...extra.flashNameBoxes] : undefined,
        crossNode: extra.crossNode,
        crossPtrs: extra.crossPtrs ? [...extra.crossPtrs] : undefined,
        deletingNodeId: extra.deletingNodeId,
        firstBypass: extra.firstBypass,
        firstDangling: extra.firstDangling,
        playingDangling: extra.playingDangling,
        ghostIds: extra.ghostIds ? [...extra.ghostIds] : undefined,
        firstAnchorId: extra.firstAnchorId,
        playingAnchorId: extra.playingAnchorId,
        swapMove: extra.swapMove ? { ...extra.swapMove, ids: [...extra.swapMove.ids] } : undefined
      };

      return createStepSnapshot(statsState, {
        meta,
        text,
        pause: extra.pause,
        kind: extra.kind,
        status: extra.status,
        visualOnly: extra.visualOnly,
        keepStatus: extra.keepStatus,
        speed: extra.speed ?? (meta.swapMove ? SWAP_SPEED_SCALE : 1),
        defaultPauseSec: this.defaultPauseSec
      });
    }

    emit(text, nodes = this.nodes, extra = {}) {
      const snap = this.buildSnap(text, nodes, extra);
      this.snapshots.push(snap);
      return snap;
    }

    step(text, extra = {}) {
      return this.emit(text, this.nodes, {
        ...this.stateExtra(extra),
        ...(extra.statsState !== undefined ? { statsState: extra.statsState } : {}),
        kind: 'step',
        status: 'update',
        pause: extra.pause !== undefined ? extra.pause : this.defaultPauseSec
      });
    }

    visual(text, extra = {}) {
      return this.emit(text, this.nodes, {
        ...this.stateExtra(extra),
        ...(extra.statsState !== undefined ? { statsState: extra.statsState } : {}),
        kind: 'transition',
        status: extra.status || (extra.keepStatus ? 'keep' : 'clear'),
        pause: extra.pause !== undefined ? extra.pause : 0
      });
    }

    declarePtr(label, target = UNINITIALIZED, anchor = { kind: 'align' }) {
      const existing = this.ptrs.find(p => p.label === label);
      if (existing) {
        existing.target = target;
        existing.anchor = anchor;
      } else {
        this.ptrs.push({ label, target, anchor });
      }
    }

    setPtrAnchor(label, anchor) {
      const p = this.ptrs.find(x => x.label === label);
      if (p) p.anchor = anchor;
    }

    allocNode(id, slot, floating = true) {
      const node = {
        id,
        name: UNINITIALIZED,
        slot,
        floating,
        prev: UNINITIALIZED,
        next: UNINITIALIZED
      };
      this.nodes.push(node);
      return node;
    }

    setNodeName(id, name, text) {
      const n = this.nodes.find(x => x.id === id);
      if (n) n.name = name;
      if (text) this.step(text, { flashNameBox: id });
    }

    shiftSlots(items, { shift = 0, gapAt = Infinity } = {}) {
      this.nodes = items.map((item, i) => ({
        id: item.id,
        name: item.name,
        slot: i + shift + (i >= gapAt ? 1 : 0),
        floating: false,
        prev: i > 0 ? items[i - 1].id : null,
        next: i < items.length - 1 ? items[i + 1].id : null
      }));
    }

    dropNode(id, text = 'Visualization only: the new node moves into its final position.') {
      const n = this.nodes.find(x => x.id === id);
      if (n) n.floating = false;
      this.nodes.sort((a, b) => a.slot - b.slot);
      if (text) this.visual(text, { pause: this.defaultPauseSec });
    }

    compact(items) {
      this.nodes = items.map((item, i) => ({
        id: item.id,
        name: item.name,
        slot: i,
        floating: false,
        prev: i > 0 ? items[i - 1].id : null,
        next: i < items.length - 1 ? items[i + 1].id : null
      }));
    }

    scopeExit(labels, text, extra = {}) {
      this.step(text, { crossPtrs: labels, ...extra });
      this.ptrs = this.ptrs.filter(p => !labels.includes(p.label));
    }

    applyMutation(target, value, keepAnchor = false) {
      if (target.kind === 'struct') {
        if (target.key === 'first') this.first = value;
        else if (target.key === 'playing') this.playing = value;
      } else if (target.kind === 'ptr') {
        const p = this.ptrs.find(x => x.label === target.key);
        if (p) {
          p.target = value;
          if (keepAnchor) p.anchor = { kind: 'keep' };
        }
      } else if (target.kind === 'prev') {
        const n = this.nodes.find(x => x.id === target.key);
        if (n) n.prev = value;
      } else if (target.kind === 'next') {
        const n = this.nodes.find(x => x.id === target.key);
        if (n) n.next = value;
      }
    }

    cloneSnap(s) {
      return {
        ...s,
        meta: {
          ...s.meta,
          nodes: this.cloneNodes(s.meta.nodes),
          ptrs: this.clonePtrs(s.meta.ptrs),
          redPtrs: [...s.meta.redPtrs],
          redStruct: [...s.meta.redStruct],
          redPrev: [...s.meta.redPrev],
          redNext: [...s.meta.redNext],
          greenPtrs: [...s.meta.greenPtrs],
          greenStruct: [...s.meta.greenStruct],
          greenPrev: [...s.meta.greenPrev],
          greenNext: [...s.meta.greenNext],
          flashPtrs: [...s.meta.flashPtrs],
          flashNameBoxes: s.meta.flashNameBoxes ? [...s.meta.flashNameBoxes] : undefined,
          crossPtrs: s.meta.crossPtrs ? [...s.meta.crossPtrs] : undefined
        }
      };
    }

    clearHighlights(s) {
      const q = this.cloneSnap(s);
      q.meta.redPtrs = [];
      q.meta.redStruct = [];
      q.meta.redPrev = [];
      q.meta.redNext = [];
      q.meta.greenPtrs = [];
      q.meta.greenStruct = [];
      q.meta.greenPrev = [];
      q.meta.greenNext = [];
      delete q.meta.flashStruct;
      delete q.meta.flashPrev;
      delete q.meta.flashNext;
      delete q.meta.flashNode;
      delete q.meta.flashName;
      delete q.meta.flashNameBox;
      delete q.meta.flashNameBoxes;
      q.meta.flashPtrs = [];
      return q;
    }

    applyColor(s, ref, color) {
      const m = s.meta;
      if (ref.kind === 'ptr') {
        const arr = color === 'green' ? m.greenPtrs : m.redPtrs;
        if (!arr.includes(String(ref.key))) arr.push(String(ref.key));
      } else if (ref.kind === 'struct') {
        const arr = color === 'green' ? m.greenStruct : m.redStruct;
        if (!arr.includes(String(ref.key))) arr.push(String(ref.key));
      } else if (ref.kind === 'prev') {
        const arr = color === 'green' ? m.greenPrev : m.redPrev;
        if (!arr.includes(Number(ref.key))) arr.push(Number(ref.key));
      } else if (ref.kind === 'next') {
        const arr = color === 'green' ? m.greenNext : m.redNext;
        if (!arr.includes(Number(ref.key))) arr.push(Number(ref.key));
      }
    }

    applyFlash(s, ref) {
      const m = s.meta;
      if (ref.kind === 'ptr') {
        if (!m.flashPtrs.includes(String(ref.key))) m.flashPtrs.push(String(ref.key));
      } else if (ref.kind === 'struct') {
        m.flashStruct = String(ref.key);
      } else if (ref.kind === 'prev') {
        m.flashPrev = Number(ref.key);
      } else if (ref.kind === 'next') {
        m.flashNext = Number(ref.key);
      }
    }

    findAccessRef(target, meta, nodes) {
      const id = target.key;
      const ptr = (meta.ptrs || []).find(p => p.target === id && nodes.some(n => n.id === id));
      if (ptr) return { kind: 'ptr', key: ptr.label };
      if (meta.first === id) return { kind: 'struct', key: 'first' };
      if (meta.playing === id) return { kind: 'struct', key: 'playing' };
      return null;
    }

    expandReadRefs(refs, meta, nodes, excludeTargets, explicitAccess) {
      const expanded = [];
      const isExcluded = ref => excludeTargets.some(t => t.kind === ref.kind && t.key === ref.key);
      const pushUnique = ref => {
        if (!ref || isExcluded(ref)) return;
        if (!expanded.some(r => r.kind === ref.kind && r.key === ref.key)) expanded.push(ref);
      };

      for (const ref of refs) {
        if (ref.kind === 'prev' || ref.kind === 'next') {
          const acc =
            explicitAccess !== undefined
              ? Array.isArray(explicitAccess)
                ? explicitAccess
                : explicitAccess
                  ? [explicitAccess]
                  : []
              : [this.findAccessRef(ref, meta, nodes)];
          acc.forEach(pushUnique);
        }
        pushUnique(ref);
      }
      return expanded;
    }

    assign(opts) {
      const beforeNodes = this.cloneNodes();
      const beforeExtra = this.stateExtra(opts.beforeExtra);
      const beforeState = this.defaultStats;

      this.applyMutation(opts.target, opts.value, opts.keepAnchor);

      const afterNodes = this.cloneNodes();
      const afterExtra = this.stateExtra({
        ...(opts.statsState !== undefined ? { statsState: opts.statsState } : {}),
        ...opts.afterExtra
      });

      const baseBefore = this.clearHighlights(
        this.buildSnap(opts.phase1, beforeNodes, {
          ...beforeExtra,
          statsState: beforeState,
          kind: 'step',
          pause: this.defaultPauseSec
        })
      );
      const baseAfter = this.clearHighlights(
        this.buildSnap(opts.phase3, afterNodes, {
          ...afterExtra,
          ...(opts.statsState !== undefined ? { statsState: opts.statsState } : {}),
          kind: 'step',
          pause: this.defaultPauseSec
        })
      );

      const targets = [opts.target];
      const rawSources = Array.isArray(opts.source) ? opts.source : [opts.source];
      const sourcesBefore = this.expandReadRefs(rawSources, beforeExtra, beforeNodes, [], opts.accessPtr);
      const sourcesAfter = this.expandReadRefs(rawSources, afterExtra, afterNodes, targets, opts.accessPtr);
      const fieldTargets = targets.filter(t => t.kind === 'prev' || t.kind === 'next');
      const access =
        opts.accessPtr === undefined
          ? fieldTargets.length
            ? this.findAccessRef(fieldTargets[0], beforeExtra, beforeNodes)
            : null
          : opts.accessPtr;
      const accessList = access ? (Array.isArray(access) ? access : [access]) : [];

      emitFourPhaseAssignment(this, {
        baseBefore,
        baseAfter,
        sources: sourcesBefore,
        sourcesAfter,
        targets,
        isCaseB: fieldTargets.length > 0,
        accessList,
        phase1Text: opts.phase1,
        phase2Text: opts.phase2,
        phase3Text: opts.phase3,
        keepAccessOnPhase2: true,
        defaultPauseSec: this.defaultPauseSec
      });
    }
  }

  /**
   * Shared 4-phase Java-style linked reference recorder factory (stack / queue / list)
   * consolidating the previously duplicated per-app SnapshotRecorder classes.
   */
  function createLinkedJavaRecorder({ mode = 'list', defaultState = null, defaultPauseSec = DEFAULT_PAUSE_SEC } = {}) {
    const isStack = mode === 'stack';
    const hasIterator = mode === 'list';

    return class LinkedJavaSnapshotRecorder extends TraceRecorder {
      constructor(initialState = defaultState) {
        super(initialState, {}, '', 0, { empty: true, defaultPauseSec });
        this.defaultStats = initialState;
      }

      buildSnap(text, nodes, extra = {}) {
        const clonedNodes = (nodes || []).map(n => ({ ...n }));
        const originalText = String(text ?? '');
        const isTransition = inferTransition(extra, originalText);
        const status = resolveStatusMode(extra, isTransition);

        const statsState = extra.statsState !== undefined ? extra.statsState : this.defaultStats;
        if (extra.statsState !== undefined) this.defaultStats = extra.statsState;

        const readOnly = { ...extra };
        const greenPtrs = [...(extra.redPtrs || [])];
        const greenStruct = [...(extra.redStruct || [])];
        const greenNext = [...(extra.redNext || [])];
        const greenElement = [...(extra.redElement || [])];
        const greenPNode = Boolean(extra.redPNode);
        const greenIterator = Boolean(extra.redIterator);
        delete readOnly.redPtrs;
        delete readOnly.redStruct;
        delete readOnly.redNext;
        delete readOnly.redElement;
        delete readOnly.redPNode;
        delete readOnly.redIterator;
        delete readOnly.visualOnly;
        delete readOnly.keepStatus;
        delete readOnly.speedScale;

        const base = {
          nodes: clonedNodes,
          ...(isStack
            ? { topId: readOnly.topId !== undefined ? readOnly.topId : clonedNodes[0]?.id ?? null }
            : {
                firstId: readOnly.firstId !== undefined ? readOnly.firstId : clonedNodes[0]?.id ?? null,
                lastId: readOnly.lastId !== undefined ? readOnly.lastId : clonedNodes.at(-1)?.id ?? null
              }),
          size: readOnly.size !== undefined ? readOnly.size : clonedNodes.length,
          ...(isStack ? {} : { ptrs: (readOnly.ptrs || []).map(p => ({ ...p })) }),
          pnode: readOnly.pnode ? { ...readOnly.pnode } : null,
          ...(hasIterator ? { iterator: readOnly.iterator ? { ...readOnly.iterator } : null } : {}),
          statsState,
          ...readOnly,
          ...(isStack ? {} : { redPtrs: [], greenPtrs }),
          redStruct: [],
          redNext: [],
          redElement: [...(readOnly.writeElement || [])],
          greenStruct,
          greenNext,
          greenElement,
          greenPNode,
          ...(hasIterator ? { greenIterator } : {}),
          ...(isStack ? {} : { flashPtrs: [...(readOnly.flashPtrs || [])] }),
          flashStruct: [...(readOnly.flashStruct || [])],
          flashElement: [...(readOnly.flashElement || [])],
          flashNew: [...(readOnly.flashNew || [])],
          crossNodes: [...(readOnly.crossNodes || [])],
          ...(isStack
            ? {}
            : {
                crossPtrs: [...(readOnly.crossPtrs || [])],
                overArrowNodeIds: [...(readOnly.overArrowNodeIds || [])]
              }),
          kind: isTransition ? 'transition' : 'step',
          status,
          text: status === 'clear' ? '' : originalText,
          pause:
            isTransition && extra.pause === undefined
              ? 0
              : normalizePause(extra.pause, this.defaultPauseSec),
          speed: normalizeSpeed(extra.speed ?? extra.speedScale, 1)
        };
        return base;
      }

      emit(text, nodes, extra = {}) {
        const snap = this.buildSnap(text, nodes, extra);
        this.snapshots.push(snap);
        return snap;
      }

      cloneSnap(s) {
        return {
          ...s,
          nodes: (s.nodes || []).map(n => ({ ...n })),
          ...(isStack ? {} : { ptrs: (s.ptrs || []).map(p => ({ ...p })) }),
          pnode: s.pnode ? { ...s.pnode } : null,
          ...(hasIterator ? { iterator: s.iterator ? { ...s.iterator } : null } : {}),
          ...(isStack ? {} : { redPtrs: [...(s.redPtrs || [])], greenPtrs: [...(s.greenPtrs || [])] }),
          redStruct: [...(s.redStruct || [])],
          redNext: [...(s.redNext || [])],
          redElement: [...(s.redElement || [])],
          greenStruct: [...(s.greenStruct || [])],
          greenNext: [...(s.greenNext || [])],
          greenElement: [...(s.greenElement || [])],
          ...(isStack ? {} : { flashPtrs: [...(s.flashPtrs || [])] }),
          flashStruct: [...(s.flashStruct || [])],
          flashElement: [...(s.flashElement || [])],
          flashNew: [...(s.flashNew || [])],
          crossNodes: [...(s.crossNodes || [])],
          ...(isStack
            ? {}
            : {
                crossPtrs: [...(s.crossPtrs || [])],
                overArrowNodeIds: [...(s.overArrowNodeIds || [])]
              })
        };
      }

      clearHighlights(s) {
        const q = this.cloneSnap(s);
        if (!isStack) {
          q.redPtrs = [];
          q.greenPtrs = [];
          q.flashPtrs = [];
        }
        q.redStruct = [];
        q.redNext = [];
        q.redElement = [];
        q.redPNode = false;
        q.greenStruct = [];
        q.greenNext = [];
        q.greenElement = [];
        q.greenPNode = false;
        if (hasIterator) {
          q.redIterator = false;
          q.greenIterator = false;
          q.flashIterator = false;
        }
        q.flashStruct = [];
        delete q.flashNext;
        q.flashPNode = false;
        q.flashElement = [];
        q.flashNew = [];
        return q;
      }

      applyColor(s, refOrRefs, color) {
        if (!refOrRefs) return s;
        const refs = Array.isArray(refOrRefs) ? refOrRefs : [refOrRefs];
        const g = color === 'green';
        const list = name => s[(g ? 'green' : 'red') + name];
        const add = (arr, key) => {
          if (arr && !arr.includes(key)) arr.push(key);
        };
        for (const ref of refs) {
          if (!ref) continue;
          if (ref.kind === 'ptr' && !isStack) add(list('Ptrs'), ref.key);
          else if (ref.kind === 'struct') add(list('Struct'), ref.key);
          else if (ref.kind === 'next' && ref.key != null) add(list('Next'), ref.key);
          else if (ref.kind === 'element' && ref.key != null) add(list('Element'), ref.key);
          else if (ref.kind === 'pnode') s[g ? 'greenPNode' : 'redPNode'] = true;
          else if (ref.kind === 'iterator' && hasIterator) s[g ? 'greenIterator' : 'redIterator'] = true;
        }
        return s;
      }

      findAccessRef(target, extra, _nodes, hint = '') {
        const id = target.key;
        if (!isStack) {
          const ptr = (extra.ptrs || []).find(p => p.target === id);
          if (ptr) return { kind: 'ptr', key: ptr.label };
        }
        if (extra.pnode && extra.pnode.target === id) return { kind: 'pnode' };
        if (isStack) {
          if (extra.topId === id) return { kind: 'struct', key: 'top' };
          return null;
        }
        const isFirst = extra.firstId === id;
        const isLast = extra.lastId === id;
        if (isFirst && isLast) return { kind: 'struct', key: /\blast\b/.test(hint) ? 'last' : 'first' };
        if (isLast) return { kind: 'struct', key: 'last' };
        if (isFirst) return { kind: 'struct', key: 'first' };
        return null;
      }

      applyFlash(s, ref) {
        if (!ref) return s;
        if (ref.kind === 'ptr' && !isStack) {
          if (!s.flashPtrs.includes(ref.key)) s.flashPtrs.push(ref.key);
        } else if (ref.kind === 'struct') {
          if (!s.flashStruct.includes(ref.key)) s.flashStruct.push(ref.key);
        } else if (ref.kind === 'next' && ref.key != null) {
          s.flashNext = ref.key;
        } else if (ref.kind === 'pnode') {
          s.flashPNode = true;
        } else if (ref.kind === 'iterator' && hasIterator) {
          s.flashIterator = true;
        }
        return s;
      }

      emitAssignment({
        beforeNodes,
        beforeExtra = {},
        afterNodes,
        afterExtra = {},
        accessPtr,
        source,
        targets,
        phase1Text,
        phase2Text,
        phase3Text
      }) {
        const baseBefore = this.clearHighlights(
          this.buildSnap(phase1Text, beforeNodes, {
            ...beforeExtra,
            kind: 'step',
            pause: this.defaultPauseSec
          })
        );
        const baseAfter = this.clearHighlights(
          this.buildSnap(phase3Text, afterNodes, {
            ...afterExtra,
            kind: 'step',
            pause: this.defaultPauseSec
          })
        );
        const sources = source ? (Array.isArray(source) ? source : [source]) : [];
        const fieldTargets = targets.filter(t => t.kind === 'next');
        const isCaseB = fieldTargets.length > 0;
        const access =
          accessPtr !== undefined
            ? accessPtr
            : isCaseB
              ? this.findAccessRef(fieldTargets[0], beforeExtra, beforeNodes || [], phase1Text)
              : null;
        const accessList = access ? (Array.isArray(access) ? access : [access]) : [];

        emitFourPhaseAssignment(this, {
          baseBefore,
          baseAfter,
          sources,
          targets,
          isCaseB,
          accessList,
          phase1Text,
          phase2Text,
          phase3Text,
          keepAccessOnPhase2: false,
          defaultPauseSec: this.defaultPauseSec,
          pushRaw: true
        });
      }
    };
  }

  core.DEFAULT_PAUSE_SEC = DEFAULT_PAUSE_SEC;
  core.SWAP_SPEED_SCALE = SWAP_SPEED_SCALE;
  core.DEFAULT_INITIAL_SEED = DEFAULT_INITIAL_SEED;
  core.STEP_SCHEMA_KEYS = STEP_SCHEMA_KEYS;
  core.UNINITIALIZED = UNINITIALIZED;
  core.Ref = Ref;
  core.normalizePause = normalizePause;
  core.normalizeSpeed = normalizeSpeed;
  core.createStepSnapshot = createStepSnapshot;
  core.normalizeStepSnapshot = normalizeStepSnapshot;
  core.hashSeedString = hashSeedString;
  core.createSeededRng = createSeededRng;
  core.resolveInitialSeed = resolveInitialSeed;
  core.pickUniqueInts = pickUniqueInts;
  core.emitFourPhaseAssignment = emitFourPhaseAssignment;
  core.TraceRecorder = TraceRecorder;
  core.PointerTraceBuilder = PointerTraceBuilder;
  core.createLinkedJavaRecorder = createLinkedJavaRecorder;
})(globalThis);
