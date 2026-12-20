(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.circulardoublelinkedlist = domains.circulardoublelinkedlist || {});
  const { V, UNINITIALIZED } = AlgoStruct.core.linkedJava;

  const DOUBLE_STEP = 260;
  const DOUBLE_NODE_W = 182;

  class CircularDoubleListItem {
    constructor(value, id = CircularDoubleListItem.nextId++) {
      this.value = value;
      this.id = id;
      Object.freeze(this);
    }
  }
  CircularDoubleListItem.nextId = 1;

  class CircularDoubleLinkedListState {
    constructor(items = []) {
      this.items = Object.freeze([...items]);
      Object.freeze(this);
    }
  }

  const EMPTY_STATE = new CircularDoubleLinkedListState([]);

  const CircularDoubleListUtils = {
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
   * CIRCULAR DOUBLE LINKED LIST ENGINE (first + size; tail = first.previous)
   * ================================================================= */
  class CircularDoubleLinkedListModel {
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
      const len = items.length;
      return items.map((item, i) => ({
        id: item.id,
        e: item.value,
        index: i,
        x: V.originX + shift + i * DOUBLE_STEP,
        y,
        prev: len > 0 ? items[(i - 1 + len) % len].id : null,
        next: len > 0 ? items[(i + 1) % len].id : null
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

    traverseBidirectional(index, items, nodes, firstId, recorder) {
      const n = items.length;
      const lastId = items[n - 1].id;
      const goForward = index < Math.floor(n / 2);

      let pCur = this.makePtr('current', UNINITIALIZED, nodes, {
        x: goForward ? V.originX - V.cell : V.originX + (n - 1) * DOUBLE_STEP + DOUBLE_NODE_W + 20,
        y: V.originY - V.auxYOffset
      });

      recorder.emit(
        goForward
          ? `Index ${index} < size / 2 (${Math.floor(n / 2)}); traversal will start at list.first and advance forward.`
          : `Index ${index} >= size / 2 (${Math.floor(n / 2)}); traversal will start at list.first.previous and advance backward.`,
        nodes,
        { size: n, firstId, ptrs: [pCur], pause: true }
      );

      let curId = goForward ? firstId : lastId;
      const pCurStart = this.makePtr('current', curId, nodes, { x: pCur.x, y: pCur.y });

      recorder.emitAssignment({
        beforeNodes: nodes,
        beforeExtra: { size: n, firstId, ptrs: [pCur] },
        afterNodes: nodes,
        afterExtra: { size: n, firstId, ptrs: [pCurStart] },
        source: goForward
          ? { kind: 'struct', key: 'first' }
          : [{ kind: 'struct', key: 'first' }, { kind: 'prev', key: firstId }],
        targets: [{ kind: 'ptr', key: 'current' }],
        phase1Text: goForward
          ? 'list.first is going to initialize current.'
          : 'list.first.previous is going to initialize current at the tail node in O(1).',
        phase2Text: 'current is selected to be updated.',
        phase3Text: goForward
          ? 'current now references the first node.'
          : 'current now references the last node (reached via list.first.previous).'
      });
      pCur = pCurStart;

      if (goForward) {
        for (let k = 0; k < index; k++) {
          const nextId = items[(k + 1) % n].id;
          const pCurNext = this.makePtr('current', nextId, nodes, { x: pCur.x, y: pCur.y });
          recorder.emitAssignment({
            beforeNodes: nodes,
            beforeExtra: { size: n, firstId, ptrs: [pCur] },
            afterNodes: nodes,
            afterExtra: { size: n, firstId, ptrs: [pCurNext] },
            source: [{ kind: 'ptr', key: 'current' }, { kind: 'next', key: curId }],
            targets: [{ kind: 'ptr', key: 'current' }],
            phase1Text: 'current.next is going to advance current forward.',
            phase2Text: 'current is selected to be updated.',
            phase3Text: 'current now references the next node.'
          });
          curId = nextId;
          pCur = this.makePtr('current', curId, nodes);
          recorder.emit('Visualization only: current aligns beside the next node.', nodes, {
            size: n, firstId, ptrs: [pCur], pause: true
          });
        }
      } else {
        const steps = n - 1 - index;
        for (let k = 0; k < steps; k++) {
          const prevId = items[(n - 1 - k - 1 + n) % n].id;
          const pCurPrev = this.makePtr('current', prevId, nodes, { x: pCur.x, y: pCur.y });
          recorder.emitAssignment({
            beforeNodes: nodes,
            beforeExtra: { size: n, firstId, ptrs: [pCur] },
            afterNodes: nodes,
            afterExtra: { size: n, firstId, ptrs: [pCurPrev] },
            source: [{ kind: 'ptr', key: 'current' }, { kind: 'prev', key: curId }],
            targets: [{ kind: 'ptr', key: 'current' }],
            phase1Text: 'current.previous is going to advance current backward.',
            phase2Text: 'current is selected to be updated.',
            phase3Text: 'current now references the previous node.'
          });
          curId = prevId;
          pCur = this.makePtr('current', curId, nodes);
          recorder.emit('Visualization only: current aligns beside the previous node.', nodes, {
            size: n, firstId, ptrs: [pCur], pause: true
          });
        }
      }

      return { curId, pCur };
    }

    initSingleton(newItem, x, y, recorder) {
      const newId = newItem.id;
      const pnode = { x: x - 100, y, target: newId, label: 'newNode' };
      const nnUninit = this.allocNode(newItem, 0, x, y, UNINITIALIZED, UNINITIALIZED);

      recorder.emit(`A new node object is allocated (element = ${newItem.value}); previous and next start uninitialized.`, [nnUninit], {
        size: 0, pnode, firstId: null, flashNew: [newId], pause: true
      });

      const nnSelfPrev = { ...nnUninit, prev: newId };
      recorder.emitAssignment({
        beforeNodes: [nnUninit], beforeExtra: { size: 0, pnode, firstId: null },
        afterNodes: [nnSelfPrev], afterExtra: { size: 0, pnode, firstId: null },
        source: { kind: 'pnode' }, targets: [{ kind: 'prev', key: newId }],
        phase1Text: 'newNode is going to point newNode.previous to itself (circular invariant).',
        phase2Text: 'newNode.previous is selected to be updated.',
        phase3Text: 'newNode.previous now loops back to itself.'
      });

      const nnSelfBoth = { ...nnSelfPrev, next: newId };
      recorder.emitAssignment({
        beforeNodes: [nnSelfPrev], beforeExtra: { size: 0, pnode, firstId: null },
        afterNodes: [nnSelfBoth], afterExtra: { size: 0, pnode, firstId: null },
        source: { kind: 'pnode' }, targets: [{ kind: 'next', key: newId }],
        phase1Text: 'newNode is going to point newNode.next to itself (circular invariant).',
        phase2Text: 'newNode.next is selected to be updated.',
        phase3Text: 'newNode.next now loops back to itself.'
      });

      const nextItems = Object.freeze([newItem]);
      const nextState = new CircularDoubleLinkedListState(nextItems);

      recorder.emitAssignment({
        beforeNodes: [nnSelfBoth], beforeExtra: { size: 0, pnode, firstId: null },
        afterNodes: [nnSelfBoth], afterExtra: { size: 0, pnode, firstId: newId, statsState: nextState },
        source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'first' }],
        phase1Text: 'The list is empty; newNode is going to be stored in list.first.',
        phase2Text: 'list.first is selected to be updated.',
        phase3Text: 'list.first now references the new node (and first.previous is itself).'
      });

      const nnDown = { ...nnSelfBoth, y: V.originY };
      recorder.emit('Visualization only: the new node moves into its final list position.', [nnDown], {
        size: 0, pnode, firstId: newId, pause: true
      });
      recorder.emit('The size field is incremented.', [nnDown], {
        size: 1, pnode, firstId: newId, flashStruct: ['size'], pause: true
      });
      recorder.emit('The method returns; local variable newNode leaves the call stack.', [nnDown], {
        size: 1, pnode, firstId: newId, flashPNodeCross: true, pause: true
      });
      recorder.emit('Visualization only: completed CircularDoubleLinkedList.', [nnDown], {
        size: 1, firstId: newId
      });

      this.state = nextState;
    }

    prepend(value, recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const newItem = new CircularDoubleListItem(value);
      const newId = newItem.id;
      const oldFirst = oldItems[0]?.id ?? null;
      const oldLast = oldItems.at(-1)?.id ?? null;

      recorder.emit('Visualization only: current CircularDoubleLinkedList state before prepend begins.', this.buildNodes(oldItems), {
        size: oldSize, firstId: oldFirst, statsState: oldState
      });

      if (oldSize === 0) {
        this.initSingleton(newItem, V.originX, V.upY, recorder);
        return;
      }

      const shiftedOld = this.buildNodes(oldItems, V.originY, DOUBLE_STEP).map(n => ({ ...n, index: n.index + 1 }));
      recorder.emit('Visualization only: existing nodes move right to make room for the new first node.', shiftedOld, {
        size: oldSize, firstId: oldFirst, pause: true
      });

      const pnode = { x: V.originX - 100, y: V.upY, target: newId, label: 'newNode' };
      const nnUninit = this.allocNode(newItem, 0, V.originX, V.upY, UNINITIALIZED, UNINITIALIZED);

      recorder.emit(`A new node object is allocated; newNode references it (element = ${value}).`, [nnUninit, ...shiftedOld], {
        size: oldSize, pnode, firstId: oldFirst, flashNew: [newId], pause: true
      });

      const nnLinkedNext = { ...nnUninit, next: oldFirst };
      recorder.emitAssignment({
        beforeNodes: [nnUninit, ...shiftedOld],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst },
        afterNodes: [nnLinkedNext, ...shiftedOld],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst },
        source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'next', key: newId }],
        phase1Text: 'list.first is going to initialize newNode.next.',
        phase2Text: 'newNode.next is selected to be updated.',
        phase3Text: 'newNode.next now references the former first node.'
      });

      const nnLinkedBoth = { ...nnLinkedNext, prev: oldLast };
      recorder.emitAssignment({
        beforeNodes: [nnLinkedNext, ...shiftedOld],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst },
        afterNodes: [nnLinkedBoth, ...shiftedOld],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst },
        source: [{ kind: 'struct', key: 'first' }, { kind: 'prev', key: oldFirst }],
        targets: [{ kind: 'prev', key: newId }],
        phase1Text: 'list.first.previous is going to initialize newNode.previous (wrap-around link to tail).',
        phase2Text: 'newNode.previous is selected to be updated.',
        phase3Text: 'newNode.previous now wraps around to the tail node.'
      });

      const shiftedLastLinked = shiftedOld.map(n => n.id === oldLast ? { ...n, next: newId } : n);
      recorder.emitAssignment({
        beforeNodes: [nnLinkedBoth, ...shiftedOld],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst },
        afterNodes: [nnLinkedBoth, ...shiftedLastLinked],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst },
        source: { kind: 'pnode' }, targets: [{ kind: 'next', key: oldLast }],
        phase1Text: 'newNode is going to update tail.next (reached via list.first.previous).',
        phase2Text: 'tail.next is selected to be updated.',
        phase3Text: 'tail.next now wraps around to the new first node.'
      });

      const shiftedBothLinked = shiftedLastLinked.map(n => n.id === oldFirst ? { ...n, prev: newId } : n);
      recorder.emitAssignment({
        beforeNodes: [nnLinkedBoth, ...shiftedLastLinked],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst },
        afterNodes: [nnLinkedBoth, ...shiftedBothLinked],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst },
        source: { kind: 'pnode' }, targets: [{ kind: 'prev', key: oldFirst }],
        phase1Text: 'newNode is going to update formerFirst.previous.',
        phase2Text: 'formerFirst.previous is selected to be updated.',
        phase3Text: 'formerFirst.previous now references the new node.'
      });

      const nextItems = Object.freeze([newItem, ...oldItems]);
      const nextState = new CircularDoubleLinkedListState(nextItems);

      recorder.emitAssignment({
        beforeNodes: [nnLinkedBoth, ...shiftedBothLinked],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst },
        afterNodes: [nnLinkedBoth, ...shiftedBothLinked],
        afterExtra: { size: oldSize, pnode, firstId: newId, statsState: nextState },
        source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'first' }],
        phase1Text: 'newNode is going to be stored in list.first.',
        phase2Text: 'list.first is selected to be updated.',
        phase3Text: 'list.first now references the new node.'
      });

      const nnDown = { ...nnLinkedBoth, y: V.originY };
      recorder.emit('Visualization only: the new node moves into its final list position.', [nnDown, ...shiftedBothLinked], {
        size: oldSize, pnode, firstId: newId, pause: true
      });

      recorder.emit('The size field is incremented.', [nnDown, ...shiftedBothLinked], {
        size: oldSize + 1, pnode, firstId: newId, flashStruct: ['size'], pause: true
      });

      recorder.emit('The method returns; local variable newNode leaves the call stack.', [nnDown, ...shiftedBothLinked], {
        size: oldSize + 1, pnode, firstId: newId, flashPNodeCross: true, pause: true
      });

      recorder.emit('Visualization only: completed CircularDoubleLinkedList.', [nnDown, ...shiftedBothLinked], {
        size: oldSize + 1, firstId: newId
      });

      this.state = nextState;
    }

    append(value, recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const newItem = new CircularDoubleListItem(value);
      const newId = newItem.id;
      const oldNodes = this.buildNodes(oldItems);
      const oldFirst = oldItems[0]?.id ?? null;
      const oldLast = oldItems.at(-1)?.id ?? null;

      recorder.emit('Visualization only: current CircularDoubleLinkedList state before append begins.', oldNodes, {
        size: oldSize, firstId: oldFirst, statsState: oldState
      });

      const x = V.originX + oldSize * DOUBLE_STEP;
      const y = V.upY - 25;

      if (oldSize === 0) {
        this.initSingleton(newItem, x, y, recorder);
        return;
      }

      const pnode = { x: x - 100, y, target: newId, label: 'newNode' };
      const nn = this.allocNode(newItem, oldSize, x, y, UNINITIALIZED, UNINITIALIZED);

      recorder.emit(`A new node object is allocated; newNode references it (element = ${value}).`, [...oldNodes, nn], {
        size: oldSize, pnode, firstId: oldFirst, flashNew: [newId], pause: true
      });

      recorder.emit('The algorithm accesses the tail node directly through list.first.previous in O(1).', [...oldNodes, nn], {
        size: oldSize, pnode, firstId: oldFirst, redStruct: ['first'], redPrev: [oldFirst], pause: true
      });

      const nnLinkedPrev = { ...nn, prev: oldLast };
      recorder.emitAssignment({
        beforeNodes: [...oldNodes, nn],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst },
        afterNodes: [...oldNodes, nnLinkedPrev],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst },
        source: [{ kind: 'struct', key: 'first' }, { kind: 'prev', key: oldFirst }],
        targets: [{ kind: 'prev', key: newId }],
        phase1Text: 'list.first.previous is going to initialize newNode.previous.',
        phase2Text: 'newNode.previous is selected to be updated.',
        phase3Text: 'newNode.previous now references the former tail node.'
      });

      const nnLinkedBoth = { ...nnLinkedPrev, next: oldFirst };
      recorder.emitAssignment({
        beforeNodes: [...oldNodes, nnLinkedPrev],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst },
        afterNodes: [...oldNodes, nnLinkedBoth],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst },
        source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'next', key: newId }],
        phase1Text: 'list.first is going to initialize newNode.next (wrap-around link).',
        phase2Text: 'newNode.next is selected to be updated.',
        phase3Text: 'newNode.next now wraps around to list.first.'
      });

      const linkedLast = oldNodes.map(n => n.id === oldLast ? { ...n, next: newId } : n);
      recorder.emitAssignment({
        beforeNodes: [...oldNodes, nnLinkedBoth],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst },
        afterNodes: [...linkedLast, nnLinkedBoth],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst },
        source: { kind: 'pnode' }, targets: [{ kind: 'next', key: oldLast }],
        phase1Text: 'newNode is going to be stored in oldTail.next (reached via list.first.previous).',
        phase2Text: 'oldTail.next is selected to be updated.',
        phase3Text: 'oldTail.next now references the new node.'
      });

      const nextItems = Object.freeze([...oldItems, newItem]);
      const nextState = new CircularDoubleLinkedListState(nextItems);

      const linkedBoth = linkedLast.map(n => n.id === oldFirst ? { ...n, prev: newId } : n);
      recorder.emitAssignment({
        beforeNodes: [...linkedLast, nnLinkedBoth],
        beforeExtra: { size: oldSize, pnode, firstId: oldFirst },
        afterNodes: [...linkedBoth, nnLinkedBoth],
        afterExtra: { size: oldSize, pnode, firstId: oldFirst, statsState: nextState },
        source: { kind: 'pnode' }, targets: [{ kind: 'prev', key: oldFirst }],
        phase1Text: 'newNode is going to be stored in list.first.previous (new tail wrap-around link).',
        phase2Text: 'list.first.previous is selected to be updated.',
        phase3Text: 'list.first.previous now wraps around to the new tail node.'
      });

      const nnDown = { ...nnLinkedBoth, y: V.originY };
      recorder.emit('Visualization only: the new node moves into its final list position.', [...linkedBoth, nnDown], {
        size: oldSize, pnode, firstId: oldFirst, pause: true
      });

      recorder.emit('The size field is incremented.', [...linkedBoth, nnDown], {
        size: oldSize + 1, pnode, firstId: oldFirst, flashStruct: ['size'], pause: true
      });
      recorder.emit('The method returns; local variable newNode leaves the call stack.', [...linkedBoth, nnDown], {
        size: oldSize + 1, pnode, firstId: oldFirst, flashPNodeCross: true, pause: true
      });
      recorder.emit('Visualization only: completed CircularDoubleLinkedList.', [...linkedBoth, nnDown], {
        size: oldSize + 1, firstId: oldFirst
      });

      this.state = nextState;
    }

    insert(index, value, recorder) {
      if (index === 0) { this.prepend(value, recorder); return; }
      if (index === this.state.items.length) { this.append(value, recorder); return; }

      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const newItem = new CircularDoubleListItem(value);
      const newId = newItem.id;
      const oldNodes = this.buildNodes(oldItems);
      const firstId = oldItems[0].id;

      recorder.emit('Visualization only: current CircularDoubleLinkedList state before insert begins.', oldNodes, {
        size: oldSize, firstId, statsState: oldState
      });

      const { curId, pCur } = this.traverseBidirectional(index, oldItems, oldNodes, firstId, recorder);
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
        size: oldSize, firstId, ptrs: [pCur, pPrevUninit], pause: true
      });

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId, ptrs: [pCur, pPrevUninit] },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId, ptrs: [pCur, pPrev] },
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
        prev: oldItems[(j - 1 + oldSize) % oldSize].id,
        next: oldItems[(j + 1) % oldSize].id
      }));

      const pPrevShifted = this.makePtr('previous', prevId, shiftedNodes);
      const pCurShifted = this.makePtr('current', curId, shiftedNodes);

      recorder.emit('Visualization only: nodes from index onward move right to open a gap.', shiftedNodes, {
        size: oldSize, firstId, ptrs: [pPrevShifted, pCurShifted], pause: true
      });

      const newX = V.originX + index * DOUBLE_STEP;
      const pnode = { x: newX - 100, y: V.downY, target: newId, label: 'newNode' };
      const nnUninit = this.allocNode(newItem, index, newX, V.downY, UNINITIALIZED, UNINITIALIZED);

      recorder.emit(`A new node object is allocated; newNode references it (element = ${value}).`, [...shiftedNodes, nnUninit], {
        size: oldSize, pnode, firstId, ptrs: [pPrevShifted, pCurShifted], flashNew: [newId], pause: true
      });

      const nnLinkedNext = { ...nnUninit, next: curId };
      recorder.emitAssignment({
        beforeNodes: [...shiftedNodes, nnUninit],
        beforeExtra: { size: oldSize, pnode, firstId, ptrs: [pPrevShifted, pCurShifted] },
        afterNodes: [...shiftedNodes, nnLinkedNext],
        afterExtra: { size: oldSize, pnode, firstId, ptrs: [pPrevShifted, pCurShifted] },
        source: { kind: 'ptr', key: 'current' }, targets: [{ kind: 'next', key: newId }],
        phase1Text: 'current is going to initialize newNode.next.',
        phase2Text: 'newNode.next is selected to be updated.',
        phase3Text: 'newNode.next now references current.'
      });

      const nnLinkedBoth = { ...nnLinkedNext, prev: prevId };
      recorder.emitAssignment({
        beforeNodes: [...shiftedNodes, nnLinkedNext],
        beforeExtra: { size: oldSize, pnode, firstId, ptrs: [pPrevShifted, pCurShifted] },
        afterNodes: [...shiftedNodes, nnLinkedBoth],
        afterExtra: { size: oldSize, pnode, firstId, ptrs: [pPrevShifted, pCurShifted] },
        source: { kind: 'ptr', key: 'previous' }, targets: [{ kind: 'prev', key: newId }],
        phase1Text: 'previous is going to initialize newNode.previous.',
        phase2Text: 'newNode.previous is selected to be updated.',
        phase3Text: 'newNode.previous now references previous.'
      });

      const prevLinkedNodes = shiftedNodes.map(n => n.id === prevId ? { ...n, next: newId } : n);
      recorder.emitAssignment({
        beforeNodes: [...shiftedNodes, nnLinkedBoth],
        beforeExtra: { size: oldSize, pnode, firstId, ptrs: [pPrevShifted, pCurShifted] },
        afterNodes: [...prevLinkedNodes, nnLinkedBoth],
        afterExtra: { size: oldSize, pnode, firstId, ptrs: [pPrevShifted, pCurShifted] },
        source: { kind: 'pnode' }, targets: [{ kind: 'next', key: prevId }],
        phase1Text: 'newNode is going to be stored in previous.next.',
        phase2Text: 'previous.next is selected to be updated.',
        phase3Text: 'previous.next now references newNode.'
      });

      const bothLinkedNodes = prevLinkedNodes.map(n => n.id === curId ? { ...n, prev: newId } : n);
      const nextArr = [...oldItems];
      nextArr.splice(index, 0, newItem);
      const nextState = new CircularDoubleLinkedListState(nextArr);

      recorder.emitAssignment({
        beforeNodes: [...prevLinkedNodes, nnLinkedBoth],
        beforeExtra: { size: oldSize, pnode, firstId, ptrs: [pPrevShifted, pCurShifted] },
        afterNodes: [...bothLinkedNodes, nnLinkedBoth],
        afterExtra: { size: oldSize, pnode, firstId, ptrs: [pPrevShifted, pCurShifted], statsState: nextState },
        source: { kind: 'pnode' }, targets: [{ kind: 'prev', key: curId }],
        phase1Text: 'newNode is going to be stored in current.previous.',
        phase2Text: 'current.previous is selected to be updated.',
        phase3Text: 'current.previous now references newNode.'
      });

      const nnUp = { ...nnLinkedBoth, y: V.originY };
      const orderedNodes = [...bothLinkedNodes, nnUp].sort((a, b) => a.x - b.x);

      recorder.emit('Visualization only: the new node moves into the main list sequence.', orderedNodes, {
        size: oldSize, pnode, firstId, ptrs: [pPrevShifted, pCurShifted], pause: true
      });

      recorder.emit('The size field is incremented.', orderedNodes, {
        size: oldSize + 1, pnode, firstId, ptrs: [pPrevShifted, pCurShifted], flashStruct: ['size'], pause: true
      });

      recorder.emit('The method returns; previous, current, and newNode leave the call stack.', orderedNodes, {
        size: oldSize + 1, pnode, firstId, ptrs: [pPrevShifted, pCurShifted],
        flashPNodeCross: true, crossPtrs: ['previous', 'current'], pause: true
      });

      recorder.emit('Visualization only: completed CircularDoubleLinkedList.', orderedNodes, {
        size: oldSize + 1, firstId
      });

      this.state = nextState;
    }

    get(index, recorder) {
      const st = this.state;
      const items = st.items;
      const nodes = this.buildNodes(items);
      const firstId = items[0]?.id ?? null;
      const lastId = items.at(-1)?.id ?? null;

      recorder.emit('Visualization only: current CircularDoubleLinkedList state before get begins.', nodes, {
        size: items.length, firstId, statsState: st
      });

      if (index === 0) {
        recorder.emit('The algorithm uses list.first to reach the first node in O(1).', nodes, {
          size: items.length, firstId, redStruct: ['first'], pause: true
        });
        recorder.emit(`Target element at index 0 is ${items[0].value}.`, nodes, {
          size: items.length, firstId, redStruct: ['first'], redElement: [firstId], flashElement: [firstId], pause: true
        });
        recorder.emit(`get(0) returns ${items[0].value}.`, nodes, {
          size: items.length, firstId, visualOnly: true, keepStatus: true
        });
        return items[0].value;
      }

      if (index === items.length - 1) {
        recorder.emit('The algorithm uses list.first.previous to reach the tail node in O(1).', nodes, {
          size: items.length, firstId, redStruct: ['first'], redPrev: [firstId], pause: true
        });
        recorder.emit(`Target element at index ${index} is ${items[index].value}.`, nodes, {
          size: items.length, firstId, redStruct: ['first'], redPrev: [firstId], redElement: [lastId], flashElement: [lastId], pause: true
        });
        recorder.emit(`get(${index}) returns ${items[index].value}.`, nodes, {
          size: items.length, firstId, visualOnly: true, keepStatus: true
        });
        return items[index].value;
      }

      const { curId, pCur } = this.traverseBidirectional(index, items, nodes, firstId, recorder);
      recorder.emit(`Target node found; its element reference yields ${items[index].value}.`, nodes, {
        size: items.length, firstId, ptrs: [pCur], redElement: [curId], flashElement: [curId], pause: true
      });
      recorder.emit('The method returns; local variable current leaves the call stack.', nodes, {
        size: items.length, firstId, ptrs: [pCur], crossPtrs: ['current'], pause: true
      });
      recorder.emit(`get(${index}) returns ${items[index].value}.`, nodes, {
        size: items.length, firstId, visualOnly: true, keepStatus: true
      });
      return items[index].value;
    }

    set(index, newValue, recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldNodes = this.buildNodes(oldItems);
      const firstId = oldItems[0].id;
      const lastId = oldItems.at(-1).id;
      const newArr = oldItems.map((item, idx) => idx === index ? new CircularDoubleListItem(newValue, item.id) : item);
      const nextState = new CircularDoubleLinkedListState(newArr);
      const updatedNodes = this.buildNodes(newArr);

      recorder.emit('Visualization only: current CircularDoubleLinkedList state before set begins.', oldNodes, {
        size: oldItems.length, firstId, statsState: oldState
      });

      if (index === 0) {
        recorder.emit('The algorithm uses list.first to reach the first node in O(1).', oldNodes, {
          size: oldItems.length, firstId, redStruct: ['first'], pause: true
        });
        recorder.emit('Target node located; its element reference will be replaced.', oldNodes, {
          size: oldItems.length, firstId, redStruct: ['first'], flashElement: [firstId], pause: true
        });
        recorder.emit(`target.element now references value object ${newValue}.`, updatedNodes, {
          size: oldItems.length, firstId, writeElement: [firstId], statsState: nextState, pause: true
        });
        recorder.emit('Visualization only: completed CircularDoubleLinkedList.', updatedNodes, {
          size: oldItems.length, firstId
        });
        this.state = nextState;
        return;
      }

      if (index === oldItems.length - 1) {
        recorder.emit('The algorithm uses list.first.previous to reach the tail node in O(1).', oldNodes, {
          size: oldItems.length, firstId, redStruct: ['first'], redPrev: [firstId], pause: true
        });
        recorder.emit('Target node located; its element reference will be replaced.', oldNodes, {
          size: oldItems.length, firstId, redStruct: ['first'], redPrev: [firstId], flashElement: [lastId], pause: true
        });
        recorder.emit(`target.element now references value object ${newValue}.`, updatedNodes, {
          size: oldItems.length, firstId, writeElement: [lastId], statsState: nextState, pause: true
        });
        recorder.emit('Visualization only: completed CircularDoubleLinkedList.', updatedNodes, {
          size: oldItems.length, firstId
        });
        this.state = nextState;
        return;
      }

      const { curId, pCur } = this.traverseBidirectional(index, oldItems, oldNodes, firstId, recorder);
      recorder.emit('Target node located; its element reference will be replaced.', oldNodes, {
        size: oldItems.length, firstId, ptrs: [pCur], flashElement: [curId], pause: true
      });
      recorder.emit(`current.element now references value object ${newValue}.`, updatedNodes, {
        size: oldItems.length, firstId, ptrs: [this.makePtr('current', curId, updatedNodes)],
        writeElement: [curId], statsState: nextState, pause: true
      });
      recorder.emit('The method returns; local variable current leaves the call stack.', updatedNodes, {
        size: oldItems.length, firstId, ptrs: [this.makePtr('current', curId, updatedNodes)],
        crossPtrs: ['current'], pause: true
      });
      recorder.emit('Visualization only: completed CircularDoubleLinkedList.', updatedNodes, {
        size: oldItems.length, firstId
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

      recorder.emit('Visualization only: current CircularDoubleLinkedList state before delete begins.', oldNodes, {
        size: oldSize, firstId: first0, statsState: oldState
      });

      // Singleton case: list becomes empty
      if (oldSize === 1) {
        const curId = first0;
        const pCurUninit = this.makePtr('current', UNINITIALIZED, oldNodes, {
          x: V.originX - V.cell,
          y: V.originY - V.auxYOffset
        });
        const pCur = this.makePtr('current', curId, oldNodes, { x: pCurUninit.x, y: pCurUninit.y });

        recorder.emit('Only one node exists; local variable current starts uninitialized.', oldNodes, {
          size: 1, firstId: first0, ptrs: [pCurUninit], pause: true
        });
        recorder.emitAssignment({
          beforeNodes: oldNodes, beforeExtra: { size: 1, firstId: first0, ptrs: [pCurUninit] },
          afterNodes: oldNodes, afterExtra: { size: 1, firstId: first0, ptrs: [pCur] },
          source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'ptr', key: 'current' }],
          phase1Text: 'list.first is going to initialize current.',
          phase2Text: 'current is selected to be updated.',
          phase3Text: 'current now references the sole node.'
        });
        recorder.emitAssignment({
          beforeNodes: oldNodes, beforeExtra: { size: 1, firstId: first0, ptrs: [pCur] },
          afterNodes: oldNodes, afterExtra: { size: 1, firstId: null, ptrs: [pCur] },
          source: [], targets: [{ kind: 'struct', key: 'first' }],
          phase1Text: 'The sole node is being removed; null is going to be stored in list.first.',
          phase2Text: 'list.first is selected to be updated.',
          phase3Text: 'list.first now stores null.'
        });
        recorder.emit('The size field is decremented to 0.', oldNodes, {
          size: 0, firstId: null, ptrs: [pCur], flashStruct: ['size'], statsState: EMPTY_STATE, pause: true
        });
        recorder.emit('The method returns; local variable current leaves the call stack.', oldNodes, {
          size: 0, firstId: null, ptrs: [pCur], crossPtrs: ['current'], pause: true
        });
        recorder.emit('Visualization only: local variable box disappears.', oldNodes, {
          size: 0, firstId: null, ptrs: [], pause: true
        });
        recorder.emit('The self-linked node is unreachable from the list; Java GC may reclaim it later.', oldNodes, {
          size: 0, firstId: null, ptrs: [], crossNodes: [curId], pause: true
        });
        recorder.emit('Visualization only: completed CircularDoubleLinkedList.', [], {
          size: 0, firstId: null
        });
        this.state = EMPTY_STATE;
        return removedVal;
      }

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
          size: oldSize, firstId: first0, ptrs: [pCurUninit], pause: true
        });
        recorder.emitAssignment({
          beforeNodes: oldNodes, beforeExtra: { size: oldSize, firstId: first0, ptrs: [pCurUninit] },
          afterNodes: oldNodes, afterExtra: { size: oldSize, firstId: first0, ptrs: [pCur] },
          source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'ptr', key: 'current' }],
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
          size: oldSize, firstId: first0, ptrs: [pCurUninit], pause: true
        });
        recorder.emitAssignment({
          beforeNodes: oldNodes, beforeExtra: { size: oldSize, firstId: first0, ptrs: [pCurUninit] },
          afterNodes: oldNodes, afterExtra: { size: oldSize, firstId: first0, ptrs: [pCurStart] },
          source: [{ kind: 'struct', key: 'first' }, { kind: 'prev', key: first0 }],
          targets: [{ kind: 'ptr', key: 'current' }],
          phase1Text: 'list.first.previous is going to initialize current at the tail node in O(1).',
          phase2Text: 'current is selected to be updated.',
          phase3Text: 'current now references the last node.'
        });
        pCur = this.makePtr('current', curId, oldNodes);
        recorder.emit('Visualization only: current aligns beside the target node.', oldNodes, {
          size: oldSize, firstId: first0, ptrs: [pCur], pause: true
        });
      } else {
        const trav = this.traverseBidirectional(index, oldItems, oldNodes, first0, recorder);
        curId = trav.curId;
        pCur = trav.pCur;
      }

      const prevIndex = (index - 1 + oldSize) % oldSize;
      const nextIndex = (index + 1) % oldSize;
      const prevId = oldItems[prevIndex].id;
      const nextId = oldItems[nextIndex].id;

      const prevFixed = { x: oldNodes[prevIndex].x - V.cell, y: V.originY - V.auxYOffset };
      const nextFixed = { x: oldNodes[nextIndex].x - V.cell, y: V.originY - V.auxYOffset - (oldSize === 2 ? 90 : 0) };

      const pPrevUninit = this.makePtr('previous', UNINITIALIZED, oldNodes, prevFixed);
      const pPrev = this.makePtr('previous', prevId, oldNodes, prevFixed);
      const pNextUninit = this.makePtr('next', UNINITIALIZED, oldNodes, nextFixed);
      const pNext = this.makePtr('next', nextId, oldNodes, nextFixed);

      recorder.emit('Local variables previous and next start uninitialized.', oldNodes, {
        size: oldSize, firstId: first0, ptrs: [pCur, pPrevUninit, pNextUninit], pause: true
      });

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: first0, ptrs: [pCur, pPrevUninit, pNextUninit] },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId: first0, ptrs: [pCur, pPrev, pNextUninit] },
        source: [{ kind: 'ptr', key: 'current' }, { kind: 'prev', key: curId }],
        targets: [{ kind: 'ptr', key: 'previous' }],
        phase1Text: 'current.previous is going to initialize previous.',
        phase2Text: 'previous is selected to be updated.',
        phase3Text: index === 0
          ? 'previous now wraps around to the tail node.'
          : 'previous now references the preceding node.'
      });

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: first0, ptrs: [pCur, pPrev, pNextUninit] },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId: first0, ptrs: [pCur, pPrev, pNext] },
        source: [{ kind: 'ptr', key: 'current' }, { kind: 'next', key: curId }],
        targets: [{ kind: 'ptr', key: 'next' }],
        phase1Text: 'current.next is going to initialize next.',
        phase2Text: 'next is selected to be updated.',
        phase3Text: index === oldSize - 1
          ? 'next now wraps around to list.first.'
          : 'next now references the following node.'
      });

      const activePtrs = [pCur, pPrev, pNext];
      const deletingFirst = index === 0;
      const deletingLast = index === oldSize - 1;
      const deletingMiddle = !deletingFirst && !deletingLast;

      let linkedNodes = oldNodes.map(n => ({ ...n }));
      let firstAfterLink = first0;

      // Update list.first if removing index 0
      if (deletingFirst) {
        firstAfterLink = nextId;
        recorder.emitAssignment({
          beforeNodes: linkedNodes,
          beforeExtra: { size: oldSize, firstId: first0, ptrs: activePtrs },
          afterNodes: linkedNodes,
          afterExtra: {
            size: oldSize, firstId: nextId, ptrs: activePtrs,
            detourFirst: true, firstDetourAmount: 1
          },
          source: { kind: 'ptr', key: 'next' },
          targets: [{ kind: 'struct', key: 'first' }],
          phase1Text: 'next is going to update list.first.',
          phase2Text: 'list.first is selected to be updated.',
          phase3Text: 'list.first now bypasses current and references next.'
        });
      }

      // Update previous.next = next
      const afterPrevNext = linkedNodes.map(n => n.id === prevId
        ? {
            ...n,
            next: nextId,
            bypassNext: deletingMiddle,
            bypassNextAbove: true
          }
        : n);
      recorder.emitAssignment({
        beforeNodes: linkedNodes,
        beforeExtra: {
          size: oldSize, firstId: firstAfterLink, ptrs: activePtrs,
          detourFirst: deletingFirst, firstDetourAmount: deletingFirst ? 1 : 0
        },
        afterNodes: afterPrevNext,
        afterExtra: {
          size: oldSize, firstId: firstAfterLink, ptrs: activePtrs,
          detourFirst: deletingFirst, firstDetourAmount: deletingFirst ? 1 : 0
        },
        source: { kind: 'ptr', key: 'next' },
        targets: [{ kind: 'next', key: prevId }],
        phase1Text: 'next is going to be stored in previous.next.',
        phase2Text: 'previous.next is selected to be updated.',
        phase3Text: prevId === nextId
          ? 'previous.next now loops back to itself.'
          : deletingMiddle
            ? 'previous.next now arches above current and references next.'
            : 'previous.next now wraps around to the new boundary node.'
      });
      linkedNodes = afterPrevNext;

      // Update next.previous = previous
      const afterNextPrev = linkedNodes.map(n => n.id === nextId
        ? {
            ...n,
            prev: prevId,
            bypassPrev: deletingMiddle,
            bypassPrevBelow: true
          }
        : n);
      recorder.emitAssignment({
        beforeNodes: linkedNodes,
        beforeExtra: {
          size: oldSize, firstId: firstAfterLink, ptrs: activePtrs,
          detourFirst: deletingFirst, firstDetourAmount: deletingFirst ? 1 : 0
        },
        afterNodes: afterNextPrev,
        afterExtra: {
          size: oldSize, firstId: firstAfterLink, ptrs: activePtrs,
          detourFirst: deletingFirst, firstDetourAmount: deletingFirst ? 1 : 0
        },
        source: { kind: 'ptr', key: 'previous' },
        targets: [{ kind: 'prev', key: nextId }],
        phase1Text: 'previous is going to be stored in next.previous.',
        phase2Text: 'next.previous is selected to be updated.',
        phase3Text: prevId === nextId
          ? 'next.previous now loops back to itself.'
          : deletingMiddle
            ? 'next.previous now arches below current and references previous.'
            : 'next.previous now wraps around to the new boundary node.'
      });
      linkedNodes = afterNextPrev;

      const newItems = Object.freeze(oldItems.filter((_, idx) => idx !== index));
      const nextState = new CircularDoubleLinkedListState(newItems);

      recorder.emit('The size field is decremented.', linkedNodes, {
        size: oldSize - 1, firstId: firstAfterLink, ptrs: activePtrs,
        detourFirst: deletingFirst, firstDetourAmount: deletingFirst ? 1 : 0,
        flashStruct: ['size'], statsState: nextState, pause: true
      });

      recorder.emit('The method returns; local variables previous, current, and next leave the call stack.', linkedNodes, {
        size: oldSize - 1, firstId: firstAfterLink, ptrs: activePtrs,
        detourFirst: deletingFirst, firstDetourAmount: deletingFirst ? 1 : 0,
        crossPtrs: ['previous', 'current', 'next'], pause: true
      });

      recorder.emit('Visualization only: local variable boxes disappear.', linkedNodes, {
        size: oldSize - 1, firstId: firstAfterLink, ptrs: [],
        detourFirst: deletingFirst, firstDetourAmount: deletingFirst ? 1 : 0,
        pause: true
      });

      recorder.emit('The unlinked node is unreachable from the list; Java GC may reclaim it later.', linkedNodes, {
        size: oldSize - 1, firstId: firstAfterLink, ptrs: [],
        detourFirst: deletingFirst, firstDetourAmount: deletingFirst ? 1 : 0,
        crossNodes: [curId], pause: true
      });

      const remainNodes = linkedNodes.filter(n => n.id !== curId);
      recorder.emit('Visualization only: unreachable node disappears.', remainNodes, {
        size: oldSize - 1, firstId: firstAfterLink, ptrs: [],
        detourFirst: deletingFirst, firstDetourAmount: deletingFirst ? 1 : 0,
        pause: true
      });

      const straightenedNodes = remainNodes.map(n => ({
        ...n,
        bypassNext: false,
        bypassPrev: false
      }));

      if (deletingMiddle || deletingFirst) {
        recorder.emit('Visualization only: bypass references straighten.', straightenedNodes, {
          size: oldSize - 1, firstId: firstAfterLink, ptrs: [],
          detourFirst: false, firstDetourAmount: 0, pause: true
        });
      }

      const compact = this.buildNodes(newItems);
      if (compact.length > 0) {
        recorder.emit('Visualization only: remaining nodes close the gap.', compact, {
          size: oldSize - 1, firstId: newItems[0].id, ptrs: [], pause: true
        });
      }

      recorder.emit('Visualization only: completed CircularDoubleLinkedList.', compact, {
        size: oldSize - 1, firstId: newItems[0]?.id ?? null
      });

      this.state = nextState;
      return removedVal;
    }

    iterate(recorder) {
      const st = this.state;
      const items = st.items;
      const n = items.length;
      const nodes = this.buildNodes(items);
      const firstId = items[0]?.id ?? null;
      const itY = V.originY - 190;

      recorder.emit('Visualization only: current CircularDoubleLinkedList state before iteration begins.', nodes, {
        size: n, firstId, statsState: st
      });

      if (n === 0) {
        const itUninitialized = { x: V.originX + 130, y: itY, target: UNINITIALIZED };
        const itNull = { ...itUninitialized, target: null };
        recorder.emit('CircularDoubleLinkedListIterator is created with uninitialized current and count = 0.', nodes, {
          size: 0, firstId: null, iterator: itUninitialized, pause: true
        });
        recorder.emitAssignment({
          beforeNodes: nodes, beforeExtra: { size: 0, firstId: null, iterator: itUninitialized },
          afterNodes: nodes, afterExtra: { size: 0, firstId: null, iterator: itNull },
          source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'iterator' }],
          phase1Text: 'list.first is going to initialize iterator.current.',
          phase2Text: 'iterator.current is selected to be updated.',
          phase3Text: 'iterator.current now stores null.'
        });
        recorder.emit('Iteration is complete because size == 0.', nodes, {
          size: 0, firstId: null, iterator: itNull, crossIterator: true, pause: true
        });
        recorder.emit('Output: []', nodes, { size: 0, firstId: null, visualOnly: true, keepStatus: true });
        return [];
      }

      const initIt = { x: V.originX - 100, y: itY, target: UNINITIALIZED };
      recorder.emit('CircularDoubleLinkedListIterator is created with uninitialized current and count = 0.', nodes, {
        size: n, firstId, iterator: initIt, pause: true
      });

      let it = { x: nodes[0].x - 100, y: itY, target: firstId };
      recorder.emitAssignment({
        beforeNodes: nodes, beforeExtra: { size: n, firstId, iterator: initIt },
        afterNodes: nodes, afterExtra: { size: n, firstId, iterator: it },
        source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'iterator' }],
        phase1Text: 'list.first is going to initialize iterator.current.',
        phase2Text: 'iterator.current is selected to be updated.',
        phase3Text: 'iterator.current now references the first node.'
      });

      const out = [];
      for (let k = 0; k < n; k++) {
        const curId = items[k].id;
        const nextIdx = (k + 1) % n;
        const nextId = items[nextIdx].id;
        out.push(items[k].value);

        recorder.emit(`next() returns ${items[k].value} (visited ${k + 1}/${n}) — Output: [${out.join(', ')}]`, nodes, {
          size: n, firstId, iterator: it, redElement: [curId], flashElement: [curId], pause: true
        });

        const itArrowUpdated = { x: it.x, y: it.y, target: nextId };
        recorder.emitAssignment({
          beforeNodes: nodes, beforeExtra: { size: n, firstId, iterator: it },
          afterNodes: nodes, afterExtra: { size: n, firstId, iterator: itArrowUpdated },
          source: [{ kind: 'iterator' }, { kind: 'next', key: curId }], targets: [{ kind: 'iterator' }],
          phase1Text: k === n - 1
            ? 'iterator.current.next wraps back to list.first; count reaches size.'
            : 'iterator.current.next is going to advance iterator.current.',
          phase2Text: 'iterator.current is selected to be updated.',
          phase3Text: k === n - 1
            ? 'iterator.current is back at list.first (full cycle complete).'
            : 'iterator.current now references the next node.'
        });

        const nt = nodes[nextIdx];
        it = { x: nt.x - 100, y: itY, target: nextId };
        recorder.emit(k === n - 1
          ? 'Visualization only: iterator returns above the first node.'
          : 'Visualization only: iterator aligns beside the next node.', nodes, {
          size: n, firstId, iterator: it, pause: true
        });
      }

      recorder.emit(`Iteration stops because count == size (${n}); unlike linear lists, current.next is never null.`, nodes, {
        size: n, firstId, iterator: it, crossIterator: true, pause: true
      });
      recorder.emit(`Output: [${out.join(', ')}]`, nodes, {
        size: n, firstId, visualOnly: true, keepStatus: true
      });

      return out;
    }

    clear(recorder) {
      const oldState = this.state;
      const oldItems = oldState.items;
      const oldSize = oldItems.length;
      const oldNodes = this.buildNodes(oldItems);
      const first0 = oldItems[0]?.id ?? null;

      recorder.emit('Visualization only: current CircularDoubleLinkedList state before clear begins.', oldNodes, {
        size: oldSize, firstId: first0, statsState: oldState
      });

      if (oldSize === 0) {
        recorder.emit('Clear returns immediately because first is null and size is 0.', [], {
          size: 0, firstId: null, redStruct: ['first'], pause: true
        });
        return;
      }

      recorder.emitAssignment({
        beforeNodes: oldNodes,
        beforeExtra: { size: oldSize, firstId: first0 },
        afterNodes: oldNodes,
        afterExtra: { size: oldSize, firstId: null },
        source: [], targets: [{ kind: 'struct', key: 'first' }],
        phase1Text: 'null is going to be stored in list.first.',
        phase2Text: 'null will be stored in list.first.',
        phase3Text: 'list.first now stores null.'
      });

      recorder.emit('The size field is set to 0.', oldNodes, {
        size: 0, firstId: null, flashStruct: ['size'], statsState: EMPTY_STATE, pause: true
      });

      let remain = oldNodes.map(n => ({ ...n }));
      let ghosts = {};
      for (let k = 0; k < oldSize; k++) {
        const curId = oldItems[k].id;
        const curNode = remain.find(n => n.id === curId);
        recorder.emit(
          k === 0
            ? 'Even though nodes form a cycle, the ring is unreachable from list; Java GC may reclaim it.'
            : 'This node is part of the unreachable cycle; Java GC may reclaim it.',
          remain,
          { size: 0, firstId: null, ghosts, crossNodes: [curId], pause: true }
        );
        if (curNode) {
          ghosts = { ...ghosts, [curId]: { x: curNode.x, y: curNode.y } };
        }
        remain = remain.filter(n => n.id !== curId);
        recorder.emit(
          remain.length > 0
            ? 'Visualization only: unreachable node disappears; references into it become dangling.'
            : 'Visualization only: unreachable node disappears.',
          remain,
          { size: 0, firstId: null, ghosts: remain.length > 0 ? ghosts : {}, pause: true }
        );
      }

      recorder.emit('Visualization only: completed CircularDoubleLinkedList.', [], { size: 0, firstId: null, ghosts: {} });
      this.state = EMPTY_STATE;
    }
  }

  Object.assign(domain, {
    CircularDoubleListItem,
    CircularDoubleLinkedListState,
    EMPTY_STATE,
    CircularDoubleListUtils,
    SnapshotRecorder,
    CircularDoubleLinkedListModel,
    DOUBLE_STEP,
    DOUBLE_NODE_W
  });
})(globalThis);
