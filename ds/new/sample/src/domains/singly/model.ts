import type { TraceSnapshot } from '../../core/types';

export const SINGLY_VISUAL = (() => {
  const CELL = 58;
  const NODE_WIDTH = CELL * 2;
  const NODE_GAP = CELL;
  const NODE_STEP = NODE_WIDTH + NODE_GAP;
  const STRUCT_X = 205;
  const STRUCT_Y = 155;
  const POINTER_BOX_WIDTH = 58;
  const POINTER_BOX_HEIGHT = CELL;

  return Object.freeze({
    node: Object.freeze({
      cell: CELL,
      width: NODE_WIDTH,
      gap: NODE_GAP,
      step: NODE_STEP,
      pointerDotRadius: 7.5,
      indexLabelOffsetX: 4,
      indexLabelOffsetY: 8,
      valueBaselineCorrection: 2,
      flashPadding: 8,
      elementFlashPadding: 1
    }),
    list: Object.freeze({
      originX: 360,
      originY: STRUCT_Y,
      tempY: 58,
      tempNodeYOffset: 100,
      tempPointerXOffset: 100,
      insertPointerXOffset: 120,
      pointerTraversalYOffset: 107,
      pointerFallbackXOffset: 240,
      toDeleteXOffsetFromCurrent: 160,
      nullPointerXOffset: 50,
      nullPointerFallbackXOffset: 220,
      lengthBoxY: 225
    }),
    struct: Object.freeze({
      x: STRUCT_X,
      y: STRUCT_Y,
      fieldWidth: CELL,
      rowHeightFactor: 0.95,
      labelOffsetX: 16,
      pointerDotRadius: 8
    }),
    pointerBox: Object.freeze({
      width: POINTER_BOX_WIDTH,
      height: POINTER_BOX_HEIGHT,
      centerX: POINTER_BOX_WIDTH / 2,
      centerY: POINTER_BOX_HEIGHT / 2,
      dotRadius: 8,
      labelOffsetX: 12,
      labelBaselineOffsetY: 40,
      auxLabelYOffset: 12,
      auxTargetXOffset: 100
    }),
    bounds: Object.freeze({
      defaultMinX: 20,
      defaultMinY: 35,
      defaultMaxX: 760,
      defaultMaxY: 460,
      nodeLeftPadding: 170,
      nodeRightPadding: 230,
      nodeTopPadding: 150,
      nodeBottomPadding: 210,
      pnodeLeftPadding: 30,
      pnodeRightPadding: 220,
      pnodeTopPadding: 40,
      pnodeBottomPadding: 120,
      pointerLeftPadding: 80,
      pointerRightPadding: 120,
      pointerTopPadding: 50,
      pointerBottomPadding: 100
    }),
    stroke: Object.freeze({
      normalWidth: 3,
      flashWidth: 5,
      crossWidth: 6,
      arrowHeadLength: 16,
      detourOffset: 46,
      detourThreshold: 0.001
    }),
    fonts: Object.freeze({
      structLabel: '25px "IBM Plex Mono", monospace',
      index: '24px "IBM Plex Mono", monospace',
      pointerLabel: '22px "IBM Plex Mono", monospace',
      auxPointerLabel: '21px "IBM Plex Mono", monospace'
    }),
    overlay: Object.freeze({
      nodeFlashExpansion: 16,
      elementFlashExpansion: 2,
      structFlashRadius: 28,
      pNextFlashRadius: 29
    }),
    random: Object.freeze({
      minSize: 2,
      sizeRange: 4,
      minValue: 1,
      valueRange: 9,
      sortedProbability: 0.35
    })
  });
})();

export class SinglyListNode {
  static nextId = 0;
  readonly val: number;
  readonly id: number;

  constructor(val: number, id: number = SinglyListNode.nextId++) {
    this.val = val;
    this.id = id;
    Object.freeze(this);
  }
}

export type SinglyListState = ReadonlyArray<SinglyListNode>;
export const EMPTY_SLL_ITEMS: SinglyListState = Object.freeze([]);

export const SinglyListUtils = {
  getSize(items: SinglyListState | null | undefined): number {
    return items ? items.length : 0;
  },
  getFirst(items: SinglyListState | null | undefined): number | null {
    return items && items.length > 0 ? items[0].val : null;
  },
  toArray(items: SinglyListState | null | undefined): number[] {
    return items ? items.map(n => n.val) : [];
  },
  isSortedAscending(items: SinglyListState | null | undefined): boolean {
    if (!items || items.length <= 1) return true;
    for (let i = 1; i < items.length; i++) {
      if (items[i - 1].val > items[i].val) return false;
    }
    return true;
  }
};

export type PointerRefState = 'uninitialized' | 'null' | 'initialized';

export function resolvePointerState(
  explicitState: PointerRefState | undefined,
  target: number | null | undefined,
  hasExplicitCoords = false
): PointerRefState {
  if (explicitState === 'uninitialized' || explicitState === 'null' || explicitState === 'initialized') {
    return explicitState;
  }
  if (target === undefined) return 'uninitialized';
  if (target === null && !hasExplicitCoords) return 'null';
  return 'initialized';
}

export interface SinglyVisualNode {
  id: number;
  e: number;
  index?: number;
  x: number;
  y: number;
  next: number | null | undefined;
  nextState?: PointerRefState;
  flashNew?: boolean;
  flashPNext?: boolean;
  flashElement?: boolean;
  flashNodeCross?: boolean;
  detourNext?: boolean;
  detourAmount?: number;
  tipX?: number;
  tipY?: number;
  alpha?: number;
  deleted?: boolean;
}

export interface SinglyAuxPointer {
  label: string;
  target: number | null | undefined;
  state?: PointerRefState;
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  dangling?: boolean;
  tipX?: number;
  tipY?: number;
  alpha?: number;
}

export interface SinglyLengthBox {
  x: number;
  y: number;
  w?: number;
  h?: number;
  value: number;
  label: string;
}

export type SinglyRefTarget =
  | { kind: 'ptr'; label: string }
  | { kind: 'first' }
  | { kind: 'next'; id: number }
  | { kind: 'pnode' };

export interface SinglyTraceMeta {
  nodes: SinglyVisualNode[];
  firstId: number | null | undefined;
  firstState?: PointerRefState;
  firstDangling?: boolean;
  firstTargetX?: number;
  firstTargetY?: number;
  detourPFirst?: boolean;
  pFirstDetourAmount?: number;
  tipX?: number;
  tipY?: number;
  pnode?: SinglyAuxPointer | null;
  ptrs?: SinglyAuxPointer[] | null;
  lengthBox?: SinglyLengthBox;
  redPFirst?: boolean;
  greenPFirst?: boolean;
  redPNode?: boolean;
  greenPNode?: boolean;
  redPtrs: string[];
  greenPtrs: string[];
  redPNext: number[];
  greenPNext: number[];
  flashPFirst?: boolean;
  flashPNext?: number;
  flashElement?: number;
  flashPNodeCross?: boolean;
  flashAuxCross?: boolean;
  flashPtrs: string[];
  flashPtrCross?: string[];
  preserveLinks?: boolean;
}

export interface SinglySnapshotExtra extends Partial<Omit<SinglyTraceMeta, 'nodes'>> {
  statsItems?: SinglyListState;
  visualOnly?: boolean;
  keepStatus?: boolean;
  pause?: boolean;
}

export class SinglySnapshotRecorder {
  snapshots: TraceSnapshot<SinglyListState, SinglyTraceMeta>[] = [];
  private defaultStats: SinglyListState;

  constructor(initialItems: SinglyListState = EMPTY_SLL_ITEMS) {
    this.defaultStats = initialItems;
  }

  relink(nodes: SinglyVisualNode[]): void {
    nodes.forEach((n, i) => {
      n.index = i;
      n.next = i < nodes.length - 1 ? nodes[i + 1].id : null;
      n.nextState = n.next === null ? 'null' : 'initialized';
    });
  }

  buildSnap(
    text: string,
    nodes: SinglyVisualNode[],
    extra: SinglySnapshotExtra = {}
  ): TraceSnapshot<SinglyListState, SinglyTraceMeta> {
    const clonedNodes = (nodes || []).map(n => ({ ...n }));
    if (!extra.preserveLinks) this.relink(clonedNodes);

    const originalText = String(text ?? '');
    const visualOnly =
      extra.visualOnly !== undefined
        ? Boolean(extra.visualOnly)
        : /^\s*Visualization only:/i.test(originalText);

    const statsItems = extra.statsItems !== undefined ? extra.statsItems : this.defaultStats;
    if (extra.statsItems !== undefined) this.defaultStats = extra.statsItems;

    const meta: SinglyTraceMeta = {
      nodes: clonedNodes,
      firstId: extra.firstId !== undefined ? extra.firstId : clonedNodes[0]?.id ?? null,
      firstState: extra.firstState,
      firstDangling: extra.firstDangling,
      firstTargetX: extra.firstTargetX,
      firstTargetY: extra.firstTargetY,
      detourPFirst: extra.detourPFirst,
      pFirstDetourAmount: extra.pFirstDetourAmount,
      pnode: extra.pnode ? { ...extra.pnode } : undefined,
      ptrs: extra.ptrs ? extra.ptrs.map(p => ({ ...p })) : undefined,
      lengthBox: extra.lengthBox ? { ...extra.lengthBox } : undefined,
      redPFirst: extra.redPFirst,
      greenPFirst: extra.greenPFirst,
      redPNode: extra.redPNode,
      greenPNode: extra.greenPNode,
      redPtrs: extra.redPtrs ? [...extra.redPtrs] : [],
      greenPtrs: extra.greenPtrs ? [...extra.greenPtrs] : [],
      redPNext: extra.redPNext ? [...extra.redPNext] : [],
      greenPNext: extra.greenPNext ? [...extra.greenPNext] : [],
      flashPFirst: extra.flashPFirst,
      flashPNext: extra.flashPNext,
      flashElement: extra.flashElement,
      flashPNodeCross: extra.flashPNodeCross,
      flashAuxCross: extra.flashAuxCross,
      flashPtrs: extra.flashPtrs ? [...extra.flashPtrs] : [],
      flashPtrCross: extra.flashPtrCross ? [...extra.flashPtrCross] : undefined,
      preserveLinks: extra.preserveLinks
    };

    return {
      state: statsItems,
      meta,
      visualOnly,
      keepStatus: Boolean(extra.keepStatus),
      text: visualOnly && !extra.keepStatus ? '' : originalText,
      pause: Boolean(extra.pause)
    };
  }

  emit(text: string, nodes: SinglyVisualNode[], extra: SinglySnapshotExtra = {}): void {
    this.snapshots.push(this.buildSnap(text, nodes, extra));
  }

