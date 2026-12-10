(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const linkedstack = (domains.linkedstack = domains.linkedstack || {});
  const { V, UNINITIALIZED } = AlgoStruct.core.linkedJava;

class StackItem {
  constructor(value, id = StackItem.nextId++) {
    this.value = value; this.id = id;
    Object.freeze(this);
  }
}
StackItem.nextId = 1;

class LinkedStackState {
  constructor(items = []) {
    this.items = Object.freeze([...items]);
    Object.freeze(this);
  }
}

const EMPTY_STATE = new LinkedStackState([]);

const StackUtils = {
  getSize(st) { return st ? st.items.length : 0; },
  getTop(st) { return st && st.items.length > 0 ? st.items[0].value : null; },
  getBottom(st) { return st && st.items.length > 0 ? st.items[st.items.length - 1].value : null; },
  toArray(st) { return st ? st.items.map(x => x.value) : []; }
};

const SnapshotRecorder = root.AlgoStruct.core.linkedJava.createRecorder({
  mode: 'stack',
  defaultState: EMPTY_STATE
});

/* =================================================================
 * 3. LINKED STACK ENGINE (STRATEGY)
 * ================================================================= */
class LinkedStackModel {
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

  push(value, recorder) {
    const oldState = this.state;
    const oldItems = oldState.items;
    const oldSize = oldItems.length;
    const newItem = new StackItem(value);
    const newId = newItem.id;
    const oldTop = oldItems[0]?.id ?? null;

    recorder.emit('Visualization only: current LinkedStack state before push begins.', this.buildNodes(oldItems), {
      size: oldSize, topId: oldTop, statsState: oldState
    });

    const shiftedOld = oldItems.length ? this.buildNodes(oldItems, V.originY, V.step) : [];
    if (oldItems.length) {
      recorder.emit('Visualization only: existing nodes move right so the new top node is visible.', shiftedOld, {
        size: oldSize, topId: oldTop, pause: true
      });
    }

    const pnode = { x: V.originX - 100, y: V.upY, target: newId, label: 'newNode' };
    const nnUninit = this.allocNode(newItem, V.originX, V.upY, UNINITIALIZED);

    recorder.emit(`A new node object is allocated; newNode references it (element = ${value}).`, [nnUninit, ...shiftedOld], {
      size: oldSize, pnode, topId: oldTop, flashNew: [newId], pause: true
    });

    const nnLinked = { ...nnUninit, next: oldTop };
    recorder.emitAssignment({
      beforeNodes: [nnUninit, ...shiftedOld],
      beforeExtra: { size: oldSize, pnode, topId: oldTop },
      afterNodes: [nnLinked, ...shiftedOld],
      afterExtra: { size: oldSize, pnode, topId: oldTop },
      source: { kind: 'struct', key: 'top' },
      targets: [{ kind: 'next', key: newId }],
      phase1Text: oldTop != null ? 'stack.top is going to initialize newNode.next.' : 'stack.top (null) is going to initialize newNode.next.',
      phase2Text: 'newNode.next is selected to be updated.',
      phase3Text: oldTop != null ? 'newNode.next now references the former top node.' : 'newNode.next now stores null.'
    });

    const nextItems = Object.freeze([newItem, ...oldItems]);
    const nextState = new LinkedStackState(nextItems);

    recorder.emitAssignment({
      beforeNodes: [nnLinked, ...shiftedOld],
      beforeExtra: { size: oldSize, pnode, topId: oldTop },
      afterNodes: [nnLinked, ...shiftedOld],
      afterExtra: { size: oldSize, pnode, topId: newId, statsState: nextState },
      source: { kind: 'pnode' },
      targets: [{ kind: 'struct', key: 'top' }],
      phase1Text: 'newNode is going to be stored in stack.top.',
      phase2Text: 'stack.top is selected to be updated.',
      phase3Text: 'stack.top now references the new node.'
    });

    const nnDown = { ...nnLinked, y: V.originY };
    recorder.emit('Visualization only: the new node moves into its final stack position.', [nnDown, ...shiftedOld], {
      size: oldSize, pnode, topId: newId, pause: true
    });

    recorder.emit('The size field is incremented.', [nnDown, ...shiftedOld], {
      size: oldSize + 1, pnode, topId: newId, flashStruct: ['size'], pause: true
    });

    recorder.emit('The method returns; local variable newNode leaves the call stack.', [nnDown, ...shiftedOld], {
      size: oldSize + 1, pnode, topId: newId, flashPNodeCross: true, pause: true
    });

    recorder.emit('Visualization only: completed LinkedStack.', [nnDown, ...shiftedOld], {
      size: oldSize + 1, topId: newId
    });

    this.state = nextState;
  }

  pop(recorder) {
    const oldState = this.state;
    const oldItems = oldState.items;
    if (oldItems.length === 0) {
      recorder.emit('stack.top is null; pop requires a non-empty stack.', [], {
        size: 0, topId: null, redStruct: ['top'], statsState: oldState, pause: true
      });
      return null;
    }

    const oldSize = oldItems.length;
    const oldNodes = this.buildNodes(oldItems);
    const removedId = oldItems[0].id;
    const removedVal = oldItems[0].value;
    const newTop = oldItems[1]?.id ?? null;
    const needsDetour = newTop !== null;
    const nextItems = Object.freeze(oldItems.slice(1));
    const nextState = new LinkedStackState(nextItems);

    recorder.emit('Visualization only: current LinkedStack state before pop begins.', oldNodes, {
      size: oldSize, topId: removedId, statsState: oldState
    });

    recorder.emitAssignment({
      beforeNodes: oldNodes,
      beforeExtra: { size: oldSize, topId: removedId },
      afterNodes: oldNodes,
      afterExtra: {
        size: oldSize, topId: newTop,
        detourTop: needsDetour, topDetourAmount: needsDetour ? 1 : 0
      },
      source: [{ kind: 'struct', key: 'top' }, { kind: 'next', key: removedId }],
      targets: [{ kind: 'struct', key: 'top' }],
      phase1Text: newTop != null
        ? 'stack.top.next is going to be read to update stack.top.'
        : 'stack.top.next (null) is going to be read to update stack.top.',
      phase2Text: 'stack.top is selected to be updated.',
      phase3Text: newTop != null
        ? 'stack.top now bypasses the former top node and references top.next.'
        : 'stack.top now stores null.'
    });

    recorder.emit('The size field is decremented.', oldNodes, {
      size: oldSize - 1, topId: newTop,
      detourTop: needsDetour, topDetourAmount: needsDetour ? 1 : 0,
      flashStruct: ['size'], statsState: nextState, pause: true
    });

    recorder.emit('The former top node is unreachable from the stack; Java GC may reclaim it later.', oldNodes, {
      size: oldSize - 1, topId: newTop,
      detourTop: needsDetour, topDetourAmount: needsDetour ? 1 : 0,
      crossNodes: [removedId], pause: true
    });

    const remain = oldNodes.filter(n => n.id !== removedId);
    recorder.emit('Visualization only: unreachable node disappears.', remain, {
      size: oldSize - 1, topId: newTop,
      detourTop: needsDetour, topDetourAmount: needsDetour ? 1 : 0, pause: true
    });

    if (needsDetour) {
      recorder.emit('Visualization only: top reference straightens.', remain, {
        size: oldSize - 1, topId: newTop,
        detourTop: false, topDetourAmount: 0, pause: true
      });
    }

    const compact = this.buildNodes(nextItems);
    recorder.emit('Visualization only: remaining nodes move into their final stack positions.', compact, {
      size: oldSize - 1, topId: newTop, pause: true
    });

    recorder.emit('Visualization only: completed LinkedStack.', compact, {
      size: oldSize - 1, topId: newTop
    });

    this.state = nextState;
    return removedVal;
  }

  getTop(recorder) {
    const st = this.state;
    const items = st.items;
    const nodes = this.buildNodes(items);
    if (items.length === 0) {
      recorder.emit('stack.top is null; top requires a non-empty stack.', [], {
        size: 0, topId: null, redStruct: ['top'], statsState: st, pause: true
      });
      return null;
    }

    const topId = items[0].id;
    const topVal = items[0].value;

    recorder.emit('Visualization only: current LinkedStack state before top begins.', nodes, {
      size: items.length, topId, statsState: st
    });

    recorder.emit('The algorithm reads stack.top to access the top node directly.', nodes, {
      size: items.length, topId, redStruct: ['top'], pause: true
    });

    recorder.emit(`top() returns the element reference stored in the top node: ${topVal}.`, nodes, {
      size: items.length, topId, redStruct: ['top'], redElement: [topId], flashElement: [topId], pause: true
    });

    recorder.emit(`top() returns ${topVal}.`, nodes, {
      size: items.length, topId, visualOnly: true, keepStatus: true
    });

    return topVal;
  }

  clear(recorder) {
    const oldState = this.state;
    const oldItems = oldState.items;
    const oldSize = oldItems.length;
    const oldNodes = this.buildNodes(oldItems);
    const top0 = oldItems[0]?.id ?? null;

    recorder.emit('Visualization only: current LinkedStack state before clear begins.', oldNodes, {
      size: oldSize, topId: top0, statsState: oldState
    });

    if (oldSize === 0) {
      recorder.emit('Clear returns immediately because top is null and size is 0.', [], {
        size: 0, topId: null, redStruct: ['top'], pause: true
      });
      return;
    }

    recorder.emitAssignment({
      beforeNodes: oldNodes,
      beforeExtra: { size: oldSize, topId: top0 },
      afterNodes: oldNodes,
      afterExtra: { size: oldSize, topId: null },
      source: [], targets: [{ kind: 'struct', key: 'top' }],
      phase1Text: 'null is going to be stored in stack.top.',
      phase2Text: 'null will be stored in stack.top.',
      phase3Text: 'stack.top now stores null.'
    });

    recorder.emit('The size field is set to 0.', oldNodes, {
      size: 0, topId: null, flashStruct: ['size'], statsState: EMPTY_STATE, pause: true
    });

    let remain = oldNodes.map(n => ({ ...n }));
    for (let k = 0; k < oldSize; k++) {
      const curId = oldItems[k].id;
      recorder.emit(
        k === 0
          ? 'After top becomes null, this node is unreachable from the stack; Java GC may reclaim it later.'
          : 'After the previous node is unreachable, this next node is also unreachable; Java GC may reclaim it later.',
        remain,
        { size: 0, topId: null, crossNodes: [curId], pause: true }
      );
      remain = remain.filter(n => n.id !== curId);
      recorder.emit('Visualization only: unreachable node disappears.', remain, {
        size: 0, topId: null, pause: true
      });
    }

    recorder.emit('Visualization only: completed LinkedStack.', [], { size: 0, topId: null });
    this.state = EMPTY_STATE;
  }
}


  Object.assign(linkedstack, { StackItem, LinkedStackState, EMPTY_STATE, StackUtils, SnapshotRecorder, LinkedStackModel });
})(globalThis);
