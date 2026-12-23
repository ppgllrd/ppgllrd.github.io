(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpb = (domains.linearprobingbag = domains.linearprobingbag || {});

  const hashCommon = AlgoStruct.families.hash;
  const { isPrime, nextPrime } = hashCommon;

  function hashDetails(elem, cap) {
    return hashCommon.hashDetails(elem, cap, { verboseMask: false });
  }

  function probeDistance(hashValue, index, capacity) {
    const dist = (index - hashValue) % capacity;
    return dist < 0 ? dist + capacity : dist;
  }

  function getMaxCluster(table, distinctCount, capacity) {
    if (distinctCount === 0) return 0;
    if (distinctCount === capacity) return capacity;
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
    return entry
      ? {
          id: entry.id,
          elem: String(entry.elem),
          count: Math.max(1, parseInt(entry.count, 10) || 1)
        }
      : null;
  }

  function cloneTableState(state) {
    const rawTable = state?.table || [];
    let maxId = 0;
    let distinctCount = 0;
    let totalSize = 0;
    const table = rawTable.map(e => {
      if (!e) return null;
      const cloned = cloneEntry(e);
      if (cloned.id > maxId) maxId = cloned.id;
      distinctCount++;
      totalSize += cloned.count;
      return cloned;
    });
    return {
      table,
      distinct: state?.distinct ?? distinctCount,
      size: state?.size ?? totalSize,
      capacity: state?.capacity ?? 11,
      maxLoadFactor: state?.maxLoadFactor ?? 0.5,
      nextId: Math.max(state?.nextId ?? 1, maxId + 1)
    };
  }

  function emptyLPBMeta(overrides = {}) {
    return {
      hashCalc: null,
      probeArrows: [],
      startProbeIdx: undefined,
      highlightIdx: undefined,
      holeIdx: undefined,
      hit: false,
      increment: false,
      decrement: false,
      miss: false,
      probeCheck: false,
      lookupKind: null,
      flashCountId: null,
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

  function emitLPBSnapshot(recorder, tableData, options = {}) {
    const { text = '', pause = 0, speed, speedScale, ...metaOverrides } = options;
    const isFlying = Boolean(
      (metaOverrides.rehashMode && metaOverrides.phase === 'FLYING') || metaOverrides.flyingMove
    );
    const meta = emptyLPBMeta({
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
            visited: metaOverrides.iterator.visited ? [...metaOverrides.iterator.visited] : [],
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

  class LinearProbingHashBag {
    constructor(capacity = 11, maxLoadFactor = 0.5, initialData = null) {
      if (initialData) {
        const cloned = cloneTableState(initialData);
        this.capacity = cloned.capacity ?? capacity;
        this.table = cloned.table.length === this.capacity
          ? cloned.table
          : new Array(this.capacity).fill(null);
        this.distinct = cloned.distinct;
        this.size = cloned.size;
        this.maxLoadFactor = cloned.maxLoadFactor ?? maxLoadFactor;
        this.nextId = cloned.nextId;
      } else {
        this.capacity = capacity;
        this.table = new Array(capacity).fill(null);
        this.distinct = 0;
        this.size = 0;
        this.maxLoadFactor = maxLoadFactor;
        this.nextId = 1;
      }
      this.probePath = [];
    }

    loadFactor() {
      return this.distinct / this.capacity;
    }

    advance(index) {
      return (index + 1) % this.capacity;
    }

    hashDetails(elem, cap = this.capacity) {
      return hashDetails(elem, cap);
    }

    hash(elem) {
      return hashDetails(elem, this.capacity).idx;
    }

    probeDistance(hashValue, index, capacity = this.capacity) {
      return probeDistance(hashValue, index, capacity);
    }

    getMaxCluster() {
      return getMaxCluster(this.table, this.distinct, this.capacity);
    }

    getSnapshotData() {
      return {
        table: this.table.map(cloneEntry),
        distinct: this.distinct,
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
      this.distinct = 0;
      this.size = 0;
      this.probePath = [];
    }

    cleanUp(recorder, text = 'Ready.') {
      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text,
        probeArrows: [],
        isCleanup: true
      });
    }

    findIndexSilent(elem) {
      const target = String(elem);
      const start = this.hash(target);
      let idx = start;
      let steps = 0;
      while (this.table[idx] !== null) {
        if (this.table[idx].elem === target) return idx;
        idx = this.advance(idx);
        steps++;
        if (steps >= this.capacity) break;
      }
      return -1;
    }

    insert(rawElem, recorder) {
      const elem = String(rawElem);
      const existingIdx = this.findIndexSilent(elem);
      if (existingIdx === -1 && (this.loadFactor() > this.maxLoadFactor || this.distinct >= this.capacity)) {
        this.rehash(recorder);
      }

      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(elem);
      let idx = initialIdx;
      let steps = 0;

      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text: `Insert '${elem}' · Hash: ${desc}`,
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        const cur = this.table[idx];
        if (cur.elem === elem) {
          const prevCount = cur.count;
          const nextCount = prevCount + 1;
          this.table[idx] = { id: cur.id, elem, count: nextCount };
          this.size++;
          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text: `'${elem}' found at [${idx}]: incremented occurrences (${prevCount} → ${nextCount}, total size = ${this.size}).`,
            highlightIdx: idx,
            increment: true,
            flashCountId: cur.id,
            hashCalc: { key: elem, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            pause: true
          });
          this.cleanUp(recorder, `Incremented '${elem}' (×${nextCount}). Ready.`);
          return { changed: true, incremented: true, index: idx, count: nextCount };
        }

        emitLPBSnapshot(recorder, this.getSnapshotData(), {
          text: `Collision at ${idx} (elem '${cur.elem}'). Probing next...`,
          highlightIdx: idx,
          probeCheck: true,
          hashCalc: { key: elem, hash: initialIdx },
          probeArrows: [...this.probePath],
          startProbeIdx: initialIdx
        });

        const nextIdx = this.advance(idx);
        this.probePath.push({ from: idx, to: nextIdx });
        idx = nextIdx;
        steps++;
        if (steps >= this.capacity) {
          this.rehash(recorder);
          return this.insert(elem, recorder);
        }
      }

      const created = { id: this.nextId++, elem, count: 1 };
      this.table[idx] = created;
      this.distinct++;
      this.size++;

      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text: `Inserted '${elem}' (×1) at index ${idx}.`,
        highlightIdx: idx,
        hit: true,
        flashCountId: created.id,
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });

      this.cleanUp(recorder, `Inserted '${elem}' (×1). Ready.`);
      return { changed: true, incremented: false, index: idx, count: 1 };
    }

    rehash(recorder) {
      const oldTable = this.table.map(cloneEntry);
      const oldCapacity = this.capacity;
      this.capacity = nextPrime(this.capacity * 2);
      this.table = new Array(this.capacity).fill(null);

      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text: `loadFactor (${(this.distinct / oldCapacity).toFixed(2)}) > ${this.maxLoadFactor}. Rehashing ${oldCapacity} -> ${this.capacity}...`,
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
          let newIdx = this.hash(entry.elem);
          while (this.table[newIdx] !== null) {
            newIdx = this.advance(newIdx);
          }
          this.table[newIdx] = entry;

          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text: `Rehashing '${entry.elem}' (×${entry.count}): ${i} -> ${newIdx}`,
            rehashMode: true,
            phase: 'FLYING',
            oldTable,
            oldCapacity,
            processedIndices: [...processedIndices],
            flyingNode: { id: entry.id, elem: entry.elem, count: entry.count, fromIdx: i, toIdx: newIdx }
          });
          processedIndices.push(i);
        }
      }

      this.resetProbePath();
      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text: `Rehashing complete. New capacity: ${this.capacity}.`,
        isCleanup: true,
        pause: true
      });
    }

    occurrences(rawElem, recorder) {
      const elem = String(rawElem);
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(elem);
      let idx = initialIdx;
      let steps = 0;

      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text: `occurrences('${elem}'). Hash: ${desc}`,
        lookupKind: 'occurrences',
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        const entry = this.table[idx];
        if (entry.elem === elem) {
          const dist = this.probeDistance(initialIdx, idx);
          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text: `occurrences('${elem}') -> ${entry.count} (index ${idx}, dist = +${dist}).`,
            highlightIdx: idx,
            hit: true,
            lookupKind: 'occurrences',
            flashCountId: entry.id,
            hashCalc: { key: elem, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            pause: true
          });
          this.cleanUp(recorder, `occurrences('${elem}') = ${entry.count}. Ready.`);
          return entry.count;
        }
        emitLPBSnapshot(recorder, this.getSnapshotData(), {
          text: `Probing index ${idx} ('${entry.elem}')...`,
          highlightIdx: idx,
          probeCheck: true,
          lookupKind: 'occurrences',
          hashCalc: { key: elem, hash: initialIdx },
          probeArrows: [...this.probePath],
          startProbeIdx: initialIdx
        });

        const nextIdx = this.advance(idx);
        this.probePath.push({ from: idx, to: nextIdx });
        idx = nextIdx;
        steps++;
        if (steps >= this.capacity) break;
      }

      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text: `Index ${idx} is null. occurrences('${elem}') -> 0.`,
        highlightIdx: idx,
        miss: true,
        lookupKind: 'occurrences',
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });
      this.cleanUp(recorder, `occurrences('${elem}') = 0. Ready.`);
      return 0;
    }

    delete(rawElem, recorder, mode = 'rehashCluster') {
      const elem = String(rawElem);
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(elem);
      let idx = initialIdx;
      let steps = 0;
      let foundIndex = -1;

      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text: `Searching '${elem}' to delete. Hash: ${desc}`,
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        if (this.table[idx].elem === elem) {
          foundIndex = idx;
          break;
        }
        emitLPBSnapshot(recorder, this.getSnapshotData(), {
          text: `Checking index ${idx} ('${this.table[idx].elem}')...`,
          highlightIdx: idx,
          probeCheck: true,
          hashCalc: { key: elem, hash: initialIdx },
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
        emitLPBSnapshot(recorder, this.getSnapshotData(), {
          text: `Index ${idx} is null. Element '${elem}' not found in bag.`,
          highlightIdx: idx,
          miss: true,
          hashCalc: { key: elem, hash: initialIdx },
          probeArrows: [...this.probePath],
          startProbeIdx: initialIdx,
          pause: true
        });
        this.cleanUp(recorder, `'${elem}' not found.`);
        return false;
      }

      const foundEntry = this.table[foundIndex];
      if (foundEntry.count > 1) {
        const oldCount = foundEntry.count;
        const nextCount = oldCount - 1;
        this.table[foundIndex] = { id: foundEntry.id, elem: foundEntry.elem, count: nextCount };
        this.size--;
        emitLPBSnapshot(recorder, this.getSnapshotData(), {
          text: `Found '${elem}' (×${oldCount}) at [${foundIndex}]: decremented occurrences (${oldCount} → ${nextCount}). No cluster hole!`,
          highlightIdx: foundIndex,
          decrement: true,
          flashCountId: foundEntry.id,
          hashCalc: { key: elem, hash: initialIdx },
          probeArrows: [...this.probePath],
          startProbeIdx: initialIdx,
          pause: true
        });
        this.cleanUp(recorder, `Decremented '${elem}' (×${nextCount}). Ready.`);
        return 'decremented';
      }

      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text: `Found '${elem}' (×1) at index ${foundIndex}. Removing entry from bag...`,
        highlightIdx: foundIndex,
        hit: true,
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });

      this.resetProbePath();
      this.distinct--;
      this.size--;

      if (mode === 'backward') {
        let emptyIndex = foundIndex;

        while (true) {
          this.table[emptyIndex] = null;
          emitLPBSnapshot(recorder, this.getSnapshotData(), {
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
              emitLPBSnapshot(recorder, this.getSnapshotData(), {
                text: `Reached empty slot at ${currentIndex}. Cluster repair complete.`,
                holeIdx: emptyIndex,
                highlightIdx: currentIndex,
                miss: true,
                pause: true
              });
              clusterEnded = true;
              break;
            }

            entryToShiftHash = this.hash(entryToShift.elem);
            const dEmpty = this.probeDistance(entryToShiftHash, emptyIndex);
            const dCurr = this.probeDistance(entryToShiftHash, currentIndex);

            if (dEmpty >= dCurr) {
              emitLPBSnapshot(recorder, this.getSnapshotData(), {
                text: `'${entryToShift.elem}' (hash=${entryToShiftHash}): dist(hole ${emptyIndex})=${dEmpty} >= dist(cur ${currentIndex})=${dCurr} -> safe, skip.`,
                holeIdx: emptyIndex,
                highlightIdx: currentIndex,
                probeCheck: true,
                hashCalc: { key: entryToShift.elem, hash: entryToShiftHash }
              });
            } else {
              emitLPBSnapshot(recorder, this.getSnapshotData(), {
                text: `'${entryToShift.elem}' (hash=${entryToShiftHash}): dist(hole ${emptyIndex})=${dEmpty} < dist(cur ${currentIndex})=${dCurr} -> must shift back!`,
                holeIdx: emptyIndex,
                highlightIdx: currentIndex,
                probeCheck: true,
                hashCalc: { key: entryToShift.elem, hash: entryToShiftHash },
                shiftArrow: { from: currentIndex, to: emptyIndex },
                pause: true
              });
              break;
            }
          }

          if (clusterEnded) break;

          this.table[emptyIndex] = cloneEntry(entryToShift);
          this.table[currentIndex] = null;

          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text: `Shifting '${entryToShift.elem}' (×${entryToShift.count}) from ${currentIndex} back to ${emptyIndex}...`,
            holeIdx: emptyIndex,
            hashCalc: { key: entryToShift.elem, hash: entryToShiftHash },
            shiftArrow: { from: currentIndex, to: emptyIndex },
            flyingMove: {
              id: entryToShift.id,
              elem: entryToShift.elem,
              count: entryToShift.count,
              fromIdx: currentIndex,
              toIdx: emptyIndex
            }
          });

          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text: `Shifted '${entryToShift.elem}' (×${entryToShift.count}) from ${currentIndex} back to ${emptyIndex}.`,
            highlightIdx: emptyIndex,
            hit: true,
            holeIdx: currentIndex,
            hashCalc: { key: entryToShift.elem, hash: entryToShiftHash },
            pause: true
          });

          emptyIndex = currentIndex;
        }
      } else {
        // 1. Disconnect target entry and set cell to null (entry stack stays briefly below)
        this.table[foundIndex] = null;
        emitLPBSnapshot(recorder, this.getSnapshotData(), {
          text: `Disconnected '${foundEntry.elem}' (×${foundEntry.count}) and set table[${foundIndex}] = null.`,
          holeIdx: foundIndex,
          clusterAnim: { entry: cloneEntry(foundEntry), key: foundEntry.elem, idx: foundIndex, stage: 'deleteDisconnect' },
          pause: 0.25,
          speed: 0.7
        });

        // 2. Fade out and remove the deleted entry stack
        emitLPBSnapshot(recorder, this.getSnapshotData(), {
          text: `Removed '${foundEntry.elem}' from memory.`,
          holeIdx: foundIndex,
          clusterAnim: { entry: cloneEntry(foundEntry), key: foundEntry.elem, idx: foundIndex, stage: 'deleteFade' },
          pause: 0.22,
          speed: 0.65
        });

        // 3. Re-insert every subsequent entry in the same cluster one by one
        let cur = this.advance(foundIndex);
        let guard = 0;

        while (this.table[cur] !== null && guard < this.capacity) {
          guard++;
          const entryToRelocate = cloneEntry(this.table[cur]);
          const { idx: h, desc } = this.hashDetails(entryToRelocate.elem);

          // 3a. Highlight the cluster entry in yellow while still attached
          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text: `Cluster entry '${entryToRelocate.elem}' (×${entryToRelocate.count}) at [${cur}] must be re-inserted.`,
            clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.elem, idx: cur, stage: 'markYellow' },
            pause: 0.35,
            speed: 0.85
          });

          // 3b. Disconnect from cell (cell temporarily set to null)
          this.table[cur] = null;
          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text: `Disconnected '${entryToRelocate.elem}': table[${cur}] temporarily set to null.`,
            holeIdx: cur,
            clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.elem, idx: cur, stage: 'disconnect' },
            pause: 0.25,
            speed: 0.7
          });

          // 3c. Lower the yellow entry stack vertically below the table
          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text: `Lowering '${entryToRelocate.elem}' (×${entryToRelocate.count}) to recalculate its slot...`,
            holeIdx: cur,
            clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.elem, idx: cur, stage: 'dropDown' },
            pause: 0.14,
            speed: 0.55
          });

          // 3d. Show hash box and probe arrows while the entry stack waits underneath
          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text: `Recomputing hash for '${entryToRelocate.elem}': ${desc}`,
            holeIdx: cur,
            hashCalc: { key: entryToRelocate.elem, hash: h },
            probeArrows: [],
            startProbeIdx: h,
            clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.elem, idx: cur, stage: 'holdBottom' },
            pause: 0.32,
            speed: 0.85
          });

          let dest = h;
          const path = [];
          let probeSteps = 0;
          while (this.table[dest] !== null && probeSteps < this.capacity) {
            emitLPBSnapshot(recorder, this.getSnapshotData(), {
              text: `Probing index ${dest} ('${this.table[dest].elem}'). Occupied -> next...`,
              holeIdx: cur,
              highlightIdx: dest,
              probeCheck: true,
              hashCalc: { key: entryToRelocate.elem, hash: h },
              probeArrows: [...path],
              startProbeIdx: h,
              clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.elem, idx: cur, stage: 'holdBottom' },
              pause: 0.26,
              speed: 0.85
            });
            const next = this.advance(dest);
            path.push({ from: dest, to: next });
            dest = next;
            probeSteps++;
          }

          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text:
              dest === cur
                ? `'${entryToRelocate.elem}' stays at its original index ${dest}.`
                : `Found earlier free slot ${dest} for '${entryToRelocate.elem}' (was at ${cur}).`,
            holeIdx: cur,
            highlightIdx: dest,
            hit: true,
            hashCalc: { key: entryToRelocate.elem, hash: h },
            probeArrows: [...path],
            startProbeIdx: h,
            clusterAnim: { entry: cloneEntry(entryToRelocate), key: entryToRelocate.elem, idx: cur, stage: 'holdBottom' },
            pause: 0.35,
            speed: 0.85
          });

          this.table[dest] = entryToRelocate;

          if (dest === cur) {
            // 3e. Same cell: rise straight vertically back up to entryTopY
            emitLPBSnapshot(recorder, this.getSnapshotData(), {
              text: `Returning '${entryToRelocate.elem}' (×${entryToRelocate.count}) vertically to index ${dest}...`,
              holeIdx: cur,
              hashCalc: { key: entryToRelocate.elem, hash: h },
              probeArrows: [...path],
              startProbeIdx: h,
              clusterAnim: {
                entry: cloneEntry(entryToRelocate),
                key: entryToRelocate.elem,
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
            emitLPBSnapshot(recorder, this.getSnapshotData(), {
              text: `Moving '${entryToRelocate.elem}' (×${entryToRelocate.count}) along curve from ${cur} to ${dest}...`,
              holeIdx: cur,
              hashCalc: { key: entryToRelocate.elem, hash: h },
              probeArrows: [...path],
              startProbeIdx: h,
              clusterAnim: {
                entry: cloneEntry(entryToRelocate),
                key: entryToRelocate.elem,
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
          emitLPBSnapshot(recorder, this.getSnapshotData(), {
            text: `Reconnected '${entryToRelocate.elem}' (×${entryToRelocate.count}) at index ${dest}.`,
            highlightIdx: dest,
            hit: true,
            hashCalc: { key: entryToRelocate.elem, hash: h },
            probeArrows: [...path],
            startProbeIdx: h,
            clusterAnim: {
              entry: cloneEntry(entryToRelocate),
              key: entryToRelocate.elem,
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

      this.cleanUp(recorder, `Removed '${elem}'. Ready.`);
      return 'removed';
    }

    iterate(recorder) {
      this.resetProbePath();
      const visited = [];
      let currentIndex = 0;
      let yielded = 0;
      let copies = 0;

      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text: 'Bag iterator created: index = 0, copies = 0, yielded = 0.',
        iterator: { currentIndex, copies, yielded, visited: [] },
        pause: true
      });

      if (this.size === 0) {
        emitLPBSnapshot(recorder, this.getSnapshotData(), {
          text: 'hasNext() -> false (yielded = 0 == size = 0). Bag is empty.',
          iterator: { currentIndex, copies, yielded, visited: [] },
          pause: true
        });
      } else {
        while (yielded < this.size && currentIndex < this.capacity) {
          const slot = this.table[currentIndex];
          if (slot === null) {
            emitLPBSnapshot(recorder, this.getSnapshotData(), {
              text: `table[${currentIndex}] is null — skipping (index -> ${currentIndex + 1}).`,
              highlightIdx: currentIndex,
              probeCheck: true,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                copies: 0,
                yielded,
                visited: [...visited],
                flashCurrentIndex: true
              }
            });
            currentIndex++;
          } else {
            copies = slot.count;
            emitLPBSnapshot(recorder, this.getSnapshotData(), {
              text: `Loaded table[${currentIndex}] = '${slot.elem}' (copies = ${copies}).`,
              highlightIdx: currentIndex,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                copies,
                yielded,
                visited: [...visited],
                flashCopies: true
              },
              pause: true
            });

            for (let k = slot.count; k >= 1; k--) {
              const copyNum = slot.count - k + 1;
              visited.push(slot.elem);
              emitLPBSnapshot(recorder, this.getSnapshotData(), {
                text: `next() yields '${slot.elem}' from table[${currentIndex}] (copy ${copyNum} of ${slot.count}).`,
                highlightIdx: currentIndex,
                startProbeIdx: currentIndex,
                iterator: {
                  currentIndex,
                  copies: k,
                  yielded,
                  visited: [...visited],
                  activeEntry: { id: slot.id, elem: slot.elem, copy: copyNum, total: slot.count }
                },
                pause: true
              });

              copies = k - 1;
              yielded++;
              emitLPBSnapshot(recorder, this.getSnapshotData(), {
                text: copies > 0
                  ? `copies -> ${copies}, yielded -> ${yielded}. Staying at table[${currentIndex}].`
                  : `All ${slot.count} copy/copies of '${slot.elem}' yielded (copies = 0, yielded = ${yielded}).`,
                highlightIdx: currentIndex,
                startProbeIdx: currentIndex,
                iterator: {
                  currentIndex,
                  copies,
                  yielded,
                  visited: [...visited],
                  flashCopies: true,
                  flashYielded: true
                }
              });
            }

            currentIndex++;
            const hasMore = yielded < this.size;
            emitLPBSnapshot(recorder, this.getSnapshotData(), {
              text: hasMore
                ? `hasNext() -> true (yielded ${yielded} < size ${this.size}).`
                : `hasNext() -> false (yielded ${yielded} == size ${this.size}). Yielded: [${visited.join(', ')}].`,
              iterator: {
                currentIndex,
                copies: 0,
                yielded,
                visited: [...visited],
                flashCurrentIndex: hasMore
              },
              pause: !hasMore
            });
          }
        }
      }

      emitLPBSnapshot(recorder, this.getSnapshotData(), {
        text: 'Iteration complete. Garbage-collecting iterator.',
        iterator: {
          currentIndex,
          copies: 0,
          yielded,
          visited: [...visited],
          cross: true
        },
        pause: true
      });

      this.cleanUp(
        recorder,
        visited.length
          ? `Iterated ${visited.length} element(s): [${visited.join(', ')}]. Ready.`
          : 'Iterated 0 elements (empty bag). Ready.'
      );
      return visited;
    }
  }

  function formatStats(domainState) {
    const cap = domainState?.capacity || 11;
    const table = domainState?.table || [];
    const distinct = domainState?.distinct ?? table.filter(Boolean).length;
    const size = domainState?.size ?? table.reduce((acc, e) => acc + (e ? e.count : 0), 0);
    const maxLF = domainState?.maxLoadFactor ?? 0.5;
    const lf = (distinct / cap).toFixed(2);
    const maxCluster = getMaxCluster(table, distinct, cap);

    let totalDist = 0;
    const entries = [];
    for (let i = 0; i < cap; i++) {
      const e = table[i];
      if (e !== null && e !== undefined) {
        const d = hashDetails(e.elem, cap);
        const dist = probeDistance(d.idx, i, cap);
        totalDist += dist;
        entries.push(`[${i}]='${e.elem}'×${e.count} (h:${d.idx}, d:${dist})`);
      }
    }
    const avgDist = distinct > 0 ? (totalDist / distinct).toFixed(2) : '0.00';

    return {
      summary: `Size: ${size} (${distinct}/${cap} slots) | Load Factor: ${lf} (max ${maxLF}) | Max Cluster: ${maxCluster}`,
      loadStats: `${size} total · ${distinct}/${cap} slots (α = ${lf}, max ${maxLF})`,
      probeStats: `Max Cluster: ${maxCluster} | Avg Probe Dist: ${avgDist}`,
      entries: entries.length ? entries.join(', ') : '(empty)'
    };
  }

  lpb.isPrime = isPrime;
  lpb.nextPrime = nextPrime;
  lpb.hashDetails = hashDetails;
  lpb.probeDistance = probeDistance;
  lpb.getMaxCluster = getMaxCluster;
  lpb.cloneEntry = cloneEntry;
  lpb.cloneTableState = cloneTableState;
  lpb.emptyLPBMeta = emptyLPBMeta;
  lpb.emitLPBSnapshot = emitLPBSnapshot;
  lpb.LinearProbingHashBag = LinearProbingHashBag;
  lpb.formatStats = formatStats;
})(globalThis);
