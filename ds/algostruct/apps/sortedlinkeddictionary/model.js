(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkeddictionary = domains.sortedlinkeddictionary || {});

  const UNINITIALIZED = '__UNINITIALIZED__';

  const VISUAL = (() => {
    const S = AlgoStruct.core.VISUAL_STANDARD;
    const CELL = S.cell;
    const NW = S.nodeW;
    return Object.freeze({
      node: Object.freeze({
        cell: CELL,
        width: NW,
        step: 210,
        entryOffsetY: -100,
        boxOffsetY: -198,
        keyBoxOffsetX: -10,
        keyBoxWidth: CELL,
        valBoxOffsetX: 66,
        valBoxWidth: 76
      }),
      list: Object.freeze({
        originX: 380,
        originY: 310,
        tempNodeYOffset: 20
      }),
      struct: Object.freeze({
        x: 200,
        y: 310
      }),
      finder: Object.freeze({
        y: 640
      }),
      stroke: Object.freeze({
        detourOffset: S.stroke.detourOffset
      }),
      fonts: Object.freeze({
        value: `700 24px ${S.fonts.valueFamily}`,
        structValue: S.fonts.structValue,
        structLabel: S.fonts.structLabel,
        pointerLabel: S.fonts.pointerLabel,
        auxPointerLabel: S.fonts.pointerLabel,
        small: S.fonts.roleLabel
      }),
      random: Object.freeze({
        minSize: 3,
        sizeRange: 3
      }),
      undo: Object.freeze({
        maxHistoryEntries: 30
      })
    });
  })();

  domain.VISUAL = VISUAL;
  domain.UNINITIALIZED = UNINITIALIZED;

  const INITIAL_PAIRS = [
    [10, 'ant'],
    [20, 'fox'],
    [30, 'sun'],
    [50, 'sky']
  ];

  function createInitialState() {
    return {
      pairs: INITIAL_PAIRS.map(p => [...p]),
      ids: [1, 2, 3, 4],
      nextId: 5
    };
  }

  domain.createEmptyState = function (nextId = 1) {
    return {
      pairs: [],
      ids: [],
      nextId
    };
  };

  function relink(nodes) {
    nodes.forEach((n, i) => {
      n.next = i < nodes.length - 1 ? nodes[i + 1].id : null;
    });
  }

  domain.createModel = function (state = createInitialState()) {
    let nextId = state.nextId || 1;

    const model = {
      pairs: (state.pairs || []).map(p => [p[0], String(p[1])]),
      ids: [...(state.ids || [])],
      history: [],
      inputKey: '',
      inputVal: '',
      error: null,
      log: null,
      scenes: [],

      viz: {
        base: () => ({ x: VISUAL.list.originX, y: VISUAL.list.originY }),
        enqueue(scenes) {
          model.scenes = scenes;
        }
      },

      isBusy() {
        return false;
      },

      getState() {
        return {
          pairs: this.pairs.map(p => [...p]),
          ids: [...this.ids],
          nextId
        };
      },

      baseNodes(pairs = this.pairs, ids = this.ids, shift = 0, y = null) {
        const yy = y ?? this.viz.base().y;
        return pairs.map((pair, i) => {
          const id = ids[i];
          const k = pair[0];
          const v = pair[1];
          return {
            id,
            key: k,
            val: v,
            x: VISUAL.list.originX + shift + i * VISUAL.node.step,
            y: yy,
            next: i < ids.length - 1 ? ids[i + 1] : null,
            entryId: 'entry:' + id,
            keyId: 'key:' + id,
            valId: 'val:' + id
          };
        });
      },

      snapshot(text, nodes, extra = {}) {
        nodes = nodes.map(n => ({ ...n }));
        if (!extra.preserveLinks) relink(nodes);
        const originalText = String(text ?? '');
        const visualOnly = extra.visualOnly !== undefined ? !!extra.visualOnly : /^\s*Visualization only:/i.test(originalText);
        const cleanText = originalText.replace(/^\s*Visualization only:\s*/i, '');
        return {
          nodes,
          firstId: extra.firstId !== undefined ? extra.firstId : (nodes[0]?.id ?? null),
          lastId: extra.lastId !== undefined ? extra.lastId : (nodes[nodes.length - 1]?.id ?? null),
          size: extra.size !== undefined ? extra.size : nodes.length,
          ...extra,
          visualOnly,
          text: cleanText || 'Ready.'
        };
      },

      showCurrent(text = 'Ready.') {
        this.viz.enqueue([this.snapshot(text, this.baseNodes())]);
      },

      finderX(prev, cur, nodes) {
        const p = nodes.find(n => n.id === prev);
        const c = cur === UNINITIALIZED ? null : nodes.find(n => n.id === cur);
        if (p && c) {
          return (p.x + c.x) / 2 - 20;
        }
        if (p) return p.x + 20;
        if (c) return c.x - 70;
        return VISUAL.list.originX - 100;
      },

      /**
       * Runs the Finder search across the sorted linked dictionary,
       * matching SortedLinkedSet's Finder visualization and step cadence.
       */
      runFinder(targetKey, nodes, size, firstId, lastId = nodes[nodes.length - 1]?.id ?? null) {
        const snaps = [];
        let prev = null;
        let cur = UNINITIALIZED;
        let finder = {
          x: this.finderX(prev, firstId, nodes),
          y: VISUAL.finder.y,
          previous: prev,
          current: cur,
          found: null
        };

        snaps.push(
          this.snapshot(
            `Finder created to search key ${targetKey}: previous = null, current uninitialized.`,
            nodes,
            { firstId, lastId, size, finder, pause: true }
          )
        );

        // finder.current = first;
        const initializedFinder = { ...finder, current: firstId };
        snaps.push(
          this.snapshot(
            firstId == null
              ? 'dict.first is null. finder.current initialized to null.'
              : 'dict.first is read to initialize finder.current.',
            nodes,
            {
              firstId,
              lastId,
              size,
              finder: initializedFinder,
              greenRefs: ['first'],
              flashFirst: true,
              flashFinderCur: true,
              pause: true
            }
          )
        );
        cur = firstId;
        finder = initializedFinder;

        while (true) {
          const cn = nodes.find(n => n.id === cur);
          if (!cn || cn.key >= targetKey) break;

          // previous = current
          const nextPrevFinder = { ...finder, previous: cur };
          snaps.push(
            this.snapshot(
              `finder.current.entry.key (${cn.key}) < ${targetKey}. Advancing: previous = current.`,
              nodes,
              {
                firstId,
                lastId,
                size,
                finder: nextPrevFinder,
                flashFinderPrev: true,
                greenRefs: ['finder:current', 'elem:' + cn.id, 'key:' + cn.id],
                pause: true
              }
            )
          );
          prev = cur;
          finder = nextPrevFinder;

          // current = current.next
          const nextFinder = { ...finder, current: cn.next };
          snaps.push(
            this.snapshot(
              `finder.current advances to previous.next.`,
              nodes,
              {
                firstId,
                lastId,
                size,
                finder: nextFinder,
                flashFinderCur: true,
                greenRefs: ['next:' + cn.id],
                pause: true
              }
            )
          );
          cur = cn.next;
          finder = nextFinder;

          finder = { ...finder, x: this.finderX(prev, cur, nodes) };
          snaps.push(
            this.snapshot('Visualization only: Finder repositioned.', nodes, {
              firstId,
              lastId,
              size,
              finder
            })
          );
        }

        const cn = nodes.find(n => n.id === cur);
        const found = Boolean(cn && cn.key === targetKey);
        finder = { ...finder, found };

        snaps.push(
          this.snapshot(
            `Finder stops: ${found ? `current.entry.key == ${targetKey}` : (cn ? `current.entry.key (${cn.key}) > ${targetKey}` : 'current is null')}; found = ${found}.`,
            nodes,
            {
              firstId,
              lastId,
              size,
              finder,
              greenRefs: cn ? ['finder:current', 'elem:' + cn.id, 'key:' + cn.id] : ['finder:current'],
              flashFinderFound: true,
              pause: true
            }
          )
        );

        return { snaps, prev, cur, found, finder };
      },

      insert(targetKey, targetVal) {
        if (typeof targetKey !== 'number' || isNaN(targetKey)) return;
        const valStr = String(targetVal || '').trim() || 'val';

        const curPairs = this.pairs.map(p => [...p]);
        const curIds = [...this.ids];
        const curFirst = curIds[0] ?? null;
        const curLast = curIds[curIds.length - 1] ?? null;
        const curSize = curPairs.length;
        const nodes = this.baseNodes(curPairs, curIds);

        const res = this.runFinder(targetKey, nodes, curSize, curFirst, curLast);
        const snaps = [...res.snaps];
        const finder = res.finder;

        if (res.found) {
          // Key already exists: update existing entry's value
          const idx = curPairs.findIndex(p => p[0] === targetKey);
          const targetNode = nodes.find(n => n.id === res.cur);

          snaps.push(
            this.snapshot(
              `Key ${targetKey} found in dictionary. Updating value to "${valStr}".`,
              nodes,
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                greenRefs: ['finder:current', 'elem:' + targetNode.id, 'val:' + targetNode.id],
                pause: true
              }
            )
          );

          // Update value in memory
          curPairs[idx][1] = valStr;
          targetNode.val = valStr;

          snaps.push(
            this.snapshot(
              `Entry(${targetKey}, "${valStr}") value updated.`,
              nodes.map(n => (n.id === targetNode.id ? { ...n, flashVal: true } : n)),
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                greenRefs: ['val:' + targetNode.id],
                pause: true
              }
            )
          );

          // Reclaim finder at end of operation
          snaps.push(
            this.snapshot(
              `Operation complete. Finder reclaimed by garbage collector.`,
              nodes,
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                crossFinder: true,
                preserveLinks: true,
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Updated key ${targetKey} to "${valStr}". Ready.`,
              nodes,
              { firstId: curFirst, lastId: curLast, size: curSize, visualOnly: true }
            )
          );

          this.pairs = curPairs;
          this.viz.enqueue(snaps);
          return;
        }

        // Key not found: allocate new Node, Entry, Key, Value
        const newId = nextId++;
        const newPair = [targetKey, valStr];

        // Find insertion index in sorted pairs
        let insertIdx = 0;
        while (insertIdx < curPairs.length && curPairs[insertIdx][0] < targetKey) {
          insertIdx++;
        }

        // Open a clean horizontal slot so newNode + its Entry + Key/Value never overlap existing entries
        nodes.forEach((n, i) => {
          if (i >= insertIdx) n.x += VISUAL.node.step;
        });

        const newX = VISUAL.list.originX + insertIdx * VISUAL.node.step;
        const newY = VISUAL.list.originY + VISUAL.list.tempNodeYOffset;

        const newNode = {
          id: newId,
          key: targetKey,
          val: valStr,
          x: newX,
          y: newY,
          next: null,
          entryId: 'entry:' + newId,
          keyId: 'key:' + newId,
          valId: 'val:' + newId,
          isNew: true,
          flashNew: true
        };

        const shiftedFinder = { ...finder, x: this.finderX(res.prev, res.cur, nodes) };
        const newNodeVar = {
          label: 'newNode',
          target: newId,
          x: newX + Math.floor((VISUAL.node.width - VISUAL.node.cell) / 2),
          y: 430
        };

        snaps.push(
          this.snapshot(
            `Key ${targetKey} not found. Allocating newNode with Entry(${targetKey}, ${valStr}).`,
            [...nodes, newNode],
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              finder: shiftedFinder,
              newNodeVar: { ...newNodeVar, flash: true },
              preserveLinks: true,
              pause: true
            }
          )
        );

        // Link newNode.next = finder.current
        newNode.next = res.cur;
        newNode.flashNew = false;
        snaps.push(
          this.snapshot(
            res.cur == null
              ? `newNode.next assigned null (finder.current).`
              : `newNode.next assigned to finder.current (node ${targetKey} -> ${nodes.find(n => n.id === res.cur)?.key}).`,
            [...nodes, newNode],
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              finder: shiftedFinder,
              newNodeVar,
              greenRefs: ['var:newNode', 'next:' + newId],
              preserveLinks: true,
              pause: true
            }
          )
        );

        // Link previous.next = newNode or dict.first = newNode
        const updatedFirst = res.prev == null ? newId : curFirst;
        if (res.prev == null) {
          snaps.push(
            this.snapshot(
              `previous is null: dict.first updated to reference newNode.`,
              [...nodes, newNode],
              {
                firstId: newId,
                lastId: curLast,
                size: curSize,
                finder: shiftedFinder,
                newNodeVar,
                flashFirst: true,
                greenRefs: ['var:newNode'],
                redRefs: ['first'],
                preserveLinks: true,
                pause: true
              }
            )
          );
        } else {
          const prevNode = nodes.find(n => n.id === res.prev);
          if (prevNode) prevNode.next = newId;
          snaps.push(
            this.snapshot(
              `previous.next updated to reference newNode.`,
              [...nodes, newNode],
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder: shiftedFinder,
                newNodeVar,
                greenRefs: ['var:newNode', 'next:' + res.prev],
                preserveLinks: true,
                pause: true
              }
            )
          );
        }

        // Update dict.last if inserted at tail (including empty dictionary)
        const updatedLast = res.cur == null ? newId : curLast;
        if (res.cur == null) {
          snaps.push(
            this.snapshot(
              `current is null: dict.last updated to reference newNode.`,
              [...nodes, newNode],
              {
                firstId: updatedFirst,
                lastId: newId,
                size: curSize,
                finder: shiftedFinder,
                newNodeVar,
                flashLast: true,
                greenRefs: ['var:newNode'],
                redRefs: ['last'],
                preserveLinks: true,
                pause: true
              }
            )
          );
        }

        // Now place newNode into sorted pairs
        curPairs.splice(insertIdx, 0, newPair);
        curIds.splice(insertIdx, 0, newId);
        this.pairs = curPairs;
        this.ids = curIds;

        // Position nodes evenly in sorted order; keep finder & newNode pointers unchanged before GC
        const finalNodes = this.baseNodes(curPairs, curIds);
        snaps.push(
          this.snapshot(
            `Incrementing size: size = ${curSize + 1}.`,
            finalNodes,
            {
              firstId: curIds[0],
              lastId: updatedLast,
              size: curSize + 1,
              finder: shiftedFinder,
              newNodeVar,
              flashSize: true,
              pause: true
            }
          )
        );

        // Reclaim local variables finder and newNode (pointers remain intact until GC finishes)
        snaps.push(
          this.snapshot(
            `Operation complete. Local variables finder and newNode leave stack (GC).`,
            finalNodes,
            {
              firstId: curIds[0],
              lastId: updatedLast,
              size: curSize + 1,
              finder: shiftedFinder,
              crossFinder: true,
              newNodeVar: { ...newNodeVar, cross: true },
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `Inserted (${targetKey}, ${valStr}). Ready.`,
            finalNodes,
            { firstId: curIds[0], lastId: updatedLast, size: curSize + 1, visualOnly: true }
          )
        );

        this.viz.enqueue(snaps);
      },

      delete(targetKey) {
        if (typeof targetKey !== 'number' || isNaN(targetKey)) return;
        if (this.pairs.length === 0) return;

        const curPairs = this.pairs.map(p => [...p]);
        const curIds = [...this.ids];
        const curFirst = curIds[0] ?? null;
        const curLast = curIds[curIds.length - 1] ?? null;
        const curSize = curPairs.length;
        const nodes = this.baseNodes(curPairs, curIds);

        const res = this.runFinder(targetKey, nodes, curSize, curFirst, curLast);
        const snaps = [...res.snaps];
        const finder = res.finder;

        if (!res.found) {
          snaps.push(
            this.snapshot(
              `Key ${targetKey} not found in dictionary. No deletion performed.`,
              nodes,
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                crossFinder: true,
                pause: true
              }
            )
          );
          snaps.push(
            this.snapshot(
              `Key ${targetKey} not found. Ready.`,
              nodes,
              { firstId: curFirst, lastId: curLast, size: curSize, visualOnly: true }
            )
          );
          this.viz.enqueue(snaps);
          return;
        }

        const targetNode = nodes.find(n => n.id === res.cur);
        const nextTargetId = targetNode ? targetNode.next : null;
        const updatedFirst = res.prev == null ? nextTargetId : curFirst;
        const deletingLast = nextTargetId == null;
        const updatedLast = deletingLast ? (res.prev ?? null) : curLast;

        if (res.prev == null) {
          // Deleting first node
          snaps.push(
            this.snapshot(
              `Deleting head node (${targetKey}): dict.first updated to current.next.`,
              nodes,
              {
                firstId: nextTargetId,
                lastId: curLast,
                size: curSize,
                finder,
                flashFirst: true,
                detourFirst: nextTargetId != null,
                redRefs: ['first'],
                preserveLinks: true,
                pause: true
              }
            )
          );
        } else {
          // Deleting intermediate or tail node: arc detour under target node when next != null
          const prevNode = nodes.find(n => n.id === res.prev);
          if (prevNode) {
            prevNode.next = nextTargetId;
            prevNode.detourNext = nextTargetId != null;
          }
          snaps.push(
            this.snapshot(
              `previous.next updated to bypass current (current.next).`,
              nodes,
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                detourPrevId: res.prev,
                detourTargetId: nextTargetId,
                greenRefs: ['next:' + res.prev],
                preserveLinks: true,
                pause: true
              }
            )
          );
        }

        // Update dict.last if deleting the last node (including single-node dictionary)
        if (deletingLast) {
          snaps.push(
            this.snapshot(
              res.prev == null
                ? `Deleted the only node: dict.last updated to null.`
                : `Deleting tail node (${targetKey}): dict.last updated to previous.`,
              nodes,
              {
                firstId: updatedFirst,
                lastId: updatedLast,
                size: curSize,
                finder,
                flashLast: true,
                redRefs: ['last'],
                preserveLinks: true,
                pause: true
              }
            )
          );
        }

        // Decrement size while targetNode and finder remain intact (finder pointers do not change!)
        const detourMeta = {
          detourFirst: res.prev == null && nextTargetId != null,
          detourPrevId: res.prev != null ? res.prev : undefined,
          detourTargetId: res.prev != null ? nextTargetId : undefined
        };

        snaps.push(
          this.snapshot(
            `Decrementing size: size = ${curSize - 1}.`,
            nodes,
            {
              firstId: updatedFirst,
              lastId: updatedLast,
              size: curSize - 1,
              finder,
              ...detourMeta,
              flashSize: true,
              preserveLinks: true,
              pause: true
            }
          )
        );

        // Reclaim finder FIRST while targetNode is still alive so finder.current keeps pointing to it
        snaps.push(
          this.snapshot(
            `Method returns; Finder leaves call stack and is reclaimed by GC.`,
            nodes,
            {
              firstId: updatedFirst,
              lastId: updatedLast,
              size: curSize - 1,
              finder,
              crossFinder: true,
              ...detourMeta,
              preserveLinks: true,
              pause: true
            }
          )
        );

        // Now targetNode and its Entry are truly unreachable -> mark for GC
        if (targetNode) {
          targetNode.flashNodeCross = true;
          targetNode.flashEntryCross = true;
        }
        snaps.push(
          this.snapshot(
            `Node for key ${targetKey} and its Entry are now unreachable (eligible for GC).`,
            nodes,
            {
              firstId: updatedFirst,
              lastId: updatedLast,
              size: curSize - 1,
              ...detourMeta,
              preserveLinks: true,
              pause: true
            }
          )
        );

        // Remove from arrays and compact remaining nodes
        const delIdx = curPairs.findIndex(p => p[0] === targetKey);
        if (delIdx >= 0) {
          curPairs.splice(delIdx, 1);
          curIds.splice(delIdx, 1);
        }
        this.pairs = curPairs;
        this.ids = curIds;

        const finalNodes = this.baseNodes(curPairs, curIds);
        const finalFirst = curIds[0] ?? null;
        const finalLast = curIds[curIds.length - 1] ?? null;

        snaps.push(
          this.snapshot(
            `Deleted key ${targetKey}. Ready.`,
            finalNodes,
            { firstId: finalFirst, lastId: finalLast, size: curSize - 1, visualOnly: true }
          )
        );

        this.viz.enqueue(snaps);
      },

      valueOf(targetKey) {
        if (typeof targetKey !== 'number' || isNaN(targetKey)) return;
        const curPairs = this.pairs.map(p => [...p]);
        const curIds = [...this.ids];
        const curFirst = curIds[0] ?? null;
        const curLast = curIds[curIds.length - 1] ?? null;
        const curSize = curPairs.length;
        const nodes = this.baseNodes(curPairs, curIds);

        const res = this.runFinder(targetKey, nodes, curSize, curFirst, curLast);
        const snaps = [...res.snaps];
        const finder = res.finder;

        if (res.found) {
          const cn = nodes.find(n => n.id === res.cur);
          snaps.push(
            this.snapshot(
              `valueOf(${targetKey}) -> "${cn?.val}". Key found.`,
              nodes.map(n => (cn && n.id === cn.id ? { ...n, flashVal: true } : n)),
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                greenRefs: cn ? ['finder:current', 'elem:' + cn.id, 'val:' + cn.id] : [],
                pause: true
              }
            )
          );
        } else {
          snaps.push(
            this.snapshot(
              `valueOf(${targetKey}) -> NoSuchElementException (key not defined).`,
              nodes,
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                pause: true
              }
            )
          );
        }

        // Reclaim finder
        snaps.push(
          this.snapshot(
            `Operation complete. Finder reclaimed by garbage collector.`,
            nodes,
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              finder,
              crossFinder: true,
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            res.found
              ? `valueOf(${targetKey}) = "${nodes.find(n => n.id === res.cur)?.val}". Ready.`
              : `valueOf(${targetKey}) -> not found. Ready.`,
            nodes,
            { firstId: curFirst, lastId: curLast, size: curSize, visualOnly: true }
          )
        );

        this.viz.enqueue(snaps);
      },

      isDefinedAt(targetKey) {
        if (typeof targetKey !== 'number' || isNaN(targetKey)) return;
        const curPairs = this.pairs.map(p => [...p]);
        const curIds = [...this.ids];
        const curFirst = curIds[0] ?? null;
        const curLast = curIds[curIds.length - 1] ?? null;
        const curSize = curPairs.length;
        const nodes = this.baseNodes(curPairs, curIds);

        const res = this.runFinder(targetKey, nodes, curSize, curFirst, curLast);
        const snaps = [...res.snaps];
        const finder = res.finder;

        snaps.push(
          this.snapshot(
            `isDefinedAt(${targetKey}) -> ${res.found}.`,
            nodes.map(n => (res.found && n.id === res.cur ? { ...n, flashKey: true } : n)),
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              finder,
              greenRefs: res.found && res.cur ? ['finder:current', 'elem:' + res.cur, 'key:' + res.cur] : [],
              pause: true
            }
          )
        );

        // Reclaim finder
        snaps.push(
          this.snapshot(
            `Operation complete. Finder reclaimed by garbage collector.`,
            nodes,
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              finder,
              crossFinder: true,
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `isDefinedAt(${targetKey}) = ${res.found}. Ready.`,
            nodes,
            { firstId: curFirst, lastId: curLast, size: curSize, visualOnly: true }
          )
        );

        this.viz.enqueue(snaps);
      },

      minimum() {
        if (this.pairs.length === 0) return null;
        const nodes = this.baseNodes();
        const curFirst = this.ids[0] ?? null;
        const curLast = this.ids[this.ids.length - 1] ?? null;
        const curSize = this.pairs.length;
        const firstNode = nodes[0];
        const snaps = [];

        snaps.push(
          this.snapshot(
            `minimum(): reading dict.first in O(1).`,
            nodes,
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              flashFirst: true,
              greenRefs: ['first'],
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `minimum() -> (${firstNode.key}, "${firstNode.val}").`,
            nodes.map(n => (n.id === firstNode.id ? { ...n, flashKey: true, flashVal: true } : n)),
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              greenRefs: ['first', 'elem:' + firstNode.id, 'key:' + firstNode.id, 'val:' + firstNode.id],
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `minimum() = (${firstNode.key}, "${firstNode.val}"). Ready.`,
            nodes,
            { firstId: curFirst, lastId: curLast, size: curSize, visualOnly: true }
          )
        );

        this.viz.enqueue(snaps);
        return [firstNode.key, firstNode.val];
      },

      maximum() {
        if (this.pairs.length === 0) return null;
        const nodes = this.baseNodes();
        const curFirst = this.ids[0] ?? null;
        const curLast = this.ids[this.ids.length - 1] ?? null;
        const curSize = this.pairs.length;
        const lastNode = nodes[nodes.length - 1];
        const snaps = [];

        snaps.push(
          this.snapshot(
            `maximum(): reading dict.last in O(1).`,
            nodes,
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              flashLast: true,
              greenRefs: ['last'],
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `maximum() -> (${lastNode.key}, "${lastNode.val}").`,
            nodes.map(n => (n.id === lastNode.id ? { ...n, flashKey: true, flashVal: true } : n)),
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              greenRefs: ['last', 'elem:' + lastNode.id, 'key:' + lastNode.id, 'val:' + lastNode.id],
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `maximum() = (${lastNode.key}, "${lastNode.val}"). Ready.`,
            nodes,
            { firstId: curFirst, lastId: curLast, size: curSize, visualOnly: true }
          )
        );

        this.viz.enqueue(snaps);
        return [lastNode.key, lastNode.val];
      },

      iterate() {
        if (this.pairs.length === 0) return;
        const nodes = this.baseNodes();
        const curFirst = this.ids[0] ?? null;
        const curLast = this.ids[this.ids.length - 1] ?? null;
        const curSize = this.pairs.length;
        const baseIterY = VISUAL.finder.y;
        const iterXForNode = node => (node ? node.x - 40 : (nodes[nodes.length - 1]?.x ?? VISUAL.list.originX) + 90);

        const snaps = [
          this.snapshot('Starting SortedLinkedDictionaryIterator...', nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize
          })
        ];

        let iterator = {
          x: iterXForNode(nodes[0]),
          y: baseIterY,
          target: UNINITIALIZED,
          current: UNINITIALIZED
        };

        snaps.push(
          this.snapshot('Iterator created with uninitialized current.', nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            iterator,
            pause: true
          })
        );

        // dict.first -> iterator.current
        snaps.push(
          this.snapshot('dict.first is going to initialize iterator.current.', nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            iterator,
            greenRefs: ['first'],
            flashFirst: true,
            pause: true
          })
        );

        const initializedIterator = { ...iterator, target: curFirst, current: curFirst };
        snaps.push(
          this.snapshot(
            curFirst == null
              ? 'iterator.current now stores null.'
              : 'iterator.current now references the first node.',
            nodes,
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              iterator: initializedIterator,
              flashIteratorCurrent: true,
              redRefs: ['iterator:current'],
              pause: true
            }
          )
        );
        iterator = initializedIterator;

        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const nextIdVal = nodes[i + 1]?.id ?? null;
          const nextNode = nodes[i + 1] ?? null;

          snaps.push(
            this.snapshot(
              `next() returns (${n.key}, "${n.val}").`,
              nodes.map(nd => (nd.id === n.id ? { ...nd, flashKey: true, flashVal: true } : nd)),
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                iterator,
                greenRefs: ['iterator:current', 'elem:' + n.id, 'key:' + n.id, 'val:' + n.id],
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot('current.next is going to be read to update iterator.current.', nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              iterator,
              greenRefs: ['iterator:current', 'next:' + n.id],
              pause: true
            })
          );

          const nextIterator = { ...iterator, target: nextIdVal, current: nextIdVal };
          snaps.push(
            this.snapshot(
              nextIdVal == null
                ? 'iterator.current now stores null.'
                : 'iterator.current now references current.next.',
              nodes,
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                iterator: nextIterator,
                flashIteratorCurrent: true,
                redRefs: ['iterator:current'],
                pause: true
              }
            )
          );
          iterator = nextIterator;

          iterator = { ...iterator, x: iterXForNode(nextNode), y: baseIterY };
          snaps.push(
            this.snapshot('Visualization only: iterator repositioned.', nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              iterator
            })
          );
        }

        snaps.push(
          this.snapshot('Iteration complete (iterator.current == null).', nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            iterator,
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Iteration complete over ${nodes.length} entries. Iterator reclaimed.`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            iterator: { ...iterator, cross: true },
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Iterated over ${nodes.length} entries. Ready.`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            visualOnly: true
          })
        );

        this.viz.enqueue(snaps);
      },

      clear() {
        if (this.pairs.length === 0) return;
        const nodes = this.baseNodes();
        const snaps = [];

        snaps.push(
          this.snapshot(
            `Clearing dictionary: dict.first and dict.last set to null, size set to 0.`,
            nodes,
            {
              firstId: null,
              lastId: null,
              size: 0,
              flashFirst: true,
              flashLast: true,
              flashSize: true,
              redRefs: ['first', 'last'],
              preserveLinks: true,
              pause: true
            }
          )
        );

        // GC one by one from left to right (matching SortedLinkedSet)
        let remaining = nodes.map(n => ({ ...n }));
        for (const orig of nodes) {
          snaps.push(
            this.snapshot(
              `Node(${orig.key}) and its Entry are unreachable; eligible for GC.`,
              remaining.map(n =>
                n.id === orig.id ? { ...n, flashNodeCross: true, flashEntryCross: true } : n
              ),
              {
                firstId: null,
                lastId: null,
                size: 0,
                preserveLinks: true,
                pause: true
              }
            )
          );
          remaining = remaining.filter(n => n.id !== orig.id);
          snaps.push(
            this.snapshot(
              `Visualization only: Node(${orig.key}) reclaimed by GC.`,
              remaining,
              {
                firstId: null,
                lastId: null,
                size: 0,
                preserveLinks: true
              }
            )
          );
        }

        this.pairs = [];
        this.ids = [];
        snaps.push(
          this.snapshot('Dictionary is now empty.', [], {
            firstId: null,
            lastId: null,
            size: 0,
            visualOnly: true
          })
        );
        this.viz.enqueue(snaps);
      },

      random() {
        const words = ['ant', 'bee', 'cat', 'dog', 'elk', 'fox', 'gnu', 'owl', 'pig', 'ram', 'sea', 'sun', 'sky', 'yak'];
        const count = 3 + Math.floor(Math.random() * 3); // 3 to 5
        const chosenKeys = new Set();
        while (chosenKeys.size < count) {
          chosenKeys.add((1 + Math.floor(Math.random() * 19)) * 5); // 5, 10, ..., 95
        }
        const sortedKeys = [...chosenKeys].sort((a, b) => a - b);
        const newPairs = sortedKeys.map((k, i) => [k, words[(k + i) % words.length]]);
        const newIds = newPairs.map(() => nextId++);

        this.pairs = newPairs;
        this.ids = newIds;

        const nodes = this.baseNodes(newPairs, newIds);
        const snaps = [
          this.snapshot(
            `Populated with ${count} random entries in sorted order.`,
            nodes,
            { firstId: newIds[0], lastId: newIds[newIds.length - 1], size: count, pause: true }
          )
        ];
        this.viz.enqueue(snaps);
      }
    };

    return model;
  };

  domain.createInitialState = createInitialState;
})(globalThis);
