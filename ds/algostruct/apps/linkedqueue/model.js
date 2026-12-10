(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.linkedqueue = domains.linkedqueue || {});
  const { V, UNINITIALIZED } = AlgoStruct.core.linkedJava;

class QueueItem {
  constructor(value, id = QueueItem.nextId++) {
    this.value = value; this.id = id;
    Object.freeze(this);
  }
}
QueueItem.nextId = 1;

class LinkedQueueState {
  constructor(items = []) {
    this.items = Object.freeze([...items]);
    Object.freeze(this);
  }
}

const EMPTY_STATE = new LinkedQueueState([]);

const QueueUtils = {
  getSize(st) { return st ? st.items.length : 0; },
  getFirst(st) { return st && st.items.length > 0 ? st.items[0].value : null; },
  getLast(st) { return st && st.items.length > 0 ? st.items[st.items.length - 1].value : null; },
  toArray(st) { return st ? st.items.map(x => x.value) : []; }
};

const SnapshotRecorder = root.AlgoStruct.core.linkedJava.createRecorder({
  mode: 'queue',
  defaultState: EMPTY_STATE
});

/* =================================================================
 * 3. LINKED QUEUE ENGINE (FIFO STRATEGY)
 * ================================================================= */
class LinkedQueueModel {
  constructor() {
    this.state = EMPTY_STATE;
    this.history = [];
    this.maxHistory = 30;
  }

  pushHistory(prevState) {
    if (prevState === this.state) return false;
    this.history.push(prevState);
    if (this.history.length > this.maxHistory) this.history.shift();
    return true;
  }

  restoreFromHistory() {
    if (this.history.length === 0) return undefined;
    this.state = this.history.pop();
    return this.state;
  }

  buildNodes(items = this.state.items, y = V.originY, shift = 0) {
    return items.map((item, i) => ({
      id: item.id, e: item.value,
      x: V.originX + shift + i * V.step, y,
      next: i < items.length - 1 ? items[i + 1].id : null
    }));
  }

  allocNode(item, x, y, next = UNINITIALIZED) {
    return { id: item.id, e: item.value, x, y, next };
  }

  enqueue(value, recorder) {
    const oldState = this.state;
    const oldItems = oldState.items;
    const oldSize = oldItems.length;
    const newItem = new QueueItem(value);
    const newId = newItem.id;
    const oldNodes = this.buildNodes(oldItems);
    const oldFirst = oldItems[0]?.id ?? null;
    const oldLast = oldItems.at(-1)?.id ?? null;

    recorder.emit('Visualization only: the current LinkedQueue state is displayed before the operation begins.', oldNodes, {
      size: oldSize, firstId: oldFirst, lastId: oldLast, statsState: oldState
    });

    const x = V.originX + oldSize * V.step;
    const y = V.upY; // Exact position: originY (250) - tempNodeYOffset (160) = 90
    const pnode = { x: x - 100, y, target: newId, label: 'newNode' };
    const nn = this.allocNode(newItem, x, y, null);

    recorder.emit(`A new node object is created with next = null (element = ${value}).`, [...oldNodes, nn], {
      size: oldSize, pnode, firstId: oldFirst, lastId: oldLast,
      straightLastArrow: oldSize === 1, flashNew: [newId], pause: true
    });

    const nextItems = Object.freeze([...oldItems, newItem]);
    const nextState = new LinkedQueueState(nextItems);

    if (oldSize === 0) {
      const nd = { ...nn, y: V.originY };
      recorder.emitAssignment({
        beforeNodes: [nd], beforeExtra: { size: 0, pnode, firstId: null, lastId: null },
        afterNodes: [nd], afterExtra: { size: 0, pnode, firstId: newId, lastId: null },
        source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'first' }],
        phase1Text: 'newNode is going to be stored in the first field.',
        phase2Text: 'The first field is selected to be updated.',
        phase3Text: 'The first field now references the new node object.'
      });

