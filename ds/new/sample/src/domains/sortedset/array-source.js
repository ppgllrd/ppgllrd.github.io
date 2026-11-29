// Pure trace generation extracted from SortedArraySet.html.
const CELL = 58;
const K = new Proxy({}, { get: (_, key) => '$' + key });
const BASE = Object.freeze({ arrayLeftX: 325, arrayTopY: 160, structLeftX: 210, structTopY: 160,
  cellPitch: 62, reallocOldArrayY: 125, reallocNewArrayY: 405 });
class SortedArraySetRecorder {
  constructor(values, capacity, input = [], other = []) {
    this.values = [...values]; this.capacity = capacity;
    this.storage = this.makeDisplayStorage(values, capacity);
    this.input = input; this.other = other; this.snapshots = [];
    this.viz = { base: () => BASE, layoutMetrics: () => ({ cellCenter: 29 }),
      valueFontSize: (value, base = 28) => { const length = String(value).length;
        return length <= 2 ? base : Math.round(base * (length === 3 ? 0.8 : length === 4 ? 0.64 : 0.52)); },
      enqueue: snapshots => { this.snapshots = snapshots; } };
  }
  isBusy() { return false; }
  parseValList() { return this.input; }
  parseOther() { return this.other; }
  save() {}
  discardLastSave() {}
  updateSetInfo() {}
  updateUI() {}
  addLog() {}
                  makeDisplayStorage(vals, cap = this.capacity) {
                    return Array.from({ length: cap }, (_, i) => i < vals.length ? vals[i] : '?');
                }

                cells(vals = this.values, cap = this.capacity, storageOverride = null, extra = {}) {
                    return Array.from({ length: cap }, (_, i) => {
                        const v = storageOverride
                            ? (storageOverride[i] !== undefined ? storageOverride[i] : '?')
                            : (i < vals.length ? vals[i] : (this.storage && this.storage[i] !== undefined ? this.storage[i] : '?'));
                        return {
                            id: 'c' + i,
                            v,
                            i,
                            range: extra.range && i >= extra.range[0] && i <= extra.range[1] && i < vals.length
                        };
                    });
                }

                snapshot(text, vals = this.values, cap = this.capacity, extra = {}) {
                    const storageOverride = extra.storage ?? null;
                    const originalText = String(text ?? '');
                    const visualOnly = extra.visualOnly !== undefined ? !!extra.visualOnly : /^\s*Visualization only:/i.test(originalText);
                    const cleanText = originalText.replace(/^\s*Visualization only:\s*/i, '');
                    return {
    values: vals.filter(v => typeof v === 'number').slice(0, extra.size ?? vals.length),
    logicalStorage: this.cells(vals, cap, storageOverride).map(cell => cell.v),
                        cells: extra.cells || this.cells(vals, cap, storageOverride, extra),
                        size: extra.size ?? vals.length,
                        capacity: cap,
                        fitCamera: extra.fitCamera ?? false,
                        ...extra,
                        visualOnly,
                        text: cleanText || 'Ready.'
                    };
                }

                commitStorage(vals, cap = this.capacity) {
                    const clean = vals.filter(v => v !== '?');
                    this.storage = this.makeDisplayStorage(clean, cap);
                }

                emitReferenceAssignment(snaps, {
                    beforeVals,
                    afterVals,
                    cap,
                    target,
                    source = null,
                    beforeExtra = {},
                    afterExtra = {},
                    texts
                }) {
                    const push = (vals, extra, text, targetColor = false, flashTarget = false, sourceColor = true) => snaps.push(
                        this.snapshot(text, vals, cap, {
                            ...extra,
                            greenReferenceCells: source === null || !sourceColor ? [] : [source],
                            redReferenceCells: targetColor ? [target] : [],
                            flashRefDots: flashTarget ? [target] : [],
                            pause: !extra.visualOnly
                        })
                    );
                    push(beforeVals, beforeExtra, texts[0]);
                    push(beforeVals, beforeExtra, texts[1], false, true);
                    push(afterVals, afterExtra, texts[2], true);
                    push(afterVals, afterExtra, texts[2], false, false, false);
                    snaps[snaps.length - 1].visualOnly = true;
                }

                box(label, index, y, fill, color, hasArrow = true) {
                    const b = this.viz.base();
                    return {
                        id: 'searchBox:' + label,
                        label,
                        i: index,
                        x: b.arrayLeftX + index * b.cellPitch,
                        y,
                        fill,
                        color,
                        hasArrow
                    };
                }

