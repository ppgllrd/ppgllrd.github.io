(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.doublelinkedlist = domains.doublelinkedlist || {});
  const { V, UNINITIALIZED } = AlgoStruct.core.linkedJava;

  const DOUBLE_STEP = 260;
  const DOUBLE_NODE_W = 182;

  class DoubleListItem {
    constructor(value, id = DoubleListItem.nextId++) {
      this.value = value;
      this.id = id;
      Object.freeze(this);
    }
  }
  DoubleListItem.nextId = 1;

  class DoubleLinkedListState {
    constructor(items = []) {
      this.items = Object.freeze([...items]);
      Object.freeze(this);
    }
  }

  const EMPTY_STATE = new DoubleLinkedListState([]);

  const DoubleListUtils = {
    getSize(st) { return st ? st.items.length : 0; },
    getFirst(st) { return st && st.items.length > 0 ? st.items[0].value : null; },
    getLast(st) { return st && st.items.length > 0 ? st.items[st.items.length - 1].value : null; },
    toArray(st) { return st ? st.items.map(x => x.value) : []; }
  };

  const SnapshotRecorder = AlgoStruct.core.linkedJava.createRecorder({
    mode: 'list',
    defaultState: EMPTY_STATE
  });

  /* =================================================================
   * DOUBLE LINKED LIST ENGINE (STRATEGY)
   * ================================================================= */
  class DoubleLinkedListModel {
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
        index: i,
        x: V.originX + shift + i * DOUBLE_STEP,
        y,
        prev: i > 0 ? items[i - 1].id : null,
        next: i < items.length - 1 ? items[i + 1].id : null
      }));
    }

    makePtr(label, target, nodes, fixed = null) {
      const t = (nodes || []).find(n => n.id === target);
      return {
        label,
        target,
        x: fixed?.x ?? (t ? t.x - V.cell : V.originX - 200),
        y: fixed?.y ?? (V.originY - V.auxYOffset)
      };
    }

    allocNode(item, index, x, y, prev = UNINITIALIZED, next = UNINITIALIZED) {
      return { id: item.id, e: item.value, index, x, y, prev, next };
    }

    traverseBidirectional(index, items, nodes, firstId, lastId, recorder) {
      const n = items.length;
      const goForward = index < Math.floor(n / 2);

      let pCur = this.makePtr('current', UNINITIALIZED, nodes, {
        x: goForward ? V.originX - V.cell : V.originX + (n - 1) * DOUBLE_STEP + DOUBLE_NODE_W + 20,
        y: V.originY - V.auxYOffset
      });

      recorder.emit(
        goForward
          ? `Index ${index} < size / 2 (${Math.floor(n / 2)}); traversal will start at list.first and advance forward.`
          : `Index ${index} >= size / 2 (${Math.floor(n / 2)}); traversal will start at list.last and advance backward.`,
        nodes,
        { size: n, firstId, lastId, ptrs: [pCur], pause: true }
      );

      let curId = goForward ? firstId : lastId;
      const startKey = goForward ? 'first' : 'last';
      const pCurStart = this.makePtr('current', curId, nodes, { x: pCur.x, y: pCur.y });

      recorder.emitAssignment({
        beforeNodes: nodes,
        beforeExtra: { size: n, firstId, lastId, ptrs: [pCur] },
        afterNodes: nodes,
        afterExtra: { size: n, firstId, lastId, ptrs: [pCurStart] },
        source: { kind: 'struct', key: startKey },
        targets: [{ kind: 'ptr', key: 'current' }],
        phase1Text: `list.${startKey} is going to initialize current.`,
        phase2Text: 'current is selected to be updated.',
        phase3Text: `current now references the ${startKey} node.`
      });
      pCur = pCurStart;

      if (goForward) {
        for (let k = 0; k < index; k++) {
          const nextId = items[k + 1].id;
          const pCurNext = this.makePtr('current', nextId, nodes, { x: pCur.x, y: pCur.y });
          recorder.emitAssignment({
            beforeNodes: nodes,
            beforeExtra: { size: n, firstId, lastId, ptrs: [pCur] },
            afterNodes: nodes,
            afterExtra: { size: n, firstId, lastId, ptrs: [pCurNext] },
            source: [{ kind: 'ptr', key: 'current' }, { kind: 'next', key: curId }],
            targets: [{ kind: 'ptr', key: 'current' }],
            phase1Text: 'current.next is going to advance current forward.',
            phase2Text: 'current is selected to be updated.',
            phase3Text: 'current now references the next node.'
          });
          curId = nextId;
          pCur = this.makePtr('current', curId, nodes);
          recorder.emit('Visualization only: current aligns beside the next node.', nodes, {
            size: n, firstId, lastId, ptrs: [pCur], pause: true
          });
        }
      } else {
        const steps = n - 1 - index;
        for (let k = 0; k < steps; k++) {
          const prevId = items[n - 1 - k - 1].id;
          const pCurPrev = this.makePtr('current', prevId, nodes, { x: pCur.x, y: pCur.y });
          recorder.emitAssignment({
            beforeNodes: nodes,
            beforeExtra: { size: n, firstId, lastId, ptrs: [pCur] },
            afterNodes: nodes,
            afterExtra: { size: n, firstId, lastId, ptrs: [pCurPrev] },
            source: [{ kind: 'ptr', key: 'current' }, { kind: 'prev', key: curId }],
            targets: [{ kind: 'ptr', key: 'current' }],
            phase1Text: 'current.previous is going to advance current backward.',
            phase2Text: 'current is selected to be updated.',
            phase3Text: 'current now references the previous node.'
          });
          curId = prevId;
          pCur = this.makePtr('current', curId, nodes);
          recorder.emit('Visualization only: current aligns beside the previous node.', nodes, {
            size: n, firstId, lastId, ptrs: [pCur], pause: true
          });
        }
      }

      return { curId, pCur };
    }

    prepend(value, recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const newItem = new DoubleListItem(value);
      const newId = newItem.id;
      const oldFirst = oldItems[0]?.id ?? null;
      const oldLast = oldItems.at(-1)?.id ?? null;

      recorder.emit('Visualization only: current DoubleLinkedList state before prepend begins.', this.buildNodes(oldItems), {
        size: oldSize, firstId: oldFirst, lastId: oldLast, statsState: oldState
      });

      if (oldSize === 0) {
        const pnode = { x: V.originX - 100, y: V.upY, target: newId, label: 'newNode' };
        const nn = this.allocNode(newItem, 0, V.originX, V.upY, null, null);

        recorder.emit(`A new node object is allocated with previous = null, next = null (element = ${value}).`, [nn], {
          size: 0, pnode, firstId: null, lastId: null, flashNew: [newId], pause: true
        });

        const nextItems = Object.freeze([newItem]);
        const nextState = new DoubleLinkedListState(nextItems);

        recorder.emitAssignment({
          beforeNodes: [nn], beforeExtra: { size: 0, pnode, firstId: null, lastId: null },
          afterNodes: [nn], afterExtra: { size: 0, pnode, firstId: newId, lastId: null },
          source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'first' }],
          phase1Text: 'The list is empty; newNode is going to be stored in list.first.',
          phase2Text: 'list.first is selected to be updated.',
          phase3Text: 'list.first now references the new node.'
        });

        recorder.emitAssignment({
          beforeNodes: [nn], beforeExtra: { size: 0, pnode, firstId: newId, lastId: null },
          afterNodes: [nn], afterExtra: { size: 0, pnode, firstId: newId, lastId: newId, statsState: nextState },
          source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'last' }],
          phase1Text: 'newNode is going to be stored in list.last.',
          phase2Text: 'list.last is selected to be updated.',
          phase3Text: 'list.last now references the new node.'
        });

        const nnDown = { ...nn, y: V.originY };
        recorder.emit('Visualization only: the new node moves into its final list position.', [nnDown], {
          size: 0, pnode, firstId: newId, lastId: newId, pause: true
        });
        recorder.emit('The size field is incremented.', [nnDown], {
          size: 1, pnode, firstId: newId, lastId: newId, flashStruct: ['size'], pause: true
        });
        recorder.emit('The method returns; local variable newNode leaves the call stack.', [nnDown], {
          size: 1, pnode, firstId: newId, lastId: newId, flashPNodeCross: true, pause: true
        });
        recorder.emit('Visualization only: completed DoubleLinkedList.', [nnDown], {
          size: 1, firstId: newId, lastId: newId
        });

        this.state = nextState;
        return;
      }

      const shiftedOld = this.buildNodes(oldItems, V.originY, DOUBLE_STEP).map(n => ({ ...n, index: n.index + 1 }));
      recorder.emit('Visualization only: existing nodes move right to make room for the new first node.', shiftedOld, {
        size: oldSize, firstId: oldFirst, lastId: oldLast, pause: true
      });

      const pnode = { x: V.originX - 100, y: V.upY, target: newId, label: 'newNode' };
      const nnUninit = this.allocNode(newItem, 0, V.originX, V.upY, null, UNINITIALIZED);

      recorder.emit(`A new node object is allocated with previous = null; newNode references it (element = ${value}).`, [nnUninit, ...shiftedOld], {
        size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, flashNew: [newId], pause: true
      });

      const nnLinkedNext = { ...nnUninit, next: oldFirst };
      recorder.emitAssignment({
        beforeNodes: [nnUninit, ...shiftedOld],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
        afterNodes: [nnLinkedNext, ...shiftedOld],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
        source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'next', key: newId }],
        phase1Text: 'list.first is going to initialize newNode.next.',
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
      const nextState = new DoubleLinkedListState(nextItems);

      recorder.emitAssignment({
        beforeNodes: [nnLinkedNext, ...shiftedLinked],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
        afterNodes: [nnLinkedNext, ...shiftedLinked],
        afterExtra: { size: oldSize, pnode, firstId: newId, lastId: oldLast, statsState: nextState },
        source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'first' }],
        phase1Text: 'newNode is going to be stored in list.first.',
        phase2Text: 'list.first is selected to be updated.',
        phase3Text: 'list.first now references the new node.'
      });

      const nnDown = { ...nnLinkedNext, y: V.originY };
      recorder.emit('Visualization only: the new node moves into its final list position.', [nnDown, ...shiftedLinked], {
        size: oldSize, pnode, firstId: newId, lastId: oldLast, pause: true
      });

      recorder.emit('The size field is incremented.', [nnDown, ...shiftedLinked], {
        size: oldSize + 1, pnode, firstId: newId, lastId: oldLast, flashStruct: ['size'], pause: true
      });

      recorder.emit('The method returns; local variable newNode leaves the call stack.', [nnDown, ...shiftedLinked], {
        size: oldSize + 1, pnode, firstId: newId, lastId: oldLast, flashPNodeCross: true, pause: true
      });

      recorder.emit('Visualization only: completed DoubleLinkedList.', [nnDown, ...shiftedLinked], {
        size: oldSize + 1, firstId: newId, lastId: oldLast
      });

      this.state = nextState;
    }

    append(value, recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const newItem = new DoubleListItem(value);
      const newId = newItem.id;
      const oldNodes = this.buildNodes(oldItems);
      const oldFirst = oldItems[0]?.id ?? null;
      const oldLast = oldItems.at(-1)?.id ?? null;

      recorder.emit('Visualization only: current DoubleLinkedList state before append begins.', oldNodes, {
        size: oldSize, firstId: oldFirst, lastId: oldLast, statsState: oldState
      });

      const x = V.originX + oldSize * DOUBLE_STEP;
      const y = V.upY - 25;
      const pnode = { x: x - 100, y, target: newId, label: 'newNode' };

      if (oldSize === 0) {
        const nn = this.allocNode(newItem, 0, x, y, null, null);
        recorder.emit(`A new node object is allocated with previous = null, next = null (element = ${value}).`, [nn], {
          size: 0, pnode, firstId: null, lastId: null, flashNew: [newId], pause: true
        });

        const nextItems = Object.freeze([newItem]);
        const nextState = new DoubleLinkedListState(nextItems);

        recorder.emitAssignment({
          beforeNodes: [nn], beforeExtra: { size: 0, pnode, firstId: null, lastId: null },
          afterNodes: [nn], afterExtra: { size: 0, pnode, firstId: newId, lastId: null },
          source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'first' }],
          phase1Text: 'The list is empty; newNode is going to be stored in list.first.',
          phase2Text: 'list.first is selected to be updated.',
          phase3Text: 'list.first now references the new node.'
        });

        recorder.emitAssignment({
          beforeNodes: [nn], beforeExtra: { size: 0, pnode, firstId: newId, lastId: null },
          afterNodes: [nn], afterExtra: { size: 0, pnode, firstId: newId, lastId: newId, statsState: nextState },
          source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'last' }],
          phase1Text: 'newNode is going to be stored in list.last.',
          phase2Text: 'list.last is selected to be updated.',
          phase3Text: 'list.last now references the new node.'
        });

        const nnDown = { ...nn, y: V.originY };
        recorder.emit('Visualization only: the new node moves into its final list position.', [nnDown], {
          size: 0, pnode, firstId: newId, lastId: newId, pause: true
        });
        recorder.emit('The size field is incremented.', [nnDown], {
          size: 1, pnode, firstId: newId, lastId: newId, flashStruct: ['size'], pause: true
        });
        recorder.emit('The method returns; local variable newNode leaves the call stack.', [nnDown], {
          size: 1, pnode, firstId: newId, lastId: newId, flashPNodeCross: true, pause: true
        });
        recorder.emit('Visualization only: completed DoubleLinkedList.', [nnDown], {
          size: 1, firstId: newId, lastId: newId
        });

        this.state = nextState;
        return;
      }

      const nn = this.allocNode(newItem, oldSize, x, y, UNINITIALIZED, null);
      recorder.emit(`A new node object is allocated with next = null (element = ${value}).`, [...oldNodes, nn], {
        size: oldSize, pnode, firstId: oldFirst, lastId: oldLast,
        straightLastArrow: oldSize === 1, flashNew: [newId], pause: true
      });

      recorder.emit('The algorithm accesses the tail node directly through list.last in O(1).', [...oldNodes, nn], {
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
        phase1Text: 'list.last is going to initialize newNode.previous.',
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
        phase3Text: 'last.next now references the new node.'
      });

      const nnDown = { ...nnLinkedPrev, y: V.originY };
      recorder.emit('Visualization only: the new node moves into its final list position.', [...linkedOld, nnDown], {
        size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1, pause: true
      });

      const nextItems = Object.freeze([...oldItems, newItem]);
      const nextState = new DoubleLinkedListState(nextItems);

      recorder.emitAssignment({
        beforeNodes: [...linkedOld, nnDown],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1 },
        afterNodes: [...linkedOld, nnDown],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: newId, statsState: nextState },
        source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'last' }],
        phase1Text: 'newNode is going to be stored in list.last.',
        phase2Text: 'list.last is selected to be updated.',
        phase3Text: 'list.last now references the new node.'
      });

      recorder.emit('The size field is incremented.', [...linkedOld, nnDown], {
        size: oldSize + 1, pnode, firstId: oldFirst, lastId: newId, flashStruct: ['size'], pause: true
      });
      recorder.emit('The method returns; local variable newNode leaves the call stack.', [...linkedOld, nnDown], {
        size: oldSize + 1, pnode, firstId: oldFirst, lastId: newId, flashPNodeCross: true, pause: true
      });
      recorder.emit('Visualization only: completed DoubleLinkedList.', [...linkedOld, nnDown], {
        size: oldSize + 1, firstId: oldFirst, lastId: newId
      });

      this.state = nextState;
    }

    insert(index, value, recorder) {
      if (index === 0) { this.prepend(value, recorder); return; }
      if (index === this.state.items.length) { this.append(value, recorder); return; }

      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const newItem = new DoubleListItem(value);
      const newId = newItem.id;
      const oldNodes = this.buildNodes(oldItems);
      const firstId = oldItems[0].id;
      const lastId = oldItems.at(-1).id;

      recorder.emit('Visualization only: current DoubleLinkedList state before insert begins.', oldNodes, {
        size: oldSize, firstId, lastId, statsState: oldState
      });

      const { curId, pCur } = this.traverseBidirectional(index, oldItems, oldNodes, firstId, lastId, recorder);
      const prevId = oldItems[index - 1].id;
      const pPrevUninit = this.makePtr('previous', UNINITIALIZED, oldNodes, {
        x: pCur.x - 120,
        y: pCur.y
      });
      const pPrev = this.makePtr('previous', prevId, oldNodes, {
        x: pPrevUninit.x,
        y: pPrevUninit.y
      });

      recorder.emit('Local variable previous starts uninitialized.', oldNodes, {
        size: oldSize, firstId, lastId, ptrs: [pCur, pPrevUninit], pause: true
      });

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId, lastId, ptrs: [pCur, pPrevUninit] },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId, lastId, ptrs: [pCur, pPrev] },
        source: [{ kind: 'ptr', key: 'current' }, { kind: 'prev', key: curId }],
        targets: [{ kind: 'ptr', key: 'previous' }],
        phase1Text: 'current.previous is going to initialize previous.',
        phase2Text: 'previous is selected to be updated.',
        phase3Text: 'previous now references the node before insertion point.'
      });

      const shiftedNodes = oldItems.map((item, j) => ({
        id: item.id,
        e: item.value,
        index: j < index ? j : j + 1,
        x: V.originX + (j + (j >= index ? 1 : 0)) * DOUBLE_STEP,
        y: V.originY,
        prev: j === 0 ? null : oldItems[j - 1].id,
        next: j === oldItems.length - 1 ? null : oldItems[j + 1].id
      }));

      const pPrevShifted = this.makePtr('previous', prevId, shiftedNodes);
      const pCurShifted = this.makePtr('current', curId, shiftedNodes);

      recorder.emit('Visualization only: nodes from index onward move right to open a gap.', shiftedNodes, {
        size: oldSize, firstId, lastId, ptrs: [pPrevShifted, pCurShifted], pause: true
      });

      const newX = V.originX + index * DOUBLE_STEP;
      const pnode = { x: newX - 100, y: V.downY, target: newId, label: 'newNode' };
      const nnUninit = this.allocNode(newItem, index, newX, V.downY, UNINITIALIZED, UNINITIALIZED);

      recorder.emit(`A new node object is allocated; newNode references it (element = ${value}).`, [...shiftedNodes, nnUninit], {
        size: oldSize, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted], flashNew: [newId], pause: true
      });

      const nnLinkedNext = { ...nnUninit, next: curId };
      recorder.emitAssignment({
        beforeNodes: [...shiftedNodes, nnUninit],
        beforeExtra: { size: oldSize, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted] },
        afterNodes: [...shiftedNodes, nnLinkedNext],
        afterExtra: { size: oldSize, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted] },
        source: { kind: 'ptr', key: 'current' }, targets: [{ kind: 'next', key: newId }],
        phase1Text: 'current is going to initialize newNode.next.',
        phase2Text: 'newNode.next is selected to be updated.',
        phase3Text: 'newNode.next now references current.'
      });

      const nnLinkedBoth = { ...nnLinkedNext, prev: prevId };
      recorder.emitAssignment({
        beforeNodes: [...shiftedNodes, nnLinkedNext],
        beforeExtra: { size: oldSize, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted] },
        afterNodes: [...shiftedNodes, nnLinkedBoth],
        afterExtra: { size: oldSize, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted] },
        source: { kind: 'ptr', key: 'previous' }, targets: [{ kind: 'prev', key: newId }],
        phase1Text: 'previous is going to initialize newNode.previous.',
        phase2Text: 'newNode.previous is selected to be updated.',
        phase3Text: 'newNode.previous now references previous.'
      });

      const prevLinkedNodes = shiftedNodes.map(n => n.id === prevId ? { ...n, next: newId } : n);
      recorder.emitAssignment({
        beforeNodes: [...shiftedNodes, nnLinkedBoth],
        beforeExtra: { size: oldSize, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted] },
        afterNodes: [...prevLinkedNodes, nnLinkedBoth],
        afterExtra: { size: oldSize, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted] },
        source: { kind: 'pnode' }, targets: [{ kind: 'next', key: prevId }],
        phase1Text: 'newNode is going to be stored in previous.next.',
        phase2Text: 'previous.next is selected to be updated.',
        phase3Text: 'previous.next now references newNode.'
      });

      const bothLinkedNodes = prevLinkedNodes.map(n => n.id === curId ? { ...n, prev: newId } : n);
      const nextArr = [...oldItems];
      nextArr.splice(index, 0, newItem);
      const nextState = new DoubleLinkedListState(nextArr);

      recorder.emitAssignment({
        beforeNodes: [...prevLinkedNodes, nnLinkedBoth],
        beforeExtra: { size: oldSize, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted] },
        afterNodes: [...bothLinkedNodes, nnLinkedBoth],
        afterExtra: { size: oldSize, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted], statsState: nextState },
        source: { kind: 'pnode' }, targets: [{ kind: 'prev', key: curId }],
        phase1Text: 'newNode is going to be stored in current.previous.',
        phase2Text: 'current.previous is selected to be updated.',
        phase3Text: 'current.previous now references newNode.'
      });

      const nnUp = { ...nnLinkedBoth, y: V.originY };
      const orderedNodes = [...bothLinkedNodes, nnUp].sort((a, b) => a.x - b.x);

      recorder.emit('Visualization only: the new node moves into the main list sequence.', orderedNodes, {
        size: oldSize, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted], pause: true
      });

      recorder.emit('The size field is incremented.', orderedNodes, {
        size: oldSize + 1, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted], flashStruct: ['size'], pause: true
      });

      recorder.emit('The method returns; previous, current, and newNode leave the call stack.', orderedNodes, {
        size: oldSize + 1, pnode, firstId, lastId, ptrs: [pPrevShifted, pCurShifted],
        flashPNodeCross: true, crossPtrs: ['previous', 'current'], pause: true
      });

      recorder.emit('Visualization only: completed DoubleLinkedList.', orderedNodes, {
        size: oldSize + 1, firstId, lastId
      });

      this.state = nextState;
    }

    get(index, recorder) {
      const st = this.state;
      const items = st.items;
      const nodes = this.buildNodes(items);
      const firstId = items[0]?.id ?? null;
      const lastId = items.at(-1)?.id ?? null;

      recorder.emit('Visualization only: current DoubleLinkedList state before get begins.', nodes, {
        size: items.length, firstId, lastId, statsState: st
      });

      if (index === 0) {
        recorder.emit('The algorithm uses list.first to reach the first node in O(1).', nodes, {
          size: items.length, firstId, lastId, redStruct: ['first'], pause: true
        });
        recorder.emit(`Target element at index 0 is ${items[0].value}.`, nodes, {
          size: items.length, firstId, lastId, redStruct: ['first'], redElement: [firstId], flashElement: [firstId], pause: true
        });
        recorder.emit(`get(0) returns ${items[0].value}.`, nodes, {
          size: items.length, firstId, lastId, visualOnly: true, keepStatus: true
        });
        return items[0].value;
      }

      if (index === items.length - 1) {
        recorder.emit('The algorithm uses list.last to reach the final node in O(1).', nodes, {
          size: items.length, firstId, lastId, redStruct: ['last'], pause: true
        });
        recorder.emit(`Target element at index ${index} is ${items[index].value}.`, nodes, {
          size: items.length, firstId, lastId, redStruct: ['last'], redElement: [lastId], flashElement: [lastId], pause: true
        });
        recorder.emit(`get(${index}) returns ${items[index].value}.`, nodes, {
          size: items.length, firstId, lastId, visualOnly: true, keepStatus: true
        });
        return items[index].value;
      }

      const { curId, pCur } = this.traverseBidirectional(index, items, nodes, firstId, lastId, recorder);
      recorder.emit(`Target node found; its element reference yields ${items[index].value}.`, nodes, {
        size: items.length, firstId, lastId, ptrs: [pCur], redElement: [curId], flashElement: [curId], pause: true
      });
      recorder.emit('The method returns; local variable current leaves the call stack.', nodes, {
        size: items.length, firstId, lastId, ptrs: [pCur], crossPtrs: ['current'], pause: true
      });
      recorder.emit(`get(${index}) returns ${items[index].value}.`, nodes, {
        size: items.length, firstId, lastId, visualOnly: true, keepStatus: true
      });
      return items[index].value;
    }

    set(index, newValue, recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldNodes = this.buildNodes(oldItems);
      const firstId = oldItems[0].id;
      const lastId = oldItems.at(-1).id;
      const newArr = oldItems.map((item, idx) => idx === index ? new DoubleListItem(newValue, item.id) : item);
      const nextState = new DoubleLinkedListState(newArr);
      const updatedNodes = this.buildNodes(newArr);

      recorder.emit('Visualization only: current DoubleLinkedList state before set begins.', oldNodes, {
        size: oldItems.length, firstId, lastId, statsState: oldState
      });

      if (index === 0) {
        recorder.emit('The algorithm uses list.first to reach the first node in O(1).', oldNodes, {
          size: oldItems.length, firstId, lastId, redStruct: ['first'], pause: true
        });
        recorder.emit('Target node located; its element reference will be replaced.', oldNodes, {
          size: oldItems.length, firstId, lastId, redStruct: ['first'], flashElement: [firstId], pause: true
        });
        recorder.emit(`target.element now references value object ${newValue}.`, updatedNodes, {
          size: oldItems.length, firstId, lastId, writeElement: [firstId], statsState: nextState, pause: true
        });
        recorder.emit('Visualization only: completed DoubleLinkedList.', updatedNodes, {
          size: oldItems.length, firstId, lastId
        });
        this.state = nextState;
        return;
      }

      if (index === oldItems.length - 1) {
        recorder.emit('The algorithm uses list.last to reach the final node in O(1).', oldNodes, {
          size: oldItems.length, firstId, lastId, redStruct: ['last'], pause: true
        });
        recorder.emit('Target node located; its element reference will be replaced.', oldNodes, {
          size: oldItems.length, firstId, lastId, redStruct: ['last'], flashElement: [lastId], pause: true
        });
        recorder.emit(`target.element now references value object ${newValue}.`, updatedNodes, {
          size: oldItems.length, firstId, lastId, writeElement: [lastId], statsState: nextState, pause: true
        });
        recorder.emit('Visualization only: completed DoubleLinkedList.', updatedNodes, {
          size: oldItems.length, firstId, lastId
        });
        this.state = nextState;
        return;
      }

      const { curId, pCur } = this.traverseBidirectional(index, oldItems, oldNodes, firstId, lastId, recorder);
      recorder.emit('Target node located; its element reference will be replaced.', oldNodes, {
        size: oldItems.length, firstId, lastId, ptrs: [pCur], flashElement: [curId], pause: true
      });
      recorder.emit(`current.element now references value object ${newValue}.`, updatedNodes, {
        size: oldItems.length, firstId, lastId, ptrs: [this.makePtr('current', curId, updatedNodes)],
        writeElement: [curId], statsState: nextState, pause: true
      });
      recorder.emit('The method returns; local variable current leaves the call stack.', updatedNodes, {
        size: oldItems.length, firstId, lastId, ptrs: [this.makePtr('current', curId, updatedNodes)],
        crossPtrs: ['current'], pause: true
      });
      recorder.emit('Visualization only: completed DoubleLinkedList.', updatedNodes, {
        size: oldItems.length, firstId, lastId
      });
      this.state = nextState;
    }

    del(index, recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const oldNodes = this.buildNodes(oldItems);
      const first0 = oldItems[0].id;
      const last0 = oldItems.at(-1).id;
      const removedVal = oldItems[index].value;

      recorder.emit('Visualization only: current DoubleLinkedList state before delete begins.', oldNodes, {
        size: oldSize, firstId: first0, lastId: last0, statsState: oldState
      });

      let curId = null;
      let pCur = null;

      if (index === 0) {
        curId = first0;
        const pCurUninit = this.makePtr('current', UNINITIALIZED, oldNodes, {
          x: V.originX - V.cell,
          y: V.originY - V.auxYOffset
        });
        pCur = this.makePtr('current', curId, oldNodes, { x: pCurUninit.x, y: pCurUninit.y });
        recorder.emit('Index is 0; local variable current starts uninitialized.', oldNodes, {
          size: oldSize, firstId: first0, lastId: last0, ptrs: [pCurUninit], pause: true
        });
        recorder.emitAssignment({
          beforeNodes: oldNodes,
          beforeExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pCurUninit] },
          afterNodes: oldNodes,
          afterExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pCur] },
          source: { kind: 'struct', key: 'first' },
          targets: [{ kind: 'ptr', key: 'current' }],
          phase1Text: 'list.first is going to initialize current.',
          phase2Text: 'current is selected to be updated.',
          phase3Text: 'current now references the first node.'
        });
      } else if (index === oldSize - 1) {
        curId = last0;
        const lastNode = oldNodes[oldSize - 1];
        const pCurUninit = this.makePtr('current', UNINITIALIZED, oldNodes, {
          x: lastNode.x + DOUBLE_NODE_W + 20,
          y: V.originY - V.auxYOffset
        });
        const pCurStart = this.makePtr('current', curId, oldNodes, { x: pCurUninit.x, y: pCurUninit.y });
        recorder.emit('Index equals size - 1; local variable current starts uninitialized.', oldNodes, {
          size: oldSize, firstId: first0, lastId: last0, ptrs: [pCurUninit], pause: true
        });
        recorder.emitAssignment({
          beforeNodes: oldNodes,
          beforeExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pCurUninit] },
          afterNodes: oldNodes,
          afterExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pCurStart] },
          source: { kind: 'struct', key: 'last' },
          targets: [{ kind: 'ptr', key: 'current' }],
          phase1Text: 'list.last is going to initialize current.',
          phase2Text: 'current is selected to be updated.',
          phase3Text: 'current now references the last node.'
        });
        pCur = this.makePtr('current', curId, oldNodes);
        recorder.emit('Visualization only: current aligns beside the target node.', oldNodes, {
          size: oldSize, firstId: first0, lastId: last0, ptrs: [pCur], pause: true
        });
      } else {
        const trav = this.traverseBidirectional(index, oldItems, oldNodes, first0, last0, recorder);
        curId = trav.curId;
        pCur = trav.pCur;
      }

      const prevId = index > 0 ? oldItems[index - 1].id : null;
      const nextId = index < oldSize - 1 ? oldItems[index + 1].id : null;
      const prevFixed = prevId != null
        ? { x: oldNodes[index - 1].x - V.cell, y: V.originY - V.auxYOffset }
        : { x: V.originX - 185, y: V.originY - V.auxYOffset };
      const nextFixed = nextId != null
        ? { x: oldNodes[index + 1].x - V.cell, y: V.originY - V.auxYOffset }
        : { x: oldNodes[index].x + DOUBLE_NODE_W + 20, y: V.originY - V.auxYOffset };

      const pPrevUninit = this.makePtr('previous', UNINITIALIZED, oldNodes, prevFixed);
      const pPrev = this.makePtr('previous', prevId, oldNodes, prevFixed);
      const pNextUninit = this.makePtr('next', UNINITIALIZED, oldNodes, nextFixed);
      const pNext = this.makePtr('next', nextId, oldNodes, nextFixed);

      recorder.emit('Local variables previous and next start uninitialized.', oldNodes, {
        size: oldSize, firstId: first0, lastId: last0, ptrs: [pCur, pPrevUninit, pNextUninit], pause: true
      });

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pCur, pPrevUninit, pNextUninit] },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pCur, pPrev, pNextUninit] },
        source: [{ kind: 'ptr', key: 'current' }, { kind: 'prev', key: curId }],
        targets: [{ kind: 'ptr', key: 'previous' }],
        phase1Text: prevId != null ? 'current.previous is going to initialize previous.' : 'current.previous (null) is going to set previous to null.',
        phase2Text: 'previous is selected to be updated.',
        phase3Text: prevId != null ? 'previous now references the preceding node.' : 'previous now stores null.'
      });

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pCur, pPrev, pNextUninit] },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pCur, pPrev, pNext] },
        source: [{ kind: 'ptr', key: 'current' }, { kind: 'next', key: curId }],
        targets: [{ kind: 'ptr', key: 'next' }],
        phase1Text: nextId != null ? 'current.next is going to initialize next.' : 'current.next (null) is going to set next to null.',
        phase2Text: 'next is selected to be updated.',
        phase3Text: nextId != null ? 'next now references the following node.' : 'next now stores null.'
      });

      const activePtrs = [pCur, pPrev, pNext];
      const firstNeedsDetour = prevId === null && nextId !== null;
      const twoNodeDeleteFirst = oldSize === 2 && prevId === null && nextId !== null;

      let linkedNodes = oldNodes.map(n => ({ ...n }));
      let firstAfterLink = first0;
      let lastAfterLink = last0;

      // Update forward reference using next (RHS) and previous (LHS) when prevId != null
      if (prevId === null) {
        firstAfterLink = nextId;
        recorder.emitAssignment({
          beforeNodes: linkedNodes,
          beforeExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: activePtrs },
          afterNodes: linkedNodes,
          afterExtra: {
            size: oldSize, firstId: nextId, lastId: last0, ptrs: activePtrs,
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0
          },
          source: { kind: 'ptr', key: 'next' },
          targets: [{ kind: 'struct', key: 'first' }],
          phase1Text: nextId != null ? 'next is going to update list.first.' : 'next (null) is going to set list.first to null.',
          phase2Text: 'list.first is selected to be updated.',
          phase3Text: nextId != null ? 'list.first now bypasses current and references next.' : 'list.first now stores null.'
        });
      } else {
        linkedNodes = linkedNodes.map(n => n.id === prevId
          ? { ...n, next: nextId, bypassNext: nextId !== null, bypassNextAbove: true }
          : n);
        recorder.emitAssignment({
          beforeNodes: oldNodes,
          beforeExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: activePtrs },
          afterNodes: linkedNodes,
          afterExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: activePtrs },
          source: { kind: 'ptr', key: 'next' },
          targets: [{ kind: 'next', key: prevId }],
          phase1Text: nextId != null ? 'previous.next is going to be updated with next.' : 'previous.next is going to be updated with next (null).',
          phase2Text: nextId != null ? 'next provides the new successor for previous.next.' : 'next (null) is going to be stored in previous.next.',
          phase3Text: nextId != null ? 'previous.next now arches above current and references next.' : 'previous.next now stores null.'
        });
      }

      // Update backward reference using previous (RHS) and next (LHS) when nextId != null
      if (nextId === null) {
        lastAfterLink = prevId;
        recorder.emitAssignment({
          beforeNodes: linkedNodes,
          beforeExtra: {
            size: oldSize, firstId: firstAfterLink, lastId: last0, ptrs: activePtrs,
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0
          },
          afterNodes: linkedNodes,
          afterExtra: {
            size: oldSize, firstId: firstAfterLink, lastId: prevId, ptrs: activePtrs,
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0
          },
          source: { kind: 'ptr', key: 'previous' },
          targets: [{ kind: 'struct', key: 'last' }],
          phase1Text: prevId != null ? 'previous is going to update list.last.' : 'previous (null) is going to set list.last to null.',
          phase2Text: 'list.last is selected to be updated.',
          phase3Text: prevId != null ? 'list.last now references previous.' : 'list.last now stores null.'
        });
      } else {
        linkedNodes = linkedNodes.map(n => n.id === nextId
          ? { ...n, prev: prevId, bypassPrev: prevId !== null, bypassPrevBelow: true }
          : n);
        recorder.emitAssignment({
          beforeNodes: linkedNodes,
          beforeExtra: {
            size: oldSize, firstId: firstAfterLink, lastId: last0, ptrs: activePtrs,
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0
          },
          afterNodes: linkedNodes,
          afterExtra: {
            size: oldSize, firstId: firstAfterLink, lastId: last0, ptrs: activePtrs,
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0
          },
          source: { kind: 'ptr', key: 'previous' },
          targets: [{ kind: 'prev', key: nextId }],
          phase1Text: prevId != null ? 'next.previous is going to be updated with previous.' : 'next.previous is going to be updated with previous (null).',
          phase2Text: prevId != null ? 'previous provides the new predecessor for next.previous.' : 'previous (null) is going to be stored in next.previous.',
          phase3Text: prevId != null ? 'next.previous now arches below current and references previous.' : 'next.previous now stores null.'
        });
      }

      const newItems = Object.freeze(oldItems.filter((_, idx) => idx !== index));
      const nextState = new DoubleLinkedListState(newItems);

      recorder.emit('The size field is decremented.', linkedNodes, {
        size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: activePtrs,
        detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0,
        keepCurvedLastArrow: twoNodeDeleteFirst, flashStruct: ['size'], statsState: nextState, pause: true
      });

      recorder.emit('The method returns; local variables previous, current, and next leave the call stack.', linkedNodes, {
        size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: activePtrs,
        detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0,
        keepCurvedLastArrow: twoNodeDeleteFirst, crossPtrs: ['previous', 'current', 'next'], pause: true
      });

      recorder.emit('Visualization only: local variable boxes disappear.', linkedNodes, {
        size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [],
        detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0,
        keepCurvedLastArrow: twoNodeDeleteFirst, pause: true
      });

      recorder.emit('The unlinked node is unreachable from the list; Java GC may reclaim it later.', linkedNodes, {
        size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [],
        detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0,
        keepCurvedLastArrow: twoNodeDeleteFirst, crossNodes: [curId], pause: true
      });

      const remainNodes = linkedNodes.filter(n => n.id !== curId);
      recorder.emit('Visualization only: unreachable node disappears.', remainNodes, {
        size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [],
        detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0,
        keepCurvedLastArrow: twoNodeDeleteFirst, pause: true
      });

      const straightenedNodes = remainNodes.map(n => ({
        ...n,
        bypassNext: false,
        bypassPrev: false
      }));

      if ((prevId !== null && nextId !== null) || firstNeedsDetour) {
        recorder.emit('Visualization only: bypass references straighten.', straightenedNodes, {
          size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [],
          detourFirst: false, firstDetourAmount: 0, keepCurvedLastArrow: twoNodeDeleteFirst, pause: true
        });
      }
      if (twoNodeDeleteFirst) {
        recorder.emit('Visualization only: last reference straightens.', straightenedNodes, {
          size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [],
          detourFirst: false, firstDetourAmount: 0, keepCurvedLastArrow: false, pause: true
        });
      }

      const compact = this.buildNodes(newItems);
      if (compact.length > 0) {
        recorder.emit('Visualization only: remaining nodes close the gap.', compact, {
          size: oldSize - 1, firstId: newItems[0]?.id ?? null, lastId: newItems.at(-1)?.id ?? null, ptrs: [], pause: true
        });
      }

      recorder.emit('Visualization only: completed DoubleLinkedList.', compact, {
        size: oldSize - 1, firstId: newItems[0]?.id ?? null, lastId: newItems.at(-1)?.id ?? null
      });

      this.state = nextState;
      return removedVal;
    }

    iterate(recorder) {
      const st = this.state;
      const items = st.items;
      const nodes = this.buildNodes(items);
      const firstId = items[0]?.id ?? null;
      const lastId = items.at(-1)?.id ?? null;
      const itY = V.originY - 150;

      recorder.emit('Visualization only: current DoubleLinkedList state before iteration begins.', nodes, {
        size: items.length, firstId, lastId, statsState: st
      });

      if (items.length === 0) {
        const itUninitialized = { x: V.originX + 130, y: itY, target: UNINITIALIZED };
        const itNull = { ...itUninitialized, target: null };
        recorder.emit('DoubleLinkedListIterator is created with uninitialized current.', nodes, {
          size: 0, firstId: null, lastId: null, iterator: itUninitialized, pause: true
        });
        recorder.emitAssignment({
          beforeNodes: nodes, beforeExtra: { size: 0, firstId: null, lastId: null, iterator: itUninitialized },
          afterNodes: nodes, afterExtra: { size: 0, firstId: null, lastId: null, iterator: itNull },
          source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'iterator' }],
          phase1Text: 'list.first is going to initialize iterator.current.',
          phase2Text: 'iterator.current is selected to be updated.',
          phase3Text: 'iterator.current now stores null.'
        });
        recorder.emit('Iteration is complete because current is null.', nodes, {
          size: 0, firstId: null, lastId: null, iterator: itNull, crossIterator: true, pause: true
        });
        recorder.emit('Output: []', nodes, { size: 0, firstId: null, lastId: null, visualOnly: true, keepStatus: true });
        return [];
      }

      const initIt = { x: V.originX - 100, y: itY, target: UNINITIALIZED };
      recorder.emit('DoubleLinkedListIterator is created with uninitialized current.', nodes, {
        size: items.length, firstId, lastId, iterator: initIt, pause: true
      });

      let it = { x: nodes[0].x - 100, y: itY, target: firstId };
      recorder.emitAssignment({
        beforeNodes: nodes, beforeExtra: { size: items.length, firstId, lastId, iterator: initIt },
        afterNodes: nodes, afterExtra: { size: items.length, firstId, lastId, iterator: it },
        source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'iterator' }],
        phase1Text: 'list.first is going to initialize iterator.current.',
        phase2Text: 'iterator.current is selected to be updated.',
        phase3Text: 'iterator.current now references the first node.'
      });

      const out = [];
      for (let k = 0; k < items.length; k++) {
        const curId = items[k].id;
        const nextId = items[k + 1]?.id ?? null;
        out.push(items[k].value);

        recorder.emit(`next() returns ${items[k].value} — Output: [${out.join(', ')}]`, nodes, {
          size: items.length, firstId, lastId, iterator: it, redElement: [curId], flashElement: [curId], pause: true
        });

        const itArrowUpdated = { x: it.x, y: it.y, target: nextId };
        recorder.emitAssignment({
          beforeNodes: nodes, beforeExtra: { size: items.length, firstId, lastId, iterator: it },
          afterNodes: nodes, afterExtra: { size: items.length, firstId, lastId, iterator: itArrowUpdated },
          source: [{ kind: 'iterator' }, { kind: 'next', key: curId }], targets: [{ kind: 'iterator' }],
          phase1Text: nextId != null ? 'iterator.current.next is going to advance iterator.current.' : 'iterator.current.next (null) is going to set iterator.current to null.',
          phase2Text: 'iterator.current is selected to be updated.',
          phase3Text: nextId != null ? 'iterator.current now references the next node.' : 'iterator.current now stores null.'
        });

        const nt = nodes.find(n => n.id === nextId);
        it = { x: nt ? nt.x - 100 : V.originX + items.length * DOUBLE_STEP - 50, y: itY, target: nextId };
        recorder.emit(nextId != null
          ? 'Visualization only: iterator aligns beside the next node.'
          : 'Visualization only: iterator aligns after the last node.', nodes, {
          size: items.length, firstId, lastId, iterator: it, pause: true
        });
      }

      recorder.emit('Iteration is complete because current is null.', nodes, {
        size: items.length, firstId, lastId, iterator: it, crossIterator: true, pause: true
      });
      recorder.emit(`Output: [${out.join(', ')}]`, nodes, {
        size: items.length, firstId, lastId, visualOnly: true, keepStatus: true
      });

      return out;
    }

    clear(recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const oldNodes = this.buildNodes(oldItems);
      const first0 = oldItems[0]?.id ?? null;
      const last0 = oldItems.at(-1)?.id ?? null;

      recorder.emit('Visualization only: current DoubleLinkedList state before clear begins.', oldNodes, {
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
        phase1Text: 'null is going to be stored in list.first.',
        phase2Text: 'null will be stored in list.first.',
        phase3Text: 'list.first now stores null.'
      });

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: null, lastId: last0 },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId: null, lastId: null },
        source: [], targets: [{ kind: 'struct', key: 'last' }],
        phase1Text: 'null is going to be stored in list.last.',
        phase2Text: 'null will be stored in list.last.',
        phase3Text: 'list.last now stores null.'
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
            ? 'This node is unreachable from the list; Java GC may reclaim it later.'
            : 'This next node is also unreachable (its previous reference is dangling); Java GC may reclaim it later.',
          remain,
          { size: 0, firstId: null, lastId: null, ghosts, crossNodes: [curId], pause: true }
        );
        if (curNode) {
          ghosts = { ...ghosts, [curId]: { x: curNode.x, y: curNode.y } };
        }
        // Intentionally preserve remain[0].prev pointing to curId so it becomes a dangling reference
        remain = remain.filter(n => n.id !== curId);
        recorder.emit(
          remain.length > 0
            ? "Visualization only: unreachable node disappears; the following node's previous reference becomes dangling."
            : 'Visualization only: unreachable node disappears.',
          remain,
          { size: 0, firstId: null, lastId: null, ghosts: remain.length > 0 ? ghosts : {}, pause: true }
        );
      }

      recorder.emit('Visualization only: completed DoubleLinkedList.', [], { size: 0, firstId: null, lastId: null, ghosts: {} });
      this.state = EMPTY_STATE;
    }
  }

  Object.assign(domain, {
    DoubleListItem,
    DoubleLinkedListState,
    EMPTY_STATE,
    DoubleListUtils,
    SnapshotRecorder,
    DoubleLinkedListModel,
    DOUBLE_STEP,
    DOUBLE_NODE_W
  });
})(globalThis);
