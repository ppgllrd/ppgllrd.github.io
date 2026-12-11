(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sortedarrayset = (domains.sortedarrayset = domains.sortedarrayset || {});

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
      capacity: state?.capacity ?? 8,
      storage: [...(state?.storage || [])]
    };
  }

  function createEmptyState(capacity = 8) {
    const cap = Math.max(1, capacity);
    return {
      values: [],
      capacity: cap,
      storage: []
    };
  }

  function createSampleState(capacity = 8) {
    const cap = Math.max(8, capacity);
    const values = [2, 6, 11, 15, 21];
    return {
      values,
      capacity: cap,
      storage: [...values]
    };
  }

  function createRandomState(capacityInput = 8) {
    let cap = Number.isFinite(capacityInput) ? capacityInput : 8;
    if (cap < 1) cap = 8;
    const s = new Set();
    const n = Math.max(1, Math.floor(Math.random() * Math.max(1, Math.floor((2 * cap) / 3))) + 1);
    while (s.size < Math.min(n, cap)) {
      s.add(Math.floor(Math.random() * (n * 3 + 5)) + 1);
    }
    const values = Array.from(s).sort((a, b) => a - b);
    return {
      values,
      capacity: cap,
      storage: [...values]
    };
  }

  function commitStorage(vals, cap) {
    const clean = vals.filter(v => v !== '?');
    return makeDisplayStorage(clean, cap);
  }

  function buildCells(vals, cap, baseStorage, storageOverride = null, extra = {}) {
    return Array.from({ length: cap }, (_, i) => {
      const v = storageOverride
        ? storageOverride[i] !== undefined
          ? storageOverride[i]
          : '?'
        : i < vals.length
          ? vals[i]
          : baseStorage && i < baseStorage.length && baseStorage[i] !== undefined
            ? baseStorage[i]
            : '?';
      return {
        id: 'c' + i,
        v,
        i,
        range: Boolean(extra.range && i >= extra.range[0] && i <= extra.range[1] && i < vals.length)
      };
    });
  }

  class SortedArraySetModel {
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
      const cleanText = visualOnly
        ? extra.keepStatus
          ? originalText.replace(/^\s*Visualization only:\s*/i, '')
          : ''
        : originalText.replace(/^\s*Visualization only:\s*/i, '');
      const snapSize = extra.size ?? vals.length;

      const meta = {
        cells: extra.cells || buildCells(vals, cap, this.storage, storageOverride, extra),
        size: snapSize,
        capacity: cap,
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
          storage: storageOverride ? [...storageOverride] : [...this.storage]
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

    buildIdleSnapshot(text = 'Sample SortedArraySet initialized. Select an operation or enter a value.') {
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
      target,
      source = null,
      beforeExtra = {},
      afterExtra = {},
      afterVisualExtra = afterExtra,
      texts
    }) {
      const push = (vals, extra, text, targetColor = false, flashTarget = false, sourceColor = true, visualOnly = false) => {
        snaps.push(
          this.snapshot(text, vals, cap, {
            ...extra,
            greenReferenceCells: source === null || !sourceColor ? [] : [source],
            redReferenceCells: targetColor ? [target] : [],
            flashRefDots: flashTarget ? [target] : [],
            visualOnly,
            pause: !visualOnly
          })
        );
      };

      push(beforeVals, beforeExtra, texts[0]);
      push(beforeVals, beforeExtra, texts[1], false, true);
      push(afterVals, afterExtra, texts[2], true);
      push(afterVals, afterVisualExtra, texts[2], false, false, false, true);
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

    finderSnaps(e, baseVals, baseCap) {
      const vals = [...baseVals];
      const cap = baseCap;
      const snaps = [];
      let left = 0;
      let right = vals.length - 1;
      let mid = null;
      let finder = { x: BASE.structLeftX, y: BASE.structTopY + 240, found: null, index: null };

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
        this.snapshot(txt, vals, cap, {
          range: [left, right],
          finder,
          searchBoxes: boxes(),
          shouldFit: false,
          pause: true,
          ...extra
        });

      snaps.push(
        snap(`Finder created for ${e}; binary search starts on [0 .. ${Math.max(0, vals.length - 1)}].`, {
          flashFinder: 'left',
          shouldFit: true
        })
      );

      while (left <= right) {
        mid = left + Math.floor((right - left) / 2);
        finder = { ...finder };
        const midVal = vals[mid];
        const cmpResult =
          e === midVal
            ? { i: mid, text: `${e} == ${midVal} ✓`, kind: 'match' }
            : e > midVal
              ? { i: mid, text: `${e} > ${midVal} →`, kind: 'right' }
              : { i: mid, text: `${e} < ${midVal} ←`, kind: 'left' };

        snaps.push(
          snap(`mid = ${mid} (checking elements[${mid}] = ${midVal}).`, {
            flashFinder: 'mid',
            searchCompare: { i: mid, text: `${e} ? ${midVal}`, kind: 'check' }
          })
        );
        snaps.push(
          snap(`Comparing ${e} with object value ${midVal} at index ${mid}.`, {
            flashObjects: [mid],
            greenObjectArrows: [mid],
            searchCompare: cmpResult
          })
        );

        if (e === midVal) {
          finder = { ...finder, found: true, index: mid };
          snaps.push(
            snap('Match! Finder.found = true.', {
              flashFinder: 'found',
              flashCells: [mid],
              greenObjectArrows: [mid],
              searchCompare: cmpResult
            })
          );
          snaps.push(
            snap(`Finder.index = ${mid}.`, {
              flashFinder: 'index',
              flashCells: [mid],
              searchCompare: cmpResult
            })
          );
          return { snaps, found: true, index: mid, finder: { ...finder } };
        } else if (e > midVal) {
          left = mid + 1;
          finder = { ...finder };
          snaps.push(
            snap(`${e} > ${midVal} -> left = mid + 1 = ${left}.`, {
              flashFinder: 'left',
              searchCompare: cmpResult
            })
          );
        } else {
          right = mid - 1;
          finder = { ...finder };
          snaps.push(
            snap(`${e} < ${midVal} -> right = mid - 1 = ${right}.`, {
              flashFinder: 'right',
              searchCompare: cmpResult
            })
          );
        }
      }

      finder = { ...finder, found: false, index: left };
      snaps.push(snap(`${e} not found -> Finder.found = false.`, { flashFinder: 'found' }));
      snaps.push(
        snap(`Insertion point is Finder.index = ${left}.`, {
          flashFinder: 'index',
          flashCells: left < cap ? [left] : []
        })
      );
      return { snaps, found: false, index: left, finder: { ...finder } };
    }

    attachFinder(snaps, startIndex, finder) {
      if (!finder) return;
      for (let i = startIndex; i < snaps.length; i++) {
        const meta = snaps[i]?.meta;
        if (meta && !meta.finder) {
          meta.finder = { ...finder };
        }
      }
    }

    finderGcSnapshot(vals, cap, finder, extra = {}) {
      return this.snapshot('Method returns; local Finder leaves scope and is reclaimed by GC.', vals, cap, {
        size: vals.length,
        finder: { ...finder },
        crossFinder: true,
        pause: true,
        ...extra
      });
    }

    reallocCells(vals, oldCap, newCap, copiedCount = 0) {
      const oldCells = Array.from({ length: oldCap }, (_, i) => ({
        id: 'old' + i,
        fromId: 'c' + i,
        i,
        v: i < vals.length ? vals[i] : '?',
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

    reallocLabels(oldCap, newCap, greenArraySource = false) {
      const center = BASE.cell / 2;
      const cx = cap => BASE.arrayLeftX + ((cap - 1) * BASE.cellPitch) / 2 + center;
      return [
        { text: 'old elements', x: cx(oldCap), y: BASE.reallocOldArrayY - 46, color: 'muted' },
        { text: 'new elements', x: cx(newCap), y: BASE.reallocNewArrayY - 46, color: greenArraySource ? 'green' : 'greenLabel' }
      ];
    }

    finalArrayLabel(cap, color = 'green') {
      const center = BASE.cell / 2;
      return {
        text: 'new elements',
        x: BASE.arrayLeftX + ((cap - 1) * BASE.cellPitch) / 2 + center,
        y: BASE.arrayTopY - 46,
        color
      };
    }

    reallocSnapshot(text, vals, oldCap, newCap, copiedCount, extra = {}) {
      return this.snapshot(text, vals, oldCap, {
        size: vals.length,
        capacity: oldCap,
        cells: this.reallocCells(vals, oldCap, newCap, copiedCount),
        labels: this.reallocLabels(oldCap, newCap, extra.greenArraySource),
        arrayPointerId: 'old0',
        shouldFit: true,
        ...extra
      });
    }

    reallocFinalSnapshot(text, vals, newCap, extra = {}) {
      const finalCells = buildCells(vals, newCap, this.storage).map(c => ({ ...c, fromId: 'new' + c.i }));
      return this.snapshot(text, vals, newCap, {
        size: vals.length,
        capacity: newCap,
        cells: finalCells,
        shouldFit: true,
        ...extra
      });
    }

    ensureSnaps(vals, cap, need, lead) {
      const snaps = [];
      if (vals.length + need <= cap) return { cap, snaps };

      snaps.push(
        this.snapshot(`${lead} the array is full, so capacity must grow.`, vals, cap, {
          size: vals.length,
          pause: true
        })
      );

      let newCap = Math.max(1, cap * 2);
      while (vals.length + need > newCap) newCap *= 2;

      snaps.push(
        this.reallocSnapshot(`Allocated new internal array with capacity ${newCap}.`, vals, cap, newCap, 0, {
          pause: true
        })
      );

      for (let i = 0; i < vals.length; i++) {
        const copyX = BASE.arrayLeftX + i * BASE.cellPitch;
        snaps.push(
          this.reallocSnapshot(`Copying reference at index ${i} (${vals[i]}) to new array...`, vals, cap, newCap, i, {
            ghosts: [{ id: 'copy' + i, i, v: vals[i], x: copyX, y: BASE.reallocOldArrayY, border: false }]
          })
        );
        snaps.push(
          this.reallocSnapshot(`Visualization only: moving reference ${i} to new array.`, vals, cap, newCap, i, {
            ghosts: [{ id: 'copy' + i, i, v: vals[i], x: copyX, y: BASE.reallocNewArrayY, border: false }]
          })
        );
        snaps.push(
          this.reallocSnapshot(`Copied reference ${i} into new elements[${i}].`, vals, cap, newCap, i + 1, {
            flashRefDots: [i]
          })
        );
      }

      snaps.push(
        this.reallocSnapshot('The set reference is used to reach its elements field.', vals, cap, newCap, vals.length, {
          greenSet: true,
          flashElements: true,
          pause: true
        })
      );
      snaps.push(
        this.reallocSnapshot('The new internal array is selected as the source for elements.', vals, cap, newCap, vals.length, {
          greenArraySource: true,
          flashElements: true,
          pause: true
        })
      );
      snaps.push(
        this.reallocSnapshot('The elements field now references the new internal array.', vals, cap, newCap, vals.length, {
          arrayPointerId: 'new0',
          greenArraySource: true,
          redArrayPointer: true,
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
            visualOnly: true,
            shouldFit: true,
            pause: true
          }
        )
      );
      snaps.push(this.reallocFinalSnapshot(`Capacity is now ${newCap}.`, vals, newCap, { pause: true }));

      return { cap: newCap, snaps };
    }

    insertMany(inputList) {
      let curVals = [...this.values];
      let curCap = this.capacity;
      const snaps = [this.snapshot('Starting insertion...', curVals, curCap, { size: curVals.length })];
      let anyInserted = false;
      let anyUpdated = false;

      for (const e of inputList) {
        const ec = this.ensureSnaps(curVals, curCap, 1, 'Before inserting,');
        snaps.push(...ec.snaps);
        curCap = ec.cap;

        const fs = this.finderSnaps(e, curVals, curCap);
        const finder = fs.finder;
        snaps.push(...fs.snaps);
        const opStart = snaps.length;

        if (fs.found) {
          anyUpdated = true;
          const idx = fs.index;
          const oldObj = {
            id: 'oldUpdateObj',
            i: idx,
            v: curVals[idx],
            x: BASE.arrayLeftX + idx * BASE.cellPitch,
            y: BASE.arrayTopY,
            border: false
          };
          const newObjPending = {
            id: 'newUpdateObj',
            i: idx,
            v: e,
            x: BASE.arrayLeftX + idx * BASE.cellPitch,
            y: BASE.arrayTopY + 84,
            border: true
          };
          const newObjFinal = {
            id: 'newUpdateObj',
            fromId: 'newUpdateObj',
            i: idx,
            v: e,
            x: BASE.arrayLeftX + idx * BASE.cellPitch,
            y: BASE.arrayTopY,
            border: false
          };

          snaps.push(
            this.snapshot(`Element ${e} already exists at index ${idx}. Updating reference to the new object.`, curVals, curCap, {
              size: curVals.length,
              objBoxes: [oldObj, newObjPending],
              refArrows: [{ id: 'updArrow', from: idx, objId: 'oldUpdateObj' }],
              hideObjectIndices: [idx],
              pause: true
            })
          );

          const updatedVals = [...curVals];
          updatedVals[idx] = e;

          this.emitReferenceAssignment(snaps, {
            beforeVals: curVals,
            afterVals: updatedVals,
            cap: curCap,
            target: idx,
            beforeExtra: {
              size: curVals.length,
              objBoxes: [oldObj, newObjPending],
              refArrows: [{ id: 'updArrow', from: idx, objId: 'oldUpdateObj' }],
              hideObjectIndices: [idx]
            },
            afterExtra: {
              size: curVals.length,
              objBoxes: [oldObj, newObjPending],
              refArrows: [{ id: 'updArrow', from: idx, objId: 'newUpdateObj' }],
              hideObjectIndices: [idx],
              crossObjectIds: ['oldUpdateObj']
            },
            afterVisualExtra: {
              size: curVals.length,
              objBoxes: [newObjPending],
              refArrows: [{ id: 'updArrow', from: idx, objId: 'newUpdateObj' }],
              hideObjectIndices: [idx]
            },
            texts: [
              `New object ${e} is ready to replace the reference in elements[${idx}].`,
              `elements[${idx}] is selected as the destination.`,
              `elements[${idx}] now references the updated object ${e}; old object is unreachable (GC).`
            ]
          });

          snaps.push(
            this.snapshot('Visualization only: updated value object aligned.', updatedVals, curCap, {
              size: updatedVals.length,
              objBoxes: [newObjFinal],
              refArrows: [{ id: 'updArrow', from: idx, objId: 'newUpdateObj' }],
              hideObjectIndices: [idx],
              visualOnly: true
            })
          );

          curVals = updatedVals;
          this.attachFinder(snaps, opStart, finder);
          snaps.push(this.finderGcSnapshot(curVals, curCap, finder));
          continue;
        }

        anyInserted = true;
        const idx = fs.index;

        const work = [...curVals];
        let insertBeforeExtra = { size: curVals.length };
        let insertAfterExtra = { size: curVals.length };

        if (idx < curVals.length) {
          const source = [];
          for (let j = idx; j < curVals.length; j++) source.push(j);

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
          for (let j = curVals.length - 1; j >= idx; j--) {
            const beforeChanged = [...changed];
            changed.push({ from: j + 1, objId: 'shiftObj' + j });
            const unchanged = [];
            for (let k = idx; k <= j; k++) unchanged.push({ from: k, objId: 'shiftObj' + k });
            const beforeExtra = {
              size: curVals.length,
              objBoxes: oldObjs,
              refArrows: [
                ...beforeChanged,
                ...(j + 1 < curVals.length ? [{ from: j + 1, objId: 'shiftObj' + (j + 1) }] : []),
                ...unchanged
              ],
              hideObjectIndices: hide
            };
            this.emitReferenceAssignment(snaps, {
              beforeVals: work,
              afterVals: work,
              cap: curCap,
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
            this.snapshot('Visualization only: shifted value objects aligned.', work, curCap, {
              size: curVals.length,
              objBoxes: moved,
              refArrows: [...changed, { from: idx, objId: 'shiftObj' + idx }],
              hideObjectIndices: hide
            })
          );

          for (let j = curVals.length - 1; j >= idx; j--) work[j + 1] = work[j];
          const newObj = {
            id: 'newInsertObj',
            i: idx,
            v: e,
            x: BASE.arrayLeftX + idx * BASE.cellPitch,
            y: BASE.arrayTopY,
            border: false
          };
          insertBeforeExtra = {
            size: curVals.length,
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
        const afterAssignment = work.slice(0, curVals.length + 1);
        this.emitReferenceAssignment(snaps, {
          beforeVals: beforeAssignment,
          afterVals: afterAssignment,
          cap: curCap,
          target: idx,
          beforeExtra: insertBeforeExtra,
          afterExtra: insertAfterExtra,
          texts: [
            `The object ${e} is ready to be stored in elements[${idx}].`,
            `elements[${idx}] is selected as the destination.`,
            `elements[${idx}] now references the new object ${e}.`
          ]
        });

        curVals = afterAssignment;
        snaps.push(
          this.snapshot(`Incremented size to ${curVals.length}.`, curVals, curCap, {
            size: curVals.length - 1,
            flashSize: true,
            pause: true
          })
        );
        this.attachFinder(snaps, opStart, finder);
        snaps.push(this.finderGcSnapshot(curVals, curCap, finder));
      }

      const finalStorage = makeDisplayStorage(curVals, curCap);
      const finalMsg =
        anyInserted && anyUpdated
          ? `Inserted / updated ${inputList.join(', ')}. Ready.`
          : anyUpdated
            ? `Updated ${inputList.join(', ')}. Ready.`
            : `Inserted ${inputList.join(', ')}. Ready.`;

      snaps.push(
        this.snapshot(finalMsg, curVals, curCap, {
          size: curVals.length,
          storage: finalStorage,
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: {
          values: curVals,
          capacity: curCap,
          storage: commitStorage(curVals, curCap)
        },
        result: { anyInserted, anyUpdated }
      };
    }

    deleteMany(inputList) {
      let curVals = [...this.values];
      const curCap = this.capacity;
      const snaps = [this.snapshot('Starting deletion...', curVals, curCap, { size: curVals.length })];
      let anyDeleted = false;

      for (const e of inputList) {
        const fs = this.finderSnaps(e, curVals, curCap);
        const finder = fs.finder;
        snaps.push(...fs.snaps);
        const opStart = snaps.length;

        if (!fs.found) {
          snaps.push(this.snapshot(`Element ${e} was not found. Deletion skipped.`, curVals, curCap, { pause: true }));
          this.attachFinder(snaps, opStart, finder);
          snaps.push(
            this.finderGcSnapshot(curVals, curCap, finder, {
              storage: makeDisplayStorage(curVals, curCap)
            })
          );
          continue;
        }

        anyDeleted = true;
        const idx = fs.index;
        const work = [...curVals];

        if (idx === curVals.length - 1) {
          const delObj = {
            id: 'deleteLastObj',
            i: idx,
            v: curVals[idx],
            x: BASE.arrayLeftX + idx * BASE.cellPitch,
            y: BASE.arrayTopY,
            border: false
          };
          const beforeDelete = [...curVals];
          work[idx] = '?';
          this.emitReferenceAssignment(snaps, {
            beforeVals: beforeDelete,
            afterVals: beforeDelete,
            cap: curCap,
            target: idx,
            beforeExtra: { size: curVals.length },
            afterExtra: {
              size: curVals.length,
              storage: [...work],
              objBoxes: [delObj],
              hideObjectIndices: [idx],
              crossObjectIds: ['deleteLastObj']
            },
            afterVisualExtra: {
              size: curVals.length,
              storage: [...work],
              objBoxes: [],
              hideObjectIndices: [idx]
            },
            texts: [
              `null is going to be stored in elements[${idx}].`,
              `elements[${idx}] is selected as the destination.`,
              `elements[${idx}] now stores null; old object ${e} is unreachable (GC).`
            ]
          });
          curVals = curVals.slice(0, curVals.length - 1);
          const finalStorage = makeDisplayStorage(curVals, curCap);
          snaps.push(
            this.snapshot(`Decremented size to ${curVals.length}.`, curVals, curCap, {
              size: curVals.length,
              storage: finalStorage,
              flashSize: true,
              pause: true
            })
          );
          this.attachFinder(snaps, opStart, finder);
          snaps.push(this.finderGcSnapshot(curVals, curCap, finder, { storage: finalStorage }));
          continue;
        }

        const source = [];
        for (let j = idx; j < curVals.length; j++) source.push(j);
        const hide = [...source];
        const objs = source.map(j => ({
          id: 'shiftObj' + j,
          i: j,
          v: curVals[j],
          x: BASE.arrayLeftX + j * BASE.cellPitch,
          y: BASE.arrayTopY,
          border: false
        }));

        const changed = [];
        for (let j = idx + 1; j < curVals.length; j++) {
          const beforeChanged = [...changed];
          changed.push({ from: j - 1, objId: 'shiftObj' + j });
          const unchanged = [];
          for (let k = j; k < curVals.length; k++) unchanged.push({ from: k, objId: 'shiftObj' + k });
          const beforeExtra = {
            size: curVals.length,
            objBoxes: objs,
            refArrows: [...beforeChanged, { from: j - 1, objId: 'shiftObj' + (j - 1) }, ...unchanged],
            hideObjectIndices: hide
          };
          this.emitReferenceAssignment(snaps, {
            beforeVals: work,
            afterVals: work,
            cap: curCap,
            source: j,
            target: j - 1,
            beforeExtra,
            afterExtra: { ...beforeExtra, refArrows: [...changed, ...unchanged] },
            texts: [
              `elements[${j}] is read as the source reference.`,
              `elements[${j - 1}] is selected as the destination.`,
              `elements[${j - 1}] now references the object from elements[${j}].`
            ]
          });
        }

        snaps.push(
          this.snapshot(`Removed object ${e} is now unreachable (GC).`, work, curCap, {
            size: curVals.length,
            objBoxes: objs,
            refArrows: [...changed, { from: curVals.length - 1, objId: 'shiftObj' + (curVals.length - 1) }],
            hideObjectIndices: hide,
            crossObjectIds: ['shiftObj' + idx],
            pause: true
          })
        );

        for (let j = idx + 1; j < curVals.length; j++) work[j - 1] = work[j];
        const moved = source
          .filter(j => j !== idx)
          .map(j => ({
            id: 'shiftObj' + j,
            fromId: 'shiftObj' + j,
            i: j - 1,
            v: curVals[j],
            x: BASE.arrayLeftX + (j - 1) * BASE.cellPitch,
            y: BASE.arrayTopY,
            border: false
          }));
        const oldLastStillPoints = { from: curVals.length - 1, objId: 'shiftObj' + (curVals.length - 1) };

        snaps.push(
          this.snapshot('Visualization only: remaining objects aligned left.', work, curCap, {
            size: curVals.length,
            objBoxes: moved,
            refArrows: [...changed, oldLastStillPoints],
            hideObjectIndices: hide
          })
        );

        const trailingIndex = curVals.length - 1;
        const beforeTrailing = [...work];
        work[trailingIndex] = '?';
        this.emitReferenceAssignment(snaps, {
          beforeVals: beforeTrailing,
          afterVals: curVals,
          cap: curCap,
          target: trailingIndex,
          beforeExtra: {
            size: curVals.length,
            storage: beforeTrailing,
            objBoxes: moved,
            refArrows: [...changed, oldLastStillPoints],
            hideObjectIndices: hide
          },
          afterExtra: {
            size: curVals.length,
            storage: [...work],
            objBoxes: moved,
            refArrows: [...changed],
            hideObjectIndices: hide
          },
          texts: [
            `null is going to be stored in elements[${trailingIndex}].`,
            `elements[${trailingIndex}] is selected as the destination.`,
            `elements[${trailingIndex}] now stores null.`
          ]
        });

        curVals = curVals.filter((_, i) => i !== idx);
        const finalStorage = makeDisplayStorage(curVals, curCap);
        snaps.push(
          this.snapshot(`Decremented size to ${curVals.length}.`, curVals, curCap, {
            size: curVals.length,
            storage: finalStorage,
            flashSize: true,
            pause: true
          })
        );
        this.attachFinder(snaps, opStart, finder);
        snaps.push(this.finderGcSnapshot(curVals, curCap, finder, { storage: finalStorage }));
      }

      const finalStorage = makeDisplayStorage(curVals, curCap);
      snaps.push(
        this.snapshot(anyDeleted ? `Deleted ${inputList.join(', ')}. Ready.` : 'No elements deleted.', curVals, curCap, {
          size: curVals.length,
          storage: finalStorage,
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: anyDeleted
          ? {
              values: curVals,
              capacity: curCap,
              storage: commitStorage(curVals, curCap)
            }
          : cloneDomainState(this.state),
        result: anyDeleted
      };
    }

    contains(e) {
      const fs = this.finderSnaps(e, this.values, this.capacity);
      const snaps = [
        this.snapshot(`Checking contains(${e})...`, this.values, this.capacity),
        ...fs.snaps,
        this.snapshot(`contains(${e}) returned ${fs.found}.`, this.values, this.capacity, {
          finder: { ...fs.finder },
          pause: true
        }),
        this.finderGcSnapshot(this.values, this.capacity, fs.finder),
        this.snapshot(`contains(${e}) = ${fs.found}. Ready.`, this.values, this.capacity, {
          visualOnly: true,
          keepStatus: true
        })
      ];
      return { snapshots: snaps, nextState: cloneDomainState(this.state), result: fs.found };
    }

    minimum() {
      if (this.values.length === 0) {
        return {
          snapshots: [
            this.snapshot('minimum() -> null (set is empty).', this.values, this.capacity, { pause: true }),
            this.buildIdleSnapshot('Set is empty. Ready.')
          ],
          nextState: cloneDomainState(this.state),
          result: null
        };
      }
      const val = this.values[0];
      const snaps = [
        this.snapshot('minimum(): reading elements[0] in O(1).', this.values, this.capacity, {
          greenArrayPointer: true,
          flashCells: [0],
          greenReferenceCells: [0],
          pause: true
        }),
        this.snapshot(`minimum() -> ${val}.`, this.values, this.capacity, {
          greenObjectArrows: [0],
          flashObjects: [0],
          pause: true
        }),
        this.snapshot(`minimum() = ${val}. Ready.`, this.values, this.capacity, {
          visualOnly: true,
          keepStatus: true
        })
      ];
      return { snapshots: snaps, nextState: cloneDomainState(this.state), result: val };
    }

    maximum() {
      if (this.values.length === 0) {
        return {
          snapshots: [
            this.snapshot('maximum() -> null (set is empty).', this.values, this.capacity, { pause: true }),
            this.buildIdleSnapshot('Set is empty. Ready.')
          ],
          nextState: cloneDomainState(this.state),
          result: null
        };
      }
      const lastIdx = this.values.length - 1;
      const val = this.values[lastIdx];
      const snaps = [
        this.snapshot(
          `maximum(): reading last occupied slot elements[${lastIdx}] (index size - 1) in O(1).`,
          this.values,
          this.capacity,
          {
            greenArrayPointer: true,
            flashSize: true,
            flashCells: [lastIdx],
            greenReferenceCells: [lastIdx],
            pause: true
          }
        ),
        this.snapshot(`maximum() -> ${val}.`, this.values, this.capacity, {
          greenObjectArrows: [lastIdx],
          flashObjects: [lastIdx],
          pause: true
        }),
        this.snapshot(`maximum() = ${val}. Ready.`, this.values, this.capacity, {
          visualOnly: true,
          keepStatus: true
        })
      ];
      return { snapshots: snaps, nextState: cloneDomainState(this.state), result: val };
    }

    clear() {
      const old = [...this.values];
      const work = makeDisplayStorage(this.values, this.capacity);
      const snaps = [
        this.snapshot('Starting SortedArraySet.clear()...', old, this.capacity, {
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
        const beforeClear = [...work];
        work[j] = '?';
        this.emitReferenceAssignment(snaps, {
          beforeVals: old,
          afterVals: old,
          cap: this.capacity,
          target: j,
          beforeExtra: { size: old.length, storage: beforeClear },
          afterExtra: {
            size: old.length,
            storage: [...work],
            objBoxes: [gcObj],
            hideObjectIndices: [j],
            crossObjectIds: ['gcClearObj' + j]
          },
          afterVisualExtra: {
            size: old.length,
            storage: [...work],
            objBoxes: [],
            hideObjectIndices: [j]
          },
          texts: [
            `null is going to be stored in elements[${j}].`,
            `elements[${j}] is selected as the destination.`,
            `elements[${j}] now stores null; object ${old[j]} is eligible for GC.`
          ]
        });
      }

      snaps.push(
        this.snapshot('Set size = 0 (allocated array is kept).', [], this.capacity, {
          size: 0,
          storage: [...work],
          flashSize: true,
          pause: true
        })
      );
      snaps.push(
        this.snapshot('Cleared SortedArraySet. Ready.', [], this.capacity, {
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
        this.snapshot('Creating SortedArraySet iterator...', this.values, this.capacity, { size }),
        this.iteratorSnapshot('Iterator created with index = 0.', 0, { pause: true })
      ];

      if (size === 0) {
        snaps.push(this.iteratorSnapshot('index (0) >= size (0): iteration complete.', 0, { pause: true }));
      } else {
        for (let i = 0; i < size; i++) {
          snaps.push(
            this.iteratorSnapshot(`next() reads elements[${i}] = ${this.values[i]}.`, i, {
              flashObjects: [i],
              pause: true
            })
          );
          snaps.push(this.iteratorSnapshot(`index incremented to ${i + 1}.`, i + 1, { pause: true }));
        }
        snaps.push(
          this.iteratorSnapshot(`index (${size}) == size (${size}): iteration complete.`, size, {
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

    opScene(kind, L, R, B, i, j, text, extra = {}) {
      const cell = BASE.cell;
      const o = [];
      const addText = (id, t, x, y, font = S.fonts.sceneLabel, colorKey = 'dark', align = 'center') =>
        o.push({ id, kind: 'text', text: t, x, y, font, colorKey, align });
      const addRect = (id, x, y, w, h, fillKey = 'cyanBg') =>
        o.push({ id, kind: 'rect', x, y, w, h, fillKey });
      const addStrokeRect = (id, x, y, w, h, strokeKey = 'red', lineWidth = S.stroke.highlightWidth) =>
        o.push({ id, kind: 'roundStrokeRect', x, y, w, h, strokeKey, lineWidth });
      const addCircle = (id, x, y, r = S.dotR, colorKey = 'blue') =>
        o.push({ id, kind: 'circle', x, y, r, colorKey });
      const addArrow = (id, x1, y1, x2, y2, colorKey = 'blue') =>
        o.push({ id, kind: 'arrow', x1, y1, x2, y2, colorKey });
      const addFlash = (id, x, y, r = S.flashRadius) =>
        o.push({ id, kind: 'flashCircle', x, y, r });

      const miniStruct = (p, label, x, y, vals, cap, size) => {
        addText(p + ':lab', label, x - 105, y - 55, S.fonts.handleLabel, 'dark', 'right');
        addRect(p + ':ref', x - 90, y - 90, cell, cell, 'purpleBg');
        addCircle(p + ':rd', x - 61, y - 61, S.dotR, 'purple');
        addArrow(p + ':ra', x - 61, y - 61, x, y, 'purple');
        addText(p + ':elab', 'elements', x - 16, y + cell / 2, S.fonts.structLabel, 'dark', 'right');
        addText(p + ':slab', 'size', x - 16, y + cell + cell / 2, S.fonts.structLabel, 'dark', 'right');
        addRect(p + ':elements', x, y, cell, cell, 'cyanBg');
        addRect(p + ':size', x, y + cell, cell, cell, 'greenBg');
        addCircle(p + ':edot', x + cell / 2, y + cell / 2, S.dotR, 'blue');
        addText(p + ':sizev', String(size), x + cell / 2, y + cell + cell / 2 + 2, S.fonts.structValue, 'valText');

        const ax = x + 115;
        const ay = y;
        addArrow(p + ':earr', x + cell / 2, y + cell / 2, ax, ay + cell / 2, 'blue');
        for (let k = 0; k < cap; k++) {
          const cx = ax + k * BASE.cellPitch;
          const hasValue = k < vals.length;
          const v = hasValue ? vals[k] : '?';
          addText(p + ':idx:' + k, String(k), cx + cell / 2, ay - 11, S.fonts.indexLabel, 'dark');
          addRect(p + ':cell:' + k, cx, ay, cell, cell, 'cyanBg');
          addCircle(p + ':dot:' + k, cx + cell / 2, ay + cell / 2, S.dotR, 'blue');
          if (hasValue) {
            addArrow(p + ':ref:' + k, cx + cell / 2, ay + cell / 2, cx + cell / 2, ay + cell + BASE.objGap, 'blue');
            addRect(p + ':obj:' + k, cx, ay + cell + BASE.objGap, cell, cell, 'greenBg');
            addText(
              p + ':val:' + k,
              String(v),
              cx + cell / 2,
              ay + cell + BASE.objGap + cell / 2 + 2,
              `700 28px ${S.fonts.valueFamily}`,
              'valText'
            );
          }
        }
      };

      const localElem = (id, label, x, y, tx, ty) => {
        addText(id + ':lab', label, x - 12, y + cell / 2, S.fonts.pointerLabel, 'dark', 'right');
        addRect(id + ':box', x, y, cell, cell, 'cyanBg');
        addCircle(id + ':dot', x + cell / 2, y + cell / 2, S.dotR, 'blue');
        if (tx != null) {
          addArrow(id + ':arr', x + cell / 2, y + cell / 2, tx, ty + cell, 'blue');
        }
      };

      if (kind) {
        addText('kind', kind, 50, 35, S.fonts.sceneLabel, 'dark', 'left');
      }

      const resultCap = extra.resultCap ?? Math.max(4, B.length + 2);
      if (!extra.onlyResult) {
        miniStruct('set1', 'set1', 210, 150, L, extra.set1Cap ?? Math.max(1, L.length), L.length);
        miniStruct('set2', 'set2', 210, 450, R, Math.max(1, R.length), R.length);
      }
      miniStruct('result', 'result', 210, 730, B, resultCap, B.length);

      if (!extra.onlyResult) {
        const boxI = extra.elem1BoxIndex ?? i;
        const boxJ = extra.elem2BoxIndex ?? j;
        const targetI = extra.elem1TargetIndex ?? i;
        const targetJ = extra.elem2TargetIndex ?? j;
        const px1 = BASE.arrayLeftX + Math.max(boxI, 0) * BASE.cellPitch;
        const py1 = 150 + cell + 125;
        const px2 = BASE.arrayLeftX + Math.max(boxJ, 0) * BASE.cellPitch;
        const py2 = 450 + cell + 125;

        localElem(
          'elem1',
          'elem1',
          px1,
          py1,
          targetI < L.length ? BASE.arrayLeftX + targetI * BASE.cellPitch + cell / 2 : null,
          targetI < L.length ? 150 + cell + BASE.objGap : null
        );
        localElem(
          'elem2',
          'elem2',
          px2,
          py2,
          targetJ < R.length ? BASE.arrayLeftX + targetJ * BASE.cellPitch + cell / 2 : null,
          targetJ < R.length ? 450 + cell + BASE.objGap : null
        );
        if (targetI >= 0 && targetI < L.length) {
          addStrokeRect('elem1:targetBorder', BASE.arrayLeftX + targetI * BASE.cellPitch, 150 + cell + BASE.objGap, cell, cell, 'red', 4);
        }
        if (targetJ >= 0 && targetJ < R.length) {
          addStrokeRect('elem2:targetBorder', BASE.arrayLeftX + targetJ * BASE.cellPitch, 450 + cell + BASE.objGap, cell, cell, 'red', 4);
        }
      }

      if (extra.flashBuilderElements) addFlash('fbe', 210 + cell / 2, 730 + cell / 2, 28);
      if (extra.flashBuilderSize) addFlash('fbs', 210 + cell / 2, 730 + cell + cell / 2, 28);
      if (extra.flashBuilderCell !== undefined) {
        addFlash('fbc', BASE.arrayLeftX + extra.flashBuilderCell * BASE.cellPitch + cell / 2, 730 + cell / 2, 28);
      }

      const rawText = String(text ?? '');
      const visualOnly = extra.visualOnly !== undefined ? Boolean(extra.visualOnly) : /^\s*Visualization only:/i.test(rawText);
      const cleanText = rawText.replace(/^\s*Visualization only:\s*/i, '');

      return {
        state: {
          values: [...B],
          capacity: resultCap,
          storage: makeDisplayStorage(B, resultCap)
        },
        meta: {
          customObjects: o,
          skipStruct: true,
          arrayPointer: false,
          cells: [],
          size: B.length,
          capacity: resultCap,
          shouldFit: Boolean(extra.shouldFit)
        },
        visualOnly,
        keepStatus: Boolean(extra.keepStatus),
        pause: true,
        shouldFit: Boolean(extra.shouldFit),
        text: visualOnly && !extra.keepStatus ? '' : cleanText || 'Ready.'
      };
    }

    setOp(kind, rightSet) {
      const L = [...this.values];
      const LCap = this.capacity;
      const R = [...new Set(rightSet)].sort((a, b) => a - b);
      const B = [];
      let i = 0;
      let j = 0;
      let resultCap = 4;

      const snaps = [
        this.opScene(kind, L, R, B, i, j, 'Visualization only: laying out set1, set2, and empty result set.', {
          shouldFit: true,
          resultCap,
          set1Cap: LCap,
          visualOnly: true
        }),
        this.opScene(kind, L, R, B, i, j, `Initialized elem1=0 and elem2=0 for ${kind}.`, {
          resultCap,
          set1Cap: LCap
        })
      ];

      const ensureResultCapacity = () => {
        if (B.length < resultCap) return;
        resultCap = Math.max(1, resultCap * 2);
        snaps.push(
          this.opScene(kind, L, R, B, i, j, `Result array full -> doubling capacity to ${resultCap}.`, {
            resultCap,
            flashBuilderElements: true,
            shouldFit: true,
            set1Cap: LCap
          })
        );
      };

      const add = (v, why) => {
        ensureResultCapacity();
        B.push(v);
        snaps.push(
          this.opScene(kind, L, R, B, i, j, `Appended ${v} to result (${why}).`, {
            resultCap,
            flashBuilderElements: true,
            flashBuilderSize: true,
            flashBuilderCell: B.length - 1,
            set1Cap: LCap
          })
        );
      };

      const adv = (ni, nj, msg) => {
        i = ni;
        j = nj;
        snaps.push(
          this.opScene(kind, L, R, B, i, j, msg, {
            resultCap,
            elem1BoxIndex: i,
            elem2BoxIndex: j,
            elem1TargetIndex: i,
            elem2TargetIndex: j,
            set1Cap: LCap
          })
        );
      };

      while (
        kind === 'Union'
          ? i < L.length || j < R.length
          : kind === 'Intersection'
            ? i < L.length && j < R.length
            : i < L.length
      ) {
        if (kind === 'Union') {
          if (i >= L.length) {
            add(R[j], 'set1 exhausted');
            adv(i, j + 1, 'elem2 advances');
          } else if (j >= R.length) {
            add(L[i], 'set2 exhausted');
            adv(i + 1, j, 'elem1 advances');
          } else if (L[i] < R[j]) {
            add(L[i], `${L[i]} < ${R[j]}`);
            adv(i + 1, j, 'elem1 advances');
          } else if (L[i] > R[j]) {
            add(R[j], `${R[j]} < ${L[i]}`);
            adv(i, j + 1, 'elem2 advances');
          } else {
            add(L[i], `${L[i]} == ${R[j]}`);
            adv(i + 1, j + 1, 'elem1 and elem2 both advance');
          }
        } else if (kind === 'Intersection') {
          if (L[i] < R[j]) adv(i + 1, j, `${L[i]} < ${R[j]} -> elem1 advances`);
          else if (L[i] > R[j]) adv(i, j + 1, `${R[j]} < ${L[i]} -> elem2 advances`);
          else {
            add(L[i], `${L[i]} == ${R[j]}`);
            adv(i + 1, j + 1, 'elem1 and elem2 both advance');
          }
        } else {
          if (j >= R.length) {
            add(L[i], 'set2 exhausted');
            adv(i + 1, j, 'elem1 advances');
          } else if (L[i] < R[j]) {
            add(L[i], `${L[i]} not in set2`);
            adv(i + 1, j, 'elem1 advances');
          } else if (L[i] > R[j]) {
            adv(i, j + 1, `${R[j]} < ${L[i]} -> elem2 advances`);
          } else {
            adv(i + 1, j + 1, `${L[i]} in both sets -> skipped`);
          }
        }
      }

      snaps.push(this.opScene(kind, L, R, B, i, j, `${kind} merge complete.`, { resultCap, set1Cap: LCap }));
      snaps.push(
        this.opScene('', L, R, B, i, j, 'Visualization only: isolating result set.', {
          resultCap,
          onlyResult: true,
          shouldFit: true,
          set1Cap: LCap,
          visualOnly: true
        })
      );

      const finalStorage = makeDisplayStorage(B, resultCap);
      snaps.push(
        this.snapshot(`Result moved to main SortedArraySet (${kind}).`, B, resultCap, {
          pause: true,
          shouldFit: true,
          storage: finalStorage,
          visualOnly: true
        })
      );
      snaps.push(
        this.snapshot(`${kind} complete. Ready.`, B, resultCap, {
          storage: finalStorage,
          visualOnly: true,
          keepStatus: true
        })
      );

      return {
        snapshots: snaps,
        nextState: {
          values: [...B],
          capacity: resultCap,
          storage: finalStorage
        },
        result: [...B]
      };
    }
  }

  sortedarrayset.SORTEDARRAYSET_BASE = BASE;
  sortedarrayset.cloneDomainState = cloneDomainState;
  sortedarrayset.createEmptyState = createEmptyState;
  sortedarrayset.createSampleState = createSampleState;
  sortedarrayset.createRandomState = createRandomState;
  sortedarrayset.SortedArraySetModel = SortedArraySetModel;
})(globalThis);
