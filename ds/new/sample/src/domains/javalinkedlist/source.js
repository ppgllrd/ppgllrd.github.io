      const V = Object.freeze({
        cell: 60, nodeW: 120, gap: 60, step: 180,
        originX: 360, originY: 250, upY: 90, downY: 410,
        elemOffsetY: -90, structX: 205, structY: 250,
        ptrW: 60, ptrH: 60, detourOffset: 46, auxYOffset: 190
      });

      const UNINITIALIZED = '__UNINITIALIZED__';

      /* =================================================================
       * 2. PURE DATA MODEL & UNIFIED SNAPSHOT CONTRACT
       * ================================================================= */
      class ListItem {
        constructor(value, id = ListItem.nextId++) {
          this.value = value; this.id = id;
          Object.freeze(this);
        }
      }
      ListItem.nextId = 1;

      class LinkedListState {
        constructor(items = []) {
          this.items = Object.freeze([...items]);
          Object.freeze(this);
        }
      }

      const EMPTY_STATE = new LinkedListState([]);

      const ListUtils = {
        getSize(st) { return st ? st.items.length : 0; },
        getFirst(st) { return st && st.items.length > 0 ? st.items[0].value : null; },
        getLast(st) { return st && st.items.length > 0 ? st.items[st.items.length - 1].value : null; },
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
          const greenPtrs = [...(extra.redPtrs || [])], greenStruct = [...(extra.redStruct || [])];
          const greenNext = [...(extra.redNext || [])], greenElement = [...(extra.redElement || [])];
          const greenPNode = Boolean(extra.redPNode), greenIterator = Boolean(extra.redIterator);
          delete readOnly.redPtrs; delete readOnly.redStruct; delete readOnly.redNext;
          delete readOnly.redElement; delete readOnly.redPNode; delete readOnly.redIterator;
          extra = readOnly;

          return {
            nodes: clonedNodes,
            firstId: extra.firstId !== undefined ? extra.firstId : (clonedNodes[0]?.id ?? null),
            lastId: extra.lastId !== undefined ? extra.lastId : (clonedNodes.at(-1)?.id ?? null),
            size: extra.size !== undefined ? extra.size : clonedNodes.length,
            ptrs: (extra.ptrs || []).map(p => ({ ...p })),
            pnode: extra.pnode ? { ...extra.pnode } : null,
            iterator: extra.iterator ? { ...extra.iterator } : null,
            statsState,
            ...extra,
            redPtrs: [],
            redStruct: [],
            redNext: [],
            redElement: [...(extra.writeElement || [])],
            greenPtrs, greenStruct, greenNext, greenElement, greenPNode, greenIterator,
            flashPtrs: [...(extra.flashPtrs || [])],
            flashStruct: [...(extra.flashStruct || [])],
            flashElement: [...(extra.flashElement || [])],
            flashNew: [...(extra.flashNew || [])],
            crossNodes: [...(extra.crossNodes || [])],
            crossPtrs: [...(extra.crossPtrs || [])],
            overArrowNodeIds: [...(extra.overArrowNodeIds || [])],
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
            ptrs: (s.ptrs || []).map(p => ({ ...p })),
            pnode: s.pnode ? { ...s.pnode } : null,
            iterator: s.iterator ? { ...s.iterator } : null,
            redPtrs: [...(s.redPtrs || [])],
            redStruct: [...(s.redStruct || [])],
            redNext: [...(s.redNext || [])],
            redElement: [...(s.redElement || [])],
            greenPtrs: [...(s.greenPtrs || [])],
            greenStruct: [...(s.greenStruct || [])],
            greenNext: [...(s.greenNext || [])],
            greenElement: [...(s.greenElement || [])],
            flashPtrs: [...(s.flashPtrs || [])],
            flashStruct: [...(s.flashStruct || [])],
            flashElement: [...(s.flashElement || [])],
            flashNew: [...(s.flashNew || [])],
            crossNodes: [...(s.crossNodes || [])],
            crossPtrs: [...(s.crossPtrs || [])],
            overArrowNodeIds: [...(s.overArrowNodeIds || [])]
          };
        }

        clearHighlights(s) {
          const q = this.cloneSnap(s);
          q.redPtrs = []; q.redStruct = []; q.redNext = []; q.redElement = [];
          q.redPNode = false; q.redIterator = false;
          q.greenPtrs = []; q.greenStruct = []; q.greenNext = []; q.greenElement = [];
          q.greenPNode = false; q.greenIterator = false;
          q.flashPtrs = []; q.flashStruct = []; delete q.flashNext;
          q.flashPNode = false; q.flashIterator = false;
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
            if (ref.kind === 'ptr') add(list('Ptrs'), ref.key);
            else if (ref.kind === 'struct') add(list('Struct'), ref.key);
            else if (ref.kind === 'next' && ref.key != null) add(list('Next'), ref.key);
            else if (ref.kind === 'element' && ref.key != null) add(list('Element'), ref.key);
            else if (ref.kind === 'pnode') s[g ? 'greenPNode' : 'redPNode'] = true;
            else if (ref.kind === 'iterator') s[g ? 'greenIterator' : 'redIterator'] = true;
          }
          return s;
        }

        // Finds the reference (aux pointer, newNode, first or last) used to reach the node whose field is assigned.
        findAccessRef(target, extra, nodes, hint = '') {
          const id = target.key;
          const ptr = (extra.ptrs || []).find(p => p.target === id);
          if (ptr) return { kind: 'ptr', key: ptr.label };
          if (extra.pnode && extra.pnode.target === id) return { kind: 'pnode' };
          const isFirst = extra.firstId === id, isLast = extra.lastId === id;
          if (isFirst && isLast) return { kind: 'struct', key: /\blast\b/.test(hint) ? 'last' : 'first' };
          if (isLast) return { kind: 'struct', key: 'last' };
          if (isFirst) return { kind: 'struct', key: 'first' };
          return null;
        }

        applyFlash(s, ref) {
          if (!ref) return s;
          if (ref.kind === 'ptr') { if (!s.flashPtrs.includes(ref.key)) s.flashPtrs.push(ref.key); }
          else if (ref.kind === 'struct') { if (!s.flashStruct.includes(ref.key)) s.flashStruct.push(ref.key); }
          else if (ref.kind === 'next' && ref.key != null) s.flashNext = ref.key;
          else if (ref.kind === 'pnode') s.flashPNode = true;
          else if (ref.kind === 'iterator') s.flashIterator = true;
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
            : (isCaseB ? this.findAccessRef(fieldTargets[0], beforeExtra, beforeNodes || [], phase1Text) : null);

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
       * 3. SINGLY LINKED LIST ENGINE (STRATEGY)
       * ================================================================= */
      class LinkedListModel {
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
            id: item.id, e: item.value, index: i,
            x: V.originX + shift + i * V.step, y,
            next: i < items.length - 1 ? items[i + 1].id : null
          }));
        }

        makePtr(label, target, nodes, fixed = null) {
          const t = (nodes || []).find(n => n.id === target);
          return {
            label, target,
            x: fixed?.x ?? (t ? t.x - V.cell : V.originX - 200),
            y: fixed?.y ?? (V.originY - V.auxYOffset)
          };
        }

        allocNode(item, index, x, y, next = UNINITIALIZED) {
          return { id: item.id, e: item.value, index, x, y, next };
        }

        traverseSingle(index, items, nodes, firstId, lastId, recorder) {
          let pCur = this.makePtr('current', UNINITIALIZED, nodes, { x: V.originX - 60, y: V.originY - V.auxYOffset });
          recorder.emit('Local traversal variable current starts uninitialized.', nodes, {
            size: items.length, firstId, lastId, ptrs: [pCur], pause: true
          });

          let curId = firstId;
          const pCurFirst = this.makePtr('current', curId, nodes, { x: pCur.x, y: pCur.y });
          recorder.emitAssignment({
            beforeNodes: nodes, beforeExtra: { size: items.length, firstId, lastId, ptrs: [pCur] },
            afterNodes: nodes, afterExtra: { size: items.length, firstId, lastId, ptrs: [pCurFirst] },
            source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'ptr', key: 'current' }],
            phase1Text: 'list.first is going to initialize current.',
            phase2Text: 'current is selected to be updated.',
            phase3Text: 'current now references the first node.'
          });
          pCur = pCurFirst;

          for (let k = 0; k < index; k++) {
            const nextId = items[k + 1].id;
            const pCurNext = this.makePtr('current', nextId, nodes, { x: pCur.x, y: pCur.y });
            recorder.emitAssignment({
              beforeNodes: nodes, beforeExtra: { size: items.length, firstId, lastId, ptrs: [pCur] },
              afterNodes: nodes, afterExtra: { size: items.length, firstId, lastId, ptrs: [pCurNext] },
              source: [{ kind: 'ptr', key: 'current' }, { kind: 'next', key: curId }], targets: [{ kind: 'ptr', key: 'current' }],
              phase1Text: 'current.next is going to advance current.',
              phase2Text: 'current is selected to be updated.',
              phase3Text: 'current now references the next node.'
            });
            curId = nextId;
            pCur = this.makePtr('current', curId, nodes);
            recorder.emit('Visualization only: current aligns beside the next node.', nodes, {
              size: items.length, firstId, lastId, ptrs: [pCur], pause: true
            });
          }
          return { curId, pCur };
        }

        traversePair(index, items, nodes, firstId, lastId, recorder) {
          let prevId = null;
          let curId = null;
          let pPrev = this.makePtr('previous', null, nodes, { x: V.originX - 185, y: V.originY - V.auxYOffset });
          let pCur = this.makePtr('current', UNINITIALIZED, nodes, { x: V.originX - 60, y: V.originY - V.auxYOffset });

          recorder.emit('Local traversal variable previous starts as null and current starts uninitialized.', nodes, {
            size: items.length, firstId, lastId, ptrs: [pPrev, pCur], pause: true
          });

          curId = firstId;
          const pCurFirst = this.makePtr('current', curId, nodes, { x: pCur.x, y: pCur.y });
          recorder.emitAssignment({
            beforeNodes: nodes, beforeExtra: { size: items.length, firstId, lastId, ptrs: [pPrev, pCur] },
            afterNodes: nodes, afterExtra: { size: items.length, firstId, lastId, ptrs: [pPrev, pCurFirst] },
            source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'ptr', key: 'current' }],
            phase1Text: 'list.first is going to initialize current.',
            phase2Text: 'current is selected to be updated.',
            phase3Text: 'current now references the first node.'
          });
          pCur = pCurFirst;

          for (let k = 0; k < index; k++) {
            const oldCur = curId;
            const nextCur = items[k + 1]?.id ?? null;

            const pPrevUpd = this.makePtr('previous', oldCur, nodes, { x: pPrev.x, y: pPrev.y });
            recorder.emitAssignment({
              beforeNodes: nodes, beforeExtra: { size: items.length, firstId, lastId, ptrs: [pPrev, pCur] },
              afterNodes: nodes, afterExtra: { size: items.length, firstId, lastId, ptrs: [pPrevUpd, pCur] },
              source: { kind: 'ptr', key: 'current' }, targets: [{ kind: 'ptr', key: 'previous' }],
              phase1Text: 'current is going to be copied into previous.',
              phase2Text: 'previous is selected to be updated.',
              phase3Text: 'previous now references the current node.'
            });
            prevId = oldCur;

            const pCurUpd = this.makePtr('current', nextCur, nodes, { x: pCur.x, y: pCur.y });
            recorder.emitAssignment({
              beforeNodes: nodes, beforeExtra: { size: items.length, firstId, lastId, ptrs: [pPrevUpd, pCur] },
              afterNodes: nodes, afterExtra: { size: items.length, firstId, lastId, ptrs: [pPrevUpd, pCurUpd] },
              source: [{ kind: 'ptr', key: 'current' }, { kind: 'next', key: oldCur }], targets: [{ kind: 'ptr', key: 'current' }],
              phase1Text: 'current.next is going to advance current.',
              phase2Text: 'current is selected to be updated.',
              phase3Text: 'current now references the next node.'
            });
            curId = nextCur;

            pPrev = this.makePtr('previous', prevId, nodes);
            pCur = this.makePtr('current', curId, nodes);
            recorder.emit('Visualization only: traversal variable boxes align beside their targets.', nodes, {
              size: items.length, firstId, lastId, ptrs: [pPrev, pCur], pause: true
            });
          }
          return { prevId, curId, pPrev, pCur };
        }

        prepend(value, recorder) {
          const oldState = this.state;
          const oldItems = oldState.items;
          const oldSize = oldItems.length;
          const newItem = new ListItem(value);
          const newId = newItem.id;
          const oldFirst = oldItems[0]?.id ?? null;
          const oldLast = oldItems.at(-1)?.id ?? null;

          recorder.emit('Visualization only: current LinkedList state before prepend begins.', this.buildNodes(oldItems), {
            size: oldSize, firstId: oldFirst, lastId: oldLast, statsState: oldState
          });

          const shiftedOld = oldItems.length
            ? this.buildNodes(oldItems, V.originY, V.step).map(n => ({ ...n, index: n.index + 1 }))
            : [];
          if (oldItems.length) {
            recorder.emit('Visualization only: existing nodes move right to make room for the new first node.', shiftedOld, {
              size: oldSize, firstId: oldFirst, lastId: oldLast, pause: true
            });
          }

          const pnode = { x: V.originX - 100, y: V.upY, target: newId, label: 'newNode' };
          const nnUninit = this.allocNode(newItem, 0, V.originX, V.upY, UNINITIALIZED);

          recorder.emit(`A new node object is allocated; newNode references it (element = ${value}).`, [nnUninit, ...shiftedOld], {
            size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, flashNew: [newId], pause: true
          });

          const nnLinked = { ...nnUninit, next: oldFirst };
          recorder.emitAssignment({
            beforeNodes: [nnUninit, ...shiftedOld],
            beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
            afterNodes: [nnLinked, ...shiftedOld],
            afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
            source: { kind: 'struct', key: 'first' }, targets: [{ kind: 'next', key: newId }],
            phase1Text: oldFirst != null ? 'list.first is going to initialize newNode.next.' : 'list.first (null) is going to initialize newNode.next.',
            phase2Text: 'newNode.next is selected to be updated.',
            phase3Text: oldFirst != null ? 'newNode.next now references the former first node.' : 'newNode.next now stores null.'
          });

          const nextItems = Object.freeze([newItem, ...oldItems]);
          const nextState = new LinkedListState(nextItems);

          recorder.emitAssignment({
            beforeNodes: [nnLinked, ...shiftedOld],
            beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast },
            afterNodes: [nnLinked, ...shiftedOld],
            afterExtra: { size: oldSize, pnode, firstId: newId, lastId: oldLast, statsState: nextState },
            source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'first' }],
            phase1Text: 'newNode is going to be stored in list.first.',
            phase2Text: 'list.first is selected to be updated.',
            phase3Text: 'list.first now references the new node.'
          });

          let finalLast = oldLast;
          if (oldSize === 0) {
            finalLast = newId;
            recorder.emitAssignment({
              beforeNodes: [nnLinked], beforeExtra: { size: 0, pnode, firstId: newId, lastId: null },
              afterNodes: [nnLinked], afterExtra: { size: 0, pnode, firstId: newId, lastId: newId, statsState: nextState },
              source: { kind: 'pnode' }, targets: [{ kind: 'struct', key: 'last' }],
              phase1Text: 'The list was empty; newNode is going to be stored in list.last.',
              phase2Text: 'list.last is selected to be updated.',
              phase3Text: 'list.last now references the new node.'
            });
          }

          const nnDown = { ...nnLinked, y: V.originY };
          recorder.emit('Visualization only: the new node moves into its final list position.', [nnDown, ...shiftedOld], {
            size: oldSize, pnode, firstId: newId, lastId: finalLast, pause: true
          });

          recorder.emit('The size field is incremented.', [nnDown, ...shiftedOld], {
            size: oldSize + 1, pnode, firstId: newId, lastId: finalLast, flashStruct: ['size'], pause: true
          });

          recorder.emit('The method returns; local variable newNode leaves the call stack.', [nnDown, ...shiftedOld], {
            size: oldSize + 1, pnode, firstId: newId, lastId: finalLast, flashPNodeCross: true, pause: true
          });

          recorder.emit('Visualization only: completed LinkedList.', [nnDown, ...shiftedOld], {
            size: oldSize + 1, firstId: newId, lastId: finalLast
          });

          this.state = nextState;
        }

        append(value, recorder) {
          const oldState = this.state;
          const oldItems = oldState.items;
          const oldSize = oldItems.length;
          const newItem = new ListItem(value);
          const newId = newItem.id;
          const oldNodes = this.buildNodes(oldItems);
          const oldFirst = oldItems[0]?.id ?? null;
          const oldLast = oldItems.at(-1)?.id ?? null;

          recorder.emit('Visualization only: current LinkedList state before append begins.', oldNodes, {
            size: oldSize, firstId: oldFirst, lastId: oldLast, statsState: oldState
          });

          const x = V.originX + oldSize * V.step;
          const y = V.upY - 25;
          const pnode = { x: x - 100, y, target: newId, label: 'newNode' };
          const nn = this.allocNode(newItem, oldSize, x, y, null);

          recorder.emit(`A new node object is allocated with next = null (element = ${value}).`, [...oldNodes, nn], {
            size: oldSize, pnode, firstId: oldFirst, lastId: oldLast,
            straightLastArrow: oldSize === 1, flashNew: [newId], pause: true
          });

          const nextItems = Object.freeze([...oldItems, newItem]);
          const nextState = new LinkedListState(nextItems);

          if (oldSize === 0) {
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
            recorder.emit('Visualization only: completed LinkedList.', [nnDown], {
              size: 1, firstId: newId, lastId: newId
            });

            this.state = nextState;
            return;
          }

          recorder.emit('The algorithm accesses the tail node directly through list.last.', [...oldNodes, nn], {
            size: oldSize, pnode, firstId: oldFirst, lastId: oldLast,
            redStruct: ['last'], straightLastArrow: oldSize === 1, pause: true
          });

          const linkedOld = oldNodes.map(n => n.id === oldLast ? { ...n, next: newId } : n);
          recorder.emitAssignment({
            beforeNodes: [...oldNodes, nn],
            beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1 },
            afterNodes: [...linkedOld, nn],
            afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1 },
            source: { kind: 'pnode' }, targets: [{ kind: 'next', key: oldLast }],
            phase1Text: 'newNode is going to be stored in last.next.',
            phase2Text: 'last.next is selected to be updated.',
            phase3Text: 'last.next now references the new node.'
          });

          const nnDown = { ...nn, y: V.originY };
          recorder.emit('Visualization only: the new node moves into its final list position.', [...linkedOld, nnDown], {
            size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightLastArrow: oldSize === 1, pause: true
          });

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
          recorder.emit('Visualization only: completed LinkedList.', [...linkedOld, nnDown], {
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
          const newItem = new ListItem(value);
          const newId = newItem.id;
          const oldNodes = this.buildNodes(oldItems);
          const firstId = oldItems[0].id;
          const lastId = oldItems.at(-1).id;

          recorder.emit('Visualization only: current LinkedList state before insert begins.', oldNodes, {
            size: oldSize, firstId, lastId, statsState: oldState
          });

          const { prevId, curId } = this.traversePair(index, oldItems, oldNodes, firstId, lastId, recorder);

          const shiftedNodes = oldItems.map((item, j) => ({
            id: item.id, e: item.value, index: j < index ? j : j + 1,
            x: V.originX + (j + (j >= index ? 1 : 0)) * V.step, y: V.originY,
            next: j < oldItems.length - 1 ? oldItems[j + 1].id : null
          }));
          const pPrev = this.makePtr('previous', prevId, shiftedNodes);
          const pCur = this.makePtr('current', curId, shiftedNodes);

          recorder.emit('Visualization only: nodes from the insertion point move right to open a gap.', shiftedNodes, {
            size: oldSize, firstId, lastId, ptrs: [pPrev, pCur], pause: true
          });

          const newX = V.originX + index * V.step;
          const pnode = { x: newX - 120, y: V.downY, target: newId, label: 'newNode' };
          const nnUninit = this.allocNode(newItem, index, newX, V.downY, UNINITIALIZED);

          recorder.emit(`A new node object is allocated; newNode references it (element = ${value}).`, [...shiftedNodes, nnUninit], {
            size: oldSize, pnode, overArrowNodeIds: [newId], pnodeOverArrow: true,
            firstId, lastId, ptrs: [pPrev, pCur], flashNew: [newId], pause: true
          });

          const nnLinked = { ...nnUninit, next: curId };
          recorder.emitAssignment({
            beforeNodes: [...shiftedNodes, nnUninit],
            beforeExtra: { size: oldSize, pnode, overArrowNodeIds: [newId], pnodeOverArrow: true, firstId, lastId, ptrs: [pPrev, pCur] },
            afterNodes: [...shiftedNodes, nnLinked],
            afterExtra: { size: oldSize, pnode, overArrowNodeIds: [newId], pnodeOverArrow: true, firstId, lastId, ptrs: [pPrev, pCur] },
            source: { kind: 'ptr', key: 'current' }, targets: [{ kind: 'next', key: newId }],
            phase1Text: 'current is going to initialize newNode.next.',
            phase2Text: 'newNode.next is selected to be updated.',
            phase3Text: 'newNode.next now references current.'
          });

          const linkedNodes = shiftedNodes.map(n => n.id === prevId ? { ...n, next: newId } : n);
          const nextArr = [...oldItems];
          nextArr.splice(index, 0, newItem);
          const nextState = new LinkedListState(nextArr);

          recorder.emitAssignment({
            beforeNodes: [...shiftedNodes, nnLinked],
            beforeExtra: { size: oldSize, pnode, overArrowNodeIds: [newId], pnodeOverArrow: true, firstId, lastId, ptrs: [pPrev, pCur] },
            afterNodes: [...linkedNodes, nnLinked],
            afterExtra: { size: oldSize, pnode, overArrowNodeIds: [newId], pnodeOverArrow: true, firstId, lastId, ptrs: [pPrev, pCur], statsState: nextState },
            source: { kind: 'pnode' }, targets: [{ kind: 'next', key: prevId }],
            phase1Text: 'newNode is going to be stored in previous.next.',
            phase2Text: 'previous.next is selected to be updated.',
            phase3Text: 'previous.next now references newNode.'
          });

          const nnUp = { ...nnLinked, y: V.originY };
          const orderedNodes = [...linkedNodes, nnUp].sort((a, b) => a.x - b.x);
          recorder.emit('Visualization only: the new node moves into the main list sequence.', orderedNodes, {
            size: oldSize, pnode, overArrowNodeIds: [newId], pnodeOverArrow: true,
            firstId, lastId, ptrs: [pPrev, pCur], pause: true
          });

          recorder.emit('The size field is incremented.', orderedNodes, {
            size: oldSize + 1, pnode, overArrowNodeIds: [newId], pnodeOverArrow: true,
            firstId, lastId, ptrs: [pPrev, pCur], flashStruct: ['size'], pause: true
          });

          recorder.emit('The method returns; previous, current, and newNode leave the call stack.', orderedNodes, {
            size: oldSize + 1, pnode, overArrowNodeIds: [newId], pnodeOverArrow: true,
            firstId, lastId, ptrs: [pPrev, pCur], flashPNodeCross: true, crossPtrs: ['previous', 'current'], pause: true
          });

          recorder.emit('Visualization only: completed LinkedList.', orderedNodes, {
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

          recorder.emit('Visualization only: current LinkedList state before get begins.', nodes, {
            size: items.length, firstId, lastId, statsState: st
          });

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

          const { curId, pCur } = this.traverseSingle(index, items, nodes, firstId, lastId, recorder);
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
          const newArr = oldItems.map((item, idx) => idx === index ? new ListItem(newValue, item.id) : item);
          const nextState = new LinkedListState(newArr);
          const updatedNodes = this.buildNodes(newArr);

          recorder.emit('Visualization only: current LinkedList state before set begins.', oldNodes, {
            size: oldItems.length, firstId, lastId, statsState: oldState
          });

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
            recorder.emit('Visualization only: completed LinkedList.', updatedNodes, {
              size: oldItems.length, firstId, lastId
            });
            this.state = nextState;
            return;
          }

          const { curId, pCur } = this.traverseSingle(index, oldItems, oldNodes, firstId, lastId, recorder);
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
          recorder.emit('Visualization only: completed LinkedList.', updatedNodes, {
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

          recorder.emit('Visualization only: current LinkedList state before delete begins.', oldNodes, {
            size: oldSize, firstId: first0, lastId: last0, statsState: oldState
          });

          const { prevId, curId, pPrev, pCur } = this.traversePair(index, oldItems, oldNodes, first0, last0, recorder);

          const currentNext = oldItems[index + 1]?.id ?? null;
          const needsDetour = prevId !== null && currentNext !== null;
          const firstNeedsDetour = prevId === null && currentNext !== null;
          const twoNodeDeleteFirst = oldSize === 2 && prevId === null && currentNext !== null;

          let linkedNodes = oldNodes.map(n => ({ ...n }));
          let firstAfterLink = first0;
          let lastAfterLink = last0;

          if (prevId === null) {
            firstAfterLink = currentNext;
            recorder.emitAssignment({
              beforeNodes: oldNodes,
              beforeExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pPrev, pCur] },
              afterNodes: linkedNodes,
              afterExtra: {
                size: oldSize, firstId: firstAfterLink, lastId: last0, ptrs: [pPrev, pCur],
                detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0
              },
              source: [{ kind: 'ptr', key: 'current' }, { kind: 'next', key: curId }],
              targets: [{ kind: 'struct', key: 'first' }],
              phase1Text: currentNext != null ? 'current.next is going to update list.first.' : 'current.next (null) is going to update list.first.',
              phase2Text: 'list.first is selected to be updated.',
              phase3Text: currentNext != null ? 'list.first now bypasses current and references current.next.' : 'list.first now stores null.'
            });
          } else {
            linkedNodes = linkedNodes.map(n => n.id === prevId
              ? { ...n, next: currentNext, detourNext: needsDetour, detourAmount: needsDetour ? 1 : 0 }
              : n);
            recorder.emitAssignment({
              beforeNodes: oldNodes,
              beforeExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pPrev, pCur] },
              afterNodes: linkedNodes,
              afterExtra: { size: oldSize, firstId: first0, lastId: last0, ptrs: [pPrev, pCur] },
              source: [{ kind: 'ptr', key: 'current' }, { kind: 'next', key: curId }],
              targets: [{ kind: 'next', key: prevId }],
              phase1Text: currentNext != null ? 'current.next is going to update previous.next.' : 'current.next (null) is going to update previous.next.',
              phase2Text: 'previous.next is selected to be updated.',
              phase3Text: currentNext != null ? 'previous.next now bypasses current and references current.next.' : 'previous.next now stores null.'
            });
          }

          if (curId === last0) {
            lastAfterLink = prevId;
            recorder.emitAssignment({
              beforeNodes: linkedNodes,
              beforeExtra: { size: oldSize, firstId: firstAfterLink, lastId: last0, ptrs: [pPrev, pCur], detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0 },
              afterNodes: linkedNodes,
              afterExtra: { size: oldSize, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [pPrev, pCur], detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0 },
              source: { kind: 'ptr', key: 'previous' },
              targets: [{ kind: 'struct', key: 'last' }],
              phase1Text: prevId != null ? 'The removed node was last; previous is going to update list.last.' : 'The removed node was last; previous (null) is going to update list.last.',
              phase2Text: 'list.last is selected to be updated.',
              phase3Text: prevId != null ? 'list.last now references previous.' : 'list.last now stores null.'
            });
          }

          const newItems = Object.freeze(oldItems.filter((_, idx) => idx !== index));
          const nextState = new LinkedListState(newItems);

          recorder.emit('The size field is decremented.', linkedNodes, {
            size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [pPrev, pCur],
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0,
            keepCurvedLastArrow: twoNodeDeleteFirst, flashStruct: ['size'], statsState: nextState, pause: true
          });

          recorder.emit('The method returns; previous and current leave the call stack.', linkedNodes, {
            size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [pPrev, pCur],
            crossPtrs: ['previous', 'current'], detourFirst: firstNeedsDetour,
            firstDetourAmount: firstNeedsDetour ? 1 : 0, keepCurvedLastArrow: twoNodeDeleteFirst, pause: true
          });

          recorder.emit('Visualization only: local variable boxes disappear.', linkedNodes, {
            size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [],
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0,
            keepCurvedLastArrow: twoNodeDeleteFirst, pause: true
          });

          recorder.emit('The unlinked node is unreachable from the list; Java GC may reclaim it later.', linkedNodes, {
            size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [],
            crossNodes: [curId], detourFirst: firstNeedsDetour,
            firstDetourAmount: firstNeedsDetour ? 1 : 0, keepCurvedLastArrow: twoNodeDeleteFirst, pause: true
          });

          const remainNodes = linkedNodes.filter(n => n.id !== curId);
          recorder.emit('Visualization only: unreachable node disappears.', remainNodes, {
            size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [],
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0,
            keepCurvedLastArrow: twoNodeDeleteFirst, pause: true
          });

          const straightNodes = remainNodes.map(n => n.id === prevId ? { ...n, detourAmount: 0 } : n);
          if (needsDetour || firstNeedsDetour) {
            recorder.emit('Visualization only: bypass reference straightens.', straightNodes, {
              size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [],
              detourFirst: firstNeedsDetour, firstDetourAmount: 0, keepCurvedLastArrow: twoNodeDeleteFirst, pause: true
            });
          }

          if (twoNodeDeleteFirst) {
            recorder.emit('Visualization only: last reference straightens.', straightNodes, {
              size: oldSize - 1, firstId: firstAfterLink, lastId: lastAfterLink, ptrs: [],
              detourFirst: false, firstDetourAmount: 0, keepCurvedLastArrow: false, pause: true
            });
          }

          const compact = this.buildNodes(newItems);
          recorder.emit('Visualization only: remaining nodes close the gap.', compact, {
            size: oldSize - 1, firstId: newItems[0]?.id ?? null, lastId: newItems.at(-1)?.id ?? null, ptrs: [], pause: true
          });
          recorder.emit('Visualization only: completed LinkedList.', compact, {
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

          recorder.emit('Visualization only: current LinkedList state before iteration begins.', nodes, {
            size: items.length, firstId, lastId, statsState: st
          });

          if (items.length === 0) {
            const itUninitialized = { x: V.originX + 130, y: itY, target: UNINITIALIZED };
            const itNull = { ...itUninitialized, target: null };
            recorder.emit('LinkedListIterator is created with uninitialized current.', nodes, {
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
          recorder.emit('LinkedListIterator is created with uninitialized current.', nodes, {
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
            it = { x: nt ? nt.x - 100 : V.originX + items.length * V.step - 50, y: itY, target: nextId };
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

          recorder.emit('Visualization only: current LinkedList state before clear begins.', oldNodes, {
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
          for (let k = 0; k < oldSize; k++) {
            const curId = oldItems[k].id;
            recorder.emit(
              k === 0
                ? 'This node is unreachable from the list; Java GC may reclaim it later.'
                : 'This next node is also unreachable from the list; Java GC may reclaim it later.',
              remain,
              { size: 0, firstId: null, lastId: null, crossNodes: [curId], pause: true }
            );
            remain = remain.filter(n => n.id !== curId);
            recorder.emit('Visualization only: unreachable node disappears.', remain, {
              size: 0, firstId: null, lastId: null, pause: true
            });
          }

          recorder.emit('Visualization only: completed LinkedList.', [], { size: 0, firstId: null, lastId: null });
          this.state = EMPTY_STATE;
        }
      }

export { V, UNINITIALIZED, ListItem, LinkedListState, EMPTY_STATE, ListUtils, SnapshotRecorder, LinkedListModel };
