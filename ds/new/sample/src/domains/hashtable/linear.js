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

            class LinearProbingHashTable {
                // Default initial capacity synchronized to 11
                constructor(capacity = 11, maxLoadFactor = 0.5) {
                    this.capacity = capacity;
                    this.table = new Array(capacity).fill(null);
                    this.size = 0;
                    this.maxLoadFactor = maxLoadFactor;
                    this.history = [];
                    this.probePath = [];
                }

                saveToHistory() {
                    this.history.push({
                        table: [...this.table],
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

                advance(index) {
                    return (index + 1) % this.capacity;
                }

                hashDetails(key, cap = this.capacity) {
                    if (/^-?\d+$/.test(key)) {
                        const n = parseInt(key, 10) | 0;
                        const idx = (n & 0x7fffffff) % cap;
                        return { idx, desc: `${n} mod ${cap} = ${idx}` };
                    }
                    if (key.length === 1) {
                        const code = key.charCodeAt(0);
                        const idx = (code & 0x7fffffff) % cap;
                        return { idx, desc: `ASCII('${key}')=${code} mod ${cap} = ${idx}` };
                    }
                    let h = 0;
                    for (let i = 0; i < key.length; i++) {
                        h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
                    }
                    const idx = (h & 0x7fffffff) % cap;
                    return { idx, desc: `hashCode("${key}")=${h} mod ${cap} = ${idx}` };
                }

                hash(key) {
                    return this.hashDetails(key).idx;
                }

                probeDistance(hashValue, index, capacity = this.capacity) {
                    const dist = (index - hashValue) % capacity;
                    return dist < 0 ? dist + capacity : dist;
                }

                getMaxCluster(table = this.table, size = this.size, capacity = this.capacity) {
                    if (size === 0) return 0;
                    if (size === capacity) return capacity;
                    const firstNull = table.indexOf(null);
                    if (firstNull === -1) return capacity;
                    let maxRun = 0, run = 0;
                    for (let offset = 1; offset <= capacity; offset++) {
                        const idx = (firstNull + offset) % capacity;
                        if (table[idx] !== null) {
                            run++;
                            if (run > maxRun) maxRun = run;
                        } else {
                            run = 0;
                        }
                    }
                    return maxRun;
                }

                getSnapshotData() {
                    return {
                        table: [...this.table],
                        size: this.size,
                        capacity: this.capacity,
                        maxLoadFactor: this.maxLoadFactor
                    };
                }

                resetProbePath() { this.probePath = []; }

                clear() {
                    this.table = new Array(this.capacity).fill(null);
                    this.size = 0;
                    this.probePath = [];
                }

                insert(key, recordSnapshot, recordHistory = true) {
                    if (recordHistory) this.saveToHistory();

                    let rehashed = false;
                    if (this.loadFactor() > this.maxLoadFactor) {
                        this.rehash(recordSnapshot);
                        rehashed = true;
                    }

                    this.resetProbePath();
                    const { idx: initialIdx, desc } = this.hashDetails(key);
                    let idx = initialIdx;
                    let steps = 0;

                    recordSnapshot(this.getSnapshotData(), {
                        text: `Hash: ${desc}`,
                        hashCalc: { key, hash: initialIdx },
                        probeArrows: [],
                        startProbeIdx: initialIdx
                    });

                    while (this.table[idx] !== null) {
                        if (this.table[idx] === key) {
                            this.table[idx] = key;
                            recordSnapshot(this.getSnapshotData(), {
                                text: `Key '${key}' found at ${idx}: updating keys[${idx}] = '${key}' (size stays ${this.size}).`,
                                highlightIdx: idx,
                                update: true,
                                hashCalc: { key, hash: initialIdx },
                                probeArrows: [...this.probePath],
                                startProbeIdx: initialIdx,
                                pause: true
                            });
                            if (recordHistory && !rehashed) this.discardLastHistory();
                            this.cleanUp(recordSnapshot, `Updated '${key}'. Ready.`);
                            return true;
                        }

                        recordSnapshot(this.getSnapshotData(), {
                            text: `Collision at ${idx} ('${this.table[idx]}'). Probing next...`,
                            highlightIdx: idx,
                            probeCheck: true,
                            hashCalc: { key, hash: initialIdx },
                            probeArrows: [...this.probePath],
                            startProbeIdx: initialIdx
                        });

                        const nextIdx = this.advance(idx);
                        this.probePath.push({ from: idx, to: nextIdx });
                        idx = nextIdx;
                        steps++;
                        if (steps >= this.capacity) {
                            this.rehash(recordSnapshot);
                            return this.insert(key, recordSnapshot, false);
                        }
                    }

                    this.table[idx] = key;
                    this.size++;

                    recordSnapshot(this.getSnapshotData(), {
                        text: `Inserted '${key}' at index ${idx}.`,
                        highlightIdx: idx,
                        hit: true,
                        hashCalc: { key, hash: initialIdx },
                        probeArrows: [...this.probePath],
                        startProbeIdx: initialIdx,
                        pause: true
                    });

                    this.cleanUp(recordSnapshot, `Inserted '${key}'. Ready.`);
                    return true;
                }

                rehash(recordSnapshot) {
                    const oldTable = [...this.table];
                    const oldCapacity = this.capacity;
                    this.capacity = nextPrime(this.capacity * 2);
                    this.table = new Array(this.capacity).fill(null);

                    recordSnapshot(this.getSnapshotData(), {
                        text: `loadFactor (${(this.size / oldCapacity).toFixed(2)}) > ${this.maxLoadFactor}. Rehashing ${oldCapacity} -> ${this.capacity}...`,
                        rehashMode: true,
                        phase: 'SETUP',
                        oldTable,
                        oldCapacity,
                        processedIndices: [],
                        pause: true
                    });

                    const processedIndices = [];
                    for (let i = 0; i < oldCapacity; i++) {
                        if (oldTable[i] !== null) {
                            const key = oldTable[i];
                            let newIdx = this.hash(key);
                            while (this.table[newIdx] !== null) {
                                newIdx = this.advance(newIdx);
                            }
                            this.table[newIdx] = key;

                            recordSnapshot(this.getSnapshotData(), {
                                text: `Rehashing '${key}': ${i} -> ${newIdx}`,
                                rehashMode: true,
                                phase: 'FLYING',
                                oldTable,
                                oldCapacity,
                                processedIndices: [...processedIndices],
                                flyingNode: { key, fromIdx: i, toIdx: newIdx }
                            });
                            processedIndices.push(i);
                        }
                    }

                    this.resetProbePath();
                    recordSnapshot(this.getSnapshotData(), {
                        text: `Rehashing complete. New capacity: ${this.capacity}.`,
                        isCleanup: true,
                        pause: true
                    });
                }

                search(key, recordSnapshot) {
                    this.resetProbePath();
                    const { idx: initialIdx, desc } = this.hashDetails(key);
                    let idx = initialIdx;
                    let steps = 0;

                    recordSnapshot(this.getSnapshotData(), {
                        text: `Searching '${key}'. Hash: ${desc}`,
                        hashCalc: { key, hash: initialIdx },
                        probeArrows: [],
                        startProbeIdx: initialIdx
                    });

                    while (this.table[idx] !== null) {
                        if (this.table[idx] === key) {
                            recordSnapshot(this.getSnapshotData(), {
                                text: `Found '${key}' at index ${idx} (probe dist = ${this.probeDistance(initialIdx, idx)}).`,
                                highlightIdx: idx,
                                hit: true,
                                hashCalc: { key, hash: initialIdx },
                                probeArrows: [...this.probePath],
                                startProbeIdx: initialIdx,
                                pause: true
                            });
                            this.cleanUp(recordSnapshot, `Found '${key}' at index ${idx}. Ready.`);
                            return true;
                        }
                        recordSnapshot(this.getSnapshotData(), {
                            text: `Probing index ${idx} ('${this.table[idx]}')...`,
                            highlightIdx: idx,
                            probeCheck: true,
                            hashCalc: { key, hash: initialIdx },
                            probeArrows: [...this.probePath],
                            startProbeIdx: initialIdx
                        });

                        const nextIdx = this.advance(idx);
                        this.probePath.push({ from: idx, to: nextIdx });
                        idx = nextIdx;
                        steps++;
                        if (steps >= this.capacity) break;
                    }

                    recordSnapshot(this.getSnapshotData(), {
                        text: `Index ${idx} is null. Key '${key}' NOT found (Miss).`,
                        highlightIdx: idx,
                        miss: true,
                        hashCalc: { key, hash: initialIdx },
                        probeArrows: [...this.probePath],
                        startProbeIdx: initialIdx,
                        pause: true
                    });
                    this.cleanUp(recordSnapshot, `'${key}' not found.`);
                    return false;
                }

                delete(key, recordSnapshot, mode = 'rehashCluster', recordHistory = true) {
                    if (recordHistory) this.saveToHistory();
                    this.resetProbePath();

                    const { idx: initialIdx, desc } = this.hashDetails(key);
                    let idx = initialIdx;
                    let steps = 0;
                    let foundIndex = -1;

                    recordSnapshot(this.getSnapshotData(), {
                        text: `Searching '${key}' to delete. Hash: ${desc}`,
                        hashCalc: { key, hash: initialIdx },
                        probeArrows: [],
                        startProbeIdx: initialIdx
                    });

                    while (this.table[idx] !== null) {
                        if (this.table[idx] === key) {
                            foundIndex = idx;
                            break;
                        }
                        recordSnapshot(this.getSnapshotData(), {
                            text: `Checking index ${idx} ('${this.table[idx]}')...`,
                            highlightIdx: idx,
                            probeCheck: true,
                            hashCalc: { key, hash: initialIdx },
                            probeArrows: [...this.probePath],
                            startProbeIdx: initialIdx
                        });
                        const nextIdx = this.advance(idx);
                        this.probePath.push({ from: idx, to: nextIdx });
                        idx = nextIdx;
                        steps++;
                        if (steps >= this.capacity) break;
                    }

                    if (foundIndex === -1) {
                        recordSnapshot(this.getSnapshotData(), {
                            text: `Index ${idx} is null. Key '${key}' not found.`,
                            highlightIdx: idx,
                            miss: true,
                            hashCalc: { key, hash: initialIdx },
                            probeArrows: [...this.probePath],
                            startProbeIdx: initialIdx,
                            pause: true
                        });
                        if (recordHistory) this.discardLastHistory();
                        this.cleanUp(recordSnapshot, `'${key}' not found.`);
                        return false;
                    }

                    recordSnapshot(this.getSnapshotData(), {
                        text: `Found '${key}' at index ${foundIndex}. Removing...`,
                        highlightIdx: foundIndex,
                        hit: true,
                        hashCalc: { key, hash: initialIdx },
                        probeArrows: [...this.probePath],
                        startProbeIdx: initialIdx,
                        pause: true
                    });

                    this.resetProbePath();

                    if (mode === 'backward') {
                        // Backward Shifting with animated flying arc for moved keys
                        this.size--;
                        let emptyIndex = foundIndex;

                        while (true) {
                            this.table[emptyIndex] = null;
                            recordSnapshot(this.getSnapshotData(), {
                                text: `Hole at index ${emptyIndex}. Scanning cluster for keys to shift back...`,
                                holeIdx: emptyIndex,
                                pause: true
                            });

                            let currentIndex = emptyIndex;
                            let keyToShift = null;
                            let keyToShiftHash = 0;
                            let clusterEnded = false;

                            while (true) {
                                currentIndex = this.advance(currentIndex);
                                keyToShift = this.table[currentIndex];

                                if (keyToShift === null) {
                                    recordSnapshot(this.getSnapshotData(), {
                                        text: `Reached empty cell at ${currentIndex}. Cluster repair complete.`,
                                        holeIdx: emptyIndex,
                                        highlightIdx: currentIndex,
                                        miss: true,
                                        pause: true
                                    });
                                    clusterEnded = true;
                                    break;
                                }

                                keyToShiftHash = this.hash(keyToShift);
                                const dEmpty = this.probeDistance(keyToShiftHash, emptyIndex);
                                const dCurr = this.probeDistance(keyToShiftHash, currentIndex);

                                if (dEmpty >= dCurr) {
                                    recordSnapshot(this.getSnapshotData(), {
                                        text: `'${keyToShift}' (hash=${keyToShiftHash}): dist(hole ${emptyIndex})=${dEmpty} >= dist(cur ${currentIndex})=${dCurr} -> safe, skip.`,
                                        holeIdx: emptyIndex,
                                        highlightIdx: currentIndex,
                                        probeCheck: true,
                                        hashCalc: { key: keyToShift, hash: keyToShiftHash }
                                    });
                                } else {
                                    recordSnapshot(this.getSnapshotData(), {
                                        text: `'${keyToShift}' (hash=${keyToShiftHash}): dist(hole ${emptyIndex})=${dEmpty} < dist(cur ${currentIndex})=${dCurr} -> must shift back!`,
                                        holeIdx: emptyIndex,
                                        highlightIdx: currentIndex,
                                        probeCheck: true,
                                        hashCalc: { key: keyToShift, hash: keyToShiftHash },
                                        shiftArrow: { from: currentIndex, to: emptyIndex },
                                        pause: true
                                    });
                                    break;
                                }
                            }

                            if (clusterEnded) break;

                            this.table[emptyIndex] = keyToShift;
                            this.table[currentIndex] = null;

                            // Step 1: Animate flying arc from currentIndex -> emptyIndex
                            recordSnapshot(this.getSnapshotData(), {
                                text: `Shifting '${keyToShift}' from ${currentIndex} back to ${emptyIndex}...`,
                                holeIdx: emptyIndex,
                                hashCalc: { key: keyToShift, hash: keyToShiftHash },
                                shiftArrow: { from: currentIndex, to: emptyIndex },
                                flyingMove: { key: keyToShift, fromIdx: currentIndex, toIdx: emptyIndex }
                            });

                            // Step 2: Landed in emptyIndex; currentIndex becomes the new hole
                            recordSnapshot(this.getSnapshotData(), {
                                text: `Shifted '${keyToShift}' from ${currentIndex} back to ${emptyIndex}.`,
                                highlightIdx: emptyIndex,
                                hit: true,
                                holeIdx: currentIndex,
                                hashCalc: { key: keyToShift, hash: keyToShiftHash },
                                pause: true
                            });

                            emptyIndex = currentIndex;
                        }
                    } else {
                        // Rehash Cluster with animated flying arc when relocating keys
                        this.table[foundIndex] = null;
                        this.size--;
                        let cur = this.advance(foundIndex);

                        while (this.table[cur] !== null) {
                            const keyToRelocate = this.table[cur];
                            this.table[cur] = null;
                            const h = this.hash(keyToRelocate);

                            recordSnapshot(this.getSnapshotData(), {
                                text: `Re-inserting '${keyToRelocate}' (was at ${cur}). Hash = ${h}.`,
                                holeIdx: cur,
                                hashCalc: { key: keyToRelocate, hash: h },
                                startProbeIdx: h
                            });

                            let dest = h;
                            const path = [];
                            while (this.table[dest] !== null) {
                                const next = this.advance(dest);
                                path.push({ from: dest, to: next });
                                dest = next;
                            }
                            this.table[dest] = keyToRelocate;

                            // Step 1: Animate flying arc from cur -> dest
                            recordSnapshot(this.getSnapshotData(), {
                                text: `Moving '${keyToRelocate}' from ${cur} to ${dest}...`,
                                holeIdx: cur,
                                hashCalc: { key: keyToRelocate, hash: h },
                                probeArrows: path,
                                startProbeIdx: h,
                                flyingMove: { key: keyToRelocate, fromIdx: cur, toIdx: dest }
                            });

                            // Step 2: Landed at dest
                            recordSnapshot(this.getSnapshotData(), {
                                text: `Relocated '${keyToRelocate}' to ${dest}.`,
                                highlightIdx: dest,
                                hit: true,
                                hashCalc: { key: keyToRelocate, hash: h },
                                probeArrows: path,
                                startProbeIdx: h,
                                pause: true
                            });

                            cur = this.advance(cur);
                        }
                    }

                    this.cleanUp(recordSnapshot, `Deleted '${key}'. Ready.`);
                    return true;
                }

                cleanUp(recordSnapshot, text = 'Ready.') {
                    recordSnapshot(this.getSnapshotData(), { text, probeArrows: [], isCleanup: true });
                }
            }


export { LinearProbingHashTable };
