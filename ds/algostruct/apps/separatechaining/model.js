(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechaining = domains.separatechaining || {});
  const LIGHT_THEME = AlgoStruct.core.CORE_THEMES.light;
  const DARK_THEME = AlgoStruct.core.CORE_THEMES.dark;
  let COLORS = LIGHT_THEME;

  const hashCommon = AlgoStruct.families.hash;
  const { isPrime, nextPrime } = hashCommon;

            class Node {
                static nextId = 0;
                constructor(key, next = null) {
                    this.key = key;
                    this.next = next;
                    this.id = Node.nextId++;
                }
            }

            class SeparateChainingHashTable {
                constructor(capacity = 5, maxLoadFactor = 2.0) {
                    this.capacity = capacity;
                    this.table = new Array(capacity).fill(null);
                    this.size = 0;
                    this.maxLoadFactor = maxLoadFactor;
                    this.history = [];
                }

                cloneTable(table) {
                    const newTable = new Array(table.length).fill(null);
                    for (let i = 0; i < table.length; i++) {
                        if (table[i]) {
                            let curr = table[i];
                            const newHead = new Node(curr.key);
                            newHead.id = curr.id;
                            let newCurr = newHead;
                            curr = curr.next;
                            while (curr) {
                                newCurr.next = new Node(curr.key);
                                newCurr.next.id = curr.id;
                                newCurr = newCurr.next;
                                curr = curr.next;
                            }
                            newTable[i] = newHead;
                        }
                    }
                    return newTable;
                }

                serializeTable(table) {
                    return table.map(head => {
                        const list = [];
                        let curr = head;
                        while (curr) {
                            list.push({ key: curr.key, id: curr.id });
                            curr = curr.next;
                        }
                        return list;
                    });
                }

                saveToHistory() {
                    this.history.push({
                        table: this.cloneTable(this.table),
                        size: this.size,
                        capacity: this.capacity,
                        maxLoadFactor: this.maxLoadFactor
                    });
                    if (this.history.length > 25) this.history.shift();
                }

                discardLastHistory() {
                    if (this.history.length > 0) this.history.pop();
                }

                restoreFromHistory() {
                    if (this.history.length === 0) return null;
                    const state = this.history.pop();
                    this.table = state.table;
                    this.size = state.size;
                    this.capacity = state.capacity;
                    this.maxLoadFactor = state.maxLoadFactor;
                    return this;
                }

                loadFactor() {
                    return this.size / this.capacity;
                }

                hashDetails(key, cap = this.capacity) {
                    return hashCommon.hashDetails(key, cap, { verboseMask: true });
                }

                hash(key) {
                    return this.hashDetails(key).idx;
                }

                getMaxDepth() {
                    let max = 0;
                    for (const head of this.table) {
                        let d = 0, curr = head;
                        while (curr) { d++; curr = curr.next; }
                        if (d > max) max = d;
                    }
                    return max;
                }

                getSnapshotData() {
                    return {
                        table: this.serializeTable(this.table),
                        size: this.size,
                        capacity: this.capacity,
                        maxLoadFactor: this.maxLoadFactor,
                        maxDepth: this.getMaxDepth()
                    };
                }

                performSearchLogic(key, recordSnapshot) {
                    const hInfo = this.hashDetails(key);
                    const idx = hInfo.idx;
                    const hashCalc = {
                        key,
                        hash: idx,
                        rawHash: hInfo.rawHash,
                        masked: hInfo.masked,
                        cap: hInfo.cap,
                        kind: hInfo.kind
                    };

                    recordSnapshot(this.getSnapshotData(), {
                        text: `Finder: hash(${key}) -> ${hInfo.desc}`,
                        hashCalc,
                        targetIndex: idx
                    });

                    if (this.table[idx] === null) {
                        recordSnapshot(this.getSnapshotData(), {
                            text: `Bucket ${idx} is empty (Miss).`,
                            hashCalc,
                            targetIndex: idx,
                            missIndex: idx,
                            pause: true
                        });
                        return { found: false, depth: 0, idx, hashCalc };
                    }

                    let curr = this.table[idx];
                    let depth = 0;

                    while (curr) {
                        if (curr.key === key) {
                            recordSnapshot(this.getSnapshotData(), {
                                text: `Found '${key}' at bucket ${idx}, depth ${depth} (Hit).`,
                                hashCalc,
                                targetIndex: idx,
                                highlightNode: { col: idx, depth, type: 'HIT' },
                                pause: true
                            });
                            return { found: true, depth, idx, hashCalc };
                        }

                        recordSnapshot(this.getSnapshotData(), {
                            text: `Comparing '${key}' with '${curr.key}'...`,
                            hashCalc,
                            targetIndex: idx,
                            highlightNode: { col: idx, depth, type: 'EXAMINE' }
                        });

                        if (!curr.next) {
                            recordSnapshot(this.getSnapshotData(), {
                                text: `End of chain. Key '${key}' not found (Miss).`,
                                hashCalc,
                                targetIndex: idx,
                                highlightNode: { col: idx, depth, type: 'MISS_PTR' },
                                pause: true
                            });
                            return { found: false, depth, idx, hashCalc };
                        }

                        curr = curr.next;
                        depth++;
                    }
                    return { found: false, depth, idx, hashCalc };
                }

                insert(key, recordSnapshot, recordHistory = true) {
                    if (recordHistory) this.saveToHistory();

                    // Matches Java SeparateChainingHashTable.insert:
                    // 1) Check loadFactor() > maxLoadFactor BEFORE Finder
                    let rehashed = false;
                    if (this.loadFactor() > this.maxLoadFactor) {
                        this.rehash(recordSnapshot);
                        rehashed = true;
                    }

                    // 2) Run Finder
                    const result = this.performSearchLogic(key, recordSnapshot);

                    // 3) If found: finder.current.key = key (highlight updated node!)
                    if (result.found) {
                        let curr = this.table[result.idx];
                        let d = 0;
                        while (curr && d < result.depth) {
                            curr = curr.next;
                            d++;
                        }
                        if (curr) curr.key = key;

                        recordSnapshot(this.getSnapshotData(), {
                            text: `Key '${key}' found at bucket ${result.idx}: updating finder.current.key = '${key}' (size stays ${this.size}).`,
                            hashCalc: result.hashCalc,
                            targetIndex: result.idx,
                            highlightNode: { col: result.idx, depth: result.depth, type: 'UPDATE' },
                            pause: true
                        });

                        if (recordHistory && !rehashed) this.discardLastHistory();
                        this.cleanUp(recordSnapshot, `Updated '${key}'. Ready.`);
                        return true;
                    }

                    // 4) Not found: insert new node at head of chain
                    const idx = result.idx;
                    const newNode = new Node(key, this.table[idx]);
                    this.table[idx] = newNode;
                    this.size++;

                    recordSnapshot(this.getSnapshotData(), {
                        text: `Inserting '${key}' at head of bucket ${idx}...`,
                        hashCalc: result.hashCalc,
                        targetIndex: idx,
                        animation: 'slideDown',
                        animationCol: idx,
                        highlightNode: { col: idx, depth: 0, type: 'HIT' },
                        pause: true
                    });

                    this.cleanUp(recordSnapshot, `Inserted '${key}'. Ready.`);
                    return true;
                }

                search(key, recordSnapshot) {
                    const res = this.performSearchLogic(key, recordSnapshot);
                    this.cleanUp(recordSnapshot, res.found ? `Found '${key}' at bucket ${res.idx}. Ready.` : `'${key}' not found.`);
                    return res.found;
                }

                delete(key, recordSnapshot, recordHistory = true) {
                    if (recordHistory) this.saveToHistory();

                    const result = this.performSearchLogic(key, recordSnapshot);
                    if (!result.found) {
                        if (recordHistory) this.discardLastHistory();
                        this.cleanUp(recordSnapshot, `'${key}' not found.`);
                        return false;
                    }

                    const idx = result.idx;
                    const oldData = this.getSnapshotData();

                    recordSnapshot(oldData, {
                        text: `Removing '${key}' from bucket ${idx}. Sliding chain up...`,
                        hashCalc: result.hashCalc,
                        targetIndex: idx,
                        animation: 'slideUp',
                        animationCol: idx,
                        animationDepth: result.depth
                    });

                    let curr = this.table[idx], prev = null;
                    while (curr && curr.key !== key) {
                        prev = curr;
                        curr = curr.next;
                    }
                    if (prev) prev.next = curr.next;
                    else this.table[idx] = curr.next;
                    this.size--;

                    recordSnapshot(this.getSnapshotData(), {
                        text: `Deleted '${key}'.`,
                        hashCalc: result.hashCalc,
                        pause: true
                    });

                    this.cleanUp(recordSnapshot, `Deleted '${key}'. Ready.`);
                    return true;
                }

                rehash(recordSnapshot) {
                    const oldCapacity = this.capacity;
                    const oldTableRef = this.cloneTable(this.table);
                    const oldSerialized = this.serializeTable(oldTableRef);

                    this.capacity = nextPrime(this.capacity * 2);
                    this.table = new Array(this.capacity).fill(null);

                    recordSnapshot(this.getSnapshotData(), {
                        text: `loadFactor (${(this.size / oldCapacity).toFixed(2)}) > ${this.maxLoadFactor}. Rehashing ${oldCapacity} -> ${this.capacity}...`,
                        rehashMode: true,
                        phase: 'SETUP',
                        oldTable: oldSerialized,
                        oldCapacity,
                        processedIds: [],
                        pause: true
                    });

                    const allNodes = [];
                    for (let i = 0; i < oldTableRef.length; i++) {
                        let curr = oldTableRef[i], depth = 0;
                        while (curr) {
                            allNodes.push({ key: curr.key, id: curr.id, oldIdx: i, oldDepth: depth });
                            curr = curr.next;
                            depth++;
                        }
                    }

                    const processedIds = [];
                    for (const nodeInfo of allNodes) {
                        const hInfo = this.hashDetails(nodeInfo.key);
                        const newIdx = hInfo.idx;
                        const newNode = new Node(nodeInfo.key, this.table[newIdx]);
                        newNode.id = nodeInfo.id;
                        this.table[newIdx] = newNode;

                        recordSnapshot(this.getSnapshotData(), {
                            text: `Rehashing '${nodeInfo.key}': bucket ${nodeInfo.oldIdx} -> ${newIdx} (${hInfo.desc})`,
                            rehashMode: true,
                            phase: 'FLYING',
                            oldTable: oldSerialized,
                            oldCapacity,
                            processedIds: [...processedIds],
                            flyingNode: {
                                key: nodeInfo.key,
                                id: nodeInfo.id,
                                fromIdx: nodeInfo.oldIdx,
                                fromDepth: nodeInfo.oldDepth,
                                toIdx: newIdx
                            }
                        });

                        processedIds.push(nodeInfo.id);
                    }

                    recordSnapshot(this.getSnapshotData(), {
                        text: `Rehashing complete. New capacity: ${this.capacity}.`,
                        isCleanup: true,
                        pause: true
                    });
                }

                cleanUp(recordSnapshot, text = 'Ready.') {
                    recordSnapshot(this.getSnapshotData(), { text, isCleanup: true });
                }

                iterate(recordSnapshot) {
                    const visited = [];
                    const findNextBucket = startCol => {
                        for (let b = startCol; b < this.capacity; b++) {
                            if (this.table[b] !== null) return b;
                        }
                        return -1;
                    };

                    const firstCol = findNextBucket(0);
                    let lastCol = firstCol !== -1 ? firstCol : Math.floor((this.capacity - 1) / 2);

                    if (firstCol === -1) {
                        recordSnapshot(this.getSnapshotData(), {
                            text: 'Iterator created: table is empty, current = null (hasNext() -> false).',
                            iterator: { current: null, anchorCol: lastCol, visited: [] },
                            pause: true
                        });
                    } else {
                        const firstNode = this.table[firstCol];
                        recordSnapshot(this.getSnapshotData(), {
                            text: firstCol > 0
                                ? `Iterator created: skipped empty bucket(s) 0..${firstCol - 1}, current -> '${firstNode.key}' (bucket ${firstCol}).`
                                : `Iterator created: current -> '${firstNode.key}' (bucket 0).`,
                            targetIndex: firstCol,
                            highlightNode: { col: firstCol, depth: 0, type: 'EXAMINE' },
                            iterator: {
                                current: { col: firstCol, depth: 0, key: firstNode.key, id: firstNode.id },
                                anchorCol: firstCol,
                                visited: []
                            },
                            pause: true
                        });

                        let col = firstCol;
                        while (col !== -1) {
                            let curr = this.table[col];
                            let depth = 0;
                            lastCol = col;

                            while (curr) {
                                visited.push(curr.key);
                                recordSnapshot(this.getSnapshotData(), {
                                    text: `next() yields '${curr.key}' (bucket ${col}, depth ${depth}).`,
                                   // highlightNode: { col, depth, type: 'HIT' },
                                    iterator: {
                                        current: { col, depth, key: curr.key, id: curr.id },
                                        anchorCol: col,
                                        visited: [...visited],
                                        flashYieldNode: true
                                    },
                                    pause: true
                                });

                                if (curr.next) {
                                    recordSnapshot(this.getSnapshotData(), {
                                        text: `Advancing current to current.next ('${curr.next.key}').`,
                                     //   highlightNode: { col, depth, type: 'HIT' },
                                        iterator: {
                                            current: { col, depth, key: curr.key, id: curr.id },
                                            anchorCol: col,
                                            visited: [...visited],
                                            flashCurrent: true
                                        }
                                    });

                                    const nxt = curr.next;
                                    depth++;
                                    curr = nxt;
                                    recordSnapshot(this.getSnapshotData(), {
                                        text: `current -> '${curr.key}' (bucket ${col}, depth ${depth}). hasNext() -> true.`,
                                        highlightNode: { col, depth, type: 'EXAMINE' },
                                        iterator: {
                                            current: { col, depth, key: curr.key, id: curr.id },
                                            anchorCol: col,
                                            visited: [...visited]
                                        }
                                    });
                                } else {
                                    const nextCol = findNextBucket(col + 1);
                                    recordSnapshot(this.getSnapshotData(), {
                                        text: `End of chain in bucket ${col} (current.next is null). Scanning remaining buckets...`,
                                        highlightNode: { col, depth, type: 'MISS_PTR' },
                                        iterator: {
                                            current: { col, depth, key: curr.key, id: curr.id },
                                            anchorCol: col,
                                            visited: [...visited],
                                            flashCurrent: true
                                        }
                                    });

                                    const scanEnd = nextCol === -1 ? this.capacity : nextCol;
                                    for (let b = col + 1; b < scanEnd; b++) {
                                        recordSnapshot(this.getSnapshotData(), {
                                            text: `Bucket ${b} is empty — skipping.`,
                                            targetIndex: b,
                                            missIndex: b,
                                            iterator: {
                                                current: { col, depth, key: curr.key, id: curr.id },
                                                anchorCol: col,
                                                visited: [...visited]
                                            }
                                        });
                                    }

                                    if (nextCol !== -1) {
                                        const nextHead = this.table[nextCol];
                                        recordSnapshot(this.getSnapshotData(), {
                                            text: `Found non-empty bucket ${nextCol}: current -> '${nextHead.key}' (hasNext() -> true).`,
                                            targetIndex: nextCol,
                                            highlightNode: { col: nextCol, depth: 0, type: 'EXAMINE' },
                                            iterator: {
                                                current: { col: nextCol, depth: 0, key: nextHead.key, id: nextHead.id },
                                                anchorCol: nextCol,
                                                visited: [...visited]
                                            }
                                        });
                                    } else {
                                        recordSnapshot(this.getSnapshotData(), {
                                            text: `No more non-empty buckets: current = null (hasNext() -> false). Yielded: [${visited.join(', ')}].`,
                                            iterator: {
                                                current: null,
                                                anchorCol: col,
                                                visited: [...visited]
                                            },
                                            pause: true
                                        });
                                    }

                                    curr = null;
                                    col = nextCol;
                                }
                            }
                        }
                    }

                    recordSnapshot(this.getSnapshotData(), {
                        text: 'Iteration complete. Garbage-collecting iterator.',
                        iterator: {
                            current: null,
                            anchorCol: lastCol,
                            visited: [...visited],
                            cross: true
                        },
                        pause: true
                    });

                    this.cleanUp(
                        recordSnapshot,
                        visited.length
                            ? `Iterated ${visited.length} key(s): [${visited.join(', ')}]. Ready.`
                            : 'Iterated 0 keys (empty table). Ready.'
                    );
                    return visited;
                }

                clear() {
                    this.table = new Array(this.capacity).fill(null);
                    this.size = 0;
                }
            }


  Object.assign(domain, { LIGHT_THEME, DARK_THEME, Node, SeparateChainingHashTable, isPrime, nextPrime });
})(globalThis);
