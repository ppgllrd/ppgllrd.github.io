(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkedpriorityqueue = domains.sortedlinkedpriorityqueue || {});
  const { V, UNINITIALIZED } = AlgoStruct.core.linkedJava;

  const DOWN_NODE_Y = V.downY + 35;

  class QueueItem {
    constructor(value, id = QueueItem.nextId++) {
      this.value = value;
      this.id = id;
      Object.freeze(this);
    }
  }
  QueueItem.nextId = 1;

  class SortedLinkedPriorityQueueState {
    constructor(items = []) {
      this.items = Object.freeze([...items]);
      Object.freeze(this);
    }
  }

  const EMPTY_STATE = new SortedLinkedPriorityQueueState([]);

  const QueueUtils = {
    getSize(st) { return st ? st.items.length : 0; },
    getFirst(st) { return st && st.items.length > 0 ? st.items[0].value : null; },
    getLast(st) { return st && st.items.length > 0 ? st.items[st.items.length - 1].value : null; },
    toArray(st) { return st ? st.items.map(x => x.value) : []; }
  };

  const SnapshotRecorder = AlgoStruct.core.linkedJava.createRecorder({
    mode: 'queue',
    defaultState: EMPTY_STATE
  });

  class SortedLinkedPriorityQueueModel {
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
        id: item.id,
        e: item.value,
        x: V.originX + shift + i * V.step,
        y,
        next: i < items.length - 1 ? items[i + 1].id : null
      }));
    }

    allocNode(item, x, y, next = UNINITIALIZED) {
      return { id: item.id, e: item.value, x, y, next };
    }

    makePtr(label, target, nodes, fixed = null) {
      if (fixed) {
        return { label, target, x: fixed.x, y: fixed.y };
      }
      const t = (nodes || []).find(n => n.id === target);
      if (t) {
        return {
          label,
          target,
          x: t.x - V.cell,
          y: V.originY - V.auxYOffset
        };
      }
      // target === null or UNINITIALIZED
      const lastNode = (nodes || []).at(-1);
      if (label === 'current' && target == null && lastNode) {
        return {
          label,
          target,
          x: lastNode.x + V.step - V.cell,
          y: V.originY - V.auxYOffset
        };
      }
      return {
        label,
        target,
        x: label === 'previous' ? V.originX - 185 : V.originX - V.cell,
        y: V.originY - V.auxYOffset
      };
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

      recorder.emit('Visualization only: the current SortedLinkedPriorityQueue state is displayed before enqueueing.', oldNodes, {
        size: oldSize, firstId: oldFirst, lastId: oldLast, statsState: oldState
      });

      let prevId = null;
      let curId = UNINITIALIZED;
      let pPrev = this.makePtr('previous', null, oldNodes, { x: V.originX - 185, y: V.originY - V.auxYOffset });
      let pCur = this.makePtr('current', UNINITIALIZED, oldNodes, { x: V.originX - V.cell, y: V.originY - V.auxYOffset });

      recorder.emit('Local traversal pointers initialized: previous = null, current uninitialized.', oldNodes, {
        size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: [pPrev, pCur], pause: true
      });

      curId = oldFirst;
      const pCurFirst = this.makePtr('current', curId, oldNodes, { x: pCur.x, y: pCur.y });
      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: [pPrev, pCur] },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: [pPrev, pCurFirst] },
        source: { kind: 'struct', key: 'first' },
        targets: [{ kind: 'ptr', key: 'current' }],
        phase1Text: oldFirst != null ? 'queue.first is going to initialize current.' : 'queue.first (null) is going to initialize current.',
        phase2Text: 'current is selected to be updated.',
        phase3Text: oldFirst != null ? 'current now references first.' : 'current now stores null.'
      });
      pCur = pCurFirst;

      let insertIdx = 0;
      while (curId !== null) {
        const cn = oldNodes.find(n => n.id === curId);
        if (!cn) break;
        if (cn.e > value) {
          recorder.emit(
            `current.element (${cn.e}) > ${value}: insertion position found between previous and current.`,
            oldNodes,
            {
              size: oldSize,
              firstId: oldFirst,
              lastId: oldLast,
              ptrs: [pPrev, pCur],
              greenPtrs: ['current'],
              greenElement: [curId],
              flashElement: [curId],
              pause: true
            }
          );
          break;
        }

        const cmpVerb = cn.e === value ? '==' : '<';
        recorder.emit(
          `current.element (${cn.e}) ${cmpVerb} ${value}: advance previous and current to preserve ascending order.`,
          oldNodes,
          {
            size: oldSize,
            firstId: oldFirst,
            lastId: oldLast,
            ptrs: [pPrev, pCur],
            greenPtrs: ['current'],
            greenElement: [curId],
            flashElement: [curId],
            pause: true
          }
        );

        const oldCur = curId;
        const nextCur = cn.next ?? null;

        const pPrevUpd = this.makePtr('previous', oldCur, oldNodes, { x: pPrev.x, y: pPrev.y });
        recorder.emitAssignment({
          beforeNodes: oldNodes,
          beforeExtra: { size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: [pPrev, pCur] },
          afterNodes: oldNodes,
          afterExtra: { size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: [pPrevUpd, pCur] },
          source: { kind: 'ptr', key: 'current' },
          targets: [{ kind: 'ptr', key: 'previous' }],
          phase1Text: 'current is going to be copied into previous.',
          phase2Text: 'previous is selected to be updated.',
          phase3Text: `previous now references node(${cn.e}).`
        });
        prevId = oldCur;

        const pCurUpd = this.makePtr('current', nextCur, oldNodes, { x: pCur.x, y: pCur.y });
        recorder.emitAssignment({
          beforeNodes: oldNodes,
          beforeExtra: { size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: [pPrevUpd, pCur] },
          afterNodes: oldNodes,
          afterExtra: { size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: [pPrevUpd, pCurUpd] },
          accessPtr: { kind: 'ptr', key: 'current' },
          source: [{ kind: 'ptr', key: 'current' }, { kind: 'next', key: oldCur }],
          targets: [{ kind: 'ptr', key: 'current' }],
          phase1Text: 'current.next is going to advance current.',
          phase2Text: 'current is selected to be updated.',
          phase3Text: nextCur != null ? 'current now references the next node.' : 'current now stores null (end of queue).'
        });
        curId = nextCur;
        insertIdx++;

        pPrev = this.makePtr('previous', prevId, oldNodes);
        pCur = this.makePtr('current', curId, oldNodes);
        recorder.emit('Visualization only: previous and current align beside their targets.', oldNodes, {
          size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: [pPrev, pCur], pause: true
        });
      }

      if (curId === null && oldSize > 0) {
        recorder.emit(`current == null: ${value} will be appended after previous.`, oldNodes, {
          size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: [pPrev, pCur], greenPtrs: ['current'], pause: true
        });
      }

      // Shift nodes from insertIdx onward to make room when inserting before existing nodes
      let workingNodes = oldNodes.map(n => ({ ...n }));
      if (insertIdx < oldSize) {
        workingNodes = oldItems.map((item, j) => ({
          id: item.id,
          e: item.value,
          x: V.originX + (j + (j >= insertIdx ? 1 : 0)) * V.step,
          y: V.originY,
          next: j < oldItems.length - 1 ? oldItems[j + 1].id : null
        }));
        pPrev = prevId != null ? this.makePtr('previous', prevId, workingNodes) : pPrev;
        pCur = curId != null ? this.makePtr('current', curId, workingNodes) : pCur;
        recorder.emit('Visualization only: nodes from the insertion point shift right to open a gap.', workingNodes, {
          size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: [pPrev, pCur], pause: true
        });
      }

      const newX = V.originX + insertIdx * V.step;
      const pnode = { x: newX - V.nodeW, y: DOWN_NODE_Y, target: newId, label: 'newNode' };
      const nnUninit = this.allocNode(newItem, newX, DOWN_NODE_Y, UNINITIALIZED);

      recorder.emit(`A new node object is allocated with uninitialized next (element = ${value}).`, [...workingNodes, nnUninit], {
        size: oldSize,
        pnode,
        overArrowNodeIds: [newId],
        pnodeOverArrow: true,
        firstId: oldFirst,
        lastId: oldLast,
        ptrs: [pPrev, pCur],
        flashNew: [newId],
        pause: true
      });

      const nnLinked = { ...nnUninit, next: curId };
      recorder.emitAssignment({
        beforeNodes: [...workingNodes, nnUninit],
        beforeExtra: {
          size: oldSize,
          pnode,
          overArrowNodeIds: [newId],
          pnodeOverArrow: true,
          firstId: oldFirst,
          lastId: oldLast,
          ptrs: [pPrev, pCur]
        },
        afterNodes: [...workingNodes, nnLinked],
        afterExtra: {
          size: oldSize,
          pnode,
          overArrowNodeIds: [newId],
          pnodeOverArrow: true,
          firstId: oldFirst,
          lastId: oldLast,
          ptrs: [pPrev, pCur]
        },
        accessPtr: { kind: 'pnode' },
        source: { kind: 'ptr', key: 'current' },
        targets: [{ kind: 'next', key: newId }],
        phase1Text: curId != null ? 'current is going to initialize newNode.next.' : 'current (null) is going to initialize newNode.next.',
        phase2Text: 'newNode.next is selected to be updated.',
        phase3Text: curId != null ? 'newNode.next now references current.' : 'newNode.next now stores null.'
      });

      const nextArr = [...oldItems];
      nextArr.splice(insertIdx, 0, newItem);
      const nextState = new SortedLinkedPriorityQueueState(nextArr);
      const nextFirst = nextArr[0].id;
      const nextLast = nextArr.at(-1).id;

      let linkedNodes = workingNodes;
      if (prevId === null) {
        recorder.emitAssignment({
          beforeNodes: [...workingNodes, nnLinked],
          beforeExtra: {
            size: oldSize,
            pnode,
            overArrowNodeIds: [newId],
            pnodeOverArrow: true,
            firstId: oldFirst,
            lastId: oldLast,
            ptrs: [pPrev, pCur]
          },
          afterNodes: [...workingNodes, nnLinked],
          afterExtra: {
            size: oldSize,
            pnode,
            overArrowNodeIds: [newId],
            pnodeOverArrow: true,
            firstId: newId,
            lastId: oldSize === 0 ? newId : oldLast,
            ptrs: [pPrev, pCur],
            statsState: nextState
          },
          source: { kind: 'pnode' },
          targets: [{ kind: 'struct', key: 'first' }],
          phase1Text: 'previous == null: newNode is going to be stored in queue.first.',
          phase2Text: 'queue.first is selected to be updated.',
          phase3Text: 'queue.first now references newNode.'
        });
      } else {
        linkedNodes = workingNodes.map(n => (n.id === prevId ? { ...n, next: newId } : n));
        recorder.emitAssignment({
          beforeNodes: [...workingNodes, nnLinked],
          beforeExtra: {
            size: oldSize,
            pnode,
            overArrowNodeIds: [newId],
            pnodeOverArrow: true,
            firstId: oldFirst,
            lastId: oldLast,
            ptrs: [pPrev, pCur]
          },
          afterNodes: [...linkedNodes, nnLinked],
          afterExtra: {
            size: oldSize,
            pnode,
            overArrowNodeIds: [newId],
            pnodeOverArrow: true,
            firstId: oldFirst,
            lastId: nextLast,
            ptrs: [pPrev, pCur],
            statsState: nextState
          },
          accessPtr: { kind: 'ptr', key: 'previous' },
          source: { kind: 'pnode' },
          targets: [{ kind: 'next', key: prevId }],
          phase1Text: 'newNode is going to be stored in previous.next.',
          phase2Text: 'previous.next is selected to be updated.',
          phase3Text: 'previous.next now references newNode.'
        });
      }

      const nnUp = { ...nnLinked, y: V.originY };
      const orderedNodes = [...linkedNodes, nnUp].sort((a, b) => a.x - b.x);
      recorder.emit('Visualization only: the new node moves into its sorted queue position.', orderedNodes, {
        size: oldSize,
        pnode,
        overArrowNodeIds: [newId],
        pnodeOverArrow: true,
        firstId: nextFirst,
        lastId: nextLast,
        ptrs: [pPrev, pCur],
        pause: true
      });

      recorder.emit(`The size field is incremented to ${oldSize + 1}.`, orderedNodes, {
        size: oldSize + 1,
        pnode,
        overArrowNodeIds: [newId],
        pnodeOverArrow: true,
        firstId: nextFirst,
        lastId: nextLast,
        ptrs: [pPrev, pCur],
        flashStruct: ['size'],
        pause: true
      });

      recorder.emit('The method returns, so local variables previous, current, and newNode leave the call stack.', orderedNodes, {
        size: oldSize + 1,
        pnode,
        firstId: nextFirst,
        lastId: nextLast,
        ptrs: [pPrev, pCur],
        crossPtrs: ['previous', 'current'],
        flashPNodeCross: true,
        pause: true
      });

      recorder.emit('Visualization only: the completed SortedLinkedPriorityQueue state is displayed.', orderedNodes, {
        size: oldSize + 1,
        firstId: nextFirst,
        lastId: nextLast
      });

      this.state = nextState;
      return insertIdx;
    }

    dequeue(recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      if (oldSize === 0) return null;

      const oldNodes = this.buildNodes(oldItems);
      const removedId = oldItems[0].id;
      const removedVal = oldItems[0].value;
      const last0 = oldItems.at(-1).id;
      const newFirst = oldItems[1]?.id ?? null;
      const newLast = oldSize === 1 ? null : last0;

      recorder.emit('Visualization only: the current SortedLinkedPriorityQueue state is displayed before dequeue().', oldNodes, {
        size: oldSize, firstId: removedId, lastId: last0, statsState: oldState
      });

      const newItems = Object.freeze(oldItems.slice(1));
      const nextState = new SortedLinkedPriorityQueueState(newItems);

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: removedId, lastId: last0 },
        afterNodes: oldNodes,
        afterExtra: {
          size: oldSize,
          firstId: newFirst,
          lastId: newLast,
          detourFirst: newFirst !== null,
          firstDetourAmount: newFirst !== null ? 1 : 0,
          statsState: nextState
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

      recorder.emit(`The size field is decremented to ${oldSize - 1}.`, oldNodes, {
        size: oldSize - 1,
        firstId: newFirst,
        lastId: newLast,
        flashStruct: ['size'],
        detourFirst: newFirst !== null,
        firstDetourAmount: newFirst !== null ? 1 : 0,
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
      recorder.emit('Visualization only: the unreachable node object is removed from the drawing.', remaining, {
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

      recorder.emit(`Dequeued first element (${removedVal} removed). Ready.`, compact, {
        size: oldSize - 1,
        firstId: newFirst,
        lastId: newLast,
        visualOnly: true,
        keepStatus: true
      });

      this.state = nextState;
      return null;
    }

    first(recorder) {
      const st = this.state;
      const items = st.items;
      if (items.length === 0) return null;

      const nodes = this.buildNodes(items);
      const firstId = items[0].id;
      const lastId = items.at(-1).id;
      const firstVal = items[0].value;

      recorder.emit('Visualization only: the current SortedLinkedPriorityQueue state is displayed before first().', nodes, {
        size: items.length, firstId, lastId, statsState: st
      });

      recorder.emit('The algorithm reads queue.first to access the front node object directly.', nodes, {
        size: items.length, firstId, lastId, redStruct: ['first'], pause: true
      });

      recorder.emit(`The front node element reference is read: ${firstVal} (not removed).`, nodes, {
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

      recorder.emit('Visualization only: the current SortedLinkedPriorityQueue state is displayed before clear().', oldNodes, {
        size: oldSize, firstId: first0, lastId: last0, statsState: oldState
      });

      if (oldSize === 0) {
        recorder.emit('Clear returns immediately because first is null and size is 0.', [], {
          size: 0, firstId: null, lastId: null, redStruct: ['first'], pause: true
        });
        return;
      }

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: first0, lastId: last0 },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId: null, lastId: null },
        source: [],
        targets: [{ kind: 'struct', key: 'first' }],
        phase1Text: 'null is going to be stored in the first field.',
        phase2Text: 'The first field is selected to be updated.',
        phase3Text: 'The first field now stores null.'
      });

      recorder.emit('The size field is set to 0.', oldNodes, {
        size: 0, firstId: null, lastId: null, flashStruct: ['size'], statsState: EMPTY_STATE, pause: true
      });

      let remain = oldNodes.map(n => ({ ...n }));
      for (let k = 0; k < oldSize; k++) {
        const curId = oldItems[k].id;
        recorder.emit(
          k === 0
            ? 'After first is null, this node object is unreachable from the queue; the Java garbage collector may reclaim it later.'
            : 'After the previous node is unreachable, this next node object is also unreachable from the queue; the Java garbage collector may reclaim it later.',
          remain,
          { size: 0, firstId: null, lastId: null, crossNodes: [curId], pause: true }
        );
        remain = remain.filter(n => n.id !== curId);
        recorder.emit('Visualization only: the unreachable node object is removed from the drawing.', remain, {
          size: 0, firstId: null, lastId: null, pause: true
        });
      }

      recorder.emit('Cleared SortedLinkedPriorityQueue. Ready.', [], {
        size: 0, firstId: null, lastId: null, visualOnly: true, keepStatus: true
      });

      this.state = EMPTY_STATE;
    }
  }

  Object.assign(domain, {
    QueueItem,
    SortedLinkedPriorityQueueState,
    EMPTY_STATE,
    QueueUtils,
    SnapshotRecorder,
    SortedLinkedPriorityQueueModel
  });
})(globalThis);
