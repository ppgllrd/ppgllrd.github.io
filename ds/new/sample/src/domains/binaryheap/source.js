            class HeapItem {
                constructor(val, id = HeapItem.nextId++) {
                    this.val = val;
                    this.id = id;
                    Object.freeze(this);
                }
            }
            HeapItem.nextId = 0;

            const EMPTY_HEAP = Object.freeze([]);

            const HeapUtils = {
                parent(i) { return Math.floor((i - 1) / 2); },
                left(i) { return 2 * i + 1; },
                right(i) { return 2 * i + 2; },

                getCount(heap) {
                    return heap ? heap.length : 0;
                },

                getHeight(heap) {
                    if (!heap || heap.length === 0) return 0;
                    return Math.floor(Math.log2(heap.length)) + 1;
                },

                getMin(heap) {
                    return heap && heap.length > 0 ? heap[0].val : null;
                },

                getTraversals(heap) {
                    const array = [], inorder = [], preorder = [], postorder = [];
                    if (!heap || heap.length === 0) return { array, inorder, preorder, postorder };

                    for (let i = 0; i < heap.length; i++) array.push(heap[i].val);

                    const inFn = i => {
                        if (i >= heap.length) return;
                        inFn(2 * i + 1);
                        inorder.push(heap[i].val);
                        inFn(2 * i + 2);
                    };
                    const preFn = i => {
                        if (i >= heap.length) return;
                        preorder.push(heap[i].val);
                        preFn(2 * i + 1);
                        preFn(2 * i + 2);
                    };
                    const postFn = i => {
                        if (i >= heap.length) return;
                        postFn(2 * i + 1);
                        postFn(2 * i + 2);
                        postorder.push(heap[i].val);
                    };

                    inFn(0);
                    preFn(0);
                    postFn(0);
                    return { array, inorder, preorder, postorder };
                }
            };

            /**
             * Standardized snapshot contract:
             * { heap, highlights, activeEdges, heapifiedSet, activeSubtree, levelMap, arrows, text, pause }
             */
            class SnapshotRecorder {
                constructor(initialHeap = EMPTY_HEAP, initialText = null) {
                    this.snapshots = [{
                        heap: initialHeap,
                        highlights: new Map(),
                        activeEdges: [],
                        heapifiedSet: null,
                        activeSubtree: null,
                        levelMap: null,
                        arrows: [],
                        text: initialText,
                        pause: false
                    }];
                }

                emit(heap, options = {}) {
                    const rawH = options.highlights;
                    const highlights = rawH instanceof Map
                        ? new Map(rawH)
                        : new Map(Array.isArray(rawH) ? rawH : []);

                    this.snapshots.push({
                        heap: heap || EMPTY_HEAP,
                        highlights,
                        activeEdges: options.activeEdges ? options.activeEdges.map(e => [...e]) : [],
                        heapifiedSet: options.heapifiedSet ? new Set(options.heapifiedSet) : null,
                        activeSubtree: options.activeSubtree ? new Set(options.activeSubtree) : null,
                        levelMap: options.levelMap ? new Map(options.levelMap) : null,
                        arrows: options.arrows ? options.arrows.map(a => ({ ...a })) : [],
                        text: options.text ?? null,
                        pause: Boolean(options.pause)
                    });
                }
            }

            /* =================================================================
             * 3. BINARY MIN-HEAP ENGINE (STRATEGY)
             * ================================================================= */
            class MinHeap {
                constructor() {
                    this.heap = EMPTY_HEAP;
                    this.history = [];
                    this.maxHistory = 25;
                }

                pushHistory(prevHeap) {
                    if (prevHeap === this.heap) return false;
                    this.history.push(prevHeap);
                    if (this.history.length > this.maxHistory) this.history.shift();
                    return true;
                }

                restoreFromHistory() {
                    if (this.history.length === 0) return undefined;
                    this.heap = this.history.pop();
                    return this.heap;
                }

                clear() {
                    this.heap = EMPTY_HEAP;
                }

                minimum(recorder) {
                    if (this.heap.length === 0) {
                        recorder.emit(this.heap, { pause: true, text: 'Heap is empty.' });
                        return null;
                    }
                    const minVal = this.heap[0].val;
                    recorder.emit(this.heap, {
                        highlights: [[0, 'NEW']],
                        pause: true,
                        text: `Minimum element is ${minVal} (at index 0, O(1))`
                    });
                    recorder.emit(this.heap, { text: `Minimum: ${minVal}. Ready.` });
                    return minVal;
                }

                insert(val, recorder) {
                    const item = new HeapItem(val);
                    this.heap = Object.freeze([...this.heap, item]);
                    let curr = this.heap.length - 1;

                    recorder.emit(this.heap, {
                        highlights: [[curr, 'NEW']],
                        pause: true,
                        text: `Inserted ${val} at index ${curr}`
                    });

                    while (curr > 0) {
                        const p = HeapUtils.parent(curr);

                        recorder.emit(this.heap, {
                            highlights: [[curr, 'NEW'], [p, 'COMPARING']],
                            activeEdges: [[p, curr]],
                            pause: true,
                            text: `Comparing ${this.heap[curr].val} (idx ${curr}) with parent ${this.heap[p].val} (idx ${p})`
                        });

                        if (this.heap[curr].val < this.heap[p].val) {
                            const nextArr = [...this.heap];
                            [nextArr[curr], nextArr[p]] = [nextArr[p], nextArr[curr]];
                            this.heap = Object.freeze(nextArr);

                            recorder.emit(this.heap, {
                                highlights: [[p, 'NEW']],
                                activeEdges: [[p, curr]],
                                text: `Swapped: ${this.heap[p].val} < ${this.heap[curr].val}`
                            });
                            curr = p;
                        } else {
                            recorder.emit(this.heap, {
                                highlights: [[curr, 'SATISFIED'], [p, 'SATISFIED']],
                                activeEdges: [[p, curr]],
                                pause: true,
                                text: `Order Satisfied (${this.heap[p].val} <= ${this.heap[curr].val})`
                            });
                            break;
                        }
                    }

                    if (curr === 0) {
                        recorder.emit(this.heap, {
                            highlights: [[0, 'SATISFIED']],
                            pause: true,
                            text: 'Reached root (index 0).'
                        });
                    }

                    recorder.emit(this.heap, { text: `Inserted ${val}. Ready.` });
                }

                extractMin(recorder) {
                    if (this.heap.length === 0) {
                        recorder.emit(this.heap, { pause: true, text: 'Heap is empty.' });
                        return null;
                    }

                    const min = this.heap[0];
                    const lastIdx = this.heap.length - 1;
                    const last = this.heap[lastIdx];

                    recorder.emit(this.heap, {
                        highlights: [[0, 'DELETE']],
                        pause: true,
                        text: `Extracting Min: ${min.val} (at root index 0)`
                    });

                    if (this.heap.length === 1) {
                        this.heap = EMPTY_HEAP;
                        recorder.emit(this.heap, { text: `Deleted ${min.val}. Heap is now empty.` });
                        return min.val;
                    }

                    recorder.emit(this.heap, {
                        highlights: [[0, 'DELETE'], [lastIdx, 'NEW']],
                        arrows: [{ from: lastIdx, to: 0 }],
                        pause: true,
                        text: `Moving last element ${last.val} (idx ${lastIdx}) to root...`
                    });

                    const nextArr = this.heap.slice(0, -1);
                    nextArr[0] = last;
                    this.heap = Object.freeze(nextArr);

                    recorder.emit(this.heap, {
                        highlights: [[0, 'NEW']],
                        text: `Replaced root with ${last.val}`
                    });

                    this.heapifyDown(0, recorder);
                    recorder.emit(this.heap, { text: `Deleted Min (${min.val}). Ready.` });
                    return min.val;
                }

                buildHeap(values, recorder) {
                    this.heap = Object.freeze(values.map(v => new HeapItem(v)));
                    const heapifiedSet = new Set();

                    const getSubtreeSet = rootIdx => {
                        const set = new Set();
                        const collect = idx => {
                            if (idx >= this.heap.length) return;
                            set.add(idx);
                            collect(HeapUtils.left(idx));
                            collect(HeapUtils.right(idx));
                        };
                        collect(rootIdx);
                        return set;
                    };

                    recorder.emit(this.heap, {
                        pause: true,
                        text: 'Initial Unsorted Array (Floyd O(n))'
                    });

                    const startIdx = Math.floor(this.heap.length / 2) - 1;
                    for (let i = startIdx + 1; i < this.heap.length; i++) {
                        heapifiedSet.add(i);
                    }

                    if (heapifiedSet.size > 0) {
                        recorder.emit(this.heap, {
                            heapifiedSet,
                            pause: true,
                            text: `Leaves (indices ${startIdx + 1}..${this.heap.length - 1}) are trivial heaps`
                        });
                    }

                    for (let i = startIdx; i >= 0; i--) {
                        const activeSubtree = getSubtreeSet(i);

                        recorder.emit(this.heap, {
                            highlights: [[i, 'NEW']],
                            heapifiedSet,
                            activeSubtree,
                            pause: true,
                            text: `Heapifying down from index ${i} (${this.heap[i].val})`
                        });

                        this.heapifyDown(i, recorder, heapifiedSet, true, activeSubtree);

                        activeSubtree.forEach(idx => heapifiedSet.add(idx));

                        recorder.emit(this.heap, {
                            heapifiedSet,
                            activeSubtree,
                            pause: true,
                            text: `Subtree at index ${i} heapified`
                        });
                    }

                    recorder.emit(this.heap, {
                        heapifiedSet,
                        pause: true,
                        text: 'Build Heap complete!'
                    });
                    recorder.emit(this.heap, { text: 'Build Heap complete. Ready.' });
                }

                heapifyDown(index, recorder, persistentSet = null, isBuildHeap = false, activeSubtree = null) {
                    const size = this.heap.length;

                    while (true) {
                        const left = HeapUtils.left(index);
                        const right = HeapUtils.right(index);
                        let smallestChildIdx = -1;

                        if (left < size && right < size) {
                            recorder.emit(this.heap, {
                                highlights: [[left, 'SELECTED'], [right, 'SELECTED']],
                                activeEdges: [[index, left], [index, right]],
                                heapifiedSet: persistentSet,
                                activeSubtree,
                                pause: true,
                                text: `Comparing children: ${this.heap[left].val} (idx ${left}) vs ${this.heap[right].val} (idx ${right})`
                            });
                            smallestChildIdx = this.heap[left].val <= this.heap[right].val ? left : right;
                        } else if (left < size) {
                            smallestChildIdx = left;
                        } else {
                            recorder.emit(this.heap, {
                                highlights: [[index, 'SATISFIED']],
                                heapifiedSet: persistentSet,
                                activeSubtree,
                                pause: true,
                                text: `Reached leaf at index ${index}`
                            });
                            break;
                        }

                        recorder.emit(this.heap, {
                            highlights: [[index, 'NEW'], [smallestChildIdx, 'SELECTED']],
                            activeEdges: [[index, smallestChildIdx]],
                            heapifiedSet: persistentSet,
                            activeSubtree,
                            pause: true,
                            text: `Comparing Parent ${this.heap[index].val} (idx ${index}) vs Smallest Child ${this.heap[smallestChildIdx].val} (idx ${smallestChildIdx})`
                        });

                        if (this.heap[smallestChildIdx].val < this.heap[index].val) {
                            const nextArr = [...this.heap];
                            [nextArr[index], nextArr[smallestChildIdx]] = [nextArr[smallestChildIdx], nextArr[index]];
                            this.heap = Object.freeze(nextArr);

                            let oldIdxColor = 'DEFAULT';
                            if (isBuildHeap && persistentSet) {
                                persistentSet.add(index);
                                oldIdxColor = 'HEAPIFIED';
                            }

                            recorder.emit(this.heap, {
                                highlights: [[smallestChildIdx, 'NEW'], [index, oldIdxColor]],
                                activeEdges: [[index, smallestChildIdx]],
                                heapifiedSet: persistentSet,
                                activeSubtree,
                                pause: false,
                                text: `Swapped index ${index} and ${smallestChildIdx}`
                            });
                            index = smallestChildIdx;
                        } else {
                            recorder.emit(this.heap, {
                                highlights: [[index, 'SATISFIED'], [smallestChildIdx, 'SATISFIED']],
                                activeEdges: [[index, smallestChildIdx]],
                                heapifiedSet: persistentSet,
                                activeSubtree,
                                pause: true,
                                text: `Order Satisfied (${this.heap[index].val} <= ${this.heap[smallestChildIdx].val})`
                            });
                            break;
                        }
                    }
                }

                visualizeArrayMapping(recorder) {
                    if (this.heap.length === 0) {
                        recorder.emit(this.heap, { pause: true, text: 'Heap is empty.' });
                        return;
                    }

                    const levelMap = new Map();
                    const depth = Math.floor(Math.log2(this.heap.length));

                    recorder.emit(this.heap, { text: 'Starting Array Mapping visualization...' });

                    for (let level = 0; level <= depth; level++) {
                        const startIdx = Math.pow(2, level) - 1;
                        const endIdx = Math.min(Math.pow(2, level + 1) - 2, this.heap.length - 1);

                        for (let i = startIdx; i <= endIdx; i++) {
                            levelMap.set(i, level);
                        }

                        recorder.emit(this.heap, {
                            levelMap,
                            pause: true,
                            text: `Level ${level} -> Array indices [${startIdx} .. ${endIdx}]`
                        });
                    }

                    recorder.emit(this.heap, {
                        levelMap,
                        text: 'Mapping complete: tree levels correspond to contiguous array slices.'
                    });
                }
            }

export { HeapItem, EMPTY_HEAP, HeapUtils, SnapshotRecorder, MinHeap };
