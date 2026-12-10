(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedarraybag = domains.sortedarraybag || {});

  const S = AlgoStruct.core.VISUAL_STANDARD;

  const VISUAL = Object.freeze({
    cell: S.cell, // 58
    cellPitch: S.arrayPitch, // 62
    nodeW: S.nodeW, // 120
    nodeGap: S.nodeGap, // 4
    structX: 190,
    structY: 260,
    arrayX: 340,
    arrayY: 260,
    reallocNewArrayY: 382,
    entryY: 400,
    reallocEntryY: 560,
    entryStep: 150,
    entryBoxOffsetY: 100,
    elemOffsetX: 0,
    elemWidth: S.cell, // 58
    finderX: 190,
    finderY: 528,
    iterY: 65,
    searchPillBaseY: 152,
    searchPillStepY: 28,
    newEntryPtrY: 338
  });

  domain.VISUAL = VISUAL;

  const INITIAL_ENTRIES = [
    [10, 2],
    [20, 1],
    [35, 3]
  ];

  function totalSize(entries) {
    return (entries || []).reduce((acc, e) => acc + (e[1] || 0), 0);
  }

  function cloneState(state) {
    const raw = (state?.entries || []).map(e => [Number(e[0]), Math.max(1, parseInt(e[1], 10) || 1)]);
    return {
      entries: raw,
      ids: [...(state?.ids || [])],
      capacity: Math.max(2, state?.capacity ?? 6, raw.length),
      nextId: state?.nextId || 1
    };
  }

  function createEmptyState(capacity = 6, nextId = 1) {
    return {
      entries: [],
      ids: [],
      capacity: Math.max(2, capacity),
      nextId
    };
  }

  function createInitialState(capacity = 6) {
    return {
      entries: INITIAL_ENTRIES.map(e => [...e]),
      ids: [1, 2, 3],
      capacity: Math.max(INITIAL_ENTRIES.length, capacity),
      nextId: 4
    };
  }

  function buildEntries(entries, ids, y = VISUAL.entryY, slotXFn = null) {
    return entries.map((entry, i) => ({
      id: ids[i],
      elem: entry[0],
      count: entry[1],
      x: slotXFn ? slotXFn(i) : VISUAL.arrayX + i * VISUAL.entryStep,
      y
    }));
  }

  function buildSlots(ids, capacity, range = null) {
    return Array.from({ length: capacity }, (_, i) => ({
      i,
      entryId: i < ids.length ? ids[i] : null,
      inRange: Boolean(range && i >= range[0] && i <= range[1] && i < ids.length)
    }));
  }

  function buildSearchPills(left, right, mid) {
    const raw = [
      { label: 'left', index: left, fillKey: 'greenBg', colorKey: 'greenLabel' },
      ...(mid === null ? [] : [{ label: 'mid', index: mid, fillKey: 'purpleBg', colorKey: 'purple' }]),
      { label: 'right', index: right, fillKey: 'rangeBg', colorKey: 'orangeLabel' }
    ];
    const rowSpans = [];
    const indexHasArrow = new Set();
    return raw.map(p => {
      const text = `${p.label}=${p.index}`;
      const pillW = Math.max(50, Math.ceil(text.length * 7.6 + 14));
      const x = VISUAL.arrayX + p.index * VISUAL.cellPitch;
      const cx = x + VISUAL.cell / 2;
      const xMin = cx - pillW / 2 - 2;
      const xMax = cx + pillW / 2 + 2;
      let level = 0;
      while (
        rowSpans[level] &&
        rowSpans[level].some(sp => !(xMax <= sp.xMin || sp.xMax <= xMin))
      ) {
        level++;
      }
      if (!rowSpans[level]) rowSpans[level] = [];
      rowSpans[level].push({ xMin, xMax });
      const drawArrow = !indexHasArrow.has(p.index);
      indexHasArrow.add(p.index);
      return {
        id: 'searchBox:' + p.label,
        label: p.label,
        i: p.index,
        x,
        y: VISUAL.searchPillBaseY - level * VISUAL.searchPillStepY,
        fillKey: p.fillKey,
        colorKey: p.colorKey,
        hasArrow: drawArrow
      };
    });
  }

  domain.createEmptyState = createEmptyState;
  domain.createInitialState = createInitialState;

  domain.createModel = function createModel(initialState = createInitialState()) {
    const st = cloneState(initialState);
    let nextId = st.nextId;

    const model = {
      entries: st.entries,
      ids: st.ids,
      capacity: st.capacity,
      scenes: [],

      getState() {
        return {
          entries: this.entries.map(e => [...e]),
          ids: [...this.ids],
          capacity: this.capacity,
          nextId
        };
      },

      totalCount(entries = this.entries) {
        return totalSize(entries);
      },

      snapshot(text, slots, entries, extra = {}) {
        const originalText = String(text ?? '');
        const visualOnly =
          extra.visualOnly !== undefined
            ? Boolean(extra.visualOnly)
            : /^\s*Visualization only:/i.test(originalText);
        const cleanText = originalText.replace(/^\s*Visualization only:\s*/i, '');

        return {
          slots: slots.map(sl => ({ ...sl })),
          entries: entries.map(en => ({ ...en })),
          newSlots: extra.newSlots ? extra.newSlots.map(sl => ({ ...sl })) : null,
          capacity: extra.capacity ?? slots.length,
          distinctCount: extra.distinctCount !== undefined ? extra.distinctCount : entries.length,
          size: extra.size !== undefined ? extra.size : totalSize(this.entries),
          arrayY: extra.arrayY ?? VISUAL.arrayY,
          newArrayY: extra.newArrayY ?? VISUAL.reallocNewArrayY,
          elementsTarget: extra.elementsTarget || 'old',
          crossOldArray: Boolean(extra.crossOldArray),
          finder: extra.finder ? { ...extra.finder } : undefined,
          crossFinder: Boolean(extra.crossFinder),
          flashFinder: extra.flashFinder || null,
          searchBoxes: extra.searchBoxes ? extra.searchBoxes.map(b => ({ ...b })) : [],
          searchCompare: extra.searchCompare ? { ...extra.searchCompare } : null,
          newEntryVar: extra.newEntryVar ? { ...extra.newEntryVar } : undefined,
          iterator: extra.iterator ? { ...extra.iterator } : undefined,
          flashIteratorIndex: Boolean(extra.flashIteratorIndex),
          flashIteratorCopies: Boolean(extra.flashIteratorCopies),
          greenSlots: extra.greenSlots ? [...extra.greenSlots] : [],
          redSlots: extra.redSlots ? [...extra.redSlots] : [],
          greenNewSlots: extra.greenNewSlots ? [...extra.greenNewSlots] : [],
          redNewSlots: extra.redNewSlots ? [...extra.redNewSlots] : [],
          greenRefs: extra.greenRefs ? [...extra.greenRefs] : [],
          redRefs: extra.redRefs ? [...extra.redRefs] : [],
          flashElements: Boolean(extra.flashElements),
          flashSize: Boolean(extra.flashSize),
          flashSlots: extra.flashSlots ? [...extra.flashSlots] : [],
          flashNewSlots: extra.flashNewSlots ? [...extra.flashNewSlots] : [],
          pause: extra.pause !== undefined ? extra.pause : false,
          visualOnly,
          text: cleanText || 'Ready.'
        };
      },

      showCurrent(text = 'Ready.') {
        const entries = buildEntries(this.entries, this.ids);
        const slots = buildSlots(this.ids, this.capacity);
        this.scenes = [
          this.snapshot(text, slots, entries, {
            size: totalSize(this.entries),
            distinctCount: this.entries.length,
            visualOnly: true
          })
        ];
      },

      /**
       * Binary-search Finder with left, mid, right pills above the array,
       * [left..right] range shading, and comparison callout beneath the inspected element.
       */
      runFinder(targetElem, rawEntries, ids, capacity) {
        const snaps = [];
        const entries = buildEntries(rawEntries, ids);
        const distinctCount = rawEntries.length;
        const bagSize = totalSize(rawEntries);
        let left = 0;
        let right = distinctCount - 1;
        let mid = null;
        let finder = {
          x: VISUAL.finderX,
          y: VISUAL.finderY,
          found: null,
          index: null
        };

        const emit = (txt, extra = {}) => {
          const slots = buildSlots(ids, capacity, extra.range !== undefined ? extra.range : [left, right]);
          snaps.push(
            this.snapshot(txt, slots, entries, {
              size: bagSize,
              distinctCount,
              finder,
              searchBoxes: extra.searchBoxes !== undefined ? extra.searchBoxes : buildSearchPills(left, right, mid),
              pause: true,
              ...extra
            })
          );
        };

        if (distinctCount === 0) {
          emit(`Finder created for ${targetElem}; bag is empty (range [0 .. -1]).`, {
            flashFinder: 'left'
          });
          finder = { ...finder, found: false, index: 0 };
          emit(`Binary search ends: ${targetElem} not found; insertion index = 0.`, {
            flashFinder: 'found',
            range: null
          });
          return { snaps, found: false, index: 0, finder };
        }

        emit(`Finder created for ${targetElem}; binary search starts on [0 .. ${distinctCount - 1}].`, {
          flashFinder: 'left'
        });

        while (left <= right) {
          mid = left + Math.floor((right - left) / 2);
          const midElem = rawEntries[mid][0];
          const midId = ids[mid];
          const midEntry = entries[mid];

          emit(`mid = ${mid} (checking elements[${mid}].elem = ${midElem}).`, {
            flashFinder: 'mid',
            greenSlots: [mid],
            greenRefs: [`elem:${midId}`],
            searchCompare: {
              cx: midEntry.x + VISUAL.nodeW / 2,
              topY: midEntry.y + VISUAL.entryBoxOffsetY + VISUAL.cell + 14,
              text: `${targetElem} ? ${midElem}`,
              kind: 'check'
            }
          });

          if (targetElem === midElem) {
            finder = { ...finder, found: true, index: mid };
            emit(`Match! elements[${mid}].elem == ${targetElem}. found = true, index = ${mid}.`, {
              flashFinder: 'found',
              greenSlots: [mid],
              greenRefs: [`elem:${midId}`],
              searchCompare: {
                cx: midEntry.x + VISUAL.nodeW / 2,
                topY: midEntry.y + VISUAL.entryBoxOffsetY + VISUAL.cell + 14,
                text: `${targetElem} == ${midElem} ✓`,
                kind: 'match'
              }
            });
            return { snaps, found: true, index: mid, finder };
          } else if (targetElem > midElem) {
            emit(`${targetElem} > ${midElem}: discard left half, updating left = ${mid + 1}.`, {
              greenSlots: [mid],
              greenRefs: [`elem:${midId}`],
              searchCompare: {
                cx: midEntry.x + VISUAL.nodeW / 2,
                topY: midEntry.y + VISUAL.entryBoxOffsetY + VISUAL.cell + 14,
                text: `${targetElem} > ${midElem} →`,
                kind: 'right'
              }
            });
            left = mid + 1;
            emit(`Search range narrowed to [${left} .. ${right}].`, {
              flashFinder: 'left'
            });
          } else {
            emit(`${targetElem} < ${midElem}: discard right half, updating right = ${mid - 1}.`, {
              greenSlots: [mid],
              greenRefs: [`elem:${midId}`],
              searchCompare: {
                cx: midEntry.x + VISUAL.nodeW / 2,
                topY: midEntry.y + VISUAL.entryBoxOffsetY + VISUAL.cell + 14,
                text: `${targetElem} < ${midElem} ←`,
                kind: 'left'
              }
            });
            right = mid - 1;
            emit(`Search range narrowed to [${left} .. ${right}].`, {
              flashFinder: 'right'
            });
          }
        }

        finder = { ...finder, found: false, index: left };
        emit(`left (${left}) > right (${right}): ${targetElem} not found; found = false, index = ${left}.`, {
          flashFinder: 'index',
          range: null
        });
        return { snaps, found: false, index: left, finder };
      },

      insert(targetElem) {
        if (typeof targetElem !== 'number' || Number.isNaN(targetElem)) return;

        const curEntries = this.entries.map(e => [...e]);
        const curIds = [...this.ids];
        let curCap = this.capacity;
        const distinctCount = curEntries.length;
        const curSize = totalSize(curEntries);
        const snaps = [];

        // ensureCapacity BEFORE binary search if backing array is full
        if (distinctCount >= curCap) {
          const newCap = curCap * 2;
          const oldSlots = buildSlots(curIds, curCap);
          const newSlots = Array.from({ length: newCap }, (_, i) => ({
            i,
            entryId: null,
            inRange: false
          }));
          const entriesRealloc = buildEntries(curEntries, curIds, VISUAL.reallocEntryY);

          snaps.push(
            this.snapshot(
              `Array full (distinct == capacity == ${curCap}). Allocating new array of capacity ${newCap}.`,
              oldSlots,
              entriesRealloc,
              {
                newSlots,
                capacity: curCap,
                distinctCount,
                size: curSize,
                elementsTarget: 'old',
                pause: true
              }
            )
          );

          for (let i = 0; i < distinctCount; i++) {
            snaps.push(
              this.snapshot(
                `Preparing to copy elements[${i}] into newElements[${i}] (element ${curEntries[i][0]}).`,
                oldSlots,
                entriesRealloc,
                {
                  newSlots,
                  capacity: curCap,
                  distinctCount,
                  size: curSize,
                  elementsTarget: 'old',
                  greenSlots: [i],
                  flashNewSlots: [i],
                  pause: true
                }
              )
            );
            newSlots[i] = { i, entryId: curIds[i], inRange: false };
            snaps.push(
              this.snapshot(
                `Copied reference elements[${i}] → newElements[${i}] (element ${curEntries[i][0]}).`,
                oldSlots,
                entriesRealloc,
                {
                  newSlots,
                  capacity: curCap,
                  distinctCount,
                  size: curSize,
                  elementsTarget: 'old',
                  greenSlots: [i],
                  redNewSlots: [i],
                  pause: true
                }
              )
            );
          }

          snaps.push(
            this.snapshot(
              `Selecting bag.elements pointer to redirect to the new array (capacity ${newCap}).`,
              oldSlots,
              entriesRealloc,
              {
                newSlots,
                capacity: curCap,
                distinctCount,
                size: curSize,
                elementsTarget: 'old',
                flashElements: true,
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Updated bag.elements to reference the new array (capacity ${newCap}).`,
              oldSlots,
              entriesRealloc,
              {
                newSlots,
                capacity: curCap,
                distinctCount,
                size: curSize,
                elementsTarget: 'new',
                redRefs: ['elements'],
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Old array (capacity ${curCap}) is unreachable; reclaimed by GC.`,
              oldSlots,
              entriesRealloc,
              {
                newSlots,
                capacity: curCap,
                distinctCount,
                size: curSize,
                elementsTarget: 'new',
                crossOldArray: true,
                pause: true
              }
            )
          );

          curCap = newCap;
          this.capacity = newCap;

          snaps.push(
            this.snapshot(
              `Visualization only: new array promoted to capacity ${curCap}.`,
              buildSlots(curIds, curCap),
              buildEntries(curEntries, curIds),
              {
                capacity: curCap,
                distinctCount,
                size: curSize
              }
            )
          );
        }

        // Binary-search Finder on the (possibly expanded) array
        const res = this.runFinder(targetElem, curEntries, curIds, curCap);
        snaps.push(...res.snaps);
        const finder = res.finder;

        if (res.found) {
          const idx = res.index;
          const targetId = curIds[idx];
          const oldCount = curEntries[idx][1];
          const newCount = oldCount + 1;
          const slots = buildSlots(curIds, curCap);
          const entriesBefore = buildEntries(curEntries, curIds);

          snaps.push(
            this.snapshot(
              `Element ${targetElem} found at index ${idx} (count = ${oldCount}). Incrementing occurrences.`,
              slots,
              entriesBefore,
              {
                distinctCount,
                size: curSize,
                finder,
                greenSlots: [idx],
                greenRefs: [`count:${targetId}`],
                pause: true
              }
            )
          );

          curEntries[idx][1] = newCount;
          const entriesAfter = buildEntries(curEntries, curIds).map(e =>
            e.id === targetId ? { ...e, flashCount: true } : e
          );

          snaps.push(
            this.snapshot(
              `Incremented occurrences of ${targetElem} to ${newCount}.`,
              slots,
              entriesAfter,
              {
                distinctCount,
                size: curSize,
                finder,
                greenSlots: [idx],
                redRefs: [`count:${targetId}`],
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Incrementing bag.size from ${curSize} to ${curSize + 1}.`,
              slots,
              buildEntries(curEntries, curIds),
              {
                distinctCount,
                size: curSize,
                finder,
                flashSize: true,
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Updated bag.size = ${curSize + 1}.`,
              slots,
              buildEntries(curEntries, curIds),
              {
                distinctCount,
                size: curSize + 1,
                finder,
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Method returns; Finder leaves call stack (GC).`,
              slots,
              buildEntries(curEntries, curIds),
              {
                distinctCount,
                size: curSize + 1,
                finder,
                crossFinder: true,
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Inserted ${targetElem} (count = ${newCount}). Ready.`,
              slots,
              buildEntries(curEntries, curIds),
              { distinctCount, size: curSize + 1, visualOnly: true }
            )
          );

          this.entries = curEntries;
          this.scenes = snaps;
          return;
        }

        // Not found: allocate new Entry(elem, count = 1) at insertIdx
        const insertIdx = res.index;
        const newId = nextId++;
        const shiftedEntries = curEntries.map((entry, i) => ({
          id: curIds[i],
          elem: entry[0],
          count: entry[1],
          x: VISUAL.arrayX + (i >= insertIdx ? i + 1 : i) * VISUAL.entryStep,
          y: VISUAL.entryY
        }));
        const newEntryObj = {
          id: newId,
          elem: targetElem,
          count: 1,
          x: VISUAL.arrayX + insertIdx * VISUAL.entryStep,
          y: VISUAL.entryY,
          flashNew: true
        };
        const allEntries = [...shiftedEntries, newEntryObj];
        const newEntryVar = {
          label: 'newEntry',
          target: newId,
          x: newEntryObj.x + Math.floor((VISUAL.nodeW - VISUAL.cell) / 2),
          y: VISUAL.newEntryPtrY
        };

        const workingIds = Array.from({ length: curCap }, (_, i) => (i < curIds.length ? curIds[i] : null));
        const makeWorkingSlots = () =>
          workingIds.map((eid, i) => ({ i, entryId: eid, inRange: false }));

        snaps.push(
          this.snapshot(
            `Allocated newEntry = Entry(${targetElem}, count = 1) for insertion at index ${insertIdx}.`,
            makeWorkingSlots(),
            allEntries,
            {
              distinctCount,
              size: curSize,
              finder,
              newEntryVar: { ...newEntryVar, flash: true },
              pause: true
            }
          )
        );

        const steadyEntries = allEntries.map(e => ({ ...e, flashNew: false }));

        // Shift references right: elements[i + 1] = elements[i]
        for (let i = distinctCount - 1; i >= insertIdx; i--) {
          snaps.push(
            this.snapshot(
              `Preparing to shift right: elements[${i + 1}] ← elements[${i}].`,
              makeWorkingSlots(),
              steadyEntries,
              {
                distinctCount,
                size: curSize,
                finder,
                newEntryVar,
                greenSlots: [i],
                flashSlots: [i + 1],
                pause: true
              }
            )
          );
          workingIds[i + 1] = workingIds[i];
          snaps.push(
            this.snapshot(
              `Shifted reference right: elements[${i + 1}] = elements[${i}].`,
              makeWorkingSlots(),
              steadyEntries,
              {
                distinctCount,
                size: curSize,
                finder,
                newEntryVar,
                greenSlots: [i],
                redSlots: [i + 1],
                pause: true
              }
            )
          );
        }

        // Flash elements[insertIdx] BEFORE storing newEntry
        snaps.push(
          this.snapshot(
            `Preparing to store newEntry reference into elements[${insertIdx}].`,
            makeWorkingSlots(),
            steadyEntries,
            {
              distinctCount,
              size: curSize,
              finder,
              newEntryVar,
              greenRefs: ['var:newEntry'],
              flashSlots: [insertIdx],
              pause: true
            }
          )
        );

        workingIds[insertIdx] = newId;
        snaps.push(
          this.snapshot(
            `Stored newEntry reference into elements[${insertIdx}].`,
            makeWorkingSlots(),
            steadyEntries,
            {
              distinctCount,
              size: curSize,
              finder,
              newEntryVar,
              greenRefs: ['var:newEntry'],
              redSlots: [insertIdx],
              pause: true
            }
          )
        );

        curEntries.splice(insertIdx, 0, [targetElem, 1]);
        curIds.splice(insertIdx, 0, newId);
        this.entries = curEntries;
        this.ids = curIds;

        const finalEntries = buildEntries(curEntries, curIds);
        const finalSlots = buildSlots(curIds, curCap);
        const newDistinct = curEntries.length;

        snaps.push(
          this.snapshot(
            `Incrementing bag.size from ${curSize} to ${curSize + 1}.`,
            finalSlots,
            finalEntries,
            {
              distinctCount: newDistinct,
              size: curSize,
              finder,
              newEntryVar,
              flashSize: true,
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `Updated bag.size = ${curSize + 1}.`,
            finalSlots,
            finalEntries,
            {
              distinctCount: newDistinct,
              size: curSize + 1,
              finder,
              newEntryVar,
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `Method returns; local variables finder and newEntry leave stack (GC).`,
            finalSlots,
            finalEntries,
            {
              distinctCount: newDistinct,
              size: curSize + 1,
              finder,
              crossFinder: true,
              newEntryVar: { ...newEntryVar, cross: true },
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `Inserted ${targetElem} (count = 1) at index ${insertIdx}. Ready.`,
            finalSlots,
            finalEntries,
            { distinctCount: newDistinct, size: curSize + 1, visualOnly: true }
          )
        );

        this.scenes = snaps;
      },

      delete(targetElem) {
        if (typeof targetElem !== 'number' || Number.isNaN(targetElem)) return;
        if (this.entries.length === 0) return;

        const curEntries = this.entries.map(e => [...e]);
        const curIds = [...this.ids];
        const curCap = this.capacity;
        const distinctCount = curEntries.length;
        const curSize = totalSize(curEntries);

        const res = this.runFinder(targetElem, curEntries, curIds, curCap);
        const snaps = [...res.snaps];
        const finder = res.finder;

        if (!res.found) {
          const slots = buildSlots(curIds, curCap);
          const entries = buildEntries(curEntries, curIds);
          snaps.push(
            this.snapshot(`Element ${targetElem} not found. Finder reclaimed by GC.`, slots, entries, {
              distinctCount,
              size: curSize,
              finder,
              crossFinder: true,
              pause: true
            })
          );
          snaps.push(
            this.snapshot(`Element ${targetElem} not found. Ready.`, slots, entries, {
              distinctCount,
              size: curSize,
              visualOnly: true
            })
          );
          this.scenes = snaps;
          return;
        }

        const delIdx = res.index;
        const delId = curIds[delIdx];
        const oldCount = curEntries[delIdx][1];
        const newCount = oldCount - 1;

        // Case 1: Multiple occurrences remain -> decrement count & size; slot stays
        if (newCount > 0) {
          curEntries[delIdx][1] = newCount;
          const slots = buildSlots(curIds, curCap);
          const updatedEntries = buildEntries(curEntries, curIds);

          snaps.push(
            this.snapshot(
              `Decrementing occurrences of ${targetElem} from ${oldCount} to ${newCount}.`,
              slots,
              updatedEntries.map(e => (e.id === delId ? { ...e, flashCount: true } : e)),
              {
                distinctCount,
                size: curSize,
                finder,
                greenSlots: [delIdx],
                redRefs: [`count:${delId}`],
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(`Decrementing bag.size from ${curSize} to ${curSize - 1}.`, slots, updatedEntries, {
              distinctCount,
              size: curSize,
              finder,
              flashSize: true,
              pause: true
            })
          );

          snaps.push(
            this.snapshot(`Updated bag.size = ${curSize - 1}.`, slots, updatedEntries, {
              distinctCount,
              size: curSize - 1,
              finder,
              pause: true
            })
          );

          snaps.push(
            this.snapshot(`Method returns; Finder leaves call stack (GC).`, slots, updatedEntries, {
              distinctCount,
              size: curSize - 1,
              finder,
              crossFinder: true,
              pause: true
            })
          );

          snaps.push(
            this.snapshot(
              `Deleted one copy of ${targetElem} (count = ${newCount}). Ready.`,
              slots,
              updatedEntries,
              { distinctCount, size: curSize - 1, visualOnly: true }
            )
          );

          this.entries = curEntries;
          this.scenes = snaps;
          return;
        }

        // Case 2: Count reaches 0 -> decrement to 0, shift left, null tail, GC entry
        const zeroEntries = curEntries.map((e, i) => (i === delIdx ? [e[0], 0] : e));
        const zeroEntryObjs = buildEntries(zeroEntries, curIds);
        const workingIds = Array.from({ length: curCap }, (_, i) => (i < curIds.length ? curIds[i] : null));
        const makeWorkingSlots = () =>
          workingIds.map((eid, i) => ({ i, entryId: eid, inRange: false }));

        snaps.push(
          this.snapshot(
            `Decrementing occurrences of ${targetElem} from 1 to 0. Entry will be removed.`,
            makeWorkingSlots(),
            zeroEntryObjs.map(e => (e.id === delId ? { ...e, flashCount: true } : e)),
            {
              distinctCount,
              size: curSize,
              finder,
              greenSlots: [delIdx],
              redRefs: [`count:${delId}`],
              pause: true
            }
          )
        );

        // Shift references left: elements[i] = elements[i + 1]
        for (let i = delIdx; i < distinctCount - 1; i++) {
          snaps.push(
            this.snapshot(
              `Preparing to shift left: elements[${i}] ← elements[${i + 1}].`,
              makeWorkingSlots(),
              zeroEntryObjs,
              {
                distinctCount,
                size: curSize,
                finder,
                greenSlots: [i + 1],
                flashSlots: [i],
                pause: true
              }
            )
          );
          workingIds[i] = workingIds[i + 1];
          snaps.push(
            this.snapshot(
              `Shifted reference left: elements[${i}] = elements[${i + 1}].`,
              makeWorkingSlots(),
              zeroEntryObjs,
              {
                distinctCount,
                size: curSize,
                finder,
                greenSlots: [i + 1],
                redSlots: [i],
                pause: true
              }
            )
          );
        }

        // Flash trailing slot BEFORE clearing to null
        snaps.push(
          this.snapshot(
            `Preparing to clear trailing reference: elements[${distinctCount - 1}] = null.`,
            makeWorkingSlots(),
            zeroEntryObjs,
            {
              distinctCount,
              size: curSize,
              finder,
              flashSlots: [distinctCount - 1],
              pause: true
            }
          )
        );

        workingIds[distinctCount - 1] = null;
        snaps.push(
          this.snapshot(
            `Cleared trailing reference: elements[${distinctCount - 1}] = null.`,
            makeWorkingSlots(),
            zeroEntryObjs,
            {
              distinctCount,
              size: curSize,
              finder,
              redSlots: [distinctCount - 1],
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(`Decrementing bag.size from ${curSize} to ${curSize - 1}.`, makeWorkingSlots(), zeroEntryObjs, {
            distinctCount,
            size: curSize,
            finder,
            flashSize: true,
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Updated bag.size = ${curSize - 1}.`, makeWorkingSlots(), zeroEntryObjs, {
            distinctCount,
            size: curSize - 1,
            finder,
            pause: true
          })
        );

        // Cross unreferenced Entry + Element box for GC
        snaps.push(
          this.snapshot(
            `Entry(${targetElem}) is unreachable; eligible for GC.`,
            makeWorkingSlots(),
            zeroEntryObjs.map(e => (e.id === delId ? { ...e, flashEntryCross: true } : e)),
            {
              distinctCount,
              size: curSize - 1,
              finder,
              pause: true
            }
          )
        );

        curEntries.splice(delIdx, 1);
        curIds.splice(delIdx, 1);
        this.entries = curEntries;
        this.ids = curIds;

        const finalEntries = buildEntries(curEntries, curIds);
        const finalSlots = buildSlots(curIds, curCap);

        snaps.push(
          this.snapshot(`Method returns; Finder leaves call stack (GC).`, finalSlots, finalEntries, {
            distinctCount: curEntries.length,
            size: curSize - 1,
            finder,
            crossFinder: true,
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Removed ${targetElem} (count reached 0). Ready.`, finalSlots, finalEntries, {
            distinctCount: curEntries.length,
            size: curSize - 1,
            visualOnly: true
          })
        );

        this.scenes = snaps;
      },

      occurrences(targetElem) {
        if (typeof targetElem !== 'number' || Number.isNaN(targetElem)) return 0;
        const res = this.runFinder(targetElem, this.entries, this.ids, this.capacity);
        const snaps = [...res.snaps];
        const slots = buildSlots(this.ids, this.capacity);
        const entries = buildEntries(this.entries, this.ids);
        const curSize = totalSize(this.entries);
        const distinctCount = this.entries.length;

        let resultCount = 0;
        if (res.found) {
          const eid = this.ids[res.index];
          resultCount = this.entries[res.index][1];
          snaps.push(
            this.snapshot(
              `occurrences(${targetElem}) -> ${resultCount} (at index ${res.index}).`,
              slots,
              entries.map(e => (e.id === eid ? { ...e, flashCount: true } : e)),
              {
                distinctCount,
                size: curSize,
                finder: res.finder,
                greenSlots: [res.index],
                greenRefs: [`count:${eid}`],
                pause: true
              }
            )
          );
        } else {
          snaps.push(
            this.snapshot(`occurrences(${targetElem}) -> 0 (not in bag).`, slots, entries, {
              distinctCount,
              size: curSize,
              finder: res.finder,
              pause: true
            })
          );
        }

        snaps.push(
          this.snapshot(`Operation complete. Finder reclaimed by GC.`, slots, entries, {
            distinctCount,
            size: curSize,
            finder: res.finder,
            crossFinder: true,
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`occurrences(${targetElem}) = ${resultCount}. Ready.`, slots, entries, {
            distinctCount,
            size: curSize,
            visualOnly: true
          })
        );

        this.scenes = snaps;
        return resultCount;
      },

      minimum() {
        if (this.entries.length === 0) return null;
        const slots = buildSlots(this.ids, this.capacity);
        const entries = buildEntries(this.entries, this.ids);
        const firstId = this.ids[0];
        const [elem, count] = this.entries[0];
        const curSize = totalSize(this.entries);

        this.scenes = [
          this.snapshot(`minimum(): reading elements[0] in O(1).`, slots, entries, {
            distinctCount: this.entries.length,
            size: curSize,
            greenSlots: [0],
            flashSlots: [0],
            pause: true
          }),
          this.snapshot(
            `minimum() -> ${elem} (${count}x).`,
            slots,
            entries.map(e => (e.id === firstId ? { ...e, flashKey: true, flashCount: true } : e)),
            {
              distinctCount: this.entries.length,
              size: curSize,
              greenSlots: [0],
              greenRefs: [`elem:${firstId}`, `count:${firstId}`],
              pause: true
            }
          ),
          this.snapshot(`minimum() = ${elem}. Ready.`, slots, entries, {
            distinctCount: this.entries.length,
            size: curSize,
            visualOnly: true
          })
        ];
        return elem;
      },

      maximum() {
        if (this.entries.length === 0) return null;
        const lastIdx = this.entries.length - 1;
        const slots = buildSlots(this.ids, this.capacity);
        const entries = buildEntries(this.entries, this.ids);
        const lastId = this.ids[lastIdx];
        const [elem, count] = this.entries[lastIdx];
        const curSize = totalSize(this.entries);

        this.scenes = [
          this.snapshot(
            `maximum(): reading last occupied slot elements[${lastIdx}] in O(1).`,
            slots,
            entries,
            {
              distinctCount: this.entries.length,
              size: curSize,
              greenSlots: [lastIdx],
              flashSlots: [lastIdx],
              pause: true
            }
          ),
          this.snapshot(
            `maximum() -> ${elem} (${count}x).`,
            slots,
            entries.map(e => (e.id === lastId ? { ...e, flashKey: true, flashCount: true } : e)),
            {
              distinctCount: this.entries.length,
              size: curSize,
              greenSlots: [lastIdx],
              greenRefs: [`elem:${lastId}`, `count:${lastId}`],
              pause: true
            }
          ),
          this.snapshot(`maximum() = ${elem}. Ready.`, slots, entries, {
            distinctCount: this.entries.length,
            size: curSize,
            visualOnly: true
          })
        ];
        return elem;
      },

      iterate() {
        if (this.entries.length === 0) return [];
        const slots = buildSlots(this.ids, this.capacity);
        const entries = buildEntries(this.entries, this.ids);
        const distinctCount = this.entries.length;
        const curSize = totalSize(this.entries);
        const iterY = VISUAL.iterY;

        const iterAt = (idx, copies, extra = {}) => ({
          x: VISUAL.arrayX + idx * VISUAL.cellPitch,
          y: iterY,
          index: idx,
          copies,
          ...extra
        });

        const snaps = [
          this.snapshot(`Iterator created with index = 0, copies = ${this.entries[0][1]}.`, slots, entries, {
            distinctCount,
            size: curSize,
            iterator: iterAt(0, this.entries[0][1]),
            flashIteratorIndex: true,
            flashIteratorCopies: true,
            pause: true
          })
        ];

        const yielded = [];

        for (let i = 0; i < distinctCount; i++) {
          const eid = this.ids[i];
          const [elem, count] = this.entries[i];

          for (let k = count; k >= 1; k--) {
            const copyNum = count - k + 1;
            yielded.push(elem);

            snaps.push(
              this.snapshot(
                `next() returns elements[${i}] = ${elem} (copy ${copyNum} of ${count}).`,
                slots,
                entries.map(e => (e.id === eid ? { ...e, flashKey: true } : e)),
                {
                  distinctCount,
                  size: curSize,
                  iterator: iterAt(i, k),
                  greenSlots: [i],
                  greenRefs: [`elem:${eid}`],
                  pause: true
                }
              )
            );

            const remAfter = k - 1;
            snaps.push(
              this.snapshot(
                remAfter > 0
                  ? `Decrementing copies remaining for ${elem}: copies = ${remAfter}. Staying at index ${i}.`
                  : `All ${count} copies of ${elem} yielded (copies = 0). Advancing index.`,
                slots,
                entries,
                {
                  distinctCount,
                  size: curSize,
                  iterator: iterAt(i, remAfter),
                  flashIteratorCopies: true,
                  redRefs: ['iterator:copies'],
                  pause: true
                }
              )
            );
          }

          // Advance index from i to i + 1
          snaps.push(
            this.snapshot(`Incrementing iterator index from ${i} to ${i + 1}.`, slots, entries, {
              distinctCount,
              size: curSize,
              iterator: iterAt(i, 0),
              flashIteratorIndex: true,
              pause: true
            })
          );

          const nextCopies = i + 1 < distinctCount ? this.entries[i + 1][1] : 0;
          snaps.push(
            this.snapshot(
              i + 1 < distinctCount
                ? `Iterator advanced to index = ${i + 1}, loading copies = ${nextCopies}.`
                : `Iterator index = ${i + 1} (hasNext() == false).`,
              slots,
              entries,
              {
                distinctCount,
                size: curSize,
                iterator: iterAt(i + 1, nextCopies),
                flashIteratorCopies: i + 1 < distinctCount,
                redRefs: i + 1 < distinctCount ? ['iterator:copies'] : [],
                pause: true
              }
            )
          );
        }

        snaps.push(
          this.snapshot(`hasNext() is false (index == ${distinctCount}, yielded [${yielded.join(', ')}]).`, slots, entries, {
            distinctCount,
            size: curSize,
            iterator: iterAt(distinctCount, 0),
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Iteration complete (${yielded.length} total elements). Iterator reclaimed by GC.`, slots, entries, {
            distinctCount,
            size: curSize,
            iterator: iterAt(distinctCount, 0, { cross: true }),
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Iterated over ${yielded.length} elements. Ready.`, slots, entries, {
            distinctCount,
            size: curSize,
            visualOnly: true
          })
        );

        this.scenes = snaps;
        return yielded;
      },

      clear() {
        if (this.entries.length === 0) return;
        const origEntries = buildEntries(this.entries, this.ids);
        const origDistinct = origEntries.length;
        const origSize = totalSize(this.entries);
        const workingIds = Array.from({ length: this.capacity }, (_, i) =>
          i < this.ids.length ? this.ids[i] : null
        );
        const makeSlots = () => workingIds.map((eid, i) => ({ i, entryId: eid, inRange: false }));

        const snaps = [
          this.snapshot(`Clearing bag: resetting size from ${origSize} to 0.`, makeSlots(), origEntries, {
            distinctCount: origDistinct,
            size: origSize,
            flashSize: true,
            pause: true
          }),
          this.snapshot(`Updated bag.size = 0.`, makeSlots(), origEntries, {
            distinctCount: origDistinct,
            size: 0,
            pause: true
          })
        ];

        let remaining = origEntries.map(e => ({ ...e }));
        for (let i = 0; i < origEntries.length; i++) {
          const target = origEntries[i];
          snaps.push(
            this.snapshot(`Preparing to clear elements[${i}] = null.`, makeSlots(), remaining, {
              distinctCount: remaining.length,
              size: 0,
              flashSlots: [i],
              pause: true
            })
          );
          workingIds[i] = null;
          snaps.push(
            this.snapshot(
              `elements[${i}] = null; Entry(${target.elem}, count=${target.count}) eligible for GC.`,
              makeSlots(),
              remaining.map(e => (e.id === target.id ? { ...e, flashEntryCross: true } : e)),
              {
                distinctCount: remaining.length,
                size: 0,
                redSlots: [i],
                pause: true
              }
            )
          );
          remaining = remaining.filter(e => e.id !== target.id);
          snaps.push(
            this.snapshot(`Visualization only: Entry(${target.elem}) reclaimed by GC.`, makeSlots(), remaining, {
              distinctCount: remaining.length,
              size: 0
            })
          );
        }

        this.entries = [];
        this.ids = [];
        snaps.push(
          this.snapshot(`Bag is now empty.`, buildSlots([], this.capacity), [], {
            distinctCount: 0,
            size: 0,
            visualOnly: true
          })
        );
        this.scenes = snaps;
      },

      random() {
        const cap = Math.max(6, this.capacity);
        const nodeCount = 3 + Math.floor(Math.random() * Math.min(2, cap - 2)); // 3 or 4 distinct entries
        const chosen = new Set();
        while (chosen.size < nodeCount) {
          chosen.add((1 + Math.floor(Math.random() * 14)) * 5);
        }
        const sorted = [...chosen].sort((a, b) => a - b);
        this.entries = sorted.map(e => [e, 1 + Math.floor(Math.random() * 3)]);
        this.ids = this.entries.map(() => nextId++);
        this.capacity = cap;
        const total = totalSize(this.entries);

        this.scenes = [
          this.snapshot(
            `Populated with ${nodeCount} distinct elements (${total} total, capacity ${cap}).`,
            buildSlots(this.ids, cap),
            buildEntries(this.entries, this.ids),
            { distinctCount: nodeCount, size: total, pause: true }
          )
        ];
      }
    };

    return model;
  };
})(globalThis);
