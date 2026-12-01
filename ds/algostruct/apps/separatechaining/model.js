(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechaining = domains.separatechaining || {});
            const LIGHT_THEME = {
                STRUCT_KEYS_BG: '#91F4F4',
                STRUCT_STATS_BG: '#B0F9B0',
                CELL_BG: '#91F4F4',
                CELL_STROKE: '#FFFFFF',
                DATA_BG: '#B0F9B0',
                TEXT_RED: '#E60000',
                TEXT_MAIN: '#1F2328',
                TEXT_MUTED: '#6B7280',
                DOT: '#1668BD',
                ARROW_REF: '#1668BD',
                ARROW_PROBE: '#7F00FF',
                EXAMINE_BG: '#CC99FF',
                MISS_BG: '#D32F2F',
                HIT_BG: '#00E676',
                UPDATE_BG: '#FFCA28',
                UPDATE_STROKE: '#EF6C00',
                HASH_BOX_BG: '#CC99FF',
                FLY_BG: '#FFD700',
                HOVER_RING: '#1976D2'
            };

            const DARK_THEME = {
                ...LIGHT_THEME,
                STRUCT_KEYS_BG: '#0D4F5C',
                STRUCT_STATS_BG: '#245832',
                CELL_BG: '#184e5e',
                CELL_STROKE: '#000000',
                DATA_BG: '#245832',
                TEXT_RED: '#FF8A80',
                TEXT_MAIN: '#E6EDF3',
                TEXT_MUTED: '#9DA7B3',
                DOT: '#58A6FF',
                ARROW_REF: '#58A6FF',
                ARROW_PROBE: '#CE93D8',
                EXAMINE_BG: '#7B1FA2',
                UPDATE_BG: '#FFB300',
                UPDATE_STROKE: '#FFE082',
                HASH_BOX_BG: '#6A1B9A',
                HOVER_RING: '#58A6FF'
            };

            let COLORS = LIGHT_THEME;

            function isPrime(num) {
                if (num <= 1) return false;
                if (num <= 3) return true;
                if (num % 2 === 0 || num % 3 === 0) return false;
                for (let i = 5; i * i <= num; i += 6) {
                    if (num % i === 0 || num % (i + 2) === 0) return false;
                }
                return true;
            }

            function nextPrime(num) {
                if (num <= 1) return 2;
                let p = num;
                while (!isPrime(++p));
                return p;
            }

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
                    if (/^-?\d+$/.test(key)) {
                        const n = parseInt(key, 10) | 0;
                        const masked = n & 0x7fffffff;
                        const idx = masked % cap;
                        const desc = n < 0
                            ? `${n} & 0x7fffffff = ${masked} mod ${cap} = ${idx}`
                            : `(${n} & 0x7fffffff) mod ${cap} = ${idx}`;
                        return { idx, rawHash: n, masked, cap, kind: 'int', desc };
                    }
                    if (key.length === 1) {
                        const code = key.charCodeAt(0);
                        const masked = code & 0x7fffffff;
                        const idx = masked % cap;
                        return {
                            idx,
                            rawHash: code,
                            masked,
                            cap,
                            kind: 'char',
                            desc: `ASCII('${key}')=${code} -> (${code} & 0x7fffffff) mod ${cap} = ${idx}`
                        };
                    }
                    let h = 0;
                    for (let i = 0; i < key.length; i++) {
                        h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
                    }
                    const masked = h & 0x7fffffff;
                    const idx = masked % cap;
                    const desc = h < 0
                        ? `hashCode("${key}")=${h} -> (${h} & 0x7fffffff)=${masked} mod ${cap} = ${idx}`
                        : `hashCode("${key}")=${h} -> (${h} & 0x7fffffff) mod ${cap} = ${idx}`;
                    return { idx, rawHash: h, masked, cap, kind: 'string', desc };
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

                clear() {
                    this.table = new Array(this.capacity).fill(null);
                    this.size = 0;
                }
            }


  Object.assign(domain, { LIGHT_THEME, DARK_THEME, Node, SeparateChainingHashTable, isPrime, nextPrime });
})(globalThis);
