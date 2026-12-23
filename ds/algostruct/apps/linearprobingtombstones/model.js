(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpt = (domains.linearprobingtombstones = domains.linearprobingtombstones || {});

  const hashCommon = AlgoStruct.families.hash;
  const { isPrime, nextPrime } = hashCommon;

  // Unique sentinel object so users can safely insert literal strings like "DEL" or "TOMBSTONE"
  const TOMBSTONE = Object.freeze({ __tombstone: true });

  function isTombstone(slot) {
    return Boolean(slot && typeof slot === 'object' && slot.__tombstone === true);
  }

  function isOccupied(slot) {
    return slot !== null && slot !== undefined && !isTombstone(slot);
  }

  function cloneSlot(slot) {
    if (isTombstone(slot)) return TOMBSTONE;
    return slot === undefined ? null : slot;
  }

  function hashDetails(key, cap) {
    return hashCommon.hashDetails(key, cap, { verboseMask: false });
  }

  function probeDistance(hashValue, index, capacity) {
    const dist = (index - hashValue) % capacity;
    return dist < 0 ? dist + capacity : dist;
  }

  function countSlots(table) {
    let size = 0;
    let tombstones = 0;
    for (const slot of table || []) {
      if (isTombstone(slot)) tombstones++;
      else if (slot !== null && slot !== undefined) size++;
    }
    return { size, tombstones };
  }

  // Tombstones do NOT break probe chains, so clusters include both active keys and tombstones.
  function getMaxCluster(table, size, tombstones, capacity) {
    const nonNull = size + tombstones;
    if (nonNull === 0) return 0;
    if (nonNull >= capacity) return capacity;
    const firstNull = table.findIndex(s => s === null || s === undefined);
    if (firstNull === -1) return capacity;
    let maxRun = 0;
    let run = 0;
    for (let offset = 1; offset <= capacity; offset++) {
      const idx = (firstNull + offset) % capacity;
      const s = table[idx];
      if (s !== null && s !== undefined) {
        run++;
        if (run > maxRun) maxRun = run;
      } else {
        run = 0;
      }
    }
    return maxRun;
  }

  function cloneTableState(state) {
    const table = (state?.table || []).map(cloneSlot);
    const counted = countSlots(table);
    return {
      table,
      size: state?.size ?? counted.size,
      tombstones: state?.tombstones ?? counted.tombstones,
      capacity: state?.capacity ?? 11,
      maxLoadFactor: state?.maxLoadFactor ?? 0.5
    };
  }

  function emptyLPTMeta(overrides = {}) {
    return {
      hashCalc: null,
      probeArrows: [],
      startProbeIdx: undefined,
      highlightIdx: undefined,
      firstTombstoneIdx: undefined,
      tombstonePlaced: false,
      tombstoneSkip: false,
      reusedTombstone: false,
      reuseArrow: null,
      hit: false,
      update: false,
      miss: false,
      probeCheck: false,
      rehashMode: false,
      purgeInPlace: false,
      phase: null,
      oldTable: null,
      oldCapacity: 0,
      rehashReason: null,
      processedIndices: [],
      discardedIndices: [],
      flyingNode: null,
      clusterAnim: null,
      iterator: null,
      isCleanup: false,
      ...overrides
    };
  }

  function emitLPTSnapshot(recorder, tableData, options = {}) {
    const { text = '', pause = 0, speed, speedScale, ...metaOverrides } = options;
    const isFlying = Boolean(metaOverrides.rehashMode && metaOverrides.phase === 'FLYING');
    const meta = emptyLPTMeta({
      ...metaOverrides,
      probeArrows: metaOverrides.probeArrows ? metaOverrides.probeArrows.map(a => ({ ...a })) : [],
      processedIndices: metaOverrides.processedIndices ? [...metaOverrides.processedIndices] : [],
      discardedIndices: metaOverrides.discardedIndices ? [...metaOverrides.discardedIndices] : [],
      oldTable: metaOverrides.oldTable ? metaOverrides.oldTable.map(cloneSlot) : null,
      flyingNode: metaOverrides.flyingNode ? { ...metaOverrides.flyingNode } : null,
      clusterAnim: metaOverrides.clusterAnim ? { ...metaOverrides.clusterAnim } : null,
      reuseArrow: metaOverrides.reuseArrow ? { ...metaOverrides.reuseArrow } : null,
      hashCalc: metaOverrides.hashCalc ? { ...metaOverrides.hashCalc } : null,
      iterator: metaOverrides.iterator
        ? {
            ...metaOverrides.iterator,
            visited: metaOverrides.iterator.visited ? [...metaOverrides.iterator.visited] : []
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

  class LinearProbingTombstonesHashTable {
    constructor(capacity = 11, maxLoadFactor = 0.5, initialData = null) {
      if (initialData) {
        this.capacity = initialData.capacity ?? capacity;
        this.table = (initialData.table || new Array(this.capacity).fill(null)).map(cloneSlot);
        const counted = countSlots(this.table);
        this.size = initialData.size ?? counted.size;
        this.tombstones = initialData.tombstones ?? counted.tombstones;
        this.maxLoadFactor = initialData.maxLoadFactor ?? maxLoadFactor;
      } else {
        this.capacity = capacity;
        this.table = new Array(capacity).fill(null);
        this.size = 0;
        this.tombstones = 0;
        this.maxLoadFactor = maxLoadFactor;
      }
      this.probePath = [];
    }

    loadFactor() {
      return this.size / this.capacity;
    }

    effectiveLoadFactor() {
      return (this.size + this.tombstones) / this.capacity;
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
      return getMaxCluster(this.table, this.size, this.tombstones, this.capacity);
    }

    getSnapshotData() {
      return {
        table: this.table.map(cloneSlot),
        size: this.size,
        tombstones: this.tombstones,
        capacity: this.capacity,
        maxLoadFactor: this.maxLoadFactor
      };
    }

    resetProbePath() {
      this.probePath = [];
    }

    clear() {
      this.table = new Array(this.capacity).fill(null);
      this.size = 0;
      this.tombstones = 0;
      this.probePath = [];
    }

    cleanUp(recorder, text = 'Ready.') {
      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text,
        probeArrows: [],
        isCleanup: true
      });
    }

    findIndexSilent(key) {
      const start = this.hash(key);
      let idx = start;
      let steps = 0;
      while (this.table[idx] !== null && this.table[idx] !== undefined) {
        if (this.table[idx] === key) return idx;
        idx = this.advance(idx);
        steps++;
        if (steps >= this.capacity) break;
      }
      return -1;
    }

    relocateKeyInPlace(cur, recorder, discardedIndices, extraMeta = {}) {
      const keyToRelocate = this.table[cur];
      const { idx: h, desc } = this.hashDetails(keyToRelocate);
      const baseMeta = {
        purgeInPlace: true,
        rehashReason: 'purge',
        discardedIndices: [...discardedIndices],
        ...extraMeta
      };

      // Highlight the cluster element in yellow while still attached
      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        ...baseMeta,
        text: `Cluster key '${keyToRelocate}' at [${cur}] must be re-inserted.`,
        clusterAnim: { key: keyToRelocate, idx: cur, stage: 'markYellow' },
        pause: 0.35,
        speed: 0.85
      });

      // Disconnect from cell (cell temporarily set to null)
      this.table[cur] = null;
      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        ...baseMeta,
        text: `Disconnected '${keyToRelocate}': keys[${cur}] temporarily set to null.`,
        holeIdx: cur,
        clusterAnim: { key: keyToRelocate, idx: cur, stage: 'disconnect' },
        pause: 0.25,
        speed: 0.7
      });

      // Lower the yellow key box vertically below the table
      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        ...baseMeta,
        text: `Lowering '${keyToRelocate}' to recalculate its slot...`,
        holeIdx: cur,
        clusterAnim: { key: keyToRelocate, idx: cur, stage: 'dropDown' },
        pause: 0.14,
        speed: 0.55
      });

      // Show hash box and probe arrows while the key waits underneath
      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        ...baseMeta,
        text: `Recomputing hash for '${keyToRelocate}': ${desc}`,
        holeIdx: cur,
        hashCalc: { key: keyToRelocate, hash: h },
        probeArrows: [],
        startProbeIdx: h,
        clusterAnim: { key: keyToRelocate, idx: cur, stage: 'holdBottom' },
        pause: 0.32,
        speed: 0.85
      });

      let dest = h;
      const path = [];
      let probeSteps = 0;
      while (this.table[dest] !== null && probeSteps < this.capacity) {
        emitLPTSnapshot(recorder, this.getSnapshotData(), {
          ...baseMeta,
          text: `Probing index ${dest} ('${this.table[dest]}'). Occupied -> next...`,
          holeIdx: cur,
          highlightIdx: dest,
          probeCheck: true,
          hashCalc: { key: keyToRelocate, hash: h },
          probeArrows: [...path],
          startProbeIdx: h,
          clusterAnim: { key: keyToRelocate, idx: cur, stage: 'holdBottom' },
          pause: 0.26,
          speed: 0.85
        });
        const next = this.advance(dest);
        path.push({ from: dest, to: next });
        dest = next;
        probeSteps++;
      }

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        ...baseMeta,
        text:
          dest === cur
            ? `'${keyToRelocate}' stays at its original index ${dest}.`
            : `Found earlier free slot ${dest} for '${keyToRelocate}' (was at ${cur}).`,
        holeIdx: cur,
        highlightIdx: dest,
        hit: true,
        hashCalc: { key: keyToRelocate, hash: h },
        probeArrows: [...path],
        startProbeIdx: h,
        clusterAnim: { key: keyToRelocate, idx: cur, stage: 'holdBottom' },
        pause: 0.35,
        speed: 0.85
      });

      this.table[dest] = keyToRelocate;

      if (dest === cur) {
        emitLPTSnapshot(recorder, this.getSnapshotData(), {
          ...baseMeta,
          text: `Returning '${keyToRelocate}' vertically to index ${dest}...`,
          holeIdx: cur,
          hashCalc: { key: keyToRelocate, hash: h },
          probeArrows: [...path],
          startProbeIdx: h,
          clusterAnim: { key: keyToRelocate, idx: cur, fromIdx: cur, toIdx: dest, stage: 'riseSame' },
          pause: 0.12,
          speed: 0.55
        });
      } else {
        emitLPTSnapshot(recorder, this.getSnapshotData(), {
          ...baseMeta,
          text: `Moving '${keyToRelocate}' along curve from ${cur} to ${dest}...`,
          holeIdx: cur,
          hashCalc: { key: keyToRelocate, hash: h },
          probeArrows: [...path],
          startProbeIdx: h,
          clusterAnim: { key: keyToRelocate, idx: dest, fromIdx: cur, toIdx: dest, stage: 'curveMove' },
          pause: 0.12,
          speed: 0.45
        });
      }

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        ...baseMeta,
        text: `Reconnected '${keyToRelocate}' at index ${dest}.`,
        highlightIdx: dest,
        hit: true,
        hashCalc: { key: keyToRelocate, hash: h },
        probeArrows: [...path],
        startProbeIdx: h,
        clusterAnim: { key: keyToRelocate, idx: dest, fromIdx: cur, toIdx: dest, stage: 'reconnect' },
        pause: 0.42,
        speed: 0.65
      });
    }

    purgeTombstonesInPlace(recorder, reason = 'manual') {
      const oldSize = this.size;
      const oldTombstones = this.tombstones;
      const cap = this.capacity;
      const tombIndices = [];
      for (let i = 0; i < cap; i++) {
        if (isTombstone(this.table[i])) tombIndices.push(i);
      }

      const introMsg =
        reason === 'tombstones'
          ? `Effective α = (${oldSize}+${oldTombstones})/${cap} = ${((oldSize + oldTombstones) / cap).toFixed(2)} > ${this.maxLoadFactor}. Pruning ${oldTombstones} tombstone(s) in place...`
          : `Pruning ${oldTombstones} tombstone(s) in place (capacity stays ${cap})...`;

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: introMsg,
        purgeInPlace: true,
        rehashReason: 'purge',
        discardedIndices: [],
        pause: 0.4,
        speed: 0.9
      });

      const discardedIndices = [];

      // 1. Disconnect and fade out every tombstone (DEL -> null) directly in the array
      for (const tIdx of tombIndices) {
        this.table[tIdx] = null;
        this.tombstones--;
        discardedIndices.push(tIdx);

        emitLPTSnapshot(recorder, this.getSnapshotData(), {
          text: `Disconnected tombstone (DEL) and set keys[${tIdx}] = null.`,
          holeIdx: tIdx,
          purgeInPlace: true,
          rehashReason: 'purge',
          discardedIndices: [...discardedIndices],
          clusterAnim: { key: 'DEL', idx: tIdx, isTombstone: true, stage: 'tombstoneDisconnect' },
          pause: 0.25,
          speed: 0.7
        });

        emitLPTSnapshot(recorder, this.getSnapshotData(), {
          text: `Removed tombstone (DEL) from index ${tIdx}.`,
          holeIdx: tIdx,
          purgeInPlace: true,
          rehashReason: 'purge',
          discardedIndices: [...discardedIndices],
          clusterAnim: { key: 'DEL', idx: tIdx, isTombstone: true, stage: 'tombstoneFade' },
          pause: 0.22,
          speed: 0.65
        });
      }

      // 2. Re-insert every key sitting in the cluster run immediately after each cleared tombstone
      for (const tIdx of tombIndices) {
        let cur = this.advance(tIdx);
        let guard = 0;
        while (isOccupied(this.table[cur]) && guard < cap) {
          guard++;
          this.relocateKeyInPlace(cur, recorder, discardedIndices);
          cur = this.advance(cur);
        }
      }

      // 3. Safety pass: guarantee every active key is reachable from its home hash (handles wrap-around / multi-hole gaps)
      let safetyGuard = 0;
      const maxSafety = cap * cap;
      while (safetyGuard < maxSafety) {
        let brokenIdx = -1;
        for (let i = 0; i < cap; i++) {
          if (isOccupied(this.table[i]) && this.findIndexSilent(this.table[i]) !== i) {
            brokenIdx = i;
            break;
          }
        }
        if (brokenIdx === -1) break;
        safetyGuard++;
        this.relocateKeyInPlace(brokenIdx, recorder, discardedIndices);
      }

      this.resetProbePath();
      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: `Pruning complete. Removed ${oldTombstones} tombstone(s) in place; capacity stays ${cap}.`,
        isCleanup: true,
        pause: true
      });
    }

    insert(key, recorder) {
      let mutated = false;
      if (this.effectiveLoadFactor() > this.maxLoadFactor) {
        const reason = this.loadFactor() > this.maxLoadFactor ? 'load' : 'tombstones';
        this.rehash(recorder, reason);
        mutated = true;
      }

      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let steps = 0;
      let firstTombstone = -1;

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: `Hash: ${desc}`,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        const slot = this.table[idx];
        if (isTombstone(slot)) {
          if (firstTombstone === -1) {
            firstTombstone = idx;
            emitLPTSnapshot(recorder, this.getSnapshotData(), {
              text: `Tombstone (DEL) at ${idx}: remembering first reusable slot, continuing probe to check for duplicate '${key}'...`,
              highlightIdx: idx,
              probeCheck: true,
              tombstoneSkip: true,
              firstTombstoneIdx: firstTombstone,
              hashCalc: { key, hash: initialIdx },
              probeArrows: [...this.probePath],
              startProbeIdx: initialIdx,
              pause: true
            });
          } else {
            emitLPTSnapshot(recorder, this.getSnapshotData(), {
              text: `Tombstone (DEL) at ${idx} (already saved ${firstTombstone}). Continuing probe...`,
              highlightIdx: idx,
              probeCheck: true,
              tombstoneSkip: true,
              firstTombstoneIdx: firstTombstone,
              hashCalc: { key, hash: initialIdx },
              probeArrows: [...this.probePath],
              startProbeIdx: initialIdx
            });
          }
        } else if (slot === key) {
          this.table[idx] = key;
          emitLPTSnapshot(recorder, this.getSnapshotData(), {
            text: `Key '${key}' already exists at ${idx}: updating in place (size stays ${this.size}, saved tombstone not reused).`,
            highlightIdx: idx,
            update: true,
            firstTombstoneIdx: firstTombstone !== -1 ? firstTombstone : undefined,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            pause: true
          });
          this.cleanUp(recorder, `Updated '${key}'. Ready.`);
          return { changed: mutated, updated: true, reusedTombstone: false, index: idx };
        } else {
          emitLPTSnapshot(recorder, this.getSnapshotData(), {
            text: `Collision at ${idx} ('${slot}'). Probing next...`,
            highlightIdx: idx,
            probeCheck: true,
            firstTombstoneIdx: firstTombstone !== -1 ? firstTombstone : undefined,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx
          });
        }

        const nextIdx = this.advance(idx);
        this.probePath.push({ from: idx, to: nextIdx });
        idx = nextIdx;
        steps++;
        if (steps >= this.capacity) {
          if (firstTombstone !== -1) break;
          this.rehash(recorder, 'full');
          const nested = this.insert(key, recorder);
          return {
            changed: true,
            updated: nested.updated,
            reusedTombstone: nested.reusedTombstone,
            index: nested.index
          };
        }
      }

      if (firstTombstone !== -1) {
        const stopReason = steps >= this.capacity
          ? 'Completed full cycle without finding duplicate'
          : `Reached null at ${idx} (no duplicate)`;
        emitLPTSnapshot(recorder, this.getSnapshotData(), {
          text: `${stopReason}. Reusing saved tombstone at index ${firstTombstone}...`,
          highlightIdx: idx,
          firstTombstoneIdx: firstTombstone,
          reuseArrow: idx !== firstTombstone ? { from: idx, to: firstTombstone } : null,
          hashCalc: { key, hash: initialIdx },
          probeArrows: [...this.probePath],
          startProbeIdx: initialIdx,
          pause: true
        });

        this.table[firstTombstone] = key;
        this.tombstones--;
        this.size++;

        emitLPTSnapshot(recorder, this.getSnapshotData(), {
          text: `Inserted '${key}' into reused tombstone at index ${firstTombstone} (tombstones -> ${this.tombstones}).`,
          highlightIdx: firstTombstone,
          hit: true,
          reusedTombstone: true,
          hashCalc: { key, hash: initialIdx },
          probeArrows: [...this.probePath],
          startProbeIdx: initialIdx,
          pause: true
        });

        this.cleanUp(recorder, `Inserted '${key}' (reused tombstone [${firstTombstone}]). Ready.`);
        return { changed: true, updated: false, reusedTombstone: true, index: firstTombstone };
      }

      this.table[idx] = key;
      this.size++;

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: `Inserted '${key}' at empty slot ${idx}.`,
        highlightIdx: idx,
        hit: true,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });

      this.cleanUp(recorder, `Inserted '${key}'. Ready.`);
      return { changed: true, updated: false, reusedTombstone: false, index: idx };
    }

    rehash(recorder, reason = 'manual') {
      const oldTable = this.table.map(cloneSlot);
      const oldCapacity = this.capacity;
      const oldSize = this.size;
      const oldTombstones = this.tombstones;
      const activeLF = oldSize / oldCapacity;
      const purgeInPlace = oldTombstones > 0 && activeLF <= this.maxLoadFactor;

      if (purgeInPlace) {
        this.purgeTombstonesInPlace(recorder, reason);
        return;
      }

      this.capacity = nextPrime(oldCapacity * 2);
      this.table = new Array(this.capacity).fill(null);
      this.tombstones = 0;

      const reasonMsg =
        reason === 'tombstones'
          ? `Effective α = (${oldSize}+${oldTombstones})/${oldCapacity} = ${((oldSize + oldTombstones) / oldCapacity).toFixed(2)} > ${this.maxLoadFactor}. Rehashing ${oldCapacity} -> ${this.capacity}...`
          : reason === 'load'
            ? `Active α = ${oldSize}/${oldCapacity} = ${activeLF.toFixed(2)} > ${this.maxLoadFactor}. Rehashing ${oldCapacity} -> ${this.capacity}...`
            : reason === 'full'
              ? `No empty slots left. Rehashing ${oldCapacity} -> ${this.capacity}...`
              : `Manual rehash (${oldCapacity} -> ${this.capacity})...`;

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: reasonMsg,
        rehashMode: true,
        phase: 'SETUP',
        oldTable,
        oldCapacity,
        rehashReason: 'grow',
        processedIndices: [],
        discardedIndices: [],
        pause: true
      });

      const processedIndices = [];
      const discardedIndices = [];

      for (let i = 0; i < oldCapacity; i++) {
        const slot = oldTable[i];
        if (slot === null || slot === undefined) continue;

        if (isTombstone(slot)) {
          discardedIndices.push(i);
          emitLPTSnapshot(recorder, this.getSnapshotData(), {
            text: `Discarding tombstone at index ${i} (not copied to new table).`,
            rehashMode: true,
            phase: 'DISCARD',
            oldTable,
            oldCapacity,
            rehashReason: 'grow',
            processedIndices: [...processedIndices],
            discardedIndices: [...discardedIndices],
            pause: true
          });
          continue;
        }

        const key = slot;
        let newIdx = this.hash(key);
        while (this.table[newIdx] !== null) {
          newIdx = this.advance(newIdx);
        }
        this.table[newIdx] = key;

        emitLPTSnapshot(recorder, this.getSnapshotData(), {
          text: `Rehashing '${key}': ${i} -> ${newIdx}`,
          rehashMode: true,
          phase: 'FLYING',
          oldTable,
          oldCapacity,
          rehashReason: 'grow',
          processedIndices: [...processedIndices],
          discardedIndices: [...discardedIndices],
          flyingNode: { key, fromIdx: i, toIdx: newIdx }
        });
        processedIndices.push(i);
      }

      this.resetProbePath();
      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: `Rehashing complete. Capacity: ${this.capacity}, tombstones: 0.`,
        isCleanup: true,
        pause: true
      });
    }

    search(key, recorder) {
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let steps = 0;

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: `Searching '${key}'. Hash: ${desc}`,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        const slot = this.table[idx];
        if (isTombstone(slot)) {
          emitLPTSnapshot(recorder, this.getSnapshotData(), {
            text: `Tombstone (DEL) at ${idx} — do not stop! Continuing probe...`,
            highlightIdx: idx,
            probeCheck: true,
            tombstoneSkip: true,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx
          });
        } else if (slot === key) {
          emitLPTSnapshot(recorder, this.getSnapshotData(), {
            text: `Found '${key}' at index ${idx} (probe dist = ${this.probeDistance(initialIdx, idx)}).`,
            highlightIdx: idx,
            hit: true,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            pause: true
          });
          this.cleanUp(recorder, `Found '${key}' at index ${idx}. Ready.`);
          return idx;
        } else {
          emitLPTSnapshot(recorder, this.getSnapshotData(), {
            text: `Probing index ${idx} ('${slot}')...`,
            highlightIdx: idx,
            probeCheck: true,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx
          });
        }

        const nextIdx = this.advance(idx);
        this.probePath.push({ from: idx, to: nextIdx });
        idx = nextIdx;
        steps++;
        if (steps >= this.capacity) break;
      }

      const missText = steps >= this.capacity
        ? `Scanned entire table. Key '${key}' NOT found (Miss).`
        : `Index ${idx} is null. Key '${key}' NOT found (Miss).`;

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: missText,
        highlightIdx: idx,
        miss: true,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });
      this.cleanUp(recorder, `'${key}' not found.`);
      return -1;
    }

    delete(key, recorder) {
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let steps = 0;
      let foundIndex = -1;

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: `Searching '${key}' to delete. Hash: ${desc}`,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        const slot = this.table[idx];
        if (isTombstone(slot)) {
          emitLPTSnapshot(recorder, this.getSnapshotData(), {
            text: `Skipping tombstone (DEL) at index ${idx}...`,
            highlightIdx: idx,
            probeCheck: true,
            tombstoneSkip: true,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx
          });
        } else if (slot === key) {
          foundIndex = idx;
          break;
        } else {
          emitLPTSnapshot(recorder, this.getSnapshotData(), {
            text: `Checking index ${idx} ('${slot}')...`,
            highlightIdx: idx,
            probeCheck: true,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx
          });
        }

        const nextIdx = this.advance(idx);
        this.probePath.push({ from: idx, to: nextIdx });
        idx = nextIdx;
        steps++;
        if (steps >= this.capacity) break;
      }

      if (foundIndex === -1) {
        const missText = steps >= this.capacity
          ? `Scanned entire table. Key '${key}' not found.`
          : `Index ${idx} is null. Key '${key}' not found.`;
        emitLPTSnapshot(recorder, this.getSnapshotData(), {
          text: missText,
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

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: `Found '${key}' at index ${foundIndex}. Replacing with tombstone (DEL)...`,
        highlightIdx: foundIndex,
        hit: true,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });

      this.table[foundIndex] = TOMBSTONE;
      this.size--;
      this.tombstones++;

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: `Marked index ${foundIndex} as Tombstone (DEL). Probe chain stays intact! (tombstones = ${this.tombstones})`,
        highlightIdx: foundIndex,
        tombstonePlaced: true,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });

      this.cleanUp(recorder, `Deleted '${key}' (marked [${foundIndex}] as DEL). Ready.`);
      return true;
    }

    iterate(recorder) {
      this.resetProbePath();
      const visited = [];
      let currentIndex = 0;
      let yielded = 0;

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: 'Iterator created: currentIndex = 0, yielded = 0.',
        iterator: { currentIndex, yielded, visited: [] },
        pause: true
      });

      if (this.size === 0) {
        emitLPTSnapshot(recorder, this.getSnapshotData(), {
          text: 'hasNext() -> false (yielded = 0 == size = 0). Table has no active keys.',
          iterator: { currentIndex, yielded, visited: [] },
          pause: true
        });
      } else {
        while (yielded < this.size && currentIndex < this.capacity) {
          const slot = this.table[currentIndex];
          if (slot === null || slot === undefined) {
            emitLPTSnapshot(recorder, this.getSnapshotData(), {
              text: `keys[${currentIndex}] is null — skipping (currentIndex -> ${currentIndex + 1}).`,
              highlightIdx: currentIndex,
              probeCheck: true,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                yielded,
                visited: [...visited],
                flashCurrentIndex: true
              }
            });
            currentIndex++;
          } else if (isTombstone(slot)) {
            emitLPTSnapshot(recorder, this.getSnapshotData(), {
              text: `keys[${currentIndex}] is a tombstone (DEL) — skipping (currentIndex -> ${currentIndex + 1}).`,
              highlightIdx: currentIndex,
              probeCheck: true,
              tombstoneSkip: true,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                yielded,
                visited: [...visited],
                flashCurrentIndex: true
              }
            });
            currentIndex++;
          } else {
            const key = slot;
            visited.push(key);
            emitLPTSnapshot(recorder, this.getSnapshotData(), {
              text: `next() yields '${key}' from keys[${currentIndex}].`,
              highlightIdx: currentIndex,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                yielded,
                visited: [...visited],
                activeKey: key
              },
              pause: true
            });

            emitLPTSnapshot(recorder, this.getSnapshotData(), {
              text: `Advancing iterator: yielded -> ${yielded + 1}, currentIndex -> ${currentIndex + 1}.`,
              highlightIdx: currentIndex,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                yielded,
                visited: [...visited],
                flashCurrentIndex: true,
                flashYielded: true
              }
            });

            yielded++;
            currentIndex++;

            const hasMore = yielded < this.size;
            emitLPTSnapshot(recorder, this.getSnapshotData(), {
              text: hasMore
                ? `hasNext() -> true (yielded ${yielded} < size ${this.size}).`
                : `hasNext() -> false (yielded ${yielded} == size ${this.size}). Yielded: [${visited.join(', ')}].`,
              iterator: {
                currentIndex,
                yielded,
                visited: [...visited]
              },
              pause: !hasMore
            });
          }
        }
      }

      emitLPTSnapshot(recorder, this.getSnapshotData(), {
        text: 'Iteration complete. Garbage-collecting iterator.',
        iterator: {
          currentIndex,
          yielded,
          visited: [...visited],
          cross: true
        },
        pause: true
      });

      this.cleanUp(
        recorder,
        visited.length
          ? `Iterated ${visited.length} key(s): [${visited.join(', ')}]. Ready.`
          : 'Iterated 0 active keys. Ready.'
      );
      return visited;
    }
  }

  function formatStats(domainState) {
    const cap = domainState?.capacity || 11;
    const table = domainState?.table || [];
    const counted = countSlots(table);
    const size = domainState?.size ?? counted.size;
    const tombstones = domainState?.tombstones ?? counted.tombstones;
    const maxLF = domainState?.maxLoadFactor ?? 0.5;
    const activeLF = (size / cap).toFixed(2);
    const effLF = ((size + tombstones) / cap).toFixed(2);
    const maxCluster = getMaxCluster(table, size, tombstones, cap);

    let totalDist = 0;
    const entries = [];
    for (let i = 0; i < cap; i++) {
      const slot = table[i];
      if (isTombstone(slot)) {
        entries.push(`[${i}]=DEL`);
      } else if (slot !== null && slot !== undefined) {
        const d = hashDetails(slot, cap);
        const dist = probeDistance(d.idx, i, cap);
        totalDist += dist;
        entries.push(`[${i}]='${slot}'(h:${d.idx}, d:${dist})`);
      }
    }
    const avgDist = size > 0 ? (totalDist / size).toFixed(2) : '0.00';

    return {
      summary: `Size: ${size}/${cap} | Tombstones: ${tombstones} | Eff. α: ${effLF} (max ${maxLF})`,
      loadStats: `${size}/${cap} active (α = ${activeLF}), ${tombstones} DEL (eff. α = ${effLF}, max ${maxLF})`,
      probeStats: `Max Cluster: ${maxCluster} (incl. DEL) | Avg Probe Dist: ${avgDist}`,
      entries: entries.length ? entries.join(', ') : '(empty)'
    };
  }

  lpt.TOMBSTONE = TOMBSTONE;
  lpt.isTombstone = isTombstone;
  lpt.isOccupied = isOccupied;
  lpt.isPrime = isPrime;
  lpt.nextPrime = nextPrime;
  lpt.hashDetails = hashDetails;
  lpt.probeDistance = probeDistance;
  lpt.getMaxCluster = getMaxCluster;
  lpt.cloneTableState = cloneTableState;
  lpt.emptyLPTMeta = emptyLPTMeta;
  lpt.emitLPTSnapshot = emitLPTSnapshot;
  lpt.LinearProbingTombstonesHashTable = LinearProbingTombstonesHashTable;
  lpt.formatStats = formatStats;
})(globalThis);
