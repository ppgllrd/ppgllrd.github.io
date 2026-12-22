      const V = Object.freeze({
        cell: 60, nodeW: 120, gap: 60, step: 180,
        originX: 360, originY: 250, upY: 90,
        elemOffsetY: -90, structX: 205, structY: 250,
        ptrW: 60, ptrH: 60, detourOffset: 46
      });

      const UNINITIALIZED = '__UNINITIALIZED__';

      /* =================================================================
       * 2. PURE DATA MODEL & UNIFIED SNAPSHOT CONTRACT
       * ================================================================= */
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

      class SnapshotRecorder {
        constructor(initialState = EMPTY_STATE) {
          this.snapshots = [];
          this.defaultStats = initialState;
        }

        buildSnap(text, nodes, extra = {}) {
          const clonedNodes = (nodes || []).map(n => ({ ...n }));
          const originalText = String(text ?? '');
          const visualOnly = extra.visualOnly !== undefined
            ? Boolean(extra.visualOnly)
            : /^\s*Visualization only:/i.test(originalText);

          const statsState = extra.statsState !== undefined ? extra.statsState : this.defaultStats;
          if (extra.statsState !== undefined) this.defaultStats = extra.statsState;

          // Standalone marks are reads (green); real writes use emitAssignment or writeElement (red).
          const readOnly = { ...extra };
          const greenStruct = [...(extra.redStruct || [])];
          const greenNext = [...(extra.redNext || [])], greenElement = [...(extra.redElement || [])];
          const greenPNode = Boolean(extra.redPNode);
          delete readOnly.redStruct; delete readOnly.redNext; delete readOnly.redElement; delete readOnly.redPNode;
          extra = readOnly;

          return {
            nodes: clonedNodes,
            topId: extra.topId !== undefined ? extra.topId : (clonedNodes[0]?.id ?? null),
            size: extra.size !== undefined ? extra.size : clonedNodes.length,
            pnode: extra.pnode ? { ...extra.pnode } : null,
            statsState,
            ...extra,
            redStruct: [],
            redNext: [],
            redElement: [...(extra.writeElement || [])],
            greenStruct, greenNext, greenElement, greenPNode,
            flashStruct: [...(extra.flashStruct || [])],
            flashElement: [...(extra.flashElement || [])],
            flashNew: [...(extra.flashNew || [])],
            crossNodes: [...(extra.crossNodes || [])],
            visualOnly,
            keepStatus: Boolean(extra.keepStatus),
            text: (visualOnly && !extra.keepStatus) ? '' : originalText,
            pause: Boolean(extra.pause)
          };
        }

        emit(text, nodes, extra = {}) {
          this.snapshots.push(this.buildSnap(text, nodes, extra));
        }

        cloneSnap(s) {
          return {
            ...s,
            nodes: (s.nodes || []).map(n => ({ ...n })),
            pnode: s.pnode ? { ...s.pnode } : null,
            redStruct: [...(s.redStruct || [])],
            redNext: [...(s.redNext || [])],
            redElement: [...(s.redElement || [])],
            greenStruct: [...(s.greenStruct || [])],
            greenNext: [...(s.greenNext || [])],
            greenElement: [...(s.greenElement || [])],
            flashStruct: [...(s.flashStruct || [])],
            flashElement: [...(s.flashElement || [])],
            flashNew: [...(s.flashNew || [])],
            crossNodes: [...(s.crossNodes || [])]
          };
        }

        clearHighlights(s) {
          const q = this.cloneSnap(s);
          q.redStruct = []; q.redNext = []; q.redElement = []; q.redPNode = false;
          q.greenStruct = []; q.greenNext = []; q.greenElement = []; q.greenPNode = false;
          q.flashStruct = []; delete q.flashNext; q.flashPNode = false;
          q.flashElement = []; q.flashNew = [];
          return q;
        }

        applyColor(s, refOrRefs, color) {
          if (!refOrRefs) return s;
          const refs = Array.isArray(refOrRefs) ? refOrRefs : [refOrRefs];
          const g = color === 'green';
          const list = name => s[(g ? 'green' : 'red') + name];
          const add = (arr, key) => { if (!arr.includes(key)) arr.push(key); };
          for (const ref of refs) {
            if (!ref) continue;
            if (ref.kind === 'struct') add(list('Struct'), ref.key);
            else if (ref.kind === 'next' && ref.key != null) add(list('Next'), ref.key);
            else if (ref.kind === 'element' && ref.key != null) add(list('Element'), ref.key);
            else if (ref.kind === 'pnode') s[g ? 'greenPNode' : 'redPNode'] = true;
          }
          return s;
        }

        // Finds the reference (newNode or top) used to reach the node whose field is assigned.
        findAccessRef(target, extra) {
          const id = target.key;
          if (extra.pnode && extra.pnode.target === id) return { kind: 'pnode' };
          if (extra.topId === id) return { kind: 'struct', key: 'top' };
          return null;
        }

        applyFlash(s, ref) {
          if (!ref) return s;
          if (ref.kind === 'struct') { if (!s.flashStruct.includes(ref.key)) s.flashStruct.push(ref.key); }
          else if (ref.kind === 'next' && ref.key != null) s.flashNext = ref.key;
          else if (ref.kind === 'pnode') s.flashPNode = true;
          return s;
        }

        /**
         * Strict 4-phase pointer assignment.
         * Case A (direct assignment to a variable): 1) source green; 2) source green + red ring on target;
         * 3) target updated in red, source green; 4) back to blue.
         * Case B (field reached through another reference): 1) access reference green + red ring on the field;
         * 2) source green + ring kept; 3) field updated in red, source green; 4) back to blue.
         */
        emitAssignment({ beforeNodes, beforeExtra = {}, afterNodes, afterExtra = {}, accessPtr, source, targets, phase1Text, phase2Text, phase3Text }) {
          const baseBefore = this.clearHighlights(this.buildSnap(phase1Text, beforeNodes, { ...beforeExtra, visualOnly: false, pause: true }));
          const baseAfter = this.clearHighlights(this.buildSnap(phase3Text, afterNodes, { ...afterExtra, visualOnly: false, pause: true }));
          const sources = source ? (Array.isArray(source) ? source : [source]) : [];
          const fieldTargets = targets.filter(t => t.kind === 'next');
          const isCaseB = fieldTargets.length > 0;
          const access = accessPtr !== undefined ? accessPtr
            : (isCaseB ? this.findAccessRef(fieldTargets[0], beforeExtra) : null);

          const p1 = this.cloneSnap(baseBefore);
          if (isCaseB) {
            this.applyColor(p1, access, 'green');
            targets.forEach(t => this.applyFlash(p1, t));
          } else {
            this.applyColor(p1, sources, 'green');
          }
          p1.text = phase1Text; p1.visualOnly = false; p1.pause = true;
          this.snapshots.push(p1);

          const p2 = this.cloneSnap(baseBefore);
          this.applyColor(p2, sources, 'green');
          targets.forEach(t => this.applyFlash(p2, t));
          p2.text = phase2Text; p2.visualOnly = false; p2.pause = true;
          this.snapshots.push(p2);

          const p3 = this.cloneSnap(baseAfter);
          this.applyColor(p3, sources, 'green');
          targets.forEach(t => this.applyColor(p3, t, 'red'));
          p3.text = phase3Text; p3.visualOnly = false; p3.pause = true;
          this.snapshots.push(p3);

          const p4 = this.cloneSnap(baseAfter);
          p4.text = phase3Text; p4.visualOnly = true; p4.keepStatus = true; p4.pause = false;
          this.snapshots.push(p4);
        }
      }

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

export { V, UNINITIALIZED, StackItem, LinkedStackState, EMPTY_STATE, StackUtils, SnapshotRecorder, LinkedStackModel };
