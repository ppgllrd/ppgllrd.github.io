(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraydeque = (domains.arraydeque = domains.arraydeque || {});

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
    return Array.from({ length: cap }, (_, i) => (i < source.length && source[i] !== undefined ? source[i] : null));
  }

  function cloneDomainState(state) {
    const cap = state?.capacity ?? 6;
    return {
      capacity: cap,
      storage: makeStorage(cap, state?.storage || []),
      first: state?.first ?? 0,
      last: state?.last ?? cap - 1,
      size: state?.size ?? 0
    };
  }

  function createEmptyState(capacity = 6) {
    const cap = Math.max(1, capacity);
    return {
      capacity: cap,
      storage: Array(cap).fill(null),
      first: 0,
      last: cap - 1,
      size: 0
    };
  }

  function createSampleState(capacity = 6) {
    const cap = Math.max(6, capacity);
    const storage = Array(cap).fill(null);
    const first = cap - 2;
    const vals = [5, 9, 7, 2];
    vals.forEach((v, k) => {
      storage[(first + k) % cap] = v;
    });
    return {
      capacity: cap,
      storage,
      first,
      last: (first + vals.length - 1) % cap,
      size: vals.length
    };
  }

  function createRandomState(capacityInput = 6) {
    let cap = Number.isFinite(capacityInput) ? capacityInput : 6;
    if (cap < 6) cap = 6;
    const storage = Array(cap).fill(null);
    const sz = Math.floor(Math.random() * Math.floor((2 * cap) / 3)) + 1;
    const vals = [];
    while (vals.length < sz) {
      const v = Math.floor(Math.random() * 9) + 1;
      if (!vals.includes(v) || cap > 9) vals.push(v);
    }
    const p = Math.random();
    const first = p < 0.25 ? 0 : p < 0.5 ? 1 : p < 0.75 ? cap - 2 : Math.floor(Math.random() * cap);
    const last = (first + sz - 1) % cap;
    vals.forEach((v, k) => {
      storage[(first + k) % cap] = v;
    });
    return {
      capacity: cap,
      storage,
      first,
      last,
      size: sz
    };
  }

  function isActiveIndex(i, state) {
    if (!state || state.size <= 0) return false;
    if (state.first <= state.last) return i >= state.first && i <= state.last;
    return i >= state.first || i <= state.last;
  }

  function activeList(storage, first, size, cap) {
    const out = [];
    for (let k = 0; k < size; k++) {
      out.push(storage[(first + k) % cap]);
    }
    return out;
  }

  function buildCells(storage, cap, garbageValues = {}) {
    return Array.from({ length: cap }, (_, i) => ({
      id: 'c' + i,
      v: i < storage.length ? storage[i] : null,
      garbageV: Object.prototype.hasOwnProperty.call(garbageValues, i) ? garbageValues[i] : undefined,
      i
    }));
  }

  class ArrayDequeModel {
    constructor(domainState) {
      this.state = cloneDomainState(domainState);
      this.capacity = this.state.capacity;
      this.storage = [...this.state.storage];
      this.first = this.state.first;
      this.last = this.state.last;
      this.size = this.state.size;
    }

    snapshot(text, extra = {}) {
      const storage = extra.storage ? [...extra.storage] : [...this.storage];
      const cap = extra.capacity ?? this.capacity;
      const first = extra.first ?? this.first;
      const last = extra.last ?? this.last;
      const size = extra.size ?? this.size;
      const garbageValues = extra.garbageValues ?? {};
      const originalText = String(text ?? '');
      const visualOnly =
        extra.visualOnly !== undefined ? Boolean(extra.visualOnly) : /^\s*Visualization only:/i.test(originalText);
      const cleanText = visualOnly
        ? extra.keepStatus
          ? originalText.replace(/^\s*Visualization only:\s*/i, '')
          : ''
        : originalText;

      const meta = {
        cells: extra.cells || buildCells(storage, cap, garbageValues),
        capacity: cap,
        first,
        last,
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
          first,
          last,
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

    buildIdleSnapshot(text = 'the ArrayDeque is displayed.') {
      return this.snapshot(text, {
        visualOnly: true,
        keepStatus: true
      });
    }

    nextIndex(i, cap = this.capacity) {
      return (i + 1) % cap;
    }

    prevIndex(i, cap = this.capacity) {
      return (i - 1 + cap) % cap;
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
        first: this.first,
        last: this.last,
        size: this.size,
        cells: this.reallocCells(vals, oldStorage, oldCap, newCap, copiedCount),
        labels: this.reallocLabels(oldCap, newCap),
        arrayPointerId: 'old0',
        ...extra
      });
    }

    reallocFinalSnapshot(text, vals, newCap, extra = {}) {
      const finalStorage = Array.from({ length: newCap }, (_, i) => (i < vals.length ? vals[i] : null));
      const finalCells = buildCells(finalStorage, newCap).map(c => ({
        ...c,
        fromId: 'new' + c.i
      }));
      return this.snapshot(text, {
        capacity: newCap,
        storage: finalStorage,
        first: 0,
        last: vals.length > 0 ? vals.length - 1 : newCap - 1,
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
          first: this.first,
          last: this.last,
          snaps
        };
      }

      snaps.push(
        this.snapshot(`${lead} the circular array is full, so capacity must be ensured.`, {
          flashSize: true,
          pause: true
        })
      );

      const vals = activeList(this.storage, this.first, this.size, this.capacity);
      const oldStorage = [...this.storage];
      const sourceIndices = Array.from({ length: this.size }, (_, k) => (this.first + k) % this.capacity);
      let newCap = Math.max(1, this.capacity * 2);
      while (this.size + need > newCap) newCap *= 2;

      snaps.push(
        this.reallocSnapshot(
          `A new larger array (${newCap}) is allocated; the current circular array moves smoothly to become the old array.`,
          vals,
          oldStorage,
          this.capacity,
          newCap,
          0,
          { shouldFit: true, pause: true }
        )
      );

      for (let k = 0; k < vals.length; k++) {
        const sourceIndex = sourceIndices[k];
        const fromX = BASE.arrayLeftX + sourceIndex * BASE.cellPitch;
        const toX = BASE.arrayLeftX + k * BASE.cellPitch;
        snaps.push(
          this.reallocSnapshot(
            `Copying deque element ${k} from old elements[${sourceIndex}] to new elements[${k}].`,
            vals,
            oldStorage,
            this.capacity,
            newCap,
            k,
            {
              ghosts: [{ id: 'copy' + k, i: k, v: vals[k], x: fromX, y: BASE.reallocOldArrayY, border: false }]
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
              ghosts: [{ id: 'copy' + k, i: k, v: vals[k], x: toX, y: BASE.reallocNewArrayY, border: false }]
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
          'All deque elements have been copied in logical order; elements will now point to the new array.',
          vals,
          oldStorage,
          this.capacity,
          newCap,
          vals.length,
          { greenDeque: true, flashElements: true, pause: true }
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
          'The new array replaces the old one; first becomes 0 and last becomes size - 1.',
          vals,
          newCap,
          {
            shouldFit: true,
            flashFirst: true,
            flashLast: true,
            pause: true
          }
        )
      );

      const finalStorage = Array.from({ length: newCap }, (_, i) => (i < vals.length ? vals[i] : null));
      return {
        cap: newCap,
        storage: finalStorage,
        first: 0,
        last: vals.length > 0 ? vals.length - 1 : newCap - 1,
        snaps
      };
    }

    prepend(e) {
      const snaps = [
        this.snapshot('Visualization only: the current ArrayDeque state is displayed before the operation begins.')
      ];
      const ec = this.ensureSnaps(1, 'Before prepending,');
      snaps.push(...ec.snaps);

      const cap = ec.cap;
      const st = [...ec.storage];
      const first = ec.first;
      const last = ec.last;
      let size = this.size;
      const newFirst = this.prevIndex(first, cap);

      snaps.push(
        this.snapshot('The first field is updated to retreat(first).', {
          capacity: cap,
          storage: [...st],
          first: newFirst,
          last,
          size,
          flashFirst: true,
          pause: true
        })
      );

      st[newFirst] = e;
      snaps.push(
        this.snapshot(`The new reference is stored at elements[${newFirst}].`, {
          capacity: cap,
          storage: [...st],
          first: newFirst,
          last,
          size,
          flashCells: [newFirst],
          pause: true
        })
      );

      size += 1;
      snaps.push(
        this.snapshot('The size field is incremented; the element becomes the new first element.', {
          capacity: cap,
          storage: [...st],
          first: newFirst,
          last,
          size,
          flashSize: true,
          flashCells: [newFirst],
          pause: true
        })
      );

      snaps.push(
        this.snapshot(`Prepended ${e} at index ${newFirst}. Ready.`, {
          capacity: cap,
          storage: [...st],
          first: newFirst,
          last,
          size,
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: {
          capacity: cap,
          storage: st,
          first: newFirst,
          last,
          size
        },
        result: newFirst
      };
    }

    append(e) {
      const snaps = [
        this.snapshot('Visualization only: the current ArrayDeque state is displayed before the operation begins.')
      ];
      const ec = this.ensureSnaps(1, 'Before appending,');
      snaps.push(...ec.snaps);

      const cap = ec.cap;
      const st = [...ec.storage];
      const first = ec.first;
      const last = ec.last;
      let size = this.size;
      const newLast = this.nextIndex(last, cap);

      snaps.push(
        this.snapshot('The last field is updated to advance(last).', {
          capacity: cap,
          storage: [...st],
          first,
          last: newLast,
          size,
          flashLast: true,
          pause: true
        })
      );

      st[newLast] = e;
      snaps.push(
        this.snapshot(`The new reference is stored at elements[${newLast}].`, {
          capacity: cap,
          storage: [...st],
          first,
          last: newLast,
          size,
          flashCells: [newLast],
          pause: true
        })
      );

      size += 1;
      snaps.push(
        this.snapshot('The size field is incremented; the element becomes the new last element.', {
          capacity: cap,
          storage: [...st],
          first,
          last: newLast,
          size,
          flashSize: true,
          flashCells: [newLast],
          pause: true
        })
      );

      snaps.push(
        this.snapshot(`Appended ${e} at index ${newLast}. Ready.`, {
          capacity: cap,
          storage: [...st],
          first,
          last: newLast,
          size,
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: {
          capacity: cap,
          storage: st,
          first,
          last: newLast,
          size
        },
        result: newLast
      };
    }

    firstOp() {
      if (this.size === 0) {
        return {
          snapshots: [
            this.snapshot('The deque is empty: first() would throw EmptyDequeException.', {
              flashSize: true,
              pause: true
            }),
            this.snapshot('Empty deque. Ready.', {
              visualOnly: true,
              keepStatus: true
            })
          ],
          nextState: cloneDomainState(this.state),
          result: null
        };
      }

      const firstVal = this.storage[this.first];
      const snaps = [
        this.snapshot('Visualization only: the current ArrayDeque state is displayed before the operation begins.'),
        this.snapshot('first() accesses elements[first].', {
          cellLabels: [{ text: 'elements[first]', i: this.first }],
          greenReferenceCells: [this.first],
          flashValueCells: [this.first],
          flashFirst: true,
          pause: true
        }),
        this.snapshot(`The first element is elements[${this.first}] = ${firstVal}.`, {
          cellLabels: [{ text: 'elements[first]', i: this.first }],
          greenReferenceCells: [this.first],
          flashValueCells: [this.first],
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

    lastOp() {
      if (this.size === 0) {
        return {
          snapshots: [
            this.snapshot('The deque is empty: last() would throw EmptyDequeException.', {
              flashSize: true,
              pause: true
            }),
            this.snapshot('Empty deque. Ready.', {
              visualOnly: true,
              keepStatus: true
            })
          ],
          nextState: cloneDomainState(this.state),
          result: null
        };
      }

      const lastVal = this.storage[this.last];
      const snaps = [
        this.snapshot('Visualization only: the current ArrayDeque state is displayed before the operation begins.'),
        this.snapshot('last() accesses elements[last].', {
          cellLabels: [{ text: 'elements[last]', i: this.last }],
          greenReferenceCells: [this.last],
          flashValueCells: [this.last],
          flashLast: true,
          pause: true
        }),
        this.snapshot(`The last element is elements[${this.last}] = ${lastVal}.`, {
          cellLabels: [{ text: 'elements[last]', i: this.last }],
          greenReferenceCells: [this.last],
          flashValueCells: [this.last],
          pause: true
        }),
        this.snapshot('Visualization only: the reference arrow is redrawn in its normal color.', {
          pause: true
        }),
        this.snapshot(`Last() -> ${lastVal}. Ready.`, {
          visualOnly: true,
          keepStatus: true
        })
      ];

      return { snapshots: snaps, nextState: cloneDomainState(this.state), result: lastVal };
    }

    deleteFirst() {
      if (this.size === 0) {
        return {
          snapshots: [
            this.snapshot('The deque is empty: deleteFirst() would throw EmptyDequeException.', {
              flashSize: true,
              pause: true
            }),
            this.snapshot('Empty deque. Ready.', {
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
      const oldFirst = this.first;
      const removedValue = stBeforeNull[oldFirst];
      const newFirst = this.nextIndex(this.first);
      const newSize = this.size - 1;
      const unreachable = { [oldFirst]: removedValue };
      stAfterNull[oldFirst] = null;

      const snaps = [
        this.snapshot('Visualization only: the current ArrayDeque state is displayed before the operation begins.', {
          storage: stBeforeNull
        }),
        this.snapshot(`First, elements[${oldFirst}] is set to null.`, {
          storage: [...stAfterNull],
          garbageValues: unreachable,
          flashCells: [oldFirst],
          pause: true
        }),
        this.snapshot('The first field is advanced and the size field is decremented.', {
          storage: [...stAfterNull],
          first: newFirst,
          last: this.last,
          size: newSize,
          garbageValues: unreachable,
          flashFirst: true,
          flashSize: true,
          pause: true
        }),
        this.snapshot('The value that used to be first is unreachable; the garbage collector may reclaim it later.', {
          storage: [...stAfterNull],
          first: newFirst,
          last: this.last,
          size: newSize,
          garbageValues: unreachable,
          crossCells: [oldFirst],
          pause: true
        }),
        this.snapshot('Visualization only: the unreachable value object is removed from the drawing.', {
          storage: [...stAfterNull],
          first: newFirst,
          last: this.last,
          size: newSize,
          pause: true
        }),
        this.snapshot(`Deleted first (${removedValue}). Ready.`, {
          storage: [...stAfterNull],
          first: newFirst,
          last: this.last,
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
          first: newFirst,
          last: this.last,
          size: newSize
        },
        result: removedValue
      };
    }

    deleteLast() {
      if (this.size === 0) {
        return {
          snapshots: [
            this.snapshot('The deque is empty: deleteLast() would throw EmptyDequeException.', {
              flashSize: true,
              pause: true
            }),
            this.snapshot('Empty deque. Ready.', {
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
      const oldLast = this.last;
      const removedValue = stBeforeNull[oldLast];
      const newLast = this.prevIndex(this.last);
      const newSize = this.size - 1;
      const unreachable = { [oldLast]: removedValue };
      stAfterNull[oldLast] = null;

      const snaps = [
        this.snapshot('Visualization only: the current ArrayDeque state is displayed before the operation begins.', {
          storage: stBeforeNull
        }),
        this.snapshot(`First, elements[${oldLast}] is set to null.`, {
          storage: [...stAfterNull],
          garbageValues: unreachable,
          flashCells: [oldLast],
          pause: true
        }),
        this.snapshot('The last field is retreated and the size field is decremented.', {
          storage: [...stAfterNull],
          first: this.first,
          last: newLast,
          size: newSize,
          garbageValues: unreachable,
          flashLast: true,
          flashSize: true,
          pause: true
        }),
        this.snapshot('The value that used to be last is unreachable; the garbage collector may reclaim it later.', {
          storage: [...stAfterNull],
          first: this.first,
          last: newLast,
          size: newSize,
          garbageValues: unreachable,
          crossCells: [oldLast],
          pause: true
        }),
        this.snapshot('Visualization only: the unreachable value object is removed from the drawing.', {
          storage: [...stAfterNull],
          first: this.first,
          last: newLast,
          size: newSize,
          pause: true
        }),
        this.snapshot(`Deleted last (${removedValue}). Ready.`, {
          storage: [...stAfterNull],
          first: this.first,
          last: newLast,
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
          first: this.first,
          last: newLast,
          size: newSize
        },
        result: removedValue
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
      const oldFirst = this.first;
      const oldLast = this.last;
      const oldSize = this.size;
      const snaps = [
        this.snapshot('Visualization only: the current ArrayDeque state is displayed before the operation begins.')
      ];

      for (let j = 0; j < st.length; j++) {
        if (st[j] === null || st[j] === undefined) continue;
        const removedValue = st[j];
        st[j] = null;
        const garbage = { [j]: removedValue };
        snaps.push(
          this.snapshot(`elements[${j}] is set to null. Its value is still visible, but no array reference points to it.`, {
            storage: [...st],
            first: oldFirst,
            last: oldLast,
            size: oldSize,
            garbageValues: garbage,
            flashCells: [j],
            pause: true
          })
        );
        snaps.push(
          this.snapshot(`The former value at index ${j} is unreachable; the garbage collector may reclaim it later.`, {
            storage: [...st],
            first: oldFirst,
            last: oldLast,
            size: oldSize,
            garbageValues: garbage,
            crossCells: [j],
            pause: true
          })
        );
        snaps.push(
          this.snapshot('Visualization only: the unreachable value object is removed from the drawing.', {
            storage: [...st],
            first: oldFirst,
            last: oldLast,
            size: oldSize,
            pause: true
          })
        );
      }

      const resetLast = this.capacity - 1;
      snaps.push(
        this.snapshot('The size field is set to 0, first is reset to 0, and last is reset to elements.length - 1.', {
          storage: [...st],
          first: 0,
          last: resetLast,
          size: 0,
          flashFirst: true,
          flashLast: true,
          flashSize: true,
          pause: true
        })
      );
      snaps.push(
        this.snapshot('Cleared ArrayDeque. Ready.', {
          storage: [...st],
          first: 0,
          last: resetLast,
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
          first: 0,
          last: resetLast,
          size: 0
        },
        result: 0
      };
    }
  }

  arraydeque.ARRAYDEQUE_BASE = BASE;
  arraydeque.cloneDomainState = cloneDomainState;
  arraydeque.createEmptyState = createEmptyState;
  arraydeque.createSampleState = createSampleState;
  arraydeque.createRandomState = createRandomState;
  arraydeque.isActiveIndex = isActiveIndex;
  arraydeque.activeList = activeList;
  arraydeque.ArrayDequeModel = ArrayDequeModel;
})(globalThis);
