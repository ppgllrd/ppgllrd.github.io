(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.carraylist = domains.carraylist || {});
            const THEMES = {
                light: {
                    BG_DOT: 'rgba(31, 35, 40, 0.11)',
                    PTR_BLUE: '#1565C0',
                    GREEN: '#00B843',
                    NODE_PTR_BG: '#91F4F4',
                    ACTIVE_BG: '#B6F8B6',
                    ACTIVE_TEXT: '#E60000',
                    UNUSED_BG: '#FFF7B3',
                    UNUSED_TEXT: '#6E7781',
                    RED: '#E60000',
                    LIST_BG: '#C78CFF',
                    LIST_ARROW: '#8D35C9',
                    LABEL_OLD: '#6E7781',
                    LABEL_NEW: '#2E7D32',
                    TEXT_DARK: '#1F2328',
                    PILL_BG: '#FFFFFF',
                    PILL_BORDER: '#CBD5E1',
                    RING_FOCUS: '#1565C0'
                },
                dark: {
                    BG_DOT: 'rgba(230, 237, 243, 0.09)',
                    PTR_BLUE: '#58A6FF',
                    GREEN: '#4ADE80',
                    NODE_PTR_BG: '#0D4F5C',
                    ACTIVE_BG: '#235334',
                    ACTIVE_TEXT: '#FF8A80',
                    UNUSED_BG: '#332C15',
                    UNUSED_TEXT: '#9DA7B3',
                    RED: '#FF5252',
                    LIST_BG: '#4A236E',
                    LIST_ARROW: '#CE93D8',
                    LABEL_OLD: '#9DA7B3',
                    LABEL_NEW: '#66BB6A',
                    TEXT_DARK: '#E6EDF3',
                    PILL_BG: '#1F2630',
                    PILL_BORDER: '#444C56',
                    RING_FOCUS: '#58A6FF'
                }
            };

            const VISUAL = (() => {
                const CELL = 58;
                return Object.freeze({
                    cell: CELL,
                    arrayLeftX: 325,
                    arrayTopY: 160,
                    structLeftX: 210,
                    structTopY: 160,
                    transientValueY: 56,
                    cellPitch: 62,
                    reallocOldArrayY: 125,
                    reallocNewArrayY: 335,
                    listPointerBoxOffsetX: 125,
                    listPointerBoxOffsetY: 108,
                    listPointerLabelGap: 20,
                    structLabelGap: 16,
                    rowStrokeComp: CELL * 0.04,
                    dotRadius: 8,
                    structFlashRadius: CELL * 0.48,
                    pointerLabelGap: 10,
                    indexLabelGap: 8,
                    arrowHeadLength: 16,
                    flashMinAlpha: 0.3,
                    flashMaxAlphaDelta: 0.7,
                    flashPeriodMs: 110,
                    bounds: Object.freeze({
                        defaultMinX: 20,
                        defaultMinY: 35,
                        defaultMaxX: 760,
                        defaultMaxY: 470,
                        leftExtra: 210,
                        rightExtra: 110,
                        topExtra: 125,
                        bottomExtra: 175
                    }),
                    random: Object.freeze({
                        minValue: 1,
                        valueRange: 9,
                        sortedProbability: 0.33
                    })
                });
            })();

            /* =================================================================
             * 2. PURE DATA MODEL & UNIFIED SNAPSHOT CONTRACT
             * ================================================================= */
            class ArrayListState {
                constructor(values = [], capacity = 6, storage = null) {
                    this.values = Object.freeze([...values]);
                    this.capacity = capacity;
                    const buf = Array.from({ length: capacity }, (_, i) => {
                        if (i < this.values.length) return this.values[i];
                        return storage && storage[i] !== undefined ? storage[i] : '?';
                    });
                    this.storage = Object.freeze(buf);
                    Object.freeze(this);
                }
            }

            class SnapshotRecorder {
                constructor(initialState) {
                    this.snapshots = [];
                    this.defaultState = initialState;
                }

                buildCells(vals, cap, storage) {
                    return Array.from({ length: cap }, (_, i) => {
                        const hasVal = i < vals.length && vals[i] !== undefined;
                        const hasStored = storage && i < storage.length && storage[i] !== undefined && storage[i] !== '?';
                        return {
                            id: 'c' + i,
                            v: hasVal ? vals[i] : (hasStored ? storage[i] : '?'),
                            i
                        };
                    });
                }

                emit(text, vals, cap, extra = {}) {
                    const originalText = String(text ?? '');
                    const visualOnly = extra.visualOnly !== undefined
                        ? Boolean(extra.visualOnly)
                        : /^\s*Visualization only:/i.test(originalText);

                    const statsState = extra.statsState !== undefined ? extra.statsState : this.defaultState;
                    if (extra.statsState !== undefined) this.defaultState = extra.statsState;

                    const cells = extra.cells
                        ? extra.cells.map(c => ({ ...c }))
                        : this.buildCells(vals, cap, extra.storage ?? statsState.storage);

                    this.snapshots.push({
                        cells,
                        size: extra.size ?? vals.length,
                        capacity: extra.capacity ?? cap,
                        statsState,
                        ...extra,
                        visualOnly,
                        keepStatus: Boolean(extra.keepStatus),
                        text: (visualOnly && !extra.keepStatus) ? '' : originalText,
                        pause: Boolean(extra.pause)
                    });
                }
            }

            /* =================================================================
             * 3. ARRAYLIST ENGINE (STRATEGY / C-STYLE ALGORITHMS)
             * ================================================================= */
            class ArrayListModel {
                constructor(capacity = 6) {
                    this.state = new ArrayListState([], capacity);
                    this.history = [];
                    this.maxHistory = 30;
                }

                pushHistory(prevState) {
                    if (prevState === this.state) return false;
                    this.history.push(prevState);
                    if (this.history.length > this.maxHistory) this.history.shift();
                    return true;
                }

                restoreFromHistory() {
                    if (this.history.length === 0) return undefined;
                    this.state = this.history.pop();
                    return this.state;
                }

                buildReallocCells(vals, oldCap, newCap, copiedCount, storage) {
                    const leftX = VISUAL.arrayLeftX;
                    const pitch = VISUAL.cellPitch;
                    const oldY = VISUAL.reallocOldArrayY;
                    const newY = VISUAL.reallocNewArrayY;
                    const stored = storage || [];

                    const oldCells = Array.from({ length: oldCap }, (_, i) => ({
                        id: 'old' + i,
                        fromId: 'c' + i,
                        i,
                        v: i < vals.length ? vals[i] : (stored[i] !== undefined ? stored[i] : '?'),
                        x: leftX + i * pitch,
                        y: oldY,
                        active: i < vals.length
                    }));

                    const newCells = Array.from({ length: newCap }, (_, i) => ({
                        id: 'new' + i,
                        i,
                        v: i < copiedCount ? vals[i] : '?',
                        x: leftX + i * pitch,
                        y: newY,
                        active: i < copiedCount
                    }));

                    return [...oldCells, ...newCells];
                }

                buildReallocLabels(oldCap, newCap, theme) {
                    const centeredX = cap => VISUAL.arrayLeftX + (cap - 1) * VISUAL.cellPitch / 2 + VISUAL.cell / 2;
                    return [
                        { text: 'old elements', x: centeredX(oldCap), y: VISUAL.reallocOldArrayY - 38, colorKey: 'LABEL_OLD' },
                        { text: 'new elements', x: centeredX(newCap), y: VISUAL.reallocNewArrayY - 38, colorKey: 'LABEL_NEW' }
                    ];
                }

                ensureCapacity(vals, cap, storage, need, lead, recorder) {
                    if (vals.length + need <= cap) return cap;

                    const emitRealloc = (text, copiedCount, extra = {}) => {
                        recorder.emit(text, vals, cap, {
                            size: vals.length,
                            capacity: cap,
                            cells: this.buildReallocCells(vals, cap, newCap, copiedCount, storage),
                            labels: this.buildReallocLabels(cap, newCap),
                            arrayPointerId: extra.arrayPointerId ?? 'old0',
                            ...extra
                        });
                    };

                    recorder.emit(`${lead} the array is full, so capacity must be doubled`, vals, cap, {
                        size: vals.length,
                        storage,
                        pause: true
                    });

                    let newCap = Math.max(1, cap * 2);
                    while (vals.length + need > newCap) newCap *= 2;

                    emitRealloc(`A new array with capacity ${newCap} is allocated`, 0, { pause: true });

                    for (let i = 0; i < vals.length; i++) {
                        const copyX = VISUAL.arrayLeftX + i * VISUAL.cellPitch;
                        emitRealloc(`Copying element ${i} from the old array to the new array`, i, {
                            ghosts: [{ id: 'copy' + i, i, v: vals[i], x: copyX, y: VISUAL.reallocOldArrayY, border: false }]
                        });
                        emitRealloc(`Element ${i} has been copied into the new array`, i, {
                            ghosts: [{ id: 'copy' + i, i, v: vals[i], x: copyX, y: VISUAL.reallocNewArrayY, border: false }],
                            pause: true
                        });
                        emitRealloc(
                            `The new array now holds the first ${i + 1} copied element${i === 0 ? '' : 's'}`,
                            i + 1,
                            { flashCellIds: ['new' + i], pause: true }
                        );
                    }

                    // 4-step update for elements pointer & capacity
                    // Field assigned through another pointer: p_list->elements = new array.
                    emitRealloc('All existing elements have been copied; p_list is used to reach the elements field', vals.length, {
                        greenList: true,
                        flashElements: true,
                        pause: true
                    });

                    emitRealloc('elements is selected to point to the new array', vals.length, {
                        flashElements: true,
                        pause: true
                    });

                    emitRealloc('The elements pointer now points to the new array; the old array will be freed', vals.length, {
                        arrayPointerId: 'new0',
                        redElements: true,
                        pause: true
                    });

                    const newStorage = Array.from({ length: newCap }, (_, i) => i < vals.length ? vals[i] : '?');
                    const migratedCells = recorder.buildCells(vals, newCap, newStorage).map(c => ({
                        ...c,
                        fromId: 'new' + c.i
                    }));

                    recorder.emit('Visualization only: the old array is freed and the new array takes its place.', vals, newCap, {
                        size: vals.length,
                        capacity: cap,
                        cells: migratedCells,
                        storage: newStorage,
                        keepStatus: true,
                        pause: false
                    });

                    // Update capacity: flash -> red updated -> clean
                    recorder.emit(`capacity is about to be updated from ${cap} to ${newCap}`, vals, newCap, {
                        size: vals.length,
                        capacity: cap,
                        storage: newStorage,
                        flashCapacity: true,
                        pause: true
                    });

                    const resizedState = new ArrayListState(vals, newCap, newStorage);
                    recorder.emit(`capacity is updated to ${newCap}`, vals, newCap, {
                        size: vals.length,
                        capacity: newCap,
                        storage: newStorage,
                        statsState: resizedState,
                        redCapacity: true,
                        pause: true
                    });

                    recorder.emit(`capacity is updated to ${newCap}`, vals, newCap, {
                        size: vals.length,
                        capacity: newCap,
                        storage: newStorage,
                        visualOnly: true,
                        keepStatus: true
                    });

                    return newCap;
                }

                append(val, recorder) {
                    const oldState = this.state;
                    const old = [...oldState.values];
                    const oldCap = oldState.capacity;
                    const oldStorage = [...oldState.storage];

                    recorder.emit('Visualization only: the current ArrayList state is displayed before the algorithm begins.', old, oldCap, {
                        size: old.length,
                        storage: oldStorage,
                        statsState: oldState
                    });

                    const cap = this.ensureCapacity(old, oldCap, oldStorage, 1, 'Before appending,', recorder);
                    const baseStorage = cap === oldCap ? oldStorage : Array.from({ length: cap }, (_, i) => i < old.length ? old[i] : '?');

                    const afterWrite = [...old];
                    afterWrite[old.length] = val;
                    const nextStorage = [...baseStorage];
                    nextStorage[old.length] = val;

                    recorder.emit(`Writing ${val} at elements[size] (index ${old.length})`, old, cap, {
                        size: old.length,
                        storage: baseStorage,
                        flashCells: [old.length],
                        pause: true
                    });

                    recorder.emit(`The new element ${val} is stored at index ${old.length}`, afterWrite, cap, {
                        size: old.length,
                        storage: nextStorage,
                        greenCells: [old.length],
                        flashCells: [old.length],
                        pause: true
                    });

                    recorder.emit(`size is about to be incremented from ${old.length} to ${old.length + 1}`, afterWrite, cap, {
                        size: old.length,
                        storage: nextStorage,
                        greenCells: [old.length],
                        flashSize: true,
                        pause: true
                    });

                    const nextState = new ArrayListState(afterWrite, cap, nextStorage);
                    recorder.emit(`size is incremented to ${afterWrite.length}`, afterWrite, cap, {
                        size: afterWrite.length,
                        storage: nextStorage,
                        statsState: nextState,
                        redSize: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the completed ArrayList state is displayed.', afterWrite, cap, {
                        size: afterWrite.length,
                        storage: nextStorage
                    });

                    this.state = nextState;
                }

                insert(idx, val, recorder) {
                    const oldState = this.state;
                    const old = [...oldState.values];
                    const oldCap = oldState.capacity;
                    const oldStorage = [...oldState.storage];

                    recorder.emit('Visualization only: the current ArrayList state is displayed before the algorithm begins.', old, oldCap, {
                        size: old.length,
                        storage: oldStorage,
                        statsState: oldState
                    });

                    const cap = this.ensureCapacity(old, oldCap, oldStorage, 1, 'Before inserting,', recorder);
                    const workStorage = cap === oldCap
                        ? [...oldStorage]
                        : Array.from({ length: cap }, (_, i) => i < old.length ? old[i] : '?');

                    let work = [...old];
                    let grownCells = [];
                    let staleCells = [];

                    for (let j = old.length - 1; j >= idx; j--) {
                        const tmp = [...work];
                        tmp[j + 1] = tmp[j];
                        workStorage[j + 1] = tmp[j];
                        staleCells = staleCells.filter(i => i !== j + 1);
                        if (!staleCells.includes(j)) staleCells.push(j);
                        if (j + 1 >= old.length && !grownCells.includes(j + 1)) grownCells.push(j + 1);

                        recorder.emit(`Element at index ${j} is shifted one position right`, tmp, cap, {
                            size: old.length,
                            storage: [...workStorage],
                            moves: [{ from: j, to: j + 1 }],
                            flashCells: [j + 1],
                            greenCells: [...grownCells],
                            staleCells: [...staleCells],
                            pause: true
                        });
                        work = tmp;
                    }

                    recorder.emit(
                        idx === 0
                            ? 'Visualization only: the gap at index 0 is highlighted before storing the new element.'
                            : `Visualization only: the gap at index ${idx} is ready for the new element.`,
                        work,
                        cap,
                        {
                            size: old.length,
                            storage: [...workStorage],
                            flashCells: [idx],
                            greenCells: [...grownCells],
                            staleCells: [...staleCells],
                            pause: true
                        }
                    );

                    work[idx] = val;
                    workStorage[idx] = val;
                    staleCells = staleCells.filter(i => i !== idx);
                    const finalVals = work.slice(0, old.length + 1);
                    const storedGreenCells = [...grownCells];
                    if (!storedGreenCells.includes(idx)) storedGreenCells.push(idx);

                    recorder.emit(`The new element ${val} is stored at index ${idx}`, finalVals, cap, {
                        size: old.length,
                        storage: [...workStorage],
                        flashCells: [idx],
                        greenCells: storedGreenCells,
                        staleCells: [...staleCells],
                        pause: true
                    });

                    recorder.emit(`size is about to be incremented from ${old.length} to ${finalVals.length}`, finalVals, cap, {
                        size: old.length,
                        storage: [...workStorage],
                        flashSize: true,
                        greenCells: storedGreenCells,
                        staleCells: [...staleCells],
                        pause: true
                    });

                    const nextState = new ArrayListState(finalVals, cap, workStorage);
                    recorder.emit(`size is incremented to ${finalVals.length}`, finalVals, cap, {
                        size: finalVals.length,
                        storage: nextState.storage,
                        statsState: nextState,
                        redSize: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the completed ArrayList state is displayed.', finalVals, cap, {
                        size: finalVals.length,
                        storage: nextState.storage
                    });

                    this.state = nextState;
                }

                get(idx, recorder) {
                    const st = this.state;
                    const vals = [...st.values];
                    const cap = st.capacity;
                    const storage = [...st.storage];

                    recorder.emit('Visualization only: the current ArrayList state is displayed before the algorithm begins.', vals, cap, {
                        size: vals.length,
                        storage,
                        statsState: st
                    });

                    recorder.emit(`ArrayList_get accesses elements[${idx}] directly (O(1))`, vals, cap, {
                        size: vals.length,
                        storage,
                        ptrs: [{ id: 'pget', label: `elements[${idx}]`, i: idx }],
                        flashCells: [idx],
                        pause: true
                    });

                    recorder.emit(`Lookup result: get(${idx}) = ${vals[idx]}`, vals, cap, {
                        size: vals.length,
                        storage,
                        flashCells: [idx],
                        pause: true
                    });

                    recorder.emit('Visualization only: the completed ArrayList state is displayed.', vals, cap, {
                        size: vals.length,
                        storage
                    });

                    return vals[idx];
                }

                set(idx, val, recorder) {
                    const oldState = this.state;
                    const old = [...oldState.values];
                    const cap = oldState.capacity;
                    const oldStorage = [...oldState.storage];
                    const upd = [...old];
                    upd[idx] = val;
                    const nextState = new ArrayListState(upd, cap, oldStorage.map((x, i) => i === idx ? val : x));

                    recorder.emit('Visualization only: the current ArrayList state is displayed before the algorithm begins.', old, cap, {
                        size: old.length,
                        storage: oldStorage,
                        statsState: oldState
                    });

                    recorder.emit(`ArrayList_set locates elements[${idx}] directly (O(1))`, old, cap, {
                        size: old.length,
                        storage: oldStorage,
                        ptrs: [{ id: 'pset', label: `elements[${idx}]`, i: idx }],
                        flashCells: [idx],
                        pause: true
                    });

                    recorder.emit(`The value at index ${idx} is replaced by ${val}`, upd, cap, {
                        size: upd.length,
                        storage: nextState.storage,
                        statsState: nextState,
                        flashCells: [idx],
                        pause: true
                    });

                    recorder.emit('Visualization only: the completed ArrayList state is displayed.', upd, cap, {
                        size: upd.length,
                        storage: nextState.storage
                    });

                    this.state = nextState;
                }

                deleteAt(idx, recorder) {
                    const oldState = this.state;
                    const old = [...oldState.values];
                    const cap = oldState.capacity;
                    const removed = old[idx];
                    const workStorage = [...oldState.storage];
                    const work = [...old];
                    let staleCells = [];

                    recorder.emit('Visualization only: the current ArrayList state is displayed before the algorithm begins.', old, cap, {
                        size: old.length,
                        storage: [...workStorage],
                        statsState: oldState
                    });

                    recorder.emit(`The element at index ${idx} (${removed}) is selected for deletion`, old, cap, {
                        size: old.length,
                        storage: [...workStorage],
                        crossCells: [idx],
                        pause: true
                    });

                    const shifted = idx < old.length - 1;
                    for (let j = idx + 1; j < old.length; j++) {
                        work[j - 1] = work[j];
                        workStorage[j - 1] = work[j];
                        staleCells = staleCells.filter(i => i !== j - 1);
                        if (!staleCells.includes(j)) staleCells.push(j);

                        recorder.emit(`Element at index ${j} is shifted one position left`, [...work], cap, {
                            size: old.length,
                            storage: [...workStorage],
                            moves: [{ from: j, to: j - 1 }],
                            flashCells: [j - 1],
                            staleCells: [...staleCells],
                            pause: true
                        });
                    }

                    const finalVals = old.filter((_, i) => i !== idx);
                    if (shifted) {
                        recorder.emit('The trailing duplicate is ready to fall outside the logical list', [...work], cap, {
                            size: old.length,
                            storage: [...workStorage],
                            staleCells: [...staleCells],
                            pause: true
                        });
                    }

                    recorder.emit(`size is about to be decremented from ${old.length} to ${finalVals.length}`, [...work], cap, {
                        size: old.length,
                        storage: [...workStorage],
                        staleCells: [...staleCells],
                        flashSize: true,
                        pause: true
                    });

                    const nextState = new ArrayListState(finalVals, cap, workStorage);
                    recorder.emit(`size is decremented to ${finalVals.length}; the last physical cell remains allocated as unused`, finalVals, cap, {
                        size: finalVals.length,
                        storage: nextState.storage,
                        statsState: nextState,
                        redSize: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the completed ArrayList state is displayed.', finalVals, cap, {
                        size: finalVals.length,
                        storage: nextState.storage
                    });

                    this.state = nextState;
                    return removed;
                }

                clear(recorder) {
                    const oldState = this.state;
                    const vals = [...oldState.values];
                    const cap = oldState.capacity;
                    const storage = [...oldState.storage];

                    recorder.emit('Visualization only: the current ArrayList state is displayed before the algorithm begins.', vals, cap, {
                        size: vals.length,
                        storage,
                        statsState: oldState
                    });

                    recorder.emit('ArrayList_clear is about to set size to 0 (keeping capacity and array)', vals, cap, {
                        size: vals.length,
                        storage,
                        flashSize: true,
                        pause: true
                    });

                    const nextState = new ArrayListState([], cap, storage);
                    recorder.emit('size is set to 0; old cells remain allocated outside the logical list', [], cap, {
                        size: 0,
                        storage: nextState.storage,
                        statsState: nextState,
                        redSize: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the completed ArrayList state is displayed.', [], cap, {
                        size: 0,
                        storage: nextState.storage
                    });

                    this.state = nextState;
                }
            }


  Object.assign(domain, { THEMES, VISUAL, ArrayListState, SnapshotRecorder, ArrayListModel });
})(globalThis);