                finderSnaps(e, baseVals, baseCap) {
                    const vals = [...baseVals], cap = baseCap, b = this.viz.base();
                    const snaps = [];
                    let left = 0, right = vals.length - 1, mid = null;
                    let finder = { x: b.structLeftX, y: b.structTopY + 240, found: null, index: null };

                    const boxes = () => {
                        const entries = [
                            { label: 'left', index: left, fill: K.g, color: K.greenLabel },
                            ...(mid === null ? [] : [{ label: 'mid', index: mid, fill: K.p, color: K.v }]),
                            { label: 'right', index: right, fill: K.y, color: K.orangeLabel }
                        ];
                        const stackCounts = new Map();
                        const baseY = b.arrayTopY - 78;
                        const stepY = 28;
                        return entries.map(entry => {
                            const level = stackCounts.get(entry.index) || 0;
                            stackCounts.set(entry.index, level + 1);
                            return this.box(entry.label, entry.index, baseY - level * stepY, entry.fill, entry.color, level === 0);
                        });
                    };
                    const snap = (txt, extra = {}) => this.snapshot(txt, vals, cap, {
                        range: [left, right],
                        finder,
                        searchBoxes: boxes(),
                        fitCamera: false,
                        pause: true,
                        ...extra
                    });

                    snaps.push(snap(`Finder created for ${e}; binary search starts on [0 .. ${Math.max(0, vals.length - 1)}].`, {
                        flashFinder: 'left',
                        fitCamera: true
                    }));

                    while (left <= right) {
                        mid = left + Math.floor((right - left) / 2);
                        finder = { ...finder };
                        const midVal = vals[mid];
                        const cmpResult = e === midVal
                            ? { i: mid, text: `${e} == ${midVal} ✓`, kind: 'match' }
                            : (e > midVal
                                ? { i: mid, text: `${e} > ${midVal} →`, kind: 'right' }
                                : { i: mid, text: `${e} < ${midVal} ←`, kind: 'left' });

                        snaps.push(snap(`mid = ${mid} (checking elements[${mid}] = ${midVal}).`, {
                            flashFinder: 'mid',
                            searchCompare: { i: mid, text: `${e} ? ${midVal}`, kind: 'check' }
                        }));
                        snaps.push(snap(`Comparing ${e} with object value ${midVal} at index ${mid}.`, {
                            flashObjects: [mid],
                            greenObjectArrows: [mid],
                            searchCompare: cmpResult
                        }));

                        if (e === midVal) {
                            finder = { ...finder, found: true, index: mid };
                            snaps.push(snap(`Match! Finder.found = true.`, {
                                flashFinder: 'found',
                                flashCells: [mid],
                                greenObjectArrows: [mid],
                                searchCompare: cmpResult
                            }));
                            snaps.push(snap(`Finder.index = ${mid}.`, {
                                flashFinder: 'index',
                                flashCells: [mid],
                                searchCompare: cmpResult
                            }));
                            return { snaps, found: true, index: mid };
                        } else if (e > midVal) {
                            left = mid + 1;
                            finder = { ...finder };
                            snaps.push(snap(`${e} > ${midVal} -> left = mid + 1 = ${left}.`, {
                                flashFinder: 'left',
                                searchCompare: cmpResult
                            }));
                        } else {
                            right = mid - 1;
                            finder = { ...finder };
                            snaps.push(snap(`${e} < ${midVal} -> right = mid - 1 = ${right}.`, {
                                flashFinder: 'right',
                                searchCompare: cmpResult
                            }));
                        }
                    }

                    finder = { ...finder, found: false, index: left };
                    snaps.push(snap(`${e} not found -> Finder.found = false.`, { flashFinder: 'found' }));
                    snaps.push(snap(`Insertion point is Finder.index = ${left}.`, {
                        flashFinder: 'index',
                        flashCells: left < cap ? [left] : []
                    }));
                    return { snaps, found: false, index: left };
                }

                reallocCells(vals, oldCap, newCap, copiedCount = 0) {
                    const b = this.viz.base();
                    const oldCells = Array.from({ length: oldCap }, (_, i) => ({
                        id: 'old' + i,
                        fromId: 'c' + i,
                        i,
                        v: i < vals.length ? vals[i] : '?',
                        x: b.arrayLeftX + i * b.cellPitch,
                        y: b.reallocOldArrayY
                    }));
                    const newCells = Array.from({ length: newCap }, (_, i) => ({
                        id: 'new' + i,
                        i,
                        v: i < copiedCount ? vals[i] : '?',
                        x: b.arrayLeftX + i * b.cellPitch,
                        y: b.reallocNewArrayY
                    }));
                    return [...oldCells, ...newCells];
                }

