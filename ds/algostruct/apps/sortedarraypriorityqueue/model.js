(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sapq = (domains.sortedarraypriorityqueue = domains.sortedarraypriorityqueue || {});

  const S = AlgoStruct.core.VISUAL_STANDARD;
  const BASE = {
    cell: S.cell,
    cellPitch: S.arrayPitch,
    objGap: S.objectGap,
    structLeftX: 210,
    structTopY: 170,
    arrayLeftX: 350,
    arrayTopY: 170,
    reallocOldArrayY: 105,
    reallocNewArrayY: 375
  };

  function makeStorage(cap, source = []) {
    return Array.from({ length: cap }, (_, i) =>
      i < source.length && source[i] !== undefined ? source[i] : null
    );
  }

  function cloneDomainState(state) {
    const cap = state?.capacity ?? 6;
    const size = Math.max(0, Math.min(cap, state?.size ?? 0));
    return {
      capacity: cap,
      storage: makeStorage(cap, state?.storage || []),
      size
    };
  }

  function createEmptyState(capacity = 6) {
    const cap = Math.max(1, capacity);
    return {
      capacity: cap,
      storage: Array(cap).fill(null),
      size: 0
    };
  }

  function createSampleState(capacity = 6) {
    const cap = Math.max(6, capacity);
    const storage = Array(cap).fill(null);
    // Reverse-sorted (descending): largest (last) at index 0, smallest (first) at index size - 1
    const vals = [9, 7, 5, 2];
    vals.forEach((v, i) => {
      storage[i] = v;
    });
    return {
      capacity: cap,
      storage,
      size: vals.length
    };
  }

  function createRandomState(capacityInput = 6) {
    let cap = Number.isFinite(capacityInput) ? capacityInput : 6;
    if (cap < 1) cap = 6;
    const maxCount = Math.max(1, Math.min(cap, Math.floor((2 * cap) / 3) + 1));
    const sz = Math.min(cap, Math.floor(Math.random() * maxCount) + 1);
    const vals = [];
    for (let k = 0; k < sz; k++) {
      vals.push(Math.floor(Math.random() * 14) + 1);
    }
    vals.sort((a, b) => b - a);
    const storage = Array(cap).fill(null);
    vals.forEach((v, i) => {
      storage[i] = v;
    });
    return {
      capacity: cap,
      storage,
      size: sz
    };
  }

  function activeList(storage, size) {
    return (storage || []).slice(0, Math.max(0, size || 0));
  }

  function isActiveIndex(i, state) {
    if (!state || (state.size ?? 0) <= 0) return false;
    return i >= 0 && i < state.size;
  }

  function buildCells(storage, cap, size, garbageValues = {}, extra = {}) {
    return Array.from({ length: cap }, (_, i) => ({
      id: 'c' + i,
      v: i < storage.length ? storage[i] : null,
      garbageV: Object.prototype.hasOwnProperty.call(garbageValues, i) ? garbageValues[i] : undefined,
      i,
      range: Boolean(extra.range && i >= extra.range[0] && i <= extra.range[1] && i < size)
    }));
  }

  class SortedArrayPriorityQueueModel {
    constructor(domainState) {
      this.state = cloneDomainState(domainState);
      this.capacity = this.state.capacity;
      this.storage = [...this.state.storage];
      this.size = this.state.size;
    }

    snapshot(text, extra = {}) {
      const storage = extra.storage ? [...extra.storage] : [...this.storage];
      const cap = extra.capacity ?? this.capacity;
      const size = extra.size ?? this.size;
      const garbageValues = extra.garbageValues ?? {};
      const originalText = String(text ?? '');
      const visualOnly =
        extra.visualOnly !== undefined ? Boolean(extra.visualOnly) : /^\s*Visualization only:/i.test(originalText);
      const cleanText = visualOnly
        ? extra.keepStatus
          ? originalText.replace(/^\s*Visualization only:\s*/i, '')
          : ''
        : originalText.replace(/^\s*Visualization only:\s*/i, '');

      const meta = {
        cells: extra.cells || buildCells(storage, cap, size, garbageValues, extra),
        capacity: cap,
        size,
        storage,
        garbageValues,
        shouldFit: Boolean(extra.shouldFit),
        ...extra
      };
      delete meta.pause;
      delete meta.visualOnly;
      delete meta.keepStatus;

      const shouldFit = Boolean(extra.shouldFit);
      return AlgoStruct.core.createStepSnapshot(
        {
          capacity: cap,
          storage: [...storage],
          size
        },
        {
          meta,
          kind: visualOnly ? 'transition' : 'step',
          status: visualOnly ? (extra.keepStatus ? 'keep' : 'clear') : 'update',
          pause: extra.pause !== undefined ? extra.pause : 0,
          shouldFit,
          text: cleanText || (visualOnly && !extra.keepStatus ? '' : 'Ready.')
        }
      );
    }

    buildIdleSnapshot(text = 'the SortedArrayPriorityQueue is displayed.') {
      return this.snapshot(text, {
        visualOnly: true,
        keepStatus: true
      });
    }

    emitReferenceAssignment(snaps, {
      beforeStorage,
      afterStorage,
      cap,
      size,
      target,
      source = null,
      beforeExtra = {},
      afterExtra = {},
      afterVisualExtra = afterExtra,
      texts
    }) {
      const push = (st, extra, text, targetColor = false, flashTarget = false, sourceColor = true, visualOnly = false) => {
        snaps.push(
          this.snapshot(text, {
            capacity: cap,
            size,
            storage: [...st],
            ...extra,
            greenReferenceCells: source === null || !sourceColor ? [] : [source],
            redReferenceCells: targetColor ? [target] : [],
            flashRefDots: flashTarget ? [target] : [],
            visualOnly,
            pause: !visualOnly
          })
        );
      };

      push(beforeStorage, beforeExtra, texts[0]);
      push(beforeStorage, beforeExtra, texts[1], false, true);
      push(afterStorage, afterExtra, texts[2], true);
      push(afterStorage, afterVisualExtra, texts[2], false, false, false, true);
    }

    searchPill(label, index, y, fillKey, colorKey, hasArrow = true) {
      return {
        id: 'searchBox:' + label,
        label,
        i: index,
        x: BASE.arrayLeftX + index * BASE.cellPitch,
        y,
        fillKey,
        colorKey,
        hasArrow
      };
    }

    binarySearchSnaps(e, baseStorage, baseSize, baseCap) {
      const snaps = [];
      let left = 0;
      let right = baseSize - 1;
      let mid = null;

      if (baseSize === 0) {
        snaps.push(
          this.snapshot(`Queue is empty (size = 0); insertion index for ${e} is 0.`, {
            capacity: baseCap,
            size: baseSize,
            storage: [...baseStorage],
            flashCells: [0],
            pause: true
          })
        );
        return { snaps, index: 0 };
      }

      const boxes = () => {
        const entries = [
          { label: 'left', index: left, fillKey: 'greenBg', colorKey: 'greenLabel' },
          ...(mid === null ? [] : [{ label: 'mid', index: mid, fillKey: 'purpleBg', colorKey: 'purple' }]),
          { label: 'right', index: right, fillKey: 'rangeBg', colorKey: 'orangeLabel' }
        ];
        const stackCounts = new Map();
        const baseY = BASE.arrayTopY - 78;
        const stepY = 28;
        return entries.map(entry => {
          const level = stackCounts.get(entry.index) || 0;
          stackCounts.set(entry.index, level + 1);
          return this.searchPill(entry.label, entry.index, baseY - level * stepY, entry.fillKey, entry.colorKey, level === 0);
        });
      };

      const snap = (txt, extra = {}) =>
        this.snapshot(txt, {
          capacity: baseCap,
          size: baseSize,
          storage: [...baseStorage],
          range: [left, right],
          searchBoxes: boxes(),
          shouldFit: false,
          pause: true,
          ...extra
        });

      snaps.push(
        snap(`Binary search for ${e} in descending array [0 .. ${baseSize - 1}].`, {
          flashSearchPill: 'left',
          shouldFit: true
        })
      );

      while (left <= right) {
        mid = left + Math.floor((right - left) / 2);
        const midVal = baseStorage[mid];
        const cmpResult =
          e === midVal
            ? { i: mid, text: `${e} == ${midVal} ←`, kind: 'left' }
            : e > midVal
              ? { i: mid, text: `${e} > ${midVal} ←`, kind: 'left' }
              : { i: mid, text: `${e} < ${midVal} →`, kind: 'right' };

        snaps.push(
          snap(`mid = ${mid} (checking elements[${mid}] = ${midVal}).`, {
            flashSearchPill: 'mid',
            searchCompare: { i: mid, text: `${e} ? ${midVal}`, kind: 'check' }
          })
        );
        snaps.push(
          snap(`Comparing ${e} with elements[${mid}] = ${midVal}.`, {
            flashObjects: [mid],
            greenReferenceCells: [mid],
            searchCompare: cmpResult
          })
        );

        if (e >= midVal) {
          right = mid - 1;
          const msg =
            e === midVal
              ? `${e} == ${midVal}: equal priorities go behind (left of) existing ones -> right = mid - 1 = ${right}.`
              : `${e} > ${midVal} -> descending order moves left -> right = mid - 1 = ${right}.`;
          snaps.push(
            snap(msg, {
              flashSearchPill: 'right',
              searchCompare: cmpResult
            })
          );
        } else {
          left = mid + 1;
          snaps.push(
            snap(`${e} < ${midVal} -> descending order moves right -> left = mid + 1 = ${left}.`, {
              flashSearchPill: 'left',
              searchCompare: cmpResult
            })
          );
        }
      }

      mid = null;
      snaps.push(
        snap(`Insertion position found at index ${left}.`, {
          flashSearchPill: 'left',
          flashCells: left < baseCap ? [left] : []
        })
      );

      return { snaps, index: left };
    }

    reallocCells(vals, oldStorage, oldCap, newCap, copiedCount = 0) {
      const newStorage = Array.from({ length: newCap }, (_, i) => (i < copiedCount ? vals[i] : null));
      const oldCells = Array.from({ length: oldCap }, (_, i) => ({
        id: 'old' + i,
        fromId: 'c' + i,
        i,
        v: i < oldStorage.length ? oldStorage[i] : null,
        x: BASE.arrayLeftX + i * BASE.cellPitch,
        y: BASE.reallocOldArrayY,
        active: i < oldStorage.length && oldStorage[i] !== null && oldStorage[i] !== undefined
      }));
      const newCells = Array.from({ length: newCap }, (_, i) => ({
        id: 'new' + i,
        i,
        v: newStorage[i],
        x: BASE.arrayLeftX + i * BASE.cellPitch,
        y: BASE.reallocNewArrayY,
        active: i < copiedCount
      }));
      return [...oldCells, ...newCells];
    }

    reallocLabels(oldCap, newCap) {
      const center = BASE.cell / 2;
      const centeredLabelX = cap => BASE.arrayLeftX + ((cap - 1) * BASE.cellPitch) / 2 + center;
      return [
        { text: 'old elements', x: centeredLabelX(oldCap), y: BASE.reallocOldArrayY - 46, color: 'muted' },
        { text: 'new elements', x: centeredLabelX(newCap), y: BASE.reallocNewArrayY - 46, color: 'greenLabel' }
      ];
    }

    reallocSnapshot(text, vals, oldStorage, oldCap, newCap, copiedCount, extra = {}) {
      return this.snapshot(text, {
        capacity: oldCap,
        storage: [...oldStorage],
        size: vals.length,
        cells: this.reallocCells(vals, oldStorage, oldCap, newCap, copiedCount),
        labels: this.reallocLabels(oldCap, newCap),
        arrayPointerId: 'old0',
        ...extra
      });
    }

    reallocFinalSnapshot(text, vals, newCap, extra = {}) {
      const finalStorage = Array.from({ length: newCap }, (_, i) => (i < vals.length ? vals[i] : null));
      const finalCells = buildCells(finalStorage, newCap, vals.length).map(c => ({
        ...c,
        fromId: 'new' + c.i
      }));
      return this.snapshot(text, {
        capacity: newCap,
        storage: finalStorage,
        size: vals.length,
        cells: finalCells,
        ...extra
      });
    }

    ensureSnaps(need, lead) {
      const snaps = [];
      if (this.size + need <= this.capacity) {
        return {
          cap: this.capacity,
          storage: [...this.storage],
          size: this.size,
          snaps
        };
      }

      snaps.push(
        this.snapshot(`${lead} the array is full, so capacity must be doubled.`, {
          flashSize: true,
          pause: true
        })
      );

      const vals = activeList(this.storage, this.size);
      const oldStorage = [...this.storage];
      let newCap = Math.max(1, this.capacity * 2);
      while (this.size + need > newCap) newCap *= 2;

      snaps.push(
        this.reallocSnapshot(
          `A new larger array (${newCap}) is allocated; the current array moves up as old elements.`,
          vals,
          oldStorage,
          this.capacity,
          newCap,
          0,
          { shouldFit: true, pause: true }
        )
      );

      for (let k = 0; k < vals.length; k++) {
        const x = BASE.arrayLeftX + k * BASE.cellPitch;
        snaps.push(
          this.reallocSnapshot(
            `Copying element at index ${k} (${vals[k]}) to new elements[${k}].`,
            vals,
            oldStorage,
            this.capacity,
            newCap,
            k,
            {
              ghosts: [{ id: 'copy' + k, i: k, v: vals[k], x, y: BASE.reallocOldArrayY, border: false }]
            }
          )
        );
        snaps.push(
          this.reallocSnapshot(
            `The copied reference reaches new elements[${k}].`,
            vals,
            oldStorage,
            this.capacity,
            newCap,
            k,
            {
              ghosts: [{ id: 'copy' + k, i: k, v: vals[k], x, y: BASE.reallocNewArrayY, border: false }]
            }
          )
        );
        snaps.push(
          this.reallocSnapshot(
            `Destination slot ${k} in the new array is filled.`,
            vals,
            oldStorage,
            this.capacity,
            newCap,
            k + 1,
            {
              flashCellIds: ['new' + k],
              pause: true
            }
          )
        );
      }

      snaps.push(
        this.reallocSnapshot(
          'All elements have been copied in order; elements will now point to the new array.',
          vals,
          oldStorage,
          this.capacity,
          newCap,
          vals.length,
          { greenQueue: true, flashElements: true, pause: true }
        )
      );
      snaps.push(
        this.reallocSnapshot(
          'The elements reference now points to the new internal array.',
          vals,
          oldStorage,
          this.capacity,
          newCap,
          vals.length,
          { arrayPointerId: 'new0', redElements: true, pause: true }
        )
      );
      snaps.push(
        this.reallocSnapshot(
          'The old internal array is now unreachable and eligible for garbage collection (GC).',
          vals,
          oldStorage,
          this.capacity,
          newCap,
          vals.length,
          { arrayPointerId: 'new0', crossOldArray: true, pause: true }
        )
      );
      snaps.push(
        this.reallocFinalSnapshot(
          'Visualization only: the old array is collected (GC) and the new array moves into position.',
          vals,
          newCap,
          {
            shouldFit: true,
            visualOnly: true,
            pause: true
          }
        )
      );
      snaps.push(
        this.reallocFinalSnapshot(
          `Capacity is now ${newCap}.`,
          vals,
          newCap,
          {
            shouldFit: true,
            pause: true
          }
        )
      );

      const finalStorage = Array.from({ length: newCap }, (_, i) => (i < vals.length ? vals[i] : null));
      return {
        cap: newCap,
        storage: finalStorage,
        size: vals.length,
        snaps
      };
    }

    enqueue(e) {
      const snaps = [
        this.snapshot('Visualization only: the current SortedArrayPriorityQueue state is displayed before enqueueing.')
      ];
      const ec = this.ensureSnaps(1, 'Before enqueueing,');
      snaps.push(...ec.snaps);

      const cap = ec.cap;
      const st = [...ec.storage];
      const curSize = ec.size;

      const bs = this.binarySearchSnaps(e, st, curSize, cap);
      snaps.push(...bs.snaps);

      const idx = bs.index;
      const work = [...st];
      let insertBeforeExtra = {};
      let insertAfterExtra = {};

      if (idx < curSize) {
        const source = [];
        for (let j = idx; j < curSize; j++) source.push(j);

        const hide = [...source];
        const oldObjs = source.map(j => ({
          id: 'shiftObj' + j,
          i: j,
          v: work[j],
          x: BASE.arrayLeftX + j * BASE.cellPitch,
          y: BASE.arrayTopY,
          border: false
        }));

        const changed = [];
        for (let j = curSize - 1; j >= idx; j--) {
          const beforeChanged = [...changed];
          changed.push({ from: j + 1, objId: 'shiftObj' + j });
          const unchanged = [];
          for (let k = idx; k <= j; k++) unchanged.push({ from: k, objId: 'shiftObj' + k });
          const beforeExtra = {
            objBoxes: oldObjs,
            refArrows: [
              ...beforeChanged,
              ...(j + 1 < curSize ? [{ from: j + 1, objId: 'shiftObj' + (j + 1) }] : []),
              ...unchanged
            ],
            hideObjectIndices: hide
          };
          this.emitReferenceAssignment(snaps, {
            beforeStorage: work,
            afterStorage: work,
            cap,
            size: curSize,
            source: j,
            target: j + 1,
            beforeExtra,
            afterExtra: { ...beforeExtra, refArrows: [...changed, ...unchanged] },
            texts: [
              `elements[${j}] is read as the source reference.`,
              `elements[${j + 1}] is selected as the destination.`,
              `elements[${j + 1}] now references the object from elements[${j}].`
            ]
          });
        }

        const moved = source.map(j => ({
          id: 'shiftObj' + j,
          fromId: 'shiftObj' + j,
          i: j + 1,
          v: work[j],
          x: BASE.arrayLeftX + (j + 1) * BASE.cellPitch,
          y: BASE.arrayTopY,
          border: false
        }));
        snaps.push(
          this.snapshot('Visualization only: shifted value objects aligned.', {
            capacity: cap,
            size: curSize,
            storage: [...work],
            objBoxes: moved,
            refArrows: [...changed, { from: idx, objId: 'shiftObj' + idx }],
            hideObjectIndices: hide
          })
        );

        for (let j = curSize - 1; j >= idx; j--) work[j + 1] = work[j];
        const newObj = {
          id: 'newInsertObj',
          i: idx,
          v: e,
          x: BASE.arrayLeftX + idx * BASE.cellPitch,
          y: BASE.arrayTopY,
          border: false
        };
        insertBeforeExtra = {
          objBoxes: [...moved, newObj],
          refArrows: [...changed, { from: idx, objId: 'shiftObj' + idx }],
          hideObjectIndices: [...hide, idx]
        };
        insertAfterExtra = {
          ...insertBeforeExtra,
          refArrows: [...changed, { from: idx, objId: 'newInsertObj' }]
        };
      }

      const beforeStore = [...work];
      work[idx] = e;
      const newSize = curSize + 1;

      this.emitReferenceAssignment(snaps, {
        beforeStorage: beforeStore,
        afterStorage: work,
        cap,
        size: curSize,
        target: idx,
        beforeExtra: insertBeforeExtra,
        afterExtra: insertAfterExtra,
        texts: [
          `The new value object ${e} is ready to be stored at elements[${idx}].`,
          `elements[${idx}] is selected as the insertion slot.`,
          `elements[${idx}] now references the new value ${e}.`
        ]
      });

      snaps.push(
        this.snapshot(`Incremented size to ${newSize}.`, {
          capacity: cap,
          size: newSize,
          storage: [...work],
          flashSize: true,
          flashCells: [idx],
          pause: true
        })
      );

      snaps.push(
        this.snapshot(`Enqueued ${e} at index ${idx}. Ready.`, {
          capacity: cap,
          size: newSize,
          storage: [...work],
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: {
          capacity: cap,
          storage: work,
          size: newSize
        },
        result: idx
      };
    }

    firstOp() {
      if (this.size === 0) {
        return {
          snapshots: [
            this.snapshot('The priority queue is empty: first() would throw EmptyQueueException.', {
              flashSize: true,
              pause: true
            }),
            this.snapshot('Empty priority queue. Ready.', {
              visualOnly: true,
              keepStatus: true
            })
          ],
          nextState: cloneDomainState(this.state),
          result: null
        };
      }

      const firstIdx = this.size - 1;
      const firstVal = this.storage[firstIdx];
      const snaps = [
        this.snapshot('Visualization only: the current SortedArrayPriorityQueue state is displayed before first().'),
        this.snapshot(`first() accesses elements[size - 1] = elements[${firstIdx}].`, {
          cellLabels: [{ text: 'elements[size - 1]', i: firstIdx }],
          greenReferenceCells: [firstIdx],
          flashValueCells: [firstIdx],
          flashSize: true,
          pause: true
        }),
        this.snapshot(`The highest-priority (first) element is elements[${firstIdx}] = ${firstVal} (not removed).`, {
          cellLabels: [{ text: 'elements[size - 1]', i: firstIdx }],
          greenReferenceCells: [firstIdx],
          flashValueCells: [firstIdx],
          pause: true
        }),
        this.snapshot('Visualization only: the reference arrow is redrawn in its normal color.', {
          pause: true
        }),
        this.snapshot(`First() -> ${firstVal}. Ready.`, {
          visualOnly: true,
          keepStatus: true
        })
      ];

      return { snapshots: snaps, nextState: cloneDomainState(this.state), result: firstVal };
    }

    dequeue() {
      if (this.size === 0) {
        return {
          snapshots: [
            this.snapshot('The priority queue is empty: dequeue() would throw EmptyQueueException.', {
              flashSize: true,
              pause: true
            }),
            this.snapshot('Empty priority queue. Ready.', {
              visualOnly: true,
              keepStatus: true
            })
          ],
          nextState: cloneDomainState(this.state),
          result: null
        };
      }

      const stBeforeNull = [...this.storage];
      const stAfterNull = [...this.storage];
      const firstIdx = this.size - 1;
      const removedValue = stBeforeNull[firstIdx];
      const newSize = this.size - 1;
      const unreachable = { [firstIdx]: removedValue };
      stAfterNull[firstIdx] = null;

      const snaps = [
        this.snapshot('Visualization only: the current SortedArrayPriorityQueue state is displayed before dequeue().', {
          storage: stBeforeNull
        }),
        this.snapshot(`First, elements[size - 1] (elements[${firstIdx}]) is set to null in O(1).`, {
          storage: [...stAfterNull],
          garbageValues: unreachable,
          flashCells: [firstIdx],
          pause: true
        }),
        this.snapshot(`The size field is decremented to ${newSize}.`, {
          storage: [...stAfterNull],
          size: newSize,
          garbageValues: unreachable,
          flashSize: true,
          pause: true
        }),
        this.snapshot('The removed value object is unreachable; the garbage collector may reclaim it later.', {
          storage: [...stAfterNull],
          size: newSize,
          garbageValues: unreachable,
          crossCells: [firstIdx],
          pause: true
        }),
        this.snapshot('Visualization only: the unreachable value object is removed from the drawing.', {
          storage: [...stAfterNull],
          size: newSize,
          pause: true
        }),
        this.snapshot(`Dequeued first element (${removedValue} removed). Ready.`, {
          storage: [...stAfterNull],
          size: newSize,
          visualOnly: true,
          keepStatus: true
        })
      ];

      return {
        snapshots: snaps,
        nextState: {
          capacity: this.capacity,
          storage: stAfterNull,
          size: newSize
        },
        result: null
      };
    }

    isEmpty() {
      const empty = this.size === 0;
      return {
        snapshots: [
          this.snapshot('isEmpty() checks whether size == 0.', { flashSize: true, pause: true }),
          this.snapshot(`Result: isEmpty() = ${empty}.`, { flashSize: true, pause: true }),
          this.snapshot(`isEmpty() -> ${empty}. Ready.`, { visualOnly: true, keepStatus: true })
        ],
        nextState: cloneDomainState(this.state),
        result: empty
      };
    }

    sizeOp() {
      return {
        snapshots: [
          this.snapshot('size() returns the integer field size.', { flashSize: true, pause: true }),
          this.snapshot(`Result: size() = ${this.size}.`, { flashSize: true, pause: true }),
          this.snapshot(`Size() -> ${this.size}. Ready.`, { visualOnly: true, keepStatus: true })
        ],
        nextState: cloneDomainState(this.state),
        result: this.size
      };
    }

    clear() {
      const st = [...this.storage];
      const oldSize = this.size;
      const snaps = [
        this.snapshot('Visualization only: the current SortedArrayPriorityQueue state is displayed before clear().')
      ];

      for (let j = 0; j < oldSize; j++) {
        if (st[j] === null || st[j] === undefined) continue;
        const removedValue = st[j];
        st[j] = null;
        const garbage = { [j]: removedValue };
        snaps.push(
          this.snapshot(`elements[${j}] is set to null. Its value is still visible, but no array reference points to it.`, {
            storage: [...st],
            size: oldSize,
            garbageValues: garbage,
            flashCells: [j],
            pause: true
          })
        );
        snaps.push(
          this.snapshot(`The former value at index ${j} is unreachable; the garbage collector may reclaim it later.`, {
            storage: [...st],
            size: oldSize,
            garbageValues: garbage,
            crossCells: [j],
            pause: true
          })
        );
        snaps.push(
          this.snapshot('Visualization only: the unreachable value object is removed from the drawing.', {
            storage: [...st],
            size: oldSize,
            pause: true
          })
        );
      }

      snaps.push(
        this.snapshot('The size field is set to 0.', {
          storage: [...st],
          size: 0,
          flashSize: true,
          pause: true
        })
      );
      snaps.push(
        this.snapshot('Cleared SortedArrayPriorityQueue. Ready.', {
          storage: [...st],
          size: 0,
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: {
          capacity: this.capacity,
          storage: [...st],
          size: 0
        },
        result: 0
      };
    }
  }

  sapq.SORTEDARRAYPRIORITYQUEUE_BASE = BASE;
  sapq.cloneDomainState = cloneDomainState;
  sapq.createEmptyState = createEmptyState;
  sapq.createSampleState = createSampleState;
  sapq.createRandomState = createRandomState;
  sapq.isActiveIndex = isActiveIndex;
  sapq.activeList = activeList;
  sapq.SortedArrayPriorityQueueModel = SortedArrayPriorityQueueModel;
})(globalThis);
