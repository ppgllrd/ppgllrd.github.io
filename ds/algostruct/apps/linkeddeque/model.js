(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.linkeddeque = domains.linkeddeque || {});
  const { V, UNINITIALIZED } = AlgoStruct.core.linkedJava;

  const DOUBLE_STEP = 260;
  const DOUBLE_NODE_W = 182;

  class DequeItem {
    constructor(value, id = DequeItem.nextId++) {
      this.value = value;
      this.id = id;
      Object.freeze(this);
    }
  }
  DequeItem.nextId = 1;

  class LinkedDequeState {
    constructor(items = []) {
      this.items = Object.freeze([...items]);
      Object.freeze(this);
    }
  }

  const EMPTY_STATE = new LinkedDequeState([]);

  const DequeUtils = {
    getSize(st) { return st ? st.items.length : 0; },
    getFirst(st) { return st && st.items.length > 0 ? st.items[0].value : null; },
    getLast(st) { return st && st.items.length > 0 ? st.items[st.items.length - 1].value : null; },
    toArray(st) { return st ? st.items.map(x => x.value) : []; }
  };

  const SnapshotRecorder = AlgoStruct.core.linkedJava.createRecorder({
    mode: 'queue',
    defaultState: EMPTY_STATE
  });

  /* =================================================================
   * LINKED DEQUE ENGINE (DOUBLY LINKED STRATEGY)
   * ================================================================= */
  class LinkedDequeModel {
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
        x: V.originX + shift + i * DOUBLE_STEP,
        y,
        prev: i > 0 ? items[i - 1].id : null,
        next: i < items.length - 1 ? items[i + 1].id : null
      }));
    }

    allocNode(item, x, y, prev = UNINITIALIZED, next = UNINITIALIZED) {
      return { id: item.id, e: item.value, x, y, prev, next };
    }

    prepend(value, recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const newItem = new DequeItem(value);
      const newId = newItem.id;
      const oldFirst = oldItems[0]?.id ?? null;
      const oldLast = oldItems.at(-1)?.id ?? null;

      recorder.emit('Visualization only: the current LinkedDeque state is displayed before the operation begins.', this.buildNodes(oldItems), {
        size: oldSize, firstId: oldFirst, lastId: oldLast, statsState: oldState
      });

      if (oldSize === 0) {
        const pnode = { x: V.originX - 100, y: V.upY, target: newId, label: 'newNode' };
        const nn = this.allocNode(newItem, V.originX, V.upY, null, null);

        recorder.emit(`A new node object is created with previous = null and next = null (element = ${value}).`, [nn], {
          size: 0, pnode, firstId: null, lastId: null, flashNew: [newId], pause: true
        });

        const nextItems = Object.freeze([newItem]);
        const nextState = new LinkedDequeState(nextItems);

        recorder.emitAssignment({
          beforeNodes: [nn], beforeExtra: { size: 0, pnode, firstId: null, lastId: null },
          afterNodes: [nn], afterExtra: { size: 0, pnode, firstId: newId, lastId: null },
          source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'first' }],
          phase1Text: 'newNode is going to be stored in the first field.',
          phase2Text: 'The first field is selected to be updated.',
          phase3Text: 'The first field now references the new node object.'
        });

        recorder.emitAssignment({
          beforeNodes: [nn], beforeExtra: { size: 0, pnode, firstId: newId, lastId: null },
          afterNodes: [nn], afterExtra: { size: 0, pnode, firstId: newId, lastId: newId, statsState: nextState },
          source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'last' }],
          phase1Text: 'newNode is going to be stored in the last field.',
          phase2Text: 'The last field is selected to be updated.',
          phase3Text: 'The last field now references the new node object.'
        });

        const nnDown = { ...nn, y: V.originY };
        recorder.emit('Visualization only: the new node is drawn in its final deque position.', [nnDown], {
          size: 0, pnode, firstId: newId, lastId: newId, pause: true
        });
        recorder.emit('The size field is incremented because one element reference was added.', [nnDown], {
          size: 1, pnode, firstId: newId, lastId: newId, flashStruct: ['size'], pause: true
        });
        recorder.emit('The method returns, so the local variable newNode is removed from the call stack.', [nnDown], {
          size: 1, pnode, firstId: newId, lastId: newId, flashPNodeCross: true, pause: true
        });
        recorder.emit('Visualization only: the completed LinkedDeque state is displayed.', [nnDown], {
          size: 1, firstId: newId, lastId: newId
        });

        this.state = nextState;
        return;
      }

      const shiftedOld = this.buildNodes(oldItems, V.originY, DOUBLE_STEP);
      recorder.emit('Visualization only: existing nodes move right to make room for the new first node.', shiftedOld, {
        size: oldSize, firstId: oldFirst, lastId: oldLast, pause: true
      });

      const pnode = { x: V.originX - 100, y: V.upY, target: newId, label: 'newNode' };
      const nnUninit = this.allocNode(newItem, V.originX, V.upY, null, UNINITIALIZED);

      recorder.emit(`A new node object is created with previous = null; newNode references it (element = ${value}).`, [nnUninit, ...shiftedOld], {
        size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, flashNew: [newId], pause: true
      });

      const nnLinkedNext = { ...nnUninit, next: oldFirst };
      recorder.emitAssignment({
        beforeNodes: [nnUninit, ...shiftedOld],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
        afterNodes: [nnLinkedNext, ...shiftedOld],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
        source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'next', key: newId }],
        phase1Text: 'deque.first is going to initialize newNode.next.',
        phase2Text: 'newNode.next is selected to be updated.',
        phase3Text: 'newNode.next now references the former first node.'
      });

      const shiftedLinked = shiftedOld.map(n => n.id === oldFirst ? { ...n, prev: newId } : n);
      recorder.emitAssignment({
        beforeNodes: [nnLinkedNext, ...shiftedOld],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
        afterNodes: [nnLinkedNext, ...shiftedLinked],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
        source: { kind: 'pnode' }, targets: [{ kind: 'prev', key: oldFirst }],
        phase1Text: 'newNode is going to update formerFirst.previous.',
        phase2Text: 'formerFirst.previous is selected to be updated.',
        phase3Text: 'formerFirst.previous now references the new node.'
      });

      const nextItems = Object.freeze([newItem, ...oldItems]);
      const nextState = new LinkedDequeState(nextItems);

      recorder.emitAssignment({
        beforeNodes: [nnLinkedNext, ...shiftedLinked],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
        afterNodes: [nnLinkedNext, ...shiftedLinked],
        afterExtra: { size: oldSize, pnode, firstId: newId, lastId: oldLast, statsState: nextState },
        source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'first' }],
        phase1Text: 'newNode is going to be stored in the first field.',
        phase2Text: 'The first field is selected to be updated.',
        phase3Text: 'The first field now references the new node object.'
      });

      const nnDown = { ...nnLinkedNext, y: V.originY };
      recorder.emit('Visualization only: the new node is drawn in its final deque position.', [nnDown, ...shiftedLinked], {
        size: oldSize, pnode, firstId: newId, lastId: oldLast, pause: true
      });

      recorder.emit('The size field is incremented because one element reference was added.', [nnDown, ...shiftedLinked], {
        size: oldSize + 1, pnode, firstId: newId, lastId: oldLast, flashStruct: ['size'], pause: true
      });

      recorder.emit('The method returns, so the local variable newNode is removed from the call stack.', [nnDown, ...shiftedLinked], {
        size: oldSize + 1, pnode, firstId: newId, lastId: oldLast, flashPNodeCross: true, pause: true
      });

      recorder.emit('Visualization only: the completed LinkedDeque state is displayed.', [nnDown, ...shiftedLinked], {
        size: oldSize + 1, firstId: newId, lastId: oldLast
      });

      this.state = nextState;
    }

    append(value, recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const newItem = new DequeItem(value);
      const newId = newItem.id;
      const oldNodes = this.buildNodes(oldItems);
      const oldFirst = oldItems[0]?.id ?? null;
      const oldLast = oldItems.at(-1)?.id ?? null;

      recorder.emit('Visualization only: the current LinkedDeque state is displayed before the operation begins.', oldNodes, {
        size: oldSize, firstId: oldFirst, lastId: oldLast, statsState: oldState
      });

      const x = V.originX + oldSize * DOUBLE_STEP;
      const y = V.upY - 25;
      const pnode = { x: x - 100, y, target: newId, label: 'newNode' };

      if (oldSize === 0) {
        const nn = this.allocNode(newItem, x, y, null, null);
        recorder.emit(`A new node object is created with previous = null and next = null (element = ${value}).`, [nn], {
          size: 0, pnode, firstId: null, lastId: null, flashNew: [newId], pause: true
        });

        const nextItems = Object.freeze([newItem]);
        const nextState = new LinkedDequeState(nextItems);

        recorder.emitAssignment({
          beforeNodes: [nn], beforeExtra: { size: 0, pnode, firstId: null, lastId: null },
          afterNodes: [nn], afterExtra: { size: 0, pnode, firstId: newId, lastId: null },
          source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'first' }],
          phase1Text: 'newNode is going to be stored in the first field.',
          phase2Text: 'The first field is selected to be updated.',
          phase3Text: 'The first field now references the new node object.'
        });

        recorder.emitAssignment({
          beforeNodes: [nn], beforeExtra: { size: 0, pnode, firstId: newId, lastId: null },
          afterNodes: [nn], afterExtra: { size: 0, pnode, firstId: newId, lastId: newId, statsState: nextState },
          source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'last' }],
          phase1Text: 'newNode is going to be stored in the last field.',
          phase2Text: 'The last field is selected to be updated.',
          phase3Text: 'The last field now references the new node object.'
        });

        const nnDown = { ...nn, y: V.originY };
        recorder.emit('Visualization only: the new node is drawn in its final deque position.', [nnDown], {
          size: 0, pnode, firstId: newId, lastId: newId, pause: true
        });
        recorder.emit('The size field is incremented because one element reference was added.', [nnDown], {
          size: 1, pnode, firstId: newId, lastId: newId, flashStruct: ['size'], pause: true
        });
        recorder.emit('The method returns, so the local variable newNode is removed from the call stack.', [nnDown], {
          size: 1, pnode, firstId: newId, lastId: newId, flashPNodeCross: true, pause: true
        });
        recorder.emit('Visualization only: the completed LinkedDeque state is displayed.', [nnDown], {
          size: 1, firstId: newId, lastId: newId
        });

        this.state = nextState;
        return;
      }

      const nn = this.allocNode(newItem, x, y, UNINITIALIZED, null);
      recorder.emit(`A new node object is created with next = null (element = ${value}).`, [...oldNodes, nn], {
        size: oldSize, pnode, firstId: oldFirst, lastId: oldLast,
        straightLastArrow: oldSize === 1, flashNew: [newId], pause: true
      });

      recorder.emit('The algorithm accesses the tail node directly through deque.last in O(1).', [...oldNodes, nn], {
        size: oldSize, pnode, firstId: oldFirst, lastId: oldLast,
        redStruct: ['last'], straightLastArrow: oldSize === 1, pause: true
      });

      const nnLinkedPrev = { ...nn, prev: oldLast };
      recorder.emitAssignment({
        beforeNodes: [...oldNodes, nn],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1 },
        afterNodes: [...oldNodes, nnLinkedPrev],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1 },
        source: { kind: 'struct', key: 'last' }, targets: [{ kind: 'prev', key: newId }],
        phase1Text: 'deque.last is going to initialize newNode.previous.',
        phase2Text: 'newNode.previous is selected to be updated.',
        phase3Text: 'newNode.previous now references the tail node.'
      });

      const linkedOld = oldNodes.map(n => n.id === oldLast ? { ...n, next: newId } : n);
      recorder.emitAssignment({
        beforeNodes: [...oldNodes, nnLinkedPrev],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1 },
        afterNodes: [...linkedOld, nnLinkedPrev],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1 },
        source: { kind: 'pnode' }, targets: [{ kind: 'next', key: oldLast }],
        phase1Text: 'newNode is going to be stored in last.next.',
        phase2Text: 'last.next is selected to be updated.',
        phase3Text: 'last.next now references the new node object.'
      });

      const nnDown = { ...nnLinkedPrev, y: V.originY };
      recorder.emit('Visualization only: the new node is drawn in its final deque position.', [...linkedOld, nnDown], {
        size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1, pause: true
      });

      const nextItems = Object.freeze([...oldItems, newItem]);
      const nextState = new LinkedDequeState(nextItems);

      recorder.emitAssignment({
        beforeNodes: [...linkedOld, nnDown],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1 },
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

      recorder.emit('Visualization only: the completed LinkedDeque state is displayed.', [...linkedOld, nnDown], {
        size: oldSize + 1, firstId: oldFirst, lastId: newId
      });

      this.state = nextState;
    }

    deleteFirst(recorder) {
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
      const twoNodes = oldSize === 2;

      recorder.emit('Visualization only: the current LinkedDeque state is displayed before the operation begins.', oldNodes, {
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

      let linkedNodes = oldNodes;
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
      } else {
        linkedNodes = oldNodes.map(n => n.id === newFirst ? { ...n, prev: null } : n);
        recorder.emitAssignment({
          beforeNodes: oldNodes,
          beforeExtra: {
            size: oldSize,
            firstId: newFirst,
            lastId: last0,
            detourFirst: true,
            firstDetourAmount: 1
          },
          afterNodes: linkedNodes,
          afterExtra: {
            size: oldSize,
            firstId: newFirst,
            lastId: last0,
            detourFirst: true,
            firstDetourAmount: 1
          },
          accessPtr: { kind: 'struct', key: 'first' },
          source: [],
          targets: [{ kind: 'prev', key: newFirst }],
          phase1Text: 'null is going to be stored in first.previous.',
          phase2Text: 'first.previous is selected to be updated.',
          phase3Text: 'first.previous now stores null.'
        });
      }

      const newItems = Object.freeze(oldItems.slice(1));
      const nextState = new LinkedDequeState(newItems);

      recorder.emit('The size field is decremented because one element reference was removed.', linkedNodes, {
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

      recorder.emit('The unlinked node object is unreachable from the deque; the Java garbage collector may reclaim it later.', linkedNodes, {
        size: oldSize - 1,
        firstId: newFirst,
        lastId: newLast,
        crossNodes: [removedId],
        detourFirst: newFirst !== null,
        firstDetourAmount: newFirst !== null ? 1 : 0,
        pause: true
      });

      const remaining = linkedNodes.filter(n => n.id !== removedId).map(n => ({ ...n }));
      recorder.emit('Visualization only: the unreachable node object is removed from the drawing after being marked as unreachable and eligible for later garbage collection.', remaining, {
        size: oldSize - 1,
        firstId: newFirst,
        lastId: newLast,
        detourFirst: newFirst !== null,
        firstDetourAmount: newFirst !== null ? 1 : 0,
        keepCurvedLastArrow: twoNodes,
        pause: true
      });

      if (newFirst !== null) {
        recorder.emit('Visualization only: the first and last references straighten.', remaining, {
          size: oldSize - 1,
          firstId: newFirst,
          lastId: newLast,
          detourFirst: false,
          firstDetourAmount: 0,
          keepCurvedLastArrow: false,
          pause: true
        });
      }

      const compact = this.buildNodes(newItems);
      if (compact.length > 0) {
        recorder.emit('Visualization only: the remaining nodes are redrawn at the front of the deque.', compact, {
          size: oldSize - 1,
          firstId: newFirst,
          lastId: newLast,
          pause: true
        });
      }

      recorder.emit('Visualization only: the completed LinkedDeque state is displayed.', compact, {
        size: oldSize - 1,
        firstId: newFirst,
        lastId: newLast
      });

      this.state = nextState;
      return removedVal;
    }

    deleteLast(recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      if (oldSize === 0) return null;

      const oldNodes = this.buildNodes(oldItems);
      const removedId = oldItems.at(-1).id;
      const removedVal = oldItems.at(-1).value;
      const first0 = oldItems[0].id;
      const newLast = oldSize > 1 ? oldItems[oldSize - 2].id : null;
      const newFirst = oldSize === 1 ? null : first0;
      const twoNodes = oldSize === 2;

      recorder.emit('Visualization only: the current LinkedDeque state is displayed before the operation begins.', oldNodes, {
        size: oldSize, firstId: first0, lastId: removedId, statsState: oldState
      });

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: first0, lastId: removedId },
        afterNodes: oldNodes,
        afterExtra: {
          size: oldSize,
          firstId: first0,
          lastId: newLast,
          straightLastArrow: twoNodes
        },
        source: [{ kind: 'struct', key: 'last' }, { kind: 'prev', key: removedId }],
        targets: [{ kind: 'struct', key: 'last' }],
        phase1Text: newLast !== null
          ? 'last.previous is going to be read to update the last field.'
          : 'last.previous (null) is going to be read to update the last field.',
        phase2Text: 'The last field is selected to be updated.',
        phase3Text: newLast !== null
          ? 'The last field now references the node before the removed node.'
          : 'The last field now stores null.'
      });

      let linkedNodes = oldNodes;
      if (oldSize === 1) {
        recorder.emitAssignment({
          beforeNodes: oldNodes,
          beforeExtra: { size: oldSize, firstId: removedId, lastId: null },
          afterNodes: oldNodes,
          afterExtra: { size: oldSize, firstId: null, lastId: null },
          source: [],
          targets: [{ kind: 'struct', key: 'first' }],
          phase1Text: 'The removed node was the only node; null is going to be stored in the first field.',
          phase2Text: 'The first field is selected to be updated.',
          phase3Text: 'The first field now stores null.'
        });
      } else {
        linkedNodes = oldNodes.map(n => n.id === newLast ? { ...n, next: null } : n);
        recorder.emitAssignment({
          beforeNodes: oldNodes,
          beforeExtra: { size: oldSize, firstId: first0, lastId: newLast, straightLastArrow: twoNodes },
          afterNodes: linkedNodes,
          afterExtra: { size: oldSize, firstId: first0, lastId: newLast, straightLastArrow: twoNodes },
          accessPtr: { kind: 'struct', key: 'last' },
          source: [],
          targets: [{ kind: 'next', key: newLast }],
          phase1Text: 'null is going to be stored in last.next.',
          phase2Text: 'last.next is selected to be updated.',
          phase3Text: 'last.next now stores null.'
        });
      }

      const newItems = Object.freeze(oldItems.slice(0, -1));
      const nextState = new LinkedDequeState(newItems);

      recorder.emit('The size field is decremented because one element reference was removed.', linkedNodes, {
        size: oldSize - 1,
        firstId: newFirst,
        lastId: newLast,
        flashStruct: ['size'],
        straightLastArrow: twoNodes,
        statsState: nextState,
        pause: true
      });

      recorder.emit('The unlinked node object is unreachable from the deque; the Java garbage collector may reclaim it later.', linkedNodes, {
        size: oldSize - 1,
        firstId: newFirst,
        lastId: newLast,
        crossNodes: [removedId],
        straightLastArrow: twoNodes,
        pause: true
      });

      const compact = this.buildNodes(newItems);
      recorder.emit('Visualization only: the unreachable node object is removed from the drawing after being marked as unreachable and eligible for later garbage collection.', compact, {
        size: oldSize - 1,
        firstId: newFirst,
        lastId: newLast,
        pause: true
      });

      recorder.emit('Visualization only: the completed LinkedDeque state is displayed.', compact, {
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

      recorder.emit('Visualization only: the current LinkedDeque state is displayed before the operation begins.', nodes, {
        size: items.length, firstId, lastId, statsState: st
      });

      recorder.emit('The algorithm reads deque.first to access the front node object directly.', nodes, {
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

    last(recorder) {
      const st = this.state;
      const items = st.items;
      const nodes = this.buildNodes(items);
      const firstId = items[0].id;
      const lastId = items.at(-1).id;
      const lastVal = items.at(-1).value;

      recorder.emit('Visualization only: the current LinkedDeque state is displayed before the operation begins.', nodes, {
        size: items.length, firstId, lastId, statsState: st
      });

      recorder.emit('The algorithm reads deque.last to access the rear node object directly.', nodes, {
        size: items.length, firstId, lastId, redStruct: ['last'], pause: true
      });

      recorder.emit(`The rear node element reference is read: ${lastVal}.`, nodes, {
        size: items.length, firstId, lastId, redStruct: ['last'], redElement: [lastId], flashElement: [lastId], pause: true
      });

      recorder.emit(`last() returns ${lastVal}.`, nodes, {
        size: items.length, firstId, lastId, visualOnly: true, keepStatus: true
      });

      return lastVal;
    }

    clear(recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const oldNodes = this.buildNodes(oldItems);
      const first0 = oldItems[0]?.id ?? null;
      const last0 = oldItems.at(-1)?.id ?? null;

      recorder.emit('Visualization only: the current LinkedDeque state is displayed before the operation begins.', oldNodes, {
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
      let ghosts = {};
      for (let k = 0; k < oldSize; k++) {
        const curId = oldItems[k].id;
        const curNode = remain.find(n => n.id === curId);
        recorder.emit(
          k === 0
            ? 'After first and last are null, this node object is unreachable from the deque; the Java garbage collector may reclaim it later.'
            : 'This next node is also unreachable (its previous reference is dangling); the Java garbage collector may reclaim it later.',
          remain,
          { size: 0, firstId: null, lastId: null, ghosts, crossNodes: [curId], pause: true }
        );
        if (curNode) {
          ghosts = { ...ghosts, [curId]: { x: curNode.x, y: curNode.y } };
        }
        remain = remain.filter(n => n.id !== curId);
        recorder.emit(
          remain.length > 0
            ? "Visualization only: unreachable node disappears; the following node's previous reference becomes dangling."
            : 'Visualization only: the unreachable node object is removed from the drawing after being marked as unreachable and eligible for later garbage collection.',
          remain,
          { size: 0, firstId: null, lastId: null, ghosts: remain.length > 0 ? ghosts : {}, pause: true }
        );
      }

      recorder.emit('Visualization only: the completed LinkedDeque state is displayed.', [], {
        size: 0, firstId: null, lastId: null, ghosts: {}
      });

      this.state = EMPTY_STATE;
    }
  }

  Object.assign(domain, {
    DequeItem,
    LinkedDequeState,
    EMPTY_STATE,
    DequeUtils,
    SnapshotRecorder,
    LinkedDequeModel,
    DOUBLE_STEP,
    DOUBLE_NODE_W
  });
})(globalThis);
