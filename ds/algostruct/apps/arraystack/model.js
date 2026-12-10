(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraystack = (domains.arraystack = domains.arraystack || {});

  const S = AlgoStruct.core.VISUAL_STANDARD;
  const BASE = {
    cell: S.cell,
    cellPitch: S.arrayPitch,
    objGap: S.objectGap,
    structLeftX: 210,
    structTopY: 170,
    arrayLeftX: 325,
    arrayTopY: 170,
    reallocOldArrayY: 115,
    reallocNewArrayY: 375
  };

  function makeStorage(vals, cap) {
    return Array.from({ length: cap }, (_, i) => (i < vals.length ? vals[i] : null));
  }

  function cloneDomainState(state) {
    return {
      values: [...(state?.values || [])],
      capacity: state?.capacity ?? 6,
      storage: [...(state?.storage || [])]
    };
  }

  function createEmptyState(capacity = 6) {
    return {
      values: [],
      capacity,
      storage: makeStorage([], capacity)
    };
  }

  function createSampleState(capacity = 6) {
    const cap = Math.max(6, capacity);
    const values = [3, 8, 5, 2];
    return {
      values,
      capacity: cap,
      storage: makeStorage(values, cap)
    };
  }

  function createRandomState(capacityInput = 6) {
    let cap = Number.isFinite(capacityInput) ? capacityInput : 6;
    if (cap < 6) cap = 6;
    const sz = Math.floor(Math.random() * Math.floor((2 * cap) / 3)) + 1;
    const vals = [];
    while (vals.length < sz) {
      const v = Math.floor(Math.random() * 9) + 1;
      if (!vals.includes(v) || cap > 9) vals.push(v);
    }
    return {
      values: vals,
      capacity: cap,
      storage: makeStorage(vals, cap)
    };
  }

  function buildCells(vals, cap, storage, garbageValues = {}) {
    return Array.from({ length: cap }, (_, i) => ({
      id: 'c' + i,
      v: i < storage.length ? storage[i] : null,
      garbageV: Object.prototype.hasOwnProperty.call(garbageValues, i) ? garbageValues[i] : undefined,
      i
    }));
  }

  class ArrayStackModel {
    constructor(domainState) {
      this.state = cloneDomainState(domainState);
      this.values = [...this.state.values];
      this.capacity = this.state.capacity;
      this.storage = this.state.storage.length ? [...this.state.storage] : makeStorage(this.values, this.capacity);
    }

    snapshot(text, vals = this.values, cap = this.capacity, extra = {}) {
      const st = extra.storage ? [...extra.storage] : makeStorage(vals, cap);
      const garbageValues = extra.garbageValues ?? {};
      const originalText = String(text ?? '');
      const visualOnly =
        extra.visualOnly !== undefined ? Boolean(extra.visualOnly) : /^\s*Visualization only:/i.test(originalText);
      const cleanText = visualOnly
        ? extra.keepStatus
          ? originalText.replace(/^\s*Visualization only:\s*/i, '')
          : ''
        : originalText;
      const snapSize = extra.size ?? vals.length;

      const meta = {
        cells: extra.cells || buildCells(vals, cap, st, garbageValues),
        size: snapSize,
        capacity: cap,
        storage: st,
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
          values: [...vals].slice(0, snapSize),
          capacity: cap,
          storage: [...st]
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

    buildIdleSnapshot(text = 'the ArrayStack is displayed.') {
      return this.snapshot(text, this.values, this.capacity, {
        size: this.values.length,
        storage: [...this.storage],
        visualOnly: true,
        keepStatus: true
      });
    }

    reallocCells(vals, oldCap, newCap, copiedCount = 0) {
      const oldStorage = makeStorage(vals, oldCap);
      const newStorage = makeStorage(vals.slice(0, copiedCount), newCap);
      const oldCells = Array.from({ length: oldCap }, (_, i) => ({
        id: 'old' + i,
        fromId: 'c' + i,
        i,
        v: oldStorage[i],
        x: BASE.arrayLeftX + i * BASE.cellPitch,
        y: BASE.reallocOldArrayY,
        active: i < vals.length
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

    reallocSnapshot(text, vals, oldCap, newCap, copiedCount, extra = {}) {
      return this.snapshot(text, vals, oldCap, {
        size: vals.length,
        capacity: oldCap,
        cells: this.reallocCells(vals, oldCap, newCap, copiedCount),
        labels: this.reallocLabels(oldCap, newCap),
        arrayPointerId: 'old0',
        ...extra
      });
    }

    reallocFinalSnapshot(text, vals, newCap, extra = {}) {
      const finalStorage = makeStorage(vals, newCap);
      const finalCells = buildCells(vals, newCap, finalStorage).map(c => ({
        ...c,
        fromId: 'new' + c.i
      }));
      return this.snapshot(text, vals, newCap, {
        size: vals.length,
        capacity: newCap,
        storage: finalStorage,
        cells: finalCells,
        ...extra
      });
    }

    ensureSnaps(vals, cap, need, lead) {
      const snaps = [];
      if (vals.length + need <= cap) return { cap, snaps };

      snaps.push(
        this.snapshot(`${lead} the array is full, so capacity must be ensured.`, vals, cap, {
          size: vals.length,
          storage: makeStorage(vals, cap),
          flashSize: true,
          pause: true
        })
      );

      let newCap = Math.max(1, cap * 2);
      while (vals.length + need > newCap) newCap *= 2;

      snaps.push(
        this.reallocSnapshot(
          `A new larger array (${newCap}) is allocated; the current array moves to become the old array.`,
          vals,
          cap,
          newCap,
          0,
          { shouldFit: true, pause: true }
        )
      );

      for (let i = 0; i < vals.length; i++) {
        const copyX = BASE.arrayLeftX + i * BASE.cellPitch;
        snaps.push(
          this.reallocSnapshot(`Copying the object reference at index ${i} to the new internal array.`, vals, cap, newCap, i, {
            ghosts: [{ id: 'copy' + i, i, v: vals[i], x: copyX, y: BASE.reallocOldArrayY, border: false }]
          })
        );
        snaps.push(
          this.reallocSnapshot(
            'Visualization only: the copied reference is animated into the new internal array.',
            vals,
            cap,
            newCap,
            i,
            {
              ghosts: [{ id: 'copy' + i, i, v: vals[i], x: copyX, y: BASE.reallocNewArrayY, border: false }]
            }
          )
        );
        snaps.push(
          this.reallocSnapshot(`The destination reference slot ${i} in the new internal array is filled.`, vals, cap, newCap, i + 1, {
            flashCellIds: ['new' + i],
            pause: true
          })
        );
      }

      snaps.push(
        this.reallocSnapshot(
          'All active stack references have been copied; the stack will now refer to the new internal array.',
          vals,
          cap,
          newCap,
          vals.length,
          { greenStack: true, flashElements: true, pause: true }
        )
      );
      snaps.push(
        this.reallocSnapshot(
          'The elements reference now points to the new internal array.',
          vals,
          cap,
          newCap,
          vals.length,
          { arrayPointerId: 'new0', redElements: true, pause: true }
        )
      );
      snaps.push(
        this.reallocSnapshot(
          'The old internal array is now unreachable and eligible for garbage collection (GC).',
          vals,
          cap,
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
        this.reallocFinalSnapshot(`The effective capacity is now the length of the new internal array: ${newCap}.`, vals, newCap, {
          pause: true
        })
      );

      return { cap: newCap, snaps };
    }

    push(e) {
      const old = [...this.values];
      const oldCap = this.capacity;
      const snaps = [
        this.snapshot('Visualization only: the current ArrayStack state is displayed before the operation begins.', old, oldCap, {
          size: old.length,
          storage: [...this.storage]
        })
      ];

      const ec = this.ensureSnaps(old, oldCap, 1, 'Before pushing,');
      snaps.push(...ec.snaps);

      const cap = ec.cap;
      const st = makeStorage(old, cap);
      st[old.length] = e;

      snaps.push(
        this.snapshot('The new object reference is stored at the next free array slot.', old, cap, {
          size: old.length,
          storage: [...st],
          flashCells: [old.length],
          pause: true
        })
      );

      const vals = [...old, e];
      snaps.push(
        this.snapshot('The size field is incremented; the new value is now the top element.', vals, cap, {
          size: vals.length,
          storage: [...st],
          flashSize: true,
          flashCells: [old.length],
          pause: true
        })
      );

      snaps.push(
        this.snapshot(`Pushed ${e}. Ready.`, vals, cap, {
          size: vals.length,
          storage: [...st],
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: { values: vals, capacity: cap, storage: [...st] },
        result: e
      };
    }

    top() {
      if (this.values.length === 0) {
        return {
          snapshots: [
            this.snapshot('The stack is empty: top() would throw EmptyStackException.', this.values, this.capacity, {
              size: 0,
              storage: [...this.storage],
              flashSize: true,
              pause: true
            }),
            this.snapshot('Empty stack. Ready.', this.values, this.capacity, {
              size: 0,
              storage: [...this.storage],
              visualOnly: true,
              keepStatus: true
            })
          ],
          nextState: cloneDomainState(this.state),
          result: null
        };
      }

      const i = this.values.length - 1;
      const topVal = this.values[i];
      const snaps = [
        this.snapshot('Visualization only: the current ArrayStack state is displayed before the operation begins.', this.values, this.capacity, {
          size: this.values.length,
          storage: [...this.storage]
        }),
        this.snapshot('The top reference is read without removing it.', this.values, this.capacity, {
          size: this.values.length,
          storage: [...this.storage],
          cellLabels: [{ text: 'elements[size-1]', i }],
          greenReferenceCells: [i],
          flashValueCells: [i],
          pause: true
        }),
        this.snapshot(`Top value is ${topVal}.`, this.values, this.capacity, {
          size: this.values.length,
          storage: [...this.storage],
          cellLabels: [{ text: 'elements[size-1]', i }],
          greenReferenceCells: [i],
          flashValueCells: [i],
          pause: true
        }),
        this.snapshot('Visualization only: the reference arrow returns to its normal color.', this.values, this.capacity, {
          size: this.values.length,
          storage: [...this.storage],
          pause: true
        }),
        this.snapshot(`Top() -> ${topVal}. Ready.`, this.values, this.capacity, {
          size: this.values.length,
          storage: [...this.storage],
          visualOnly: true,
          keepStatus: true
        })
      ];

      return { snapshots: snaps, nextState: cloneDomainState(this.state), result: topVal };
    }

    pop() {
      if (this.values.length === 0) {
        return {
          snapshots: [
            this.snapshot('The stack is empty: pop() would throw EmptyStackException.', this.values, this.capacity, {
              size: 0,
              storage: [...this.storage],
              flashSize: true,
              pause: true
            }),
            this.snapshot('Empty stack. Ready.', this.values, this.capacity, {
              size: 0,
              storage: [...this.storage],
              visualOnly: true,
              keepStatus: true
            })
          ],
          nextState: cloneDomainState(this.state),
          result: null
        };
      }

      const old = [...this.values];
      const cap = this.capacity;
      const i = old.length - 1;
      const removedValue = old[i];
      const stBeforeNull = [...this.storage];
      const stAfterNull = [...this.storage];
      stAfterNull[i] = null;
      const vals = old.slice(0, -1);
      const unreachable = { [i]: removedValue };

      const snaps = [
        this.snapshot('Visualization only: the current ArrayStack state is displayed before the operation begins.', old, cap, {
          size: old.length,
          storage: stBeforeNull
        }),
        this.snapshot('The top array slot is set to null.', old, cap, {
          size: old.length,
          storage: stAfterNull,
          garbageValues: unreachable,
          flashCells: [i],
          pause: true
        }),
        this.snapshot('The size field is decremented; the former top object is no longer in the logical stack.', vals, cap, {
          size: vals.length,
          storage: stAfterNull,
          garbageValues: unreachable,
          flashSize: true,
          flashCells: [i],
          pause: true
        }),
        this.snapshot('The former top object is no longer reachable and may later be reclaimed by GC.', vals, cap, {
          size: vals.length,
          storage: stAfterNull,
          garbageValues: unreachable,
          crossCells: [i],
          pause: true
        }),
        this.snapshot('Visualization only: the unreachable value object is removed from the drawing.', vals, cap, {
          size: vals.length,
          storage: stAfterNull,
          pause: true
        }),
        this.snapshot(`Popped ${removedValue}. Ready.`, vals, cap, {
          size: vals.length,
          storage: stAfterNull,
          visualOnly: true,
          keepStatus: true
        })
      ];

      return {
        snapshots: snaps,
        nextState: { values: vals, capacity: cap, storage: stAfterNull },
        result: removedValue
      };
    }

    isEmpty() {
      const empty = this.values.length === 0;
      const snaps = [
        this.snapshot('The size field is checked to determine whether the stack is empty.', this.values, this.capacity, {
          size: this.values.length,
          storage: [...this.storage],
          flashSize: true,
          pause: true
        }),
        this.snapshot(`isEmpty() returned ${empty}.`, this.values, this.capacity, {
          size: this.values.length,
          storage: [...this.storage],
          flashSize: true,
          pause: true
        }),
        this.snapshot(`isEmpty() -> ${empty}. Ready.`, this.values, this.capacity, {
          size: this.values.length,
          storage: [...this.storage],
          visualOnly: true,
          keepStatus: true
        })
      ];
      return { snapshots: snaps, nextState: cloneDomainState(this.state), result: empty };
    }

    sizeOp() {
      const sz = this.values.length;
      const snaps = [
        this.snapshot('The size field is read directly.', this.values, this.capacity, {
          size: sz,
          storage: [...this.storage],
          flashSize: true,
          pause: true
        }),
        this.snapshot(`size() returned ${sz}.`, this.values, this.capacity, {
          size: sz,
          storage: [...this.storage],
          flashSize: true,
          pause: true
        }),
        this.snapshot(`Size() -> ${sz}. Ready.`, this.values, this.capacity, {
          size: sz,
          storage: [...this.storage],
          visualOnly: true,
          keepStatus: true
        })
      ];
      return { snapshots: snaps, nextState: cloneDomainState(this.state), result: sz };
    }

    clear() {
      const old = [...this.values];
      const st = [...this.storage];
      const oldSize = old.length;
      const snaps = [
        this.snapshot('Visualization only: the current ArrayStack state is displayed before the operation begins.', old, this.capacity, {
          size: oldSize,
          storage: [...st]
        })
      ];

      for (let j = 0; j < st.length; j++) {
        if (st[j] === null || st[j] === undefined) continue;
        const removedValue = st[j];
        st[j] = null;
        const garbage = { [j]: removedValue };
        snaps.push(
          this.snapshot(`The reference at index ${j} is set to null.`, old, this.capacity, {
            size: oldSize,
            storage: [...st],
            garbageValues: garbage,
            flashCells: [j],
            pause: true
          })
        );
        snaps.push(
          this.snapshot(`The former value at index ${j} is no longer reachable and may later be reclaimed by GC.`, old, this.capacity, {
            size: oldSize,
            storage: [...st],
            garbageValues: garbage,
            crossCells: [j],
            pause: true
          })
        );
        snaps.push(
          this.snapshot(`Visualization only: the unreachable value object at index ${j} is removed from the drawing.`, old, this.capacity, {
            size: oldSize,
            storage: [...st],
            pause: true
          })
        );
      }

      snaps.push(
        this.snapshot('All used references are null; the size field is set to 0.', [], this.capacity, {
          size: 0,
          storage: [...st],
          flashSize: true,
          pause: true
        })
      );
      snaps.push(
        this.snapshot('Cleared ArrayStack. Ready.', [], this.capacity, {
          size: 0,
          storage: [...st],
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: { values: [], capacity: this.capacity, storage: [...st] },
        result: 0
      };
    }
  }

  arraystack.ARRAYSTACK_BASE = BASE;
  arraystack.cloneDomainState = cloneDomainState;
  arraystack.createEmptyState = createEmptyState;
  arraystack.createSampleState = createSampleState;
  arraystack.createRandomState = createRandomState;
  arraystack.ArrayStackModel = ArrayStackModel;
})(globalThis);