  cloneSnap(
    s: TraceSnapshot<SinglyListState, SinglyTraceMeta>
  ): TraceSnapshot<SinglyListState, SinglyTraceMeta> {
    const m = s.meta;
    return {
      ...s,
      meta: {
        ...m,
        nodes: (m.nodes || []).map(n => ({ ...n })),
        pnode: m.pnode ? { ...m.pnode } : undefined,
        ptrs: m.ptrs ? m.ptrs.map(p => ({ ...p })) : undefined,
        lengthBox: m.lengthBox ? { ...m.lengthBox } : undefined,
        redPtrs: m.redPtrs ? [...m.redPtrs] : [],
        greenPtrs: m.greenPtrs ? [...m.greenPtrs] : [],
        redPNext: m.redPNext ? [...m.redPNext] : [],
        greenPNext: m.greenPNext ? [...m.greenPNext] : [],
        flashPtrs: m.flashPtrs ? [...m.flashPtrs] : [],
        flashPtrCross: m.flashPtrCross ? [...m.flashPtrCross] : undefined
      }
    };
  }

  clearHighlights(
    s: TraceSnapshot<SinglyListState, SinglyTraceMeta>
  ): TraceSnapshot<SinglyListState, SinglyTraceMeta> {
    const q = this.cloneSnap(s);
    const m = q.meta;
    delete m.redPFirst;
    delete m.greenPFirst;
    delete m.redPNode;
    delete m.greenPNode;
    m.redPtrs = [];
    m.greenPtrs = [];
    m.redPNext = [];
    m.greenPNext = [];
    delete m.flashPFirst;
    delete m.flashPNext;
    delete m.flashElement;
    m.flashPtrs = [];
    m.nodes = m.nodes.map(n => {
      const copy = { ...n };
      delete copy.flashNew;
      delete copy.flashPNext;
      delete copy.flashElement;
      return copy;
    });
    return q;
  }

  applyColor(m: SinglyTraceMeta, ref: SinglyRefTarget | null | undefined, color: 'green' | 'red'): void {
    if (!ref) return;
    const isGreen = color === 'green';
    if (ref.kind === 'ptr') {
      const list = isGreen ? m.greenPtrs : m.redPtrs;
      if (!list.includes(ref.label)) list.push(ref.label);
    } else if (ref.kind === 'first') {
      if (isGreen) m.greenPFirst = true;
      else m.redPFirst = true;
    } else if (ref.kind === 'next') {
      const list = isGreen ? m.greenPNext : m.redPNext;
      if (!list.includes(ref.id)) list.push(ref.id);
    } else if (ref.kind === 'pnode') {
      if (isGreen) m.greenPNode = true;
      else m.redPNode = true;
    }
  }

  applyFlash(m: SinglyTraceMeta, ref: SinglyRefTarget | null | undefined): void {
    if (!ref) return;
    if (ref.kind === 'ptr') {
      if (!m.flashPtrs.includes(ref.label)) m.flashPtrs.push(ref.label);
    } else if (ref.kind === 'first') {
      m.flashPFirst = true;
    } else if (ref.kind === 'next') {
      m.flashPNext = ref.id;
    }
  }

  emitAssignment(params: {
    beforeNodes: SinglyVisualNode[];
    beforeExtra?: SinglySnapshotExtra;
    afterNodes: SinglyVisualNode[];
    afterExtra?: SinglySnapshotExtra;
    accessPtr?: SinglyRefTarget | null;
    source: SinglyRefTarget | SinglyRefTarget[];
    targets: SinglyRefTarget[];
    phase1Text: string;
    phase2Text: string;
    phase3Text: string;
  }): void {
    const {
      beforeNodes,
      beforeExtra = {},
      afterNodes,
      afterExtra = {},
      accessPtr = null,
      source,
      targets,
      phase1Text,
      phase2Text,
      phase3Text
    } = params;

    const baseBefore = this.clearHighlights(
      this.buildSnap(phase1Text, beforeNodes, { ...beforeExtra, visualOnly: false, pause: true })
    );
    const baseAfter = this.clearHighlights(
      this.buildSnap(phase3Text, afterNodes, { ...afterExtra, visualOnly: false, pause: true })
    );
    const sources = Array.isArray(source) ? source : [source];

    if (accessPtr) {
      const p1 = this.cloneSnap(baseBefore);
      this.applyColor(p1.meta, accessPtr, 'green');
      targets.forEach(t => this.applyFlash(p1.meta, t));
      p1.text = phase1Text;
      p1.visualOnly = false;
      p1.pause = true;
      this.snapshots.push(p1);

      const p2 = this.cloneSnap(baseBefore);
      sources.forEach(src => this.applyColor(p2.meta, src, 'green'));
      targets.forEach(t => this.applyFlash(p2.meta, t));
      p2.text = phase2Text;
      p2.visualOnly = false;
      p2.pause = true;
      this.snapshots.push(p2);

      const p3 = this.cloneSnap(baseAfter);
      sources.forEach(src => this.applyColor(p3.meta, src, 'green'));
      targets.forEach(t => this.applyColor(p3.meta, t, 'red'));
      p3.text = phase3Text;
      p3.visualOnly = false;
      p3.pause = true;
      this.snapshots.push(p3);

      const p4 = this.cloneSnap(baseAfter);
      p4.text = phase3Text;
      p4.visualOnly = true;
      p4.keepStatus = true;
      p4.pause = false;
      this.snapshots.push(p4);
    } else {
      const p1 = this.cloneSnap(baseBefore);
      sources.forEach(src => this.applyColor(p1.meta, src, 'green'));
      p1.text = phase1Text;
      p1.visualOnly = false;
      p1.pause = true;
      this.snapshots.push(p1);

      const p2 = this.cloneSnap(baseBefore);
      sources.forEach(src => this.applyColor(p2.meta, src, 'green'));
      targets.forEach(t => this.applyFlash(p2.meta, t));
      p2.text = phase2Text;
      p2.visualOnly = false;
      p2.pause = true;
      this.snapshots.push(p2);

      const p3 = this.cloneSnap(baseAfter);
      sources.forEach(src => this.applyColor(p3.meta, src, 'green'));
      targets.forEach(t => this.applyColor(p3.meta, t, 'red'));
      p3.text = phase3Text;
      p3.visualOnly = false;
      p3.pause = true;
      this.snapshots.push(p3);

      const p4 = this.cloneSnap(baseAfter);
      p4.text = phase3Text;
      p4.visualOnly = true;
      p4.keepStatus = true;
      p4.pause = false;
      this.snapshots.push(p4);
    }
  }
}

export class SinglyLinkedListModel {
  items: SinglyListState;

  constructor(initialItems: SinglyListState = EMPTY_SLL_ITEMS) {
    this.items = initialItems;
  }

  clearState(): void {
    this.items = EMPTY_SLL_ITEMS;
  }

  buildBaseNodes(
    items: SinglyListState = this.items,
    shift = 0,
    y: number = SINGLY_VISUAL.list.originY
  ): SinglyVisualNode[] {
    return items.map((item, i) => ({
      id: item.id,
      e: item.val,
      index: i,
      x: SINGLY_VISUAL.list.originX + shift + i * SINGLY_VISUAL.node.step,
      y,
      next: i < items.length - 1 ? items[i + 1].id : null,
      nextState: i < items.length - 1 ? 'initialized' : 'null'
    }));
  }

  makeAuxPtr(
    label: string,
    target: number | null | undefined,
    nodes: SinglyVisualNode[],
    fixed: { x: number; y: number } | null = null,
    fallbackX: number | null = null,
    state: PointerRefState | undefined = undefined
  ): SinglyAuxPointer {
    const t = (nodes || []).find(n => n.id === target);
    const ptrState = resolvePointerState(state, target);
    return {
      label,
      target,
      state: ptrState,
      x:
        fixed?.x ??
        (t
          ? t.x - SINGLY_VISUAL.pointerBox.auxTargetXOffset
          : fallbackX ?? SINGLY_VISUAL.list.originX - SINGLY_VISUAL.list.pointerFallbackXOffset),
      y: fixed?.y ?? SINGLY_VISUAL.list.originY - SINGLY_VISUAL.list.pointerTraversalYOffset
    };
  }

