(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpd = (domains.linearprobingdictionary = domains.linearprobingdictionary || {});

  const hashCommon = AlgoStruct.families.hash;
  const { isPrime, nextPrime } = hashCommon;

  function hashDetails(key, cap) {
    return hashCommon.hashDetails(key, cap, { verboseMask: false });
  }

  function probeDistance(hashValue, index, capacity) {
    const dist = (index - hashValue) % capacity;
    return dist < 0 ? dist + capacity : dist;
  }

  function getMaxCluster(table, size, capacity) {
    if (size === 0) return 0;
    if (size === capacity) return capacity;
    const firstNull = table.indexOf(null);
    if (firstNull === -1) return capacity;
    let maxRun = 0;
    let run = 0;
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

  function cloneEntry(entry) {
    return entry ? { id: entry.id, key: String(entry.key), value: String(entry.value) } : null;
  }

  function cloneTableState(state) {
    const rawTable = state?.table || [];
    let maxId = 0;
    const table = rawTable.map(e => {
      if (!e) return null;
      const cloned = cloneEntry(e);
      if (cloned.id > maxId) maxId = cloned.id;
      return cloned;
    });
    return {
      table,
      size: state?.size ?? table.filter(Boolean).length,
      capacity: state?.capacity ?? 11,
      maxLoadFactor: state?.maxLoadFactor ?? 0.5,
      nextId: Math.max(state?.nextId ?? 1, maxId + 1)
    };
  }

  function emptyLPDMeta(overrides = {}) {
    return {
      hashCalc: null,
      probeArrows: [],
      startProbeIdx: undefined,
      highlightIdx: undefined,
      holeIdx: undefined,
      hit: false,
      update: false,
      miss: false,
      probeCheck: false,
      lookupKind: null,
      shiftArrow: null,
      flyingMove: null,
      clusterAnim: null,
      rehashMode: false,
      phase: null,
      oldTable: null,
      oldCapacity: 0,
      processedIndices: [],
      flyingNode: null,
      iterator: null,
      isCleanup: false,
      ...overrides
    };
  }

  function emitLPDSnapshot(recorder, tableData, options = {}) {
    const { text = '', pause = 0, speed, speedScale, ...metaOverrides } = options;
    const isFlying = Boolean(
      (metaOverrides.rehashMode && metaOverrides.phase === 'FLYING') || metaOverrides.flyingMove
    );
    const meta = emptyLPDMeta({
      ...metaOverrides,
      probeArrows: metaOverrides.probeArrows ? metaOverrides.probeArrows.map(a => ({ ...a })) : [],
      processedIndices: metaOverrides.processedIndices ? [...metaOverrides.processedIndices] : [],
      oldTable: metaOverrides.oldTable ? metaOverrides.oldTable.map(cloneEntry) : null,
      flyingMove: metaOverrides.flyingMove ? { ...metaOverrides.flyingMove } : null,
      clusterAnim: metaOverrides.clusterAnim
        ? {
            ...metaOverrides.clusterAnim,
            entry: metaOverrides.clusterAnim.entry ? cloneEntry(metaOverrides.clusterAnim.entry) : null
          }
        : null,
      flyingNode: metaOverrides.flyingNode ? { ...metaOverrides.flyingNode } : null,
      shiftArrow: metaOverrides.shiftArrow ? { ...metaOverrides.shiftArrow } : null,
      hashCalc: metaOverrides.hashCalc ? { ...metaOverrides.hashCalc } : null,
      iterator: metaOverrides.iterator
        ? {
            ...metaOverrides.iterator,
            visited: metaOverrides.iterator.visited
              ? metaOverrides.iterator.visited.map(v => ({ ...v }))
              : [],
            activeEntry: metaOverrides.iterator.activeEntry
              ? { ...metaOverrides.iterator.activeEntry }
              : null
          }
        : null
    });

    recorder.emit(cloneTableState(tableData), {
      meta,
      text,
      pause: isFlying ? 0.08 : pause,
      speed: speed ?? speedScale ?? (isFlying ? 0.65 : 1)
    });
  }

  class LinearProbingHashDictionary {
    constructor(capacity = 11, maxLoadFactor = 0.5, initialData = null) {
      if (initialData) {
        const cloned = cloneTableState(initialData);
        this.capacity = cloned.capacity ?? capacity;
        this.table = cloned.table.length === this.capacity
          ? cloned.table
          : new Array(this.capacity).fill(null);
        this.size = cloned.size;
        this.maxLoadFactor = cloned.maxLoadFactor ?? maxLoadFactor;
        this.nextId = cloned.nextId;
      } else {
        this.capacity = capacity;
        this.table = new Array(capacity).fill(null);
        this.size = 0;
        this.maxLoadFactor = maxLoadFactor;
        this.nextId = 1;
      }
      this.probePath = [];
    }

    loadFactor() {
      return this.size / this.capacity;
    }

    advance(index) {
      return (index + 1) % this.capacity;
    }

    hashDetails(key, cap = this.capacity) {
      return hashDetails(key, cap);
    }

    hash(key) {
      return hashDetails(key, this.capacity).idx;
    }

    probeDistance(hashValue, index, capacity = this.capacity) {
      return probeDistance(hashValue, index, capacity);
    }

    getMaxCluster() {
      return getMaxCluster(this.table, this.size, this.capacity);
    }

    getSnapshotData() {
      return {
        table: this.table.map(cloneEntry),
        size: this.size,
        capacity: this.capacity,
        maxLoadFactor: this.maxLoadFactor,
        nextId: this.nextId
      };
    }

    resetProbePath() {
      this.probePath = [];
    }

    clear() {
      this.table = new Array(this.capacity).fill(null);
      this.size = 0;
      this.probePath = [];
    }

    cleanUp(recorder, text = 'Ready.') {
      emitLPDSnapshot(recorder, this.getSnapshotData(), {
        text,
        probeArrows: [],
        isCleanup: true
      });
    }

    insert(rawKey, rawValue, recorder) {
      const key = String(rawKey);
      const value = String(rawValue);
      let mutated = false;
      if (this.loadFactor() > this.maxLoadFactor) {
        this.rehash(recorder);
        mutated = true;
      }

      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let steps = 0;

      emitLPDSnapshot(recorder, this.getSnapshotData(), {
        text: `Insert (${key}, ${value}) · Hash: ${desc}`,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        const cur = this.table[idx];
        if (cur.key === key) {
          const oldVal = cur.value;
          this.table[idx] = { id: cur.id, key, value };
          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: `Key '${key}' found at ${idx}: updating value '${oldVal}' → '${value}' (size stays ${this.size}).`,
            highlightIdx: idx,
            update: true,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            pause: true
          });
          this.cleanUp(recorder, `Updated (${key}, ${value}). Ready.`);
          return { changed: mutated || oldVal !== value, updated: true, index: idx };
        }

        emitLPDSnapshot(recorder, this.getSnapshotData(), {
          text: `Collision at ${idx} (key '${cur.key}'). Probing next...`,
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
          this.rehash(recorder);
          const nested = this.insert(key, value, recorder);
          return { changed: true, updated: nested.updated, index: nested.index };
        }
      }

      this.table[idx] = { id: this.nextId++, key, value };
      this.size++;

      emitLPDSnapshot(recorder, this.getSnapshotData(), {
        text: `Inserted (${key}, ${value}) at index ${idx}.`,
        highlightIdx: idx,
        hit: true,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });

      this.cleanUp(recorder, `Inserted (${key}, ${value}). Ready.`);
      return { changed: true, updated: false, index: idx };
    }

    rehash(recorder) {
      const oldTable = this.table.map(cloneEntry);
      const oldCapacity = this.capacity;
      this.capacity = nextPrime(this.capacity * 2);
      this.table = new Array(this.capacity).fill(null);

      emitLPDSnapshot(recorder, this.getSnapshotData(), {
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
          const entry = cloneEntry(oldTable[i]);
          let newIdx = this.hash(entry.key);
          while (this.table[newIdx] !== null) {
            newIdx = this.advance(newIdx);
          }
          this.table[newIdx] = entry;

          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: `Rehashing (${entry.key}, ${entry.value}): ${i} -> ${newIdx}`,
            rehashMode: true,
            phase: 'FLYING',
            oldTable,
            oldCapacity,
            processedIndices: [...processedIndices],
            flyingNode: { id: entry.id, key: entry.key, value: entry.value, fromIdx: i, toIdx: newIdx }
          });
          processedIndices.push(i);
        }
      }

      this.resetProbePath();
      emitLPDSnapshot(recorder, this.getSnapshotData(), {
        text: `Rehashing complete. New capacity: ${this.capacity}.`,
        isCleanup: true,
        pause: true
      });
    }

    lookup(rawKey, mode, recorder) {
      const key = String(rawKey);
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let steps = 0;

      emitLPDSnapshot(recorder, this.getSnapshotData(), {
        text: `${mode}('${key}'). Hash: ${desc}`,
        lookupKind: mode,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        const entry = this.table[idx];
        if (entry.key === key) {
          const dist = this.probeDistance(initialIdx, idx);
          const msg = mode === 'valueOf'
            ? `valueOf('${key}') -> '${entry.value}' (index ${idx}, dist = +${dist}).`
            : `isDefinedAt('${key}') -> true (index ${idx}, dist = +${dist}).`;
          const doneMsg = mode === 'valueOf'
            ? `valueOf('${key}') = '${entry.value}'. Ready.`
            : `isDefinedAt('${key}') = true. Ready.`;
          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: msg,
            highlightIdx: idx,
            hit: true,
            lookupKind: mode,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            pause: true
          });
          this.cleanUp(recorder, doneMsg);
          return entry;
        }
        emitLPDSnapshot(recorder, this.getSnapshotData(), {
          text: `Probing index ${idx} (key '${entry.key}')...`,
          highlightIdx: idx,
          probeCheck: true,
          lookupKind: mode,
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

      const missMsg = mode === 'valueOf'
        ? `Index ${idx} is null. valueOf('${key}') -> null.`
        : `Index ${idx} is null. isDefinedAt('${key}') -> false.`;
      const doneMiss = mode === 'valueOf'
        ? `valueOf('${key}') -> null. Ready.`
        : `isDefinedAt('${key}') = false. Ready.`;
      emitLPDSnapshot(recorder, this.getSnapshotData(), {
        text: missMsg,
        highlightIdx: idx,
        miss: true,
        lookupKind: mode,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });
      this.cleanUp(recorder, doneMiss);
      return null;
    }

    valueOf(key, recorder) {
      const entry = this.lookup(key, 'valueOf', recorder);
      return entry ? entry.value : null;
    }

    isDefinedAt(key, recorder) {
      return Boolean(this.lookup(key, 'isDefinedAt', recorder));
    }

    delete(rawKey, recorder, mode = 'rehashCluster') {
      const key = String(rawKey);
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let steps = 0;
      let foundIndex = -1;

      emitLPDSnapshot(recorder, this.getSnapshotData(), {
        text: `Searching '${key}' to delete. Hash: ${desc}`,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        if (this.table[idx].key === key) {
          foundIndex = idx;
          break;
        }
        emitLPDSnapshot(recorder, this.getSnapshotData(), {
          text: `Checking index ${idx} (key '${this.table[idx].key}')...`,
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
        emitLPDSnapshot(recorder, this.getSnapshotData(), {
          text: `Index ${idx} is null. Key '${key}' not found.`,
          highlightIdx: idx,
          miss: true,
          hashCalc: { key, hash: initialIdx },
          probeArrows: [...this.probePath],
          startProbeIdx: initialIdx,
          pause: true
        });
        this.cleanUp(recorder, `'${key}' not found.`);
        return false;
      }

      const foundEntry = this.table[foundIndex];
      emitLPDSnapshot(recorder, this.getSnapshotData(), {
        text: `Found (${foundEntry.key}, ${foundEntry.value}) at index ${foundIndex}. Removing...`,
        highlightIdx: foundIndex,
        hit: true,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });

      this.resetProbePath();

      if (mode === 'backward') {
        this.size--;
        let emptyIndex = foundIndex;

        while (true) {
          this.table[emptyIndex] = null;
          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: `Hole at index ${emptyIndex}. Scanning cluster for entries to shift back...`,
            holeIdx: emptyIndex,
            pause: true
          });

          let currentIndex = emptyIndex;
          let entryToShift = null;
          let entryToShiftHash = 0;
          let clusterEnded = false;

          while (true) {
            currentIndex = this.advance(currentIndex);
            entryToShift = this.table[currentIndex];

            if (entryToShift === null) {
              emitLPDSnapshot(recorder, this.getSnapshotData(), {
                text: `Reached empty slot at ${currentIndex}. Cluster repair complete.`,
                holeIdx: emptyIndex,
                highlightIdx: currentIndex,
                miss: true,
                pause: true
              });
              clusterEnded = true;
              break;
            }

            entryToShiftHash = this.hash(entryToShift.key);
            const dEmpty = this.probeDistance(entryToShiftHash, emptyIndex);
            const dCurr = this.probeDistance(entryToShiftHash, currentIndex);

            if (dEmpty >= dCurr) {
              emitLPDSnapshot(recorder, this.getSnapshotData(), {
                text: `'${entryToShift.key}' (hash=${entryToShiftHash}): dist(hole ${emptyIndex})=${dEmpty} >= dist(cur ${currentIndex})=${dCurr} -> safe, skip.`,
                holeIdx: emptyIndex,
                highlightIdx: currentIndex,
                probeCheck: true,
                hashCalc: { key: entryToShift.key, hash: entryToShiftHash }
              });
            } else {
              emitLPDSnapshot(recorder, this.getSnapshotData(), {
                text: `'${entryToShift.key}' (hash=${entryToShiftHash}): dist(hole ${emptyIndex})=${dEmpty} < dist(cur ${currentIndex})=${dCurr} -> must shift back!`,
                holeIdx: emptyIndex,
                highlightIdx: currentIndex,
                probeCheck: true,
                hashCalc: { key: entryToShift.key, hash: entryToShiftHash },
                shiftArrow: { from: currentIndex, to: emptyIndex },
                pause: true
              });
              break;
            }
          }

          if (clusterEnded) break;

          this.table[emptyIndex] = cloneEntry(entryToShift);
          this.table[currentIndex] = null;

          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: `Shifting (${entryToShift.key}, ${entryToShift.value}) from ${currentIndex} back to ${emptyIndex}...`,
            holeIdx: emptyIndex,
            hashCalc: { key: entryToShift.key, hash: entryToShiftHash },
            shiftArrow: { from: currentIndex, to: emptyIndex },
            flyingMove: {
              id: entryToShift.id,
              key: entryToShift.key,
              value: entryToShift.value,
              fromIdx: currentIndex,
              toIdx: emptyIndex
            }
          });

          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: `Shifted (${entryToShift.key}, ${entryToShift.value}) from ${currentIndex} back to ${emptyIndex}.`,
            highlightIdx: emptyIndex,
            hit: true,
            holeIdx: currentIndex,
            hashCalc: { key: entryToShift.key, hash: entryToShiftHash },
            pause: true
          });

          emptyIndex = currentIndex;
        }
      } else {
        // 1. Disconnect target entry and set cell to null (entry stack stays briefly below)
        this.table[foundIndex] = null;
        this.size--;
        emitLPDSnapshot(recorder, this.getSnapshotData(), {
          text: `Disconnected (${foundEntry.key}, ${foundEntry.value}) and set table[${foundIndex}] = null.`,
          holeIdx: foundIndex,
          clusterAnim: { entry: cloneEntry(foundEntry), key: foundEntry.key, idx: foundIndex, stage: 'deleteDisconnect' },
          pause: 0.25,
          speed: 0.7
        });

        // 2. Fade out and remove the deleted entry stack
        emitLPDSnapshot(recorder, this.getSnapshotData(), {
          text: `Removed (${foundEntry.key}, ${foundEntry.value}) from memory.`,
          holeIdx: foundIndex,
          clusterAnim: { entry: cloneEntry(foundEntry), key: foundEntry.key, idx: foundIndex, stage: 'deleteFade' },
          pause: 0.22,
          speed: 0.65
        });

        // 3. Re-insert every subsequent entry in the same cluster one by one
        let cur = this.advance(foundIndex);
        let guard = 0;

        while (this.table[cur] !== null && guard < this.capacity) {
          guard++;
          const entryToRelocate = cloneEntry(this.table[cur]);
          const { idx: h, desc } = this.hashDetails(entryToRelocate.key);

          // 3a. Highlight the cluster entry in yellow while still attached
          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: `Cluster entry (${entryToRelocate.key}, ${entryToRelocate.value}) at [${cur}] must be re-inserted.`,
            clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.key, idx: cur, stage: 'markYellow' },
            pause: 0.35,
            speed: 0.85
          });

          // 3b. Disconnect from cell (cell temporarily set to null)
          this.table[cur] = null;
          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: `Disconnected '${entryToRelocate.key}': table[${cur}] temporarily set to null.`,
            holeIdx: cur,
            clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.key, idx: cur, stage: 'disconnect' },
            pause: 0.25,
            speed: 0.7
          });

          // 3c. Lower the yellow entry stack vertically below the table
          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: `Lowering (${entryToRelocate.key}, ${entryToRelocate.value}) to recalculate its slot...`,
            holeIdx: cur,
            clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.key, idx: cur, stage: 'dropDown' },
            pause: 0.14,
            speed: 0.55
          });

          // 3d. Show hash box and probe arrows while the entry stack waits underneath
          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: `Recomputing hash for '${entryToRelocate.key}': ${desc}`,
            holeIdx: cur,
            hashCalc: { key: entryToRelocate.key, hash: h },
            probeArrows: [],
            startProbeIdx: h,
            clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.key, idx: cur, stage: 'holdBottom' },
            pause: 0.32,
            speed: 0.85
          });

          let dest = h;
          const path = [];
          let probeSteps = 0;
          while (this.table[dest] !== null && probeSteps < this.capacity) {
            emitLPDSnapshot(recorder, this.getSnapshotData(), {
              text: `Probing index ${dest} (key '${this.table[dest].key}'). Occupied -> next...`,
              holeIdx: cur,
              highlightIdx: dest,
              probeCheck: true,
              hashCalc: { key: entryToRelocate.key, hash: h },
              probeArrows: [...path],
              startProbeIdx: h,
              clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.key, idx: cur, stage: 'holdBottom' },
              pause: 0.26,
              speed: 0.85
            });
            const next = this.advance(dest);
            path.push({ from: dest, to: next });
            dest = next;
            probeSteps++;
          }

          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text:
              dest === cur
                ? `'${entryToRelocate.key}' stays at its original index ${dest}.`
                : `Found earlier free slot ${dest} for '${entryToRelocate.key}' (was at ${cur}).`,
            holeIdx: cur,
            highlightIdx: dest,
            hit: true,
            hashCalc: { key: entryToRelocate.key, hash: h },
            probeArrows: [...path],
            startProbeIdx: h,
            clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.key, idx: cur, stage: 'holdBottom' },
            pause: 0.35,
            speed: 0.85
          });

          this.table[dest] = entryToRelocate;

          if (dest === cur) {
            // 3e. Same cell: rise straight vertically back up to entryTopY
            emitLPDSnapshot(recorder, this.getSnapshotData(), {
              text: `Returning (${entryToRelocate.key}, ${entryToRelocate.value}) vertically to index ${dest}...`,
              holeIdx: cur,
              hashCalc: { key: entryToRelocate.key, hash: h },
              probeArrows: [...path],
              startProbeIdx: h,
              clusterAnim: {
                entry: cloneEntry(entryToRelocate),
                key: entryToRelocate.key,
                idx: cur,
                fromIdx: cur,
                toIdx: dest,
                stage: 'riseSame'
              },
              pause: 0.12,
              speed: 0.55
            });
          } else {
            // 3f. Earlier cell: travel horizontally along a smooth curve to the new slot
            emitLPDSnapshot(recorder, this.getSnapshotData(), {
              text: `Moving (${entryToRelocate.key}, ${entryToRelocate.value}) along curve from ${cur} to ${dest}...`,
              holeIdx: cur,
              hashCalc: { key: entryToRelocate.key, hash: h },
              probeArrows: [...path],
              startProbeIdx: h,
              clusterAnim: {
                entry: cloneEntry(entryToRelocate),
                key: entryToRelocate.key,
                idx: dest,
                fromIdx: cur,
                toIdx: dest,
                stage: 'curveMove'
              },
              pause: 0.12,
              speed: 0.45
            });
          }

          // Reconnect cell arrow to the relocated entry stack
          emitLPDSnapshot(recorder, this.getSnapshotData(), {
            text: `Reconnected (${entryToRelocate.key}, ${entryToRelocate.value}) at index ${dest}.`,
            highlightIdx: dest,
            hit: true,
            hashCalc: { key: entryToRelocate.key, hash: h },
            probeArrows: [...path],
            startProbeIdx: h,
            clusterAnim: {
              entry: cloneEntry(entryToRelocate),
              key: entryToRelocate.key,
              idx: dest,
              fromIdx: cur,
              toIdx: dest,
              stage: 'reconnect'
            },
            pause: 0.42,
            speed: 0.65
          });

          cur = this.advance(cur);
        }
      }

      this.cleanUp(recorder, `Deleted '${key}'. Ready.`);
      return true;
    }

    iterate(recorder) {
      this.resetProbePath();
      const visited = [];
      let currentIndex = 0;
      let yielded = 0;
      const formatPairs = list => list.map(e => `(${e.key}, ${e.value})`).join(', ');

      emitLPDSnapshot(recorder, this.getSnapshotData(), {
        text: 'Entry iterator created: currentIndex = 0, yielded = 0.',
        iterator: { currentIndex, yielded, visited: [] },
        pause: true
      });

      if (this.size === 0) {
        emitLPDSnapshot(recorder, this.getSnapshotData(), {
          text: 'hasNext() -> false (yielded = 0 == size = 0). Dictionary is empty.',
          iterator: { currentIndex, yielded, visited: [] },
          pause: true
        });
      } else {
        while (yielded < this.size && currentIndex < this.capacity) {
          const slot = this.table[currentIndex];
          if (slot === null) {
            emitLPDSnapshot(recorder, this.getSnapshotData(), {
              text: `table[${currentIndex}] is null — skipping (currentIndex -> ${currentIndex + 1}).`,
              highlightIdx: currentIndex,
              probeCheck: true,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                yielded,
                visited: visited.map(v => ({ ...v })),
                flashCurrentIndex: true
              }
            });
            currentIndex++;
          } else {
            const pair = { key: slot.key, value: slot.value };
            visited.push(pair);
            emitLPDSnapshot(recorder, this.getSnapshotData(), {
              text: `next() yields (${slot.key}, ${slot.value}) from table[${currentIndex}].`,
              highlightIdx: currentIndex,
              hit: false,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                yielded,
                visited: visited.map(v => ({ ...v })),
                activeEntry: { id: slot.id, key: slot.key, value: slot.value }
              },
              pause: true
            });

            emitLPDSnapshot(recorder, this.getSnapshotData(), {
              text: `Advancing iterator: yielded -> ${yielded + 1}, currentIndex -> ${currentIndex + 1}.`,
              highlightIdx: currentIndex,
              hit: false,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                yielded,
                visited: visited.map(v => ({ ...v })),
                flashCurrentIndex: true,
                flashYielded: true
              }
            });

            yielded++;
            currentIndex++;

            const hasMore = yielded < this.size;
            emitLPDSnapshot(recorder, this.getSnapshotData(), {
              text: hasMore
                ? `hasNext() -> true (yielded ${yielded} < size ${this.size}).`
                : `hasNext() -> false (yielded ${yielded} == size ${this.size}). Yielded: [${formatPairs(visited)}].`,
              iterator: {
                currentIndex,
                yielded,
                visited: visited.map(v => ({ ...v }))
              },
              pause: !hasMore
            });
          }
        }
      }

      emitLPDSnapshot(recorder, this.getSnapshotData(), {
        text: 'Iteration complete. Garbage-collecting iterator.',
        iterator: {
          currentIndex,
          yielded,
          visited: visited.map(v => ({ ...v })),
          cross: true
        },
        pause: true
      });

      this.cleanUp(
        recorder,
        visited.length
          ? `Iterated ${visited.length} entry(ies): [${formatPairs(visited)}]. Ready.`
          : 'Iterated 0 entries (empty dictionary). Ready.'
      );
      return visited;
    }
  }

  function formatStats(domainState) {
    const cap = domainState?.capacity || 11;
    const size = domainState?.size || 0;
    const table = domainState?.table || [];
    const maxLF = domainState?.maxLoadFactor ?? 0.5;
    const lf = (size / cap).toFixed(2);
    const maxCluster = getMaxCluster(table, size, cap);

    let totalDist = 0;
    const entries = [];
    for (let i = 0; i < cap; i++) {
      const e = table[i];
      if (e !== null && e !== undefined) {
        const d = hashDetails(e.key, cap);
        const dist = probeDistance(d.idx, i, cap);
        totalDist += dist;
        entries.push(`[${i}]=(${e.key}, ${e.value}) (h:${d.idx}, d:${dist})`);
      }
    }
    const avgDist = size > 0 ? (totalDist / size).toFixed(2) : '0.00';

    return {
      summary: `Size: ${size}/${cap} | Load Factor: ${lf} (max ${maxLF}) | Max Cluster: ${maxCluster}`,
      loadStats: `${size}/${cap} (α = ${lf}, max ${maxLF})`,
      probeStats: `Max Cluster: ${maxCluster} | Avg Probe Dist: ${avgDist}`,
      entries: entries.length ? entries.join(', ') : '(empty)'
    };
  }

  lpd.isPrime = isPrime;
  lpd.nextPrime = nextPrime;
  lpd.hashDetails = hashDetails;
  lpd.probeDistance = probeDistance;
  lpd.getMaxCluster = getMaxCluster;
  lpd.cloneEntry = cloneEntry;
  lpd.cloneTableState = cloneTableState;
  lpd.emptyLPDMeta = emptyLPDMeta;
  lpd.emitLPDSnapshot = emitLPDSnapshot;
  lpd.LinearProbingHashDictionary = LinearProbingHashDictionary;
  lpd.formatStats = formatStats;
})(globalThis);
