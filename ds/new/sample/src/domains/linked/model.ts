import type { TraceSnapshot } from '../../core/types';
import {
  EMPTY_SLL_ITEMS,
  SINGLY_VISUAL,
  SinglyListNode,
  SinglySnapshotRecorder,
  type SinglyAuxPointer,
  type SinglyListState,
  type SinglyRefTarget,
  type SinglySnapshotExtra,
  type SinglyTraceMeta,
  type SinglyVisualNode
} from '../singly/model';

export const LINKED_VISUAL = Object.freeze({
  ...SINGLY_VISUAL,
  list: Object.freeze({
    ...SINGLY_VISUAL.list,
    tempY: 78,
    tempNodeYOffset: 120,
    pointerFallbackXOffset: 180
  }),
  struct: Object.freeze({
    ...SINGLY_VISUAL.struct,
    listLabelOffsetX: 145,
    listLabelOffsetY: 62,
    listPointerBoxOffsetX: 125,
    listPointerBoxOffsetY: 108,
    listPointerDotOffsetX: 96,
    listPointerDotOffsetY: 79,
    listPointerArrowTargetYOffset: 8,
    lastArrowTargetYFactor: 1
  }),
  pointerBox: Object.freeze({
    ...SINGLY_VISUAL.pointerBox,
    width: 60,
    centerX: 30,
    auxLabelYOffset: 10,
    auxTargetXOffset: 50
  }),
  stroke: Object.freeze({ ...SINGLY_VISUAL.stroke, lastArrowHorizontalOffset: 24 }),
  fonts: Object.freeze({ ...SINGLY_VISUAL.fonts, pointerLabel: '23px monospace' }),
  random: Object.freeze({ ...SINGLY_VISUAL.random, sortedProbability: 0.33 })
});

export interface LinkedTraceMeta extends SinglyTraceMeta {
  lastId: number | null;
  size: number;
  redPLast?: boolean;
  greenPLast?: boolean;
  greenPList?: boolean;
  flashPLast?: boolean;
  flashSize?: boolean;
  straightPLastArrow?: boolean;
  keepCurvedPLastArrow?: boolean;
  lastDangling?: boolean;
  lastTargetX?: number;
  lastTargetY?: number;
}

type LinkedExtra = SinglySnapshotExtra & Partial<Omit<LinkedTraceMeta, keyof SinglyTraceMeta>>;
type LinkedRef = SinglyRefTarget | { kind: 'last' } | { kind: 'plist' };
type LinkedSnapshot = TraceSnapshot<SinglyListState, LinkedTraceMeta>;

export class LinkedSnapshotRecorder {
  readonly snapshots: LinkedSnapshot[] = [];
  private readonly base: SinglySnapshotRecorder;

  constructor(items: SinglyListState = EMPTY_SLL_ITEMS) {
    this.base = new SinglySnapshotRecorder(items);
  }

  buildSnap(text: string, nodes: SinglyVisualNode[], extra: LinkedExtra = {}): LinkedSnapshot {
    const snapshot = this.base.buildSnap(text, nodes, extra);
    return {
      ...snapshot,
      meta: {
        ...snapshot.meta,
        lastId: extra.lastId !== undefined ? extra.lastId : snapshot.meta.nodes.at(-1)?.id ?? null,
        size: extra.size ?? snapshot.meta.nodes.length,
        redPLast: extra.redPLast,
        greenPLast: extra.greenPLast,
        greenPList: extra.greenPList,
        flashPLast: extra.flashPLast,
        flashSize: extra.flashSize,
        straightPLastArrow: extra.straightPLastArrow,
        keepCurvedPLastArrow: extra.keepCurvedPLastArrow,
        lastDangling: extra.lastDangling,
        lastTargetX: extra.lastTargetX,
        lastTargetY: extra.lastTargetY
      }
    };
  }

  emit(text: string, nodes: SinglyVisualNode[], extra: LinkedExtra = {}): void {
    this.snapshots.push(this.buildSnap(text, nodes, extra));
  }

  private clone(snapshot: LinkedSnapshot): LinkedSnapshot {
    return { ...snapshot, meta: { ...snapshot.meta, ...this.base.cloneSnap(snapshot).meta } };
  }

  private color(meta: LinkedTraceMeta, ref: LinkedRef, color: 'green' | 'red'): void {
    if (ref.kind === 'last') {
      if (color === 'green') meta.greenPLast = true;
      else meta.redPLast = true;
    } else if (ref.kind === 'plist') {
      if (color === 'green') meta.greenPList = true;
    } else {
      this.base.applyColor(meta, ref, color);
    }
  }

  private flash(meta: LinkedTraceMeta, ref: LinkedRef): void {
    if (ref.kind === 'last') meta.flashPLast = true;
    else if (ref.kind !== 'plist') this.base.applyFlash(meta, ref);
  }