  prepend(val: number, recorder: SinglySnapshotRecorder): void {
    const oldItems = this.items;
    const oldSize = oldItems.length;
    const newItem = new SinglyListNode(val);
    const newId = newItem.id;
    const gap = SINGLY_VISUAL.node.step;
    const oldFirst = oldItems[0]?.id ?? null;
    const originX = SINGLY_VISUAL.list.originX;
    const originY = SINGLY_VISUAL.list.originY;
    const upY = SINGLY_VISUAL.list.tempY;

    const oldNodes = this.buildBaseNodes(oldItems, 0, originY);
    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', oldNodes, {
      statsItems: oldItems,
      preserveLinks: true
    });

    const shiftedOld = this.buildBaseNodes(oldItems, gap, originY);
    if (oldSize > 0) {
      recorder.emit('Visualization only: existing nodes shift right to make room for the new first node.', shiftedOld, {
        firstId: oldFirst,
        preserveLinks: true,
        pause: true
      });
    }

    const pnode: SinglyAuxPointer = {
      x: originX - SINGLY_VISUAL.list.tempPointerXOffset,
      y: upY,
      target: newId,
      state: 'initialized',
      label: 'p_node'
    };
    const newUpUninit: SinglyVisualNode = {
      id: newId,
      e: val,
      index: undefined,
      x: originX,
      y: upY,
      next: undefined,
      nextState: 'uninitialized',
      flashNew: true
    };

    recorder.emit(
      'A new node is allocated (p_next is uninitialized) and p_node stores its address',
      [newUpUninit, ...shiftedOld],
      {
        pnode,
        firstId: oldFirst,
        preserveLinks: true,
        pause: true
      }
    );

    const newUpBefore: SinglyVisualNode = { ...newUpUninit, flashNew: false };
    const newUpLinked: SinglyVisualNode = {
      ...newUpBefore,
      next: oldFirst,
      nextState: oldFirst !== null ? 'initialized' : 'null'
    };

    recorder.emitAssignment({
      beforeNodes: [newUpBefore, ...shiftedOld],
      beforeExtra: { pnode, firstId: oldFirst, preserveLinks: true },
      afterNodes: [newUpLinked, ...shiftedOld],
      afterExtra: { pnode, firstId: oldFirst, preserveLinks: true },
      accessPtr: { kind: 'pnode' },
      source: { kind: 'first' },
      targets: [{ kind: 'next', id: newId }],
      phase1Text: 'p_node accesses the new node and its p_next field is selected to be updated.',
      phase2Text:
        oldFirst !== null
          ? 'p_first is read as the value to assign to p_node->p_next.'
          : 'p_first (NULL) is read as the value to assign to p_node->p_next.',
      phase3Text:
        oldFirst !== null
          ? 'The p_next field of the new node now points to the former first node.'
          : 'The p_next field of the new node is set to NULL.'
    });

    const shiftedReindexed = shiftedOld.map((n, idx) => ({ ...n, index: idx + 1 }));
    const newUpIndexed: SinglyVisualNode = { ...newUpLinked, index: 0 };
    const nextItems: SinglyListState = Object.freeze([newItem, ...oldItems]);

    recorder.emitAssignment({
      beforeNodes: [newUpLinked, ...shiftedOld],
      beforeExtra: { pnode, firstId: oldFirst, preserveLinks: true },
      afterNodes: [newUpIndexed, ...shiftedReindexed],
      afterExtra: { pnode, firstId: newId, statsItems: nextItems, preserveLinks: true },
      source: { kind: 'pnode' },
      targets: [{ kind: 'first' }],
      phase1Text:
        oldSize === 0
          ? 'The list is empty; p_node is going to be read to update p_first.'
          : 'p_node is going to be read to update p_first.',
      phase2Text: 'p_first is selected to be updated.',
      phase3Text: 'p_first now points to the new node, which becomes the first node.'
    });

    const newDown: SinglyVisualNode = { ...newUpIndexed, y: originY };
    recorder.emit('Visualization only: the new node is drawn in its final position in the list.', [newDown, ...shiftedReindexed], {
      pnode,
      firstId: newId,
      preserveLinks: true,
      pause: true
    });

    recorder.emit('The function-local pointer p_node goes out of scope after the operation returns.', [newDown, ...shiftedReindexed], {
      pnode,
      firstId: newId,
      flashPNodeCross: true,
      preserveLinks: true,
      pause: true
    });

    recorder.emit('Visualization only: the completed list state is displayed.', [newDown, ...shiftedReindexed], {
      firstId: newId,
      preserveLinks: true
    });

    this.items = nextItems;
  }

  append(val: number, recorder: SinglySnapshotRecorder): void {
    const oldItems = this.items;
    const oldSize = oldItems.length;
    const newItem = new SinglyListNode(val);
    const newId = newItem.id;
    const originX = SINGLY_VISUAL.list.originX;
    const originY = SINGLY_VISUAL.list.originY;
    const upY = SINGLY_VISUAL.list.tempY;

    const oldNodes = this.buildBaseNodes(oldItems, 0, originY);
    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', oldNodes, {
      statsItems: oldItems,
      preserveLinks: true
    });

    const x = originX + oldSize * SINGLY_VISUAL.node.step;
    const pnode: SinglyAuxPointer = {
      x: x - SINGLY_VISUAL.list.tempPointerXOffset,
      y: upY,
      target: newId,
      state: 'initialized',
      label: 'p_node'
    };
    const newNodeFlash: SinglyVisualNode = {
      id: newId,
      e: val,
      index: undefined,
      x,
      y: upY,
      next: null,
      nextState: 'null',
      flashNew: true
    };

    const oldFirst = oldItems[0]?.id ?? null;
    recorder.emit('A new node is allocated with no successor (p_next = NULL)', [...oldNodes, newNodeFlash], {
      pnode,
      firstId: oldFirst,
      preserveLinks: true,
      pause: true
    });

    const newNode: SinglyVisualNode = { ...newNodeFlash, flashNew: false };
    const newNodeIndexed: SinglyVisualNode = { ...newNode, index: oldSize };
    const nextItems: SinglyListState = Object.freeze([...oldItems, newItem]);

    if (oldSize === 0) {
      recorder.emitAssignment({
        beforeNodes: [newNode],
        beforeExtra: { pnode, firstId: null, preserveLinks: true },
        afterNodes: [newNodeIndexed],
        afterExtra: { pnode, firstId: newId, statsItems: nextItems, preserveLinks: true },
        source: { kind: 'pnode' },
        targets: [{ kind: 'first' }],
        phase1Text: 'The list is empty; p_node is going to be read to update p_first.',
        phase2Text: 'p_first is selected to be updated.',
        phase3Text: 'p_first now points to the new node.'
      });

      const nd: SinglyVisualNode = { ...newNodeIndexed, y: originY };
      recorder.emit('Visualization only: the new node is drawn in its final position in the list.', [nd], {
        pnode,
        firstId: newId,
        preserveLinks: true,
        pause: true
      });

      recorder.emit('The function-local pointer p_node goes out of scope after the operation returns.', [nd], {
        pnode,
        firstId: newId,
        flashPNodeCross: true,
        preserveLinks: true,
        pause: true
      });

      recorder.emit('Visualization only: the completed list state is displayed.', [nd], {
        firstId: newId,
        preserveLinks: true
      });
    } else {
      const initLastUninit = this.makeAuxPtr(
        'p_last',
        undefined,
        oldNodes,
        {
          x: originX - SINGLY_VISUAL.pointerBox.auxTargetXOffset,
          y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset
        },
        null,
        'uninitialized'
      );
      recorder.emit('Function-local pointer p_last is declared (uninitialized)', [...oldNodes, newNode], {
        pnode,
        firstId: oldFirst,
        ptrs: [initLastUninit],
        preserveLinks: true,
        pause: true
      });

      let curId = oldItems[0].id;
      recorder.emitAssignment({
        beforeNodes: [...oldNodes, newNode],
        beforeExtra: { pnode, firstId: oldFirst, ptrs: [initLastUninit], preserveLinks: true },
        afterNodes: [...oldNodes, newNode],
        afterExtra: { pnode, firstId: oldFirst, ptrs: [this.makeAuxPtr('p_last', curId, oldNodes, initLastUninit)], preserveLinks: true },
        source: { kind: 'first' },
        targets: [{ kind: 'ptr', label: 'p_last' }],
        phase1Text: 'p_first is going to be read to initialize p_last at the first node.',
        phase2Text: 'p_last is selected to be updated.',
        phase3Text: 'p_last now refers to the first node of the list.'
      });

      for (let k = 0; k < oldSize - 1; k++) {
        const oldPtr = this.makeAuxPtr('p_last', curId, oldNodes);
        const nextId = oldItems[k + 1].id;

        recorder.emitAssignment({
          beforeNodes: [...oldNodes, newNode],
          beforeExtra: { pnode, firstId: oldFirst, ptrs: [oldPtr], preserveLinks: true },
          afterNodes: [...oldNodes, newNode],
          afterExtra: { pnode, firstId: oldFirst, ptrs: [this.makeAuxPtr('p_last', nextId, oldNodes, oldPtr)], preserveLinks: true },
          source: [{ kind: 'ptr', label: 'p_last' }, { kind: 'next', id: curId }],
          targets: [{ kind: 'ptr', label: 'p_last' }],
          phase1Text: 'p_last->p_next is going to be read to advance p_last while searching for the tail.',
          phase2Text: 'p_last is selected to be updated.',
          phase3Text: 'p_last now refers to the next node.'
        });

        curId = nextId;
        recorder.emit('Visualization only: the traversal pointer box is redrawn beside the next node.', [...oldNodes, newNode], {
          pnode,
          firstId: oldFirst,
          ptrs: [this.makeAuxPtr('p_last', curId, oldNodes)],
          preserveLinks: true,
          pause: true
        });
      }

      const linkedOld = oldNodes.map(n => ({ ...n }));
      linkedOld[linkedOld.length - 1].next = newId;
      linkedOld[linkedOld.length - 1].nextState = 'initialized';
      const tailPtr = this.makeAuxPtr('p_last', curId, linkedOld);

      recorder.emitAssignment({
        beforeNodes: [...oldNodes, newNode],
        beforeExtra: { pnode, firstId: oldFirst, ptrs: [tailPtr], preserveLinks: true },
        afterNodes: [...linkedOld, newNodeIndexed],
        afterExtra: { pnode, firstId: oldFirst, ptrs: [tailPtr], statsItems: nextItems, preserveLinks: true },
        accessPtr: { kind: 'ptr', label: 'p_last' },
        source: { kind: 'pnode' },
        targets: [{ kind: 'next', id: curId }],
        phase1Text: 'p_last accesses the tail node and its p_next field is selected to be updated.',
        phase2Text: 'p_node is read as the new value for p_last->p_next.',
        phase3Text: 'The former last node now points to the new node.'
      });

      const nd: SinglyVisualNode = { ...newNodeIndexed, y: originY };
      recorder.emit('Visualization only: the new node is drawn in its final position in the list.', [...linkedOld, nd], {
        pnode,
        firstId: oldFirst,
        ptrs: [tailPtr],
        preserveLinks: true,
        pause: true
      });

      recorder.emit('The function-local pointers p_last and p_node go out of scope after the operation returns.', [...linkedOld, nd], {
        pnode,
        firstId: oldFirst,
        ptrs: [tailPtr],
        flashPNodeCross: true,
        flashAuxCross: true,
        preserveLinks: true,
        pause: true
      });

      recorder.emit('Visualization only: the completed list state is displayed.', [...linkedOld, nd], {
        firstId: oldFirst,
        preserveLinks: true
      });
    }

    this.items = nextItems;
  }

  insert(i: number, val: number, recorder: SinglySnapshotRecorder): void {
    if (i === 0) {
      this.prepend(val, recorder);
      return;
    }
    if (i === this.items.length) {
      this.append(val, recorder);
      return;
    }

    const oldItems = this.items;
    const newItem = new SinglyListNode(val);
    const newId = newItem.id;
    const originX = SINGLY_VISUAL.list.originX;
    const originY = SINGLY_VISUAL.list.originY;
    const gap = SINGLY_VISUAL.node.step;
    const newNodeY = originY + SINGLY_VISUAL.list.tempNodeYOffset;

    const oldNodes = this.buildBaseNodes(oldItems, 0, originY);
    const ptrsFor = (
      prev: number | null | undefined,
      cur: number | null | undefined,
      nodes = oldNodes,
      fixedPrev: { x: number; y: number } | null = null,
      fixedCur: { x: number; y: number } | null = null,
      prevState: PointerRefState | undefined = undefined,
      curState: PointerRefState | undefined = undefined
    ) => [
      this.makeAuxPtr('p_previous', prev, nodes, fixedPrev, null, prevState),
      this.makeAuxPtr('p_current', cur, nodes, fixedCur, null, curState)
    ];

    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', oldNodes, {
      statsItems: oldItems,
      preserveLinks: true
    });

    const initPtrsNull = [
      this.makeAuxPtr(
        'p_previous',
        null,
        oldNodes,
        {
          x: originX - SINGLY_VISUAL.list.pointerFallbackXOffset,
          y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset
        },
        null,
        'null'
      ),
      this.makeAuxPtr(
        'p_current',
        undefined,
        oldNodes,
        {
          x: originX - SINGLY_VISUAL.pointerBox.auxTargetXOffset,
          y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset
        },
        null,
        'uninitialized'
      )
    ];
    recorder.emit('Function-local pointer p_previous is initialized to NULL and p_current is declared (uninitialized)', oldNodes, {
      ptrs: initPtrsNull,
      preserveLinks: true,
      pause: true
    });

    let prevId: number | null = null;
    let curId = oldItems[0].id;
    const initPtrsFirst = ptrsFor(prevId, curId, oldNodes, initPtrsNull[0], initPtrsNull[1], 'null', 'initialized');
    recorder.emitAssignment({
      beforeNodes: oldNodes,
      beforeExtra: { ptrs: initPtrsNull, preserveLinks: true },
      afterNodes: oldNodes,
      afterExtra: { ptrs: initPtrsFirst, preserveLinks: true },
      source: { kind: 'first' },
      targets: [{ kind: 'ptr', label: 'p_current' }],
      phase1Text: 'p_first is going to be read to initialize p_current at the first node.',
      phase2Text: 'p_current is selected to be updated.',
      phase3Text: 'p_current now refers to the first node of the list.'
    });

    for (let k = 0; k < i; k++) {
      const oldCur = curId;
      const nextCur = oldItems[k + 1].id;
      const prevSt: PointerRefState = k === 0 ? 'null' : 'initialized';
      const oldPtrs = ptrsFor(prevId, curId, oldNodes, k === 0 ? initPtrsNull[0] : null, null, prevSt, 'initialized');

      const prevArrowUpdated = ptrsFor(oldCur, curId, oldNodes, oldPtrs[0], oldPtrs[1], 'initialized', 'initialized');
      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { ptrs: oldPtrs, preserveLinks: true },
        afterNodes: oldNodes,
        afterExtra: { ptrs: prevArrowUpdated, preserveLinks: true },
        source: { kind: 'ptr', label: 'p_current' },
        targets: [{ kind: 'ptr', label: 'p_previous' }],
        phase1Text: 'p_current is going to be read to advance p_previous.',
        phase2Text: 'p_previous is selected to be updated.',
        phase3Text: 'p_previous now refers to the current node.'
      });

      prevId = oldCur;

      const bothArrowsUpdated = ptrsFor(prevId, nextCur, oldNodes, oldPtrs[0], oldPtrs[1], 'initialized', 'initialized');
      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { ptrs: prevArrowUpdated, preserveLinks: true },
        afterNodes: oldNodes,
        afterExtra: { ptrs: bothArrowsUpdated, preserveLinks: true },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
        targets: [{ kind: 'ptr', label: 'p_current' }],
        phase1Text: 'p_current->p_next is going to be read to advance p_current.',
        phase2Text: 'p_current is selected to be updated.',
        phase3Text: 'p_current now refers to the next node.'
      });

      curId = nextCur;

      recorder.emit('Visualization only: traversal pointer boxes are redrawn in their next-step positions.', oldNodes, {
        ptrs: ptrsFor(prevId, curId),
        preserveLinks: true,
        pause: true
      });
    }

    const shiftedBeforeLink: SinglyVisualNode[] = oldItems.map((item, j) => ({
      id: item.id,
      e: item.val,
      index: j,
      x: originX + (j + (j >= i ? 1 : 0)) * gap,
      y: originY,
      next: j < oldItems.length - 1 ? oldItems[j + 1].id : null,
      nextState: j < oldItems.length - 1 ? 'initialized' : 'null'
    }));
    const withShiftedPtrs = (nodes = shiftedBeforeLink) => ptrsFor(oldItems[i - 1].id, oldItems[i].id, nodes);
    const oldFirst = oldItems[0].id;

    recorder.emit('Visualization only: nodes at and after the insertion point shift right to open a gap.', shiftedBeforeLink, {
      firstId: oldFirst,
      ptrs: withShiftedPtrs(shiftedBeforeLink),
      preserveLinks: true,
      pause: true
    });

    const pnode: SinglyAuxPointer = {
      x: originX + i * gap - SINGLY_VISUAL.list.insertPointerXOffset,
      y: newNodeY,
      target: newId,
      state: 'initialized',
      label: 'p_node'
    };
    const newNodeFlash: SinglyVisualNode = {
      id: newId,
      e: val,
      index: undefined,
      x: originX + i * gap,
      y: newNodeY,
      next: undefined,
      nextState: 'uninitialized',
      flashNew: true
    };

    recorder.emit('A new node is allocated (p_next is uninitialized) and p_node stores its address', [...shiftedBeforeLink, newNodeFlash], {
      pnode,
      firstId: oldFirst,
      ptrs: withShiftedPtrs(shiftedBeforeLink),
      preserveLinks: true,
      pause: true
    });

    const newNodeBefore: SinglyVisualNode = { ...newNodeFlash, flashNew: false };
    const newNodeLinked: SinglyVisualNode = { ...newNodeBefore, next: oldItems[i].id, nextState: 'initialized' };

    recorder.emitAssignment({
      beforeNodes: [...shiftedBeforeLink, newNodeBefore],
      beforeExtra: { pnode, firstId: oldFirst, ptrs: withShiftedPtrs(shiftedBeforeLink), preserveLinks: true },
      afterNodes: [...shiftedBeforeLink, newNodeLinked],
      afterExtra: { pnode, firstId: oldFirst, ptrs: withShiftedPtrs(shiftedBeforeLink), preserveLinks: true },
      accessPtr: { kind: 'pnode' },
      source: { kind: 'ptr', label: 'p_current' },
      targets: [{ kind: 'next', id: newId }],
      phase1Text: 'p_node accesses the new node and its p_next field is selected to be updated.',
      phase2Text: 'p_current is read as the new value for p_node->p_next.',
      phase3Text: 'The p_next field of the new node now points to the node that will follow it.'
    });

    const shiftedReindexed = shiftedBeforeLink.map((n, j) => ({
      ...n,
      index: j < i ? j : j + 1
    }));
    shiftedReindexed[i - 1].next = newId;
    shiftedReindexed[i - 1].nextState = 'initialized';
    const newNodeIndexed: SinglyVisualNode = { ...newNodeLinked, index: i };

    const arr = [...oldItems];
    arr.splice(i, 0, newItem);
    const nextItems: SinglyListState = Object.freeze(arr);

    recorder.emitAssignment({
      beforeNodes: [...shiftedBeforeLink, newNodeLinked],
      beforeExtra: { pnode, firstId: oldFirst, ptrs: withShiftedPtrs(shiftedBeforeLink), preserveLinks: true },
      afterNodes: [...shiftedReindexed, newNodeIndexed],
      afterExtra: { pnode, firstId: oldFirst, ptrs: withShiftedPtrs(shiftedReindexed), statsItems: nextItems, preserveLinks: true },
      accessPtr: { kind: 'ptr', label: 'p_previous' },
      source: { kind: 'pnode' },
      targets: [{ kind: 'next', id: oldItems[i - 1].id }],
      phase1Text: 'p_previous accesses the previous node and its p_next field is selected to be updated.',
      phase2Text: 'p_node is read as the new value for p_previous->p_next.',
      phase3Text: 'The previous node now points to the new node.'
    });

    const newUp: SinglyVisualNode = { ...newNodeIndexed, y: originY };
    recorder.emit('Visualization only: the new node is drawn inside the main visible chain.', [...shiftedReindexed, newUp], {
      pnode,
      firstId: oldFirst,
      ptrs: withShiftedPtrs(shiftedReindexed),
      preserveLinks: true,
      pause: true
    });

    recorder.emit('The function-local pointers go out of scope after the operation returns.', [...shiftedReindexed, newUp], {
      pnode,
      firstId: oldFirst,
      ptrs: withShiftedPtrs(shiftedReindexed),
      flashPNodeCross: true,
      flashAuxCross: true,
      preserveLinks: true,
      pause: true
    });

    recorder.emit('Visualization only: the completed list state is displayed.', [...shiftedReindexed, newUp], {
      firstId: oldFirst,
      preserveLinks: true
    });

    this.items = nextItems;
  }

  sortedInsert(val: number, recorder: SinglySnapshotRecorder): void {
    const oldItems = this.items;
    const oldSize = oldItems.length;
    const newItem = new SinglyListNode(val);
    const newId = newItem.id;
    const originX = SINGLY_VISUAL.list.originX;
    const originY = SINGLY_VISUAL.list.originY;
    const gap = SINGLY_VISUAL.node.step;
    const newNodeY = originY + SINGLY_VISUAL.list.tempNodeYOffset;
    const oldNodes = this.buildBaseNodes(oldItems, 0, originY);

    const currentNullX = originX + oldSize * gap - SINGLY_VISUAL.list.nullPointerXOffset;
    const makePtr = (
      label: string,
      target: number | null | undefined,
      nodes = oldNodes,
      fixed: { x: number; y: number } | null = null,
      state: PointerRefState | undefined = undefined
    ) => {
      const fallback =
        target === null || target === undefined
          ? label === 'p_current'
            ? currentNullX
            : originX - SINGLY_VISUAL.list.pointerFallbackXOffset
          : originX - SINGLY_VISUAL.list.pointerFallbackXOffset;
      return this.makeAuxPtr(label, target, nodes, fixed, fallback, state);
    };
    const ptrsFor = (
      prev: number | null | undefined,
      cur: number | null | undefined,
      nodes = oldNodes,
      fp: { x: number; y: number } | null = null,
      fc: { x: number; y: number } | null = null,
      prevState: PointerRefState | undefined = undefined,
      curState: PointerRefState | undefined = undefined
    ) => [makePtr('p_previous', prev, nodes, fp, prevState), makePtr('p_current', cur, nodes, fc, curState)];

    recorder.emit('The list is sorted ascending, so sorted_insert can start', oldNodes, {
      statsItems: oldItems,
      preserveLinks: true
    });

    const initPtrsNull = [
      makePtr(
        'p_previous',
        null,
        oldNodes,
        {
          x: originX - SINGLY_VISUAL.list.pointerFallbackXOffset,
          y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset
        },
        'null'
      ),
      makePtr(
        'p_current',
        undefined,
        oldNodes,
        {
          x: originX - SINGLY_VISUAL.pointerBox.auxTargetXOffset,
          y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset
        },
        'uninitialized'
      )
    ];
    recorder.emit('Function-local pointer p_previous is initialized to NULL and p_current is declared (uninitialized)', oldNodes, {
      ptrs: initPtrsNull,
      preserveLinks: true,
      pause: true
    });

    let prevId: number | null = null;
    let curId: number | null = oldItems[0]?.id ?? null;
    let pos = 0;

    const initPtrsFirst = ptrsFor(
      prevId,
      curId,
      oldNodes,
      initPtrsNull[0],
      initPtrsNull[1],
      'null',
      curId !== null ? 'initialized' : 'null'
    );
    recorder.emitAssignment({
      beforeNodes: oldNodes,
      beforeExtra: { ptrs: initPtrsNull, preserveLinks: true },
      afterNodes: oldNodes,
      afterExtra: { ptrs: initPtrsFirst, preserveLinks: true },
      source: { kind: 'first' },
      targets: [{ kind: 'ptr', label: 'p_current' }],
      phase1Text:
        oldSize > 0
          ? 'p_first is going to be read to initialize p_current at the first node.'
          : 'p_first (NULL) is going to be read to initialize p_current.',
      phase2Text: 'p_current is selected to be updated.',
      phase3Text:
        oldSize > 0
          ? 'p_current now refers to the first node of the list.'
          : 'p_current is set to NULL because the list is empty.'
    });

    while (pos < oldSize && oldItems[pos].val <= val) {
      const oldCur = curId as number;
      const nextCur = oldItems[pos + 1]?.id ?? null;
      const prevSt: PointerRefState = pos === 0 ? 'null' : 'initialized';
      const oldPtrs = ptrsFor(prevId, curId, oldNodes, pos === 0 ? initPtrsNull[0] : null, null, prevSt, 'initialized');

      recorder.emit(`The current value (${oldItems[pos].val}) is <= ${val}, so the search advances`, oldNodes, {
        ptrs: oldPtrs,
        flashElement: oldCur,
        preserveLinks: true,
        pause: true
      });

      const prevUpdated = ptrsFor(oldCur, curId, oldNodes, oldPtrs[0], oldPtrs[1], 'initialized', 'initialized');
      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { ptrs: oldPtrs, preserveLinks: true },
        afterNodes: oldNodes,
        afterExtra: { ptrs: prevUpdated, preserveLinks: true },
        source: { kind: 'ptr', label: 'p_current' },
        targets: [{ kind: 'ptr', label: 'p_previous' }],
        phase1Text: 'p_current is going to be read to advance p_previous.',
        phase2Text: 'p_previous is selected to be updated.',
        phase3Text: 'p_previous now refers to the node just visited.'
      });

      prevId = oldCur;

      const currentUpdated = ptrsFor(
        prevId,
        nextCur,
        oldNodes,
        oldPtrs[0],
        oldPtrs[1],
        'initialized',
        nextCur !== null ? 'initialized' : 'null'
      );
      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { ptrs: prevUpdated, preserveLinks: true },
        afterNodes: oldNodes,
        afterExtra: { ptrs: currentUpdated, preserveLinks: true },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: oldCur }],
        targets: [{ kind: 'ptr', label: 'p_current' }],
        phase1Text:
          nextCur !== null
            ? 'p_current->p_next is going to be read to advance p_current.'
            : 'p_current->p_next (NULL) is going to be read to advance p_current.',
        phase2Text: 'p_current is selected to be updated.',
        phase3Text:
          nextCur === null
            ? 'p_current is now NULL: the new value belongs at the end.'
            : 'p_current now refers to the next node.'
      });

      curId = nextCur;
      pos++;

      recorder.emit('Visualization only: traversal pointer boxes are positioned for the next check.', oldNodes, {
        ptrs: ptrsFor(prevId, curId),
        preserveLinks: true,
        pause: true
      });
    }

    const curPtrFixed = curId === null ? { x: currentNullX, y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset } : null;
    const prevPtrFixed = prevId === null ? initPtrsNull[0] : null;
    const prevStateAtStop: PointerRefState = prevId === null ? 'null' : 'initialized';
    const ptrsAtStop = ptrsFor(prevId, curId, oldNodes, prevPtrFixed, curPtrFixed, prevStateAtStop, curId !== null ? 'initialized' : 'null');

    recorder.emit(
      curId !== null
        ? `The first node larger than ${val} has been found`
        : `No remaining node is greater than ${val}; insertion will be at the end`,
      oldNodes,
      {
        ptrs: ptrsAtStop,
        flashElement: curId ?? undefined,
        preserveLinks: true,
        pause: true
      }
    );

    const shiftedBeforeLink: SinglyVisualNode[] = oldItems.map((item, j) => ({
      id: item.id,
      e: item.val,
      index: j,
      x: originX + (j + (j >= pos ? 1 : 0)) * gap,
      y: originY,
      next: j < oldItems.length - 1 ? oldItems[j + 1].id : null,
      nextState: j < oldItems.length - 1 ? 'initialized' : 'null'
    }));
    const ptrsShifted = (nodes = shiftedBeforeLink) =>
      ptrsFor(prevId, curId, nodes, prevPtrFixed, curPtrFixed, prevStateAtStop, curId !== null ? 'initialized' : 'null');
    const oldFirst = oldItems[0]?.id ?? null;

    if (pos < oldSize) {
      recorder.emit('Visualization only: nodes at and after the insertion point shift right to open a gap.', shiftedBeforeLink, {
        firstId: oldFirst,
        ptrs: ptrsShifted(shiftedBeforeLink),
        preserveLinks: true,
        pause: true
      });
    }

    const pnode: SinglyAuxPointer = {
      x: originX + pos * gap - SINGLY_VISUAL.list.insertPointerXOffset,
      y: newNodeY,
      target: newId,
      state: 'initialized',
      label: 'p_node'
    };
    const newNodeFlash: SinglyVisualNode = {
      id: newId,
      e: val,
      index: undefined,
      x: originX + pos * gap,
      y: newNodeY,
      next: undefined,
      nextState: 'uninitialized',
      flashNew: true
    };

    recorder.emit('A new node is allocated (p_next is uninitialized) and p_node stores its address', [...shiftedBeforeLink, newNodeFlash], {
      pnode,
      firstId: oldFirst,
      ptrs: ptrsShifted(shiftedBeforeLink),
      preserveLinks: true,
      pause: true
    });

    const newNodeBefore: SinglyVisualNode = { ...newNodeFlash, flashNew: false };
    const newNodeLinked: SinglyVisualNode = {
      ...newNodeBefore,
      next: curId,
      nextState: curId !== null ? 'initialized' : 'null'
    };

    recorder.emitAssignment({
      beforeNodes: [...shiftedBeforeLink, newNodeBefore],
      beforeExtra: { pnode, firstId: oldFirst, ptrs: ptrsShifted(shiftedBeforeLink), preserveLinks: true },
      afterNodes: [...shiftedBeforeLink, newNodeLinked],
      afterExtra: { pnode, firstId: oldFirst, ptrs: ptrsShifted(shiftedBeforeLink), preserveLinks: true },
      accessPtr: { kind: 'pnode' },
      source: { kind: 'ptr', label: 'p_current' },
      targets: [{ kind: 'next', id: newId }],
      phase1Text: 'p_node accesses the new node and its p_next field is selected to be updated.',
      phase2Text:
        curId !== null
          ? 'p_current is read as the new value for p_node->p_next.'
          : 'p_current (NULL) is read as the new value for p_node->p_next.',
      phase3Text:
        curId !== null
          ? 'The p_next field of the new node now points to p_current.'
          : 'The p_next field of the new node is set to NULL.'
    });

    const shiftedReindexed = shiftedBeforeLink.map((n, j) => ({
      ...n,
      index: j < pos ? j : j + 1
    }));
    const newNodeIndexed: SinglyVisualNode = { ...newNodeLinked, index: pos };
    const arr = [...oldItems];
    arr.splice(pos, 0, newItem);
    const nextItems: SinglyListState = Object.freeze(arr);
    let newFirst = oldFirst ?? newId;

    if (prevId === null) {
      newFirst = newId;
      recorder.emitAssignment({
        beforeNodes: [...shiftedBeforeLink, newNodeLinked],
        beforeExtra: { pnode, firstId: oldFirst, ptrs: ptrsShifted(shiftedBeforeLink), preserveLinks: true },
        afterNodes: [...shiftedReindexed, newNodeIndexed],
        afterExtra: { pnode, firstId: newFirst, ptrs: ptrsShifted(shiftedReindexed), statsItems: nextItems, preserveLinks: true },
        source: { kind: 'pnode' },
        targets: [{ kind: 'first' }],
        phase1Text:
          oldSize === 0
            ? 'The list is empty; p_node is going to be read to update p_first.'
            : 'The value belongs at the front; p_node is going to be read to update p_first.',
        phase2Text: 'p_first is selected to be updated.',
        phase3Text: 'p_first now points to the new node.'
      });
    } else {
      const prevNode = shiftedReindexed.find(n => n.id === prevId);
      if (prevNode) {
        prevNode.next = newId;
        prevNode.nextState = 'initialized';
      }

      recorder.emitAssignment({
        beforeNodes: [...shiftedBeforeLink, newNodeLinked],
        beforeExtra: { pnode, firstId: oldFirst, ptrs: ptrsShifted(shiftedBeforeLink), preserveLinks: true },
        afterNodes: [...shiftedReindexed, newNodeIndexed],
        afterExtra: { pnode, firstId: newFirst, ptrs: ptrsShifted(shiftedReindexed), statsItems: nextItems, preserveLinks: true },
        accessPtr: { kind: 'ptr', label: 'p_previous' },
        source: { kind: 'pnode' },
        targets: [{ kind: 'next', id: prevId }],
        phase1Text: 'p_previous accesses the previous node and its p_next field is selected to be updated.',
        phase2Text: 'p_node is read as the new value for p_previous->p_next.',
        phase3Text: 'The link stored in the previous node now points to the new node.'
      });
    }

    const newUp: SinglyVisualNode = { ...newNodeIndexed, y: originY };
    recorder.emit('Visualization only: the new node is drawn inside the main visible chain.', [...shiftedReindexed, newUp], {
      pnode,
      firstId: newFirst,
      ptrs: ptrsShifted(shiftedReindexed),
      preserveLinks: true,
      pause: true
    });

    const compact = this.buildBaseNodes(nextItems, 0, originY);
    const finalPtrs = ptrsFor(
      prevId,
      curId,
      compact,
      prevPtrFixed,
      curPtrFixed,
      prevStateAtStop,
      curId !== null ? 'initialized' : 'null'
    );

    recorder.emit('The list remains sorted ascending after the insertion', compact, {
      firstId: nextItems[0]?.id ?? null,
      pnode,
      ptrs: finalPtrs,
      preserveLinks: true,
      pause: true
    });

    recorder.emit('The function-local pointers go out of scope after the operation returns.', compact, {
      firstId: nextItems[0]?.id ?? null,
      pnode,
      ptrs: finalPtrs,
      flashPNodeCross: true,
      flashAuxCross: true,
      preserveLinks: true,
      pause: true
    });

    recorder.emit('Visualization only: the completed list state is displayed.', compact, {
      firstId: nextItems[0]?.id ?? null,
      preserveLinks: true
    });

    this.items = nextItems;
  }

  get(i: number, recorder: SinglySnapshotRecorder): number {
    const items = this.items;
    const nodes = this.buildBaseNodes(items);

    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', nodes, {
      statsItems: items,
      preserveLinks: true
    });

    const initPtrUninit = this.makeAuxPtr(
      'p_current',
      undefined,
      nodes,
      {
        x: SINGLY_VISUAL.list.originX - SINGLY_VISUAL.pointerBox.auxTargetXOffset,
        y: SINGLY_VISUAL.list.originY - SINGLY_VISUAL.list.pointerTraversalYOffset
      },
      null,
      'uninitialized'
    );
    recorder.emit('Function-local pointer p_current is declared (uninitialized)', nodes, {
      ptrs: [initPtrUninit],
      preserveLinks: true,
      pause: true
    });

    let curId = items[0].id;
    recorder.emitAssignment({
      beforeNodes: nodes,
      beforeExtra: { ptrs: [initPtrUninit], preserveLinks: true },
      afterNodes: nodes,
      afterExtra: { ptrs: [this.makeAuxPtr('p_current', curId, nodes, initPtrUninit)], preserveLinks: true },
      source: { kind: 'first' },
      targets: [{ kind: 'ptr', label: 'p_current' }],
      phase1Text: 'p_first is going to be read to initialize p_current at the first node.',
      phase2Text: 'p_current is selected to be updated.',
      phase3Text: 'p_current now refers to the first node of the list.'
    });

    for (let k = 0; k < i; k++) {
      const oldPtr = this.makeAuxPtr('p_current', curId, nodes);
      const nextId = items[k + 1].id;

      recorder.emitAssignment({
        beforeNodes: nodes,
        beforeExtra: { ptrs: [oldPtr], preserveLinks: true },
        afterNodes: nodes,
        afterExtra: { ptrs: [this.makeAuxPtr('p_current', nextId, nodes, oldPtr)], preserveLinks: true },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
        targets: [{ kind: 'ptr', label: 'p_current' }],
        phase1Text: 'p_current->p_next is going to be read to advance p_current.',
        phase2Text: 'p_current is selected to be updated.',
        phase3Text: 'p_current now refers to the next node.'
      });

      curId = nextCurId(nextId);
      recorder.emit('Visualization only: the current pointer box is redrawn beside the next node.', nodes, {
        ptrs: [this.makeAuxPtr('p_current', curId, nodes)],
        preserveLinks: true,
        pause: true
      });
    }

    const found = nodes.map(n => (n.id === curId ? { ...n, flashElement: true } : n));
    recorder.emit(`The target node has been found: get(${i}) = ${items[i].val}`, found, {
      ptrs: [this.makeAuxPtr('p_current', curId, nodes)],
      preserveLinks: true,
      pause: true
    });

    recorder.emit('The function-local traversal pointer p_current is deallocated after exiting the function.', nodes, {
      ptrs: [this.makeAuxPtr('p_current', curId, nodes)],
      flashAuxCross: true,
      preserveLinks: true,
      pause: true
    });

    recorder.emit(`Visualization only: the lookup result is displayed: get(${i}) = ${items[i].val}`, nodes, {
      preserveLinks: true
    });
    return items[i].val;
  }

  set(i: number, val: number, recorder: SinglySnapshotRecorder): void {
    const oldItems = this.items;
    const nodes = this.buildBaseNodes(oldItems);
    const nextItems: SinglyListState = Object.freeze(oldItems.map((it, idx) => (idx === i ? new SinglyListNode(val, it.id) : it)));
    const updatedNodes = this.buildBaseNodes(nextItems);

    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', nodes, {
      statsItems: oldItems,
      preserveLinks: true
    });

    const initPtrUninit = this.makeAuxPtr(
      'p_current',
      undefined,
      nodes,
      {
        x: SINGLY_VISUAL.list.originX - SINGLY_VISUAL.pointerBox.auxTargetXOffset,
        y: SINGLY_VISUAL.list.originY - SINGLY_VISUAL.list.pointerTraversalYOffset
      },
      null,
      'uninitialized'
    );
    recorder.emit('Function-local pointer p_current is declared (uninitialized)', nodes, {
      ptrs: [initPtrUninit],
      preserveLinks: true,
      pause: true
    });

    let curId = oldItems[0].id;
    recorder.emitAssignment({
      beforeNodes: nodes,
      beforeExtra: { ptrs: [initPtrUninit], preserveLinks: true },
      afterNodes: nodes,
      afterExtra: { ptrs: [this.makeAuxPtr('p_current', curId, nodes, initPtrUninit)], preserveLinks: true },
      source: { kind: 'first' },
      targets: [{ kind: 'ptr', label: 'p_current' }],
      phase1Text: 'p_first is going to be read to initialize p_current at the first node.',
      phase2Text: 'p_current is selected to be updated.',
      phase3Text: 'p_current now refers to the first node of the list.'
    });

    for (let k = 0; k < i; k++) {
      const oldPtr = this.makeAuxPtr('p_current', curId, nodes);
      const nextId = oldItems[k + 1].id;

      recorder.emitAssignment({
        beforeNodes: nodes,
        beforeExtra: { ptrs: [oldPtr], preserveLinks: true },
        afterNodes: nodes,
        afterExtra: { ptrs: [this.makeAuxPtr('p_current', nextId, nodes, oldPtr)], preserveLinks: true },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
        targets: [{ kind: 'ptr', label: 'p_current' }],
        phase1Text: 'p_current->p_next is going to be read to advance p_current.',
        phase2Text: 'p_current is selected to be updated.',
        phase3Text: 'p_current now refers to the next node.'
      });

      curId = nextId;
      recorder.emit('Visualization only: the current pointer box is redrawn beside the next node.', nodes, {
        ptrs: [this.makeAuxPtr('p_current', curId, nodes)],
        preserveLinks: true,
        pause: true
      });
    }

    const before = nodes.map(n => (n.id === curId ? { ...n, flashElement: true } : n));
    recorder.emit('The target node has been located and its value will be replaced', before, {
      ptrs: [this.makeAuxPtr('p_current', curId, nodes)],
      preserveLinks: true,
      pause: true
    });

    recorder.emit(`The node value is updated to ${val}`, updatedNodes, {
      statsItems: nextItems,
      ptrs: [this.makeAuxPtr('p_current', curId, updatedNodes)],
      preserveLinks: true,
      pause: true
    });

    recorder.emit('The function-local traversal pointer p_current is deallocated after exiting the function.', updatedNodes, {
      ptrs: [this.makeAuxPtr('p_current', curId, updatedNodes)],
      flashAuxCross: true,
      preserveLinks: true,
      pause: true
    });

    recorder.emit('Visualization only: the completed list state is displayed.', updatedNodes, {
      preserveLinks: true
    });

    this.items = nextItems;
  }

  deleteAt(i: number, recorder: SinglySnapshotRecorder): number {
    const oldItems = this.items;
    const removedVal = oldItems[i].val;
    const originX = SINGLY_VISUAL.list.originX;
    const originY = SINGLY_VISUAL.list.originY;
    const oldNodes = this.buildBaseNodes(oldItems, 0, originY);
    const oldNodeMap = new Map(oldNodes.map(n => [n.id, n]));

    const makePtr = (
      label: string,
      target: number | null | undefined,
      nodes: SinglyVisualNode[],
      fixed: { x: number; y: number } | null = null,
      state: PointerRefState | undefined = undefined
    ): SinglyAuxPointer => {
      const t = (nodes || []).find(n => n.id === target);
      const oldT = target != null ? oldNodeMap.get(target) : undefined;
      const hasExplicitCoords = Boolean(!t && oldT);
      const ptrState = resolvePointerState(state, target, hasExplicitCoords);
      return {
        label,
        target,
        state: ptrState,
        x:
          fixed?.x ??
          (t
            ? t.x - SINGLY_VISUAL.pointerBox.auxTargetXOffset
            : oldT
              ? oldT.x - SINGLY_VISUAL.pointerBox.auxTargetXOffset
              : originX - SINGLY_VISUAL.list.pointerFallbackXOffset),
        y: fixed?.y ?? originY - SINGLY_VISUAL.list.pointerTraversalYOffset,
        targetX: t ? undefined : oldT?.x,
        targetY: t ? undefined : oldT?.y
      };
    };

    const ptrsFor = (
      prev: number | null | undefined,
      cur: number | null | undefined,
      nodes = oldNodes,
      fixedPrev: { x: number; y: number } | null = null,
      fixedCur: { x: number; y: number } | null = null,
      prevState: PointerRefState | undefined = undefined,
      curState: PointerRefState | undefined = undefined
    ) => [makePtr('p_previous', prev, nodes, fixedPrev, prevState), makePtr('p_current', cur, nodes, fixedCur, curState)];

    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', oldNodes, {
      statsItems: oldItems,
      preserveLinks: true
    });

    const initPtrsNull = [
      makePtr(
        'p_previous',
        null,
        oldNodes,
        {
          x: originX - SINGLY_VISUAL.list.pointerFallbackXOffset,
          y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset
        },
        'null'
      ),
      makePtr(
        'p_current',
        undefined,
        oldNodes,
        {
          x: originX - SINGLY_VISUAL.pointerBox.auxTargetXOffset,
          y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset
        },
        'uninitialized'
      )
    ];
    recorder.emit('Function-local pointer p_previous is initialized to NULL and p_current is declared (uninitialized)', oldNodes, {
      ptrs: initPtrsNull,
      preserveLinks: true,
      pause: true
    });

    let prevId: number | null = null;
    let curId = oldItems[0].id;
    const initPtrsFirst = ptrsFor(prevId, curId, oldNodes, initPtrsNull[0], initPtrsNull[1], 'null', 'initialized');
    recorder.emitAssignment({
      beforeNodes: oldNodes,
      beforeExtra: { ptrs: initPtrsNull, preserveLinks: true },
      afterNodes: oldNodes,
      afterExtra: { ptrs: initPtrsFirst, preserveLinks: true },
      source: { kind: 'first' },
      targets: [{ kind: 'ptr', label: 'p_current' }],
      phase1Text: 'p_first is going to be read to initialize p_current at the first node.',
      phase2Text: 'p_current is selected to be updated.',
      phase3Text: 'p_current now refers to the first node of the list.'
    });

    for (let k = 0; k < i; k++) {
      const oldCur = curId;
      const nextCur = oldItems[k + 1].id;
      const prevSt: PointerRefState = k === 0 ? 'null' : 'initialized';
      const oldPtrs = ptrsFor(prevId, curId, oldNodes, k === 0 ? initPtrsNull[0] : null, null, prevSt, 'initialized');

      const prevArrowUpdated = ptrsFor(oldCur, curId, oldNodes, oldPtrs[0], oldPtrs[1], 'initialized', 'initialized');
      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { ptrs: oldPtrs, preserveLinks: true },
        afterNodes: oldNodes,
        afterExtra: { ptrs: prevArrowUpdated, preserveLinks: true },
        source: { kind: 'ptr', label: 'p_current' },
        targets: [{ kind: 'ptr', label: 'p_previous' }],
        phase1Text: 'p_current is going to be read to advance p_previous.',
        phase2Text: 'p_previous is selected to be updated.',
        phase3Text: 'p_previous now refers to the current node.'
      });

      prevId = oldCur;

      const bothArrowsUpdated = ptrsFor(prevId, nextCur, oldNodes, oldPtrs[0], oldPtrs[1], 'initialized', 'initialized');
      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { ptrs: prevArrowUpdated, preserveLinks: true },
        afterNodes: oldNodes,
        afterExtra: { ptrs: bothArrowsUpdated, preserveLinks: true },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
        targets: [{ kind: 'ptr', label: 'p_current' }],
        phase1Text: 'p_current->p_next is going to be read to advance p_current.',
        phase2Text: 'p_current is selected to be updated.',
        phase3Text: 'p_current now refers to the next node.'
      });

      curId = nextCur;

      recorder.emit('Visualization only: traversal pointer boxes are redrawn in their next-step positions.', oldNodes, {
        ptrs: ptrsFor(prevId, curId),
        preserveLinks: true,
        pause: true
      });
    }

    const currentNext = oldItems[i + 1]?.id ?? null;
    const linkedNodes = oldNodes.map(n => ({ ...n }));
    const oldFirst = oldItems[0].id;
    let firstAfterLink: number | null = oldFirst;
    const needsDetour = prevId !== null && currentNext !== null;
    const firstNeedsDetour = prevId === null && currentNext !== null;
    const prevStDel: PointerRefState = prevId === null ? 'null' : 'initialized';
    const ptrsAtDelete = ptrsFor(prevId, curId, oldNodes, prevId === null ? initPtrsNull[0] : null, null, prevStDel, 'initialized');

    if (prevId === null) {
      firstAfterLink = currentNext;
      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { firstId: oldFirst, ptrs: ptrsAtDelete, preserveLinks: true },
        afterNodes: linkedNodes,
        afterExtra: {
          firstId: firstAfterLink,
          ptrs: ptrsAtDelete,
          detourPFirst: firstNeedsDetour,
          pFirstDetourAmount: firstNeedsDetour ? 1 : 0,
          preserveLinks: true
        },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
        targets: [{ kind: 'first' }],
        phase1Text:
          currentNext !== null
            ? 'p_current->p_next is going to be read to update p_first.'
            : 'p_current->p_next (NULL) is going to be read to update p_first.',
        phase2Text: 'p_first is selected to be updated.',
        phase3Text:
          currentNext !== null
            ? 'p_first now bypasses the node being removed.'
            : 'p_first is now NULL.'
      });
    } else {
      const prevNode = linkedNodes.find(n => n.id === prevId);
      if (prevNode) {
        prevNode.next = currentNext;
        prevNode.nextState = currentNext !== null ? 'initialized' : 'null';
        prevNode.detourNext = needsDetour;
        prevNode.detourAmount = needsDetour ? 1 : 0;
      }

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { firstId: oldFirst, ptrs: ptrsAtDelete, preserveLinks: true },
        afterNodes: linkedNodes,
        afterExtra: { firstId: oldFirst, ptrs: ptrsAtDelete, preserveLinks: true },
        accessPtr: { kind: 'ptr', label: 'p_previous' },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
        targets: [{ kind: 'next', id: prevId }],
        phase1Text: 'p_previous accesses the previous node and its p_next field is selected to be updated.',
        phase2Text:
          currentNext !== null
            ? 'p_current->p_next is read as the new value for p_previous->p_next.'
            : 'p_current->p_next (NULL) is read as the new value for p_previous->p_next.',
        phase3Text:
          currentNext !== null
            ? 'The previous node now links around the node being removed.'
            : 'The p_next field of the previous node is now NULL.'
      });
    }

    const crossNodes = linkedNodes.map(n => (n.id === curId ? { ...n, flashNodeCross: true } : n));
    recorder.emit('The node selected for deletion is freed', crossNodes, {
      firstId: firstAfterLink,
      ptrs: ptrsAtDelete,
      detourPFirst: firstNeedsDetour,
      pFirstDetourAmount: firstNeedsDetour ? 1 : undefined,
      preserveLinks: true,
      pause: true
    });

    const freedGoneNodes = linkedNodes.filter(n => n.id !== curId).map(n => ({ ...n }));
    const ptrsAfterFree = ptrsFor(prevId, curId, freedGoneNodes, prevId === null ? initPtrsNull[0] : null, null, prevStDel, 'initialized');
    recorder.emit('Visualization only: the freed node disappears from the drawing of heap memory.', freedGoneNodes, {
      firstId: firstAfterLink,
      ptrs: ptrsAfterFree,
      detourPFirst: firstNeedsDetour,
      pFirstDetourAmount: firstNeedsDetour ? 1 : undefined,
      preserveLinks: true,
      pause: true
    });

    const straightNodes = freedGoneNodes.map(n => (n.id === prevId ? { ...n, detourNext: needsDetour, detourAmount: 0 } : { ...n }));
    recorder.emit(
      needsDetour || firstNeedsDetour
        ? 'Visualization only: the bypass link is redrawn in its final straight shape.'
        : 'Visualization only: the remaining links are drawn in their final shape.',
      straightNodes,
      {
        firstId: firstAfterLink,
        ptrs: ptrsFor(prevId, curId, straightNodes, prevId === null ? initPtrsNull[0] : null, null, prevStDel, 'initialized'),
        detourPFirst: firstNeedsDetour,
        pFirstDetourAmount: firstNeedsDetour ? 0 : undefined,
        preserveLinks: true,
        pause: true
      }
    );

    const nextItems: SinglyListState = Object.freeze(oldItems.filter((_, idx) => idx !== i));
    const newFirst = nextItems[0]?.id ?? null;
    const compactNodes = this.buildBaseNodes(nextItems, 0, originY);
    const ptrsCompact = ptrsFor(prevId, curId, compactNodes, prevId === null ? initPtrsNull[0] : null, null, prevStDel, 'initialized');

    recorder.emit('Visualization only: remaining nodes close the visual gap and refresh displayed indices.', compactNodes, {
      statsItems: nextItems,
      firstId: newFirst,
      ptrs: ptrsCompact,
      preserveLinks: true,
      pause: true
    });

    recorder.emit('The function-local pointer variables go out of scope after the operation returns.', compactNodes, {
      firstId: newFirst,
      ptrs: ptrsCompact,
      flashAuxCross: true,
      preserveLinks: true,
      pause: true
    });

    recorder.emit('Visualization only: the completed list state is displayed.', compactNodes, {
      firstId: newFirst,
      preserveLinks: true
    });

    this.items = nextItems;
    return removedVal;
  }

  length(recorder: SinglySnapshotRecorder): number {
    const items = this.items;
    const n = items.length;
    const nodes = this.buildBaseNodes(items);
    const originX = SINGLY_VISUAL.list.originX;
    const originY = SINGLY_VISUAL.list.originY;

    const lengthBox = (count: number): SinglyLengthBox => ({
      x: SINGLY_VISUAL.struct.x,
      y: SINGLY_VISUAL.list.lengthBoxY,
      value: count,
      label: 'size'
    });
    const currentNullX = originX + n * SINGLY_VISUAL.node.step - SINGLY_VISUAL.list.nullPointerXOffset;
    const makePtr = (
      target: number | null | undefined,
      fixed: { x: number; y: number } | null = null,
      state: PointerRefState | undefined = undefined
    ) =>
      this.makeAuxPtr(
        'p_current',
        target,
        nodes,
        fixed,
        target === null || target === undefined ? currentNullX : originX - SINGLY_VISUAL.list.pointerFallbackXOffset,
        state
      );

    recorder.emit('Visualization only: the current list state is displayed before counting.', nodes, {
      statsItems: items,
      lengthBox: lengthBox(0),
      preserveLinks: true
    });

    const initPtrUninit = makePtr(
      undefined,
      {
        x: originX - SINGLY_VISUAL.pointerBox.auxTargetXOffset,
        y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset
      },
      'uninitialized'
    );
    recorder.emit('Function-local pointer p_current is declared (uninitialized); size = 0', nodes, {
      ptrs: [initPtrUninit],
      lengthBox: lengthBox(0),
      preserveLinks: true,
      pause: true
    });

    const firstTarget = items[0]?.id ?? null;
    recorder.emitAssignment({
      beforeNodes: nodes,
      beforeExtra: { ptrs: [initPtrUninit], lengthBox: lengthBox(0), preserveLinks: true },
      afterNodes: nodes,
      afterExtra: {
        ptrs: [makePtr(firstTarget, initPtrUninit, firstTarget !== null ? 'initialized' : 'null')],
        lengthBox: lengthBox(0),
        preserveLinks: true
      },
      source: { kind: 'first' },
      targets: [{ kind: 'ptr', label: 'p_current' }],
      phase1Text:
        n > 0
          ? 'p_first is going to be read to initialize p_current at the first node.'
          : 'p_first (NULL) is going to be read to initialize p_current.',
      phase2Text: 'p_current is selected to be updated.',
      phase3Text:
        n > 0
          ? 'p_current now refers to the first node; size = 0.'
          : 'p_current is NULL (empty list); size = 0.'
    });

    if (n === 0) {
      const initPtrNull = makePtr(null, initPtrUninit, 'null');
      recorder.emit('The loop is not entered; the final size is 0', nodes, {
        ptrs: [initPtrNull],
        lengthBox: lengthBox(0),
        preserveLinks: true,
        pause: true
      });
      recorder.emit('The function-local pointer p_current is deallocated after exiting the function', nodes, {
        ptrs: [initPtrNull],
        lengthBox: lengthBox(0),
        flashAuxCross: true,
        preserveLinks: true,
        pause: true
      });
      recorder.emit('Visualization only: the computed size remains visible briefly: 0', nodes, {
        lengthBox: lengthBox(0),
        preserveLinks: true,
        pause: true
      });
      recorder.emit('Visualization only: the temporary size display is removed from the drawing.', nodes, {
        preserveLinks: true
      });
      return 0;
    }

    let curId: number | null = items[0].id;
    let count = 0;

    for (let k = 0; k < n; k++) {
      const currentPtr = makePtr(curId);
      count++;
      recorder.emit(
        `A node is visited; size becomes ${count}`,
        nodes.map(nd => (nd.id === curId ? { ...nd, flashElement: true } : nd)),
        {
          ptrs: [currentPtr],
          lengthBox: lengthBox(count),
          preserveLinks: true,
          pause: true
        }
      );

      const nextId = items[k + 1]?.id ?? null;
      const nextPtr = makePtr(nextId, currentPtr, nextId !== null ? 'initialized' : 'null');

      recorder.emitAssignment({
        beforeNodes: nodes,
        beforeExtra: { ptrs: [currentPtr], lengthBox: lengthBox(count), preserveLinks: true },
        afterNodes: nodes,
        afterExtra: { ptrs: [nextPtr], lengthBox: lengthBox(count), preserveLinks: true },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId as number }],
        targets: [{ kind: 'ptr', label: 'p_current' }],
        phase1Text:
          nextId !== null
            ? 'p_current->p_next is going to be read to advance p_current.'
            : 'p_current->p_next (NULL) is going to be read to advance p_current.',
        phase2Text: 'p_current is selected to be updated.',
        phase3Text:
          nextId === null
            ? 'p_current is now NULL; no more nodes remain.'
            : 'p_current now refers to the next node.'
      });

      curId = nextId;
      if (curId !== null) {
        recorder.emit(`Visualization only: p_current box is redrawn beside the next node (size = ${count}).`, nodes, {
          ptrs: [makePtr(curId)],
          lengthBox: lengthBox(count),
          preserveLinks: true,
          pause: true
        });
      }
    }

    const finalPtr = makePtr(null, null, 'null');
    recorder.emit(`No more nodes remain; the final size is ${count}`, nodes, {
      ptrs: [finalPtr],
      lengthBox: lengthBox(count),
      preserveLinks: true,
      pause: true
    });
    recorder.emit('The function-local pointer p_current is deallocated after exiting the function', nodes, {
      ptrs: [finalPtr],
      lengthBox: lengthBox(count),
      flashAuxCross: true,
      preserveLinks: true,
      pause: true
    });
    recorder.emit(`Visualization only: the computed size remains visible briefly: ${count}`, nodes, {
      lengthBox: lengthBox(count),
      preserveLinks: true,
      pause: true
    });
    recorder.emit('Visualization only: the temporary size display is removed from the drawing.', nodes, {
      preserveLinks: true
    });

    return count;
  }

  clear(recorder: SinglySnapshotRecorder): void {
    const oldItems = this.items;
    const oldSize = oldItems.length;
    const originX = SINGLY_VISUAL.list.originX;
    const originY = SINGLY_VISUAL.list.originY;
    const cell = SINGLY_VISUAL.node.cell;
    const originalNodes = this.buildBaseNodes(oldItems, 0, originY);
    const oldNodeMap = new Map(originalNodes.map(n => [n.id, n]));
    const oldFirstId = oldItems[0]?.id ?? null;
    const oldFirstNode = originalNodes[0] ?? null;

    const firstDanglingTarget = oldFirstNode
      ? {
          firstTargetX: oldFirstNode.x,
          firstTargetY: oldFirstNode.y + cell / 2
        }
      : {};

    const firstRef = (): SinglySnapshotExtra => ({ firstId: oldFirstId, preserveLinks: true });
    const firstDanglingRef = (): SinglySnapshotExtra => ({
      firstId: oldFirstId,
      firstDangling: true,
      ...firstDanglingTarget,
      preserveLinks: true
    });

    const currentNullX = originX + Math.max(oldSize, 1) * SINGLY_VISUAL.node.step - SINGLY_VISUAL.list.nullPointerXOffset;
    const makePtr = (
      label: string,
      target: number | null | undefined,
      nodes: SinglyVisualNode[],
      fixed: { x: number; y: number } | null = null,
      state: PointerRefState | undefined = undefined
    ): SinglyAuxPointer => {
      const fallback =
        target === null || target === undefined
          ? label === 'p_current'
            ? currentNullX
            : originX - SINGLY_VISUAL.list.nullPointerFallbackXOffset
          : originX - SINGLY_VISUAL.list.pointerFallbackXOffset;
      const stillVisible = (nodes || []).some(n => n.id === target);
      const oldNode = target != null ? oldNodeMap.get(target) : undefined;
      const isDangling = Boolean(target !== undefined && target !== null && !stillVisible && oldNode);
      const ptr = this.makeAuxPtr(label, target, nodes, fixed, fallback, isDangling ? 'initialized' : state);
      if (isDangling && oldNode) {
        ptr.targetX = oldNode.x;
        ptr.targetY = oldNode.y;
        ptr.dangling = true;
      }
      return ptr;
    };
    const pToDeleteAt = (
      pCurrentPtr: SinglyAuxPointer,
      target: number | null | undefined,
      nodes: SinglyVisualNode[],
      state: PointerRefState | undefined = undefined
    ) =>
      makePtr(
        'p_delete',
        target,
        nodes,
        {
          x: pCurrentPtr.x - SINGLY_VISUAL.list.toDeleteXOffsetFromCurrent,
          y: pCurrentPtr.y
        },
        state
      );
    const compactRemaining = (startIndex: number): SinglyVisualNode[] =>
      oldItems.slice(startIndex).map((item, j) => ({
        id: item.id,
        e: item.val,
        index: startIndex + j,
        x: originX + (startIndex + j) * SINGLY_VISUAL.node.step,
        y: originY,
        next: startIndex + j < oldItems.length - 1 ? oldItems[startIndex + j + 1].id : null,
        nextState: startIndex + j < oldItems.length - 1 ? 'initialized' : 'null'
      }));

    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', originalNodes, {
      ...firstRef(),
      statsItems: oldItems
    });

    const initCurrentUninit = makePtr(
      'p_current',
      undefined,
      originalNodes,
      {
        x: originX - SINGLY_VISUAL.pointerBox.auxTargetXOffset,
        y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset
      },
      'uninitialized'
    );
    const initDeleteNull = pToDeleteAt(initCurrentUninit, null, originalNodes, 'null');

    recorder.emit('Function-local pointer p_delete is initialized to NULL and p_current is declared (uninitialized)', originalNodes, {
      ...firstRef(),
      ptrs: [initCurrentUninit, initDeleteNull],
      pause: true
    });

    const pCurrentAtFirst = makePtr('p_current', oldFirstId, originalNodes, initCurrentUninit, oldFirstId !== null ? 'initialized' : 'null');
    const pDeleteAtFirst = pToDeleteAt(pCurrentAtFirst, null, originalNodes, 'null');

    recorder.emitAssignment({
      beforeNodes: originalNodes,
      beforeExtra: { ...firstRef(), ptrs: [initCurrentUninit, initDeleteNull] },
      afterNodes: originalNodes,
      afterExtra: { ...firstRef(), ptrs: [pCurrentAtFirst, pDeleteAtFirst] },
      source: { kind: 'first' },
      targets: [{ kind: 'ptr', label: 'p_current' }],
      phase1Text:
        oldSize > 0
          ? 'p_first is going to be read to initialize p_current.'
          : 'p_first (NULL) is going to be read to initialize p_current.',
      phase2Text: 'p_current is selected to be updated.',
      phase3Text:
        oldSize > 0
          ? 'p_current now refers to the first node of the list.'
          : 'p_current is set to NULL because the list is empty.'
    });

    if (oldSize === 0) {
      recorder.emit('The traversal pointer p_current is NULL, so the freeing loop is not entered', originalNodes, {
        firstId: null,
        ptrs: [pCurrentAtFirst, pDeleteAtFirst],
        preserveLinks: true,
        pause: true
      });
      recorder.emit('p_first is already NULL', originalNodes, {
        firstId: null,
        flashPFirst: true,
        ptrs: [pCurrentAtFirst, pDeleteAtFirst],
        preserveLinks: true,
        pause: true
      });
      recorder.emit('The function-local pointers are deallocated after exiting the function', originalNodes, {
        firstId: null,
        ptrs: [pCurrentAtFirst, pDeleteAtFirst],
        flashPtrCross: ['p_current', 'p_delete'],
        preserveLinks: true,
        pause: true
      });
      recorder.emit('Visualization only: the completed list state is displayed.', [], {
        firstId: null,
        statsItems: EMPTY_SLL_ITEMS,
        preserveLinks: true
      });
      return;
    }

    let pToDeleteValue: number | null = null;

    for (let k = 0; k < oldSize; k++) {
      const curId = oldItems[k].id;
      const nextId = oldItems[k + 1]?.id ?? null;
      const visibleNodes = compactRemaining(k);
      const firstState = k === 0 ? firstRef() : firstDanglingRef();
      const pCurrent = makePtr('p_current', curId, visibleNodes);
      const delStateBefore: PointerRefState = pToDeleteValue === null ? 'null' : 'initialized';
      const pToDeleteBefore = pToDeleteAt(pCurrent, pToDeleteValue, visibleNodes, delStateBefore);

      recorder.emit('Loop test: p_current is not NULL', visibleNodes, {
        ...firstState,
        ptrs: [pCurrent, pToDeleteBefore],
        pause: true
      });

      pToDeleteValue = curId;
      const pToDeleteAssigned = pToDeleteAt(pCurrent, pToDeleteValue, visibleNodes, 'initialized');

      recorder.emitAssignment({
        beforeNodes: visibleNodes,
        beforeExtra: { ...firstState, ptrs: [pCurrent, pToDeleteBefore] },
        afterNodes: visibleNodes,
        afterExtra: { ...firstState, ptrs: [pCurrent, pToDeleteAssigned] },
        source: { kind: 'ptr', label: 'p_current' },
        targets: [{ kind: 'ptr', label: 'p_delete' }],
        phase1Text: 'p_current is going to be read to update p_delete.',
        phase2Text: 'p_delete is selected to be updated.',
        phase3Text: 'p_delete now points to the node selected to be freed.'
      });

      const pMoving = makePtr('p_current', nextId, visibleNodes, pCurrent, nextId !== null ? 'initialized' : 'null');
      recorder.emitAssignment({
        beforeNodes: visibleNodes,
        beforeExtra: { ...firstState, ptrs: [pCurrent, pToDeleteAssigned] },
        afterNodes: visibleNodes,
        afterExtra: { ...firstState, ptrs: [pMoving, pToDeleteAssigned] },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
        targets: [{ kind: 'ptr', label: 'p_current' }],
        phase1Text:
          nextId !== null
            ? 'p_current->p_next is going to be read to advance p_current before freeing.'
            : 'p_current->p_next (NULL) is going to be read to advance p_current before freeing.',
        phase2Text: 'p_current is selected to be updated.',
        phase3Text:
          nextId === null
            ? 'p_current is now NULL; this is the last node to free.'
            : 'p_current now points to the next node.'
      });

      const pNext = makePtr('p_current', nextId, visibleNodes, null, nextId !== null ? 'initialized' : 'null');
      const pToDeleteLeftOfP = pToDeleteAt(pNext, pToDeleteValue, visibleNodes, 'initialized');
      recorder.emit('Visualization only: traversal pointer boxes are aligned for freeing.', visibleNodes, {
        ...firstState,
        ptrs: [pNext, pToDeleteLeftOfP],
        pause: true
      });

      const crossedNodes = visibleNodes.map(n => (n.id === curId ? { ...n, flashNodeCross: true } : n));
      recorder.emit('The node pointed by p_delete is freed; p_delete becomes dangling', crossedNodes, {
        ...firstState,
        ptrs: [pNext, pToDeleteLeftOfP],
        pause: true
      });

      const remainingNodes = compactRemaining(k + 1);
      const pAfterFree = makePtr('p_current', nextId, remainingNodes, null, nextId !== null ? 'initialized' : 'null');
      const pToDeleteAfterFree = pToDeleteAt(pAfterFree, pToDeleteValue, remainingNodes, 'initialized');
      recorder.emit(
        'Visualization only: the freed node disappears from the drawing; p_first and p_delete show dangling references.',
        remainingNodes,
        {
          ...firstDanglingRef(),
          ptrs: [pAfterFree, pToDeleteAfterFree],
          pause: true
        }
      );
    }

    const nullPtr = makePtr(
      'p_current',
      null,
      [],
      {
        x: currentNullX,
        y: originY - SINGLY_VISUAL.list.pointerTraversalYOffset
      },
      'null'
    );
    const pToDeleteFinal = pToDeleteAt(nullPtr, pToDeleteValue, [], 'initialized');

    recorder.emit('All nodes have been freed; p_current is NULL and p_first, p_delete are still dangling', [], {
      ...firstDanglingRef(),
      ptrs: [nullPtr, pToDeleteFinal],
      pause: true
    });
    recorder.emit('The first-node pointer p_first is cleared so the list becomes empty', [], {
      ...firstDanglingRef(),
      ptrs: [nullPtr, pToDeleteFinal],
      flashPFirst: true,
      pause: true
    });
    recorder.emit('p_first now represents an empty list (NULL)', [], {
      firstId: null,
      statsItems: EMPTY_SLL_ITEMS,
      ptrs: [nullPtr, pToDeleteFinal],
      preserveLinks: true,
      pause: true
    });
    recorder.emit('The function-local pointers p_current and p_delete are deallocated after exiting the function', [], {
      firstId: null,
      ptrs: [nullPtr, pToDeleteFinal],
      flashPtrCross: ['p_current', 'p_delete'],
      preserveLinks: true,
      pause: true
    });
    recorder.emit('Visualization only: the completed list state is displayed.', [], {
      firstId: null,
      statsItems: EMPTY_SLL_ITEMS,
      preserveLinks: true
    });

    this.items = EMPTY_SLL_ITEMS;
  }
}

function nextCurId(id: number): number {
  return id;
}
