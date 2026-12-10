(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const playlist = (domains.playlist = domains.playlist || {});

  class SongNode {
    static nextId = 1;

    constructor(name, id = SongNode.nextId++) {
      this.name = name;
      this.id = id;
      Object.freeze(this);
    }
  }

  class PlayListState {
    constructor(items = [], playingId = null) {
      this.items = Object.freeze([...items]);
      this.playingId = playingId;
      Object.freeze(this);
    }
  }

  const EMPTY_PLAYLIST = new PlayListState([], null);

  const ListUtils = {
    getSize(st) {
      return st ? st.items.length : 0;
    },
    getFirst(st) {
      return st && st.items.length > 0 ? st.items[0].name : null;
    },
    getPlayingName(st) {
      if (!st || st.playingId == null) return null;
      return st.items.find(x => x.id === st.playingId)?.name ?? null;
    },
    toArray(st) {
      return st ? st.items.map(x => x.name) : [];
    },
    isSorted(st) {
      if (!st || st.items.length <= 1) return true;
      for (let i = 1; i < st.items.length; i++) {
        if (st.items[i - 1].name.localeCompare(st.items[i].name) > 0) return false;
      }
      return true;
    }
  };

  const SWAP_SPEED_SCALE = 0.38;
  const UNINITIALIZED = core.UNINITIALIZED;

  const Ref = Object.freeze({
    ptr: key => ({ kind: 'ptr', key }),
    struct: key => ({ kind: 'struct', key }),
    prev: key => ({ kind: 'prev', key }),
    next: key => ({ kind: 'next', key }),
    element: key => ({ kind: 'element', key }),
    pnode: () => ({ kind: 'pnode' }),
    iterator: () => ({ kind: 'iterator' })
  });

  /**
   * Doubly-linked C-style pointer trace recorder built directly on top of TraceRecorder.
   */
  class PointerTraceBuilder extends core.TraceRecorder {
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

      return core.createStepSnapshot(statsState, {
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

      core.emitFourPhaseAssignment(this, {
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

  function createPlayListTrace(initialState = EMPTY_PLAYLIST) {
    return new PointerTraceBuilder(initialState, st => ({
      items: [...st.items],
      playingId: st.playingId
    }));
  }

  class PlayListModel {
    constructor(initialState = EMPTY_PLAYLIST) {
      this.state = initialState;
    }

    insertFront(name, trace) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const newItem = new SongNode(name);
      const id = newItem.id;
      const oldFirst = oldItems[0]?.id ?? null;

      trace.visual('Visualization only: current state before PlayList_insertAtFront begins.', { statsState: oldState });

      if (oldItems.length) {
        trace.shiftSlots(oldItems, { shift: 1 });
        trace.visual('Visualization only: existing nodes move right to make room for the new first node.', {
          pause: true
        });
      }

      trace.allocNode(id, 0, true);
      trace.declarePtr('p_node', id, { kind: 'nodeTopLeft', nodeId: id });
      trace.step('malloc reserves the new node; p_next and p_previous are uninitialized.', { flashNode: id });

      trace.setNodeName(id, name, 'The song name is copied into p_node->songName.');

      trace.assign({
        source: Ref.struct('first'),
        target: Ref.next(id),
        value: oldFirst,
        phase1:
          oldFirst != null
            ? 'p_first is going to be used to initialize p_node->p_next.'
            : 'p_first (NULL) is going to be used to initialize p_node->p_next.',
        phase2: 'p_node->p_next is selected to be updated.',
        phase3:
          oldFirst != null ? 'p_node->p_next now points to the former first node.' : 'p_node->p_next now stores NULL.'
      });

      trace.assign({
        source: [],
        target: Ref.prev(id),
        value: null,
        phase1: 'NULL will be stored in p_node->p_previous.',
        phase2: 'p_node->p_previous is selected to be updated.',
        phase3: 'p_node->p_previous now stores NULL.'
      });

      if (oldFirst != null) {
        trace.assign({
          source: Ref.ptr('p_node'),
          target: Ref.prev(oldFirst),
          value: id,
          phase1: 'p_node is going to be used to update p_first->p_previous.',
          phase2: 'p_first->p_previous is selected to be updated.',
          phase3: 'p_first->p_previous now points to p_node.'
        });
      }

      const nextItems = [newItem, ...oldItems];
      const nextStateBeforePlay = new PlayListState(nextItems, trace.playing);

      trace.assign({
        source: Ref.ptr('p_node'),
        target: Ref.struct('first'),
        value: id,
        statsState: nextStateBeforePlay,
        phase1: 'p_node is going to be used to update p_first.',
        phase2: 'p_first is selected to be updated.',
        phase3: 'p_first now points to the new node.'
      });

      trace.dropNode(id);

      if (oldFirst == null) {
        const finalState = new PlayListState(nextItems, id);
        trace.assign({
          source: Ref.ptr('p_node'),
          target: Ref.struct('playing'),
          value: id,
          statsState: finalState,
          phase1: 'The list was empty; p_node is going to be used to update p_playing.',
          phase2: 'p_playing is selected to be updated.',
          phase3: 'p_playing now points to the new node.'
        });
      }

      trace.scopeExit(['p_node'], 'PlayList_insertAtFront returns; local p_node goes out of scope.');
      trace.visual('Visualization only: completed playlist.');

      this.state = new PlayListState(nextItems, trace.playing);
    }

    insertEnd(name, trace) {
      const UNINITIALIZED = core.UNINITIALIZED;
      const oldState = this.state;
      const oldItems = oldState.items;
      const newItem = new SongNode(name);
      const id = newItem.id;
      const first = oldItems[0]?.id ?? null;

      trace.visual('Visualization only: current state before PlayList_insertAtEnd begins.', { statsState: oldState });

      trace.declarePtr('p_current', UNINITIALIZED, { kind: 'initialRight' });
      trace.declarePtr('p_previous', null, { kind: 'initialLeft' });
      trace.step('Function-local pointers p_previous (NULL) and p_current (uninitialized) are created.');

      let cur = first;
      let prev = null;
      trace.assign({
        source: Ref.struct('first'),
        target: Ref.ptr('p_current'),
        value: cur,
        keepAnchor: true,
        phase1:
          first != null
            ? 'p_first is going to be used to initialize p_current.'
            : 'p_first (NULL) is going to be used to initialize p_current.',
        phase2: 'p_current is selected to be updated.',
        phase3: first != null ? 'p_current now points to the first node.' : 'p_current stores NULL (the list is empty).'
      });

      for (let i = 0; i < oldItems.length; i++) {
        const oldCurrent = cur;
        const next = oldItems[i + 1]?.id ?? null;

        trace.assign({
          source: Ref.ptr('p_current'),
          target: Ref.ptr('p_previous'),
          value: oldCurrent,
          keepAnchor: true,
          phase1: 'p_current is going to be used to advance p_previous.',
          phase2: 'p_previous is selected to be updated.',
          phase3: 'p_previous now points to the current node.'
        });
        prev = oldCurrent;

        trace.assign({
          accessPtr: Ref.ptr('p_current'),
          source: Ref.next(oldCurrent),
          target: Ref.ptr('p_current'),
          value: next,
          keepAnchor: true,
          phase1:
            next != null
              ? 'p_current->p_next is going to be used to advance p_current.'
              : 'p_current->p_next (NULL) is going to be used to advance p_current.',
          phase2: 'p_current is selected to be updated.',
          phase3:
            next != null ? 'p_current now points to the next node.' : 'p_current now stores NULL at the end of the list.'
        });
        cur = next;

        trace.setPtrAnchor('p_current', { kind: 'align' });
        trace.setPtrAnchor('p_previous', { kind: 'align' });
        trace.visual('Visualization only: traversal pointers align for the next step.', { pause: true });
      }

      if (cur == null && oldItems.length > 0) {
        trace.setPtrAnchor('p_current', { kind: 'keep' });
      }

      trace.allocNode(id, oldItems.length, true);
      trace.declarePtr('p_node', id, { kind: 'nodeTopLeft', nodeId: id });
      trace.step('malloc reserves the new node; p_next and p_previous are uninitialized.', { flashNode: id });

      trace.setNodeName(id, name, 'The song name is copied into p_node->songName.');

      trace.assign({
        source: [],
        target: Ref.next(id),
        value: null,
        phase1: 'NULL will be stored in p_node->p_next.',
        phase2: 'p_node->p_next is selected to be updated.',
        phase3: 'p_node->p_next now stores NULL.'
      });

      trace.assign({
        source: Ref.ptr('p_previous'),
        target: Ref.prev(id),
        value: prev,
        phase1:
          prev != null
            ? 'p_previous is going to be used to initialize p_node->p_previous.'
            : 'p_previous (NULL) is going to be used to initialize p_node->p_previous.',
        phase2: 'p_node->p_previous is selected to be updated.',
        phase3: prev != null ? 'p_node->p_previous now points to the previous last node.' : 'p_node->p_previous now stores NULL.'
      });

      const nextItems = [...oldItems, newItem];
      const stateAfterLink = new PlayListState(nextItems, trace.playing);

      if (prev == null) {
        trace.assign({
          source: Ref.ptr('p_node'),
          target: Ref.struct('first'),
          value: id,
          statsState: stateAfterLink,
          phase1: 'The list is empty; p_node is going to be used to update p_first.',
          phase2: 'p_first is selected to be updated.',
          phase3: 'p_first now points to the new node.'
        });
      } else {
        trace.assign({
          source: Ref.ptr('p_node'),
          target: Ref.next(prev),
          value: id,
          statsState: stateAfterLink,
          phase1: 'p_node is going to be used to update p_previous->p_next.',
          phase2: 'p_previous->p_next is selected to be updated.',
          phase3: 'p_previous->p_next now points to p_node.'
        });
      }

      trace.dropNode(id);
      trace.step('p_playList->p_playing is tested for NULL.', { redStruct: ['playing'] });

      if (trace.playing == null) {
        const finalState = new PlayListState(nextItems, trace.first);
        trace.assign({
          source: Ref.struct('first'),
          target: Ref.struct('playing'),
          value: trace.first,
          statsState: finalState,
          phase1: 'p_first is going to be used to initialize p_playing.',
          phase2: 'p_playing is selected to be updated.',
          phase3: 'p_playing now points to the first node.'
        });
      }

      trace.scopeExit(['p_current', 'p_previous', 'p_node'], 'PlayList_insertAtEnd returns; local pointers go out of scope.');
      trace.visual('Visualization only: completed playlist.');

      this.state = new PlayListState(nextItems, trace.playing);
    }

    insertOrder(name, trace) {
      const UNINITIALIZED = core.UNINITIALIZED;
      const oldState = this.state;
      const oldItems = oldState.items;
      const newItem = new SongNode(name);
      const id = newItem.id;
      const initialFirst = oldItems[0]?.id ?? null;

      trace.visual('Visualization only: current state before PlayList_insertInOrder begins.', { statsState: oldState });

      trace.declarePtr('p_current', UNINITIALIZED, { kind: 'initialRight' });
      trace.declarePtr('p_previous', null, { kind: 'initialLeft' });
      trace.step('Function-local pointers p_previous (NULL) and p_current (uninitialized) are created.');

      let cur = initialFirst;
      let prev = null;
      let pos = 0;

      trace.assign({
        source: Ref.struct('first'),
        target: Ref.ptr('p_current'),
        value: cur,
        keepAnchor: true,
        phase1:
          initialFirst != null
            ? 'p_first is going to be used to initialize p_current.'
            : 'p_first (NULL) is going to be used to initialize p_current.',
        phase2: 'p_current is selected to be updated.',
        phase3:
          initialFirst != null ? 'p_current now points to the first node.' : 'p_current stores NULL (the list is empty).'
      });

      while (pos < oldItems.length && name.localeCompare(oldItems[pos].name) > 0) {
        const oldCurrent = cur;
        const next = oldItems[pos + 1]?.id ?? null;

        trace.step(`"${name}" > "${oldItems[pos].name}", so the ordered search advances`, { flashNameBox: oldCurrent });

        trace.assign({
          source: Ref.ptr('p_current'),
          target: Ref.ptr('p_previous'),
          value: oldCurrent,
          keepAnchor: true,
          phase1: 'p_current is going to be used to advance p_previous.',
          phase2: 'p_previous is selected to be updated.',
          phase3: 'p_previous now points to the current node.'
        });
        prev = oldCurrent;

        trace.assign({
          accessPtr: Ref.ptr('p_current'),
          source: Ref.next(oldCurrent),
          target: Ref.ptr('p_current'),
          value: next,
          keepAnchor: true,
          phase1:
            next != null
              ? 'p_current->p_next is going to be used to advance p_current.'
              : 'p_current->p_next (NULL) is going to be used to advance p_current.',
          phase2: 'p_current is selected to be updated.',
          phase3:
            next != null ? 'p_current now points to the next node.' : 'p_current now stores NULL at the end of the list.'
        });
        cur = next;

        trace.setPtrAnchor('p_current', { kind: 'align' });
        trace.setPtrAnchor('p_previous', { kind: 'align' });
        trace.visual('Visualization only: traversal pointers align for the next comparison.', { pause: true });
        pos++;
      }

      if (cur != null) {
        trace.step(`Found position before "${oldItems[pos].name}"`, { flashNameBox: cur });
      } else if (oldItems.length > 0) {
        trace.step('p_current is NULL; the new song belongs at the end of the list.', { redPtrs: ['p_current'] });
      }

      const curAnchor = cur == null ? { kind: 'keep' } : { kind: 'align' };
      const prevAnchor = prev == null ? { kind: 'keep' } : { kind: 'align' };
      trace.shiftSlots(oldItems, { gapAt: pos });
      trace.setPtrAnchor('p_current', curAnchor);
      trace.setPtrAnchor('p_previous', prevAnchor);

      if (pos < oldItems.length) {
        trace.visual('Visualization only: nodes move right to open the ordered insertion gap.', { pause: true });
      }

      trace.allocNode(id, pos, true);
      trace.declarePtr('p_node', id, { kind: 'nodeTopLeft', nodeId: id });
      trace.step('malloc reserves the new node; p_next and p_previous are uninitialized.', { flashNode: id });

      trace.setNodeName(id, name, 'The song name is copied into p_node->songName.');

      trace.assign({
        source: Ref.ptr('p_current'),
        target: Ref.next(id),
        value: cur,
        phase1:
          cur != null
            ? 'p_current is going to be used to initialize p_node->p_next.'
            : 'p_current (NULL) is going to be used to initialize p_node->p_next.',
        phase2: 'p_node->p_next is selected to be updated.',
        phase3: cur != null ? 'p_node->p_next now points to p_current.' : 'p_node->p_next now stores NULL.'
      });

      trace.assign({
        source: Ref.ptr('p_previous'),
        target: Ref.prev(id),
        value: prev,
        phase1:
          prev != null
            ? 'p_previous is going to be used to initialize p_node->p_previous.'
            : 'p_previous (NULL) is going to be used to initialize p_node->p_previous.',
        phase2: 'p_node->p_previous is selected to be updated.',
        phase3: prev != null ? 'p_node->p_previous now points to p_previous.' : 'p_node->p_previous now stores NULL.'
      });

      const nextItems = [...oldItems];
      nextItems.splice(pos, 0, newItem);
      const stateAfterLink = new PlayListState(nextItems, trace.playing);

      if (prev == null) {
        trace.assign({
          source: Ref.ptr('p_node'),
          target: Ref.struct('first'),
          value: id,
          statsState: stateAfterLink,
          phase1: 'p_node is going to be used to update p_first.',
          phase2: 'p_first is selected to be updated.',
          phase3: 'p_first now points to p_node.'
        });
      } else {
        trace.assign({
          source: Ref.ptr('p_node'),
          target: Ref.next(prev),
          value: id,
          statsState: stateAfterLink,
          phase1: 'p_node is going to be used to update p_previous->p_next.',
          phase2: 'p_previous->p_next is selected to be updated.',
          phase3: 'p_previous->p_next now points to p_node.'
        });
      }

      if (cur != null) {
        trace.assign({
          source: Ref.ptr('p_node'),
          target: Ref.prev(cur),
          value: id,
          phase1: 'p_node is going to be used to update p_current->p_previous.',
          phase2: 'p_current->p_previous is selected to be updated.',
          phase3: 'p_current->p_previous now points to p_node.'
        });
      }

      trace.dropNode(id);

      if (trace.playing == null) {
        const finalState = new PlayListState(nextItems, trace.first);
        trace.assign({
          source: Ref.struct('first'),
          target: Ref.struct('playing'),
          value: trace.first,
          statsState: finalState,
          phase1: 'p_first is going to be used to initialize p_playing.',
          phase2: 'p_playing is selected to be updated.',
          phase3: 'p_playing now points to the first node.'
        });
      }

      trace.compact(nextItems);
      trace.setPtrAnchor('p_current', curAnchor);
      trace.setPtrAnchor('p_previous', prevAnchor);
      trace.scopeExit(['p_current', 'p_previous', 'p_node'], 'PlayList_insertInOrder returns; local pointers go out of scope.');
      trace.visual('Visualization only: completed ordered insertion.');

      this.state = new PlayListState(nextItems, trace.playing);
    }

    insertRelative(newSong, targetSong, after, trace) {
      const UNINITIALIZED = core.UNINITIALIZED;
      const oldState = this.state;
      const oldItems = oldState.items;
      const newItem = new SongNode(newSong);
      const id = newItem.id;
      const first = oldItems[0]?.id ?? null;
      const opName = after ? 'PlayList_insertAfter' : 'PlayList_insertBefore';

      trace.visual(`Visualization only: current state before ${opName} begins.`, { statsState: oldState });

      trace.declarePtr('p_target', UNINITIALIZED, { kind: 'initialRight' });
      trace.step('Function-local pointer p_target is created (uninitialized).');

      let target = first;
      let pos = 0;

      trace.assign({
        source: Ref.struct('first'),
        target: Ref.ptr('p_target'),
        value: target,
        keepAnchor: true,
        phase1:
          first != null
            ? 'p_first is going to be used to initialize p_target.'
            : 'p_first (NULL) is going to be used to initialize p_target.',
        phase2: 'p_target is selected to be updated.',
        phase3: first != null ? 'p_target now points to the first node.' : 'p_target stores NULL (the list is empty).'
      });

      while (target != null && oldItems[pos].name !== targetSong) {
        const oldTarget = target;
        const next = oldItems[pos + 1]?.id ?? null;

        trace.step(`"${oldItems[pos].name}" != "${targetSong}"; continuing search`, { flashNameBox: oldTarget });

        trace.assign({
          source: Ref.next(oldTarget),
          target: Ref.ptr('p_target'),
          value: next,
          keepAnchor: true,
          phase1:
            next != null
              ? 'p_target->p_next is going to be used to advance p_target.'
              : 'p_target->p_next (NULL) is going to be used to advance p_target.',
          phase2: 'p_target is selected to be updated.',
          phase3:
            next != null ? 'p_target now points to the next node.' : 'p_target now stores NULL at the end of the list.'
        });
        target = next;

        trace.setPtrAnchor('p_target', { kind: 'align' });
        trace.visual('Visualization only: p_target aligns with its target.', { pause: true });
        pos++;
      }

      if (target == null) {
        trace.step(`p_target is NULL; "${targetSong}" was not found (returns false).`, { redPtrs: ['p_target'] });
        trace.scopeExit(['p_target'], 'p_target goes out of scope.');
        return false;
      }

      trace.step(`Target song "${targetSong}" has been found!`, { flashNameBox: target });

      const targetIndex = oldItems.findIndex(x => x.id === target);
      const targetNodeBefore = trace.nodes.find(n => n.id === target);
      const previous = after ? target : targetNodeBefore.prev;
      const next = after ? targetNodeBefore.next : target;

      if (after) {
        trace.declarePtr('p_after', UNINITIALIZED, { kind: 'offsetFrom', ptr: 'p_target', dx: 105 });
        trace.step('Function-local pointer p_after is created (uninitialized).');

        trace.assign({
          source: Ref.next(target),
          target: Ref.ptr('p_after'),
          value: next,
          keepAnchor: true,
          phase1:
            next != null
              ? 'p_target->p_next is going to be used to initialize p_after.'
              : 'p_target->p_next (NULL) is going to be used to initialize p_after.',
          phase2: 'p_after is selected to be updated.',
          phase3:
            next != null ? 'p_after now points to the node after p_target.' : 'p_after stores NULL (p_target is the last node).'
        });
      } else {
        trace.declarePtr('p_before', UNINITIALIZED, { kind: 'offsetFrom', ptr: 'p_target', dx: -105 });
        trace.step('Function-local pointer p_before is created (uninitialized).');

        trace.assign({
          source: Ref.prev(target),
          target: Ref.ptr('p_before'),
          value: previous,
          keepAnchor: true,
          phase1:
            previous != null
              ? 'p_target->p_previous is going to be used to initialize p_before.'
              : 'p_target->p_previous (NULL) is going to be used to initialize p_before.',
          phase2: 'p_before is selected to be updated.',
          phase3:
            previous != null
              ? 'p_before now points to the node before p_target.'
              : 'p_before stores NULL (p_target is the first node).'
        });
      }

      const insertPos = after ? targetIndex + 1 : targetIndex;
      trace.shiftSlots(oldItems, { gapAt: insertPos });
      trace.setPtrAnchor('p_target', { kind: 'align' });
      if (after) {
        trace.setPtrAnchor('p_after', next == null ? { kind: 'afterNode', nodeId: target, dx: 28 } : { kind: 'align' });
      } else {
        trace.setPtrAnchor('p_before', previous == null ? { kind: 'initialOffset', dx: -138 } : { kind: 'align' });
      }

      trace.visual('Visualization only: nodes move right to open the insertion gap.', { pause: true });

      trace.allocNode(id, insertPos, true);
      trace.declarePtr('p_node', id, { kind: 'nodeTopLeft', nodeId: id });
      trace.step('malloc reserves the new node; p_next and p_previous are uninitialized.', { flashNode: id });

      trace.setNodeName(id, newSong, 'The song name is copied into p_node->songName.');

      const prevSrc = after ? Ref.ptr('p_target') : Ref.ptr('p_before');
      const prevSrcName = after ? 'p_target' : 'p_before';
      trace.assign({
        source: prevSrc,
        target: Ref.prev(id),
        value: previous,
        phase1:
          previous != null
            ? `${prevSrcName} is going to be used to initialize p_node->p_previous.`
            : `${prevSrcName} (NULL) is going to be used to initialize p_node->p_previous.`,
        phase2: 'p_node->p_previous is selected to be updated.',
        phase3: previous != null ? `p_node->p_previous now points to ${prevSrcName}.` : 'p_node->p_previous now stores NULL.'
      });

      const nextSrc = after ? Ref.ptr('p_after') : Ref.ptr('p_target');
      const nextSrcName = after ? 'p_after' : 'p_target';
      trace.assign({
        source: nextSrc,
        target: Ref.next(id),
        value: next,
        phase1:
          next != null
            ? `${nextSrcName} is going to be used to initialize p_node->p_next.`
            : `${nextSrcName} (NULL) is going to be used to initialize p_node->p_next.`,
        phase2: 'p_node->p_next is selected to be updated.',
        phase3: next != null ? `p_node->p_next now points to ${nextSrcName}.` : 'p_node->p_next now stores NULL.'
      });

      const nextItems = [...oldItems];
      nextItems.splice(insertPos, 0, newItem);
      const nextState = new PlayListState(nextItems, trace.playing);

      if (after) {
        if (next != null) {
          trace.assign({
            accessPtr: Ref.ptr('p_after'),
            source: Ref.ptr('p_node'),
            target: Ref.prev(next),
            value: id,
            phase1: 'p_node is going to be used to update p_after->p_previous.',
            phase2: 'p_after->p_previous is selected to be updated.',
            phase3: 'p_after->p_previous now points to p_node.'
          });
        }

        trace.assign({
          source: Ref.ptr('p_node'),
          target: Ref.next(target),
          value: id,
          statsState: nextState,
          phase1: 'p_node is going to be used to update p_target->p_next.',
          phase2: 'p_target->p_next is selected to be updated.',
          phase3: 'p_target->p_next now points to p_node.'
        });
      } else {
        if (previous == null) {
          trace.assign({
            source: Ref.ptr('p_node'),
            target: Ref.struct('first'),
            value: id,
            statsState: nextState,
            phase1: 'p_before is NULL; p_node is going to be used to update p_first.',
            phase2: 'p_first is selected to be updated.',
            phase3: 'p_first now points to p_node.'
          });
        } else {
          trace.assign({
            accessPtr: Ref.ptr('p_before'),
            source: Ref.ptr('p_node'),
            target: Ref.next(previous),
            value: id,
            statsState: nextState,
            phase1: 'p_node is going to be used to update p_before->p_next.',
            phase2: 'p_before->p_next is selected to be updated.',
            phase3: 'p_before->p_next now points to p_node.'
          });
        }

        trace.assign({
          source: Ref.ptr('p_node'),
          target: Ref.prev(target),
          value: id,
          statsState: nextState,
          phase1: 'p_node is going to be used to update p_target->p_previous.',
          phase2: 'p_target->p_previous is selected to be updated.',
          phase3: 'p_target->p_previous now points to p_node.'
        });
      }

      trace.dropNode(id);

      const scopeNames = after ? ['p_target', 'p_after', 'p_node'] : ['p_target', 'p_before', 'p_node'];
      trace.scopeExit(scopeNames, `${opName} returns true; ${scopeNames.join(', ')} go out of scope.`);
      trace.visual('Visualization only: completed playlist.');

      this.state = nextState;
      return true;
    }

    deleteFront(trace) {
      const UNINITIALIZED = core.UNINITIALIZED;
      const oldState = this.state;
      const oldItems = oldState.items;
      if (oldItems.length === 0) {
        trace.step('The playlist is empty.');
        return null;
      }

      const id = oldItems[0].id;
      const removedName = oldItems[0].name;
      const after = oldItems[1]?.id ?? null;

      trace.visual('Visualization only: current state before PlayList_deleteFromFront begins.', { statsState: oldState });

      trace.declarePtr('p_toDelete', UNINITIALIZED, { kind: 'initialRight' });
      trace.step('Function-local pointer p_toDelete is created (uninitialized).');

      trace.assign({
        source: Ref.struct('first'),
        target: Ref.ptr('p_toDelete'),
        value: id,
        keepAnchor: true,
        phase1: 'p_first is going to be used to initialize p_toDelete.',
        phase2: 'p_toDelete is selected to be updated.',
        phase3: 'p_toDelete now points to the first node.'
      });

      trace.assign({
        source: Ref.next(id),
        target: Ref.struct('first'),
        value: after,
        afterExtra: { firstBypass: after != null },
        phase1:
          after != null
            ? 'p_toDelete->p_next is going to be used to update p_first.'
            : 'p_toDelete->p_next (NULL) is going to be used to update p_first.',
        phase2: 'p_first is selected to be updated.',
        phase3:
          after != null ? 'p_first now bypasses the deleted node and points to the next node.' : 'p_first now stores NULL.'
      });

      if (after != null) {
        trace.assign({
          accessPtr: Ref.struct('first'),
          source: [],
          target: Ref.prev(after),
          value: null,
          beforeExtra: { firstBypass: true },
          afterExtra: { firstBypass: true },
          phase1: 'NULL will be stored in p_first->p_previous.',
          phase2: 'p_first->p_previous is selected to be updated.',
          phase3: 'p_first->p_previous now stores NULL.'
        });
      }

      trace.step('p_playing and p_toDelete are compared.', {
        redStruct: ['playing'],
        redPtrs: ['p_toDelete'],
        firstBypass: after != null
      });

      if (trace.playing === id) {
        trace.assign({
          source: Ref.struct('first'),
          target: Ref.struct('playing'),
          value: trace.first,
          beforeExtra: { firstBypass: after != null },
          afterExtra: { firstBypass: after != null },
          phase1:
            trace.first != null
              ? 'p_first is going to be used to update p_playing.'
              : 'p_first (NULL) is going to be used to update p_playing.',
          phase2: 'p_playing is selected to be updated.',
          phase3: trace.first != null ? 'p_playing now points to the new first node.' : 'p_playing now stores NULL.'
        });
      }

      trace.step('The node addressed by p_toDelete is freed.', {
        crossNode: id,
        firstBypass: after != null
      });

      trace.ghostIds = [id];
      trace.nodes = trace.nodes.filter(n => n.id !== id);
      trace.visual('Visualization only: the freed node disappears; p_toDelete is dangling.', {
        pause: true
      });

      const nextItems = oldItems.slice(1);
      const nextState = new PlayListState(nextItems, trace.playing);
      trace.compact(nextItems);
      trace.scopeExit(['p_toDelete'], 'p_toDelete goes out of scope.', { statsState: nextState });

      trace.ghostIds = [];
      trace.visual('Visualization only: completed playlist.');

      this.state = nextState;
      return removedName;
    }

    deleteSong(songName, trace) {
      const UNINITIALIZED = core.UNINITIALIZED;
      const oldState = this.state;
      const oldItems = oldState.items;
      const first0 = oldItems[0]?.id ?? null;

      trace.visual('Visualization only: current state before PlayList_deleteSong begins.', { statsState: oldState });

      trace.declarePtr('p_toDelete', UNINITIALIZED, { kind: 'initialRight' });
      trace.step('Function-local pointer p_toDelete is created (uninitialized).');

      let pos = 0;
      let id = first0;

      trace.assign({
        source: Ref.struct('first'),
        target: Ref.ptr('p_toDelete'),
        value: id,
        keepAnchor: true,
        phase1:
          first0 != null
            ? 'p_first is going to be used to initialize p_toDelete.'
            : 'p_first (NULL) is going to be used to initialize p_toDelete.',
        phase2: 'p_toDelete is selected to be updated.',
        phase3: first0 != null ? 'p_toDelete now points to the first node.' : 'p_toDelete stores NULL (the list is empty).'
      });

      while (id != null && oldItems[pos].name !== songName) {
        const next = oldItems[pos + 1]?.id ?? null;

        trace.step(`"${oldItems[pos].name}" != "${songName}"; continuing search`, { flashNameBox: id });

        trace.assign({
          source: Ref.next(id),
          target: Ref.ptr('p_toDelete'),
          value: next,
          keepAnchor: true,
          phase1:
            next != null
              ? 'p_toDelete->p_next is going to be used to advance p_toDelete.'
              : 'p_toDelete->p_next (NULL) is going to be used to advance p_toDelete.',
          phase2: 'p_toDelete is selected to be updated.',
          phase3:
            next != null ? 'p_toDelete now points to the next node.' : 'p_toDelete now stores NULL at the end of the list.'
        });
        id = next;

        trace.setPtrAnchor('p_toDelete', { kind: 'align' });
        trace.visual('Visualization only: p_toDelete aligns with its target.', { pause: true });
        pos++;
      }

      if (id == null) {
        trace.step(`p_toDelete is NULL; "${songName}" not found (returns false).`, { redPtrs: ['p_toDelete'] });
        trace.scopeExit(['p_toDelete'], 'p_toDelete goes out of scope.');
        return false;
      }

      trace.step(`Song "${songName}" has been found!`, { flashNameBox: id });

      const before = oldItems[pos - 1]?.id ?? null;
      const after = oldItems[pos + 1]?.id ?? null;
      const pbInitAnchor = { kind: 'offsetFrom', ptr: 'p_toDelete', dx: -155 };
      const paInitAnchor = { kind: 'offsetFrom', ptr: 'p_toDelete', dx: 155 };

      trace.declarePtr('p_before', UNINITIALIZED, pbInitAnchor);
      trace.declarePtr('p_after', UNINITIALIZED, paInitAnchor);
      trace.step('Function-local pointers p_before and p_after are created (uninitialized).');

      trace.assign({
        source: Ref.prev(id),
        target: Ref.ptr('p_before'),
        value: before,
        keepAnchor: true,
        phase1:
          before != null
            ? 'p_toDelete->p_previous is going to be used to initialize p_before.'
            : 'p_toDelete->p_previous (NULL) is going to be used to initialize p_before.',
        phase2: 'p_before is selected to be updated.',
        phase3: before != null ? 'p_before now points to the preceding node.' : 'p_before stores NULL.'
      });

      trace.assign({
        source: Ref.next(id),
        target: Ref.ptr('p_after'),
        value: after,
        keepAnchor: true,
        phase1:
          after != null
            ? 'p_toDelete->p_next is going to be used to initialize p_after.'
            : 'p_toDelete->p_next (NULL) is going to be used to initialize p_after.',
        phase2: 'p_after is selected to be updated.',
        phase3: after != null ? 'p_after now points to the following node.' : 'p_after stores NULL.'
      });

      const pbAnchor = before == null ? pbInitAnchor : { kind: 'align' };
      const paAnchor = after == null ? paInitAnchor : { kind: 'align' };
      trace.setPtrAnchor('p_before', pbAnchor);
      trace.setPtrAnchor('p_after', paAnchor);

      if (before != null || after != null) {
        trace.visual('Visualization only: p_before and p_after align with their target nodes.', { pause: true });
      }

      if (before == null) {
        trace.assign({
          source: Ref.ptr('p_after'),
          target: Ref.struct('first'),
          value: after,
          beforeExtra: { deletingNodeId: id },
          afterExtra: { deletingNodeId: id, firstBypass: after != null },
          phase1:
            after != null
              ? 'p_after is going to be used to update p_first.'
              : 'p_after (NULL) is going to be used to update p_first.',
          phase2: 'p_first is selected to be updated.',
          phase3: after != null ? 'p_first now bypasses p_toDelete and points to p_after.' : 'p_first now stores NULL.'
        });
      } else {
        trace.assign({
          source: Ref.ptr('p_after'),
          target: Ref.next(before),
          value: after,
          beforeExtra: { deletingNodeId: id },
          afterExtra: { deletingNodeId: id },
          phase1:
            after != null
              ? 'p_after is going to be used to update p_before->p_next.'
              : 'p_after (NULL) is going to be used to update p_before->p_next.',
          phase2: 'p_before->p_next is selected to be updated.',
          phase3: after != null ? 'p_before->p_next now bypasses p_toDelete.' : 'p_before->p_next now stores NULL.'
        });
      }

      if (after != null) {
        trace.assign({
          source: Ref.ptr('p_before'),
          target: Ref.prev(after),
          value: before,
          beforeExtra: { deletingNodeId: id, firstBypass: before == null && after != null },
          afterExtra: { deletingNodeId: id, firstBypass: before == null && after != null },
          phase1:
            before != null
              ? 'p_before is going to be used to update p_after->p_previous.'
              : 'p_before (NULL) is going to be used to update p_after->p_previous.',
          phase2: 'p_after->p_previous is selected to be updated.',
          phase3: before != null ? 'p_after->p_previous now bypasses p_toDelete.' : 'p_after->p_previous now stores NULL.'
        });
      }

      trace.step('p_playing and p_toDelete are compared.', {
        deletingNodeId: id,
        firstBypass: before == null && after != null,
        redStruct: ['playing'],
        redPtrs: ['p_toDelete']
      });

      if (trace.playing === id) {
        trace.assign({
          source: Ref.struct('first'),
          target: Ref.struct('playing'),
          value: trace.first,
          beforeExtra: { deletingNodeId: id, firstBypass: before == null && after != null },
          afterExtra: { deletingNodeId: id, firstBypass: before == null && after != null },
          phase1:
            trace.first != null
              ? 'p_first is going to be used to update p_playing.'
              : 'p_first (NULL) is going to be used to update p_playing.',
          phase2: 'p_playing is selected to be updated.',
          phase3: trace.first != null ? 'p_playing now points to p_first.' : 'p_playing now stores NULL.'
        });
      }

      trace.step('The node addressed by p_toDelete is freed.', {
        deletingNodeId: id,
        firstBypass: before == null && after != null,
        crossNode: id
      });

      trace.ghostIds = [id];
      trace.nodes = trace.nodes.filter(n => n.id !== id);
      trace.visual('Visualization only: the freed node disappears and links straighten.', {
        pause: true
      });

      const nextItems = oldItems.filter((_, i) => i !== pos);
      const nextState = new PlayListState(nextItems, trace.playing);
      trace.compact(nextItems);
      trace.setPtrAnchor('p_toDelete', { kind: 'keep' });
      trace.setPtrAnchor('p_before', pbAnchor);
      trace.setPtrAnchor('p_after', { kind: 'keep' });

      trace.scopeExit(['p_toDelete', 'p_before', 'p_after'], 'PlayList_deleteSong returns true; local pointers go out of scope.', {
        statsState: nextState
      });

      trace.ghostIds = [];
      trace.visual('Visualization only: completed playlist.');

      this.state = nextState;
      return true;
    }

    movePlaying(d, trace) {
      const st = this.state;
      if (st.playingId == null) {
        trace.step('p_playing is NULL; no song is currently playing.', {
          redStruct: ['playing'],
          statsState: st
        });
        trace.visual('Visualization only: pointer highlight restored.', { keepStatus: true });
        return false;
      }

      const i = st.items.findIndex(x => x.id === st.playingId);
      const j = i + d;
      const dirRef = d > 0 ? Ref.next(st.playingId) : Ref.prev(st.playingId);
      const fieldName = d > 0 ? 'p_next' : 'p_prev';

      trace.visual('Visualization only: current playlist state.', { statsState: st });

      if (j >= 0 && j < st.items.length) {
        const targetId = st.items[j].id;
        const nextState = new PlayListState([...st.items], targetId);

        trace.assign({
          accessPtr: Ref.struct('playing'),
          source: dirRef,
          target: Ref.struct('playing'),
          value: targetId,
          statsState: nextState,
          phase1: `p_playing->${fieldName} is going to be used to update p_playing.`,
          phase2: 'p_playing is selected to be updated.',
          phase3: `p_playing now points to "${st.items[j].name}".`
        });

        this.state = nextState;
        return true;
      }

      trace.step(`p_playing->${fieldName} is NULL; there is no ${d > 0 ? 'next' : 'previous'} song.`, {
        redStruct: ['playing'],
        [d > 0 ? 'redNext' : 'redPrev']: [st.playingId]
      });
      trace.visual('Visualization only: pointer colors restored.', { keepStatus: true });
      return false;
    }

    playingSong(trace) {
      const st = this.state;
      if (st.playingId == null) {
        trace.visual('Visualization only: current playlist state.', { statsState: st });
        trace.step('p_playing is NULL, so PlayList_playingSong returns NULL.', {
          redStruct: ['playing'],
          statsState: st
        });
        trace.visual('Visualization only: pointer highlight restored.', { keepStatus: true });
        return null;
      }

      const song = st.items.find(x => x.id === st.playingId)?.name ?? null;
      trace.visual('Visualization only: current playlist state.', { statsState: st });
      trace.step(`p_playing points to the current song: "${song}"`, {
        redStruct: ['playing'],
        flashNameBox: st.playingId,
        statsState: st
      });
      trace.step(`Returned copy of song name: "${song}"`);
      trace.visual('Visualization only: playing song check complete.', { keepStatus: true });
      return song;
    }

    printList(trace) {
      const UNINITIALIZED = core.UNINITIALIZED;
      const st = this.state;
      const first = st.items[0]?.id ?? null;

      trace.visual('Visualization only: current playlist state before printing.', { statsState: st });

      trace.declarePtr('p_current', UNINITIALIZED, { kind: 'initialRight' });
      trace.step('Function-local pointer p_current is created (uninitialized).');

      trace.assign({
        source: Ref.struct('first'),
        target: Ref.ptr('p_current'),
        value: first,
        keepAnchor: true,
        phase1:
          first != null
            ? 'p_first is going to be used to initialize p_current.'
            : 'p_first (NULL) is going to be used to initialize p_current.',
        phase2: 'p_current is selected to be updated.',
        phase3: first != null ? 'p_current now points to the first node.' : 'p_current stores NULL (the playlist is empty).'
      });

      const out = [];
      for (let i = 0; i < st.items.length; i++) {
        const curId = st.items[i].id;
        const nextId = st.items[i + 1]?.id ?? null;
        trace.setPtrAnchor('p_current', { kind: 'align' });
        out.push(st.items[i].name);

        trace.step(`printf("${st.items[i].name}") — Output: [${out.join(', ')}]`, { flashNameBox: curId });

        trace.assign({
          source: Ref.next(curId),
          target: Ref.ptr('p_current'),
          value: nextId,
          keepAnchor: true,
          phase1:
            nextId != null
              ? 'p_current->p_next is going to be used to advance p_current.'
              : 'p_current->p_next (NULL) is going to be used to advance p_current.',
          phase2: 'p_current is selected to be updated.',
          phase3:
            nextId != null ? 'p_current now points to the next node.' : 'p_current now equals NULL at the end of the list.'
        });

        trace.setPtrAnchor('p_current', { kind: 'align' });
        if (nextId != null) {
          trace.visual('Visualization only: p_current aligns beside the next node.', { pause: true });
        }
      }

      trace.step(`Traversal complete. Output: ${out.length ? out.join(', ') : '(empty)'}`);
      trace.scopeExit(['p_current'], 'Local p_current pointer goes out of scope.');
      trace.visual('Visualization only: printing complete.');
    }

    sortList(trace) {
      const UNINITIALIZED = core.UNINITIALIZED;
      const oldState = this.state;
      const first = oldState.items[0]?.id ?? null;

      trace.visual('Visualization only: current state before PlayList_sort begins.', { statsState: oldState });

      if (first == null) {
        trace.step('p_first is NULL, so the sorting block is not entered.', { redStruct: ['first'] });
        return;
      }

      const names = oldState.items.map(x => x.name);
      const ids = oldState.items.map(x => x.id);
      let sorted = false;
      let pass = 0;

      trace.step('p_first is not NULL, so bubble sort begins.', { redStruct: ['first'] });

      let previousPassTarget = null;

      do {
        pass++;
        sorted = true;
        const startAnchor = pass === 1 ? { kind: 'initialRight' } : { kind: 'keep' };
        trace.declarePtr('p_current', pass === 1 ? UNINITIALIZED : previousPassTarget, startAnchor);

        trace.step(
          pass === 1
            ? `Pass ${pass}: sorted = true; local pointer p_current is created (uninitialized).`
            : `Pass ${pass}: sorted = true; initializing p_current from p_first`
        );

        trace.assign({
          source: Ref.struct('first'),
          target: Ref.ptr('p_current'),
          value: first,
          keepAnchor: true,
          phase1: 'p_first is going to be used to initialize p_current.',
          phase2: 'p_current is selected to be updated.',
          phase3: 'p_current now points to the first node.'
        });

        trace.setPtrAnchor('p_current', { kind: 'align' });
        trace.visual(
          pass === 1 ? 'Visualization only: p_current aligns at the first node.' : 'Visualization only: p_current returns to the first node.',
          { pause: true }
        );

        for (let i = 0; i < ids.length - 1; i++) {
          const nextId = ids[i + 1];

          trace.step(`Pass ${pass}: comparing "${names[i]}" and "${names[i + 1]}"`, {
            flashNameBoxes: [ids[i], nextId]
          });

          if (names[i].localeCompare(names[i + 1]) > 0) {
            const left = names[i];
            const right = names[i + 1];

            trace.step(`"${left}" > "${right}": swapping song names via temp`, {
              swapMove: { ids: [ids[i], nextId], a: left, b: right }
            });

            names[i] = right;
            names[i + 1] = left;
            sorted = false;
            trace.compact(names.map((nm, idx) => new SongNode(nm, ids[idx])));

            const midState = new PlayListState(
              names.map((nm, idx) => new SongNode(nm, ids[idx])),
              trace.playing
            );
            trace.step('Adjacent song names swapped; sorted = false', { statsState: midState });
          }

          trace.assign({
            source: Ref.next(ids[i]),
            target: Ref.ptr('p_current'),
            value: nextId,
            keepAnchor: true,
            phase1: 'p_current->p_next is going to be used to advance p_current.',
            phase2: 'p_current is selected to be updated.',
            phase3: 'p_current now points to the next node.'
          });

          trace.setPtrAnchor('p_current', { kind: 'align' });
          trace.visual('Visualization only: p_current aligns with the next node.', { pause: true });
        }

        previousPassTarget = ids.at(-1) ?? null;

        trace.step(
          sorted
            ? `Pass ${pass} finished with no swaps (sorted = true).`
            : `Pass ${pass} finished (sorted = false); starting another pass.`,
          { redPtrs: ['p_current'], redNext: previousPassTarget !== null ? [previousPassTarget] : [] }
        );

        if (sorted) {
          trace.scopeExit(['p_current'], 'p_current goes out of scope after the final pass.');
        }
      } while (!sorted);

      const finalItems = names.map((nm, idx) => new SongNode(nm, ids[idx]));
      const finalState = new PlayListState(finalItems, first);

      trace.assign({
        source: Ref.struct('first'),
        target: Ref.struct('playing'),
        value: first,
        statsState: finalState,
        phase1: 'p_first is going to be used to reset p_playing to the first song.',
        phase2: 'p_playing is selected to be updated.',
        phase3: 'p_playing now points to the first song.'
      });

      trace.visual('Visualization only: completed sorted playlist.', { statsState: finalState });

      this.state = finalState;
    }

    deleteAll(trace) {
      const UNINITIALIZED = core.UNINITIALIZED;
      const oldState = this.state;
      const oldItems = oldState.items;
      if (oldItems.length === 0) {
        trace.step('The playlist is already empty.', { statsState: oldState });
        return;
      }

      const originalFirst = oldItems[0].id;
      const originalPlaying = oldState.playingId;
      trace.ghostIds = oldItems.map(n => n.id);
      trace.firstAnchorId = originalFirst;
      trace.playingAnchorId = originalPlaying;

      trace.visual('Visualization only: current state before PlayList_deleteAll begins.', { statsState: oldState });

      trace.declarePtr('p_current', UNINITIALIZED, { kind: 'initialRight' });
      trace.declarePtr('p_toDelete', null, { kind: 'initialLeft' });
      trace.step('Function-local pointers p_current (uninitialized) and p_toDelete (NULL) are created.');

      let current = originalFirst;

      trace.assign({
        source: Ref.struct('first'),
        target: Ref.ptr('p_current'),
        value: current,
        keepAnchor: true,
        phase1: 'p_first is going to be used to initialize p_current.',
        phase2: 'p_current is selected to be updated.',
        phase3: 'p_current now points to the first node.'
      });

      for (let k = 0; k < oldItems.length; k++) {
        const id = oldItems[k].id;
        const next = oldItems[k + 1]?.id ?? null;

        trace.assign({
          source: Ref.ptr('p_current'),
          target: Ref.ptr('p_toDelete'),
          value: id,
          keepAnchor: true,
          phase1: 'p_current is going to be used to update p_toDelete.',
          phase2: 'p_toDelete is selected to be updated.',
          phase3: 'p_toDelete now points to the node to free.'
        });

        trace.assign({
          accessPtr: Ref.ptr('p_current'),
          source: Ref.next(id),
          target: Ref.ptr('p_current'),
          value: next,
          keepAnchor: true,
          phase1:
            next != null
              ? 'p_current->p_next is going to be used to advance p_current before freeing.'
              : 'p_current->p_next (NULL) is going to be used to advance p_current before freeing.',
          phase2: 'p_current is selected to be updated.',
          phase3: next != null ? 'p_current now points to the next node.' : 'p_current now stores NULL.'
        });
        current = next;

        trace.setPtrAnchor('p_current', { kind: 'align' });
        trace.setPtrAnchor('p_toDelete', { kind: 'align' });
        trace.visual('Visualization only: traversal pointers align for freeing.', { pause: true });

        trace.step('The node addressed by p_toDelete is freed.', { crossNode: id });

        trace.nodes = trace.nodes.filter(n => n.id !== id);
        if (id === originalFirst) trace.firstDangling = true;
        if (id === originalPlaying) trace.playingDangling = true;
        if (current == null) trace.setPtrAnchor('p_current', { kind: 'keep' });

        trace.visual('Visualization only: freed node disappears; pointers to it become dangling.', { pause: true });
      }

      trace.setPtrAnchor('p_current', { kind: 'keep' });
      trace.setPtrAnchor('p_toDelete', { kind: 'keep' });

      trace.assign({
        source: [],
        target: Ref.struct('first'),
        value: null,
        afterExtra: { firstDangling: false, firstAnchorId: null },
        phase1: 'All nodes have been freed; p_first is going to be cleared to NULL.',
        phase2: 'p_first is selected to be updated.',
        phase3: 'p_first now stores NULL.'
      });
      trace.firstDangling = false;
      trace.firstAnchorId = null;

      trace.assign({
        source: [],
        target: Ref.struct('playing'),
        value: null,
        afterExtra: { playingDangling: false, playingAnchorId: null },
        statsState: EMPTY_PLAYLIST,
        phase1: 'p_playing is going to be cleared to NULL.',
        phase2: 'p_playing is selected to be updated.',
        phase3: 'p_first and p_playing now store NULL.'
      });
      trace.playingDangling = false;
      trace.playingAnchorId = null;

      trace.scopeExit(['p_current', 'p_toDelete'], 'PlayList_deleteAll returns; p_current and p_toDelete go out of scope.');

      trace.ghostIds = [];
      trace.visual('Visualization only: the playlist is empty and no local pointers remain.', {
        statsState: EMPTY_PLAYLIST
      });

      this.state = EMPTY_PLAYLIST;
    }
  }

  playlist.SongNode = SongNode;
  playlist.PlayListState = PlayListState;
  playlist.EMPTY_PLAYLIST = EMPTY_PLAYLIST;
  playlist.ListUtils = ListUtils;
  playlist.createPlayListTrace = createPlayListTrace;
  playlist.PlayListModel = PlayListModel;
})(globalThis);
