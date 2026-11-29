import type { TraceSnapshot } from './types';

/**
 * Lightweight functional trace recorder ideal for immutable/persistent structures
 * (e.g. AVL Tree, Min-Heap, BST, Red-Black Tree).
 */
export class TraceRecorder<TState, TMeta extends Record<string, unknown> = Record<string, unknown>> {
  public readonly snapshots: TraceSnapshot<TState, TMeta>[] = [];

  constructor(initialState: TState, initialMeta: TMeta, initialText = '', pause = false) {
    this.snapshots.push({
      state: initialState,
      meta: initialMeta,
      text: initialText,
      pause,
      visualOnly: false,
      keepStatus: false
    });
  }

  emit(
    state: TState,
    options: {
      meta?: TMeta;
      text?: string | null;
      pause?: boolean;
      visualOnly?: boolean;
      keepStatus?: boolean;
    } = {}
  ): void {
    const visualOnly = Boolean(options.visualOnly);
    const keepStatus = Boolean(options.keepStatus);
    const text = visualOnly && !keepStatus ? '' : String(options.text ?? '');

    this.snapshots.push({
      state,
      meta: options.meta ?? ({} as TMeta),
      text,
      pause: Boolean(options.pause),
      visualOnly,
      keepStatus
    });
  }
}

export const UNINITIALIZED = '__UNINITIALIZED__' as const;

export type PointerRefKind = 'ptr' | 'struct' | 'prev' | 'next';

export interface PointerRef {
  kind: PointerRefKind;
  key: string | number;
}

export const Ref = {
  ptr: (key: string): PointerRef => ({ kind: 'ptr', key }),
  struct: (key: string): PointerRef => ({ kind: 'struct', key }),
  prev: (key: number): PointerRef => ({ kind: 'prev', key }),
  next: (key: number): PointerRef => ({ kind: 'next', key })
};

export interface PointerAnchor {
  kind: 'align' | 'keep' | 'initialRight' | 'initialLeft' | 'initialOffset' | 'nodeTopLeft' | 'offsetFrom' | 'afterNode' | 'afterLastOrGhost';
  dx?: number;
  nodeId?: number;
  ptr?: string;
  fallbackNodeId?: number;
}

export interface TracePointerVar {
  label: string;
  target: number | string | null;
  anchor: PointerAnchor;
  x?: number;
  y?: number;
}

export interface TraceLinkedNode {
  id: number;
  name: string;
  slot: number;
  floating: boolean;
  prev: number | string | null;
  next: number | string | null;
  x?: number;
  y?: number;
  bypassNext?: boolean;
  bypassNextAbove?: boolean;
  bypassPrev?: boolean;
  bypassPrevBelow?: boolean;
}

export interface PointerTraceMeta {
  nodes: TraceLinkedNode[];
  first: number | null;
  playing: number | null;
  ptrs: TracePointerVar[];
  redPtrs: string[];
  redStruct: string[];
  redPrev: number[];
  redNext: number[];
  greenPtrs: string[];
  greenStruct: string[];
  greenPrev: number[];
  greenNext: number[];
  flashPtrs: string[];
  flashStruct?: string;
  flashPrev?: number;
  flashNext?: number;
  flashNode?: number;
  flashName?: number;
  flashNameBox?: number;
  flashNameBoxes?: number[];
  crossNode?: number;
  crossPtrs?: string[];
  deletingNodeId?: number;
  firstBypass?: boolean;
  firstDangling?: boolean;
  playingDangling?: boolean;
  ghostIds?: number[];
  firstAnchorId?: number | null;
  playingAnchorId?: number | null;
  swapMove?: { ids: [number, number]; a: string; b: string };
}

/**
 * Reusable 4-phase C-style pointer assignment trace builder.
 * Emits standard TraceSnapshot<TState, PointerTraceMeta> consumable by SceneEngine.
 */
export class PointerTraceBuilder<TState> {
  public readonly snapshots: TraceSnapshot<TState, PointerTraceMeta>[] = [];
  public defaultStats: TState;
  public nodes: TraceLinkedNode[];
  public first: number | null;
  public playing: number | null;
  public ptrs: TracePointerVar[] = [];
  public ghostIds: number[] = [];
  public firstAnchorId: number | null = null;
  public playingAnchorId: number | null = null;
  public firstDangling = false;
  public playingDangling = false;

