(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkedbag = domains.sortedlinkedbag || {});

  const UNINITIALIZED = '__UNINITIALIZED__';

  const VISUAL = (() => {
    const S = AlgoStruct.core.VISUAL_STANDARD;
    const CELL = S.cell;
    const NW = S.nodeW;
    return Object.freeze({
      node: Object.freeze({
        cell: CELL,
        width: NW,
        step: 175,
        entryOffsetY: -100,
        boxOffsetY: -198,
        elemBoxOffsetX: 0,
        elemBoxWidth: CELL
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

  // Initial sorted distinct elements paired with positive occurrence counts
  const INITIAL_ENTRIES = [
    [10, 2],
    [20, 1],
    [35, 3]
  ];

  function createInitialState() {
    return {
      entries: INITIAL_ENTRIES.map(e => [...e]),
      ids: [1, 2, 3],
      nextId: 4
    };
  }

  domain.createEmptyState = function (nextId = 1) {
    return {
      entries: [],
      ids: [],
      nextId
    };
  };

  function relink(nodes) {
    nodes.forEach((n, i) => {
      n.next = i < nodes.length - 1 ? nodes[i + 1].id : null;
    });
  }

  function totalSize(entries) {
    return (entries || []).reduce((acc, e) => acc + (e[1] || 0), 0);
  }

  domain.createModel = function (state = createInitialState()) {
    let nextId = state.nextId || 1;

    const model = {
      entries: (state.entries || []).map(e => [Number(e[0]), Math.max(1, parseInt(e[1], 10) || 1)]),
      ids: [...(state.ids || [])],
      history: [],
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
          entries: this.entries.map(e => [...e]),
          ids: [...this.ids],
          nextId
        };
      },

      totalCount(entries = this.entries) {
        return totalSize(entries);
      },

      baseNodes(entries = this.entries, ids = this.ids, shift = 0, y = null) {
        const yy = y ?? this.viz.base().y;
        return entries.map((entry, i) => {
          const id = ids[i];
          const elem = entry[0];
          const count = entry[1];
          return {
            id,
            elem,
            count,
            x: VISUAL.list.originX + shift + i * VISUAL.node.step,
            y: yy,
            next: i < ids.length - 1 ? ids[i + 1] : null,
            entryId: 'entry:' + id,
            elemBoxId: 'key:' + id
          };
        });
      },

      snapshot(text, nodes, extra = {}) {
        nodes = nodes.map(n => ({ ...n }));
        if (!extra.preserveLinks) relink(nodes);
        const originalText = String(text ?? '');
        const visualOnly =
          extra.visualOnly !== undefined ? !!extra.visualOnly : /^\s*Visualization only:/i.test(originalText);
        const cleanText = originalText.replace(/^\s*Visualization only:\s*/i, '');
        const defaultSize = totalSize(nodes.map(n => [n.elem, n.count]));
        return {
          nodes,
          firstId: extra.firstId !== undefined ? extra.firstId : (nodes[0]?.id ?? null),
          lastId: extra.lastId !== undefined ? extra.lastId : (nodes[nodes.length - 1]?.id ?? null),
          size: extra.size !== undefined ? extra.size : defaultSize,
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
       * Runs Finder (previous, current, found) across sorted unique nodes.
       */
      runFinder(targetElem, nodes, size, firstId, lastId = nodes[nodes.length - 1]?.id ?? null) {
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
            `Finder created to search ${targetElem}: previous = null, current uninitialized.`,
            nodes,
            { firstId, lastId, size, finder, pause: true }
          )
        );

        const initializedFinder = { ...finder, current: firstId };
        snaps.push(
          this.snapshot(
            firstId == null
              ? 'bag.first is null. finder.current initialized to null.'
              : 'bag.first is read to initialize finder.current.',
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
          if (!cn || cn.elem >= targetElem) break;

          const nextPrevFinder = { ...finder, previous: cur };
          snaps.push(
            this.snapshot(
              `finder.current.elem.element (${cn.elem}) < ${targetElem}. Advancing: previous = current.`,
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

          const nextFinder = { ...finder, current: cn.next };
          snaps.push(
            this.snapshot(`finder.current advances to previous.next.`, nodes, {
              firstId,
              lastId,
              size,
              finder: nextFinder,
              flashFinderCur: true,
              greenRefs: ['next:' + cn.id],
              pause: true
            })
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
        const found = Boolean(cn && cn.elem === targetElem);
        finder = { ...finder, found };

        snaps.push(
          this.snapshot(
            `Finder stops: ${found ? `current element == ${targetElem}` : cn ? `current element (${cn.elem}) > ${targetElem}` : 'current is null'}; found = ${found}.`,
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

      insert(targetElem) {
        if (typeof targetElem !== 'number' || isNaN(targetElem)) return;

        const curEntries = this.entries.map(e => [...e]);
        const curIds = [...this.ids];
        const curFirst = curIds[0] ?? null;
        const curLast = curIds[curIds.length - 1] ?? null;
        const curSize = totalSize(curEntries);
        const nodes = this.baseNodes(curEntries, curIds);

        const res = this.runFinder(targetElem, nodes, curSize, curFirst, curLast);
        const snaps = [...res.snaps];
        const finder = res.finder;

        if (res.found) {
          // Element already exists: increment its occurrence count and bag.size
          const idx = curEntries.findIndex(e => e[0] === targetElem);
          const targetNode = nodes.find(n => n.id === res.cur);
          const newCount = curEntries[idx][1] + 1;

          snaps.push(
            this.snapshot(
              `Element ${targetElem} found. Reading current count (${targetNode.count}).`,
              nodes,
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                greenRefs: ['finder:current', 'elem:' + targetNode.id, 'count:' + targetNode.id],
                pause: true
              }
            )
          );

          curEntries[idx][1] = newCount;
          targetNode.count = newCount;

          snaps.push(
            this.snapshot(
              `Incremented occurrences of ${targetElem} to ${newCount}.`,
              nodes.map(n => (n.id === targetNode.id ? { ...n, flashCount: true } : n)),
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                redRefs: ['count:' + targetNode.id],
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Incrementing bag.size to ${curSize + 1}.`,
              nodes,
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize + 1,
                finder,
                flashSize: true,
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(`Operation complete. Finder reclaimed by garbage collector.`, nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize + 1,
              finder,
              crossFinder: true,
              preserveLinks: true,
              pause: true
            })
          );

          snaps.push(
            this.snapshot(
              `Inserted ${targetElem} (count = ${newCount}). Ready.`,
              nodes,
              { firstId: curFirst, lastId: curLast, size: curSize + 1, visualOnly: true }
            )
          );

          this.entries = curEntries;
          this.viz.enqueue(snaps);
          return;
        }

        // Element not found: allocate new Node + inner [elemPtr | count=1] + Element box
        const newId = nextId++;
        const newEntry = [targetElem, 1];

        let insertIdx = 0;
        while (insertIdx < curEntries.length && curEntries[insertIdx][0] < targetElem) {
          insertIdx++;
        }

        nodes.forEach((n, i) => {
          if (i >= insertIdx) n.x += VISUAL.node.step;
        });

        const newX = VISUAL.list.originX + insertIdx * VISUAL.node.step;
        const newY = VISUAL.list.originY + VISUAL.list.tempNodeYOffset;

        const newNode = {
          id: newId,
          elem: targetElem,
          count: 1,
          x: newX,
          y: newY,
          next: null,
          entryId: 'entry:' + newId,
          elemBoxId: 'key:' + newId,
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
            `Element ${targetElem} not found. Allocating newNode with Entry(${targetElem}, count = 1).`,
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
              : `newNode.next assigned to finder.current (node ${targetElem} -> ${nodes.find(n => n.id === res.cur)?.elem}).`,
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

        // Link previous.next = newNode or bag.first = newNode
        const updatedFirst = res.prev == null ? newId : curFirst;
        if (res.prev == null) {
          snaps.push(
            this.snapshot(`previous is null: bag.first updated to reference newNode.`, [...nodes, newNode], {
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
            })
          );
        } else {
          const prevNode = nodes.find(n => n.id === res.prev);
          if (prevNode) prevNode.next = newId;
          snaps.push(
            this.snapshot(`previous.next updated to reference newNode.`, [...nodes, newNode], {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              finder: shiftedFinder,
              newNodeVar,
              greenRefs: ['var:newNode', 'next:' + res.prev],
              preserveLinks: true,
              pause: true
            })
          );
        }

        const updatedLast = res.cur == null ? newId : curLast;
        if (res.cur == null) {
          snaps.push(
            this.snapshot(`current is null: bag.last updated to reference newNode.`, [...nodes, newNode], {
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
            })
          );
        }

        curEntries.splice(insertIdx, 0, newEntry);
        curIds.splice(insertIdx, 0, newId);
        this.entries = curEntries;
        this.ids = curIds;

        const finalNodes = this.baseNodes(curEntries, curIds);
        snaps.push(
          this.snapshot(`Incrementing bag.size: size = ${curSize + 1}.`, finalNodes, {
            firstId: curIds[0],
            lastId: updatedLast,
            size: curSize + 1,
            finder: shiftedFinder,
            newNodeVar,
            flashSize: true,
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Operation complete. Local variables finder and newNode leave stack (GC).`, finalNodes, {
            firstId: curIds[0],
            lastId: updatedLast,
            size: curSize + 1,
            finder: shiftedFinder,
            crossFinder: true,
            newNodeVar: { ...newNodeVar, cross: true },
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Inserted ${targetElem} (count = 1). Ready.`, finalNodes, {
            firstId: curIds[0],
            lastId: updatedLast,
            size: curSize + 1,
            visualOnly: true
          })
        );

        this.viz.enqueue(snaps);
      },

      delete(targetElem) {
        if (typeof targetElem !== 'number' || isNaN(targetElem)) return;
        if (this.entries.length === 0) return;

        const curEntries = this.entries.map(e => [...e]);
        const curIds = [...this.ids];
        const curFirst = curIds[0] ?? null;
        const curLast = curIds[curIds.length - 1] ?? null;
        const curSize = totalSize(curEntries);
        const nodes = this.baseNodes(curEntries, curIds);

        const res = this.runFinder(targetElem, nodes, curSize, curFirst, curLast);
        const snaps = [...res.snaps];
        const finder = res.finder;

        if (!res.found) {
          snaps.push(
            this.snapshot(`Element ${targetElem} not found in bag. No deletion performed.`, nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              finder,
              crossFinder: true,
              pause: true
            })
          );
          snaps.push(
            this.snapshot(`Element ${targetElem} not found. Ready.`, nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              visualOnly: true
            })
          );
          this.viz.enqueue(snaps);
          return;
        }

        const idx = curEntries.findIndex(e => e[0] === targetElem);
        const targetNode = nodes.find(n => n.id === res.cur);
        const oldCount = curEntries[idx][1];
        const newCount = oldCount - 1;

        // Case 1: Multiple occurrences remain -> decrement count and bag.size; node stays in list
        if (newCount > 0) {
          curEntries[idx][1] = newCount;
          targetNode.count = newCount;

          snaps.push(
            this.snapshot(
              `Decrementing occurrences of ${targetElem} from ${oldCount} to ${newCount}.`,
              nodes.map(n => (n.id === targetNode.id ? { ...n, flashCount: true } : n)),
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                greenRefs: ['finder:current', 'elem:' + targetNode.id],
                redRefs: ['count:' + targetNode.id],
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(`Decrementing bag.size: size = ${curSize - 1}.`, nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize - 1,
              finder,
              flashSize: true,
              pause: true
            })
          );

          snaps.push(
            this.snapshot(`Operation complete. Finder reclaimed by garbage collector.`, nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize - 1,
              finder,
              crossFinder: true,
              preserveLinks: true,
              pause: true
            })
          );

          snaps.push(
            this.snapshot(`Deleted one copy of ${targetElem} (count = ${newCount}). Ready.`, nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize - 1,
              visualOnly: true
            })
          );

          this.entries = curEntries;
          this.viz.enqueue(snaps);
          return;
        }

        // Case 2: Count reaches 0 -> decrement count to 0, unlink node, GC Finder first, then GC unreachable node
        targetNode.count = 0;
        snaps.push(
          this.snapshot(
            `Decrementing occurrences of ${targetElem} from 1 to 0. Node will be removed.`,
            nodes.map(n => (n.id === targetNode.id ? { ...n, flashCount: true } : n)),
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              finder,
              greenRefs: ['finder:current', 'elem:' + targetNode.id],
              redRefs: ['count:' + targetNode.id],
              preserveLinks: true,
              pause: true
            }
          )
        );

        const nextTargetId = targetNode ? targetNode.next : null;
        const updatedFirst = res.prev == null ? nextTargetId : curFirst;
        const deletingLast = nextTargetId == null;
        const updatedLast = deletingLast ? (res.prev ?? null) : curLast;

        if (res.prev == null) {
          snaps.push(
            this.snapshot(`Deleting head node (${targetElem}): bag.first updated to current.next.`, nodes, {
              firstId: nextTargetId,
              lastId: curLast,
              size: curSize,
              finder,
              flashFirst: true,
              detourFirst: nextTargetId != null,
              redRefs: ['first'],
              preserveLinks: true,
              pause: true
            })
          );
        } else {
          const prevNode = nodes.find(n => n.id === res.prev);
          if (prevNode) {
            prevNode.next = nextTargetId;
            prevNode.detourNext = nextTargetId != null;
          }
          snaps.push(
            this.snapshot(`previous.next updated to bypass current (current.next).`, nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              finder,
              detourPrevId: res.prev,
              detourTargetId: nextTargetId,
              greenRefs: ['next:' + res.prev],
              preserveLinks: true,
              pause: true
            })
          );
        }

        if (deletingLast) {
          snaps.push(
            this.snapshot(
              res.prev == null
                ? `Deleted the only node: bag.last updated to null.`
                : `Deleting tail node (${targetElem}): bag.last updated to previous.`,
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

        const detourMeta = {
          detourFirst: res.prev == null && nextTargetId != null,
          detourPrevId: res.prev != null ? res.prev : undefined,
          detourTargetId: res.prev != null ? nextTargetId : undefined
        };

        snaps.push(
          this.snapshot(`Decrementing bag.size: size = ${curSize - 1}.`, nodes, {
            firstId: updatedFirst,
            lastId: updatedLast,
            size: curSize - 1,
            finder,
            ...detourMeta,
            flashSize: true,
            preserveLinks: true,
            pause: true
          })
        );

        // Reclaim Finder FIRST while targetNode is still intact so finder.current stays valid
        snaps.push(
          this.snapshot(`Method returns; Finder leaves call stack and is reclaimed by GC.`, nodes, {
            firstId: updatedFirst,
            lastId: updatedLast,
            size: curSize - 1,
            finder,
            crossFinder: true,
            ...detourMeta,
            preserveLinks: true,
            pause: true
          })
        );

        // Now targetNode, its [elem | count] struct, and its Element box are unreachable -> mark for GC
        if (targetNode) {
          targetNode.flashNodeCross = true;
          targetNode.flashEntryCross = true;
        }
        snaps.push(
          this.snapshot(`Node for ${targetElem} and its struct/element are unreachable (eligible for GC).`, nodes, {
            firstId: updatedFirst,
            lastId: updatedLast,
            size: curSize - 1,
            ...detourMeta,
            preserveLinks: true,
            pause: true
          })
        );

        curEntries.splice(idx, 1);
        curIds.splice(idx, 1);
        this.entries = curEntries;
        this.ids = curIds;

        const finalNodes = this.baseNodes(curEntries, curIds);
        const finalFirst = curIds[0] ?? null;
        const finalLast = curIds[curIds.length - 1] ?? null;

        snaps.push(
          this.snapshot(`Removed ${targetElem} (count reached 0). Ready.`, finalNodes, {
            firstId: finalFirst,
            lastId: finalLast,
            size: curSize - 1,
            visualOnly: true
          })
        );

        this.viz.enqueue(snaps);
      },

      occurrences(targetElem) {
        if (typeof targetElem !== 'number' || isNaN(targetElem)) return 0;
        const curEntries = this.entries.map(e => [...e]);
        const curIds = [...this.ids];
        const curFirst = curIds[0] ?? null;
        const curLast = curIds[curIds.length - 1] ?? null;
        const curSize = totalSize(curEntries);
        const nodes = this.baseNodes(curEntries, curIds);

        const res = this.runFinder(targetElem, nodes, curSize, curFirst, curLast);
        const snaps = [...res.snaps];
        const finder = res.finder;
        let resultCount = 0;

        if (res.found) {
          const cn = nodes.find(n => n.id === res.cur);
          resultCount = cn ? cn.count : 0;
          snaps.push(
            this.snapshot(
              `occurrences(${targetElem}) -> ${resultCount}.`,
              nodes.map(n => (cn && n.id === cn.id ? { ...n, flashCount: true } : n)),
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                finder,
                greenRefs: cn ? ['finder:current', 'elem:' + cn.id, 'count:' + cn.id] : [],
                pause: true
              }
            )
          );
        } else {
          snaps.push(
            this.snapshot(`occurrences(${targetElem}) -> 0 (not in bag).`, nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              finder,
              pause: true
            })
          );
        }

        snaps.push(
          this.snapshot(`Operation complete. Finder reclaimed by garbage collector.`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            finder,
            crossFinder: true,
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`occurrences(${targetElem}) = ${resultCount}. Ready.`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            visualOnly: true
          })
        );

        this.viz.enqueue(snaps);
        return resultCount;
      },

      minimum() {
        if (this.entries.length === 0) return null;
        const nodes = this.baseNodes();
        const curFirst = this.ids[0] ?? null;
        const curLast = this.ids[this.ids.length - 1] ?? null;
        const curSize = totalSize(this.entries);
        const firstNode = nodes[0];
        const snaps = [];

        snaps.push(
          this.snapshot(`minimum(): reading bag.first in O(1).`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            flashFirst: true,
            greenRefs: ['first'],
            pause: true
          })
        );

        snaps.push(
          this.snapshot(
            `minimum() -> ${firstNode.elem} (${firstNode.count}x).`,
            nodes.map(n => (n.id === firstNode.id ? { ...n, flashKey: true, flashCount: true } : n)),
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              greenRefs: ['first', 'elem:' + firstNode.id, 'key:' + firstNode.id, 'count:' + firstNode.id],
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(`minimum() = ${firstNode.elem}. Ready.`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            visualOnly: true
          })
        );

        this.viz.enqueue(snaps);
        return firstNode.elem;
      },

      maximum() {
        if (this.entries.length === 0) return null;
        const nodes = this.baseNodes();
        const curFirst = this.ids[0] ?? null;
        const curLast = this.ids[this.ids.length - 1] ?? null;
        const curSize = totalSize(this.entries);
        const lastNode = nodes[nodes.length - 1];
        const snaps = [];

        snaps.push(
          this.snapshot(`maximum(): reading bag.last in O(1).`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            flashLast: true,
            greenRefs: ['last'],
            pause: true
          })
        );

        snaps.push(
          this.snapshot(
            `maximum() -> ${lastNode.elem} (${lastNode.count}x).`,
            nodes.map(n => (n.id === lastNode.id ? { ...n, flashKey: true, flashCount: true } : n)),
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              greenRefs: ['last', 'elem:' + lastNode.id, 'key:' + lastNode.id, 'count:' + lastNode.id],
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(`maximum() = ${lastNode.elem}. Ready.`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            visualOnly: true
          })
        );

        this.viz.enqueue(snaps);
        return lastNode.elem;
      },

      iterate() {
        const nodes = this.baseNodes();
        const curFirst = this.ids[0] ?? null;
        const curLast = this.ids[this.ids.length - 1] ?? null;
        const curSize = totalSize(this.entries);
        const baseIterY = VISUAL.finder.y;
        const iterXForNode = node =>
          node ? node.x - 10 : (nodes[nodes.length - 1]?.x ?? VISUAL.list.originX) + 120;

        const snaps = [
          this.snapshot('Starting SortedLinkedBagIterator...', nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize
          })
        ];

        let iterator = {
          x: iterXForNode(nodes[0]),
          y: baseIterY,
          current: UNINITIALIZED,
          copies: UNINITIALIZED
        };

        snaps.push(
          this.snapshot('Iterator created: current and copies are uninitialized.', nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            iterator,
            pause: true
          })
        );

        // bag.first -> iterator.current
        const afterFirstCur = { ...iterator, current: curFirst, copies: curFirst == null ? 0 : UNINITIALIZED };
        snaps.push(
          this.snapshot(
            curFirst == null
              ? 'bag.first is null: iterator.current = null, copies = 0.'
              : 'bag.first is read to initialize iterator.current.',
            nodes,
            {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              iterator: afterFirstCur,
              greenRefs: ['first'],
              redRefs: ['iterator:current'],
              flashFirst: true,
              flashIteratorCurrent: true,
              pause: true
            }
          )
        );
        iterator = afterFirstCur;

        if (nodes.length > 0) {
          const n0 = nodes[0];
          const initCopies = { ...iterator, copies: n0.count };
          snaps.push(
            this.snapshot(`Reading current node count (${n0.count}) into iterator.copies.`, nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              iterator: initCopies,
              greenRefs: ['iterator:current', 'elem:' + n0.id, 'count:' + n0.id],
              flashIteratorCopies: true,
              pause: true
            })
          );
          iterator = initCopies;
        }

        const yielded = [];

        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const nextNode = nodes[i + 1] ?? null;
          const nextIdVal = nextNode?.id ?? null;

          // Emit each remaining copy of n.elem before advancing iterator.current
          for (let k = n.count; k >= 1; k--) {
            const copyNum = n.count - k + 1;
            yielded.push(n.elem);

            snaps.push(
              this.snapshot(
                `next() returns ${n.elem} (copy ${copyNum} of ${n.count}).`,
                nodes.map(nd => (nd.id === n.id ? { ...nd, flashKey: true } : nd)),
                {
                  firstId: curFirst,
                  lastId: curLast,
                  size: curSize,
                  iterator,
                  greenRefs: ['iterator:current', 'elem:' + n.id, 'key:' + n.id],
                  pause: true
                }
              )
            );

            const remAfter = k - 1;
            iterator = { ...iterator, copies: remAfter };
            snaps.push(
              this.snapshot(
                remAfter > 0
                  ? `Decrementing copies remaining for ${n.elem}: copies = ${remAfter}. Staying on same node.`
                  : `All ${n.count} copies of ${n.elem} yielded (copies = 0). Ready to advance current.`,
                nodes,
                {
                  firstId: curFirst,
                  lastId: curLast,
                  size: curSize,
                  iterator,
                  flashIteratorCopies: true,
                  redRefs: ['iterator:copies'],
                  pause: true
                }
              )
            );
          }

          // Advance iterator.current = current.next
          snaps.push(
            this.snapshot('copies == 0: reading current.next to advance iterator.current.', nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              iterator,
              greenRefs: ['iterator:current', 'next:' + n.id],
              pause: true
            })
          );

          const nextCurIterator = { ...iterator, current: nextIdVal };
          snaps.push(
            this.snapshot(
              nextIdVal == null
                ? 'iterator.current now stores null (hasNext() == false).'
                : `iterator.current advances to next node (${nextNode.elem}).`,
              nodes,
              {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                iterator: nextCurIterator,
                flashIteratorCurrent: true,
                redRefs: ['iterator:current'],
                pause: true
              }
            )
          );
          iterator = nextCurIterator;

          iterator = { ...iterator, x: iterXForNode(nextNode), y: baseIterY };
          snaps.push(
            this.snapshot('Visualization only: iterator repositioned.', nodes, {
              firstId: curFirst,
              lastId: curLast,
              size: curSize,
              iterator
            })
          );

          if (nextNode) {
            iterator = { ...iterator, copies: nextNode.count };
            snaps.push(
              this.snapshot(`Loading occurrences of ${nextNode.elem}: iterator.copies = ${nextNode.count}.`, nodes, {
                firstId: curFirst,
                lastId: curLast,
                size: curSize,
                iterator,
                greenRefs: ['iterator:current', 'elem:' + nextNode.id, 'count:' + nextNode.id],
                flashIteratorCopies: true,
                redRefs: ['iterator:copies'],
                pause: true
              })
            );
          }
        }

        snaps.push(
          this.snapshot(`Iteration complete (current == null, yielded [${yielded.join(', ')}]).`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            iterator,
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Iteration complete (${yielded.length} total elements). Iterator reclaimed.`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            iterator: { ...iterator, cross: true },
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Iterated over ${yielded.length} elements. Ready.`, nodes, {
            firstId: curFirst,
            lastId: curLast,
            size: curSize,
            visualOnly: true
          })
        );

        this.viz.enqueue(snaps);
        return yielded;
      },

      clear() {
        if (this.entries.length === 0) return;
        const nodes = this.baseNodes();
        const snaps = [];

        snaps.push(
          this.snapshot(`Clearing bag: bag.first and bag.last set to null, size set to 0.`, nodes, {
            firstId: null,
            lastId: null,
            size: 0,
            flashFirst: true,
            flashLast: true,
            flashSize: true,
            redRefs: ['first', 'last'],
            preserveLinks: true,
            pause: true
          })
        );

        let remaining = nodes.map(n => ({ ...n }));
        for (const orig of nodes) {
          snaps.push(
            this.snapshot(
              `Node(${orig.elem}, count=${orig.count}) and its struct/element are unreachable; eligible for GC.`,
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
            this.snapshot(`Visualization only: Node(${orig.elem}) reclaimed by GC.`, remaining, {
              firstId: null,
              lastId: null,
              size: 0,
              preserveLinks: true
            })
          );
        }

        this.entries = [];
        this.ids = [];
        snaps.push(
          this.snapshot('Bag is now empty.', [], {
            firstId: null,
            lastId: null,
            size: 0,
            visualOnly: true
          })
        );
        this.viz.enqueue(snaps);
      },

      random() {
        const nodeCount = 3 + Math.floor(Math.random() * 2); // 3 or 4 distinct elements
        const chosen = new Set();
        while (chosen.size < nodeCount) {
          chosen.add((1 + Math.floor(Math.random() * 14)) * 5); // 5, 10, ..., 70
        }
        const sortedElems = [...chosen].sort((a, b) => a - b);
        const newEntries = sortedElems.map(e => [e, 1 + Math.floor(Math.random() * 3)]);
        const newIds = newEntries.map(() => nextId++);

        this.entries = newEntries;
        this.ids = newIds;

        const total = totalSize(newEntries);
        const nodes = this.baseNodes(newEntries, newIds);
        const snaps = [
          this.snapshot(`Populated with ${nodeCount} distinct values (${total} total elements).`, nodes, {
            firstId: newIds[0],
            lastId: newIds[newIds.length - 1],
            size: total,
            pause: true
          })
        ];
        this.viz.enqueue(snaps);
      }
    };

    return model;
  };

  domain.createInitialState = createInitialState;
})(globalThis);
