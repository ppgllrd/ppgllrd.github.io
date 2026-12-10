(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedarraydictionary = domains.sortedarraydictionary || {});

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
    entryBoxOffsetY: 100, // Key & Value row offset below Entry
    keyOffsetX: -8,
    keyWidth: S.cell, // 58
    valOffsetX: 60,
    valWidth: 68,
    finderX: 190,
    finderY: 528,
    iterX: 190,
    iterY: 438,
    searchPillBaseY: 152,
    searchPillStepY: 28,
    newEntryPtrY: 338
  });

  domain.VISUAL = VISUAL;

  const INITIAL_PAIRS = [
    [10, 'ant'],
    [20, 'fox'],
    [30, 'sun'],
    [50, 'sky']
  ];

  const RANDOM_WORDS = Object.freeze([
    'ant', 'bee', 'cat', 'dog', 'elk', 'fox', 'gnu', 'owl',
    'pig', 'ram', 'sea', 'sun', 'sky', 'yak', 'oak', 'gem'
  ]);

  function cloneState(state) {
    return {
      pairs: (state?.pairs || []).map(p => [p[0], String(p[1])]),
      ids: [...(state?.ids || [])],
      capacity: Math.max(2, state?.capacity ?? 6),
      nextId: state?.nextId || 1
    };
  }

  function createEmptyState(capacity = 6, nextId = 1) {
    return {
      pairs: [],
      ids: [],
      capacity: Math.max(2, capacity),
      nextId
    };
  }

  function createInitialState(capacity = 6) {
    return {
      pairs: INITIAL_PAIRS.map(p => [...p]),
      ids: [1, 2, 3, 4],
      capacity: Math.max(INITIAL_PAIRS.length, capacity),
      nextId: 5
    };
  }

  function buildEntries(pairs, ids, y = VISUAL.entryY, slotXFn = null) {
    return pairs.map((pair, i) => ({
      id: ids[i],
      key: pair[0],
      val: String(pair[1]),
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
      pairs: st.pairs,
      ids: st.ids,
      capacity: st.capacity,
      scenes: [],

      getState() {
        return {
          pairs: this.pairs.map(p => [...p]),
          ids: [...this.ids],
          capacity: this.capacity,
          nextId
        };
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
          size: extra.size !== undefined ? extra.size : this.pairs.length,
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
        const entries = buildEntries(this.pairs, this.ids);
        const slots = buildSlots(this.ids, this.capacity);
        this.scenes = [
          this.snapshot(text, slots, entries, {
            size: this.pairs.length,
            visualOnly: true
          })
        ];
      },

      /**
       * Runs binary-search Finder matching SortedArraySet:
       * tracks left, right, mid pills above the array, active [left..right] range shading,
       * comparison callout beneath the inspected entry, and Finder(found, index) struct.
       */
      runFinder(targetKey, pairs, ids, capacity) {
        const snaps = [];
        const entries = buildEntries(pairs, ids);
        let left = 0;
        let right = pairs.length - 1;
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
              size: pairs.length,
              finder,
              searchBoxes: extra.searchBoxes !== undefined ? extra.searchBoxes : buildSearchPills(left, right, mid),
              pause: true,
              ...extra
            })
          );
        };

        if (pairs.length === 0) {
          emit(`Finder created for key ${targetKey}; dictionary is empty (range [0 .. -1]).`, {
            flashFinder: 'left'
          });
          finder = { ...finder, found: false, index: 0 };
          emit(`Binary search ends: key ${targetKey} not found; insertion index = 0.`, {
            flashFinder: 'found',
            range: null
          });
          return { snaps, found: false, index: 0, finder };
        }

        emit(`Finder created for key ${targetKey}; binary search starts on [0 .. ${pairs.length - 1}].`, {
          flashFinder: 'left'
        });

        while (left <= right) {
          mid = left + Math.floor((right - left) / 2);
          const midKey = pairs[mid][0];
          const midId = ids[mid];
          const midEntry = entries[mid];

          emit(`mid = ${mid} (checking elements[${mid}].key = ${midKey}).`, {
            flashFinder: 'mid',
            greenSlots: [mid],
            greenRefs: [`key:${midId}`],
            searchCompare: {
              cx: midEntry.x + VISUAL.nodeW / 2,
              topY: midEntry.y + VISUAL.entryBoxOffsetY + VISUAL.cell + 14,
              text: `${targetKey} ? ${midKey}`,
              kind: 'check'
            }
          });

          if (targetKey === midKey) {
            finder = { ...finder, found: true, index: mid };
            emit(`Match! elements[${mid}].key == ${targetKey}. found = true, index = ${mid}.`, {
              flashFinder: 'found',
              greenSlots: [mid],
              greenRefs: [`key:${midId}`],
              searchCompare: {
                cx: midEntry.x + VISUAL.nodeW / 2,
                topY: midEntry.y + VISUAL.entryBoxOffsetY + VISUAL.cell + 14,
                text: `${targetKey} == ${midKey} ✓`,
                kind: 'match'
              }
            });
            return { snaps, found: true, index: mid, finder };
          } else if (targetKey > midKey) {
            emit(`${targetKey} > ${midKey}: discard left half, updating left = ${mid + 1}.`, {
              greenSlots: [mid],
              greenRefs: [`key:${midId}`],
              searchCompare: {
                cx: midEntry.x + VISUAL.nodeW / 2,
                topY: midEntry.y + VISUAL.entryBoxOffsetY + VISUAL.cell + 14,
                text: `${targetKey} > ${midKey} →`,
                kind: 'right'
              }
            });
            left = mid + 1;
            emit(`Search range narrowed to [${left} .. ${right}].`, {
              flashFinder: 'left'
            });
          } else {
            emit(`${targetKey} < ${midKey}: discard right half, updating right = ${mid - 1}.`, {
              greenSlots: [mid],
              greenRefs: [`key:${midId}`],
              searchCompare: {
                cx: midEntry.x + VISUAL.nodeW / 2,
                topY: midEntry.y + VISUAL.entryBoxOffsetY + VISUAL.cell + 14,
                text: `${targetKey} < ${midKey} ←`,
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
        emit(`left (${left}) > right (${right}): key ${targetKey} not found; found = false, index = ${left}.`, {
          flashFinder: 'index',
          range: null
        });
        return { snaps, found: false, index: left, finder };
      },

      insert(targetKey, targetVal) {
        if (typeof targetKey !== 'number' || Number.isNaN(targetKey)) return;
        const valStr = String(targetVal || '').trim() || 'val';

        const curPairs = this.pairs.map(p => [...p]);
        const curIds = [...this.ids];
        let curCap = this.capacity;
        const curSize = curPairs.length;
        const snaps = [];

        // Capacity doubling BEFORE binary search if array is full
        if (curSize >= curCap) {
          const newCap = curCap * 2;
          const oldSlots = buildSlots(curIds, curCap);
          const newSlots = Array.from({ length: newCap }, (_, i) => ({
            i,
            entryId: null,
            inRange: false
          }));
          const entriesRealloc = buildEntries(curPairs, curIds, VISUAL.reallocEntryY);

          snaps.push(
            this.snapshot(
              `Array full (size == capacity == ${curCap}). Allocating new array of capacity ${newCap}.`,
              oldSlots,
              entriesRealloc,
              {
                newSlots,
                capacity: curCap,
                size: curSize,
                elementsTarget: 'old',
                pause: true
              }
            )
          );

          for (let i = 0; i < curSize; i++) {
            // Flash destination pointer BEFORE copying
            snaps.push(
              this.snapshot(
                `Preparing to copy elements[${i}] into newElements[${i}] (Entry key ${curPairs[i][0]}).`,
                oldSlots,
                entriesRealloc,
                {
                  newSlots,
                  capacity: curCap,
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
                `Copied reference elements[${i}] → newElements[${i}] (Entry key ${curPairs[i][0]}).`,
                oldSlots,
                entriesRealloc,
                {
                  newSlots,
                  capacity: curCap,
                  size: curSize,
                  elementsTarget: 'old',
                  greenSlots: [i],
                  redNewSlots: [i],
                  pause: true
                }
              )
            );
          }

          // Flash dict.elements BEFORE redirecting to new array
          snaps.push(
            this.snapshot(
              `Selecting dict.elements pointer to redirect to the new array (capacity ${newCap}).`,
              oldSlots,
              entriesRealloc,
              {
                newSlots,
                capacity: curCap,
                size: curSize,
                elementsTarget: 'old',
                flashElements: true,
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Updated dict.elements to reference the new array (capacity ${newCap}).`,
              oldSlots,
              entriesRealloc,
              {
                newSlots,
                capacity: curCap,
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
              buildEntries(curPairs, curIds),
              {
                capacity: curCap,
                size: curSize
              }
            )
          );
        }

        // Now run binary-search Finder on the (possibly expanded) array
        const res = this.runFinder(targetKey, curPairs, curIds, curCap);
        snaps.push(...res.snaps);
        const finder = res.finder;

        if (res.found) {
          const idx = res.index;
          const targetId = curIds[idx];
          const entriesBefore = buildEntries(curPairs, curIds).map(e =>
            e.id === targetId ? { ...e, flashValPtr: true, flashVal: true } : e
          );
          const slots = buildSlots(curIds, curCap);

          // Flash value pointer BEFORE updating value
          snaps.push(
            this.snapshot(
              `Key ${targetKey} found at index ${idx}. Updating value pointer to ${valStr}.`,
              slots,
              entriesBefore,
              {
                size: curSize,
                finder,
                greenSlots: [idx],
                greenRefs: [`val:${targetId}`],
                pause: true
              }
            )
          );

          curPairs[idx][1] = valStr;
          const entriesAfter = buildEntries(curPairs, curIds);
          snaps.push(
            this.snapshot(
              `Entry(${targetKey}, ${valStr}) updated in-place.`,
              slots,
              entriesAfter,
              {
                size: curSize,
                finder,
                greenSlots: [idx],
                redRefs: [`val:${targetId}`],
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Method returns; Finder leaves call stack (GC).`,
              slots,
              entriesAfter,
              {
                size: curSize,
                finder,
                crossFinder: true,
                pause: true
              }
            )
          );

          snaps.push(
            this.snapshot(
              `Updated (${targetKey}, ${valStr}). Ready.`,
              slots,
              entriesAfter,
              { size: curSize, visualOnly: true }
            )
          );

          this.pairs = curPairs;
          this.scenes = snaps;
          return;
        }

        // Allocate new Entry(key, val) in a clean horizontal slot so nothing overlaps
        const insertIdx = res.index;
        const newId = nextId++;
        const shiftedEntries = curPairs.map((pair, i) => ({
          id: curIds[i],
          key: pair[0],
          val: String(pair[1]),
          x: VISUAL.arrayX + (i >= insertIdx ? i + 1 : i) * VISUAL.entryStep,
          y: VISUAL.entryY
        }));
        const newEntryObj = {
          id: newId,
          key: targetKey,
          val: valStr,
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

        // Working array of entryIds with room for shifting
        const workingIds = Array.from({ length: curCap }, (_, i) => (i < curIds.length ? curIds[i] : null));
        const makeWorkingSlots = () =>
          workingIds.map((eid, i) => ({ i, entryId: eid, inRange: false }));

        snaps.push(
          this.snapshot(
            `Allocated newEntry = Entry(${targetKey}, ${valStr}) for insertion at index ${insertIdx}.`,
            makeWorkingSlots(),
            allEntries,
            {
              size: curSize,
              finder,
              newEntryVar: { ...newEntryVar, flash: true },
              pause: true
            }
          )
        );

        const steadyEntries = allEntries.map(e => ({ ...e, flashNew: false }));

        // Shift references right: elements[i + 1] = elements[i] for i = size-1 down to insertIdx
        for (let i = curSize - 1; i >= insertIdx; i--) {
          // Flash destination slot BEFORE overwriting
          snaps.push(
            this.snapshot(
              `Preparing to shift right: elements[${i + 1}] ← elements[${i}].`,
              makeWorkingSlots(),
              steadyEntries,
              {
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
              size: curSize,
              finder,
              newEntryVar,
              greenRefs: ['var:newEntry'],
              flashSlots: [insertIdx],
              pause: true
            }
          )
        );

        // Write newEntry reference into elements[insertIdx]
        workingIds[insertIdx] = newId;
        snaps.push(
          this.snapshot(
            `Stored newEntry reference into elements[${insertIdx}].`,
            makeWorkingSlots(),
            steadyEntries,
            {
              size: curSize,
              finder,
              newEntryVar,
              greenRefs: ['var:newEntry'],
              redSlots: [insertIdx],
              pause: true
            }
          )
        );

        curPairs.splice(insertIdx, 0, [targetKey, valStr]);
        curIds.splice(insertIdx, 0, newId);
        this.pairs = curPairs;
        this.ids = curIds;

        const finalEntries = buildEntries(curPairs, curIds);
        const finalSlots = buildSlots(curIds, curCap);

        // Flash size BEFORE incrementing
        snaps.push(
          this.snapshot(
            `Incrementing size from ${curSize} to ${curSize + 1}.`,
            finalSlots,
            finalEntries,
            {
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
            `Updated size = ${curSize + 1}.`,
            finalSlots,
            finalEntries,
            {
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
            `Inserted (${targetKey}, ${valStr}) at index ${insertIdx}. Ready.`,
            finalSlots,
            finalEntries,
            { size: curSize + 1, visualOnly: true }
          )
        );

        this.scenes = snaps;
      },

      delete(targetKey) {
        if (typeof targetKey !== 'number' || Number.isNaN(targetKey)) return;
        if (this.pairs.length === 0) return;

        const curPairs = this.pairs.map(p => [...p]);
        const curIds = [...this.ids];
        const curCap = this.capacity;
        const curSize = curPairs.length;

        const res = this.runFinder(targetKey, curPairs, curIds, curCap);
        const snaps = [...res.snaps];
        const finder = res.finder;

        if (!res.found) {
          const slots = buildSlots(curIds, curCap);
          const entries = buildEntries(curPairs, curIds);
          snaps.push(
            this.snapshot(
              `Key ${targetKey} not found. Finder reclaimed by GC.`,
              slots,
              entries,
              {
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
              slots,
              entries,
              { size: curSize, visualOnly: true }
            )
          );
          this.scenes = snaps;
          return;
        }

        const delIdx = res.index;
        const delId = curIds[delIdx];
        const workingIds = Array.from({ length: curCap }, (_, i) => (i < curIds.length ? curIds[i] : null));
        const makeWorkingSlots = () =>
          workingIds.map((eid, i) => ({ i, entryId: eid, inRange: false }));
        const allEntries = buildEntries(curPairs, curIds);

        // Shift references left: elements[i] = elements[i + 1]
        for (let i = delIdx; i < curSize - 1; i++) {
          // Flash destination slot BEFORE overwriting
          snaps.push(
            this.snapshot(
              `Preparing to shift left: elements[${i}] ← elements[${i + 1}].`,
              makeWorkingSlots(),
              allEntries,
              {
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
              allEntries,
              {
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
            `Preparing to clear trailing reference: elements[${curSize - 1}] = null.`,
            makeWorkingSlots(),
            allEntries,
            {
              size: curSize,
              finder,
              flashSlots: [curSize - 1],
              pause: true
            }
          )
        );

        // Clear vacated tail slot
        workingIds[curSize - 1] = null;
        snaps.push(
          this.snapshot(
            `Cleared trailing reference: elements[${curSize - 1}] = null.`,
            makeWorkingSlots(),
            allEntries,
            {
              size: curSize,
              finder,
              redSlots: [curSize - 1],
              pause: true
            }
          )
        );

        // Flash size BEFORE decrementing
        snaps.push(
          this.snapshot(
            `Decrementing size from ${curSize} to ${curSize - 1}.`,
            makeWorkingSlots(),
            allEntries,
            {
              size: curSize,
              finder,
              flashSize: true,
              pause: true
            }
          )
        );

        // Decrement size
        snaps.push(
          this.snapshot(
            `Updated size = ${curSize - 1}.`,
            makeWorkingSlots(),
            allEntries,
            {
              size: curSize - 1,
              finder,
              pause: true
            }
          )
        );

        // Cross unreferenced Entry + Key + Value for GC
        snaps.push(
          this.snapshot(
            `Entry(${targetKey}, ${curPairs[delIdx][1]}) is unreachable; eligible for GC.`,
            makeWorkingSlots(),
            allEntries.map(e => (e.id === delId ? { ...e, flashEntryCross: true } : e)),
            {
              size: curSize - 1,
              finder,
              pause: true
            }
          )
        );

        curPairs.splice(delIdx, 1);
        curIds.splice(delIdx, 1);
        this.pairs = curPairs;
        this.ids = curIds;

        const finalEntries = buildEntries(curPairs, curIds);
        const finalSlots = buildSlots(curIds, curCap);

        // Cross Finder (its found/index fields stay unchanged until reclaimed)
        snaps.push(
          this.snapshot(
            `Method returns; Finder leaves call stack (GC).`,
            finalSlots,
            finalEntries,
            {
              size: curSize - 1,
              finder,
              crossFinder: true,
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `Deleted key ${targetKey}. Ready.`,
            finalSlots,
            finalEntries,
            { size: curSize - 1, visualOnly: true }
          )
        );

        this.scenes = snaps;
      },

      valueOf(targetKey) {
        if (typeof targetKey !== 'number' || Number.isNaN(targetKey)) return null;
        const res = this.runFinder(targetKey, this.pairs, this.ids, this.capacity);
        const snaps = [...res.snaps];
        const slots = buildSlots(this.ids, this.capacity);
        const entries = buildEntries(this.pairs, this.ids);

        let result = null;
        if (res.found) {
          const eid = this.ids[res.index];
          result = this.pairs[res.index][1];
          snaps.push(
            this.snapshot(
              `valueOf(${targetKey}) -> ${result} (at index ${res.index}).`,
              slots,
              entries.map(e => (e.id === eid ? { ...e, flashVal: true } : e)),
              {
                size: this.pairs.length,
                finder: res.finder,
                greenSlots: [res.index],
                greenRefs: [`val:${eid}`],
                pause: true
              }
            )
          );
        } else {
          snaps.push(
            this.snapshot(
              `valueOf(${targetKey}) -> null (key not defined).`,
              slots,
              entries,
              {
                size: this.pairs.length,
                finder: res.finder,
                pause: true
              }
            )
          );
        }

        snaps.push(
          this.snapshot(
            `Operation complete. Finder reclaimed by GC.`,
            slots,
            entries,
            {
              size: this.pairs.length,
              finder: res.finder,
              crossFinder: true,
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            res.found ? `valueOf(${targetKey}) = ${result}. Ready.` : `valueOf(${targetKey}) -> not found. Ready.`,
            slots,
            entries,
            { size: this.pairs.length, visualOnly: true }
          )
        );

        this.scenes = snaps;
        return result;
      },

      isDefinedAt(targetKey) {
        if (typeof targetKey !== 'number' || Number.isNaN(targetKey)) return false;
        const res = this.runFinder(targetKey, this.pairs, this.ids, this.capacity);
        const snaps = [...res.snaps];
        const slots = buildSlots(this.ids, this.capacity);
        const entries = buildEntries(this.pairs, this.ids);
        const eid = res.found ? this.ids[res.index] : null;

        snaps.push(
          this.snapshot(
            `isDefinedAt(${targetKey}) -> ${res.found}.`,
            slots,
            entries.map(e => (eid != null && e.id === eid ? { ...e, flashKey: true } : e)),
            {
              size: this.pairs.length,
              finder: res.finder,
              greenSlots: res.found ? [res.index] : [],
              greenRefs: eid != null ? [`key:${eid}`] : [],
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `Operation complete. Finder reclaimed by GC.`,
            slots,
            entries,
            {
              size: this.pairs.length,
              finder: res.finder,
              crossFinder: true,
              pause: true
            }
          )
        );

        snaps.push(
          this.snapshot(
            `isDefinedAt(${targetKey}) = ${res.found}. Ready.`,
            slots,
            entries,
            { size: this.pairs.length, visualOnly: true }
          )
        );

        this.scenes = snaps;
        return res.found;
      },

      minimum() {
        if (this.pairs.length === 0) return null;
        const slots = buildSlots(this.ids, this.capacity);
        const entries = buildEntries(this.pairs, this.ids);
        const firstId = this.ids[0];
        const [k, v] = this.pairs[0];

        this.scenes = [
          this.snapshot(`minimum(): reading elements[0] in O(1).`, slots, entries, {
            size: this.pairs.length,
            greenSlots: [0],
            flashSlots: [0],
            pause: true
          }),
          this.snapshot(
            `minimum() -> (${k}, ${v}).`,
            slots,
            entries.map(e => (e.id === firstId ? { ...e, flashKey: true, flashVal: true } : e)),
            {
              size: this.pairs.length,
              greenSlots: [0],
              greenRefs: [`key:${firstId}`, `val:${firstId}`],
              pause: true
            }
          ),
          this.snapshot(`minimum() = (${k}, ${v}). Ready.`, slots, entries, {
            size: this.pairs.length,
            visualOnly: true
          })
        ];
        return [k, v];
      },

      maximum() {
        if (this.pairs.length === 0) return null;
        const lastIdx = this.pairs.length - 1;
        const slots = buildSlots(this.ids, this.capacity);
        const entries = buildEntries(this.pairs, this.ids);
        const lastId = this.ids[lastIdx];
        const [k, v] = this.pairs[lastIdx];

        this.scenes = [
          this.snapshot(`maximum(): reading elements[size - 1] = elements[${lastIdx}] in O(1).`, slots, entries, {
            size: this.pairs.length,
            greenSlots: [lastIdx],
            flashSlots: [lastIdx],
            pause: true
          }),
          this.snapshot(
            `maximum() -> (${k}, ${v}).`,
            slots,
            entries.map(e => (e.id === lastId ? { ...e, flashKey: true, flashVal: true } : e)),
            {
              size: this.pairs.length,
              greenSlots: [lastIdx],
              greenRefs: [`key:${lastId}`, `val:${lastId}`],
              pause: true
            }
          ),
          this.snapshot(`maximum() = (${k}, ${v}). Ready.`, slots, entries, {
            size: this.pairs.length,
            visualOnly: true
          })
        ];
        return [k, v];
      },

      iterate() {
        if (this.pairs.length === 0) return;
        const slots = buildSlots(this.ids, this.capacity);
        const entries = buildEntries(this.pairs, this.ids);
        const size = this.pairs.length;
        const iterY = VISUAL.arrayY - 185;
        const iterAt = (idx, extra = {}) => ({
          id: 'iterator',
          label: 'iterator',
          x: VISUAL.arrayX + idx * VISUAL.cellPitch,
          y: iterY,
          index: idx,
          ...extra
        });

        const snaps = [
          this.snapshot(`Iterator created with index = 0.`, slots, entries, {
            size,
            iterator: iterAt(0),
            pause: true
          })
        ];

        for (let i = 0; i < size; i++) {
          const eid = this.ids[i];
          const [k, v] = this.pairs[i];
          snaps.push(
            this.snapshot(
              `next() returns elements[${i}] = (${k}, ${v}).`,
              slots,
              entries.map(e => (e.id === eid ? { ...e, flashKey: true, flashVal: true } : e)),
              {
                size,
                iterator: iterAt(i),
                greenSlots: [i],
                greenRefs: [`key:${eid}`, `val:${eid}`],
                pause: true
              }
            )
          );
          // Flash iterator index BEFORE advancing
          snaps.push(
            this.snapshot(`Incrementing iterator index from ${i} to ${i + 1}.`, slots, entries, {
              size,
              iterator: iterAt(i, { flash: true }),
              pause: true
            })
          );
          snaps.push(
            this.snapshot(`Iterator index = ${i + 1}.`, slots, entries, {
              size,
              iterator: iterAt(i + 1),
              pause: true
            })
          );
        }

        snaps.push(
          this.snapshot(`hasNext() is false (index == size == ${size}).`, slots, entries, {
            size,
            iterator: iterAt(size),
            flashSize: true,
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Iteration complete. Iterator reclaimed by GC.`, slots, entries, {
            size,
            iterator: iterAt(size, { cross: true }),
            pause: true
          })
        );

        snaps.push(
          this.snapshot(`Iterated over ${size} entries. Ready.`, slots, entries, {
            size,
            visualOnly: true
          })
        );

        this.scenes = snaps;
      },

      clear() {
        if (this.pairs.length === 0) return;
        const origEntries = buildEntries(this.pairs, this.ids);
        const origSize = origEntries.length;
        const workingIds = Array.from({ length: this.capacity }, (_, i) =>
          i < this.ids.length ? this.ids[i] : null
        );
        const makeSlots = () => workingIds.map((eid, i) => ({ i, entryId: eid, inRange: false }));

        const snaps = [
          // Flash size BEFORE resetting to 0
          this.snapshot(`Clearing dictionary: resetting size from ${origSize} to 0.`, makeSlots(), origEntries, {
            size: origSize,
            flashSize: true,
            pause: true
          }),
          this.snapshot(`Updated size = 0.`, makeSlots(), origEntries, {
            size: 0,
            pause: true
          })
        ];

        // Clear references and GC entries one by one from left to right
        let remaining = origEntries.map(e => ({ ...e }));
        for (let i = 0; i < origEntries.length; i++) {
          const target = origEntries[i];
          // Flash slot pointer BEFORE setting to null
          snaps.push(
            this.snapshot(
              `Preparing to clear elements[${i}] = null.`,
              makeSlots(),
              remaining,
              {
                size: 0,
                flashSlots: [i],
                pause: true
              }
            )
          );
          workingIds[i] = null;
          snaps.push(
            this.snapshot(
              `elements[${i}] = null; Entry(${target.key}, ${target.val}) eligible for GC.`,
              makeSlots(),
              remaining.map(e => (e.id === target.id ? { ...e, flashEntryCross: true } : e)),
              {
                size: 0,
                redSlots: [i],
                pause: true
              }
            )
          );
          remaining = remaining.filter(e => e.id !== target.id);
          snaps.push(
            this.snapshot(
              `Visualization only: Entry(${target.key}, ${target.val}) reclaimed by GC.`,
              makeSlots(),
              remaining,
              { size: 0 }
            )
          );
        }

        this.pairs = [];
        this.ids = [];
        snaps.push(
          this.snapshot(`Dictionary is now empty.`, buildSlots([], this.capacity), [], {
            size: 0,
            visualOnly: true
          })
        );
        this.scenes = snaps;
      },

      random() {
        const cap = Math.max(6, this.capacity);
        const count = 3 + Math.floor(Math.random() * Math.min(3, cap - 2));
        const chosen = new Set();
        while (chosen.size < count) {
          chosen.add((1 + Math.floor(Math.random() * 19)) * 5);
        }
        const sorted = [...chosen].sort((a, b) => a - b);
        this.pairs = sorted.map((k, i) => [k, RANDOM_WORDS[(k + i) % RANDOM_WORDS.length]]);
        this.ids = this.pairs.map(() => nextId++);
        this.capacity = cap;

        this.scenes = [
          this.snapshot(
            `Populated with ${count} random sorted entries (capacity ${cap}).`,
            buildSlots(this.ids, cap),
            buildEntries(this.pairs, this.ids),
            { size: count, pause: true }
          )
        ];
      }
    };

    return model;
  };
})(globalThis);