  constructor(
    initialState: TState,
    extract: (state: TState) => { items: Array<{ id: number; name: string }>; playingId: number | null }
  ) {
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

  private cloneNodes(list = this.nodes): TraceLinkedNode[] {
    return list.map(n => ({ ...n }));
  }

  private clonePtrs(list = this.ptrs): TracePointerVar[] {
    return list.map(p => ({ ...p, anchor: { ...p.anchor } }));
  }

  private stateExtra(extra: Partial<PointerTraceMeta> = {}): Partial<PointerTraceMeta> {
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

  private buildSnap(
    text: string,
    nodes: TraceLinkedNode[] = this.nodes,
    extra: Partial<PointerTraceMeta> & {
      statsState?: TState;
      visualOnly?: boolean;
      keepStatus?: boolean;
      pause?: boolean;
    } = {}
  ): TraceSnapshot<TState, PointerTraceMeta> {
    const originalText = String(text ?? '');
    const visualOnly =
      extra.visualOnly !== undefined
        ? Boolean(extra.visualOnly)
        : /^\s*Visualization only/i.test(originalText);

    const statsState = extra.statsState !== undefined ? extra.statsState : this.defaultStats;
    if (extra.statsState !== undefined) this.defaultStats = extra.statsState;

    const meta: PointerTraceMeta = {
      nodes: this.cloneNodes(nodes),
      first: extra.first !== undefined ? extra.first : (nodes[0]?.id ?? null),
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
      swapMove: extra.swapMove ? { ...extra.swapMove, ids: [...extra.swapMove.ids] as [number, number] } : undefined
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

  emit(
    text: string,
    nodes: TraceLinkedNode[] = this.nodes,
    extra: Partial<PointerTraceMeta> & {
      statsState?: TState;
      visualOnly?: boolean;
      keepStatus?: boolean;
      pause?: boolean;
    } = {}
  ): void {
    this.snapshots.push(this.buildSnap(text, nodes, extra));
  }

  step(
    text: string,
    extra: Partial<PointerTraceMeta> & { statsState?: TState } = {}
  ): void {
    this.emit(text, this.nodes, {
      ...this.stateExtra(extra),
      ...(extra.statsState !== undefined ? { statsState: extra.statsState } : {}),
      pause: true
    });
  }

  visual(
    text: string,
    extra: Partial<PointerTraceMeta> & { statsState?: TState; keepStatus?: boolean; pause?: boolean } = {}
  ): void {
    this.emit(text, this.nodes, {
      ...this.stateExtra(extra),
      ...(extra.statsState !== undefined ? { statsState: extra.statsState } : {}),
      ...(extra.keepStatus !== undefined ? { keepStatus: extra.keepStatus } : {}),
      ...(extra.pause !== undefined ? { pause: extra.pause } : {}),
      visualOnly: true
    });
  }

  declarePtr(label: string, target: number | string | null = UNINITIALIZED, anchor: PointerAnchor = { kind: 'align' }): void {
    const existing = this.ptrs.find(p => p.label === label);
    if (existing) {
      existing.target = target;
      existing.anchor = anchor;
    } else {
      this.ptrs.push({ label, target, anchor });
    }
  }

  setPtrAnchor(label: string, anchor: PointerAnchor): void {
    const p = this.ptrs.find(x => x.label === label);
    if (p) p.anchor = anchor;
  }

  allocNode(id: number, slot: number, floating = true): TraceLinkedNode {
    const node: TraceLinkedNode = {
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

  setNodeName(id: number, name: string, text?: string): void {
    const n = this.nodes.find(x => x.id === id);
    if (n) n.name = name;
    if (text) this.step(text, { flashNameBox: id });
  }

  shiftSlots(items: ReadonlyArray<{ id: number; name: string }>, { shift = 0, gapAt = Infinity } = {}): void {
    this.nodes = items.map((item, i) => ({
      id: item.id,
      name: item.name,
      slot: i + shift + (i >= gapAt ? 1 : 0),
      floating: false,
      prev: i > 0 ? items[i - 1].id : null,
      next: i < items.length - 1 ? items[i + 1].id : null
    }));
  }

  dropNode(id: number, text = 'Visualization only: the new node moves into its final position.'): void {
    const n = this.nodes.find(x => x.id === id);
    if (n) n.floating = false;
    this.nodes.sort((a, b) => a.slot - b.slot);
    if (text) this.visual(text, { pause: true });
  }

  compact(items: ReadonlyArray<{ id: number; name: string }>): void {
    this.nodes = items.map((item, i) => ({
      id: item.id,
      name: item.name,
      slot: i,
      floating: false,
      prev: i > 0 ? items[i - 1].id : null,
      next: i < items.length - 1 ? items[i + 1].id : null
    }));
  }

  scopeExit(labels: string[], text: string, extra: Partial<PointerTraceMeta> & { statsState?: TState } = {}): void {
    this.step(text, { crossPtrs: labels, ...extra });
    this.ptrs = this.ptrs.filter(p => !labels.includes(p.label));
  }

  private applyMutation(target: PointerRef, value: number | null, keepAnchor = false): void {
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

  private cloneSnap(s: TraceSnapshot<TState, PointerTraceMeta>): TraceSnapshot<TState, PointerTraceMeta> {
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

  private clearHighlights(s: TraceSnapshot<TState, PointerTraceMeta>): TraceSnapshot<TState, PointerTraceMeta> {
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

  private applyColor(s: TraceSnapshot<TState, PointerTraceMeta>, ref: PointerRef, color: 'green' | 'red'): void {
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

  private applyFlash(s: TraceSnapshot<TState, PointerTraceMeta>, ref: PointerRef): void {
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

  private findAccessRef(target: PointerRef, meta: Partial<PointerTraceMeta>, nodes: TraceLinkedNode[]): PointerRef | null {
    const id = target.key;
    const ptr = (meta.ptrs || []).find(p => p.target === id && nodes.some(n => n.id === id));
    if (ptr) return { kind: 'ptr', key: ptr.label };
    if (meta.first === id) return { kind: 'struct', key: 'first' };
    if (meta.playing === id) return { kind: 'struct', key: 'playing' };
    return null;
  }

  private expandReadRefs(
    refs: PointerRef[],
    meta: Partial<PointerTraceMeta>,
    nodes: TraceLinkedNode[],
    excludeTargets: PointerRef[],
    explicitAccess?: PointerRef | PointerRef[] | null
  ): PointerRef[] {
    const expanded: PointerRef[] = [];
    const isExcluded = (ref: PointerRef) => excludeTargets.some(t => t.kind === ref.kind && t.key === ref.key);
    const pushUnique = (ref: PointerRef | null) => {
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

  assign(opts: {
    source: PointerRef | PointerRef[];
    target: PointerRef;
    value: number | null;
    keepAnchor?: boolean;
    accessPtr?: PointerRef | PointerRef[] | null;
    statsState?: TState;
    beforeExtra?: Partial<PointerTraceMeta>;
    afterExtra?: Partial<PointerTraceMeta>;
    phase1: string;
    phase2: string;
    phase3: string;
  }): void {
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

    // Phase 1: Highlight read sources / access pointer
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

    // Phase 2: Highlight target being selected for update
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

    // Phase 3: Write performed (target turns red, source stays green)
    const p3 = this.cloneSnap(baseAfter);
    sourcesAfter.forEach(src => this.applyColor(p3, src, 'green'));
    targets.forEach(t => this.applyColor(p3, t, 'red'));
    p3.text = opts.phase3;
    p3.visualOnly = false;
    p3.pause = true;
    this.snapshots.push(p3);

    // Phase 4: Restore normal pointer colors cleanly before next step
    const p4 = this.cloneSnap(baseAfter);
    p4.text = opts.phase3;
    p4.visualOnly = true;
    p4.keepStatus = true;
    p4.pause = false;
    this.snapshots.push(p4);
  }
}