  emitAssignment(params: {
    beforeNodes: SinglyVisualNode[];
    beforeExtra: LinkedExtra;
    afterNodes: SinglyVisualNode[];
    afterExtra: LinkedExtra;
    access?: LinkedRef[];
    source: LinkedRef[];
    targets: LinkedRef[];
    texts: [string, string, string];
  }): void {
    const before = this.buildSnap(params.texts[0], params.beforeNodes, {
      ...params.beforeExtra, visualOnly: false, pause: true
    });
    const after = this.buildSnap(params.texts[2], params.afterNodes, {
      ...params.afterExtra, visualOnly: false, pause: true
    });
    const p1 = this.clone(before);
    (params.access ?? params.source).forEach(ref => this.color(p1.meta, ref, 'green'));
    if (params.access) params.targets.forEach(ref => this.flash(p1.meta, ref));

    const p2 = this.clone(before);
    p2.text = params.texts[1];
    params.access?.forEach(ref => this.color(p2.meta, ref, 'green'));
    params.source.forEach(ref => this.color(p2.meta, ref, 'green'));
    params.targets.forEach(ref => this.flash(p2.meta, ref));

    const p3 = this.clone(after);
    params.access?.forEach(ref => this.color(p3.meta, ref, 'green'));
    params.source.forEach(ref => this.color(p3.meta, ref, 'green'));
    params.targets.forEach(ref => this.color(p3.meta, ref, 'red'));

    const p4 = this.clone(after);
    p4.visualOnly = true;
    p4.keepStatus = true;
    p4.pause = false;
    this.snapshots.push(p1, p2, p3, p4);
  }
}

export class LinkedListModel {
  items: SinglyListState;

  constructor(items: SinglyListState = EMPTY_SLL_ITEMS) {
    this.items = items;
  }

  buildBaseNodes(items: SinglyListState = this.items, shift = 0): SinglyVisualNode[] {
    return items.map((item, index) => ({
      id: item.id,
      e: item.val,
      index,
      x: LINKED_VISUAL.list.originX + shift + index * LINKED_VISUAL.node.step,
      y: LINKED_VISUAL.list.originY,
      next: items[index + 1]?.id ?? null,
      nextState: index + 1 < items.length ? 'initialized' : 'null'
    }));
  }

  private currentPointer(target: number | undefined, nodes: SinglyVisualNode[], fixed?: SinglyAuxPointer): SinglyAuxPointer {
    const node = nodes.find(n => n.id === target);
    return {
      label: 'p_current', target, state: target === undefined ? 'uninitialized' : 'initialized',
      x: fixed?.x ?? (node?.x ?? LINKED_VISUAL.list.originX) - LINKED_VISUAL.pointerBox.auxTargetXOffset,
      y: fixed?.y ?? LINKED_VISUAL.list.originY - LINKED_VISUAL.list.pointerTraversalYOffset
    };
  }

  private traversalPointer(
    label: string, target: number | null | undefined, nodes: SinglyVisualNode[],
    fixed?: SinglyAuxPointer, originalNodes = nodes
  ): SinglyAuxPointer {
    const node = nodes.find(n => n.id === target);
    const oldNode = originalNodes.find(n => n.id === target);
    return {
      label, target,
      state: target === undefined ? 'uninitialized' : target === null ? 'null' : 'initialized',
      x: fixed?.x ?? ((node ?? oldNode)?.x ?? LINKED_VISUAL.list.originX - LINKED_VISUAL.list.pointerFallbackXOffset + LINKED_VISUAL.pointerBox.auxTargetXOffset) - LINKED_VISUAL.pointerBox.auxTargetXOffset,
      y: fixed?.y ?? LINKED_VISUAL.list.originY - LINKED_VISUAL.list.pointerTraversalYOffset,
      ...(!node && oldNode ? { targetX: oldNode.x, targetY: oldNode.y, dangling: true } : {})
    };
  }

