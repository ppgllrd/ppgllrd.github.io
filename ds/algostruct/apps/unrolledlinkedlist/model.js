(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.unrolledlinkedlist = domains.unrolledlinkedlist || {});

  const DEFAULT_CAPACITY = 4;
  const CAPACITY_OPTIONS = Object.freeze([4, 6]);
  const MAX_ELEMENTS = 24;
  const MIN_VALUE = -9999;
  const MAX_VALUE = 99999;

  const PRESETS = Object.freeze([
    {
      id: 'sample',
      name: 'Sample (3 nodes)',
      capacity: 4,
      chunks: [
        [10, 20, 30],
        [40, 50],
        [60, 70, 80]
      ]
    },
    {
      id: 'fullsplit',
      name: 'Full Chunks (Split ready)',
      capacity: 4,
      chunks: [
        [5, 12, 19, 27],
        [33, 41, 52, 68]
      ]
    },
    {
      id: 'sparse',
      name: 'Half-Full (Merge ready)',
      capacity: 4,
      chunks: [
        [4, 9],
        [15, 22],
        [31, 44]
      ]
    },
    {
      id: 'wide',
      name: 'Wide Chunks (K = 6)',
      capacity: 6,
      chunks: [
        [3, 7, 11, 15, 19],
        [23, 29, 31, 37]
      ]
    },
    {
      id: 'empty',
      name: 'Empty',
      capacity: 4,
      chunks: []
    }
  ]);

  function normalizeValue(raw) {
    const str = String(raw ?? '').trim();
    if (!/^-?\d+$/.test(str)) return null;
    const num = Number(str);
    if (!Number.isInteger(num) || num < MIN_VALUE || num > MAX_VALUE) return null;
    return num;
  }

  function normalizeIndex(raw, maxAllowed) {
    const str = String(raw ?? '').trim();
    if (!/^\d+$/.test(str)) return null;
    const num = Number(str);
    if (!Number.isInteger(num) || num < 0 || num > maxAllowed) return null;
    return num;
  }

  function minFillFor(capacity) {
    return Math.ceil(capacity / 2);
  }

  function buildStateFromChunks(chunks, capacity = DEFAULT_CAPACITY, presetId = 'custom') {
    const cap = CAPACITY_OPTIONS.includes(capacity) ? capacity : DEFAULT_CAPACITY;
    let nextId = 1;
    const nodes = [];
    let size = 0;

    for (const chunk of chunks || []) {
      if (!Array.isArray(chunk) || chunk.length === 0) continue;
      const sliced = chunk.slice(0, cap);
      const arr = new Array(cap).fill(null);
      for (let i = 0; i < sliced.length; i++) arr[i] = sliced[i];
      nodes.push({
        id: nextId++,
        elements: arr,
        count: sliced.length
      });
      size += sliced.length;
    }

    return {
      presetId,
      capacity: cap,
      nodes,
      size,
      nextId
    };
  }

  function buildStateFromElements(elements, capacity = DEFAULT_CAPACITY, presetId = 'custom') {
    const cap = CAPACITY_OPTIONS.includes(capacity) ? capacity : DEFAULT_CAPACITY;
    const list = (elements || []).slice(0, MAX_ELEMENTS);
    if (list.length === 0) return buildStateFromChunks([], cap, presetId);
    const minFill = minFillFor(cap);
    const chunks = [];
    for (let i = 0; i < list.length; i += cap) {
      chunks.push(list.slice(i, i + cap));
    }
    if (chunks.length >= 2) {
      const last = chunks[chunks.length - 1];
      const prev = chunks[chunks.length - 2];
      while (last.length < minFill && prev.length > minFill) {
        last.unshift(prev.pop());
      }
    }
    return buildStateFromChunks(chunks, cap, presetId);
  }

  function createEmptyState(presetId = 'sample', capacityOverride) {
    const preset = PRESETS.find(p => p.id === presetId) || PRESETS[0];
    const cap = CAPACITY_OPTIONS.includes(capacityOverride) ? capacityOverride : preset.capacity;
    if (capacityOverride && capacityOverride !== preset.capacity) {
      return buildStateFromElements(preset.chunks.flat(), cap, preset.id);
    }
    return buildStateFromChunks(preset.chunks, cap, preset.id);
  }

  function cloneState(st) {
    const cap = CAPACITY_OPTIONS.includes(st?.capacity) ? st.capacity : DEFAULT_CAPACITY;
    const nodes = (st?.nodes || []).map(n => ({
      id: n.id,
      count: n.count,
      elements: n.elements.slice(0, cap).concat(new Array(Math.max(0, cap - n.elements.length)).fill(null))
    }));
    const size = nodes.reduce((acc, n) => acc + n.count, 0);
    return {
      presetId: st?.presetId || 'custom',
      capacity: cap,
      nodes,
      size,
      nextId: Number.isInteger(st?.nextId) ? st.nextId : nodes.reduce((m, n) => Math.max(m, n.id), 0) + 1
    };
  }

  function toElements(state) {
    const out = [];
    for (const n of state?.nodes || []) {
      for (let i = 0; i < n.count; i++) {
        out.push(n.elements[i]);
      }
    }
    return out;
  }

  function cellKey(nodeId, slot) {
    return `${nodeId}:${slot}`;
  }

  function emptyMeta(overrides = {}) {
    return {
      nodeRoles: {},
      cellRoles: {},
      structRoles: {},
      ptrRoles: {},
      nullFirst: false,
      nullLast: false,
      firstNodeId: null,
      lastNodeId: null,
      nodeOffsets: null,
      nodeNextTargets: null,
      uninitNextNodeIds: [],
      detourNextNodeIds: [],
      displaySize: undefined,
      // Explicit ArrayList-style reference animation layer:
      hideSlots: [],
      nullSlots: [],
      objBoxes: [],
      refArrows: [],
      crossObjIds: [],
      crossNodeIds: [],
      flashRefDots: [],
      flashCellKeys: [], // Explicit cell boxFlash ONLY for get / find match / current iterate element
      flashObjIds: [],
      // Strict 4-phase pointer replacement highlights:
      flashStructDots: [], // ['first' | 'last' | 'size']
      flashNodeNextDots: [], // [nodeId]
      flashCountNodeIds: [], // [nodeId]
      flashPtrIds: [], // ['previous' | 'current' | 'next' | 'newNode']
      crossPtrIds: [], // ['previous' | 'current' | 'next' | 'newNode']
      // Preserves exact horizontal positions of remaining nodes during Clear GC:
      fixedNodeSlots: null, // { [nodeId]: slotIdx }
      // Local pointers & relevant scalar counters (no j/src/dst!):
      auxPtrs: [], // [{ id, label, nodeId, anchorNodeId?, uninit?, role?, slotPos?: 'initPrev'|'initCur'|'node'|'prevSide'|'curSide'|'nextSide'|'lastInit' }]
      auxScalars: [], // [{ id, label, value, role?, flash?, cross? }]
      finder: null, // { found, index, target, flashField?, cross? }
      // Canonical vertical 2-field Iterator object (`current`, `index` = global index) that shifts right with its node:
      iterator: null, // { nodeId, uninit?, anchorNodeId, afterEnd?, index, role?, flashDot?, flashIndex?, cross? }
      hops: null,
      sequence: [],
      sequenceLabel: 'Iterator:',
      sequenceHighlightLast: false,
      sequenceTone: 'neutral',
      ...overrides
    };
  }

  function locateIndex(nodes, index) {
    let remaining = index;
    for (let ni = 0; ni < nodes.length; ni++) {
      const node = nodes[ni];
      if (remaining < node.count) {
        return { nodeIdx: ni, localIdx: remaining, hops: ni };
      }
      remaining -= node.count;
    }
    return null;
  }

  function locateInsertPosition(nodes, index) {
    if (nodes.length === 0) return { nodeIdx: -1, localIdx: 0, hops: 0 };
    let remaining = index;
    for (let ni = 0; ni < nodes.length; ni++) {
      const node = nodes[ni];
      if (remaining < node.count) {
        return { nodeIdx: ni, localIdx: remaining, hops: ni };
      }
      if (remaining === node.count && ni === nodes.length - 1) {
        return { nodeIdx: ni, localIdx: node.count, hops: ni };
      }
      remaining -= node.count;
    }
    const lastIdx = nodes.length - 1;
    return { nodeIdx: lastIdx, localIdx: nodes[lastIdx].count, hops: lastIdx };
  }

  function clonePtrs(ptrs, patchMap = {}) {
    return ptrs.map(p => (patchMap[p.id] ? { ...p, ...patchMap[p.id] } : { ...p }));
  }

  function createModel(initialState) {
    let state = cloneState(initialState || createEmptyState('sample'));
    let recorder = new core.TraceRecorder(null, null, '', 0, { empty: true });

    function resetTrace() {
      recorder = new core.TraceRecorder(null, null, '', 0, { empty: true });
    }

    function recalcSize() {
      state.size = state.nodes.reduce((acc, n) => acc + n.count, 0);
    }

    function pushStep(text, meta = {}, opts = {}) {
      recalcSize();
      recorder.step(cloneState(state), text, {
        meta: emptyMeta(meta),
        pause: opts.pause,
        speed: opts.speed
      });
    }

    function pushTransition(text = '', meta = {}, opts = {}) {
      recalcSize();
      recorder.transition(cloneState(state), text, {
        meta: emptyMeta(meta),
        keepStatus: opts.keepStatus !== undefined ? opts.keepStatus : true,
        speed: opts.speed
      });
    }

    function showCurrent(text = 'Ready.') {
      resetTrace();
      pushStep(text, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    /**
     * Strict 4-phase pointer assignment (exact match with LinkedList policy):
     * 1) Source / access highlighted GREEN
     * 2) Source stays GREEN + target dot flashes with red circleFlash
     * 3) Source stays GREEN, destination arrow updated and highlighted RED
     * 4) Smooth transition settling back to blue
     */
    function emitFourPhasePtr({
      beforeMeta,
      afterMeta,
      sourcePatch = {},
      targetFlash = {},
      afterRedPatch = {},
      phase1Text,
      phase2Text,
      phase3Text,
      settleText = ''
    }) {
      pushStep(phase1Text, { ...beforeMeta, ...sourcePatch });
      pushStep(phase2Text, { ...beforeMeta, ...sourcePatch, ...targetFlash });
      pushStep(phase3Text, { ...afterMeta, ...afterRedPatch });
      pushTransition(settleText || phase3Text, afterMeta, { speed: 0.9 });
    }

    /**
     * Show method-return frame where ALL local pointers (and optional scalars) get red ❌
     * indicating they leave the call stack, followed by a clean resting state.
     */
    function emitReturnFromStack(ptrs, scalars, text, extraMeta = {}) {
      if (ptrs.length > 0 || scalars.length > 0) {
        const crossedScalars = scalars.map(s => ({ ...s, cross: true }));
        pushStep(text, {
          ...extraMeta,
          auxPtrs: clonePtrs(ptrs),
          auxScalars: crossedScalars,
          crossPtrIds: ptrs.map(p => p.id)
        });
      }
      pushStep(extraMeta.finalText || text, {});
    }

    /**
     * Canonical LinkedList-style forward traversal:
     * - If `showPrev`: `previous` starts as `null` at `initPrev`, `current` starts uninitialized at `initCur` (ZERO overlap!).
     * - `list.first` initializes `current` via 4-phase assignment.
     * - Each hop:
     *   - If `showPrev`: `previous = current` (4-phase!)
     *   - `current = current.next` (4-phase!)
     *   - Boxes smoothly glide to align under their new targets!
     * - `current` ONLY moves forward!
     */
    function traverseToNode(targetNodeIdx, startIndex, opLabel, linkedEquivalent, opts = {}) {
      const showPrev = Boolean(opts.showPrev);
      const scalarsBase = opts.showRem === false ? [] : [{ id: 'rem', label: 'rem', value: startIndex, role: 'blue' }];
      const ptrs = [];
      let prevId = null;
      let curId = null;
      let rem = startIndex;

      if (state.nodes.length === 0) return { ptrs, rem, prevId, curId };

      const firstId = state.nodes[0].id;
      if (showPrev) {
        ptrs.push({ id: 'previous', label: 'previous', nodeId: null, role: 'blue', slotPos: 'initPrev' });
        ptrs.push({ id: 'current', label: 'current', nodeId: null, uninit: true, role: 'blue', slotPos: 'initCur' });
        pushStep(
          `${opLabel}: local variables previous = null and current starts uninitialized (rem = ${rem}).`,
          {
            auxPtrs: clonePtrs(ptrs),
            auxScalars: scalarsBase
          }
        );
      } else {
        // Without `previous`, place `current` immediately aligned on the right under Node #1 (no initial horizontal jump!)
        ptrs.push({ id: 'current', label: 'current', nodeId: null, anchorNodeId: firstId, uninit: true, role: 'blue', slotPos: 'curSide' });
        pushStep(
          `${opLabel}: local variable current starts uninitialized (rem = ${rem}).`,
          {
            auxPtrs: clonePtrs(ptrs),
            auxScalars: scalarsBase
          }
        );
      }

      // 4-phase: current = list.first (box stays anchored where it started!)
      const beforeInit = {
        auxPtrs: clonePtrs(ptrs),
        auxScalars: scalarsBase
      };
      const afterInitPtrs = clonePtrs(ptrs, {
        current: { nodeId: firstId, anchorNodeId: showPrev ? undefined : firstId, uninit: false, role: 'blue' }
      });
      emitFourPhasePtr({
        beforeMeta: beforeInit,
        afterMeta: { auxPtrs: afterInitPtrs, auxScalars: scalarsBase },
        sourcePatch: { structRoles: { first: 'NEW' } },
        targetFlash: { flashPtrIds: ['current'] },
        afterRedPatch: {
          structRoles: { first: 'NEW' },
          auxPtrs: clonePtrs(afterInitPtrs, { current: { role: 'red' } })
        },
        phase1Text: 'list.first is going to initialize current.',
        phase2Text: 'current is selected to be updated.',
        phase3Text: `current now references Node #${firstId} (rem = ${rem}).`
      });

      curId = firstId;
      ptrs.splice(0, ptrs.length, ...afterInitPtrs);

      // `current` is already aligned at its post-init X beside `previous` (when `showPrev`) or under Node #1 (when `!showPrev`).
      const alignedFirst = clonePtrs(ptrs, {
        current: { anchorNodeId: firstId, slotPos: 'curSide' }
      });
      ptrs.splice(0, ptrs.length, ...alignedFirst);

      // Advance forward node by node: FIRST interpolate arrow (keeping anchorNodeId at old node), THEN glide box!
      for (let ni = 0; ni < targetNodeIdx; ni++) {
        const curNode = state.nodes[ni];
        const nextNode = state.nodes[ni + 1];
        const nextRem = rem - curNode.count;
        const oldPrevAnchor = ptrs.find(p => p.id === 'previous')?.anchorNodeId ?? null;
        const oldCurAnchor = ptrs.find(p => p.id === 'current')?.anchorNodeId ?? curNode.id;

        if (showPrev) {
          // 4-phase: previous = current (arrow updates while `previous` box stays at oldPrevAnchor!)
          const prevBefore = {
            auxPtrs: clonePtrs(ptrs),
            auxScalars: [{ id: 'rem', label: 'rem', value: rem, role: 'blue' }]
          };
          const prevAfterPtrs = clonePtrs(ptrs, {
            previous: { nodeId: curNode.id, anchorNodeId: oldPrevAnchor, role: 'blue', slotPos: oldPrevAnchor != null ? 'prevSide' : 'initPrev' }
          });
          emitFourPhasePtr({
            beforeMeta: prevBefore,
            afterMeta: { auxPtrs: prevAfterPtrs, auxScalars: [{ id: 'rem', label: 'rem', value: rem, role: 'blue' }] },
            sourcePatch: { auxPtrs: clonePtrs(ptrs, { current: { role: 'green' } }) },
            targetFlash: { flashPtrIds: ['previous'] },
            afterRedPatch: {
              auxPtrs: clonePtrs(prevAfterPtrs, { current: { role: 'green' }, previous: { role: 'red' } })
            },
            phase1Text: 'current is going to be copied into previous.',
            phase2Text: 'previous is selected to be updated.',
            phase3Text: `previous now references Node #${curNode.id}.`
          });
          prevId = curNode.id;
          ptrs.splice(0, ptrs.length, ...prevAfterPtrs);
        }

        // Red circleFlash on `rem` before decrementing (when shown)
        if (opts.showRem !== false) {
          pushStep(`rem is selected to be updated (${rem} − ${curNode.count} = ${nextRem}).`, {
            auxPtrs: clonePtrs(ptrs),
            auxScalars: [{ id: 'rem', label: 'rem', value: rem, role: 'blue', flash: true }]
          });
        }

        // 4-phase: current = current.next (arrow updates while `current` box stays at oldCurAnchor!)
        const curBefore = {
          auxPtrs: clonePtrs(ptrs),
          auxScalars: opts.showRem === false ? [] : [{ id: 'rem', label: 'rem', value: rem, role: 'blue' }]
        };
        const curAfterPtrs = clonePtrs(ptrs, {
          current: { nodeId: nextNode.id, anchorNodeId: oldCurAnchor, role: 'blue' }
        });
        emitFourPhasePtr({
          beforeMeta: curBefore,
          afterMeta: {
            auxPtrs: curAfterPtrs,
            auxScalars: opts.showRem === false ? [] : [{ id: 'rem', label: 'rem', value: nextRem, role: 'blue' }]
          },
          sourcePatch: {
            auxPtrs: clonePtrs(ptrs, { current: { role: 'green' } }),
            ptrRoles: { [curNode.id]: 'NEW' }
          },
          targetFlash: { flashPtrIds: ['current'] },
          afterRedPatch: {
            ptrRoles: { [curNode.id]: 'NEW' },
            auxPtrs: clonePtrs(curAfterPtrs, { current: { role: 'red' } })
          },
          phase1Text: `current.next is going to advance current (rem = ${rem} − ${curNode.count} = ${nextRem}).`,
          phase2Text: 'current is selected to be updated.',
          phase3Text: `current now references Node #${nextNode.id} (hop ${ni + 1} vs ${linkedEquivalent} in LinkedList).`
        });

        rem = nextRem;
        curId = nextNode.id;
        ptrs.splice(0, ptrs.length, ...curAfterPtrs);

        // Step 2: AFTER arrow has interpolated, smoothly glide pointer box(es) to their new anchorNodeId!
        const nextAligned = clonePtrs(ptrs, {
          ...(showPrev ? { previous: { anchorNodeId: curNode.id, slotPos: 'prevSide' } } : {}),
          current: { anchorNodeId: nextNode.id, slotPos: 'curSide' }
        });
        pushTransition(
          `Aligned ${showPrev ? 'previous and current' : 'current'} beneath target node${showPrev ? 's' : ''}.`,
          {
            auxPtrs: nextAligned,
            auxScalars: opts.showRem === false ? [] : [{ id: 'rem', label: 'rem', value: rem, role: 'blue' }]
          },
          { speed: 0.72 }
        );
        ptrs.splice(0, ptrs.length, ...nextAligned);
      }

      const targetNode = state.nodes[targetNodeIdx];
      pushStep(
        `${opLabel}: reached Node #${targetNode.id}, local index = rem = ${rem} (hops: ${targetNodeIdx} vs ${linkedEquivalent} in LinkedList).`,
        {
          nodeRoles: { [targetNode.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(ptrs),
          auxScalars: opts.showRem === false ? [] : [{ id: 'rem', label: 'rem', value: rem, role: 'green' }],
          hops: { unrolled: targetNodeIdx, linked: linkedEquivalent, label: `Located Node #${targetNode.id}[${rem}]` }
        }
      );

      return {
        ptrs,
        rem,
        prevId,
        curId,
        scalars: opts.showRem === false ? [] : [{ id: 'rem', label: 'rem', value: rem, role: 'blue' }]
      };
    }

    /**
     * Animate shifting elements [fromSlot .. node.count - 1] RIGHT by 1 slot inside a node
     * using strict ArrayList-style reference steps (NO `j` counter clutter!).
     */
    function animateShiftRight(node, fromSlot, opLabel, hops, linkedHops, basePtrs = [], baseScalars = []) {
      const count = node.count;
      if (fromSlot >= count) return null;

      const sourceSlots = [];
      for (let k = fromSlot; k < count; k++) sourceSlots.push(k);
      const hideSlots = sourceSlots.map(k => cellKey(node.id, k));
      const objBoxes = sourceSlots.map(k => ({
        id: `obj:${node.id}:${k}`,
        anchorNodeId: node.id,
        anchorSlot: k,
        value: node.elements[k]
      }));

      const movedRefs = [];
      for (let k = count - 1; k >= fromSlot; k--) {
        const beforeMoved = [...movedRefs];
        const unchanged = [];
        for (let m = fromSlot; m <= k; m++) {
          unchanged.push({ fromNodeId: node.id, fromSlot: m, objId: `obj:${node.id}:${m}`, role: m === k ? 'green' : 'blue' });
        }
        const extraStillAtDest =
          k + 1 < count
            ? [{ fromNodeId: node.id, fromSlot: k + 1, objId: `obj:${node.id}:${k + 1}`, role: 'blue' }]
            : [];

        const destKey = cellKey(node.id, k + 1);

        pushStep(
          `${opLabel}: read reference current.elements[${k}] (${node.elements[k]}).`,
          {
            nodeRoles: { [node.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            hideSlots: [...hideSlots, destKey],
            objBoxes,
            refArrows: [...beforeMoved, ...extraStillAtDest, ...unchanged]
          }
        );

        pushStep(
          `${opLabel}: current.elements[${k + 1}] is selected to be updated.`,
          {
            nodeRoles: { [node.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            hideSlots: [...hideSlots, destKey],
            objBoxes,
            refArrows: [...beforeMoved, ...extraStillAtDest, ...unchanged],
            flashRefDots: [destKey]
          }
        );

        movedRefs.push({ fromNodeId: node.id, fromSlot: k + 1, objId: `obj:${node.id}:${k}`, role: 'red' });
        const settledAfter = unchanged.map(a => ({ ...a, role: 'blue' }));
        pushStep(
          `${opLabel}: current.elements[${k + 1}] now points to ${node.elements[k]} (same object as [${k}]).`,
          {
            nodeRoles: { [node.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            hideSlots: [...hideSlots, destKey],
            objBoxes,
            refArrows: [...beforeMoved, { fromNodeId: node.id, fromSlot: k + 1, objId: `obj:${node.id}:${k}`, role: 'red' }, ...settledAfter]
          }
        );

        movedRefs[movedRefs.length - 1] = { fromNodeId: node.id, fromSlot: k + 1, objId: `obj:${node.id}:${k}`, role: 'blue' };
      }

      return { hideSlots, objBoxes, movedRefs };
    }

    /**
     * Animate shifting elements [removeSlot + 1 .. node.count - 1] LEFT by 1 slot inside a node,
     * with red GC cross on removed object and nulling the tail duplicate (NO `j` counter clutter!).
     */
    function animateRemoveAndShiftLeft(node, removeSlot, removedVal, opLabel, hops, linkedHops, basePtrs = [], baseScalars = []) {
      const oldCount = node.count;
      const removeKey = cellKey(node.id, removeSlot);

      // Case A: removing the LAST occupied slot in this node
      if (removeSlot === oldCount - 1) {
        const delObj = {
          id: `gc:${node.id}:${removeSlot}`,
          anchorNodeId: node.id,
          anchorSlot: removeSlot,
          value: removedVal
        };

        pushStep(
          `${opLabel}: current.elements[${removeSlot}] is selected to be set to null.`,
          {
            nodeRoles: { [node.id]: 'DELETE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            flashRefDots: [removeKey]
          }
        );

        pushStep(
          `${opLabel}: current.elements[${removeSlot}] now stores null; value ${removedVal} is unreachable.`,
          {
            nodeRoles: { [node.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            hideSlots: [removeKey],
            nullSlots: [removeKey],
            objBoxes: [delObj],
            refArrows: []
          }
        );

        pushStep(
          `${opLabel}: unreachable object ${removedVal} may be reclaimed by Java GC.`,
          {
            nodeRoles: { [node.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            hideSlots: [removeKey],
            nullSlots: [removeKey],
            objBoxes: [delObj],
            crossObjIds: [delObj.id],
            refArrows: []
          }
        );

        pushStep(
          `Node #${node.id}.count and list.size are selected to be decremented.`,
          {
            nodeRoles: { [node.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            hideSlots: [removeKey],
            nullSlots: [removeKey],
            flashCountNodeIds: [node.id],
            flashStructDots: ['size']
          }
        );

        node.elements[removeSlot] = null;
        node.count -= 1;
        recalcSize();
        pushTransition(
          `Cleared Node #${node.id}[${removeSlot}] and decremented count to ${node.count}/${state.capacity}.`,
          {
            nodeRoles: { [node.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            structRoles: { size: 'DELETE' }
          }
        );
        return;
      }

      // Case B: interior removal (matches ArrayList.deleteAt: shift refs -> GC unreachable -> slide remaining left -> null tail -> decrement size)
      const slots = [];
      for (let k = removeSlot; k < oldCount; k++) slots.push(k);
      const hideSlots = slots.map(k => cellKey(node.id, k));
      const objBoxes = slots.map(k => ({
        id: `obj:${node.id}:${k}`,
        anchorNodeId: node.id,
        anchorSlot: k,
        value: node.elements[k]
      }));
      const delObjId = `obj:${node.id}:${removeSlot}`;

      const movedRefs = [];
      for (let k = removeSlot + 1; k < oldCount; k++) {
        const beforeMoved = [...movedRefs];
        const unchanged = [];
        for (let m = k; m < oldCount; m++) {
          unchanged.push({
            fromNodeId: node.id,
            fromSlot: m,
            objId: `obj:${node.id}:${m}`,
            role: m === k ? 'green' : 'blue'
          });
        }
        const stillOldTarget =
          k === removeSlot + 1
            ? [{ fromNodeId: node.id, fromSlot: removeSlot, objId: delObjId, role: 'blue' }]
            : [{ fromNodeId: node.id, fromSlot: k - 1, objId: `obj:${node.id}:${k - 1}`, role: 'blue' }];

        const destKey = cellKey(node.id, k - 1);

        pushStep(
          `${opLabel}: read reference current.elements[${k}] (${node.elements[k]}).`,
          {
            nodeRoles: { [node.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            hideSlots,
            objBoxes,
            refArrows: [...beforeMoved, ...stillOldTarget, ...unchanged]
          }
        );

        pushStep(
          `${opLabel}: current.elements[${k - 1}] is selected to be updated.`,
          {
            nodeRoles: { [node.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            hideSlots,
            objBoxes,
            refArrows: [...beforeMoved, ...stillOldTarget, ...unchanged],
            flashRefDots: [destKey]
          }
        );

        const settledRest = unchanged.map(a => ({ ...a, role: 'blue' }));
        pushStep(
          `${opLabel}: current.elements[${k - 1}] now points to ${node.elements[k]}.`,
          {
            nodeRoles: { [node.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            hideSlots,
            objBoxes,
            refArrows: [
              ...beforeMoved,
              { fromNodeId: node.id, fromSlot: k - 1, objId: `obj:${node.id}:${k}`, role: 'red' },
              ...settledRest
            ]
          }
        );

        movedRefs.push({ fromNodeId: node.id, fromSlot: k - 1, objId: `obj:${node.id}:${k}`, role: 'blue' });
      }

      const lastObjId = `obj:${node.id}:${oldCount - 1}`;
      const tailStillRef = { fromNodeId: node.id, fromSlot: oldCount - 1, objId: lastObjId, role: 'blue' };
      const afterGcBoxes = objBoxes.filter(b => b.id !== delObjId);

      // Step 2: GC the unreachable deleted object BEFORE sliding remaining elements left
      pushStep(
        `${opLabel}: unreachable object ${removedVal} may be reclaimed by Java GC.`,
        {
          nodeRoles: { [node.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          hideSlots,
          objBoxes,
          refArrows: [...movedRefs, tailStillRef],
          crossObjIds: [delObjId]
        }
      );

      // Step 3: Slide remaining value objects left on screen while trailing duplicate still points to the last object
      const glidedBoxes = slots
        .filter(k => k > removeSlot)
        .map(k => ({
          id: `obj:${node.id}:${k}`,
          anchorNodeId: node.id,
          anchorSlot: k - 1,
          value: node.elements[k]
        }));

      pushTransition(
        `${opLabel}: shifting remaining objects left in Node #${node.id}.`,
        {
          nodeRoles: { [node.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          hideSlots,
          objBoxes: glidedBoxes,
          refArrows: [...movedRefs, tailStillRef]
        },
        { speed: 0.7 }
      );

      // Step 4: Flash trailing slot dot and set it to null
      const tailKey = cellKey(node.id, oldCount - 1);
      pushStep(
        `${opLabel}: trailing reference current.elements[${oldCount - 1}] is selected to be set to null.`,
        {
          nodeRoles: { [node.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          hideSlots,
          objBoxes: glidedBoxes,
          refArrows: [...movedRefs, tailStillRef],
          flashRefDots: [tailKey]
        }
      );

      pushStep(
        `${opLabel}: current.elements[${oldCount - 1}] now stores null.`,
        {
          nodeRoles: { [node.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          hideSlots,
          nullSlots: [tailKey],
          objBoxes: glidedBoxes,
          refArrows: movedRefs
        }
      );

      pushStep(
        `${opLabel}: Node #${node.id}.count and list.size are selected to be decremented.`,
        {
          nodeRoles: { [node.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          hideSlots,
          nullSlots: [tailKey],
          objBoxes: glidedBoxes,
          refArrows: movedRefs,
          flashCountNodeIds: [node.id],
          flashStructDots: ['size']
        }
      );

      for (let s = removeSlot; s < oldCount - 1; s++) {
        node.elements[s] = node.elements[s + 1];
      }
      node.elements[oldCount - 1] = null;
      node.count -= 1;
      recalcSize();

      pushStep(
        `${opLabel}: Node #${node.id}.count = ${node.count}/${state.capacity}, list.size = ${state.size}.`,
        {
          nodeRoles: { [node.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          structRoles: { size: 'DELETE' }
        }
      );
    }

    /**
     * Animate transferring ONE element reference between two nodes,
     * showing cross-node aliasing, nulling source, and smoothly gliding the object across!
     */
    function animateMoveOneRefBetweenNodes(
      srcNode,
      srcSlot,
      srcLabel,
      dstNode,
      dstSlot,
      dstLabel,
      opLabel,
      basePtrs = [],
      baseScalars = [],
      opts = {}
    ) {
      const val = srcNode.elements[srcSlot];
      const srcKey = cellKey(srcNode.id, srcSlot);
      const dstKey = cellKey(dstNode.id, dstSlot);
      const objId = `xfer:${srcNode.id}:${srcSlot}->${dstNode.id}:${dstSlot}`;
      const srcObj = { id: objId, anchorNodeId: srcNode.id, anchorSlot: srcSlot, value: val };
      const dstObj = { id: objId, anchorNodeId: dstNode.id, anchorSlot: dstSlot, value: val };
      const sizePatch = opts.displaySize !== undefined ? { displaySize: opts.displaySize } : {};

      pushStep(
        `${opLabel}: read ${srcLabel}.elements[${srcSlot}] (${val}).`,
        {
          nodeRoles: { [srcNode.id]: 'ACTIVE', [dstNode.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          hideSlots: [srcKey, dstKey],
          nullSlots: [dstKey],
          objBoxes: [srcObj],
          refArrows: [{ fromNodeId: srcNode.id, fromSlot: srcSlot, objId, role: 'green' }],
          ...sizePatch
        }
      );

      pushStep(
        `${opLabel}: ${dstLabel}.elements[${dstSlot}] is selected to be updated.`,
        {
          nodeRoles: { [srcNode.id]: 'ACTIVE', [dstNode.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          hideSlots: [srcKey, dstKey],
          nullSlots: [dstKey],
          objBoxes: [srcObj],
          refArrows: [{ fromNodeId: srcNode.id, fromSlot: srcSlot, objId, role: 'green' }],
          flashRefDots: [dstKey],
          ...sizePatch
        }
      );

      pushStep(
        `${opLabel}: ${dstLabel}.elements[${dstSlot}] now references ${val} (same object as ${srcLabel}.elements[${srcSlot}]).`,
        {
          nodeRoles: { [srcNode.id]: 'ACTIVE', [dstNode.id]: 'NEW' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          hideSlots: [srcKey, dstKey],
          objBoxes: [srcObj],
          refArrows: [
            { fromNodeId: srcNode.id, fromSlot: srcSlot, objId, role: 'blue' },
            { fromNodeId: dstNode.id, fromSlot: dstSlot, objId, role: 'red' }
          ],
          ...sizePatch
        }
      );

      pushStep(
        `${opLabel}: ${srcLabel}.elements[${srcSlot}] is set to null.`,
        {
          nodeRoles: { [srcNode.id]: 'ACTIVE', [dstNode.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          hideSlots: [srcKey, dstKey],
          nullSlots: [srcKey],
          objBoxes: [srcObj],
          refArrows: [{ fromNodeId: dstNode.id, fromSlot: dstSlot, objId, role: 'blue' }],
          flashRefDots: [srcKey],
          ...sizePatch
        }
      );

      pushTransition(
        `${opLabel}: moving ${val} into ${dstLabel}.elements[${dstSlot}].`,
        {
          nodeRoles: { [srcNode.id]: 'ACTIVE', [dstNode.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          hideSlots: [srcKey, dstKey],
          nullSlots: [srcKey],
          objBoxes: [dstObj],
          refArrows: [{ fromNodeId: dstNode.id, fromSlot: dstSlot, objId, role: 'blue' }],
          ...sizePatch
        },
        { speed: 0.68 }
      );

      const newDstCount = Math.max(dstNode.count, dstSlot + 1);
      if (newDstCount !== dstNode.count) {
        pushStep(
          `${dstLabel}.count is selected to be incremented to ${newDstCount}.`,
          {
            nodeRoles: { [srcNode.id]: 'ACTIVE', [dstNode.id]: 'ACTIVE' },
            auxPtrs: clonePtrs(basePtrs),
            auxScalars: baseScalars,
            hideSlots: [srcKey, dstKey],
            nullSlots: [srcKey],
            objBoxes: [dstObj],
            refArrows: [{ fromNodeId: dstNode.id, fromSlot: dstSlot, objId, role: 'blue' }],
            flashCountNodeIds: [dstNode.id],
            ...sizePatch
          }
        );
      }

      dstNode.elements[dstSlot] = val;
      srcNode.elements[srcSlot] = null;
      dstNode.count = newDstCount;
      pushTransition(
        `Moved ${val} into ${dstLabel}.elements[${dstSlot}].`,
        {
          nodeRoles: { [srcNode.id]: 'ACTIVE', [dstNode.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(basePtrs),
          auxScalars: baseScalars,
          nullSlots: [srcKey],
          ...sizePatch
        },
        { speed: 1 }
      );
    }

    function insertAt(rawIndex, rawVal) {
      resetTrace();
      const val = normalizeValue(rawVal);
      if (val === null) {
        pushStep(`Enter an integer value in [${MIN_VALUE}..${MAX_VALUE}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (state.size >= MAX_ELEMENTS) {
        pushStep(`List is at visual maximum (${MAX_ELEMENTS} elements). Delete an element first.`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const idx = normalizeIndex(rawIndex, state.size);
      if (idx === null) {
        pushStep(`Enter an index in [0..${state.size}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }

      const cap = state.capacity;

      // Case 1: Empty list — spawn first node offset above (`dy: -78`), link `list.first` & `list.last`, move into place, then store element
      if (state.nodes.length === 0) {
        const newNode = { id: state.nextId++, elements: new Array(cap).fill(null), count: 0 };
        state.nodes.push(newNode);
        const ptrs = [{ id: 'newNode', label: 'newNode', nodeId: newNode.id, role: 'blue', slotPos: 'curSide' }];
        const spawnedOffset = { [newNode.id]: { dy: -78 } };

        pushTransition(
          `A new node object is allocated above the list; newNode references Node #${newNode.id} (capacity ${cap}).`,
          {
            nodeRoles: { [newNode.id]: 'NEW' },
            nodeOffsets: spawnedOffset,
            auxPtrs: clonePtrs(ptrs),
            nullFirst: true,
            nullLast: true,
            displaySize: 0
          },
          { speed: 0.72 }
        );

        // 4-phase: list.first = newNode (while newNode sits above)
        emitFourPhasePtr({
          beforeMeta: { auxPtrs: clonePtrs(ptrs), nodeOffsets: spawnedOffset, nullFirst: true, nullLast: true, displaySize: 0 },
          afterMeta: { auxPtrs: clonePtrs(ptrs), nodeOffsets: spawnedOffset, nullLast: true, displaySize: 0 },
          sourcePatch: { auxPtrs: clonePtrs(ptrs, { newNode: { role: 'green' } }) },
          targetFlash: { flashStructDots: ['first'] },
          afterRedPatch: { auxPtrs: clonePtrs(ptrs, { newNode: { role: 'green' } }), structRoles: { first: 'DELETE' } },
          phase1Text: 'newNode is going to be stored in list.first.',
          phase2Text: 'list.first is selected to be updated.',
          phase3Text: 'list.first now references newNode.'
        });

        // 4-phase: list.last = newNode (while newNode sits above)
        emitFourPhasePtr({
          beforeMeta: { auxPtrs: clonePtrs(ptrs), nodeOffsets: spawnedOffset, nullLast: true, displaySize: 0 },
          afterMeta: { auxPtrs: clonePtrs(ptrs), nodeOffsets: spawnedOffset, displaySize: 0 },
          sourcePatch: { auxPtrs: clonePtrs(ptrs, { newNode: { role: 'green' } }) },
          targetFlash: { flashStructDots: ['last'] },
          afterRedPatch: { auxPtrs: clonePtrs(ptrs, { newNode: { role: 'green' } }), structRoles: { last: 'DELETE' } },
          phase1Text: 'newNode is going to be stored in list.last.',
          phase2Text: 'list.last is selected to be updated.',
          phase3Text: 'list.last now references newNode.'
        });

        // Move `newNode` smoothly down into its final position
        pushTransition(
          `Node #${newNode.id} moves into its final list position.`,
          {
            nodeRoles: { [newNode.id]: 'NEW' },
            auxPtrs: clonePtrs(ptrs),
            displaySize: 0
          },
          { speed: 0.72 }
        );

        // Now appear value object in its final place and point arrow to it (ArrayList style)
        const newObj = { id: `new:${newNode.id}:0`, anchorNodeId: newNode.id, anchorSlot: 0, value: val, offsetY: 0 };
        const slotKey = cellKey(newNode.id, 0);
        pushTransition(
          `New value object ${val} appears at its target position.`,
          {
            nodeRoles: { [newNode.id]: 'NEW' },
            auxPtrs: clonePtrs(ptrs),
            displaySize: 0,
            hideSlots: [slotKey],
            nullSlots: [slotKey],
            objBoxes: [newObj]
          },
          { speed: 0.8 }
        );

        pushStep(`Selecting newNode.elements[0] to store reference to ${val}.`, {
          nodeRoles: { [newNode.id]: 'NEW' },
          auxPtrs: clonePtrs(ptrs),
          displaySize: 0,
          hideSlots: [slotKey],
          nullSlots: [slotKey],
          objBoxes: [newObj],
          flashRefDots: [slotKey]
        });

        pushStep(`newNode.elements[0] now references ${val}.`, {
          nodeRoles: { [newNode.id]: 'NEW' },
          auxPtrs: clonePtrs(ptrs),
          displaySize: 0,
          hideSlots: [slotKey],
          objBoxes: [newObj],
          refArrows: [{ fromNodeId: newNode.id, fromSlot: 0, objId: newObj.id, role: 'red' }]
        });

        pushTransition(
          `newNode.elements[0] reference settles.`,
          {
            nodeRoles: { [newNode.id]: 'NEW' },
            auxPtrs: clonePtrs(ptrs),
            displaySize: 0,
            hideSlots: [slotKey],
            objBoxes: [newObj],
            refArrows: [{ fromNodeId: newNode.id, fromSlot: 0, objId: newObj.id, role: 'blue' }]
          },
          { speed: 0.85 }
        );

        pushStep(`Node #${newNode.id}.count and list.size are selected to be incremented.`, {
          nodeRoles: { [newNode.id]: 'NEW' },
          auxPtrs: clonePtrs(ptrs),
          displaySize: 0,
          hideSlots: [slotKey],
          objBoxes: [newObj],
          refArrows: [{ fromNodeId: newNode.id, fromSlot: 0, objId: newObj.id, role: 'blue' }],
          flashCountNodeIds: [newNode.id],
          flashStructDots: ['size']
        });

        newNode.elements[0] = val;
        newNode.count = 1;
        recalcSize();
        pushStep(`list.size is incremented to 1.`, {
          nodeRoles: { [newNode.id]: 'NEW' },
          cellRoles: { [slotKey]: 'NEW' },
          auxPtrs: clonePtrs(ptrs),
          structRoles: { size: 'NEW' }
        });

        emitReturnFromStack(
          ptrs,
          [],
          'The method returns; local variable newNode leaves the call stack.',
          { finalText: `Inserted ${val} at index 0 (size = 1).` }
        );
        return recorder.toSnapshots();
      }

      // Append (idx === size) accesses the tail directly via `list.last`!
      if (idx === state.size) {
        return appendUsingLast(val);
      }

      const loc = locateInsertPosition(state.nodes, idx);
      const { nodeIdx, localIdx, hops } = loc;
      const linkedHops = idx;

      const { ptrs, scalars } = traverseToNode(nodeIdx, idx, `insert(${idx}, ${val})`, linkedHops);
      const targetNode = state.nodes[nodeIdx];
      return insertIntoNode(targetNode, nodeIdx, localIdx, val, idx, ptrs, scalars, hops, linkedHops, `insert(${idx}, ${val})`);
    }

    /**
     * Direct O(1)-amortized append using `list.last` (never traverses from `list.first`!).
     * `current` starts uninitialized already aligned on the right under the last node.
     */
    function appendUsingLast(val) {
      const lastIdx = state.nodes.length - 1;
      const lastNode = state.nodes[lastIdx];
      const ptrs = [
        { id: 'current', label: 'current', nodeId: null, anchorNodeId: lastNode.id, uninit: true, role: 'blue', slotPos: 'lastInit' }
      ];
      pushStep(`append(${val}): local variable current starts uninitialized.`, {
        auxPtrs: clonePtrs(ptrs)
      });

      const afterInit = clonePtrs(ptrs, {
        current: { nodeId: lastNode.id, anchorNodeId: lastNode.id, uninit: false, role: 'blue' }
      });
      emitFourPhasePtr({
        beforeMeta: { auxPtrs: clonePtrs(ptrs) },
        afterMeta: { auxPtrs: afterInit },
        sourcePatch: { structRoles: { last: 'NEW' } },
        targetFlash: { flashPtrIds: ['current'] },
        afterRedPatch: {
          structRoles: { last: 'NEW' },
          auxPtrs: clonePtrs(afterInit, { current: { role: 'red' } })
        },
        phase1Text: 'list.last is going to initialize current.',
        phase2Text: 'current is selected to be updated.',
        phase3Text: `current now references Node #${lastNode.id} (direct tail access via list.last).`
      });

      ptrs.splice(0, ptrs.length, ...afterInit);
      return insertIntoNode(lastNode, lastIdx, lastNode.count, val, state.size, ptrs, [], 0, 0, `append(${val})`);
    }

    function append(rawVal) {
      resetTrace();
      const val = normalizeValue(rawVal);
      if (val === null) {
        pushStep(`Enter an integer value in [${MIN_VALUE}..${MAX_VALUE}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (state.size >= MAX_ELEMENTS) {
        pushStep(`List is at visual maximum (${MAX_ELEMENTS} elements). Delete an element first.`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (state.nodes.length === 0) {
        return insertAt(0, rawVal);
      }
      return appendUsingLast(val);
    }

    function insertIntoNode(targetNode, nodeIdx, localIdx, val, idx, ptrs, scalars, hops, linkedHops, opLabel) {
      const cap = state.capacity;

      // Helper: ArrayList-style value insertion inside `destNode[destSlot]` (shift objects FIRST, then spawn new object in place and point arrow!)
      function emitArrayListStyleInsert(destNode, destSlot, destLabel, ptrsList, scalarsList, shiftData, extraMeta = {}) {
        const newObjId = `new:${destNode.id}:${destSlot}`;
        const newObj = {
          id: newObjId,
          anchorNodeId: destNode.id,
          anchorSlot: destSlot,
          value: val,
          offsetY: 0
        };
        const destKey = cellKey(destNode.id, destSlot);
        const afterNextTargets = extraMeta.nodeNextTargets || undefined;

        let flashHide = [destKey];
        let flashBoxes = [newObj];
        let flashRefs = [{ fromNodeId: destNode.id, fromSlot: destSlot, objId: newObjId, role: 'blue' }];

        if (shiftData) {
          const allHide = [...shiftData.hideSlots, cellKey(destNode.id, destNode.count)];
          const movedBoxes = shiftData.objBoxes.map(b => ({ ...b, anchorSlot: b.anchorSlot + 1 }));
          const dupPrevRef = { fromNodeId: destNode.id, fromSlot: destSlot, objId: `obj:${destNode.id}:${destSlot}`, role: 'blue' };
          const preInsertRefs = [...shiftData.movedRefs, dupPrevRef];

          // Step 1: Move shifted elements RIGHT on screen FIRST (opening the visual spot above destSlot)
          pushTransition(
            `${destLabel}: shifting existing elements one position right.`,
            {
              nodeRoles: { [destNode.id]: 'ACTIVE' },
              nodeNextTargets: afterNextTargets,
              auxPtrs: clonePtrs(ptrsList),
              auxScalars: scalarsList,
              hideSlots: allHide,
              objBoxes: movedBoxes,
              refArrows: preInsertRefs
            },
            { speed: 0.68 }
          );

          // Step 2: Make the new value object appear directly in its final spot (destSlot)
          const boxesWithNew = [...movedBoxes, newObj];
          pushTransition(
            `New object ${val} appears at ${destLabel}.elements[${destSlot}] target position.`,
            {
              nodeRoles: { [destNode.id]: 'ACTIVE' },
              nodeNextTargets: afterNextTargets,
              auxPtrs: clonePtrs(ptrsList),
              auxScalars: scalarsList,
              hideSlots: allHide,
              objBoxes: boxesWithNew,
              refArrows: preInsertRefs
            },
            { speed: 0.8 }
          );

          // Step 3: Flash destination reference dot and point arrow to newObj
          pushStep(`Selecting ${destLabel}.elements[${destSlot}] to reference ${val}.`, {
            nodeRoles: { [destNode.id]: 'ACTIVE' },
            nodeNextTargets: afterNextTargets,
            auxPtrs: clonePtrs(ptrsList),
            auxScalars: scalarsList,
            hideSlots: allHide,
            objBoxes: boxesWithNew,
            refArrows: preInsertRefs,
            flashRefDots: [destKey]
          });

          const settledRefs = [
            ...shiftData.movedRefs.map(a => ({ ...a, role: 'blue' })),
            { fromNodeId: destNode.id, fromSlot: destSlot, objId: newObjId, role: 'blue' }
          ];
          pushStep(`${destLabel}.elements[${destSlot}] now references ${val}.`, {
            nodeRoles: { [destNode.id]: 'NEW' },
            nodeNextTargets: afterNextTargets,
            auxPtrs: clonePtrs(ptrsList),
            auxScalars: scalarsList,
            hideSlots: allHide,
            objBoxes: boxesWithNew,
            refArrows: [
              ...shiftData.movedRefs,
              { fromNodeId: destNode.id, fromSlot: destSlot, objId: newObjId, role: 'red' }
            ]
          });

          pushTransition(
            `${destLabel}.elements[${destSlot}] reference settles.`,
            {
              nodeRoles: { [destNode.id]: 'NEW' },
              nodeNextTargets: afterNextTargets,
              auxPtrs: clonePtrs(ptrsList),
              auxScalars: scalarsList,
              hideSlots: allHide,
              objBoxes: boxesWithNew,
              refArrows: settledRefs
            },
            { speed: 0.85 }
          );

          flashHide = allHide;
          flashBoxes = boxesWithNew;
          flashRefs = settledRefs;
        } else {
          // Appending at end of chunk: newObj appears in place, dot flashes, arrow points to it
          pushTransition(
            `New object ${val} appears at ${destLabel}.elements[${destSlot}] target position.`,
            {
              nodeRoles: { [destNode.id]: 'NEW' },
              nodeNextTargets: afterNextTargets,
              auxPtrs: clonePtrs(ptrsList),
              auxScalars: scalarsList,
              hideSlots: [destKey],
              nullSlots: [destKey],
              objBoxes: [newObj]
            },
            { speed: 0.8 }
          );

          pushStep(`${destLabel}.elements[${destSlot}] is selected to reference new object ${val}.`, {
            nodeRoles: { [destNode.id]: 'NEW' },
            nodeNextTargets: afterNextTargets,
            auxPtrs: clonePtrs(ptrsList),
            auxScalars: scalarsList,
            hideSlots: [destKey],
            nullSlots: [destKey],
            objBoxes: [newObj],
            flashRefDots: [destKey]
          });

          pushStep(`${destLabel}.elements[${destSlot}] now references ${val}.`, {
            nodeRoles: { [destNode.id]: 'NEW' },
            nodeNextTargets: afterNextTargets,
            auxPtrs: clonePtrs(ptrsList),
            auxScalars: scalarsList,
            hideSlots: [destKey],
            objBoxes: [newObj],
            refArrows: [{ fromNodeId: destNode.id, fromSlot: destSlot, objId: newObjId, role: 'red' }]
          });

          pushTransition(
            `${destLabel}.elements[${destSlot}] reference settles.`,
            {
              nodeRoles: { [destNode.id]: 'NEW' },
              nodeNextTargets: afterNextTargets,
              auxPtrs: clonePtrs(ptrsList),
              auxScalars: scalarsList,
              hideSlots: [destKey],
              objBoxes: [newObj],
              refArrows: flashRefs
            },
            { speed: 0.85 }
          );
        }

        return { destKey, flashHide, flashBoxes, flashRefs };
      }

      // Case 2: Target node has free slot
      if (targetNode.count < cap) {
        const shiftData = animateShiftRight(targetNode, localIdx, `insert(${idx}, ${val})`, hops, linkedHops, ptrs, scalars);
        const { destKey, flashHide, flashBoxes, flashRefs } = emitArrayListStyleInsert(
          targetNode,
          localIdx,
          'current',
          ptrs,
          scalars,
          shiftData
        );

        pushStep(`Node #${targetNode.id}.count and list.size are selected to be incremented.`, {
          nodeRoles: { [targetNode.id]: 'NEW' },
          auxPtrs: clonePtrs(ptrs),
          auxScalars: scalars,
          hideSlots: flashHide,
          objBoxes: flashBoxes,
          refArrows: flashRefs,
          flashCountNodeIds: [targetNode.id],
          flashStructDots: ['size']
        });

        for (let s = targetNode.count; s > localIdx; s--) {
          targetNode.elements[s] = targetNode.elements[s - 1];
        }
        targetNode.elements[localIdx] = val;
        targetNode.count += 1;
        recalcSize();

        pushStep(
          `list.size incremented to ${state.size} (Node #${targetNode.id}.count = ${targetNode.count}/${cap}).`,
          {
            nodeRoles: { [targetNode.id]: 'NEW' },
            cellRoles: { [destKey]: 'NEW' },
            auxPtrs: clonePtrs(ptrs),
            auxScalars: scalars,
            structRoles: { size: 'NEW' }
          }
        );
        emitReturnFromStack(
          ptrs,
          scalars,
          `The method returns; current${scalars.length ? ' and rem' : ''} leave the call stack.`,
          { finalText: `Inserted ${val} at index ${idx} (size = ${state.size}).` }
        );
        return recorder.toSnapshots();
      }

      // Case 3: Target node is FULL -> LinkedList-style creation:
      // 1) Open horizontal gap (if !wasLast)
      // 2) Allocate newNode offset above (`dy: -120`) with uninitialized next
      // 3) Set newNode.next = current.next, then current.next = newNode (4-phase)
      // 4) Move newNode down into its final gap position (and update list.last if wasLast)
      // 5) Move upper half [mid .. cap-1] one by one from current -> newNode, then ArrayList-style insert `val`!
      const mid = Math.ceil(cap / 2);
      const oldNextNode = state.nodes[nodeIdx + 1] || null;
      const oldNextId = oldNextNode ? oldNextNode.id : null;
      const wasLast = !oldNextNode;
      const openFixedSlots = {};
      state.nodes.forEach((n, ni) => {
        openFixedSlots[n.id] = ni <= nodeIdx ? ni : ni + 1;
      });

      const baseSplitPtrs = clonePtrs(ptrs, { current: { anchorNodeId: targetNode.id, slotPos: 'curSide' } });
      if (!wasLast) {
        pushTransition(
          `Node #${targetNode.id} is FULL (${cap}/${cap})! Moving following nodes right to open a gap.`,
          {
            nodeRoles: { [targetNode.id]: 'SPLIT' },
            fixedNodeSlots: openFixedSlots,
            auxPtrs: baseSplitPtrs,
            auxScalars: scalars
          },
          { speed: 0.68 }
        );
      }

      const newNode = { id: state.nextId++, elements: new Array(cap).fill(null), count: 0 };
      state.nodes.splice(nodeIdx + 1, 0, newNode);

      const splitPtrs = [
        ...baseSplitPtrs,
        { id: 'newNode', label: 'newNode', nodeId: newNode.id, anchorNodeId: newNode.id, role: 'blue', slotPos: 'nextSide' }
      ];
      const spawnOffsets = { [newNode.id]: { dy: -78 } };
      const preLinkTargets = { [targetNode.id]: oldNextId };
      const postNewNextTargets = { [targetNode.id]: oldNextId, [newNode.id]: oldNextId };
      const postCurNextTargets = { [targetNode.id]: newNode.id, [newNode.id]: oldNextId };
      const splitLastFix = wasLast ? { lastNodeId: targetNode.id } : {};

      pushTransition(
        `Allocated Node #${newNode.id} above the gap; newNode references it.`,
        {
          nodeRoles: { [targetNode.id]: 'SPLIT', [newNode.id]: 'NEW' },
          nodeOffsets: spawnOffsets,
          uninitNextNodeIds: [newNode.id],
          nodeNextTargets: preLinkTargets,
          ...splitLastFix,
          auxPtrs: clonePtrs(splitPtrs),
          auxScalars: scalars,
          hops: { unrolled: hops, linked: linkedHops, label: `Split: Node #${targetNode.id} → Node #${newNode.id}` }
        },
        { speed: 0.66 }
      );

      // 4-phase: newNode.next = current.next
      emitFourPhasePtr({
        beforeMeta: {
          nodeOffsets: spawnOffsets,
          uninitNextNodeIds: [newNode.id],
          nodeNextTargets: preLinkTargets,
          ...splitLastFix,
          auxPtrs: clonePtrs(splitPtrs),
          auxScalars: scalars
        },
        afterMeta: {
          nodeOffsets: spawnOffsets,
          nodeNextTargets: postNewNextTargets,
          ...splitLastFix,
          auxPtrs: clonePtrs(splitPtrs),
          auxScalars: scalars
        },
        sourcePatch: {
          auxPtrs: clonePtrs(splitPtrs, { current: { role: 'green' } }),
          ...(oldNextId != null ? { ptrRoles: { [targetNode.id]: 'NEW' } } : {})
        },
        targetFlash: { flashNodeNextDots: [newNode.id] },
        afterRedPatch: {
          ptrRoles: { [newNode.id]: 'DELETE' },
          auxPtrs: clonePtrs(splitPtrs, { current: { role: 'green' } })
        },
        phase1Text: oldNextId != null ? 'current.next is going to initialize newNode.next.' : 'current.next (null) is going to initialize newNode.next.',
        phase2Text: 'newNode.next is selected to be updated.',
        phase3Text: oldNextId != null ? `newNode.next now references Node #${oldNextId}.` : 'newNode.next now stores null.'
      });

      // 4-phase: current.next = newNode
      emitFourPhasePtr({
        beforeMeta: {
          nodeOffsets: spawnOffsets,
          nodeNextTargets: postNewNextTargets,
          ...splitLastFix,
          auxPtrs: clonePtrs(splitPtrs),
          auxScalars: scalars
        },
        afterMeta: {
          nodeOffsets: spawnOffsets,
          nodeNextTargets: postCurNextTargets,
          ...splitLastFix,
          auxPtrs: clonePtrs(splitPtrs),
          auxScalars: scalars
        },
        sourcePatch: { auxPtrs: clonePtrs(splitPtrs, { newNode: { role: 'green' } }) },
        targetFlash: { flashNodeNextDots: [targetNode.id] },
        afterRedPatch: {
          auxPtrs: clonePtrs(splitPtrs, { newNode: { role: 'green' } }),
          ptrRoles: { [targetNode.id]: 'DELETE' }
        },
        phase1Text: 'newNode is going to be stored in current.next.',
        phase2Text: 'current.next is selected to be updated.',
        phase3Text: 'current.next now references newNode.'
      });

      // Move `newNode` smoothly into its final in-line slot
      pushTransition(
        `Node #${newNode.id} moves into its final position in the list.`,
        {
          nodeRoles: { [targetNode.id]: 'SPLIT', [newNode.id]: 'NEW' },
          ...splitLastFix,
          auxPtrs: clonePtrs(splitPtrs),
          auxScalars: scalars
        },
        { speed: 0.68 }
      );

      if (wasLast) {
        emitFourPhasePtr({
          beforeMeta: { auxPtrs: clonePtrs(splitPtrs), auxScalars: scalars, lastNodeId: targetNode.id },
          afterMeta: { auxPtrs: clonePtrs(splitPtrs), auxScalars: scalars, lastNodeId: newNode.id },
          sourcePatch: { auxPtrs: clonePtrs(splitPtrs, { newNode: { role: 'green' } }) },
          targetFlash: { flashStructDots: ['last'] },
          afterRedPatch: {
            auxPtrs: clonePtrs(splitPtrs, { newNode: { role: 'green' } }),
            structRoles: { last: 'DELETE' }
          },
          phase1Text: 'newNode is going to be stored in list.last.',
          phase2Text: 'list.last is selected to be updated.',
          phase3Text: 'list.last now references newNode.'
        });
      }

      // Move elements [mid .. cap - 1] one by one from `current` -> `newNode`
      const origSizeBeforeSplit = state.size;
      for (let s = mid; s < cap; s++) {
        animateMoveOneRefBetweenNodes(
          targetNode,
          s,
          'current',
          newNode,
          s - mid,
          'newNode',
          `split(#${targetNode.id} → #${newNode.id})`,
          splitPtrs,
          scalars,
          { displaySize: origSizeBeforeSplit }
        );
      }
      if (targetNode.count !== mid) {
        pushStep(`Node #${targetNode.id}.count is selected to be updated to ${mid}.`, {
          nodeRoles: { [targetNode.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(splitPtrs),
          auxScalars: scalars,
          flashCountNodeIds: [targetNode.id],
          displaySize: origSizeBeforeSplit
        });
      }
      targetNode.count = mid;
      newNode.count = cap - mid;
      recalcSize();

      const destIsNew = localIdx > mid;
      const destNode = destIsNew ? newNode : targetNode;
      const destLabel = destIsNew ? 'newNode' : 'current';
      const destSlot = destIsNew ? localIdx - mid : localIdx;

      const shiftData = animateShiftRight(destNode, destSlot, `insert(${idx}, ${val})`, hops, linkedHops, splitPtrs, scalars);
      const { destKey, flashHide, flashBoxes, flashRefs } = emitArrayListStyleInsert(
        destNode,
        destSlot,
        destLabel,
        splitPtrs,
        scalars,
        shiftData
      );

      pushStep(`Node #${destNode.id}.count and list.size are selected to be incremented.`, {
        nodeRoles: { [destNode.id]: 'NEW' },
        auxPtrs: clonePtrs(splitPtrs),
        auxScalars: scalars,
        hideSlots: flashHide,
        objBoxes: flashBoxes,
        refArrows: flashRefs,
        flashCountNodeIds: [destNode.id],
        flashStructDots: ['size']
      });

      for (let s = destNode.count; s > destSlot; s--) {
        destNode.elements[s] = destNode.elements[s - 1];
      }
      destNode.elements[destSlot] = val;
      destNode.count += 1;
      recalcSize();

      pushStep(
        `list.size incremented to ${state.size} (#${targetNode.id}: ${targetNode.count}/${cap}, #${newNode.id}: ${newNode.count}/${cap}).`,
        {
          nodeRoles: { [destNode.id]: 'NEW' },
          cellRoles: { [destKey]: 'NEW' },
          auxPtrs: clonePtrs(splitPtrs),
          auxScalars: scalars,
          structRoles: { size: 'NEW' }
        }
      );

      emitReturnFromStack(
        splitPtrs,
        scalars,
        `The method returns; current, newNode${scalars.length ? ', and rem' : ''} leave the call stack.`,
        { finalText: `Inserted ${val} at index ${idx} (size = ${state.size}, nodes = ${state.nodes.length}).` }
      );
      return recorder.toSnapshots();
    }

    function setAt(rawIndex, rawVal) {
      resetTrace();
      if (state.size === 0) {
        pushStep('Cannot set: list is empty.', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const idx = normalizeIndex(rawIndex, state.size - 1);
      if (idx === null) {
        pushStep(`Enter an index in [0..${state.size - 1}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const val = normalizeValue(rawVal);
      if (val === null) {
        pushStep(`Enter an integer value in [${MIN_VALUE}..${MAX_VALUE}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }

      const loc = locateIndex(state.nodes, idx);
      const { nodeIdx, localIdx } = loc;
      const { ptrs, scalars } = traverseToNode(nodeIdx, idx, `set(${idx}, ${val})`, idx);

      const node = state.nodes[nodeIdx];
      const oldVal = node.elements[localIdx];
      const slotKey = cellKey(node.id, localIdx);
      const oldObj = { id: `old:${node.id}:${localIdx}`, anchorNodeId: node.id, anchorSlot: localIdx, value: oldVal };
      const newObj = { id: `new:${node.id}:${localIdx}`, anchorNodeId: node.id, anchorSlot: localIdx, value: val, offsetY: 68 };

      pushStep(`set(${idx}, ${val}): allocating new object ${val} to replace ${oldVal}.`, {
        nodeRoles: { [node.id]: 'ACTIVE' },
        auxPtrs: clonePtrs(ptrs),
        auxScalars: scalars,
        hideSlots: [slotKey],
        objBoxes: [oldObj, newObj],
        refArrows: [{ fromNodeId: node.id, fromSlot: localIdx, objId: oldObj.id, role: 'blue' }],
        flashRefDots: [slotKey]
      });

      pushStep(`set(${idx}, ${val}): current.elements[${localIdx}] now references ${val}.`, {
        nodeRoles: { [node.id]: 'ACTIVE' },
        auxPtrs: clonePtrs(ptrs),
        auxScalars: scalars,
        hideSlots: [slotKey],
        objBoxes: [oldObj, newObj],
        refArrows: [{ fromNodeId: node.id, fromSlot: localIdx, objId: newObj.id, role: 'red' }]
      });

      pushStep(`set(${idx}, ${val}): old object ${oldVal} is unreachable; Java GC may reclaim it later.`, {
        nodeRoles: { [node.id]: 'ACTIVE' },
        auxPtrs: clonePtrs(ptrs),
        auxScalars: scalars,
        hideSlots: [slotKey],
        objBoxes: [oldObj, newObj],
        refArrows: [{ fromNodeId: node.id, fromSlot: localIdx, objId: newObj.id, role: 'blue' }],
        crossObjIds: [oldObj.id]
      });

      pushTransition(
        `set(${idx}, ${val}): placing ${val} in current.elements[${localIdx}].`,
        {
          nodeRoles: { [node.id]: 'ACTIVE' },
          auxPtrs: clonePtrs(ptrs),
          auxScalars: scalars,
          hideSlots: [slotKey],
          objBoxes: [{ ...newObj, offsetY: 0 }],
          refArrows: [{ fromNodeId: node.id, fromSlot: localIdx, objId: newObj.id, role: 'blue' }]
        },
        { speed: 0.7 }
      );

      node.elements[localIdx] = val;
      emitReturnFromStack(
        ptrs,
        scalars,
        'The method returns; current and rem leave the call stack.',
        { finalText: `set(${idx}, ${val}) complete (replaced ${oldVal}).` }
      );
      return recorder.toSnapshots();
    }

    function removeAt(rawIndex) {
      resetTrace();
      if (state.size === 0) {
        pushStep('Cannot delete: list is empty.', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const idx = normalizeIndex(rawIndex, state.size - 1);
      if (idx === null) {
        pushStep(`Enter an index in [0..${state.size - 1}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }

      const cap = state.capacity;
      const minFill = minFillFor(cap);
      const loc = locateIndex(state.nodes, idx);
      const { nodeIdx, localIdx, hops } = loc;
      const linkedHops = idx;

      const { ptrs, scalars } = traverseToNode(nodeIdx, idx, `delete(${idx})`, linkedHops, { showPrev: true });
      const node = state.nodes[nodeIdx];
      const removedVal = node.elements[localIdx];

      animateRemoveAndShiftLeft(node, localIdx, removedVal, `delete(${idx})`, hops, linkedHops, ptrs, scalars);

      // Sole node became empty -> unlink first/last, return local vars with ❌, then GC node
      if (node.count === 0 && state.nodes.length === 1) {
        emitFourPhasePtr({
          beforeMeta: { auxPtrs: clonePtrs(ptrs), auxScalars: scalars },
          afterMeta: { auxPtrs: clonePtrs(ptrs), auxScalars: scalars, nullFirst: true },
          targetFlash: { flashStructDots: ['first'] },
          afterRedPatch: { structRoles: { first: 'DELETE' } },
          phase1Text: 'null is going to be stored in list.first.',
          phase2Text: 'list.first is selected to be updated.',
          phase3Text: 'list.first now stores null.'
        });
        emitFourPhasePtr({
          beforeMeta: { auxPtrs: clonePtrs(ptrs), auxScalars: scalars, nullFirst: true },
          afterMeta: { auxPtrs: clonePtrs(ptrs), auxScalars: scalars, nullFirst: true, nullLast: true },
          targetFlash: { flashStructDots: ['last'] },
          afterRedPatch: { structRoles: { last: 'DELETE' } },
          phase1Text: 'null is going to be stored in list.last.',
          phase2Text: 'list.last is selected to be updated.',
          phase3Text: 'list.last now stores null.'
        });
        pushStep('The method returns; previous, current, and rem leave the call stack.', {
          auxPtrs: clonePtrs(ptrs),
          auxScalars: scalars.map(s => ({ ...s, cross: true })),
          crossPtrIds: ptrs.map(p => p.id),
          nullFirst: true,
          nullLast: true
        });
        pushStep(`Node #${node.id} is unreachable from the list; Java GC may reclaim it later.`, {
          crossNodeIds: [node.id],
          nullFirst: true,
          nullLast: true
        });
        state.nodes.splice(0, 1);
        recalcSize();
        pushTransition(`Deleted ${removedVal} at index ${idx}. List is now empty.`, {}, { speed: 0.72 });
        pushStep(`Deleted ${removedVal} at index ${idx}. List is now empty.`, {});
        return recorder.toSnapshots();
      }

      // Track active local pointers for stack-exit ❌
      let livePtrs = clonePtrs(ptrs);

      // Check half-full invariant when multiple nodes exist
      if (node.count < minFill && state.nodes.length > 1) {
        const hasNext = nodeIdx + 1 < state.nodes.length;
        const neighborIdx = hasNext ? nodeIdx + 1 : nodeIdx - 1;
        const neighbor = state.nodes[neighborIdx];

        if (hasNext) {
          // Introduce `next` pointer anchored directly under node after `current` (monotonic forward!)
          const nextPtr = { id: 'next', label: 'next', nodeId: neighbor.id, anchorNodeId: neighbor.id, role: 'blue', slotPos: 'nextSide' };
          const withNext = [...clonePtrs(livePtrs), nextPtr];
          emitFourPhasePtr({
            beforeMeta: { auxPtrs: clonePtrs(withNext, { next: { nodeId: null, uninit: true } }), auxScalars: scalars },
            afterMeta: { auxPtrs: withNext, auxScalars: scalars },
            sourcePatch: {
              auxPtrs: clonePtrs(withNext, { current: { role: 'green' }, next: { nodeId: null, uninit: true } }),
              ptrRoles: { [node.id]: 'NEW' }
            },
            targetFlash: { flashPtrIds: ['next'] },
            afterRedPatch: {
              ptrRoles: { [node.id]: 'NEW' },
              auxPtrs: clonePtrs(withNext, { current: { role: 'green' }, next: { role: 'red' } })
            },
            phase1Text: 'current.next is going to initialize next.',
            phase2Text: 'next is selected to be updated.',
            phase3Text: `next now references Node #${neighbor.id}.`
          });
          livePtrs = withNext;
        }
        // If !hasNext: `previous` ALREADY points to neighbor, `current` ALREADY points to node — NO backwards pointer movement!

        const srcNode = neighbor;
        const srcLabel = hasNext ? 'next' : 'previous';
        const dstNode = node;
        const dstLabel = 'current';

        if (neighbor.count > minFill) {
          const origSizeBeforeBorrow = state.size;
          if (hasNext) {
            const movedVal = srcNode.elements[0];
            animateMoveOneRefBetweenNodes(
              srcNode,
              0,
              srcLabel,
              dstNode,
              dstNode.count,
              dstLabel,
              `borrow(${movedVal})`,
              livePtrs,
              scalars,
              { displaySize: origSizeBeforeBorrow }
            );
            // Compact `next` left by 1 using ArrayList-style reference updates -> slide left -> null tail
            const oldSrcCount = srcNode.count;
            const compactHideSlots = [];
            for (let k = 0; k < oldSrcCount; k++) compactHideSlots.push(cellKey(srcNode.id, k));
            const compactBoxes = [];
            for (let k = 1; k < oldSrcCount; k++) {
              compactBoxes.push({
                id: `bshift:${srcNode.id}:${k}`,
                anchorNodeId: srcNode.id,
                anchorSlot: k,
                value: srcNode.elements[k]
              });
            }

            const movedCompactRefs = [];
            for (let k = 1; k < oldSrcCount; k++) {
              const beforeMoved = [...movedCompactRefs];
              const unchanged = [];
              for (let m = k; m < oldSrcCount; m++) {
                unchanged.push({
                  fromNodeId: srcNode.id,
                  fromSlot: m,
                  objId: `bshift:${srcNode.id}:${m}`,
                  role: m === k ? 'green' : 'blue'
                });
              }
              const extraNullZero = k === 1 ? [cellKey(srcNode.id, 0)] : [];
              const prevTargetStill =
                k > 1 ? [{ fromNodeId: srcNode.id, fromSlot: k - 1, objId: `bshift:${srcNode.id}:${k - 1}`, role: 'blue' }] : [];
              const destKey = cellKey(srcNode.id, k - 1);

              pushStep(`Compacting ${srcLabel}: read ${srcLabel}.elements[${k}] (${srcNode.elements[k]}).`, {
                nodeRoles: { [srcNode.id]: 'ACTIVE' },
                auxPtrs: clonePtrs(livePtrs),
                auxScalars: scalars,
                hideSlots: compactHideSlots,
                nullSlots: extraNullZero,
                objBoxes: compactBoxes,
                refArrows: [...beforeMoved, ...prevTargetStill, ...unchanged],
                displaySize: origSizeBeforeBorrow
              });

              pushStep(`Compacting ${srcLabel}: ${srcLabel}.elements[${k - 1}] is selected to be updated.`, {
                nodeRoles: { [srcNode.id]: 'ACTIVE' },
                auxPtrs: clonePtrs(livePtrs),
                auxScalars: scalars,
                hideSlots: compactHideSlots,
                nullSlots: extraNullZero,
                objBoxes: compactBoxes,
                refArrows: [...beforeMoved, ...prevTargetStill, ...unchanged],
                flashRefDots: [destKey],
                displaySize: origSizeBeforeBorrow
              });

              const settledRest = unchanged.map(a => ({ ...a, role: 'blue' }));
              pushStep(`Compacting ${srcLabel}: ${srcLabel}.elements[${k - 1}] now points to ${srcNode.elements[k]}.`, {
                nodeRoles: { [srcNode.id]: 'ACTIVE' },
                auxPtrs: clonePtrs(livePtrs),
                auxScalars: scalars,
                hideSlots: compactHideSlots,
                objBoxes: compactBoxes,
                refArrows: [
                  ...beforeMoved,
                  { fromNodeId: srcNode.id, fromSlot: k - 1, objId: `bshift:${srcNode.id}:${k}`, role: 'red' },
                  ...settledRest
                ],
                displaySize: origSizeBeforeBorrow
              });

              movedCompactRefs.push({ fromNodeId: srcNode.id, fromSlot: k - 1, objId: `bshift:${srcNode.id}:${k}`, role: 'blue' });
            }

            const tailCompactId = `bshift:${srcNode.id}:${oldSrcCount - 1}`;
            const tailCompactRef = { fromNodeId: srcNode.id, fromSlot: oldSrcCount - 1, objId: tailCompactId, role: 'blue' };
            const glidedCompactBoxes = compactBoxes.map(b => ({ ...b, anchorSlot: b.anchorSlot - 1 }));

            pushTransition(
              `Compacting ${srcLabel}: sliding remaining objects left in Node #${srcNode.id}.`,
              {
                nodeRoles: { [srcNode.id]: 'ACTIVE' },
                auxPtrs: clonePtrs(livePtrs),
                auxScalars: scalars,
                hideSlots: compactHideSlots,
                objBoxes: glidedCompactBoxes,
                refArrows: [...movedCompactRefs, tailCompactRef],
                displaySize: origSizeBeforeBorrow
              },
              { speed: 0.7 }
            );

            const compactTailKey = cellKey(srcNode.id, oldSrcCount - 1);
            pushStep(`Compacting ${srcLabel}: trailing reference ${srcLabel}.elements[${oldSrcCount - 1}] is selected to be set to null.`, {
              nodeRoles: { [srcNode.id]: 'ACTIVE' },
              auxPtrs: clonePtrs(livePtrs),
              auxScalars: scalars,
              hideSlots: compactHideSlots,
              objBoxes: glidedCompactBoxes,
              refArrows: [...movedCompactRefs, tailCompactRef],
              flashRefDots: [compactTailKey],
              displaySize: origSizeBeforeBorrow
            });

            pushStep(`Compacting ${srcLabel}: ${srcLabel}.elements[${oldSrcCount - 1}] now stores null.`, {
              nodeRoles: { [srcNode.id]: 'ACTIVE' },
              auxPtrs: clonePtrs(livePtrs),
              auxScalars: scalars,
              hideSlots: compactHideSlots,
              nullSlots: [compactTailKey],
              objBoxes: glidedCompactBoxes,
              refArrows: movedCompactRefs,
              displaySize: origSizeBeforeBorrow
            });

            pushStep(`${srcLabel}.count is selected to be decremented to ${oldSrcCount - 1}.`, {
              nodeRoles: { [srcNode.id]: 'ACTIVE' },
              auxPtrs: clonePtrs(livePtrs),
              auxScalars: scalars,
              hideSlots: compactHideSlots,
              nullSlots: [compactTailKey],
              objBoxes: glidedCompactBoxes,
              refArrows: movedCompactRefs,
              flashCountNodeIds: [srcNode.id],
              displaySize: origSizeBeforeBorrow
            });

            for (let s = 0; s < oldSrcCount - 1; s++) {
              srcNode.elements[s] = srcNode.elements[s + 1];
            }
            srcNode.elements[oldSrcCount - 1] = null;
            srcNode.count -= 1;
          } else {
            const bShift = animateShiftRight(dstNode, 0, 'borrow shift', hops, linkedHops, livePtrs, scalars);
            if (bShift) {
              const slidDstBoxes = bShift.objBoxes.map(b => ({ ...b, anchorSlot: b.anchorSlot + 1 }));
              const dupDstRef = { fromNodeId: dstNode.id, fromSlot: 0, objId: `obj:${dstNode.id}:0`, role: 'blue' };
              const allDstHide = [...bShift.hideSlots, cellKey(dstNode.id, dstNode.count)];
              pushTransition(
                'borrow shift: sliding existing objects right in current.',
                {
                  nodeRoles: { [dstNode.id]: 'ACTIVE' },
                  auxPtrs: clonePtrs(livePtrs),
                  auxScalars: scalars,
                  hideSlots: allDstHide,
                  objBoxes: slidDstBoxes,
                  refArrows: [...bShift.movedRefs, dupDstRef],
                  displaySize: origSizeBeforeBorrow
                },
                { speed: 0.7 }
              );
              const dstZeroKey = cellKey(dstNode.id, 0);
              pushStep('current.elements[0] is selected to be temporarily cleared.', {
                nodeRoles: { [dstNode.id]: 'ACTIVE' },
                auxPtrs: clonePtrs(livePtrs),
                auxScalars: scalars,
                hideSlots: allDstHide,
                objBoxes: slidDstBoxes,
                refArrows: [...bShift.movedRefs, dupDstRef],
                flashRefDots: [dstZeroKey],
                displaySize: origSizeBeforeBorrow
              });
              pushStep('current.count is selected to be incremented.', {
                nodeRoles: { [dstNode.id]: 'ACTIVE' },
                auxPtrs: clonePtrs(livePtrs),
                auxScalars: scalars,
                hideSlots: allDstHide,
                nullSlots: [dstZeroKey],
                objBoxes: slidDstBoxes,
                refArrows: bShift.movedRefs,
                flashCountNodeIds: [dstNode.id],
                displaySize: origSizeBeforeBorrow
              });
            } else {
              pushStep('current.count is selected to be incremented.', {
                nodeRoles: { [dstNode.id]: 'ACTIVE' },
                auxPtrs: clonePtrs(livePtrs),
                auxScalars: scalars,
                flashCountNodeIds: [dstNode.id],
                displaySize: origSizeBeforeBorrow
              });
            }
            for (let s = dstNode.count; s > 0; s--) {
              dstNode.elements[s] = dstNode.elements[s - 1];
            }
            dstNode.elements[0] = null;
            dstNode.count += 1;
            const prevLastSlot = srcNode.count - 1;
            const movedVal = srcNode.elements[prevLastSlot];
            animateMoveOneRefBetweenNodes(
              srcNode,
              prevLastSlot,
              srcLabel,
              dstNode,
              0,
              dstLabel,
              `borrow(${movedVal})`,
              livePtrs,
              scalars,
              { displaySize: origSizeBeforeBorrow }
            );
            pushStep(`${srcLabel}.count is selected to be decremented to ${srcNode.count - 1}.`, {
              nodeRoles: { [srcNode.id]: 'ACTIVE' },
              auxPtrs: clonePtrs(livePtrs),
              auxScalars: scalars,
              flashCountNodeIds: [srcNode.id],
              displaySize: origSizeBeforeBorrow
            });
            srcNode.count -= 1;
          }
          recalcSize();
        } else {
          // Merge right node into left node ONE ELEMENT AT A TIME, then LinkedList-style bypass + GC empty right node!
          const mergeLeft = hasNext ? node : neighbor;
          const mergeRight = hasNext ? neighbor : node;
          const mergeLeftLabel = hasNext ? 'current' : 'previous';
          const mergeRightLabel = hasNext ? 'next' : 'current';
          const rightIdx = hasNext ? neighborIdx : nodeIdx;
          const rightWasLast = rightIdx === state.nodes.length - 1;
          const afterRightId = state.nodes[rightIdx + 1]?.id ?? null;
          const origLastId = state.nodes[state.nodes.length - 1].id;
          const rightOrigCount = mergeRight.count;
          const origSizeBeforeMerge = state.size;

          pushStep(
            `Underflow (${mergeLeft.count} + ${mergeRight.count} ≤ ${cap}): merging ${mergeRightLabel} into ${mergeLeftLabel} element by element.`,
            {
              nodeRoles: { [mergeLeft.id]: 'MERGE', [mergeRight.id]: 'DELETE' },
              auxPtrs: clonePtrs(livePtrs),
              auxScalars: scalars,
              displaySize: origSizeBeforeMerge
            }
          );

          for (let s = 0; s < rightOrigCount; s++) {
            animateMoveOneRefBetweenNodes(
              mergeRight,
              s,
              mergeRightLabel,
              mergeLeft,
              mergeLeft.count,
              mergeLeftLabel,
              `merge(${mergeRightLabel} → ${mergeLeftLabel})`,
              livePtrs,
              scalars,
              { displaySize: origSizeBeforeMerge }
            );
          }
          if (mergeRight.count !== 0) {
            pushStep(`${mergeRightLabel}.count is selected to be set to 0.`, {
              nodeRoles: { [mergeLeft.id]: 'MERGE', [mergeRight.id]: 'DELETE' },
              auxPtrs: clonePtrs(livePtrs),
              auxScalars: scalars,
              flashCountNodeIds: [mergeRight.id],
              displaySize: origSizeBeforeMerge
            });
          }
          mergeRight.count = 0;

          // Keep fixed horizontal positions and explicit `next` targets during bypass + GC (exact match with LinkedList.del!)
          const fixedMergeSlots = {};
          state.nodes.forEach((n, ni) => {
            fixedMergeSlots[n.id] = ni;
          });
          const preBypassTargets = { [mergeLeft.id]: mergeRight.id, [mergeRight.id]: afterRightId };
          const postBypassTargets = { [mergeLeft.id]: afterRightId, [mergeRight.id]: afterRightId };
          const detourIds = afterRightId != null ? [mergeLeft.id] : [];
          const finalLastFix = rightWasLast ? { lastNodeId: mergeLeft.id } : {};

          // 4-phase pointer bypass: mergeLeft.next = mergeRight.next
          emitFourPhasePtr({
            beforeMeta: {
              auxPtrs: clonePtrs(livePtrs),
              auxScalars: scalars,
              nodeRoles: { [mergeRight.id]: 'DELETE' },
              fixedNodeSlots: fixedMergeSlots,
              nodeNextTargets: preBypassTargets,
              lastNodeId: origLastId
            },
            afterMeta: {
              auxPtrs: clonePtrs(livePtrs),
              auxScalars: scalars,
              nodeRoles: { [mergeRight.id]: 'DELETE' },
              fixedNodeSlots: fixedMergeSlots,
              nodeNextTargets: postBypassTargets,
              detourNextNodeIds: detourIds,
              lastNodeId: origLastId
            },
            sourcePatch: {
              ...(afterRightId != null ? { ptrRoles: { [mergeRight.id]: 'NEW' } } : {}),
              auxPtrs: clonePtrs(livePtrs, { [mergeRightLabel]: { role: 'green' } })
            },
            targetFlash: { flashNodeNextDots: [mergeLeft.id] },
            afterRedPatch: {
              ptrRoles: { [mergeLeft.id]: 'DELETE' },
              auxPtrs: clonePtrs(livePtrs, { [mergeRightLabel]: { role: 'green' } })
            },
            phase1Text: afterRightId != null
              ? `${mergeRightLabel}.next is going to bypass ${mergeRightLabel}.`
              : `${mergeRightLabel}.next (null) is going to update ${mergeLeftLabel}.next.`,
            phase2Text: `${mergeLeftLabel}.next is selected to be updated.`,
            phase3Text: afterRightId != null
              ? `${mergeLeftLabel}.next now bypasses ${mergeRightLabel} and references ${mergeRightLabel}.next.`
              : `${mergeLeftLabel}.next now stores null.`
          });

          if (rightWasLast) {
            emitFourPhasePtr({
              beforeMeta: {
                auxPtrs: clonePtrs(livePtrs),
                auxScalars: scalars,
                nodeRoles: { [mergeRight.id]: 'DELETE' },
                fixedNodeSlots: fixedMergeSlots,
                nodeNextTargets: postBypassTargets,
                detourNextNodeIds: detourIds,
                lastNodeId: origLastId
              },
              afterMeta: {
                auxPtrs: clonePtrs(livePtrs),
                auxScalars: scalars,
                nodeRoles: { [mergeRight.id]: 'DELETE' },
                fixedNodeSlots: fixedMergeSlots,
                nodeNextTargets: postBypassTargets,
                detourNextNodeIds: detourIds,
                lastNodeId: mergeLeft.id
              },
              sourcePatch: { auxPtrs: clonePtrs(livePtrs, { [mergeLeftLabel]: { role: 'green' } }) },
              targetFlash: { flashStructDots: ['last'] },
              afterRedPatch: {
                auxPtrs: clonePtrs(livePtrs, { [mergeLeftLabel]: { role: 'green' } }),
                structRoles: { last: 'DELETE' }
              },
              phase1Text: `${mergeLeftLabel} is going to be stored in list.last.`,
              phase2Text: 'list.last is selected to be updated.',
              phase3Text: `list.last now references ${mergeLeftLabel}.`
            });
          }

          // Return from stack FIRST (crossing local vars), then local var boxes disappear before GC
          pushStep(
            `The method returns; ${livePtrs.map(p => p.label).join(', ')} and rem leave the call stack.`,
            {
              auxPtrs: clonePtrs(livePtrs),
              auxScalars: scalars.map(s => ({ ...s, cross: true })),
              crossPtrIds: livePtrs.map(p => p.id),
              fixedNodeSlots: fixedMergeSlots,
              nodeNextTargets: postBypassTargets,
              detourNextNodeIds: detourIds,
              ...finalLastFix
            }
          );
          pushTransition(
            'Local variables disappear.',
            {
              fixedNodeSlots: fixedMergeSlots,
              nodeNextTargets: postBypassTargets,
              detourNextNodeIds: detourIds,
              ...finalLastFix
            },
            { speed: 0.8 }
          );
          pushStep(`Node #${mergeRight.id} is unreachable from the list; Java GC may reclaim it later.`, {
            crossNodeIds: [mergeRight.id],
            fixedNodeSlots: fixedMergeSlots,
            nodeNextTargets: postBypassTargets,
            detourNextNodeIds: detourIds,
            ...finalLastFix
          });

          state.nodes.splice(rightIdx, 1);
          recalcSize();
          pushTransition(
            `Unreachable Node #${mergeRight.id} disappears.`,
            {
              fixedNodeSlots: fixedMergeSlots,
              nodeNextTargets: postBypassTargets,
              detourNextNodeIds: detourIds
            },
            { speed: 0.72 }
          );
          if (afterRightId != null) {
            pushTransition(
              `Bypass reference ${mergeLeftLabel}.next straightens.`,
              {
                fixedNodeSlots: fixedMergeSlots,
                nodeNextTargets: postBypassTargets,
                detourNextNodeIds: []
              },
              { speed: 0.76 }
            );
            pushTransition(`Remaining nodes close the gap.`, {}, { speed: 0.68 });
          }
          pushStep(`Deleted ${removedVal} from index ${idx} (size = ${state.size}, nodes = ${state.nodes.length}).`, {
            sequence: [String(removedVal)],
            sequenceLabel: 'Removed:',
            sequenceTone: 'delete'
          });
          pushStep(`Deleted ${removedVal} from index ${idx}.`, {});
          return recorder.toSnapshots();
        }
      }

      emitReturnFromStack(
        livePtrs,
        scalars,
        `The method returns; ${livePtrs.map(p => p.label).join(', ')} and rem leave the call stack.`,
        { finalText: `Deleted ${removedVal} from index ${idx} (size = ${state.size}, nodes = ${state.nodes.length}).` }
      );
      return recorder.toSnapshots();
    }

    function getAt(rawIndex) {
      resetTrace();
      if (state.size === 0) {
        pushStep('get(): list is empty.', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const idx = normalizeIndex(rawIndex, state.size - 1);
      if (idx === null) {
        pushStep(`Enter an index in [0..${state.size - 1}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const loc = locateIndex(state.nodes, idx);
      const { nodeIdx, localIdx, hops } = loc;
      const linkedHops = idx;

      const { ptrs, scalars } = traverseToNode(nodeIdx, idx, `get(${idx})`, linkedHops);

      const node = state.nodes[nodeIdx];
      const val = node.elements[localIdx];
      pushStep(
        `get(${idx}) = ${val} at current.elements[${localIdx}] (hops: ${hops} vs ${linkedHops} in LinkedList).`,
        {
          nodeRoles: { [node.id]: 'FOUND' },
          cellRoles: { [cellKey(node.id, localIdx)]: 'FOUND' },
          flashCellKeys: [cellKey(node.id, localIdx)],
          auxPtrs: clonePtrs(ptrs, { current: { role: 'green' } }),
          auxScalars: scalars.map(s => ({ ...s, role: 'green' })),
          hops: { unrolled: hops, linked: linkedHops, label: `Direct access current.elements[${localIdx}]` },
          sequence: [String(val)],
          sequenceLabel: `get(${idx}) =`,
          sequenceHighlightLast: true,
          sequenceTone: 'found'
        }
      );
      emitReturnFromStack(
        ptrs,
        scalars,
        'The method returns; current and rem leave the call stack.',
        { finalText: `get(${idx}) = ${val}.` }
      );
      return recorder.toSnapshots();
    }

    function findValue(rawVal) {
      resetTrace();
      const val = normalizeValue(rawVal);
      if (val === null) {
        pushStep(`Enter an integer value in [${MIN_VALUE}..${MAX_VALUE}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (state.size === 0) {
        pushStep(`indexOf(${val}) = -1 (list is empty).`, {
          finder: { found: false, index: -1, target: val, flashField: 'found' },
          sequence: ['-1'],
          sequenceLabel: `indexOf(${val}) =`,
          sequenceTone: 'delete'
        });
        pushStep(`indexOf(${val}) = -1.`, {});
        return recorder.toSnapshots();
      }

      const firstId = state.nodes[0].id;
      const ptrs = [{ id: 'current', label: 'current', nodeId: null, anchorNodeId: firstId, uninit: true, role: 'blue', slotPos: 'curSide' }];
      pushStep(`indexOf(${val}): initialized finder (found = ?, index = ?) and current starts uninitialized.`, {
        auxPtrs: clonePtrs(ptrs),
        finder: { found: null, index: null, target: val }
      });

      const afterFirstPtrs = clonePtrs(ptrs, {
        current: { nodeId: firstId, anchorNodeId: firstId, uninit: false, role: 'blue' }
      });
      emitFourPhasePtr({
        beforeMeta: { auxPtrs: clonePtrs(ptrs), finder: { found: null, index: null, target: val } },
        afterMeta: { auxPtrs: afterFirstPtrs, finder: { found: null, index: null, target: val } },
        sourcePatch: { structRoles: { first: 'NEW' } },
        targetFlash: { flashPtrIds: ['current'] },
        afterRedPatch: {
          structRoles: { first: 'NEW' },
          auxPtrs: clonePtrs(afterFirstPtrs, { current: { role: 'red' } })
        },
        phase1Text: 'list.first is going to initialize current.',
        phase2Text: 'current is selected to be updated.',
        phase3Text: `current now references Node #${firstId}.`
      });
      ptrs.splice(0, ptrs.length, ...afterFirstPtrs);

      let globalIdx = 0;
      for (let ni = 0; ni < state.nodes.length; ni++) {
        const node = state.nodes[ni];
        if (ni > 0) {
          const prevNode = state.nodes[ni - 1];
          // Step 1: Arrow interpolates FIRST while `current` box stays at prevNode.id!
          const nextPtrs = clonePtrs(ptrs, { current: { nodeId: node.id, anchorNodeId: prevNode.id, role: 'blue' } });
          emitFourPhasePtr({
            beforeMeta: { auxPtrs: clonePtrs(ptrs), finder: { found: null, index: null, target: val } },
            afterMeta: { auxPtrs: nextPtrs, finder: { found: null, index: null, target: val } },
            sourcePatch: { auxPtrs: clonePtrs(ptrs, { current: { role: 'green' } }), ptrRoles: { [prevNode.id]: 'NEW' } },
            targetFlash: { flashPtrIds: ['current'] },
            afterRedPatch: { ptrRoles: { [prevNode.id]: 'NEW' }, auxPtrs: clonePtrs(nextPtrs, { current: { role: 'red' } }) },
            phase1Text: 'current.next is going to advance current.',
            phase2Text: 'current is selected to be updated.',
            phase3Text: `current now references Node #${node.id}.`
          });
          // Step 2: Glide `current` box smoothly beneath node.id!
          const glidedPtrs = clonePtrs(nextPtrs, { current: { anchorNodeId: node.id } });
          pushTransition(
            `Aligned current beneath Node #${node.id}.`,
            { auxPtrs: glidedPtrs, finder: { found: null, index: null, target: val } },
            { speed: 0.72 }
          );
          ptrs.splice(0, ptrs.length, ...glidedPtrs);
        }

        for (let s = 0; s < node.count; s++) {
          const match = node.elements[s] === val;
          if (match) {
            pushStep(`Match found at global index ${globalIdx}; updating finder.found and finder.index.`, {
              nodeRoles: { [node.id]: 'FOUND' },
              cellRoles: { [cellKey(node.id, s)]: 'FOUND' },
              auxPtrs: clonePtrs(ptrs, { current: { role: 'green' } }),
              finder: { found: null, index: null, target: val, flashField: 'found' }
            });
          }
          pushStep(
            match
              ? `Found ${val} at global index ${globalIdx} (current.elements[${s}], hops: ${ni} vs ${globalIdx} in LinkedList)!`
              : `Checking current.elements[${s}] (${node.elements[s]}) ≠ ${val}.`,
            {
              nodeRoles: { [node.id]: match ? 'FOUND' : 'ACTIVE' },
              cellRoles: { [cellKey(node.id, s)]: match ? 'FOUND' : 'ACTIVE' },
              flashCellKeys: match ? [cellKey(node.id, s)] : [],
              auxPtrs: clonePtrs(ptrs, { current: { role: match ? 'green' : 'warm' } }),
              finder: {
                found: match ? true : null,
                index: match ? globalIdx : null,
                target: val,
                flashField: match ? 'index' : undefined
              },
              sequence: match ? [String(globalIdx)] : [],
              sequenceLabel: `indexOf(${val}) =`,
              sequenceHighlightLast: match,
              sequenceTone: match ? 'found' : 'active'
            }
          );
          if (match) {
            pushStep('The method returns; current and finder leave the call stack.', {
              auxPtrs: clonePtrs(ptrs),
              crossPtrIds: ['current'],
              finder: { found: true, index: globalIdx, target: val, cross: true }
            });
            pushStep(`indexOf(${val}) = ${globalIdx}.`, {});
            return recorder.toSnapshots();
          }
          globalIdx += 1;
        }
      }

      pushStep(`indexOf(${val}) = -1 (not found).`, {
        auxPtrs: clonePtrs(ptrs),
        crossPtrIds: ['current'],
        finder: { found: false, index: -1, target: val, flashField: 'index', cross: true },
        sequence: ['-1'],
        sequenceLabel: `indexOf(${val}) =`,
        sequenceTone: 'delete'
      });
      pushStep(`indexOf(${val}) = -1.`, {});
      return recorder.toSnapshots();
    }

    /**
     * Canonical LinkedList-style Iterator:
     * - Single object with `iterator` handle, `current` pointer, and `index` int (NO slot, NO hasNext!)
     * - Entire object smoothly shifts right beneath each chunk as iteration progresses
     * - Uses strict 4-phase pointer assignment for `list.first` -> `iterator.current` and `iterator.current.next` -> `iterator.current`
     */
    function iterate() {
      resetTrace();
      if (state.size === 0) {
        const itUninit = { nodeId: null, uninit: true, anchorNodeId: null, afterEnd: true, index: 0, role: 'blue' };
        const itNull = { nodeId: null, uninit: false, anchorNodeId: null, afterEnd: true, index: 0, role: 'blue' };
        pushStep('UnrolledLinkedListIterator is created with uninitialized current and index = 0.', { iterator: itUninit });
        emitFourPhasePtr({
          beforeMeta: { iterator: itUninit },
          afterMeta: { iterator: itNull },
          sourcePatch: { structRoles: { first: 'NEW' } },
          targetFlash: { iterator: { ...itUninit, flashDot: true } },
          afterRedPatch: { structRoles: { first: 'NEW' }, iterator: { ...itNull, role: 'red' } },
          phase1Text: 'list.first is going to initialize iterator.current.',
          phase2Text: 'iterator.current is selected to be updated.',
          phase3Text: 'iterator.current now stores null (iterator.index = 0 == list.size).'
        });
        pushStep('Iteration is complete because iterator.current is null (iterator.index = 0 == list.size).', {
          iterator: { ...itNull, cross: true }
        });
        pushStep('Output: []', {});
        return recorder.toSnapshots();
      }

      const firstId = state.nodes[0].id;
      const itUninit = { nodeId: null, uninit: true, anchorNodeId: firstId, afterEnd: false, index: 0, role: 'blue' };
      let it = { nodeId: firstId, uninit: false, anchorNodeId: firstId, afterEnd: false, index: 0, role: 'blue' };

      pushStep('UnrolledLinkedListIterator is created with uninitialized current and index = 0.', { iterator: itUninit });
      emitFourPhasePtr({
        beforeMeta: { iterator: itUninit },
        afterMeta: { iterator: it },
        sourcePatch: { structRoles: { first: 'NEW' } },
        targetFlash: { iterator: { ...itUninit, flashDot: true } },
        afterRedPatch: { structRoles: { first: 'NEW' }, iterator: { ...it, role: 'red' } },
        phase1Text: 'list.first is going to initialize iterator.current.',
        phase2Text: 'iterator.current is selected to be updated.',
        phase3Text: `iterator.current now references Node #${firstId} (iterator.index = 0).`
      });

      const acc = [];
      const visitedCells = {};
      let globalIdx = 0;

      for (let ni = 0; ni < state.nodes.length; ni++) {
        const node = state.nodes[ni];
        for (let s = 0; s < node.count; s++) {
          const val = node.elements[s];
          acc.push(String(val));
          visitedCells[cellKey(node.id, s)] = 'ACTIVE';

          // Identical visual step for EVERY element (including the very last one!)
          pushStep(
            `next() returns ${val} (iterator.current = Node #${node.id}, iterator.index = ${globalIdx}) — Output: [${acc.join(', ')}]`,
            {
              nodeRoles: { [node.id]: 'ACTIVE' },
              cellRoles: { ...visitedCells },
              flashCellKeys: [cellKey(node.id, s)],
              iterator: { ...it, role: 'blue' },
              sequence: acc.slice(),
              sequenceLabel: 'Iterator:',
              sequenceHighlightLast: false,
              sequenceTone: 'active'
            }
          );
          visitedCells[cellKey(node.id, s)] = 'FOUND';
          globalIdx += 1;

          // Increment iterator.index uniformly after every returned element (0->1, ..., size-1 -> size)
          pushStep(`iterator.index is selected to be incremented to ${globalIdx}.`, {
            nodeRoles: { [node.id]: 'FOUND' },
            cellRoles: { ...visitedCells },
            iterator: { ...it, flashIndex: true },
            sequence: acc.slice(),
            sequenceLabel: 'Iterator:',
            sequenceHighlightLast: false,
            sequenceTone: 'found'
          });
          it = { ...it, index: globalIdx };
        }

        // Advance iterator.current to next node (or null after last node) using strict 4-phase assignment.
        // iterator.index KEEPS its exact global value (== state.size at the end, never indeterminate '-')!
        const nextNode = state.nodes[ni + 1] || null;
        const nextId = nextNode ? nextNode.id : null;
        const itArrowUpdated = { ...it, nodeId: nextId, index: globalIdx, role: 'blue' };

        emitFourPhasePtr({
          beforeMeta: {
            iterator: { ...it },
            cellRoles: { ...visitedCells },
            sequence: acc.slice(),
            sequenceLabel: 'Iterator:',
            sequenceHighlightLast: false
          },
          afterMeta: {
            iterator: itArrowUpdated,
            cellRoles: { ...visitedCells },
            sequence: acc.slice(),
            sequenceLabel: 'Iterator:',
            sequenceHighlightLast: false
          },
          sourcePatch: {
            iterator: { ...it, role: 'green' },
            ptrRoles: { [node.id]: 'NEW' }
          },
          targetFlash: {
            iterator: { ...it, flashDot: true },
            cellRoles: { ...visitedCells },
            sequence: acc.slice(),
            sequenceLabel: 'Iterator:',
            sequenceHighlightLast: false
          },
          afterRedPatch: {
            ptrRoles: { [node.id]: 'NEW' },
            iterator: { ...itArrowUpdated, role: 'red' },
            cellRoles: { ...visitedCells },
            sequence: acc.slice(),
            sequenceLabel: 'Iterator:',
            sequenceHighlightLast: false
          },
          phase1Text:
            nextId != null
              ? 'iterator.current.next is going to advance iterator.current.'
              : 'iterator.current.next (null) is going to set iterator.current to null.',
          phase2Text: 'iterator.current is selected to be updated.',
          phase3Text:
            nextId != null
              ? `iterator.current now references Node #${nextId} (iterator.index = ${globalIdx}).`
              : `iterator.current now stores null (iterator.index = ${globalIdx} == list.size).`
        });

        // Smoothly slide the ENTIRE vertical iterator object right to the next node (or past the end)!
        it = {
          nodeId: nextId,
          uninit: false,
          anchorNodeId: nextNode ? nextNode.id : node.id,
          afterEnd: !nextNode,
          index: globalIdx,
          role: 'blue'
        };
        pushTransition(
          nextNode
            ? `Iterator object aligns beneath Node #${nextNode.id}.`
            : 'Iterator object aligns after the last node.',
          {
            iterator: { ...it },
            cellRoles: { ...visitedCells },
            sequence: acc.slice(),
            sequenceLabel: 'Iterator:',
            sequenceHighlightLast: false
          },
          { speed: 0.65 }
        );
      }

      // Completion step: ALL elements remain GREEN, iterator.index === state.size, crossed before GC!
      pushStep(
        `Iteration is complete because iterator.current is null (iterator.index = ${state.size} == list.size).`,
        {
          iterator: { ...it, cross: true },
          cellRoles: { ...visitedCells },
          sequence: acc.slice(),
          sequenceLabel: 'Iterator:',
          sequenceHighlightLast: false,
          sequenceTone: 'found'
        }
      );
      pushStep(`Output: [${acc.join(', ')}]`, {});
      return recorder.toSnapshots();
    }

    /**
     * Animated Clear with node-by-node GC from left to right (exact match with LinkedList.clear()!):
     * 1) list.first = null (4-phase)
     * 2) list.last = null (4-phase)
     * 3) list.size = 0 (flash size)
     * 4) For each node left-to-right: red ❌ GC cross, then remove & fade out!
     */
    function clearAnimated() {
      resetTrace();
      if (state.size === 0 && state.nodes.length === 0) {
        pushStep('Clear returns immediately because list.first and list.last are null and list.size is 0.', {
          structRoles: { first: 'DELETE', last: 'DELETE' }
        });
        pushStep('List is empty.', {});
        return recorder.toSnapshots();
      }

      const oldSize = state.size;

      // 1) list.first = null
      emitFourPhasePtr({
        beforeMeta: { displaySize: oldSize },
        afterMeta: { displaySize: oldSize, nullFirst: true },
        targetFlash: { flashStructDots: ['first'] },
        afterRedPatch: { structRoles: { first: 'DELETE' } },
        phase1Text: 'null is going to be stored in list.first.',
        phase2Text: 'list.first is selected to be updated.',
        phase3Text: 'list.first now stores null.'
      });

      // 2) list.last = null
      emitFourPhasePtr({
        beforeMeta: { displaySize: oldSize, nullFirst: true },
        afterMeta: { displaySize: oldSize, nullFirst: true, nullLast: true },
        targetFlash: { flashStructDots: ['last'] },
        afterRedPatch: { structRoles: { last: 'DELETE' } },
        phase1Text: 'null is going to be stored in list.last.',
        phase2Text: 'list.last is selected to be updated.',
        phase3Text: 'list.last now stores null.'
      });

      // 3) list.size = 0 (with red circleFlash on size first!)
      pushStep('list.size is selected to be set to 0.', {
        displaySize: oldSize,
        nullFirst: true,
        nullLast: true,
        flashStructDots: ['size']
      });
      pushStep('list.size is set to 0.', {
        displaySize: 0,
        nullFirst: true,
        nullLast: true,
        structRoles: { size: 'DELETE' }
      });

      // 4) GC every node from left to right IN PLACE (NO leftward shifting — cross out & fade out!)
      const fixedNodeSlots = {};
      state.nodes.forEach((n, idx) => {
        fixedNodeSlots[n.id] = idx;
      });
      const totalNodes = state.nodes.length;
      for (let i = 0; i < totalNodes; i++) {
        const curNode = state.nodes[0];
        if (!curNode) break;
        pushStep(
          i === 0
            ? `Node #${curNode.id} is unreachable from the list; Java GC may reclaim it later.`
            : `Next node #${curNode.id} is also unreachable from the list; Java GC may reclaim it later.`,
          {
            displaySize: 0,
            nullFirst: true,
            nullLast: true,
            fixedNodeSlots,
            crossNodeIds: [curNode.id]
          }
        );
        state.nodes.shift();
        recalcSize();
        pushTransition(
          `Unreachable Node #${curNode.id} disappears.`,
          { displaySize: 0, nullFirst: true, nullLast: true, fixedNodeSlots },
          { speed: 0.68 }
        );
      }

      state = buildStateFromChunks([], state.capacity, 'custom');
      pushStep('Cleared list: list.first = null, list.last = null, list.size = 0.', {});
      return recorder.toSnapshots();
    }

    function setCapacity(newCap) {
      resetTrace();
      const cap = CAPACITY_OPTIONS.includes(Number(newCap)) ? Number(newCap) : DEFAULT_CAPACITY;
      if (cap === state.capacity) return showCurrent(`Node capacity is already K = ${cap}.`);
      const elems = toElements(state);
      state = buildStateFromElements(elems, cap, 'custom');
      pushStep(
        `Repacked ${elems.length} element(s) into ${state.nodes.length} node(s) with capacity K = ${cap}.`,
        { structRoles: { cap: 'NEW' } },
        { pause: 0 }
      );
      return recorder.toSnapshots();
    }

    function selectPreset(presetId) {
      resetTrace();
      state = createEmptyState(presetId);
      const label = PRESETS.find(p => p.id === state.presetId)?.name || state.presetId;
      pushStep(`Loaded preset "${label}" (K = ${state.capacity}, ${state.size} elements).`, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function randomize() {
      resetTrace();
      const cap = state.capacity;
      const count = Math.min(MAX_ELEMENTS, 6 + Math.floor(Math.random() * 8));
      const elems = [];
      for (let i = 0; i < count; i++) elems.push(1 + Math.floor(Math.random() * 98));
      state = buildStateFromElements(elems, cap, 'random');
      pushStep(`Generated random UnrolledLinkedList (${count} elements across ${state.nodes.length} node(s), K = ${cap}).`, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function clearAll() {
      resetTrace();
      state = buildStateFromChunks([], state.capacity, 'custom');
      pushStep('Cleared list: list.first = null, list.last = null, list.size = 0.', {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    return {
      getState: () => cloneState(state),
      showCurrent,
      prepend: val => insertAt(0, val),
      append,
      insertAt,
      setAt,
      removeAt,
      getAt,
      findValue,
      iterate,
      clearAnimated,
      setCapacity,
      selectPreset,
      randomize,
      clearAll
    };
  }

  domain.DEFAULT_CAPACITY = DEFAULT_CAPACITY;
  domain.CAPACITY_OPTIONS = CAPACITY_OPTIONS;
  domain.MAX_ELEMENTS = MAX_ELEMENTS;
  domain.MIN_VALUE = MIN_VALUE;
  domain.MAX_VALUE = MAX_VALUE;
  domain.PRESETS = PRESETS;
  domain.normalizeValue = normalizeValue;
  domain.normalizeIndex = normalizeIndex;
  domain.minFillFor = minFillFor;
  domain.buildStateFromChunks = buildStateFromChunks;
  domain.buildStateFromElements = buildStateFromElements;
  domain.createEmptyState = createEmptyState;
  domain.cloneState = cloneState;
  domain.toElements = toElements;
  domain.emptyMeta = emptyMeta;
  domain.cellKey = cellKey;
  domain.createModel = createModel;
})(globalThis);