                reallocLabels(oldCap, newCap, greenArraySource = false) {
                    const b = this.viz.base(), m = this.viz.layoutMetrics();
                    const cx = cap => b.arrayLeftX + (cap - 1) * b.cellPitch / 2 + m.cellCenter;
                    return [
                        { text: 'old elements', x: cx(oldCap), y: b.reallocOldArrayY - 38, color: K.muted },
                        { text: 'new elements', x: cx(newCap), y: b.reallocNewArrayY - 38, color: greenArraySource ? K.green : K.greenLabel }
                    ];
                }

                finalArrayLabel(cap, color) {
                    const b = this.viz.base(), m = this.viz.layoutMetrics();
                    return {
                        text: 'new elements',
                        x: b.arrayLeftX + (cap - 1) * b.cellPitch / 2 + m.cellCenter,
                        y: b.arrayTopY - 38,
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
                        fitCamera: true,
                        ...extra
                    });
                }

                reallocFinalSnapshot(text, vals, newCap, extra = {}) {
                    const finalCells = this.cells(vals, newCap).map(c => ({ ...c, fromId: 'new' + c.i }));
                    return this.snapshot(text, vals, newCap, {
                        size: vals.length,
                        capacity: newCap,
                        cells: finalCells,
                        fitCamera: true,
                        ...extra
                    });
                }

                ensureSnaps(vals, cap, need, lead) {
                    const snaps = [];
                    if (vals.length + need <= cap) return { cap, snaps };

                    snaps.push(this.snapshot(`${lead} the array is full, so capacity must grow.`, vals, cap, {
                        size: vals.length,
                        pause: true
                    }));

                    let newCap = Math.max(1, cap * 2);
                    while (vals.length + need > newCap) newCap *= 2;

                    snaps.push(this.reallocSnapshot(`Allocated new internal array with capacity ${newCap}.`, vals, cap, newCap, 0, {
                        pause: true
                    }));

                    for (let i = 0; i < vals.length; i++) {
                        const b = this.viz.base(), copyX = b.arrayLeftX + i * b.cellPitch;
                        snaps.push(this.reallocSnapshot(`Copying reference at index ${i} (${vals[i]}) to new array...`, vals, cap, newCap, i, {
                            ghosts: [{ id: 'copy' + i, i, v: vals[i], x: copyX, y: b.reallocOldArrayY, border: false }]
                        }));
                        snaps.push(this.reallocSnapshot(`Visualization only: moving reference ${i} to new array.`, vals, cap, newCap, i, {
                            ghosts: [{ id: 'copy' + i, i, v: vals[i], x: copyX, y: b.reallocNewArrayY, border: false }]
                        }));
                        snaps.push(this.reallocSnapshot(`Copied reference ${i} into new elements[${i}].`, vals, cap, newCap, i + 1, {
                            flashRefDots: [i]
                        }));
                    }

                    snaps.push(this.reallocSnapshot('The set reference is used to reach its elements field.', vals, cap, newCap, vals.length, {
                        greenSet: true,
                        flashElements: true,
                        pause: true
                    }));
                    snaps.push(this.reallocSnapshot('The new internal array is selected as the source for elements.', vals, cap, newCap, vals.length, {
                        greenArraySource: true,
                        flashElements: true,
                        pause: true
                    }));
                    snaps.push(this.reallocFinalSnapshot('The elements field now references the new internal array.', vals, newCap, {
                        capacity: cap,
                        flashElements: true,
                        redArrayPointer: true,
                        labels: [this.finalArrayLabel(newCap, K.green)],
                        pause: true
                    }));
                    snaps.push(this.reallocFinalSnapshot('Visualization only: elements pointer assignment highlights cleared.', vals, newCap, {
                        capacity: cap,
                        visualOnly: true,
                        fitCamera: true
                    }));
                    snaps.push(this.reallocFinalSnapshot(`Capacity is now ${newCap}.`, vals, newCap, { pause: true }));
                    return { cap: newCap, snaps };
                }

                insert() {
                    if (this.isBusy()) return;
                    const inputList = this.parseValList(false);
                    if (!inputList) return;

                    const instant = false;

                    this.save();

                    let curVals = [...this.values];
                    let curCap = this.capacity;
                    const snaps = [this.snapshot('Starting insertion...', curVals, curCap, { size: curVals.length })];
                    let anyInserted = false;
                    let anyUpdated = false;

                    for (const e of inputList) {
                        const fs = this.finderSnaps(e, curVals, curCap);
                        snaps.push(...fs.snaps);

                        if (fs.found) {
                            anyUpdated = true;
                            const idx = fs.index;
                            const b = this.viz.base();
                            const oldObj = {
                                id: 'oldUpdateObj',
                                i: idx,
                                v: curVals[idx],
                                x: b.arrayLeftX + idx * b.cellPitch,
                                y: b.arrayTopY,
                                border: false
                            };
                            const newObjPending = {
                                id: 'newUpdateObj',
                                i: idx,
                                v: e,
                                x: b.arrayLeftX + idx * b.cellPitch,
                                y: b.arrayTopY + 84,
                                border: true
                            };
                            const newObjFinal = {
                                id: 'newUpdateObj',
                                fromId: 'newUpdateObj',
                                i: idx,
                                v: e,
                                x: b.arrayLeftX + idx * b.cellPitch,
                                y: b.arrayTopY,
                                border: false
                            };

                            snaps.push(this.snapshot(`Element ${e} already exists at index ${idx}. Updating reference to the new object.`, curVals, curCap, {
                                size: curVals.length,
                                objBoxes: [oldObj, newObjPending],
                                refArrows: [{ id: 'updArrow', from: idx, objId: 'oldUpdateObj' }],
                                hideObjectIndices: [idx],
                                pause: true
                            }));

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
                                texts: [
                                    `New object ${e} is ready to replace the reference in elements[${idx}].`,
                                    `elements[${idx}] is selected as the destination.`,
                                    `elements[${idx}] now references the updated object ${e}; old object is unreachable (GC).`
                                ]
                            });

                            snaps.push(this.snapshot('Visualization only: updated value object aligned.', updatedVals, curCap, {
                                size: updatedVals.length,
                                objBoxes: [newObjFinal],
                                refArrows: [{ id: 'updArrow', from: idx, objId: 'newUpdateObj' }],
                                hideObjectIndices: [idx],
                                visualOnly: true
                            }));

                            curVals = updatedVals;
                            continue;
                        }

                        anyInserted = true;
                        const idx = fs.index;
                        const ec = this.ensureSnaps(curVals, curCap, 1, 'Before inserting,');
                        snaps.push(...ec.snaps);
                        curCap = ec.cap;

                        const work = [...curVals];
                        let insertBeforeExtra = { size: curVals.length };
                        let insertAfterExtra = { size: curVals.length };
                        if (idx < curVals.length) {
                            const b = this.viz.base();
                            const source = [];
                            for (let j = idx; j < curVals.length; j++) source.push(j);

                            const hide = [...source];
                            const oldObjs = source.map(j => ({
                                id: 'shiftObj' + j, i: j, v: work[j],
                                x: b.arrayLeftX + j * b.cellPitch, y: b.arrayTopY, border: false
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
                                    hideObjectIndices: hide,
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
                                id: 'shiftObj' + j, fromId: 'shiftObj' + j, i: j + 1, v: work[j],
                                x: b.arrayLeftX + (j + 1) * b.cellPitch, y: b.arrayTopY, border: false
                            }));
                            snaps.push(this.snapshot('Visualization only: shifted value objects aligned.', work, curCap, {
                                size: curVals.length,
                                objBoxes: moved,
                                refArrows: [...changed, { from: idx, objId: 'shiftObj' + idx }],
                                hideObjectIndices: hide
                            }));

                            for (let j = curVals.length - 1; j >= idx; j--) work[j + 1] = work[j];
                            const newObj = {
                                id: 'newInsertObj', i: idx, v: e,
                                x: b.arrayLeftX + idx * b.cellPitch, y: b.arrayTopY, border: false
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
                        snaps.push(this.snapshot(`Incremented size to ${curVals.length}.`, curVals, curCap, {
                            size: curVals.length - 1,
                            flashSize: true,
                            pause: true
                        }));
                    }

                    this.commitStorage(curVals, curCap);
                    this.values = curVals;
                    this.capacity = curCap;

                    const finalMsg = anyInserted && anyUpdated
                        ? `Inserted / updated ${inputList.join(', ')}. Ready.`
                        : (anyUpdated
                            ? `Updated ${inputList.join(', ')}. Ready.`
                            : `Inserted ${inputList.join(', ')}. Ready.`);

                    snaps.push(this.snapshot(finalMsg, curVals, curCap, {
                        size: curVals.length,
                        storage: this.makeDisplayStorage(curVals, curCap),
                        visualOnly: true
                    }));

                    this.viz.enqueue(snaps, instant);
                    this.updateSetInfo();
                    this.updateUI();
                    this.addLog(`${anyUpdated && !anyInserted ? 'Update' : 'Insert'} (${inputList.join(', ')})`);
                }

                del() {
                    if (this.isBusy()) return;
                    const inputList = this.parseValList(false);
                    if (!inputList) return;

                    const instant = false;

                    this.save();

                    let curVals = [...this.values];
                    const curCap = this.capacity;
                    const snaps = [this.snapshot('Starting deletion...', curVals, curCap, { size: curVals.length })];
                    let anyDeleted = false;

                    for (const e of inputList) {
                        const fs = this.finderSnaps(e, curVals, curCap);
                        snaps.push(...fs.snaps);

                        if (!fs.found) {
                            snaps.push(this.snapshot(`Element ${e} was not found. Deletion skipped.`, curVals, curCap, { pause: true }));
                            continue;
                        }

                        anyDeleted = true;
                        const idx = fs.index, b = this.viz.base();
                        const work = [...curVals];

                        if (idx === curVals.length - 1) {
                            const delObj = {
                                id: 'deleteLastObj', i: idx, v: curVals[idx],
                                x: b.arrayLeftX + idx * b.cellPitch, y: b.arrayTopY, border: false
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
                                texts: [
                                    `null is going to be stored in elements[${idx}].`,
                                    `elements[${idx}] is selected as the destination.`,
                                    `elements[${idx}] now stores null; old object ${e} is unreachable (GC).`
                                ]
                            });
                            curVals = curVals.slice(0, curVals.length - 1);
                            const finalStorage = this.makeDisplayStorage(curVals, curCap);
                            snaps.push(this.snapshot(`Decremented size to ${curVals.length}.`, curVals, curCap, {
                                size: curVals.length,
                                storage: finalStorage,
                                flashSize: true,
                                pause: true
                            }));
                            continue;
                        }

                        const source = [];
                        for (let j = idx; j < curVals.length; j++) source.push(j);
                        const hide = [...source];
                        const objs = source.map(j => ({
                            id: 'shiftObj' + j, i: j, v: curVals[j],
                            x: b.arrayLeftX + j * b.cellPitch, y: b.arrayTopY, border: false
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
                                hideObjectIndices: hide,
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

                        snaps.push(this.snapshot(`Removed object ${e} is now unreachable (GC).`, work, curCap, {
                            size: curVals.length,
                            objBoxes: objs,
                            refArrows: [...changed, { from: curVals.length - 1, objId: 'shiftObj' + (curVals.length - 1) }],
                            hideObjectIndices: hide,
                            crossObjectIds: ['shiftObj' + idx],
                            pause: true
                        }));

                        for (let j = idx + 1; j < curVals.length; j++) work[j - 1] = work[j];
                        const moved = source.filter(j => j !== idx).map(j => ({
                            id: 'shiftObj' + j, fromId: 'shiftObj' + j, i: j - 1, v: curVals[j],
                            x: b.arrayLeftX + (j - 1) * b.cellPitch, y: b.arrayTopY, border: false
                        }));
                        const oldLastStillPoints = { from: curVals.length - 1, objId: 'shiftObj' + (curVals.length - 1) };

                        snaps.push(this.snapshot('Visualization only: remaining objects aligned left.', work, curCap, {
                            size: curVals.length,
                            objBoxes: moved,
                            refArrows: [...changed, oldLastStillPoints],
                            hideObjectIndices: hide
                        }));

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
                        const finalStorage = this.makeDisplayStorage(curVals, curCap);
                        snaps.push(this.snapshot(`Decremented size to ${curVals.length}.`, curVals, curCap, {
                            size: curVals.length,
                            storage: finalStorage,
                            flashSize: true,
                            pause: true
                        }));
                    }

                    if (!anyDeleted) {
                        this.discardLastSave();
                    } else {
                        this.commitStorage(curVals, curCap);
                        this.values = curVals;
                    }

                    snaps.push(this.snapshot(anyDeleted ? `Deleted ${inputList.join(', ')}. Ready.` : 'No elements deleted.', curVals, curCap, {
                        size: curVals.length,
                        storage: this.makeDisplayStorage(curVals, curCap),
                        visualOnly: true
                    }));

                    this.viz.enqueue(snaps, instant);
                    this.updateSetInfo();
                    this.updateUI();
                    this.addLog(`Delete (${inputList.join(', ')})`);
                }

                contains() {
                    if (this.isBusy()) return;
                    const list = this.parseValList(true);
                    if (!list) return;
                    const e = list[0];
                    const instant = false;

                    const fs = this.finderSnaps(e, this.values, this.capacity);
                    const snaps = [
                        this.snapshot(`Checking contains(${e})...`, this.values, this.capacity),
                        ...fs.snaps,
                        this.snapshot(`contains(${e}) returned ${fs.found}.`, this.values, this.capacity, { pause: true }),
                        this.snapshot(`contains(${e}) = ${fs.found}. Ready.`, this.values, this.capacity, { visualOnly: true })
                    ];
                    this.viz.enqueue(snaps, instant);
                    this.updateUI();
                    this.addLog(`Contains(${e}) -> ${fs.found}`);
                }

                clear() {
                    if (this.isBusy()) return;
                    const instant = false;
                    if (this.values.length > 0) this.save();

                    const old = [...this.values];
                    const work = this.makeDisplayStorage(this.values, this.capacity);
                    const b = this.viz.base();
                    const snaps = [this.snapshot('Starting SortedArraySet.clear()...', old, this.capacity, {
                        size: old.length,
                        storage: work
                    })];

                    for (let j = 0; j < old.length; j++) {
                        if (work[j] === '?') continue;
                        const gcObj = {
                            id: 'gcClearObj' + j, i: j, v: old[j],
                            x: b.arrayLeftX + j * b.cellPitch, y: b.arrayTopY, border: false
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
                            texts: [
                                `null is going to be stored in elements[${j}].`,
                                `elements[${j}] is selected as the destination.`,
                                `elements[${j}] now stores null; object ${old[j]} is eligible for GC.`
                            ]
                        });
                    }

                    snaps.push(this.snapshot('Set size = 0 (allocated array is kept).', [], this.capacity, {
                        size: 0,
                        storage: [...work],
                        flashSize: true,
                        pause: true
                    }));
                    snaps.push(this.snapshot('Cleared SortedArraySet. Ready.', [], this.capacity, {
                        size: 0,
                        storage: [...work],
                        visualOnly: true
                    }));

                    this.storage = [...work];
                    this.values = [];
                    this.viz.enqueue(snaps, instant);
                    this.updateSetInfo();
                    this.updateUI();
                    this.addLog('Clear set');
                }

                iteratorSnapshot(text, idx, extra = {}) {
                    const b = this.viz.base();
                    return this.snapshot(text, this.values, this.capacity, {
                        size: this.values.length,
                        iterators: [{
                            id: 'iterator',
                            label: 'iterator',
                            index: idx,
                            x: b.arrayLeftX + idx * b.cellPitch,
                            y: b.arrayTopY - 185
                        }],
                        ...extra
                    });
                }

                iterate() {
                    if (this.isBusy()) return;
                    const instant = false;
                    const size = this.values.length;
                    const snaps = [
                        this.snapshot('Creating SortedArraySet iterator...', this.values, this.capacity, { size }),
                        this.iteratorSnapshot('Iterator created with currentIndex = 0.', 0, { pause: true })
                    ];

                    if (size === 0) {
                        snaps.push(this.iteratorSnapshot('currentIndex (0) >= size (0): iteration complete.', 0, { pause: true }));
                    } else {
                        for (let i = 0; i < size; i++) {
                            snaps.push(this.iteratorSnapshot(`next() reads elements[${i}] = ${this.values[i]}.`, i, {
                                flashObjects: [i],
                                pause: true
                            }));
                            snaps.push(this.iteratorSnapshot(`currentIndex incremented to ${i + 1}.`, i + 1, { pause: true }));
                        }
                        snaps.push(this.iteratorSnapshot(`currentIndex (${size}) == size (${size}): iteration complete.`, size, {
                            flashSize: true,
                            pause: true
                        }));
                    }

                    snaps.push(this.snapshot('Iteration complete. Ready.', this.values, this.capacity, { size, visualOnly: true }));
                    this.viz.enqueue(snaps, instant);
                    this.updateUI();
                    this.addLog(`Iterate (${this.values.length} items)`);
                }

                customText(o, id, text, x, y, font = '24px Arial', fill = null, align = 'center') {
                    o.push({ id, kind: 'text', text, x, y, font, fill: fill || K.k, align });
                }
                customRect(o, id, x, y, w, h, fill = null) {
                    o.push({ id, kind: 'rect', x, y, w, h, fill: fill || K.c });
                }
                customStrokeRect(o, id, x, y, w, h, stroke = null, lineWidth = 4) {
                    o.push({ id, kind: 'roundStrokeRect', x, y, w, h, stroke: stroke || K.r, lineWidth });
                }
                customCircle(o, id, x, y, r = 8, fill = null) {
                    o.push({ id, kind: 'circle', x, y, r, fill: fill || K.b });
                }
                customArrow(o, id, x1, y1, x2, y2, color = null) {
                    o.push({ id, kind: 'arrow', x1, y1, x2, y2, color: color || K.b });
                }
                customFlashCircle(o, id, x, y, r = 28) {
                    o.push({ id, kind: 'flashCircle', x, y, r });
                }

                miniStruct(o, p, label, x, y, vals, cap, size) {
                    this.customText(o, p + ':lab', label, x - 105, y - 55, '28px monospace', K.k, 'right');
                    this.customRect(o, p + ':ref', x - 90, y - 90, CELL, CELL, K.p);
                    this.customCircle(o, p + ':rd', x - 61, y - 61, 8, K.v);
                    this.customArrow(o, p + ':ra', x - 61, y - 61, x, y, K.v);
                    this.customText(o, p + ':elab', 'elements', x - 16, y + CELL / 2, '28px monospace', K.k, 'right');
                    this.customText(o, p + ':slab', 'size', x - 16, y + CELL + CELL / 2, '28px monospace', K.k, 'right');
                    this.customRect(o, p + ':elements', x, y, CELL, CELL, K.c);
                    this.customRect(o, p + ':size', x, y + CELL, CELL, CELL, K.g);
                    this.customCircle(o, p + ':edot', x + CELL / 2, y + CELL / 2, 8, K.b);
                    this.customText(o, p + ':sizev', size, x + CELL / 2, y + CELL + CELL / 2 + 2, `700 ${this.viz.valueFontSize(size, 30)}px "Segoe UI", Arial, sans-serif`, K.valueText);

                    const ax = x + 115, ay = y;
                    this.customArrow(o, p + ':earr', x + CELL / 2, y + CELL / 2, ax, ay + CELL / 2, K.b);
                    for (let i = 0; i < cap; i++) {
                        const cx = ax + i * 62;
                        const hasValue = i < vals.length;
                        const v = hasValue ? vals[i] : '?';
                        this.customText(o, p + ':idx:' + i, i, cx + CELL / 2, ay - 8, '22px monospace', K.k);
                        this.customRect(o, p + ':cell:' + i, cx, ay, CELL, CELL, K.c);
                        this.customCircle(o, p + ':dot:' + i, cx + CELL / 2, ay + CELL / 2, 8, K.b);
                        if (hasValue) {
                            this.customArrow(o, p + ':ref:' + i, cx + CELL / 2, ay + CELL / 2, cx + CELL / 2, ay + CELL + 30, K.b);
                            this.customRect(o, p + ':obj:' + i, cx, ay + CELL + 30, CELL, CELL, K.g);
                            this.customText(o, p + ':val:' + i, v, cx + CELL / 2, ay + CELL + 30 + CELL / 2 + 2, `700 ${this.viz.valueFontSize(v, 28)}px "Segoe UI", Arial, sans-serif`, K.valueText);
                        }
                    }
                }

                localElem(o, id, label, x, y, tx, ty) {
                    this.customText(o, id + ':lab', label, x - 12, y + CELL / 2, '22px monospace', K.k, 'right');
                    this.customRect(o, id + ':box', x, y, CELL, CELL, K.c);
                    this.customCircle(o, id + ':dot', x + CELL / 2, y + CELL / 2, 8, K.b);
                    if (tx != null) {
                        this.customArrow(o, id + ':arr', x + CELL / 2, y + CELL / 2, tx, ty + CELL, K.b);
                    } else {
                        this.customText(o, id + ':end', 'end', x + CELL / 2, y + CELL + 14, '13px monospace', K.muted);
                    }
                }

                opScene(kind, L, R, B, i, j, text, extra = {}) {
                    const o = [];
                    this.customText(o, 'kind', kind, 50, 35, 'bold 24px Arial', K.k, 'left');
                    const resultCap = extra.resultCap ?? Math.max(4, B.length + 2);

                    if (!extra.onlyResult) {
                        this.miniStruct(o, 'set1', 'set1', 210, 150, L, extra.set1Cap ?? Math.max(1, L.length), L.length);
                        this.miniStruct(o, 'set2', 'set2', 210, 450, R, Math.max(1, R.length), R.length);
                    }
                    this.miniStruct(o, 'result', 'result', 210, 730, B, resultCap, B.length);

                    if (!extra.onlyResult) {
                        const boxI = extra.elem1BoxIndex ?? i, boxJ = extra.elem2BoxIndex ?? j;
                        const targetI = extra.elem1TargetIndex ?? i, targetJ = extra.elem2TargetIndex ?? j;
                        const px1 = 325 + Math.max(boxI, 0) * 62, py1 = 150 + CELL + 125;
                        const px2 = 325 + Math.max(boxJ, 0) * 62, py2 = 450 + CELL + 125;
                        this.localElem(o, 'elem1', 'elem1', px1, py1, targetI < L.length ? 325 + targetI * 62 + CELL / 2 : null, targetI < L.length ? 150 + CELL + 30 : null);
                        this.localElem(o, 'elem2', 'elem2', px2, py2, targetJ < R.length ? 325 + targetJ * 62 + CELL / 2 : null, targetJ < R.length ? 450 + CELL + 30 : null);
                        if (targetI >= 0 && targetI < L.length) this.customStrokeRect(o, 'elem1:targetBorder', 325 + targetI * 62, 150 + CELL + 30, CELL, CELL, K.r, 4);
                        if (targetJ >= 0 && targetJ < R.length) this.customStrokeRect(o, 'elem2:targetBorder', 325 + targetJ * 62, 450 + CELL + 30, CELL, CELL, K.r, 4);
                    }

                    if (extra.flashBuilderElements) this.customFlashCircle(o, 'fbe', 210 + CELL / 2, 730 + CELL / 2, 28);
                    if (extra.flashBuilderSize) this.customFlashCircle(o, 'fbs', 210 + CELL / 2, 730 + CELL + CELL / 2, 28);
                    if (extra.flashBuilderCell !== undefined) this.customFlashCircle(o, 'fbc', 325 + extra.flashBuilderCell * 62 + CELL / 2, 730 + CELL / 2, 28);

                    const rawText = String(text ?? '');
                    const visualOnly = extra.visualOnly !== undefined ? !!extra.visualOnly : /^\s*Visualization only:/i.test(rawText);
                    const cleanText = rawText.replace(/^\s*Visualization only:\s*/i, '');

                    return {
                        customObjects: o,
                        skipStruct: true,
                        text: cleanText || 'Ready.',
                        visualOnly,
                        pause: true,
                        fitCamera: extra.fitCamera ?? false
                    };
                }

                setOp(kind) {
                    if (this.isBusy()) return;
                    const R = this.parseOther();
                    if (R === undefined) return;

                    const instant = false;
                    this.save();

                    const L = [...this.values], LCap = this.capacity;
                    const B = [];
                    let i = 0, j = 0, resultCap = 4;

                    const snaps = [
                        this.opScene(kind, L, R, B, i, j, 'Visualization only: laying out set1, set2, and empty result set.', {
                            fitCamera: true, resultCap, set1Cap: LCap, visualOnly: true
                        }),
                        this.opScene(kind, L, R, B, i, j, `Initialized elem1=0 and elem2=0 for ${kind}.`, {
                            resultCap, set1Cap: LCap
                        })
                    ];

                    const ensureResultCapacity = () => {
                        if (B.length < resultCap) return;
                        resultCap = Math.max(1, resultCap * 2);
                        snaps.push(this.opScene(kind, L, R, B, i, j, `Result array full -> doubling capacity to ${resultCap}.`, {
                            resultCap, flashBuilderElements: true, fitCamera: true, set1Cap: LCap
                        }));
                    };

                    const add = (v, why) => {
                        ensureResultCapacity();
                        B.push(v);
                        snaps.push(this.opScene(kind, L, R, B, i, j, `Appended ${v} to result (${why}).`, {
                            resultCap, flashBuilderElements: true, flashBuilderSize: true, flashBuilderCell: B.length - 1, set1Cap: LCap
                        }));
                    };

                    const adv = (ni, nj, msg) => {
                        i = ni; j = nj;
                        snaps.push(this.opScene(kind, L, R, B, i, j, msg, {
                            resultCap, elem1BoxIndex: i, elem2BoxIndex: j, elem1TargetIndex: i, elem2TargetIndex: j, set1Cap: LCap
                        }));
                    };

                    while (kind === 'Union' ? (i < L.length || j < R.length) : kind === 'Intersection' ? (i < L.length && j < R.length) : i < L.length) {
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
                    snaps.push(this.opScene('', L, R, B, i, j, 'Visualization only: isolating result set.', {
                        resultCap, onlyResult: true, fitCamera: true, set1Cap: LCap, visualOnly: true
                    }));

                    this.values = B;
                    this.capacity = resultCap;
                    this.storage = this.makeDisplayStorage(B, resultCap);

                    snaps.push(this.snapshot(`Result moved to main SortedArraySet (${kind}).`, this.values, this.capacity, {
                        pause: true, fitCamera: true, storage: this.storage, visualOnly: true
                    }));
                    snaps.push(this.snapshot(`${kind} complete. Ready.`, this.values, this.capacity, {
                        storage: this.storage, visualOnly: true
                    }));

                    this.viz.enqueue(snaps, instant);
                    this.updateSetInfo();
                    this.updateUI();
                    this.addLog(`${kind} with {${R.join(', ')}} -> {${B.join(', ')}}`);
                }

}
export { SortedArraySetRecorder };