  private traversePair(index: number, nodes: SinglyVisualNode[], recorder: LinkedSnapshotRecorder): SinglyAuxPointer[] {
    const size = this.items.length;
    const initialPrevious = this.traversalPointer('p_previous', null, nodes);
    const initialCurrent = this.traversalPointer('p_current', undefined, nodes, {
      label: 'p_current', target: undefined, x: LINKED_VISUAL.list.originX - LINKED_VISUAL.pointerBox.auxTargetXOffset,
      y: LINKED_VISUAL.list.originY - LINKED_VISUAL.list.pointerTraversalYOffset
    });
    const initial = [initialPrevious, initialCurrent];
    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', nodes,
      { size, statsItems: this.items, preserveLinks: true });
    recorder.emit('Function-local pointer p_previous is created as NULL and p_current is uninitialized', nodes,
      { size, ptrs: initial, preserveLinks: true, pause: true });
    let prev: number | null = null;
    let current = this.items[0].id;
    let ptrs = [initialPrevious, this.traversalPointer('p_current', current, nodes, initialCurrent)];
    recorder.emitAssignment({
      beforeNodes: nodes, beforeExtra: { size, ptrs: initial, preserveLinks: true },
      afterNodes: nodes, afterExtra: { size, ptrs, preserveLinks: true },
      source: [{ kind: 'plist' }, { kind: 'first' }], targets: [{ kind: 'ptr', label: 'p_current' }],
      texts: ['p_list->p_first is going to be read to initialize p_current at the first node.',
        'p_current is selected to be updated.', 'p_current now refers to the first node of the list.']
    });
    for (let k = 0; k < index; k++) {
      const oldPtrs = [
        this.traversalPointer('p_previous', prev, nodes, prev === null ? initialPrevious : undefined),
        this.traversalPointer('p_current', current, nodes)
      ];
      const prevUpdated = [this.traversalPointer('p_previous', current, nodes, oldPtrs[0]), oldPtrs[1]];
      recorder.emitAssignment({
        beforeNodes: nodes, beforeExtra: { size, ptrs: oldPtrs, preserveLinks: true },
        afterNodes: nodes, afterExtra: { size, ptrs: prevUpdated, preserveLinks: true },
        source: [{ kind: 'ptr', label: 'p_current' }], targets: [{ kind: 'ptr', label: 'p_previous' }],
        texts: ['p_current is going to be read to advance p_previous.',
          'p_previous is selected to be updated.', 'p_previous now refers to the current node.']
      });
      const next = this.items[k + 1].id;
      const bothUpdated = [prevUpdated[0], this.traversalPointer('p_current', next, nodes, oldPtrs[1])];
      recorder.emitAssignment({
        beforeNodes: nodes, beforeExtra: { size, ptrs: prevUpdated, preserveLinks: true },
        afterNodes: nodes, afterExtra: { size, ptrs: bothUpdated, preserveLinks: true },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: current }],
        targets: [{ kind: 'ptr', label: 'p_current' }],
        texts: ['p_current->p_next is going to be read to advance p_current.',
          'p_current is selected to be updated.', 'p_current now refers to the next node.']
      });
      prev = current;
      current = next;
      ptrs = [this.traversalPointer('p_previous', prev, nodes), this.traversalPointer('p_current', current, nodes)];
      recorder.emit('Visualization only: traversal pointer boxes are redrawn in their next-step positions.', nodes,
        { size, ptrs, preserveLinks: true, pause: true });
    }
    return ptrs;
  }

  insert(index: number, value: number, recorder: LinkedSnapshotRecorder): void {
    const old = this.items;
    if (!Number.isInteger(index) || index < 0 || index > old.length) throw new RangeError(`Index ${index} is out of range`);
    if (index === 0) return this.prepend(value, recorder);
    if (index === old.length) return this.append(value, recorder);

    const nodes = this.buildBaseNodes(old);
    this.traversePair(index, nodes, recorder);
    const size = old.length;
    const item = new SinglyListNode(value);
    const previousId = old[index - 1].id;
    const currentId = old[index].id;
    const shifted = nodes.map((node, i) => ({ ...node, x: node.x + (i >= index ? LINKED_VISUAL.node.step : 0) }));
    const ptrsFor = (ns: SinglyVisualNode[]) => [
      this.traversalPointer('p_previous', previousId, ns), this.traversalPointer('p_current', currentId, ns)
    ];
    const base = { size, firstId: old[0].id, lastId: old.at(-1)!.id, preserveLinks: true };
    recorder.emit('Visualization only: nodes from the insertion point are shifted on the canvas to open a gap.', shifted,
      { ...base, ptrs: ptrsFor(shifted), pause: true });
    const x = LINKED_VISUAL.list.originX + index * LINKED_VISUAL.node.step;
    const y = LINKED_VISUAL.list.originY + LINKED_VISUAL.list.tempNodeYOffset;
    const pnode: SinglyAuxPointer = { label: 'p_node', x: x - LINKED_VISUAL.list.insertPointerXOffset, y, target: item.id, state: 'initialized' };
    const allocated: SinglyVisualNode = { id: item.id, e: value, x, y, next: undefined, nextState: 'uninitialized', flashNew: true };
    const extra = { ...base, pnode, ptrs: ptrsFor(shifted) };
    recorder.emit('A new node is allocated (p_next is uninitialized) and p_node stores its address',
      [...shifted, allocated], { ...extra, pause: true });
    const unlinked = { ...allocated, flashNew: false };
    const linked: SinglyVisualNode = { ...unlinked, next: currentId, nextState: 'initialized' };
    recorder.emitAssignment({
      beforeNodes: [...shifted, unlinked], beforeExtra: extra, afterNodes: [...shifted, linked], afterExtra: extra,
      access: [{ kind: 'pnode' }], source: [{ kind: 'ptr', label: 'p_current' }], targets: [{ kind: 'next', id: item.id }],
      texts: ['p_node accesses the new node and its p_next field is selected to be updated.',
        'p_current is read as the new value for p_node->p_next.', 'The p_next field of the new node now points to the node that will follow it.']
    });
    const reindexed = shifted.map((node, i) => ({
      ...node, index: i < index ? i : i + 1,
      ...(node.id === previousId ? { next: item.id, nextState: 'initialized' as const } : {})
    }));
    const indexed = { ...linked, index };
    recorder.emitAssignment({
      beforeNodes: [...shifted, linked], beforeExtra: extra,
      afterNodes: [...reindexed, indexed], afterExtra: { ...base, pnode, ptrs: ptrsFor(reindexed) },
      access: [{ kind: 'ptr', label: 'p_previous' }], source: [{ kind: 'pnode' }], targets: [{ kind: 'next', id: previousId }],
      texts: ['p_previous accesses the previous node and its p_next field is selected to be updated.',
        'p_node is read as the new value for p_previous->p_next.', 'The previous node now points to the new node.']
    });
    const finalNodes = [...reindexed, { ...indexed, y: LINKED_VISUAL.list.originY }];
    const next = Object.freeze([...old.slice(0, index), item, ...old.slice(index)]);
    const finalExtra = { ...base, pnode, ptrs: ptrsFor(reindexed) };
    recorder.emit('Visualization only: the new node is drawn in the main list sequence.', finalNodes, { ...finalExtra, pause: true });
    recorder.emit('Visualization only: the size field is highlighted before the algorithm updates it.', finalNodes,
      { ...finalExtra, flashSize: true, pause: true });
    recorder.emit('The list size increases by one', finalNodes, { ...finalExtra, size: next.length, statsItems: next, pause: true });
    recorder.emit('The function-local pointer variables go out of scope after the operation returns.', finalNodes,
      { ...finalExtra, size: next.length, flashPNodeCross: true, flashAuxCross: true, pause: true });
    recorder.emit('Visualization only: the completed list state is displayed.', finalNodes,
      { ...base, size: next.length });
    this.items = next;
  }

  deleteAt(index: number, recorder: LinkedSnapshotRecorder): number {
    const old = this.items;
    if (!Number.isInteger(index) || index < 0 || index >= old.length) throw new RangeError(`Index ${index} is out of range`);
    const nodes = this.buildBaseNodes(old);
    const ptrs = this.traversePair(index, nodes, recorder);
    const size = old.length;
    const current = old[index];
    const prev = old[index - 1]?.id ?? null;
    const after = old[index + 1]?.id ?? null;
    const first = old[0].id;
    const last = old.at(-1)!.id;
    const detourFirst = prev === null && after !== null;
    const detourNext = prev !== null && after !== null;
    const before = { size, firstId: first, lastId: last, ptrs, preserveLinks: true };
    const linked = nodes.map(node => node.id === prev
      ? { ...node, next: after, nextState: after === null ? 'null' as const : 'initialized' as const,
          detourNext, detourAmount: detourNext ? 1 : 0 }
      : { ...node });
    const afterLink = {
      ...before, firstId: prev === null ? after : first,
      detourPFirst: detourFirst, pFirstDetourAmount: detourFirst ? 1 : 0
    };
    recorder.emitAssignment({
      beforeNodes: nodes, beforeExtra: before, afterNodes: linked, afterExtra: afterLink,
      access: prev === null ? undefined : [{ kind: 'ptr', label: 'p_previous' }],
      source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: current.id }],
      targets: prev === null ? [{ kind: 'first' }] : [{ kind: 'next', id: prev }],
      texts: prev === null
        ? [`p_current->p_next${after === null ? ' (NULL)' : ''} is going to be read to update p_first.`,
          'p_first is selected to be updated.', after === null ? 'p_first is now NULL.' : 'p_first now bypasses the node being removed.']
        : ['p_previous accesses the previous node and its p_next field is selected to be updated.',
          `p_current->p_next${after === null ? ' (NULL)' : ''} is read as the new value for p_previous->p_next.`,
          after === null ? 'The p_next field of the previous node is now NULL.' : 'The previous node now links around the node being removed.']
    });
    const postLink = { ...afterLink, lastId: current.id === last ? prev : last };
    if (current.id === last) recorder.emitAssignment({
      beforeNodes: linked, beforeExtra: afterLink, afterNodes: linked, afterExtra: postLink,
      source: [{ kind: 'ptr', label: 'p_previous' }], targets: [{ kind: 'last' }],
      texts: [prev === null ? 'The only node is being removed; p_previous (NULL) is going to be read to update p_last.'
        : 'The tail is being removed; p_previous is going to be read to update p_last.',
        'p_last is selected to be updated.', prev === null ? 'p_last is now NULL.'
          : 'p_last now points to the previous node, which becomes the last node.']
    });
    const curvedLast = size === 2 && detourFirst;
    const freeing = { ...postLink, keepCurvedPLastArrow: curvedLast };
    recorder.emit('The node selected for deletion is freed',
      linked.map(node => node.id === current.id ? { ...node, flashNodeCross: true } : node), { ...freeing, pause: true });
    const remaining = linked.filter(node => node.id !== current.id);
    const pointersFor = (ns: SinglyVisualNode[]) => [
      this.traversalPointer('p_previous', prev, ns, prev === null ? ptrs[0] : undefined, nodes),
      this.traversalPointer('p_current', current.id, ns, undefined, nodes)
    ];
    recorder.emit('Visualization only: the freed node disappears from the drawing of heap memory.', remaining,
      { ...freeing, ptrs: pointersFor(remaining), pause: true });
    const straight = remaining.map(node => node.id === prev ? { ...node, detourNext, detourAmount: 0 } : node);
    recorder.emit(detourNext || detourFirst ? 'Visualization only: the bypass link is redrawn in its final straight shape.'
      : 'Visualization only: the remaining links are drawn in their final shape.', straight,
      { ...freeing, pFirstDetourAmount: 0, ptrs: pointersFor(straight), pause: true });
    if (curvedLast) recorder.emit('Visualization only: the last-node arrow is redrawn in its final shape.', straight,
      { ...postLink, pFirstDetourAmount: 0, ptrs: pointersFor(straight), pause: true });
    const next = Object.freeze(old.filter((_, i) => i !== index));
    const compact = this.buildBaseNodes(next);
    const finalExtra = { size, firstId: next[0]?.id ?? null, lastId: next.at(-1)?.id ?? null,
      ptrs: pointersFor(compact), preserveLinks: true };
    recorder.emit('Visualization only: remaining nodes close the visual gap and refresh displayed indices.', compact,
      { ...finalExtra, pause: true });
    recorder.emit('Visualization only: the size field is highlighted before the algorithm updates it.', compact,
      { ...finalExtra, flashSize: true, pause: true });
    recorder.emit('The list size decreases by one', compact, { ...finalExtra, size: next.length, statsItems: next, pause: true });
    recorder.emit('The function-local pointer variables go out of scope after the operation returns.', compact,
      { ...finalExtra, size: next.length, flashAuxCross: true, pause: true });
    recorder.emit('Visualization only: the completed list state is displayed.', compact,
      { ...finalExtra, size: next.length, ptrs: undefined });
    this.items = next;
    return current.val;
  }

  clear(recorder: LinkedSnapshotRecorder): void {
    const old = this.items;
    const size = old.length;
    const nodes = this.buildBaseNodes(old);
    const first = old[0]?.id ?? null;
    const last = old.at(-1)?.id ?? null;
    const firstNode = nodes[0];
    const lastNode = nodes.at(-1);
    const normal = { firstId: first, lastId: last, size, preserveLinks: true };
    const firstDangling = {
      ...normal, firstDangling: true,
      firstTargetX: firstNode?.x, firstTargetY: firstNode ? firstNode.y + LINKED_VISUAL.node.cell / 2 : undefined
    };
    const bothDangling = {
      ...firstDangling, lastDangling: true, lastTargetX: lastNode?.x,
      lastTargetY: lastNode ? lastNode.y + LINKED_VISUAL.node.cell : undefined, straightPLastArrow: true
    };
    const nullX = LINKED_VISUAL.list.originX + Math.max(size, 1) * LINKED_VISUAL.node.step - LINKED_VISUAL.list.nullPointerXOffset;
    const ptr = (label: string, target: number | null | undefined, visible: SinglyVisualNode[], fixed?: SinglyAuxPointer) => {
      const pointer = this.traversalPointer(label, target, visible, fixed, nodes);
      if (!fixed && (target === null || target === undefined)) {
        pointer.x = label === 'p_current' ? nullX : LINKED_VISUAL.list.originX - LINKED_VISUAL.list.nullPointerFallbackXOffset;
      }
      return pointer;
    };
    const del = (current: SinglyAuxPointer, target: number | null, visible: SinglyVisualNode[]) =>
      ptr('p_delete', target, visible, { ...current, x: current.x - LINKED_VISUAL.list.toDeleteXOffsetFromCurrent });
    const initialCurrent = ptr('p_current', undefined, nodes, {
      label: 'p_current', target: undefined, x: LINKED_VISUAL.list.originX - LINKED_VISUAL.pointerBox.auxTargetXOffset,
      y: LINKED_VISUAL.list.originY - LINKED_VISUAL.list.pointerTraversalYOffset
    });
    const initialDelete = del(initialCurrent, null, nodes);
    const initialPtrs = [initialCurrent, initialDelete];
    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', nodes,
      { ...normal, statsItems: old });
    recorder.emit('Function-local pointer p_delete is created as NULL and p_current is uninitialized', nodes,
      { ...normal, ptrs: initialPtrs, pause: true });
    const currentFirst = ptr('p_current', first, nodes, initialCurrent);
    const firstPtrs = [currentFirst, del(currentFirst, null, nodes)];
    recorder.emitAssignment({
      beforeNodes: nodes, beforeExtra: { ...normal, ptrs: initialPtrs },
      afterNodes: nodes, afterExtra: { ...normal, ptrs: firstPtrs },
      source: [{ kind: 'plist' }, { kind: 'first' }], targets: [{ kind: 'ptr', label: 'p_current' }],
      texts: [size ? 'p_list->p_first is going to be read to initialize p_current.'
        : 'p_list->p_first (NULL) is going to be read to initialize p_current.',
      'p_current is selected to be updated.', size ? 'p_current now refers to the first node of the list.'
        : 'p_current is set to NULL because the list is empty.']
    });
    if (!size) {
      recorder.emit('The traversal pointer p_current is NULL, so the freeing loop is not entered', [], { ...normal, ptrs: firstPtrs, pause: true });
      recorder.emit('The first-node pointer is already NULL', [], { ...normal, ptrs: firstPtrs, flashPFirst: true, pause: true });
      recorder.emit('The last-node pointer is already NULL', [], { ...normal, ptrs: firstPtrs, flashPLast: true, pause: true });
      recorder.emit('The size field is already 0', [], { ...normal, ptrs: firstPtrs, flashSize: true, pause: true });
      recorder.emit('The function-local pointers are deallocated after exiting the function', [],
        { ...normal, ptrs: firstPtrs, flashPtrCross: ['p_current', 'p_delete'], pause: true });
      recorder.emit('Visualization only: the completed list state is displayed.', [], { ...normal, statsItems: EMPTY_SLL_ITEMS });
      this.items = EMPTY_SLL_ITEMS;
      return;
    }

    let deleted: number | null = null;
    for (let k = 0; k < size; k++) {
      const visible = nodes.slice(k);
      const currentId = old[k].id;
      const nextId = old[k + 1]?.id ?? null;
      const list = k === 0 ? normal : { ...firstDangling, straightPLastArrow: visible.length <= 1 };
      const pCurrent = ptr('p_current', currentId, visible);
      const pDelete = del(pCurrent, deleted, visible);
      recorder.emit('Loop test: p_current is not NULL', visible, { ...list, ptrs: [pCurrent, pDelete], pause: true });
      const assigned = del(pCurrent, currentId, visible);
      recorder.emitAssignment({
        beforeNodes: visible, beforeExtra: { ...list, ptrs: [pCurrent, pDelete] },
        afterNodes: visible, afterExtra: { ...list, ptrs: [pCurrent, assigned] },
        source: [{ kind: 'ptr', label: 'p_current' }], targets: [{ kind: 'ptr', label: 'p_delete' }],
        texts: ['p_current is going to be read to update p_delete.', 'p_delete is selected to be updated.',
          'p_delete now points to the node selected to be freed.']
      });
      const moving = ptr('p_current', nextId, visible, pCurrent);
      recorder.emitAssignment({
        beforeNodes: visible, beforeExtra: { ...list, ptrs: [pCurrent, assigned] },
        afterNodes: visible, afterExtra: { ...list, ptrs: [moving, assigned] },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: currentId }],
        targets: [{ kind: 'ptr', label: 'p_current' }],
        texts: [nextId === null ? 'p_current->p_next (NULL) is going to be read to advance p_current before freeing.'
          : 'p_current->p_next is going to be read to advance p_current before freeing.',
        'p_current is selected to be updated.', nextId === null ? 'p_current is now NULL; this is the last node to free.'
          : 'p_current now points to the next node.']
      });
      const aligned = ptr('p_current', nextId, visible);
      const alignedDelete = del(aligned, currentId, visible);
      recorder.emit('Visualization only: traversal pointer boxes are aligned for freeing.', visible,
        { ...list, ptrs: [aligned, alignedDelete], pause: true });
      recorder.emit('The node pointed by p_delete is freed; p_delete becomes dangling',
        visible.map(node => node.id === currentId ? { ...node, flashNodeCross: true } : node),
        { ...list, ptrs: [aligned, alignedDelete], pause: true });
      const remain = nodes.slice(k + 1);
      const nextPtr = ptr('p_current', nextId, remain);
      recorder.emit(k === size - 1
        ? 'Visualization only: the last node disappears from the drawing; p_first, p_last, and p_delete show dangling references.'
        : 'Visualization only: the freed node disappears from the drawing; p_first and p_delete show dangling references.',
        remain, { ...(k === size - 1 ? bothDangling : { ...firstDangling, straightPLastArrow: remain.length <= 1 }),
          ptrs: [nextPtr, del(nextPtr, currentId, remain)], pause: true });
      deleted = currentId;
    }
    const nullPtr = ptr('p_current', null, []);
    const finalPtrs = [nullPtr, del(nullPtr, deleted, [])];
    recorder.emit('All nodes have been freed; p_current is NULL and list fields still contain dangling pointers', [],
      { ...bothDangling, ptrs: finalPtrs, pause: true });
    recorder.emit('The first-node pointer p_first is cleared to NULL', [],
      { ...bothDangling, ptrs: finalPtrs, flashPFirst: true, pause: true });
    const lastOnly = { ...bothDangling, firstId: null, firstDangling: false, firstTargetX: undefined, firstTargetY: undefined };
    recorder.emit('p_first is now NULL; p_last is still dangling', [], { ...lastOnly, ptrs: finalPtrs, pause: true });
    recorder.emit('The last-node pointer p_last is cleared to NULL', [], { ...lastOnly, ptrs: finalPtrs, flashPLast: true, pause: true });
    const nullFields = { ...normal, firstId: null, lastId: null, ptrs: finalPtrs };
    recorder.emit('p_last is now NULL', [], { ...nullFields, pause: true });
    recorder.emit('Visualization only: the size field is highlighted before setting it to 0.', [],
      { ...nullFields, flashSize: true, pause: true });
    recorder.emit('The size field is set to 0', [], { ...nullFields, size: 0, statsItems: EMPTY_SLL_ITEMS, pause: true });
    recorder.emit('The function-local pointers p_current and p_delete are deallocated after exiting the function', [],
      { ...nullFields, size: 0, flashPtrCross: ['p_current', 'p_delete'], pause: true });
    recorder.emit('Visualization only: the completed list state is displayed.', [],
      { ...nullFields, size: 0, ptrs: undefined, statsItems: EMPTY_SLL_ITEMS });
    this.items = EMPTY_SLL_ITEMS;
  }

  private findIndex(index: number, nodes: SinglyVisualNode[], recorder: LinkedSnapshotRecorder): SinglyAuxPointer | null {
    if (!Number.isInteger(index) || index < 0 || index >= this.items.length) {
      throw new RangeError(`Index ${index} is out of range`);
    }
    const size = this.items.length;
    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', nodes,
      { size, statsItems: this.items, preserveLinks: true });
    if (index === size - 1) {
      recorder.emit('The algorithm uses p_last to access the last node directly', nodes,
        { size, greenPList: true, greenPLast: true, preserveLinks: true, pause: true });
      return null;
    }
    const initial = this.currentPointer(undefined, nodes);
    recorder.emit('Function-local pointer p_current is declared (uninitialized)', nodes,
      { size, ptrs: [initial], preserveLinks: true, pause: true });
    let id = this.items[0].id;
    recorder.emitAssignment({
      beforeNodes: nodes, beforeExtra: { size, ptrs: [initial], preserveLinks: true },
      afterNodes: nodes, afterExtra: { size, ptrs: [this.currentPointer(id, nodes, initial)], preserveLinks: true },
      source: [{ kind: 'plist' }, { kind: 'first' }], targets: [{ kind: 'ptr', label: 'p_current' }],
      texts: ['p_list->p_first is going to be read to initialize p_current at the first node.',
        'p_current is selected to be updated.', 'p_current now refers to the first node of the list.']
    });
    for (let k = 0; k < index; k++) {
      const current = this.currentPointer(id, nodes);
      const next = this.items[k + 1].id;
      recorder.emitAssignment({
        beforeNodes: nodes, beforeExtra: { size, ptrs: [current], preserveLinks: true },
        afterNodes: nodes, afterExtra: { size, ptrs: [this.currentPointer(next, nodes, current)], preserveLinks: true },
        source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id }],
        targets: [{ kind: 'ptr', label: 'p_current' }],
        texts: ['p_current->p_next is going to be read to advance p_current.',
          'p_current is selected to be updated.', 'p_current now refers to the next node.']
      });
      id = next;
      recorder.emit('Visualization only: the current pointer box is redrawn beside the next node.', nodes,
        { size, ptrs: [this.currentPointer(id, nodes)], preserveLinks: true, pause: true });
    }
    return this.currentPointer(id, nodes);
  }

  get(index: number, recorder: LinkedSnapshotRecorder): number {
    const nodes = this.buildBaseNodes();
    const pointer = this.findIndex(index, nodes, recorder);
    const item = this.items[index];
    const extra: LinkedExtra = {
      size: this.items.length, preserveLinks: true,
      ...(pointer ? { ptrs: [pointer] } : { greenPList: true, greenPLast: true })
    };
    recorder.emit(`The target node has been found: get(${index}) = ${item.val}`,
      nodes.map(n => n.id === item.id ? { ...n, flashElement: true } : n), { ...extra, pause: true });
    if (pointer) recorder.emit('The function-local traversal pointer p_current is deallocated after exiting the function.',
      nodes, { ...extra, flashAuxCross: true, pause: true });
    recorder.emit(`Visualization only: the lookup result is displayed: get(${index}) = ${item.val}`, nodes,
      { size: this.items.length, preserveLinks: true });
    return item.val;
  }

  set(index: number, value: number, recorder: LinkedSnapshotRecorder): void {
    const nodes = this.buildBaseNodes();
    const pointer = this.findIndex(index, nodes, recorder);
    const item = this.items[index];
    const next = Object.freeze(this.items.map((node, i) => i === index ? new SinglyListNode(value, node.id) : node));
    const updated = this.buildBaseNodes(next);
    const extra: LinkedExtra = {
      size: this.items.length, preserveLinks: true,
      ...(pointer ? { ptrs: [pointer] } : { greenPList: true, greenPLast: true })
    };
    recorder.emit('The target node has been located and its value will be replaced',
      nodes.map(n => n.id === item.id ? { ...n, flashElement: true } : n), { ...extra, pause: true });
    recorder.emit(`The node value is updated to ${value}`, updated, { ...extra, statsItems: next, pause: true });
    if (pointer) recorder.emit('The function-local traversal pointer p_current is deallocated after exiting the function.',
      updated, { ...extra, flashAuxCross: true, pause: true });
    recorder.emit('Visualization only: the completed list state is displayed.', updated,
      { size: next.length, preserveLinks: true });
    this.items = next;
  }

  prepend(value: number, recorder: LinkedSnapshotRecorder): void {
    const old = this.items;
    const item = new SinglyListNode(value);
    const first = old[0]?.id ?? null;
    const last = old.at(-1)?.id ?? null;
    const size = old.length;
    const nodes = this.buildBaseNodes(old);
    const shifted = this.buildBaseNodes(old, LINKED_VISUAL.node.step);
    const pnode: SinglyAuxPointer = {
      label: 'p_node', x: LINKED_VISUAL.list.originX - LINKED_VISUAL.list.tempPointerXOffset,
      y: LINKED_VISUAL.list.tempY, target: item.id, state: 'initialized'
    };
    const allocated: SinglyVisualNode = {
      id: item.id, e: value, x: LINKED_VISUAL.list.originX, y: LINKED_VISUAL.list.tempY,
      next: undefined, nextState: 'uninitialized', flashNew: true
    };
    const base = { size, firstId: first, lastId: last, pnode, preserveLinks: true };
    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', nodes,
      { size, statsItems: old, preserveLinks: true });
    if (size) recorder.emit('Visualization only: existing nodes are shifted on the canvas to make room for the new first node.',
      shifted, { size, firstId: first, lastId: last, preserveLinks: true, pause: true });
    recorder.emit('A new node is allocated (p_next is uninitialized) and p_node stores its address',
      [allocated, ...shifted], { ...base, pause: true });
    const unlinked = { ...allocated, flashNew: false };
    const linked: SinglyVisualNode = { ...unlinked, next: first, nextState: first === null ? 'null' : 'initialized' };
    recorder.emitAssignment({
      beforeNodes: [unlinked, ...shifted], beforeExtra: base,
      afterNodes: [linked, ...shifted], afterExtra: base,
      access: [{ kind: 'pnode' }], source: [{ kind: 'plist' }, { kind: 'first' }],
      targets: [{ kind: 'next', id: item.id }],
      texts: [
        'p_node accesses the new node and its p_next field is selected to be updated.',
        `p_list->p_first${first === null ? ' (NULL)' : ''} is read as the value to assign to p_node->p_next.`,
        first === null ? 'The p_next field of the new node is set to NULL.' : 'The p_next field of the new node now points to the former first node.'
      ]
    });
    const indexed = { ...linked, index: 0 };
    const reindexed = shifted.map((node, index) => ({ ...node, index: index + 1 }));
    const head = { ...base, firstId: item.id, lastId: last ?? item.id };
    recorder.emitAssignment({
      beforeNodes: [linked, ...shifted], beforeExtra: base,
      afterNodes: [indexed, ...reindexed], afterExtra: head,
      source: [{ kind: 'pnode' }], targets: size ? [{ kind: 'first' }] : [{ kind: 'first' }, { kind: 'last' }],
      texts: size
        ? ['p_node is going to be read to update p_first.', 'p_first is selected to be updated.', 'p_first now points to the new node, which becomes the first node.']
        : ['The list is empty; p_node is going to be read to update p_first and p_last.', 'p_first and p_last are selected to be updated.', 'p_first and p_last now point to the new node.']
    });
    const finalNodes = [{ ...indexed, y: LINKED_VISUAL.list.originY }, ...reindexed];
    const next = Object.freeze([item, ...old]);
    this.finishInsert(recorder, finalNodes, head, next);
    this.items = next;
  }

  append(value: number, recorder: LinkedSnapshotRecorder): void {
    const old = this.items;
    const item = new SinglyListNode(value);
    const size = old.length;
    const first = old[0]?.id ?? null;
    const last = old.at(-1)?.id ?? null;
    const nodes = this.buildBaseNodes(old);
    const x = LINKED_VISUAL.list.originX + size * LINKED_VISUAL.node.step;
    const pnode: SinglyAuxPointer = {
      label: 'p_node', x: x - LINKED_VISUAL.list.tempPointerXOffset, y: LINKED_VISUAL.list.tempY,
      target: item.id, state: 'initialized'
    };
    const allocated: SinglyVisualNode = {
      id: item.id, e: value, x, y: LINKED_VISUAL.list.tempY, next: null, nextState: 'null', flashNew: true
    };
    const base = { size, firstId: first, lastId: last, pnode, preserveLinks: true, straightPLastArrow: size === 1 };
    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', nodes,
      { size, statsItems: old, preserveLinks: true });
    recorder.emit('A new node is allocated with no successor (p_next = NULL)', [...nodes, allocated], { ...base, pause: true });
    const unindexed = { ...allocated, flashNew: false };
    const indexed = { ...unindexed, index: size };
    let linkedNodes = nodes;
    let head: LinkedExtra;
    if (!size) {
      head = { ...base, firstId: item.id, lastId: item.id, straightPLastArrow: undefined };
      recorder.emitAssignment({
        beforeNodes: [unindexed], beforeExtra: base, afterNodes: [indexed], afterExtra: head,
        source: [{ kind: 'pnode' }], targets: [{ kind: 'first' }, { kind: 'last' }],
        texts: ['The list is empty; p_node is going to be read to update p_first and p_last.',
          'p_first and p_last are selected to be updated.', 'The new node becomes both the first and last node.']
      });
    } else {
      linkedNodes = nodes.map(node => node.id === last ? { ...node, next: item.id, nextState: 'initialized' } : node);
      recorder.emitAssignment({
        beforeNodes: [...nodes, unindexed], beforeExtra: base, afterNodes: [...linkedNodes, indexed], afterExtra: base,
        access: [{ kind: 'plist' }, { kind: 'last' }], source: [{ kind: 'pnode' }], targets: [{ kind: 'next', id: last! }],
        texts: ['p_list->p_last accesses the former tail node and its p_next field is selected to be updated.',
          'p_node is read as the new value for p_list->p_last->p_next.', 'The former last node now points to the new node.']
      });
      head = { ...base, lastId: item.id, straightPLastArrow: undefined };
    }
    const finalNodes = [...linkedNodes, { ...indexed, y: LINKED_VISUAL.list.originY }];
    recorder.emit('Visualization only: the new node is drawn in its final list position.', finalNodes,
      { ...(size ? base : head), pause: true });
    if (size) recorder.emitAssignment({
      beforeNodes: finalNodes, beforeExtra: base, afterNodes: finalNodes, afterExtra: head,
      source: [{ kind: 'pnode' }], targets: [{ kind: 'last' }],
      texts: ['p_node is going to be read to update p_last.', 'p_last is selected to be updated.', 'The new node becomes the last node of the list.']
    });
    const next = Object.freeze([...old, item]);
    this.finishInsert(recorder, finalNodes, head, next, false);
    this.items = next;
  }

  private finishInsert(
    recorder: LinkedSnapshotRecorder, nodes: SinglyVisualNode[], extra: LinkedExtra,
    next: SinglyListState, move = true
  ): void {
    if (move) recorder.emit('Visualization only: the new node is drawn in its final list position.', nodes, { ...extra, pause: true });
    recorder.emit('Visualization only: the size field is highlighted before the algorithm updates it.', nodes,
      { ...extra, flashSize: true, pause: true });
    const updated = { ...extra, size: next.length };
    recorder.emit('The list size increases by one', nodes, { ...updated, statsItems: next, pause: true });
    recorder.emit('The function-local pointer variable to the new node goes out of scope after the operation returns.',
      nodes, { ...updated, flashPNodeCross: true, pause: true });
    recorder.emit('Visualization only: the completed list state is displayed.', nodes, { ...updated, pnode: undefined });
  }
}
