(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  class TraceRecorder {
    constructor(initialState, initialMeta, initialText = '', pause = false) {
      this.snapshots = [
        {
          state: initialState,
          meta: initialMeta,
          text: initialText,
          pause,
          visualOnly: false,
          keepStatus: false
        }
      ];
    }

    emit(state, options = {}) {
      const visualOnly = Boolean(options.visualOnly);
      const keepStatus = Boolean(options.keepStatus);
      const text = visualOnly && !keepStatus ? '' : String(options.text ?? '');

      this.snapshots.push({
        state,
        meta: options.meta ?? {},
        text,
        pause: typeof options.pause === 'number' ? options.pause : Boolean(options.pause),
        visualOnly,
        keepStatus
      });
    }
  }

  const UNINITIALIZED = '__UNINITIALIZED__';

  const Ref = {
    ptr: key => ({ kind: 'ptr', key }),
    struct: key => ({ kind: 'struct', key }),
    prev: key => ({ kind: 'prev', key }),
    next: key => ({ kind: 'next', key })
  };

  class PointerTraceBuilder {
    constructor(initialState, extract) {
      this.snapshots = [];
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
      const originalText = String(text ?? '');
      const visualOnly =
        extra.visualOnly !== undefined
          ? Boolean(extra.visualOnly)
          : /^\s*Visualization only/i.test(originalText);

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

      const keepStatus = Boolean(extra.keepStatus);
      return {
        state: statsState,
        meta,
        visualOnly,
        keepStatus,
        text: visualOnly && !keepStatus ? '' : originalText,
        pause: Boolean(extra.pause)
      };
    }

    emit(text, nodes = this.nodes, extra = {}) {
      this.snapshots.push(this.buildSnap(text, nodes, extra));
    }

    step(text, extra = {}) {
      this.emit(text, this.nodes, {
        ...this.stateExtra(extra),
        ...(extra.statsState !== undefined ? { statsState: extra.statsState } : {}),
        pause: true
      });
    }

    visual(text, extra = {}) {
      this.emit(text, this.nodes, {
        ...this.stateExtra(extra),
        ...(extra.statsState !== undefined ? { statsState: extra.statsState } : {}),
        ...(extra.keepStatus !== undefined ? { keepStatus: extra.keepStatus } : {}),
        ...(extra.pause !== undefined ? { pause: extra.pause } : {}),
        visualOnly: true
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
      if (text) this.visual(text, { pause: true });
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
          visualOnly: false,
          pause: true
        })
      );
      const baseAfter = this.clearHighlights(
        this.buildSnap(opts.phase3, afterNodes, {
          ...afterExtra,
          ...(opts.statsState !== undefined ? { statsState: opts.statsState } : {}),
          visualOnly: false,
          pause: true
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
      const isCaseB = fieldTargets.length > 0;

      // Phase 1
      const p1 = this.cloneSnap(baseBefore);
      if (isCaseB) {
        accessList.forEach(ap => this.applyColor(p1, ap, 'green'));
        targets.forEach(t => this.applyFlash(p1, t));
      } else {
        sourcesBefore.forEach(src => this.applyColor(p1, src, 'green'));
      }
      p1.text = opts.phase1;
      p1.visualOnly = false;
      p1.pause = true;
      this.snapshots.push(p1);

      // Phase 2
      const p2 = this.cloneSnap(baseBefore);
      if (isCaseB) {
        accessList.forEach(ap => this.applyColor(p2, ap, 'green'));
      }
      sourcesBefore.forEach(src => this.applyColor(p2, src, 'green'));
      targets.forEach(t => this.applyFlash(p2, t));
      p2.text = opts.phase2;
      p2.visualOnly = false;
      p2.pause = true;
      this.snapshots.push(p2);

      // Phase 3
      const p3 = this.cloneSnap(baseAfter);
      sourcesAfter.forEach(src => this.applyColor(p3, src, 'green'));
      targets.forEach(t => this.applyColor(p3, t, 'red'));
      p3.text = opts.phase3;
      p3.visualOnly = false;
      p3.pause = true;
      this.snapshots.push(p3);

      // Phase 4
      const p4 = this.cloneSnap(baseAfter);
      p4.text = opts.phase3;
      p4.visualOnly = true;
      p4.keepStatus = true;
      p4.pause = false;
      this.snapshots.push(p4);
    }
  }

  core.TraceRecorder = TraceRecorder;
  core.UNINITIALIZED = UNINITIALIZED;
  core.Ref = Ref;
  core.PointerTraceBuilder = PointerTraceBuilder;
})(globalThis);