      recorder.emitAssignment({
        beforeNodes: [nd], beforeExtra: { size: 0, pnode, firstId: newId, lastId: null },
        afterNodes: [nd], afterExtra: { size: 0, pnode, firstId: newId, lastId: newId, statsState: nextState },
        source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'last' }],
        phase1Text: 'newNode is going to be stored in the last field.',
        phase2Text: 'The last field is selected to be updated.',
        phase3Text: 'The last field now references the new node object.'
      });

      recorder.emit('The size field is incremented because one element reference was added.', [nd], {
        size: 1, pnode, firstId: newId, lastId: newId, flashStruct: ['size'], pause: true
      });

      recorder.emit('The method returns, so the local variable newNode is removed from the call stack.', [nd], {
        size: 1, pnode, firstId: newId, lastId: newId, flashPNodeCross: true, pause: true
      });

      recorder.emit('Visualization only: the completed LinkedQueue state is displayed.', [nd], {
        size: 1, firstId: newId, lastId: newId
      });

      this.state = nextState;
      return;
    }

    const linkedOld = oldNodes.map(n => n.id === oldLast ? { ...n, next: newId } : n);
    recorder.emitAssignment({
      beforeNodes: [...oldNodes, nn],
      beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1 },
      afterNodes: [...linkedOld, nn],
      afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1 },
      accessPtr: { kind: 'struct', key: 'last' },
      source: { kind: 'pnode' }, targets: [{ kind: 'next', key: oldLast }],
      phase1Text: 'newNode is going to be stored in last.next.',
      phase2Text: 'last.next is selected to be updated.',
      phase3Text: 'last.next now references the new node object.'
    });

    const nnDown = { ...nn, y: V.originY };
    recorder.emit('Visualization only: the new node is drawn in its final queue position.', [...linkedOld, nnDown], {
      size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1, pause: true
    });

    recorder.emitAssignment({
      beforeNodes: [...linkedOld, nnDown],
      beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
      afterNodes: [...linkedOld, nnDown],
      afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: newId, statsState: nextState },
      source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'last' }],
      phase1Text: 'newNode is going to be stored in the last field.',
      phase2Text: 'The last field is selected to be updated.',
      phase3Text: 'The last field now references the new node object.'
    });

    recorder.emit('The size field is incremented because one element reference was added.', [...linkedOld, nnDown], {
      size: oldSize + 1, pnode, firstId: oldFirst, lastId: newId, flashStruct: ['size'], pause: true
    });

    recorder.emit('The method returns, so the local variable newNode is removed from the call stack.', [...linkedOld, nnDown], {
      size: oldSize + 1, pnode, firstId: oldFirst, lastId: newId, flashPNodeCross: true, pause: true
    });

    recorder.emit('Visualization only: the completed LinkedQueue state is displayed.', [...linkedOld, nnDown], {
      size: oldSize + 1, firstId: oldFirst, lastId: newId
    });

    this.state = nextState;
  }

  dequeue(recorder) {
    const oldState = this.state;
    const oldItems = oldState.items;
    const oldSize = oldItems.length;
    const oldNodes = this.buildNodes(oldItems);
    const removedId = oldItems[0].id;
    const removedVal = oldItems[0].value;
    const last0 = oldItems.at(-1).id;
    const newFirst = oldItems[1]?.id ?? null;
    const newLast = oldSize === 1 ? null : last0;

    recorder.emit('Visualization only: the current LinkedQueue state is displayed before the operation begins.', oldNodes, {
      size: oldSize, firstId: removedId, lastId: last0, statsState: oldState
    });

    recorder.emitAssignment({
      beforeNodes: oldNodes,
      beforeExtra: { size: oldSize, firstId: removedId, lastId: last0 },
      afterNodes: oldNodes,
      afterExtra: {
        size: oldSize,
        firstId: newFirst,
        lastId: last0,
        detourFirst: newFirst !== null,
        firstDetourAmount: newFirst !== null ? 1 : 0
      },
      source: [{ kind: 'struct', key: 'first' }, { kind: 'next', key: removedId }],
      targets: [{ kind: 'struct', key: 'first' }],
      phase1Text: newFirst !== null
        ? 'first.next is going to be read to update the first field.'
        : 'first.next (null) is going to be read to update the first field.',
      phase2Text: 'The first field is selected to be updated.',
      phase3Text: newFirst !== null
        ? 'The first field now references the node after the removed node.'
        : 'The first field now stores null.'
    });

    if (oldSize === 1) {
      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: null, lastId: removedId },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId: null, lastId: null },
        source: [],
        targets: [{ kind: 'struct', key: 'last' }],
        phase1Text: 'The removed node was the only node; null is going to be stored in the last field.',
        phase2Text: 'The last field is selected to be updated.',
        phase3Text: 'The last field now stores null.'
      });
    }

    const newItems = Object.freeze(oldItems.slice(1));
    const nextState = new LinkedQueueState(newItems);

    recorder.emit('The size field is decremented because one element reference was removed.', oldNodes, {
      size: oldSize - 1,
      firstId: newFirst,
      lastId: newLast,
      flashStruct: ['size'],
      detourFirst: newFirst !== null,
      firstDetourAmount: newFirst !== null ? 1 : 0,
      keepCurvedLastArrow: oldSize === 1,
      statsState: nextState,
      pause: true
    });

    recorder.emit('The unlinked node object is unreachable from the queue; the Java garbage collector may reclaim it later.', oldNodes, {
      size: oldSize - 1,
      firstId: newFirst,
      lastId: newLast,
      crossNodes: [removedId],
      detourFirst: newFirst !== null,
      firstDetourAmount: newFirst !== null ? 1 : 0,
      pause: true
    });

    const remaining = oldNodes.filter(n => n.id !== removedId).map(n => ({ ...n }));
    recorder.emit('Visualization only: the unreachable node object is removed from the drawing after being marked as unreachable and eligible for later garbage collection.', remaining, {
      size: oldSize - 1,
      firstId: newFirst,
      lastId: newLast,
      pause: true
    });

    const compact = this.buildNodes(newItems);
    recorder.emit('Visualization only: the remaining nodes are redrawn at the front of the queue.', compact, {
      size: oldSize - 1,
      firstId: newFirst,
      lastId: newLast,
      pause: true
    });

    recorder.emit('Visualization only: the completed LinkedQueue state is displayed.', compact, {
      size: oldSize - 1,
      firstId: newFirst,
      lastId: newLast
    });

    this.state = nextState;
    return removedVal;
  }

  first(recorder) {
    const st = this.state;
    const items = st.items;
    const nodes = this.buildNodes(items);
    const firstId = items[0].id;
    const lastId = items.at(-1).id;
    const firstVal = items[0].value;

    recorder.emit('Visualization only: the current LinkedQueue state is displayed before the operation begins.', nodes, {
      size: items.length, firstId, lastId, statsState: st
    });

    recorder.emit('The algorithm reads queue.first to access the front node object directly.', nodes, {
      size: items.length, firstId, lastId, redStruct: ['first'], pause: true
    });

    recorder.emit(`The front node element reference is read: ${firstVal}.`, nodes, {
      size: items.length, firstId, lastId, redStruct: ['first'], redElement: [firstId], flashElement: [firstId], pause: true
    });

    recorder.emit(`first() returns ${firstVal}.`, nodes, {
      size: items.length, firstId, lastId, visualOnly: true, keepStatus: true
    });

    return firstVal;
  }

  clear(recorder) {
    const oldState = this.state;
    const oldItems = oldState.items;
    const oldSize = oldItems.length;
    const oldNodes = this.buildNodes(oldItems);
    const first0 = oldItems[0]?.id ?? null;
    const last0 = oldItems.at(-1)?.id ?? null;

    recorder.emit('Visualization only: the current LinkedQueue state is displayed before the operation begins.', oldNodes, {
      size: oldSize, firstId: first0, lastId: last0, statsState: oldState
    });

    if (oldSize === 0) {
      recorder.emit('Clear returns immediately because first and last are null and size is 0.', [], {
        size: 0, firstId: null, lastId: null, redStruct: ['first', 'last'], pause: true
      });
      return;
    }

    recorder.emitAssignment({
      beforeNodes: oldNodes,
      beforeExtra: { size: oldSize, firstId: first0, lastId: last0 },
      afterNodes: oldNodes,
      afterExtra: { size: oldSize, firstId: null, lastId: last0 },
      source: [], targets: [{ kind: 'struct', key: 'first' }],
      phase1Text: 'null is going to be stored in the first field.',
      phase2Text: 'The first field is selected to be updated.',
      phase3Text: 'The first field now stores null.'
    });

    recorder.emitAssignment({
      beforeNodes: oldNodes,
      beforeExtra: { size: oldSize, firstId: null, lastId: last0 },
      afterNodes: oldNodes,
      afterExtra: { size: oldSize, firstId: null, lastId: null },
      source: [], targets: [{ kind: 'struct', key: 'last' }],
      phase1Text: 'null is going to be stored in the last field.',
      phase2Text: 'The last field is selected to be updated.',
      phase3Text: 'The last field now stores null.'
    });

    recorder.emit('The size field is set to 0.', oldNodes, {
      size: 0, firstId: null, lastId: null, flashStruct: ['size'], statsState: EMPTY_STATE, pause: true
    });

    let remain = oldNodes.map(n => ({ ...n }));
    for (let k = 0; k < oldSize; k++) {
      const curId = oldItems[k].id;
      recorder.emit(
        k === 0
          ? 'After first and last are null, this node object is unreachable from the queue; the Java garbage collector may reclaim it later.'
          : 'After the previous node is unreachable, this next node object is also unreachable from the queue; the Java garbage collector may reclaim it later.',
        remain,
        { size: 0, firstId: null, lastId: null, crossNodes: [curId], pause: true }
      );
      remain = remain.filter(n => n.id !== curId);
      recorder.emit('Visualization only: the unreachable node object is removed from the drawing after being marked as unreachable and eligible for later garbage collection.', remain, {
        size: 0, firstId: null, lastId: null, pause: true
      });
    }

    recorder.emit('Visualization only: the completed LinkedQueue state is displayed.', [], {
      size: 0, firstId: null, lastId: null
    });

    this.state = EMPTY_STATE;
  }
}


  Object.assign(domain, { QueueItem, LinkedQueueState, EMPTY_STATE, QueueUtils, SnapshotRecorder, LinkedQueueModel });
})(globalThis);
