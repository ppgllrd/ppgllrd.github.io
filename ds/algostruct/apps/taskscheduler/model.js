(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.taskscheduler = domains.taskscheduler || {});
      const THEMES = {
        light: {
          BG_DOT: 'rgba(31, 35, 40, 0.11)',
          PTR_BLUE: '#1565C0',
          GREEN: '#00B843',
          NODE_PTR_BG: '#91F4F4',
          TASK_BG: '#FFF59D',
          TASK_TEXT: '#E60000',
          SCALAR_BG: '#B6F8B6',
          SCALAR_TEXT: '#E60000',
          RED: '#E60000',
          DANGLING: '#EF6C00',
          TEXT_DARK: '#1F2328',
          PILL_BG: '#FFFFFF',
          PILL_BORDER: '#CBD5E1',
          RING_FOCUS: '#1565C0'
        },
        dark: {
          BG_DOT: 'rgba(230, 237, 243, 0.09)',
          PTR_BLUE: '#58A6FF',
          GREEN: '#4ADE80',
          NODE_PTR_BG: '#0D4F5C',
          TASK_BG: '#3D3518',
          TASK_TEXT: '#FFE082',
          SCALAR_BG: '#1B4D2E',
          SCALAR_TEXT: '#FF8A80',
          RED: '#FF5252',
          DANGLING: '#FFA726',
          TEXT_DARK: '#E6EDF3',
          PILL_BG: '#1F2630',
          PILL_BORDER: '#444C56',
          RING_FOCUS: '#58A6FF'
        }
      };

      const V = Object.freeze({
        nodeW: 190,
        nodeH: 150,
        taskW: 135,
        ptrCellW: 52,
        gap: 75,
        step: 265,
        originX: 390,
        originY: 210,
        pointerX: 170,
        pointerY: 255,
        ptrBoxW: 60,
        ptrBoxH: 58,
        lastBoxW: 62,
        lastBoxH: 58
      });

      const UNINITIALIZED = '__UNINITIALIZED__';

      /* =================================================================
       * 2. PURE DATA MODEL & UNIFIED SNAPSHOT CONTRACT
       * ================================================================= */
      class TaskNode {
        constructor(id, name, quantum, uid = TaskNode.nextUid++) {
          this.uid = uid;
          this.id = id;
          this.name = name;
          this.quantum = quantum;
          Object.freeze(this);
        }
      }
      TaskNode.nextUid = 1;

      class SchedulerState {
        constructor(items = []) {
          this.items = Object.freeze([...items]);
          Object.freeze(this);
        }
      }

      const EMPTY_STATE = new SchedulerState([]);

      const SchedulerUtils = {
        getSize(st) { return st ? st.items.length : 0; },
        getFirst(st) { return st && st.items.length > 0 ? st.items[0] : null; },
        getLast(st) { return st && st.items.length > 0 ? st.items[st.items.length - 1] : null; },
        getTotalQuantum(st) {
          return st ? st.items.reduce((acc, t) => acc + t.quantum, 0) : 0;
        },
        toArray(st) {
          return st ? st.items.map(t => `#${t.id} ${t.name}(q=${t.quantum})`) : [];
        }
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

          const defaultLast = clonedNodes.length ? clonedNodes[clonedNodes.length - 1].uid : null;

          return {
            nodes: clonedNodes,
            lastUid: extra.lastUid !== undefined ? extra.lastUid : defaultLast,
            ptrs: (extra.ptrs || []).map(p => ({ ...p })),
            scalars: (extra.scalars || []).map(sc => ({ ...sc })),
            copy: extra.copy ? { ...extra.copy, task: { ...extra.copy.task } } : null,
            statsState,
            ...extra,
            // Standalone red* extras describe pointers that are only read/tested, so they render green.
            greenPtrs: [...(extra.greenPtrs || []), ...(extra.redPtrs || [])],
            greenNext: [...(extra.greenNext || []), ...(extra.redNext || [])],
            greenLast: Boolean(extra.greenLast || extra.redLast),
            redPtrs: [],
            redNext: [],
            redLast: false,
            flashPtrs: [...(extra.flashPtrs || [])],
            flashNodes: [...(extra.flashNodes || [])],
            flashTaskFields: [...(extra.flashTaskFields || [])],
            flashScalars: [...(extra.flashScalars || [])],
            crossNodes: [...(extra.crossNodes || [])],
            crossPtrs: [...(extra.crossPtrs || [])],
            crossScalars: [...(extra.crossScalars || [])],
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
            scalars: (s.scalars || []).map(sc => ({ ...sc })),
            copy: s.copy ? { ...s.copy, task: { ...s.copy.task } } : null,
            redPtrs: [...(s.redPtrs || [])],
            redNext: [...(s.redNext || [])],
            greenPtrs: [...(s.greenPtrs || [])],
            greenNext: [...(s.greenNext || [])],
            flashPtrs: [...(s.flashPtrs || [])],
            flashNodes: [...(s.flashNodes || [])],
            flashTaskFields: [...(s.flashTaskFields || [])],
            flashScalars: [...(s.flashScalars || [])],
            crossNodes: [...(s.crossNodes || [])],
            crossPtrs: [...(s.crossPtrs || [])],
            crossScalars: [...(s.crossScalars || [])]
          };
        }

        clearHighlights(s) {
          const q = this.cloneSnap(s);
          q.redPtrs = [];
          q.redLast = false;
          q.redNext = [];
          q.greenPtrs = [];
          q.greenLast = false;
          q.greenNext = [];
          q.flashLast = false;
          delete q.flashNext;
          q.flashPtrs = [];
          q.flashNodes = [];
          q.flashTaskFields = [];
          q.flashScalars = [];
          return q;
        }

        applyColor(s, refOrRefs, color) {
          if (!refOrRefs) return s;
          const g = color === 'green';
          const refs = Array.isArray(refOrRefs) ? refOrRefs : [refOrRefs];
          for (const ref of refs) {
            if (!ref) continue;
            if (ref.kind === 'ptr') {
              const list = g ? s.greenPtrs : s.redPtrs;
              if (!list.includes(ref.key)) list.push(ref.key);
            } else if (ref.kind === 'last') {
              if (g) s.greenLast = true;
              else s.redLast = true;
            } else if (ref.kind === 'next' && ref.key != null) {
              const list = g ? s.greenNext : s.redNext;
              if (!list.includes(ref.key)) list.push(ref.key);
            }
          }
          return s;
        }

        // Finds the pointer (local pointer or p_last) used to reach a node whose p_next is assigned.
        findAccessRef(target, extra) {
          const ptr = (extra.ptrs || []).find(p => p.target === target.key);
          if (ptr) return { kind: 'ptr', key: ptr.label };
          if (extra.lastUid === target.key) return { kind: 'last' };
          return null;
        }

        applyFlash(s, ref) {
          if (!ref) return s;
          if (ref.kind === 'ptr') {
            if (!s.flashPtrs.includes(ref.key)) s.flashPtrs.push(ref.key);
          } else if (ref.kind === 'last') {
            s.flashLast = true;
          } else if (ref.kind === 'next' && ref.key != null) {
            s.flashNext = ref.key;
          }
          return s;
        }

        /**
         * Strict 4-phase pointer assignment.
         * Case A (direct assignment to a variable, e.g. p_last = p_node):
         *  1) source green; 2) source green + blinking red ring on destination;
         *  3) destination updated in red, source green; 4) everything back to blue.
         * Case B (field reached through another pointer, e.g. p_node->p_next = p_first):
         *  1) access pointer green + red ring on the field; 2) source green + ring kept;
         *  3) field updated in red, source green; 4) everything back to blue.
         */
        emitAssignment({
          beforeNodes,
          beforeExtra = {},
          afterNodes,
          afterExtra = {},
          accessPtr,
          source,
          targets,
          phase1Text,
          phase2Text,
          phase3Text
        }) {
          const baseBefore = this.clearHighlights(
            this.buildSnap(phase1Text, beforeNodes, { ...beforeExtra, visualOnly: false, pause: true })
          );
          const baseAfter = this.clearHighlights(
            this.buildSnap(phase3Text, afterNodes, { ...afterExtra, visualOnly: false, pause: true })
          );
          const sources = Array.isArray(source) ? source : [source];
          const fieldTargets = targets.filter(t => t.kind === 'next');
          const isCaseB = fieldTargets.length > 0;
          const access = accessPtr !== undefined
            ? accessPtr
            : (isCaseB ? this.findAccessRef(fieldTargets[0], beforeExtra) : null);

          const p1 = this.cloneSnap(baseBefore);
          if (isCaseB) {
            this.applyColor(p1, access, 'green');
            targets.forEach(t => this.applyFlash(p1, t));
          } else {
            this.applyColor(p1, sources, 'green');
          }
          p1.text = phase1Text;
          p1.visualOnly = false;
          p1.pause = true;
          this.snapshots.push(p1);

          const p2 = this.cloneSnap(baseBefore);
          this.applyColor(p2, sources, 'green');
          targets.forEach(t => this.applyFlash(p2, t));
          p2.text = phase2Text;
          p2.visualOnly = false;
          p2.pause = true;
          this.snapshots.push(p2);

          const p3 = this.cloneSnap(baseAfter);
          this.applyColor(p3, sources, 'green');
          this.applyColor(p3, targets, 'red');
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

      /* =================================================================
       * 3. CIRCULAR SINGLY LINKED SCHEDULER ENGINE (STRATEGY)
       * ================================================================= */
      class SchedulerModel {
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
          const n = items.length;
          return items.map((item, i) => ({
            uid: item.uid,
            id: item.id,
            name: item.name,
            quantum: item.quantum,
            x: V.originX + shift + i * V.step,
            y,
            next: n > 0 ? items[(i + 1) % n].uid : null
          }));
        }

        makePtr(label, target, nodes, slot = 0, fixed = null, extra = {}) {
          const n = (target != null && target !== UNINITIALIZED)
            ? (nodes || []).find(x => x.uid === target)
            : null;
          const anchorX = n ? n.x : extra.targetX;
          const anchorY = n ? n.y : extra.targetY;
          let x = fixed?.x;
          let y = fixed?.y;

          if (x == null || y == null) {
            if (anchorX != null) {
              if (label === 'p_first') {
                x = anchorX - 155;
                y = (anchorY ?? V.originY) - 29;
              } else if (label === 'p_current') {
                x = anchorX - 64;
                y = extra.laneY ?? (V.originY - 225);
              } else if (label === 'p_toDelete') {
                x = anchorX - 90;
                y = V.originY - 215;
              } else if (label === 'p_node') {
                x = anchorX - 64;
                y = V.originY - 215;
              } else {
                x = anchorX - 88;
                y = V.originY - 118;
              }
            } else {
              x = V.originX - 160 + slot * 105;
              if (label === 'p_first') {
                x = V.originX - 155;
                y = V.originY - 29;
              } else if (label === 'p_current') {
                x = V.originX - 64;
                y = extra.laneY ?? (V.originY - 225);
              } else if (label === 'p_toDelete') {
                x = V.originX - 90;
                y = V.originY - 215;
              } else {
                y = V.originY - 118;
              }
            }
          }

          return { label, target, x, y, ...extra };
        }

        allocNode(item, x, y, next = UNINITIALIZED) {
          return { uid: item.uid, id: item.id, name: item.name, quantum: item.quantum, x, y, next };
        }

        lastBoxAt(node) {
          return node ? { x: node.x - 100, y: node.y - 118 } : { x: V.pointerX, y: V.pointerY - 80 };
        }

        enqueue(id, name, quantum, recorder) {
          const oldState = this.state;
          const oldItems = oldState.items;
          const newItem = new TaskNode(id, name, quantum);
          const uid = newItem.uid;
          const oldNodes = this.buildNodes(oldItems);
          const oldLast = oldItems.at(-1)?.uid ?? null;
          const firstUid = oldItems[0]?.uid ?? null;

          recorder.emit('Visualization only: current scheduler before Scheduler_enqueue begins.', oldNodes, {
            lastUid: oldLast,
            statsState: oldState
          });

          const newX = V.originX + oldItems.length * V.step;
          const nnUninit = this.allocNode(newItem, newX, V.originY, UNINITIALIZED);
          const allWithNew = [...oldNodes, nnUninit];
          const pn = this.makePtr('p_node', uid, allWithNew);

          if (oldItems.length === 0) {
            const emptyBox = { pLastBoxX: V.pointerX, pLastBoxY: V.pointerY - 80 };

            recorder.emit('malloc reserves the new node; p_next is uninitialized.', allWithNew, {
              lastUid: null,
              ...emptyBox,
              ptrs: [pn],
              flashNodes: [uid],
              pause: true
            });

            recorder.emit(`The task (#${id} "${name}", quantum=${quantum}) is copied into the node.`, allWithNew, {
              lastUid: null,
              ...emptyBox,
              ptrs: [pn],
              flashTaskFields: [uid],
              pause: true
            });

            const nnSelf = { ...nnUninit, next: uid };
            recorder.emitAssignment({
              beforeNodes: allWithNew,
              beforeExtra: { lastUid: null, ...emptyBox, ptrs: [pn] },
              afterNodes: [nnSelf],
              afterExtra: { lastUid: null, ...emptyBox, ptrs: [pn] },
              source: { kind: 'ptr', key: 'p_node' },
              targets: [{ kind: 'next', key: uid }],
              phase1Text: 'p_node is going to be assigned to p_node->p_next.',
              phase2Text: 'p_node->p_next is selected to be updated.',
              phase3Text: 'p_node->p_next now points to p_node, forming a one-node circular list.'
            });

            const nextState = new SchedulerState([newItem]);
            recorder.emitAssignment({
              beforeNodes: [nnSelf],
              beforeExtra: { lastUid: null, ...emptyBox, ptrs: [pn] },
              afterNodes: [nnSelf],
              afterExtra: { lastUid: uid, ...emptyBox, ptrs: [pn], statsState: nextState },
              source: { kind: 'ptr', key: 'p_node' },
              targets: [{ kind: 'last' }],
              phase1Text: 'The scheduler was empty; p_node is going to be stored in *p_p_last.',
              phase2Text: 'p_last is selected to be updated.',
              phase3Text: '*p_p_last (p_last) now points to p_node.'
            });

            recorder.emit('Visualization only: p_last moves smoothly to its display position.', [nnSelf], {
              lastUid: uid,
              ptrs: [pn],
              pause: true
            });

            recorder.emit('Scheduler_enqueue returns; local p_node goes out of scope.', [nnSelf], {
              lastUid: uid,
              ptrs: [pn],
              crossPtrs: ['p_node'],
              pause: true
            });

            recorder.emit('Visualization only: enqueue completed.', [nnSelf], { lastUid: uid });
            this.state = nextState;
            return;
          }

          const oldLastBox = this.lastBoxAt(oldNodes[oldNodes.length - 1]);
          const lastBoxFixed = { pLastBoxX: oldLastBox.x, pLastBoxY: oldLastBox.y };

          recorder.emit('malloc reserves the new node; p_next is uninitialized.', allWithNew, {
            lastUid: oldLast,
            ...lastBoxFixed,
            ptrs: [pn],
            flashNodes: [uid],
            pause: true
          });

          recorder.emit(`The task (#${id} "${name}", quantum=${quantum}) is copied into the node.`, allWithNew, {
            lastUid: oldLast,
            ...lastBoxFixed,
            ptrs: [pn],
            flashTaskFields: [uid],
            pause: true
          });

          const nnToFirst = { ...nnUninit, next: firstUid };
          recorder.emitAssignment({
            beforeNodes: allWithNew,
            beforeExtra: { lastUid: oldLast, ...lastBoxFixed, ptrs: [pn] },
            afterNodes: [...oldNodes, nnToFirst],
            afterExtra: { lastUid: oldLast, ...lastBoxFixed, ptrs: [pn] },
            source: [{ kind: 'last' }, { kind: 'next', key: oldLast }],
            targets: [{ kind: 'next', key: uid }],
            phase1Text: '(*p_p_last)->p_next is going to be read to initialize p_node->p_next.',
            phase2Text: 'p_node->p_next is selected to be updated.',
            phase3Text: 'p_node->p_next now points to the first node.'
          });

          const linkedOld = oldNodes.map(n => n.uid === oldLast ? { ...n, next: uid } : n);
          const nextItems = Object.freeze([...oldItems, newItem]);
          const nextState = new SchedulerState(nextItems);

          recorder.emitAssignment({
            beforeNodes: [...oldNodes, nnToFirst],
            beforeExtra: { lastUid: oldLast, ...lastBoxFixed, ptrs: [pn] },
            afterNodes: [...linkedOld, nnToFirst],
            afterExtra: { lastUid: oldLast, ...lastBoxFixed, ptrs: [pn] },
            source: { kind: 'ptr', key: 'p_node' },
            targets: [{ kind: 'next', key: oldLast }],
            phase1Text: 'p_node is going to be used to update (*p_p_last)->p_next.',
            phase2Text: '(*p_p_last)->p_next is selected to be updated.',
            phase3Text: '(*p_p_last)->p_next now points to p_node.'
          });

          recorder.emitAssignment({
            beforeNodes: [...linkedOld, nnToFirst],
            beforeExtra: { lastUid: oldLast, ...lastBoxFixed, ptrs: [pn] },
            afterNodes: [...linkedOld, nnToFirst],
            afterExtra: { lastUid: uid, ...lastBoxFixed, ptrs: [pn], statsState: nextState },
            source: { kind: 'ptr', key: 'p_node' },
            targets: [{ kind: 'last' }],
            phase1Text: 'p_node is going to be stored in *p_p_last (p_last).',
            phase2Text: 'p_last is selected to be updated.',
            phase3Text: '*p_p_last (p_last) now points to p_node.'
          });

          const finalNodes = [...linkedOld, nnToFirst];
          recorder.emit('Visualization only: p_last moves smoothly to the new last node.', finalNodes, {
            lastUid: uid,
            ptrs: [pn],
            pause: true
          });

          recorder.emit('Scheduler_enqueue returns; local p_node goes out of scope.', finalNodes, {
            lastUid: uid,
            ptrs: [pn],
            crossPtrs: ['p_node'],
            pause: true
          });

          recorder.emit('Visualization only: enqueue completed.', finalNodes, { lastUid: uid });
          this.state = nextState;
        }

        first(recorder) {
          const st = this.state;
          const nodes = this.buildNodes(st.items);
          if (st.items.length === 0) {
            recorder.emit('p_last is NULL; Scheduler_first requires a non-empty scheduler.', [], {
              lastUid: null,
              redLast: true,
              statsState: st,
              pause: true
            });
            return null;
          }

          const f = st.items[0];
          const lastUid = st.items[st.items.length - 1].uid;
          const firstPos = { x: V.originX - 155, y: V.originY - 29 };

          recorder.emit('Visualization only: current scheduler before Scheduler_first begins.', nodes, {
            lastUid,
            statsState: st
          });

          const pfUninit = this.makePtr('p_first', UNINITIALIZED, nodes, 0, firstPos);
          recorder.emit('Function-local pointer p_first is declared (uninitialized).', nodes, {
            lastUid,
            ptrs: [pfUninit],
            pause: true
          });

          const pf = this.makePtr('p_first', f.uid, nodes, 0, firstPos);
          recorder.emitAssignment({
            beforeNodes: nodes,
            beforeExtra: { lastUid, ptrs: [pfUninit] },
            afterNodes: nodes,
            afterExtra: { lastUid, ptrs: [pf] },
            source: [{ kind: 'last' }, { kind: 'next', key: lastUid }],
            targets: [{ kind: 'ptr', key: 'p_first' }],
            phase1Text: 'p_last->p_next is going to be read to initialize p_first.',
            phase2Text: 'p_first is selected to be updated.',
            phase3Text: 'p_first now points to the first node.'
          });

          const bottom = V.originY + V.nodeH;
          const copy = {
            label: 'p_task',
            task: { id: f.id, name: f.name, quantum: f.quantum },
            x: V.originX + 40,
            y: bottom + 135,
            taskX: V.originX + 145,
            taskY: bottom + 90,
            fromX: pf.x,
            fromY: pf.y,
            fromTaskX: V.originX,
            fromTaskY: V.originY
          };

          recorder.emit('An independent copy of p_first->task is created and stored in p_task.', nodes, {
            lastUid,
            ptrs: [pf],
            flashTaskFields: [f.uid],
            copy,
            pause: true
          });

          recorder.emit(`Caller receives p_task (#${f.id} "${f.name}", quantum=${f.quantum}).`, nodes, {
            lastUid,
            ptrs: [pf],
            copy,
            pause: true
          });

          recorder.emit('Local p_first and the returned p_task visualization leave scope.', nodes, {
            lastUid,
            ptrs: [pf],
            crossPtrs: ['p_first'],
            copy,
            crossCopy: true,
            pause: true
          });

          recorder.emit('Visualization only: the scheduler itself is unchanged.', nodes, { lastUid });
          return f;
        }

        dequeue(recorder) {
          const oldState = this.state;
          const oldItems = oldState.items;
          if (oldItems.length === 0) {
            recorder.emit('p_last is NULL; Scheduler_dequeue requires a non-empty scheduler.', [], {
              lastUid: null,
              redLast: true,
              statsState: oldState,
              pause: true
            });
            return null;
          }

          const oldNodes = this.buildNodes(oldItems);
          const first = oldItems[0];
          const last = oldItems[oldItems.length - 1];
          const firstPos = { x: V.originX - 155, y: V.originY - 29 };

          recorder.emit('Visualization only: current scheduler before Scheduler_dequeue begins.', oldNodes, {
            lastUid: last.uid,
            statsState: oldState
          });

          const pfUninit = this.makePtr('p_first', UNINITIALIZED, oldNodes, 0, firstPos);
          recorder.emit('Function-local pointer p_first is declared (uninitialized).', oldNodes, {
            lastUid: last.uid,
            ptrs: [pfUninit],
            pause: true
          });

          const pf = this.makePtr('p_first', first.uid, oldNodes, 0, firstPos);
          recorder.emitAssignment({
            beforeNodes: oldNodes,
            beforeExtra: { lastUid: last.uid, ptrs: [pfUninit] },
            afterNodes: oldNodes,
            afterExtra: { lastUid: last.uid, ptrs: [pf] },
            source: [{ kind: 'last' }, { kind: 'next', key: last.uid }],
            targets: [{ kind: 'ptr', key: 'p_first' }],
            phase1Text: '(*p_p_last)->p_next is going to be read to initialize p_first.',
            phase2Text: 'p_first is selected to be updated.',
            phase3Text: 'p_first now points to the first node.'
          });

          if (oldItems.length === 1) {
            const fixedLast = this.lastBoxAt(oldNodes[0]);
            const fixedBox = { pLastBoxX: fixedLast.x, pLastBoxY: fixedLast.y };
            const ghost = { [first.uid]: { x: oldNodes[0].x, y: oldNodes[0].y } };

            recorder.emit('p_first equals *p_p_last (single-node circular list).', oldNodes, {
              lastUid: first.uid,
              ...fixedBox,
              ptrs: [pf],
              redPtrs: ['p_first'],
              redLast: true,
              pause: true
            });

            recorder.emit('The node pointed to by p_first is freed.', oldNodes, {
              lastUid: first.uid,
              ...fixedBox,
              ptrs: [pf],
              crossNodes: [first.uid],
              pause: true
            });

            const pfDangling = this.makePtr('p_first', first.uid, [], 0, firstPos, {
              targetX: oldNodes[0].x,
              targetY: oldNodes[0].y,
              forceDangling: true
            });

            recorder.emit('Visualization only: freed node disappears; p_first and p_last become dangling.', [], {
              lastUid: first.uid,
              ...fixedBox,
              ptrs: [pfDangling],
              ghost,
              lastTarget: { x: oldNodes[0].x, y: oldNodes[0].y },
              lastDangling: true,
              pause: true
            });

            recorder.emitAssignment({
              beforeNodes: [],
              beforeExtra: {
                lastUid: first.uid,
                ...fixedBox,
                ptrs: [pfDangling],
                ghost,
                lastTarget: { x: oldNodes[0].x, y: oldNodes[0].y },
                lastDangling: true
              },
              afterNodes: [],
              afterExtra: {
                lastUid: null,
                ...fixedBox,
                ptrs: [pfDangling],
                ghost,
                statsState: EMPTY_STATE
              },
              source: [],
              targets: [{ kind: 'last' }],
              phase1Text: 'NULL will be stored in *p_p_last (p_last).',
              phase2Text: 'p_last is selected to be updated.',
              phase3Text: '*p_p_last (p_last) now stores NULL; p_first remains dangling.'
            });

            recorder.emit('Visualization only: highlights cleared.', [], {
              lastUid: null,
              ...fixedBox,
              ptrs: [pfDangling],
              ghost,
              keepStatus: true
            });

            recorder.emit('The local dangling p_first goes out of scope and disappears.', [], {
              lastUid: null,
              ...fixedBox,
              ptrs: [pfDangling],
              ghost,
              crossPtrs: ['p_first'],
              pause: true
            });

            recorder.emit('Visualization only: p_last moves smoothly to its NULL position.', [], {
              lastUid: null,
              pLastBoxX: V.pointerX,
              pLastBoxY: V.pointerY - 80,
              ptrs: [],
              pause: true
            });

            recorder.emit('Visualization only: dequeue completed.', [], { lastUid: null });
            this.state = EMPTY_STATE;
            return first;
          }

          const second = oldItems[1];
          const updatedOld = oldNodes.map(n => n.uid === last.uid ? { ...n, next: second.uid } : n);
          const remainingItems = Object.freeze(oldItems.slice(1));
          const nextState = new SchedulerState(remainingItems);

          recorder.emitAssignment({
            beforeNodes: oldNodes,
            beforeExtra: { lastUid: last.uid, ptrs: [pf] },
            afterNodes: updatedOld,
            afterExtra: { lastUid: last.uid, ptrs: [pf] },
            source: [{ kind: 'ptr', key: 'p_first' }, { kind: 'next', key: first.uid }],
            targets: [{ kind: 'next', key: last.uid }],
            phase1Text: 'p_first->p_next is going to be read to update (*p_p_last)->p_next.',
            phase2Text: '(*p_p_last)->p_next is selected to be updated.',
            phase3Text: '(*p_p_last)->p_next now bypasses p_first and points to the second node.'
          });

          recorder.emit('The node pointed to by p_first is freed.', updatedOld, {
            lastUid: last.uid,
            ptrs: [pf],
            crossNodes: [first.uid],
            pause: true
          });

          const ghost = { [first.uid]: { x: oldNodes[0].x, y: oldNodes[0].y } };
          const remainShifted = this.buildNodes(remainingItems, V.originY, V.step);
          const pfDangling = this.makePtr('p_first', first.uid, remainShifted, 0, firstPos, {
            targetX: oldNodes[0].x,
            targetY: oldNodes[0].y,
            forceDangling: true
          });

          recorder.emit('Visualization only: freed node disappears; p_first becomes dangling.', remainShifted, {
            lastUid: last.uid,
            ptrs: [pfDangling],
            ghost,
            statsState: nextState,
            pause: true
          });

          recorder.emit('The local dangling p_first goes out of scope and disappears.', remainShifted, {
            lastUid: last.uid,
            ptrs: [pfDangling],
            ghost,
            crossPtrs: ['p_first'],
            pause: true
          });

          const compact = this.buildNodes(remainingItems);
          recorder.emit('Visualization only: remaining nodes glide to their final positions.', compact, {
            lastUid: last.uid,
            ptrs: [],
            pause: true
          });

          recorder.emit('Visualization only: dequeue completed.', compact, { lastUid: last.uid });
          this.state = nextState;
          return first;
        }

        size(recorder) {
          const st = this.state;
          const items = st.items;
          const nodes = this.buildNodes(items);
          const lastUid = items.at(-1)?.uid ?? null;

          recorder.emit('Visualization only: current scheduler before Scheduler_size begins.', nodes, {
            lastUid,
            statsState: st
          });

          if (items.length === 0) {
            const sc = { label: 'size', value: 0, x: V.pointerX + 2, y: V.originY + 115 };
            recorder.emit('size is initialized to 0; p_last is NULL, so 0 is returned.', [], {
              lastUid: null,
              redLast: true,
              scalars: [sc],
              flashScalars: ['size'],
              pause: true
            });
            recorder.emit('Local variable size goes out of scope.', [], {
              lastUid: null,
              scalars: [sc],
              crossScalars: ['size'],
              pause: true
            });
            recorder.emit('Scheduler_size returns 0.', [], {
              lastUid: null,
              visualOnly: true,
              keepStatus: true
            });
            return 0;
          }

          const firstUid = items[0].uid;
          const lastBox = this.lastBoxAt(nodes[nodes.length - 1]);
          const scalarPos = { x: lastBox.x + 2, y: V.originY + V.nodeH + 135 };
          const firstPos = { x: V.originX - 155, y: V.originY - 29 };
          const makeScalar = val => ({ label: 'size', value: val, ...scalarPos });
          let count = 0;

          const pfUninit = this.makePtr('p_first', UNINITIALIZED, nodes, 0, firstPos);
          recorder.emit('Local variable size = 0 and pointer p_first (uninitialized) are declared.', nodes, {
            lastUid,
            ptrs: [pfUninit],
            scalars: [makeScalar(0)],
            flashScalars: ['size'],
            pause: true
          });

          const pf = this.makePtr('p_first', firstUid, nodes, 0, firstPos);
          recorder.emitAssignment({
            beforeNodes: nodes,
            beforeExtra: { lastUid, ptrs: [pfUninit], scalars: [makeScalar(0)] },
            afterNodes: nodes,
            afterExtra: { lastUid, ptrs: [pf], scalars: [makeScalar(0)] },
            source: [{ kind: 'last' }, { kind: 'next', key: lastUid }],
            targets: [{ kind: 'ptr', key: 'p_first' }],
            phase1Text: 'p_last->p_next is going to be read to initialize p_first.',
            phase2Text: 'p_first is selected to be updated.',
            phase3Text: 'p_first now points to the first node.'
          });

          const pcurNull = this.makePtr('p_current', null, nodes, 1, { x: V.originX - 64, y: V.originY - 225 });
          recorder.emit('Function-local pointer p_current is created as NULL.', nodes, {
            lastUid,
            ptrs: [pf, pcurNull],
            scalars: [makeScalar(0)],
            pause: true
          });

          let pcur = this.makePtr('p_current', firstUid, nodes, 1, { x: pcurNull.x, y: pcurNull.y });
          recorder.emitAssignment({
            beforeNodes: nodes,
            beforeExtra: { lastUid, ptrs: [pf, pcurNull], scalars: [makeScalar(0)] },
            afterNodes: nodes,
            afterExtra: { lastUid, ptrs: [pf, pcur], scalars: [makeScalar(0)] },
            source: { kind: 'ptr', key: 'p_first' },
            targets: [{ kind: 'ptr', key: 'p_current' }],
            phase1Text: 'p_first is going to be copied into p_current.',
            phase2Text: 'p_current is selected to be updated.',
            phase3Text: 'p_current now points to the first node.'
          });

          for (let i = 0; i < items.length; i++) {
            count++;
            const curUid = items[i].uid;
            const nextUid = items[(i + 1) % items.length].uid;
            pcur = this.makePtr('p_current', curUid, nodes, 1);

            recorder.emit(`Count node #${items[i].id} "${items[i].name}": size is incremented to ${count}.`, nodes, {
              lastUid,
              ptrs: [pf, pcur],
              scalars: [makeScalar(count)],
              flashNodes: [curUid],
              flashScalars: ['size'],
              pause: true
            });

            const pcurNext = this.makePtr('p_current', nextUid, nodes, 1, { x: pcur.x, y: pcur.y });
            recorder.emitAssignment({
              beforeNodes: nodes,
              beforeExtra: { lastUid, ptrs: [pf, pcur], scalars: [makeScalar(count)] },
              afterNodes: nodes,
              afterExtra: { lastUid, ptrs: [pf, pcurNext], scalars: [makeScalar(count)] },
              source: [{ kind: 'ptr', key: 'p_current' }, { kind: 'next', key: curUid }],
              targets: [{ kind: 'ptr', key: 'p_current' }],
              phase1Text: 'p_current->p_next is going to be used to advance p_current.',
              phase2Text: 'p_current is selected to be updated.',
              phase3Text: i === items.length - 1
                ? 'p_current loops back to the first node.'
                : 'p_current now points to the next node.'
            });

            pcur = this.makePtr('p_current', nextUid, nodes, 1);
            recorder.emit('Visualization only: p_current aligns beside its target node.', nodes, {
              lastUid,
              ptrs: [pf, pcur],
              scalars: [makeScalar(count)],
              pause: true
            });
          }

          recorder.emit('p_current equals p_first, so the circular traversal stops.', nodes, {
            lastUid,
            ptrs: [pf, pcur],
            scalars: [makeScalar(count)],
            redPtrs: ['p_current', 'p_first'],
            pause: true
          });

          recorder.emit(`Local variables go out of scope; Scheduler_size returns ${count}.`, nodes, {
            lastUid,
            ptrs: [pf, pcur],
            scalars: [makeScalar(count)],
            crossPtrs: ['p_first', 'p_current'],
            crossScalars: ['size'],
            pause: true
          });

          recorder.emit(`Scheduler_size returns ${count}.`, nodes, {
            lastUid,
            visualOnly: true,
            keepStatus: true
          });

          return count;
        }

        printScheduler(recorder) {
          const st = this.state;
          const items = st.items;
          const nodes = this.buildNodes(items);
          const lastUid = items.at(-1)?.uid ?? null;

          recorder.emit('Visualization only: current scheduler before Scheduler_print begins.', nodes, {
            lastUid,
            statsState: st
          });

          if (items.length === 0) {
            recorder.emit('p_last is NULL, so Scheduler() is printed.', [], {
              lastUid: null,
              redLast: true,
              message: 'Output: Scheduler()',
              pause: true
            });
            recorder.emit('Output: Scheduler()', [], {
              lastUid: null,
              visualOnly: true,
              keepStatus: true
            });
            return [];
          }

          const firstUid = items[0].uid;
          const firstPos = { x: V.originX - 155, y: V.originY - 29 };
          const pfUninit = this.makePtr('p_first', UNINITIALIZED, nodes, 0, firstPos);

          recorder.emit('Function-local pointer p_first is declared (uninitialized).', nodes, {
            lastUid,
            ptrs: [pfUninit],
            pause: true
          });

          const pf = this.makePtr('p_first', firstUid, nodes, 0, firstPos);
          recorder.emitAssignment({
            beforeNodes: nodes,
            beforeExtra: { lastUid, ptrs: [pfUninit] },
            afterNodes: nodes,
            afterExtra: { lastUid, ptrs: [pf] },
            source: [{ kind: 'last' }, { kind: 'next', key: lastUid }],
            targets: [{ kind: 'ptr', key: 'p_first' }],
            phase1Text: 'p_last->p_next is going to be read to initialize p_first.',
            phase2Text: 'p_first is selected to be updated.',
            phase3Text: 'p_first now points to the first node.'
          });

          const pcurNull = this.makePtr('p_current', null, nodes, 1, { x: V.originX - 64, y: V.originY - 225 });
          recorder.emit('Function-local pointer p_current is created as NULL.', nodes, {
            lastUid,
            ptrs: [pf, pcurNull],
            pause: true
          });

          let pcur = this.makePtr('p_current', firstUid, nodes, 1, { x: pcurNull.x, y: pcurNull.y });
          recorder.emitAssignment({
            beforeNodes: nodes,
            beforeExtra: { lastUid, ptrs: [pf, pcurNull] },
            afterNodes: nodes,
            afterExtra: { lastUid, ptrs: [pf, pcur] },
            source: { kind: 'ptr', key: 'p_first' },
            targets: [{ kind: 'ptr', key: 'p_current' }],
            phase1Text: 'p_first is going to be copied into p_current.',
            phase2Text: 'p_current is selected to be updated.',
            phase3Text: 'p_current now points to the first node.'
          });

          const out = [];
          for (let i = 0; i < items.length; i++) {
            const curUid = items[i].uid;
            const nextUid = items[(i + 1) % items.length].uid;
            pcur = this.makePtr('p_current', curUid, nodes, 1);
            out.push(`#${items[i].id}:${items[i].name}(${items[i].quantum})`);

            recorder.emit(`Task_print(p_current) — Output: [${out.join(', ')}]`, nodes, {
              lastUid,
              ptrs: [pf, pcur],
              flashNodes: [curUid],
              message: `Output: [${out.join(', ')}]`,
              pause: true
            });

            const pcurNext = this.makePtr('p_current', nextUid, nodes, 1, { x: pcur.x, y: pcur.y });
            recorder.emitAssignment({
              beforeNodes: nodes,
              beforeExtra: { lastUid, ptrs: [pf, pcur], message: `Output: [${out.join(', ')}]` },
              afterNodes: nodes,
              afterExtra: { lastUid, ptrs: [pf, pcurNext], message: `Output: [${out.join(', ')}]` },
              source: [{ kind: 'ptr', key: 'p_current' }, { kind: 'next', key: curUid }],
              targets: [{ kind: 'ptr', key: 'p_current' }],
              phase1Text: 'p_current->p_next is going to be used to advance p_current.',
              phase2Text: 'p_current is selected to be updated.',
              phase3Text: i === items.length - 1
                ? 'p_current loops back to the first node.'
                : 'p_current now points to the next node.'
            });

            pcur = this.makePtr('p_current', nextUid, nodes, 1);
            recorder.emit('Visualization only: p_current aligns beside its target node.', nodes, {
              lastUid,
              ptrs: [pf, pcur],
              message: `Output: [${out.join(', ')}]`,
              pause: true
            });
          }

          recorder.emit(`p_current equals p_first; printing complete: [${out.join(', ')}]`, nodes, {
            lastUid,
            ptrs: [pf, pcur],
            redPtrs: ['p_current', 'p_first'],
            message: `Output: [${out.join(', ')}]`,
            pause: true
          });

          recorder.emit('Local p_first and p_current go out of scope.', nodes, {
            lastUid,
            ptrs: [pf, pcur],
            crossPtrs: ['p_first', 'p_current'],
            message: `Output: [${out.join(', ')}]`,
            pause: true
          });

          recorder.emit(`Output: [${out.join(', ')}]`, nodes, {
            lastUid,
            visualOnly: true,
            keepStatus: true
          });

          return out;
        }

        runFirst(recorder) {
          const oldState = this.state;
          const oldItems = oldState.items;
          if (oldItems.length === 0) {
            recorder.emit('p_last is NULL; no task is ready to run.', [], {
              lastUid: null,
              redLast: true,
              statsState: oldState,
              pause: true
            });
            return null;
          }

          const oldNodes = this.buildNodes(oldItems);
          const first = oldItems[0];
          const last = oldItems[oldItems.length - 1];

          recorder.emit('Visualization only: current WRR queue before running the first task.', oldNodes, {
            lastUid: last.uid,
            statsState: oldState
          });

          recorder.emit(
            `First task #${first.id} "${first.name}" runs for quantum ${first.quantum}.`,
            oldNodes,
            {
              lastUid: last.uid,
              flashNodes: [first.uid],
              message: `Running "${first.name}" (quantum ${first.quantum})`,
              pause: true
            }
          );

          if (oldItems.length === 1) {
            recorder.emit('Only one task in queue; *p_p_last remains pointing to it.', oldNodes, {
              lastUid: first.uid,
              redLast: true,
              pause: true
            });
            recorder.emit('Visualization only: task remains at the front of the queue.', oldNodes, {
              lastUid: first.uid
            });
            return first;
          }

          const rotatedItems = Object.freeze([...oldItems.slice(1), first]);
          const nextState = new SchedulerState(rotatedItems);
          const fixedLast = this.lastBoxAt(oldNodes[oldNodes.length - 1]);
          const fixedBox = { pLastBoxX: fixedLast.x, pLastBoxY: fixedLast.y };

          recorder.emitAssignment({
            beforeNodes: oldNodes,
            beforeExtra: { lastUid: last.uid, ...fixedBox },
            afterNodes: oldNodes,
            afterExtra: { lastUid: first.uid, ...fixedBox, statsState: nextState },
            source: [{ kind: 'last' }, { kind: 'next', key: last.uid }],
            targets: [{ kind: 'last' }],
            phase1Text: '(*p_p_last)->p_next points to the first task; it will become the new last node.',
            phase2Text: '*p_p_last (p_last) is selected to be updated in O(1).',
            phase3Text: `*p_p_last now points to "${first.name}", so "${rotatedItems[0].name}" is now first.`
          });

          const rotatedNodes = this.buildNodes(rotatedItems);
          recorder.emit('Visualization only: queue rotates to show the new front-to-back order.', rotatedNodes, {
            lastUid: first.uid,
            pause: true
          });

          recorder.emit('Visualization only: WRR turn complete.', rotatedNodes, { lastUid: first.uid });
          this.state = nextState;
          return first;
        }

        clear(recorder) {
          const oldState = this.state;
          const oldItems = oldState.items;
          if (oldItems.length === 0) {
            recorder.emit('The scheduler is already empty.', [], {
              lastUid: null,
              redLast: true,
              statsState: oldState,
              pause: true
            });
            return;
          }

          const oldNodes = this.buildNodes(oldItems);
          const firstUid = oldItems[0].uid;
          const lastUid = oldItems[oldItems.length - 1].uid;
          const ghost = Object.fromEntries(oldNodes.map(n => [n.uid, { x: n.x, y: n.y }]));
          const lastAnchor = { ...ghost[lastUid] };
          const firstPos = { x: V.originX - 155, y: V.originY - 29 };

          const withDanglingLinks = items => items.map(n => {
            const targetVisible = items.some(x => x.uid === n.next);
            return targetVisible
              ? { ...n, danglingNext: false }
              : {
                  ...n,
                  danglingNext: true,
                  nextTargetX: ghost[n.next]?.x,
                  nextTargetY: ghost[n.next]?.y
                };
          });

          let remain = oldNodes.map(n => ({ ...n }));
          let lastDangling = false;
          const stateExtra = extra => ({
            lastUid,
            pLastAnchor: lastAnchor,
            lastDangling,
            ghost,
            ...extra
          });

          recorder.emit('Visualization only: current scheduler before Scheduler_clear begins.', remain, {
            ...stateExtra({}),
            statsState: oldState
          });

          const pfUninit = this.makePtr('p_first', UNINITIALIZED, remain, 0, firstPos);
          recorder.emit('Function-local pointer p_first is declared (uninitialized).', remain, stateExtra({
            ptrs: [pfUninit],
            pause: true
          }));

          const pf = this.makePtr('p_first', firstUid, remain, 0, firstPos);
          recorder.emitAssignment({
            beforeNodes: remain,
            beforeExtra: stateExtra({ ptrs: [pfUninit] }),
            afterNodes: remain,
            afterExtra: stateExtra({ ptrs: [pf] }),
            source: [{ kind: 'last' }, { kind: 'next', key: lastUid }],
            targets: [{ kind: 'ptr', key: 'p_first' }],
            phase1Text: '(*p_p_last)->p_next is going to be read to initialize p_first.',
            phase2Text: 'p_first is selected to be updated.',
            phase3Text: 'p_first now points to the first node.'
          });

          const pcurNull = this.makePtr('p_current', null, remain, 1, { x: V.originX - 64, y: V.originY - 315 }, { laneY: V.originY - 315 });
          const pdelNull = this.makePtr('p_toDelete', null, remain, 2, { x: V.originX - 90, y: V.originY - 215 });

          recorder.emit('Local pointers p_current and p_toDelete are created as NULL.', remain, stateExtra({
            ptrs: [pf, pcurNull, pdelNull],
            pause: true
          }));

          let pcur = this.makePtr('p_current', firstUid, remain, 1, { x: pcurNull.x, y: pcurNull.y }, { laneY: V.originY - 315 });
          recorder.emitAssignment({
            beforeNodes: remain,
            beforeExtra: stateExtra({ ptrs: [pf, pcurNull, pdelNull] }),
            afterNodes: remain,
            afterExtra: stateExtra({ ptrs: [pf, pcur, pdelNull] }),
            source: { kind: 'ptr', key: 'p_first' },
            targets: [{ kind: 'ptr', key: 'p_current' }],
            phase1Text: 'p_first is going to be copied into p_current.',
            phase2Text: 'p_current is selected to be updated.',
            phase3Text: 'p_current now points to the first node.'
          });

          let pdel = pdelNull;
          let pfCurrent = pf;

          for (let i = 0; i < oldItems.length; i++) {
            const curUid = oldItems[i].uid;
            const nextUid = oldItems[(i + 1) % oldItems.length].uid;
            const visible = withDanglingLinks(remain);

            const pdelAssigned = this.makePtr('p_toDelete', curUid, visible, 2, { x: pdel.x, y: pdel.y });
            recorder.emitAssignment({
              beforeNodes: visible,
              beforeExtra: stateExtra({ ptrs: [pfCurrent, pcur, pdel] }),
              afterNodes: visible,
              afterExtra: stateExtra({ ptrs: [pfCurrent, pcur, pdelAssigned] }),
              source: { kind: 'ptr', key: 'p_current' },
              targets: [{ kind: 'ptr', key: 'p_toDelete' }],
              phase1Text: 'p_current is going to be copied into p_toDelete.',
              phase2Text: 'p_toDelete is selected to be updated.',
              phase3Text: 'p_toDelete now points to the node about to be freed.'
            });

            pdel = this.makePtr('p_toDelete', curUid, visible, 2);
            if (i > 0) {
              recorder.emit('Visualization only: p_toDelete aligns above its target node.', visible, stateExtra({
                ptrs: [pfCurrent, pcur, pdel],
                pause: true
              }));
            }

            const nextStillPresent = visible.some(n => n.uid === nextUid);
            const pcurNext = this.makePtr('p_current', nextUid, visible, 1, { x: pcur.x, y: pcur.y }, {
              laneY: V.originY - 315,
              targetX: ghost[nextUid].x,
              targetY: ghost[nextUid].y,
              forceDangling: !nextStillPresent
            });

            recorder.emitAssignment({
              beforeNodes: visible,
              beforeExtra: stateExtra({ ptrs: [pfCurrent, pcur, pdel] }),
              afterNodes: visible,
              afterExtra: stateExtra({ ptrs: [pfCurrent, pcurNext, pdel] }),
              source: [{ kind: 'ptr', key: 'p_current' }, { kind: 'next', key: curUid }],
              targets: [{ kind: 'ptr', key: 'p_current' }],
              phase1Text: 'p_current->p_next is going to advance p_current before freeing.',
              phase2Text: 'p_current is selected to be updated.',
              phase3Text: nextStillPresent
                ? 'p_current now points to the next node.'
                : 'p_current loops back to the already-freed first node (dangling).'
            });

            pcur = this.makePtr('p_current', nextUid, visible, 1, null, {
              laneY: V.originY - 315,
              targetX: ghost[nextUid].x,
              targetY: ghost[nextUid].y,
              forceDangling: !nextStillPresent
            });
            recorder.emit('Visualization only: p_current aligns for the next step.', visible, stateExtra({
              ptrs: [pfCurrent, pcur, pdel],
              pause: true
            }));

            recorder.emit('The node addressed by p_toDelete is freed.', visible, stateExtra({
              ptrs: [pfCurrent, pcur, pdel],
              crossNodes: [curUid],
              pause: true
            }));

            remain = remain.filter(n => n.uid !== curUid);
            const afterFree = withDanglingLinks(remain);
            if (curUid === lastUid) lastDangling = true;

            pfCurrent = this.makePtr('p_first', firstUid, afterFree, 0, firstPos, {
              targetX: ghost[firstUid].x,
              targetY: ghost[firstUid].y,
              forceDangling: true
            });
            pdel = this.makePtr('p_toDelete', curUid, afterFree, 2, { x: pdel.x, y: pdel.y }, {
              targetX: ghost[curUid].x,
              targetY: ghost[curUid].y,
              forceDangling: true
            });
            pcur = this.makePtr('p_current', nextUid, afterFree, 1, { x: pcur.x, y: pcur.y }, {
              laneY: V.originY - 315,
              targetX: ghost[nextUid].x,
              targetY: ghost[nextUid].y,
              forceDangling: !afterFree.some(n => n.uid === nextUid)
            });

            recorder.emit('Visualization only: freed node disappears; un-updated pointers become dangling.', afterFree, stateExtra({
              ptrs: [pfCurrent, pcur, pdel],
              pause: true
            }));
          }

          const fixedLast = this.lastBoxAt(lastAnchor);
          const fixedBox = { pLastBoxX: fixedLast.x, pLastBoxY: fixedLast.y };
          const endPtrs = [pfCurrent, pcur, pdel];

          recorder.emitAssignment({
            beforeNodes: [],
            beforeExtra: stateExtra({ ...fixedBox, ptrs: endPtrs }),
            afterNodes: [],
            afterExtra: {
              lastUid: null,
              ...fixedBox,
              ptrs: endPtrs,
              ghost,
              statsState: EMPTY_STATE
            },
            source: [],
            targets: [{ kind: 'last' }],
            phase1Text: 'All nodes have been freed; NULL will be stored in *p_p_last (p_last).',
            phase2Text: 'p_last is selected to be updated.',
            phase3Text: '*p_p_last (p_last) now stores NULL; local pointers remain dangling.'
          });

          recorder.emit('Visualization only: highlights cleared.', [], {
            lastUid: null,
            ...fixedBox,
            ptrs: endPtrs,
            ghost,
            keepStatus: true
          });

          recorder.emit('Scheduler_clear returns; local pointers go out of scope.', [], {
            lastUid: null,
            ...fixedBox,
            ptrs: endPtrs,
            ghost,
            crossPtrs: ['p_first', 'p_current', 'p_toDelete'],
            pause: true
          });

          recorder.emit('Visualization only: p_last glides to its NULL position.', [], {
            lastUid: null,
            pLastBoxX: V.pointerX,
            pLastBoxY: V.pointerY - 80,
            ptrs: [],
            pause: true
          });

          recorder.emit('Visualization only: clear completed.', [], {
            lastUid: null,
            statsState: EMPTY_STATE
          });

          this.state = EMPTY_STATE;
        }
      }


  Object.assign(domain, { THEMES, V, UNINITIALIZED, TaskNode, SchedulerState, EMPTY_STATE, SchedulerUtils, SnapshotRecorder, SchedulerModel });
})(globalThis);
