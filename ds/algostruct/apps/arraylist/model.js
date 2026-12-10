(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraylist = (domains.arraylist = domains.arraylist || {});

  const S = AlgoStruct.core.VISUAL_STANDARD;
  const BASE = {
    cell: S.cell,
    cellPitch: S.arrayPitch,
    objGap: S.objectGap,
    structLeftX: 210,
    structTopY: 160,
    arrayLeftX: 325,
    arrayTopY: 160,
    reallocOldArrayY: 125,
    reallocNewArrayY: 405
  };

  function makeDisplayStorage(vals, cap) {
    return Array.from({ length: cap }, (_, i) => (i < vals.length ? vals[i] : '?'));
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
      storage: []
    };
  }

  function createSampleState(capacity = 6) {
    const cap = Math.max(6, capacity);
    const values = [4, 7, 2, 9];
    return {
      values,
      capacity: cap,
      storage: [...values]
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
    if (Math.random() < 0.33) vals.sort((a, b) => a - b);
    return {
      values: vals,
      capacity: cap,
      storage: [...vals]
    };
  }

  function commitStorage(prevStorage, vals, cap) {
    const next = Array.from({ length: cap }, (_, i) => prevStorage?.[i]);
    vals.forEach((v, i) => {
      next[i] = v;
    });
    return next;
  }

  function buildCells(vals, cap, baseStorage, storageOverride = null) {
    return Array.from({ length: cap }, (_, i) => {
      if (storageOverride) {
        return {
          id: 'c' + i,
          v: storageOverride[i] !== undefined ? storageOverride[i] : '?',
          i
        };
      }
      const hasVal = i < vals.length && vals[i] !== undefined;
      const hasStored = baseStorage && i < baseStorage.length && baseStorage[i] !== undefined;
      return {
        id: 'c' + i,
        v: hasVal ? vals[i] : hasStored ? baseStorage[i] : '?',
        i
      };
    });
  }

  class ArrayListModel {
    constructor(domainState) {
      this.state = cloneDomainState(domainState);
      this.values = [...this.state.values];
      this.capacity = this.state.capacity;
      this.storage = [...this.state.storage];
    }

    snapshot(text, vals = this.values, cap = this.capacity, extra = {}) {
      const storageOverride = extra.storage ?? null;
      const originalText = String(text ?? '');
      const visualOnly =
        extra.visualOnly !== undefined ? Boolean(extra.visualOnly) : /^\s*Visualization only:/i.test(originalText);
      const cleanText = visualOnly ? (extra.keepStatus ? originalText.replace(/^\s*Visualization only:\s*/i, '') : '') : originalText;
      const snapSize = extra.size ?? vals.length;
      const domainSnap = {
        values: [...vals].slice(0, snapSize),
        capacity: cap,
        storage: storageOverride ? [...storageOverride] : [...this.storage]
      };
      const meta = {
        cells: extra.cells || buildCells(vals, cap, this.storage, storageOverride),
        size: snapSize,
        capacity: cap,
        shouldFit: Boolean(extra.shouldFit),
        ...extra
      };
      delete meta.pause;
      delete meta.visualOnly;
      delete meta.keepStatus;

      const shouldFit = Boolean(extra.shouldFit);
      return AlgoStruct.core.createStepSnapshot(domainSnap, {
        meta,
        kind: visualOnly ? 'transition' : 'step',
        status: visualOnly ? (extra.keepStatus ? 'keep' : 'clear') : 'update',
        pause: extra.pause !== undefined ? extra.pause : 0,
        shouldFit,
        text: cleanText || (visualOnly && !extra.keepStatus ? '' : 'Ready.')
      });
    }

    buildIdleSnapshot(text = 'the ArrayList state is displayed.') {
      return this.snapshot(text, this.values, this.capacity, {
        size: this.values.length,
        visualOnly: true,
        keepStatus: true
      });
    }

    emitReferenceAssignment(snaps, {
      beforeVals,
      afterVals,
      cap,
      source = null,
      target,
      beforeExtra = {},
      afterExtra = {},
      texts
    }) {
      const push = (vals, extra, text, targetColor = false, flashTarget = false, sourceColor = true, visualOnly = false) => {
        snaps.push(
          this.snapshot(text, vals, cap, {
            ...extra,
            greenObjectArrows: sourceColor && source !== null ? [source] : [],
            redObjectArrows: targetColor ? [target] : [],
            flashRefDots: flashTarget ? [target] : [],
            visualOnly,
            pause: !visualOnly
          })
        );
      };

      push(beforeVals, beforeExtra, texts[0]);
      push(beforeVals, beforeExtra, texts[1], false, true);
      push(afterVals, afterExtra, texts[2], true, false);
      push(afterVals, afterExtra, texts[2], false, false, false, true);
    }

    reallocCells(vals, oldCap, newCap, copiedCount = 0) {
      const stored = this.storage || [];
      const oldCells = Array.from({ length: oldCap }, (_, i) => ({
        id: 'old' + i,
        fromId: 'c' + i,
        i,
        v: i < vals.length ? vals[i] : stored[i] !== undefined ? stored[i] : '?',
        x: BASE.arrayLeftX + i * BASE.cellPitch,
        y: BASE.reallocOldArrayY
      }));
      const newCells = Array.from({ length: newCap }, (_, i) => ({
        id: 'new' + i,
        i,
        v: i < copiedCount ? vals[i] : '?',
        x: BASE.arrayLeftX + i * BASE.cellPitch,
        y: BASE.reallocNewArrayY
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
      const finalCells = buildCells(vals, newCap, this.storage).map(c => ({
        ...c,
        fromId: 'new' + c.i
      }));
      return this.snapshot(text, vals, newCap, {
        size: vals.length,
        capacity: newCap,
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
          pause: true
        })
      );

      let newCap = Math.max(1, cap * 2);
      while (vals.length + need > newCap) newCap *= 2;

      snaps.push(
        this.reallocSnapshot(`A new array with double capacity (${newCap}) is allocated.`, vals, cap, newCap, 0, {
          shouldFit: true,
          pause: true
        })
      );

      for (let i = 0; i < vals.length; i++) {
        const copyX = BASE.arrayLeftX + i * BASE.cellPitch;
        snaps.push(
          this.reallocSnapshot(`Copying reference ${i} from the old array to the new array.`, vals, cap, newCap, i, {
            ghosts: [{ id: 'copy' + i, i, v: vals[i], x: copyX, y: BASE.reallocOldArrayY, border: false }]
          })
        );
        snaps.push(
          this.reallocSnapshot(`Reference ${i} has been copied into the new array.`, vals, cap, newCap, i, {
            ghosts: [{ id: 'copy' + i, i, v: vals[i], x: copyX, y: BASE.reallocNewArrayY, border: false }],
            pause: true
          })
        );
        snaps.push(
          this.reallocSnapshot(
            `The new array now contains the first ${i + 1} copied reference${i === 0 ? '' : 's'}.`,
            vals,
            cap,
            newCap,
            i + 1,
            { flashRefDots: [i], pause: true }
          )
        );
      }

      snaps.push(
        this.reallocSnapshot('All references are copied; the list reference is used to reach elements.', vals, cap, newCap, vals.length, {
          greenList: true,
          flashElements: true,
          pause: true
        })
      );
      snaps.push(
        this.reallocSnapshot('The elements field is selected to refer to the new internal array.', vals, cap, newCap, vals.length, {
          flashElements: true,
          pause: true
        })
      );
      snaps.push(
        this.reallocSnapshot('The elements reference now points to the new internal array.', vals, cap, newCap, vals.length, {
          arrayPointerId: 'new0',
          redElements: true,
          pause: true
        })
      );
      snaps.push(
        this.reallocSnapshot(
          'The old internal array is now unreachable and eligible for garbage collection (GC).',
          vals,
          cap,
          newCap,
          vals.length,
          {
            arrayPointerId: 'new0',
            crossOldArray: true,
            pause: true
          }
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

    insert(idx, e) {
      const old = [...this.values];
      const oldCap = this.capacity;
      const snaps = [
        this.snapshot('The algorithm starts from the current ArrayList state.', old, oldCap, { size: old.length })
      ];
      const ec = this.ensureSnaps(old, oldCap, 1, 'Before inserting,');
      snaps.push(...ec.snaps);

      const cap = ec.cap;
      let work = [...old];
      let insertBeforeExtra = { size: old.length };
      let insertAfterExtra = { size: old.length };

      if (idx < old.length) {
        const source = [];
        for (let j = idx; j < old.length; j++) source.push(j);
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
        for (let j = old.length - 1; j >= idx; j--) {
          const beforeChanged = [...changed];
          changed.push({ from: j + 1, objId: 'shiftObj' + j });
          const unchanged = [];
          for (let k = idx; k <= j; k++) unchanged.push({ from: k, objId: 'shiftObj' + k });
          const beforeExtra = {
            size: old.length,
            objBoxes: oldObjs,
            refArrows: [
              ...beforeChanged,
              ...(j + 1 < old.length ? [{ from: j + 1, objId: 'shiftObj' + (j + 1) }] : []),
              ...unchanged
            ],
            hideObjectIndices: hide
          };
          this.emitReferenceAssignment(snaps, {
            beforeVals: work,
            afterVals: work,
            cap,
            source: j,
            target: j + 1,
            beforeExtra,
            afterExtra: { ...beforeExtra, refArrows: [...changed, ...unchanged] },
            texts: [
              `The reference in cell ${j} is read as the source.`,
              `The pointer in cell ${j + 1} is selected as the destination.`,
              `Cell ${j + 1} now points to the object currently referenced by cell ${j}.`
            ]
          });
        }

        snaps.push(
          this.snapshot('For an instant, the insertion cell and the next cell both reference the leftmost shifted object.', work, cap, {
            size: old.length,
            objBoxes: oldObjs,
            refArrows: [...changed, { from: idx, objId: 'shiftObj' + idx }],
            hideObjectIndices: hide,
            pause: true
          })
        );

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
          this.snapshot('Visualization only: shifted value objects are redrawn one position to the right.', work, cap, {
            size: old.length,
            objBoxes: moved,
            refArrows: [...changed, { from: idx, objId: 'shiftObj' + idx }],
            hideObjectIndices: hide,
            pause: true
          })
        );

        const shifted = [...work];
        for (let j = old.length - 1; j >= idx; j--) shifted[j + 1] = shifted[j];
        work = shifted;

        const newObj = {
          id: 'newInsertObj',
          i: idx,
          v: e,
          x: BASE.arrayLeftX + idx * BASE.cellPitch,
          y: BASE.arrayTopY,
          border: false
        };
        insertBeforeExtra = {
          size: old.length,
          objBoxes: [...moved, newObj],
          refArrows: [...changed, { from: idx, objId: 'shiftObj' + idx }],
          hideObjectIndices: [...hide, idx]
        };
        insertAfterExtra = {
          ...insertBeforeExtra,
          refArrows: [...changed, { from: idx, objId: 'newInsertObj' }]
        };
      }

      const beforeAssignment = [...work];
      work[idx] = e;
      const finalVals = work.slice(0, old.length + 1);
      this.emitReferenceAssignment(snaps, {
        beforeVals: beforeAssignment,
        afterVals: finalVals,
        cap,
        target: idx,
        beforeExtra: insertBeforeExtra,
        afterExtra: insertAfterExtra,
        texts: [
          `The new object is ready to be stored at index ${idx}.`,
          `The pointer in cell ${idx} is selected as the destination.`,
          `The new object reference is stored at index ${idx}.`
        ]
      });

      snaps.push(
        this.snapshot('The size field is incremented after the insertion.', finalVals, cap, {
          size: old.length,
          flashSize: true,
          pause: true
        })
      );

      const finalStorage = makeDisplayStorage(finalVals, cap);
      snaps.push(
        this.snapshot(`Inserted ${e} at index ${idx}. Ready.`, finalVals, cap, {
          size: finalVals.length,
          storage: finalStorage,
          visualOnly: true,
          keepStatus: true
        })
      );

      const nextState = {
        values: finalVals,
        capacity: cap,
        storage: commitStorage(this.storage, finalVals, cap)
      };
      return { snapshots: snaps, nextState, result: idx };
    }

    append(e) {
      const old = [...this.values];
      const oldCap = this.capacity;
      const snaps = [
        this.snapshot('The algorithm starts from the current ArrayList state.', old, oldCap, { size: old.length })
      ];
      const ec = this.ensureSnaps(old, oldCap, 1, 'Before appending,');
      snaps.push(...ec.snaps);

      const cap = ec.cap;
      const beforeSizeIncrement = [...old];
      beforeSizeIncrement[old.length] = e;

      snaps.push(
        this.snapshot('The new object reference is written at array index size.', beforeSizeIncrement, cap, {
          size: old.length,
          flashRefDots: [old.length],
          pause: true
        })
      );

      const vals = [...old, e];
      snaps.push(
        this.snapshot('The size field is incremented after storing the new element.', vals, cap, {
          size: old.length,
          flashSize: true,
          pause: true
        })
      );

      const committed = commitStorage(this.storage, vals, cap);
      snaps.push(
        this.snapshot(`Appended ${e} at index ${vals.length - 1}. Ready.`, vals, cap, {
          size: vals.length,
          storage: committed,
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: { values: vals, capacity: cap, storage: committed },
        result: vals.length - 1
      };
    }

    get(idx) {
      const labelX = BASE.arrayLeftX + idx * BASE.cellPitch + BASE.cell / 2;
      const labelY = BASE.arrayTopY - 50;
      const val = this.values[idx];

      const snaps = [
        this.snapshot('The algorithm starts from the current ArrayList state.', this.values, this.capacity, {
          size: this.values.length
        }),
        this.snapshot(`The reference at index ${idx} is selected directly.`, this.values, this.capacity, {
          size: this.values.length,
          labels: [{ text: `elements[${idx}]`, x: labelX, y: labelY, color: 'dark' }],
          greenObjectArrows: [idx],
          pause: true
        }),
        this.snapshot(`The object referenced at index ${idx} is highlighted.`, this.values, this.capacity, {
          size: this.values.length,
          flashObjects: [idx],
          pause: true
        }),
        this.snapshot(`Lookup result: get(${idx}) = ${val}.`, this.values, this.capacity, {
          size: this.values.length,
          flashObjects: [idx],
          pause: true
        }),
        this.snapshot(`get(${idx}) -> ${val}. Ready.`, this.values, this.capacity, {
          size: this.values.length,
          visualOnly: true,
          keepStatus: true
        })
      ];

      return { snapshots: snaps, nextState: cloneDomainState(this.state), result: val };
    }

    set(idx, e) {
      const old = [...this.values];
      const upd = [...old];
      upd[idx] = e;
      const labelX = BASE.arrayLeftX + idx * BASE.cellPitch + BASE.cell / 2;
      const labelY = BASE.arrayTopY - 50;
      const accessLabel = [{ text: `elements[${idx}]`, x: labelX, y: labelY, color: 'dark' }];

      const snaps = [
        this.snapshot('The algorithm starts from the current ArrayList state.', old, this.capacity, {
          size: old.length
        }),
        this.snapshot(`The reference at index ${idx} is selected directly.`, old, this.capacity, {
          size: old.length,
          labels: accessLabel,
          greenObjectArrows: [idx],
          pause: true
        }),
        this.snapshot(`The reference at index ${idx} is selected before replacement.`, old, this.capacity, {
          size: old.length,
          flashRefDots: [idx],
          pause: true
        }),
        this.snapshot(`The value at index ${idx} is updated to ${e}.`, upd, this.capacity, {
          size: upd.length,
          flashCells: [idx],
          pause: true
        }),
        this.snapshot(`Set index ${idx} to ${e}. Ready.`, upd, this.capacity, {
          size: upd.length,
          visualOnly: true,
          keepStatus: true
        })
      ];

      return {
        snapshots: snaps,
        nextState: {
          values: upd,
          capacity: this.capacity,
          storage: commitStorage(this.storage, upd, this.capacity)
        },
        result: old[idx]
      };
    }

    deleteAt(idx) {
      const old = [...this.values];
      const cap = this.capacity;
      const removedValue = old[idx];
      let work = [...old];
      const snaps = [
        this.snapshot('The algorithm starts from the current ArrayList state.', old, cap, { size: old.length })
      ];

      if (idx === old.length - 1) {
        const delObj = {
          id: 'deleteLastObj',
          i: idx,
          v: old[idx],
          x: BASE.arrayLeftX + idx * BASE.cellPitch,
          y: BASE.arrayTopY,
          border: false
        };
        snaps.push(
          this.snapshot('The last reference cell flashes before being set to null.', old, cap, {
            size: old.length,
            flashRefDots: [idx],
            pause: true
          })
        );
        work[idx] = '?';
        snaps.push(
          this.snapshot('The last reference is now null; its arrow is removed and the null-reference circle remains.', old, cap, {
            size: old.length,
            storage: [...work],
            objBoxes: [delObj],
            hideObjectIndices: [idx],
            pause: true
          })
        );
        snaps.push(
          this.snapshot('The removed last object has no remaining references, so it will be reclaimed by the garbage collector.', old, cap, {
            size: old.length,
            storage: [...work],
            objBoxes: [delObj],
            hideObjectIndices: [idx],
            crossObjectIds: ['deleteLastObj'],
            pause: true
          })
        );
        snaps.push(
          this.snapshot('Visualization only: the unreachable value object is removed from the drawing', old, cap, {
            size: old.length,
            storage: [...work],
            pause: true
          })
        );
        const finalVals = old.slice(0, old.length - 1);
        const finalStorage = makeDisplayStorage(finalVals, cap);
        snaps.push(
          this.snapshot('The size field is decremented.', finalVals, cap, {
            size: finalVals.length,
            storage: finalStorage,
            flashSize: true,
            pause: true
          })
        );
        snaps.push(
          this.snapshot(`Deleted ${removedValue} from index ${idx}. Ready.`, finalVals, cap, {
            size: finalVals.length,
            storage: finalStorage,
            visualOnly: true,
            keepStatus: true
          })
        );

        return {
          snapshots: snaps,
          nextState: { values: finalVals, capacity: cap, storage: commitStorage(this.storage, work, cap) },
          result: removedValue
        };
      }

      const source = [];
      for (let j = idx; j < old.length; j++) source.push(j);
      const hide = [...source];
      const objs = source.map(j => ({
        id: 'shiftObj' + j,
        i: j,
        v: old[j],
        x: BASE.arrayLeftX + j * BASE.cellPitch,
        y: BASE.arrayTopY,
        border: false
      }));
      const directRefs = source.map(j => ({ from: j, objId: 'shiftObj' + j }));

      snaps.push(
        this.snapshot('The affected references are exposed before shifting starts.', work, cap, {
          size: old.length,
          objBoxes: objs,
          refArrows: directRefs,
          hideObjectIndices: hide,
          pause: true
        })
      );

      const changed = [];
      for (let j = idx + 1; j < old.length; j++) {
        const beforeChanged = [...changed];
        changed.push({ from: j - 1, objId: 'shiftObj' + j });
        const unchanged = [];
        for (let k = j; k < old.length; k++) unchanged.push({ from: k, objId: 'shiftObj' + k });
        const beforeExtra = {
          size: old.length,
          objBoxes: objs,
          refArrows: [...beforeChanged, { from: j - 1, objId: 'shiftObj' + (j - 1) }, ...unchanged],
          hideObjectIndices: hide
        };
        this.emitReferenceAssignment(snaps, {
          beforeVals: work,
          afterVals: work,
          cap,
          source: j,
          target: j - 1,
          beforeExtra,
          afterExtra: { ...beforeExtra, refArrows: [...changed, ...unchanged] },
          texts: [
            `The reference in cell ${j} is read as the source.`,
            `The pointer in cell ${j - 1} is selected as the destination.`,
            `Cell ${j - 1} now points to the object currently referenced by cell ${j}.`
          ]
        });
      }

      snaps.push(
        this.snapshot('Before values move left, two references point to the last value: the old last cell and the new last cell.', work, cap, {
          size: old.length,
          objBoxes: objs,
          refArrows: [...changed, { from: old.length - 1, objId: 'shiftObj' + (old.length - 1) }],
          hideObjectIndices: hide,
          pause: true
        })
      );

      snaps.push(
        this.snapshot('The removed object has no remaining references, so it will be reclaimed by the garbage collector.', work, cap, {
          size: old.length,
          objBoxes: objs,
          refArrows: [...changed, { from: old.length - 1, objId: 'shiftObj' + (old.length - 1) }],
          hideObjectIndices: hide,
          crossObjectIds: ['shiftObj' + idx],
          pause: true
        })
      );

      for (let j = idx + 1; j < old.length; j++) work[j - 1] = work[j];
      const moved = source
        .filter(j => j !== idx)
        .map(j => ({
          id: 'shiftObj' + j,
          fromId: 'shiftObj' + j,
          i: j - 1,
          v: old[j],
          x: BASE.arrayLeftX + (j - 1) * BASE.cellPitch,
          y: BASE.arrayTopY,
          border: false
        }));
      const oldLastStillPoints = { from: old.length - 1, objId: 'shiftObj' + (old.length - 1) };

      snaps.push(
        this.snapshot('Visualization only: remaining value objects are redrawn one position to the left.', work, cap, {
          size: old.length,
          objBoxes: moved,
          refArrows: [...changed, oldLastStillPoints],
          hideObjectIndices: hide,
          pause: true
        })
      );

      snaps.push(
        this.snapshot('The old last cell is overwritten with null to avoid keeping a duplicate reference.', work, cap, {
          size: old.length,
          objBoxes: moved,
          refArrows: [...changed, oldLastStillPoints],
          hideObjectIndices: hide,
          flashRefDots: [old.length - 1],
          pause: true
        })
      );

      work[old.length - 1] = '?';
      snaps.push(
        this.snapshot('The old last cell is set to null.', work, cap, {
          size: old.length,
          storage: [...work],
          objBoxes: moved,
          refArrows: [...changed],
          hideObjectIndices: hide,
          pause: true
        })
      );

      const finalVals = old.filter((_, i) => i !== idx);
      const finalStorage = makeDisplayStorage(finalVals, cap);
      snaps.push(
        this.snapshot('The size field is decremented.', finalVals, cap, {
          size: finalVals.length,
          storage: finalStorage,
          flashSize: true,
          pause: true
        })
      );
      snaps.push(
        this.snapshot(`Deleted ${removedValue} from index ${idx}. Ready.`, finalVals, cap, {
          size: finalVals.length,
          storage: finalStorage,
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: { values: finalVals, capacity: cap, storage: commitStorage(this.storage, work, cap) },
        result: removedValue
      };
    }

    clear() {
      const old = [...this.values];
      const work = makeDisplayStorage(this.values, this.capacity);
      const snaps = [
        this.snapshot('The algorithm starts from the current ArrayList state.', old, this.capacity, {
          size: old.length,
          storage: [...work]
        })
      ];

      for (let j = 0; j < old.length; j++) {
        if (work[j] === '?') continue;
        const gcObj = {
          id: 'gcClearObj' + j,
          i: j,
          v: old[j],
          x: BASE.arrayLeftX + j * BASE.cellPitch,
          y: BASE.arrayTopY,
          border: false
        };
        snaps.push(
          this.snapshot(`The reference at index ${j} is about to be set to null.`, old, this.capacity, {
            size: old.length,
            storage: [...work],
            flashRefDots: [j],
            pause: true
          })
        );
        work[j] = '?';
        snaps.push(
          this.snapshot(`The reference at index ${j} is now null.`, old, this.capacity, {
            size: old.length,
            storage: [...work],
            objBoxes: [gcObj],
            hideObjectIndices: [j],
            flashRefDots: [j],
            pause: true
          })
        );
        snaps.push(
          this.snapshot(
            `The object formerly referenced at index ${j} is no longer reachable and may be reclaimed by GC.`,
            old,
            this.capacity,
            {
              size: old.length,
              storage: [...work],
              objBoxes: [gcObj],
              hideObjectIndices: [j],
              crossObjectIds: ['gcClearObj' + j],
              pause: true
            }
          )
        );
        snaps.push(
          this.snapshot('Visualization only: the unreachable value object is removed from the drawing', old, this.capacity, {
            size: old.length,
            storage: [...work],
            pause: true
          })
        );
      }

      snaps.push(
        this.snapshot('The size field is set to 0. The allocated array is kept.', [], this.capacity, {
          size: 0,
          storage: [...work],
          flashSize: true,
          pause: true
        })
      );
      snaps.push(
        this.snapshot('Cleared ArrayList. Ready.', [], this.capacity, {
          size: 0,
          storage: [...work],
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: { values: [], capacity: this.capacity, storage: [...work] },
        result: 0
      };
    }

    iteratorSnapshot(text, idx, extra = {}) {
      return this.snapshot(text, this.values, this.capacity, {
        size: this.values.length,
        iterators: [
          {
            id: 'iterator',
            label: 'iterator',
            index: idx,
            x: BASE.arrayLeftX + idx * BASE.cellPitch,
            y: BASE.arrayTopY - 185
          }
        ],
        ...extra
      });
    }

    iterate() {
      const size = this.values.length;
      const snaps = [
        this.snapshot('The iterator is created. Its counter starts at 0.', this.values, this.capacity, { size })
      ];

      if (size === 0) {
        snaps.push(
          this.iteratorSnapshot('The iterator counter is 0 and size is 0, so iteration is complete.', 0, { pause: true })
        );
      } else {
        for (let i = 0; i < size; i++) {
          snaps.push(
            this.iteratorSnapshot(`The iterator visits index ${i} and reads value ${this.values[i]}.`, i, {
              flashObjects: [i],
              pause: true
            })
          );
          snaps.push(
            this.iteratorSnapshot(`The iterator counter is incremented to ${i + 1}.`, i + 1, { pause: true })
          );
        }
        snaps.push(
          this.iteratorSnapshot('The iterator counter is equal to size. Iteration is complete.', size, {
            flashSize: true,
            pause: true
          })
        );
      }

      snaps.push(
        this.snapshot('Iteration complete. Ready.', this.values, this.capacity, {
          size,
          visualOnly: true,
          keepStatus: true
        })
      );

      return { snapshots: snaps, nextState: cloneDomainState(this.state), result: size };
    }
  }

  arraylist.ARRAYLIST_BASE = BASE;
  arraylist.cloneDomainState = cloneDomainState;
  arraylist.createEmptyState = createEmptyState;
  arraylist.createSampleState = createSampleState;
  arraylist.createRandomState = createRandomState;
  arraylist.ArrayListModel = ArrayListModel;
})(globalThis);
