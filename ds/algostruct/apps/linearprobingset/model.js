(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lps = (domains.linearprobingset = domains.linearprobingset || {});

  const hashCommon = AlgoStruct.families.hash;
  const { isPrime, nextPrime } = hashCommon;

  function hashDetails(elem, cap) {
    return hashCommon.hashDetails(elem, cap, { verboseMask: false });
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

  function cloneTableState(state) {
    return {
      table: [...(state?.table || [])],
      size: state?.size ?? 0,
      capacity: state?.capacity ?? 11,
      maxLoadFactor: state?.maxLoadFactor ?? 0.5
    };
  }

  function emptyLPSMeta(overrides = {}) {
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
      shiftArrow: null,
      flyingMove: null,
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

  function emitLPSSnapshot(recorder, tableData, options = {}) {
    const { text = '', pause = 0, speed, speedScale, ...metaOverrides } = options;
    const isFlying = Boolean(
      (metaOverrides.rehashMode && metaOverrides.phase === 'FLYING') || metaOverrides.flyingMove
    );
    const meta = emptyLPSMeta({
      ...metaOverrides,
      probeArrows: metaOverrides.probeArrows ? metaOverrides.probeArrows.map(a => ({ ...a })) : [],
      processedIndices: metaOverrides.processedIndices ? [...metaOverrides.processedIndices] : [],
      oldTable: metaOverrides.oldTable ? [...metaOverrides.oldTable] : null,
      flyingMove: metaOverrides.flyingMove ? { ...metaOverrides.flyingMove } : null,
      flyingNode: metaOverrides.flyingNode ? { ...metaOverrides.flyingNode } : null,
      shiftArrow: metaOverrides.shiftArrow ? { ...metaOverrides.shiftArrow } : null,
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

  class LinearProbingHashSet {
    constructor(capacity = 11, maxLoadFactor = 0.5, initialData = null) {
      if (initialData) {
        this.capacity = initialData.capacity ?? capacity;
        this.table = [...(initialData.table || new Array(this.capacity).fill(null))];
        this.size = initialData.size ?? this.table.filter(v => v !== null).length;
        this.maxLoadFactor = initialData.maxLoadFactor ?? maxLoadFactor;
      } else {
        this.capacity = capacity;
        this.table = new Array(capacity).fill(null);
        this.size = 0;
        this.maxLoadFactor = maxLoadFactor;
      }
      this.probePath = [];
    }

    loadFactor() {
      return this.size / this.capacity;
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
      return getMaxCluster(this.table, this.size, this.capacity);
    }

    getSnapshotData() {
      return {
        table: [...this.table],
        size: this.size,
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
      this.probePath = [];
    }

    cleanUp(recorder, text = 'Ready.') {
      emitLPSSnapshot(recorder, this.getSnapshotData(), {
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
        if (this.table[idx] === target) return idx;
        idx = this.advance(idx);
        steps++;
        if (steps >= this.capacity) break;
      }
      return -1;
    }

    insert(rawElem, recorder) {
      const elem = String(rawElem);
      let mutated = false;
      const existingIdx = this.findIndexSilent(elem);
      if (existingIdx === -1 && (this.loadFactor() > this.maxLoadFactor || this.size >= this.capacity)) {
        this.rehash(recorder);
        mutated = true;
      }

      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(elem);
      let idx = initialIdx;
      let steps = 0;

      emitLPSSnapshot(recorder, this.getSnapshotData(), {
        text: `Insert '${elem}' · Hash: ${desc}`,
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        if (this.table[idx] === elem) {
          this.table[idx] = elem;
          emitLPSSnapshot(recorder, this.getSnapshotData(), {
            text: `Element '${elem}' already present at [${idx}]: updating in place (size stays ${this.size}).`,
            highlightIdx: idx,
            update: true,
            hashCalc: { key: elem, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            pause: true
          });
          this.cleanUp(recorder, `Updated '${elem}'. Ready.`);
          return { changed: mutated, updated: true, index: idx };
        }

        emitLPSSnapshot(recorder, this.getSnapshotData(), {
          text: `Collision at ${idx} ('${this.table[idx]}'). Probing next...`,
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
          const nested = this.insert(elem, recorder);
          return { changed: true, updated: nested.updated, index: nested.index };
        }
      }

      this.table[idx] = elem;
      this.size++;

      emitLPSSnapshot(recorder, this.getSnapshotData(), {
        text: `Inserted '${elem}' into set at index ${idx}.`,
        highlightIdx: idx,
        hit: true,
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });

      this.cleanUp(recorder, `Inserted '${elem}'. Ready.`);
      return { changed: true, updated: false, index: idx };
    }

    rehash(recorder) {
      const oldTable = [...this.table];
      const oldCapacity = this.capacity;
      this.capacity = nextPrime(this.capacity * 2);
      this.table = new Array(this.capacity).fill(null);

      emitLPSSnapshot(recorder, this.getSnapshotData(), {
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
          const elem = oldTable[i];
          let newIdx = this.hash(elem);
          while (this.table[newIdx] !== null) {
            newIdx = this.advance(newIdx);
          }
          this.table[newIdx] = elem;

          emitLPSSnapshot(recorder, this.getSnapshotData(), {
            text: `Rehashing '${elem}': ${i} -> ${newIdx}`,
            rehashMode: true,
            phase: 'FLYING',
            oldTable,
            oldCapacity,
            processedIndices: [...processedIndices],
            flyingNode: { key: elem, fromIdx: i, toIdx: newIdx }
          });
          processedIndices.push(i);
        }
      }

      this.resetProbePath();
      emitLPSSnapshot(recorder, this.getSnapshotData(), {
        text: `Rehashing complete. New capacity: ${this.capacity}.`,
        isCleanup: true,
        pause: true
      });
    }

    contains(rawElem, recorder) {
      const elem = String(rawElem);
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(elem);
      let idx = initialIdx;
      let steps = 0;

      emitLPSSnapshot(recorder, this.getSnapshotData(), {
        text: `contains('${elem}'). Hash: ${desc}`,
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        if (this.table[idx] === elem) {
          const dist = this.probeDistance(initialIdx, idx);
          emitLPSSnapshot(recorder, this.getSnapshotData(), {
            text: `contains('${elem}') -> true (index ${idx}, dist = +${dist}).`,
            highlightIdx: idx,
            hit: true,
            hashCalc: { key: elem, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            pause: true
          });
          this.cleanUp(recorder, `contains('${elem}') = true. Ready.`);
          return true;
        }
        emitLPSSnapshot(recorder, this.getSnapshotData(), {
          text: `Probing index ${idx} ('${this.table[idx]}')...`,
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

      emitLPSSnapshot(recorder, this.getSnapshotData(), {
        text: `Index ${idx} is null. contains('${elem}') -> false.`,
        highlightIdx: idx,
        miss: true,
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });
      this.cleanUp(recorder, `contains('${elem}') = false. Ready.`);
      return false;
    }

    delete(rawElem, recorder, mode = 'rehashCluster') {
      const elem = String(rawElem);
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(elem);
      let idx = initialIdx;
      let steps = 0;
      let foundIndex = -1;

      emitLPSSnapshot(recorder, this.getSnapshotData(), {
        text: `Searching '${elem}' to delete. Hash: ${desc}`,
        hashCalc: { key: elem, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        if (this.table[idx] === elem) {
          foundIndex = idx;
          break;
        }
        emitLPSSnapshot(recorder, this.getSnapshotData(), {
          text: `Checking index ${idx} ('${this.table[idx]}')...`,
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
        emitLPSSnapshot(recorder, this.getSnapshotData(), {
          text: `Index ${idx} is null. '${elem}' not found in set.`,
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

      emitLPSSnapshot(recorder, this.getSnapshotData(), {
        text: `Found '${elem}' at index ${foundIndex}. Removing from set...`,
        highlightIdx: foundIndex,
        hit: true,
        hashCalc: { key: elem, hash: initialIdx },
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
          emitLPSSnapshot(recorder, this.getSnapshotData(), {
            text: `Hole at index ${emptyIndex}. Scanning cluster for elements to shift back...`,
            holeIdx: emptyIndex,
            pause: true
          });

          let currentIndex = emptyIndex;
          let elemToShift = null;
          let elemToShiftHash = 0;
          let clusterEnded = false;

          while (true) {
            currentIndex = this.advance(currentIndex);
            elemToShift = this.table[currentIndex];

            if (elemToShift === null) {
              emitLPSSnapshot(recorder, this.getSnapshotData(), {
                text: `Reached empty slot at ${currentIndex}. Cluster repair complete.`,
                holeIdx: emptyIndex,
                highlightIdx: currentIndex,
                miss: true,
                pause: true
              });
              clusterEnded = true;
              break;
            }

            elemToShiftHash = this.hash(elemToShift);
            const dEmpty = this.probeDistance(elemToShiftHash, emptyIndex);
            const dCurr = this.probeDistance(elemToShiftHash, currentIndex);

            if (dEmpty >= dCurr) {
              emitLPSSnapshot(recorder, this.getSnapshotData(), {
                text: `'${elemToShift}' (hash=${elemToShiftHash}): dist(hole ${emptyIndex})=${dEmpty} >= dist(cur ${currentIndex})=${dCurr} -> safe, skip.`,
                holeIdx: emptyIndex,
                highlightIdx: currentIndex,
                probeCheck: true,
                hashCalc: { key: elemToShift, hash: elemToShiftHash }
              });
            } else {
              emitLPSSnapshot(recorder, this.getSnapshotData(), {
                text: `'${elemToShift}' (hash=${elemToShiftHash}): dist(hole ${emptyIndex})=${dEmpty} < dist(cur ${currentIndex})=${dCurr} -> must shift back!`,
                holeIdx: emptyIndex,
                highlightIdx: currentIndex,
                probeCheck: true,
                hashCalc: { key: elemToShift, hash: elemToShiftHash },
                shiftArrow: { from: currentIndex, to: emptyIndex },
                pause: true
              });
              break;
            }
          }

          if (clusterEnded) break;

          this.table[emptyIndex] = elemToShift;
          this.table[currentIndex] = null;

          emitLPSSnapshot(recorder, this.getSnapshotData(), {
            text: `Shifting '${elemToShift}' from ${currentIndex} back to ${emptyIndex}...`,
            holeIdx: emptyIndex,
            hashCalc: { key: elemToShift, hash: elemToShiftHash },
            shiftArrow: { from: currentIndex, to: emptyIndex },
            flyingMove: { key: elemToShift, fromIdx: currentIndex, toIdx: emptyIndex }
          });

          emitLPSSnapshot(recorder, this.getSnapshotData(), {
            text: `Shifted '${elemToShift}' from ${currentIndex} back to ${emptyIndex}.`,
            highlightIdx: emptyIndex,
            hit: true,
            holeIdx: currentIndex,
            hashCalc: { key: elemToShift, hash: elemToShiftHash },
            pause: true
          });

          emptyIndex = currentIndex;
        }
      } else {
        this.table[foundIndex] = null;
        this.size--;
        let cur = this.advance(foundIndex);

        while (this.table[cur] !== null) {
          const elemToRelocate = this.table[cur];
          this.table[cur] = null;
          const h = this.hash(elemToRelocate);

          emitLPSSnapshot(recorder, this.getSnapshotData(), {
            text: `Re-inserting '${elemToRelocate}' (was at ${cur}). Hash = ${h}.`,
            holeIdx: cur,
            hashCalc: { key: elemToRelocate, hash: h },
            startProbeIdx: h
          });

          let dest = h;
          const path = [];
          while (this.table[dest] !== null) {
            const next = this.advance(dest);
            path.push({ from: dest, to: next });
            dest = next;
          }
          this.table[dest] = elemToRelocate;

          emitLPSSnapshot(recorder, this.getSnapshotData(), {
            text: `Moving '${elemToRelocate}' from ${cur} to ${dest}...`,
            holeIdx: cur,
            hashCalc: { key: elemToRelocate, hash: h },
            probeArrows: path,
            startProbeIdx: h,
            flyingMove: { key: elemToRelocate, fromIdx: cur, toIdx: dest }
          });

          emitLPSSnapshot(recorder, this.getSnapshotData(), {
            text: `Relocated '${elemToRelocate}' to ${dest}.`,
            highlightIdx: dest,
            hit: true,
            hashCalc: { key: elemToRelocate, hash: h },
            probeArrows: path,
            startProbeIdx: h,
            pause: true
          });

          cur = this.advance(cur);
        }
      }

      this.cleanUp(recorder, `Deleted '${elem}'. Ready.`);
      return true;
    }

    iterate(recorder) {
      this.resetProbePath();
      const visited = [];
      let currentIndex = 0;
      let yielded = 0;

      emitLPSSnapshot(recorder, this.getSnapshotData(), {
        text: 'Iterator created: index = 0, yielded = 0.',
        iterator: { currentIndex, yielded, visited: [] },
        pause: true
      });

      if (this.size === 0) {
        emitLPSSnapshot(recorder, this.getSnapshotData(), {
          text: 'hasNext() -> false (yielded = 0 == size = 0). Set is empty.',
          iterator: { currentIndex, yielded, visited: [] },
          pause: true
        });
      } else {
        while (yielded < this.size && currentIndex < this.capacity) {
          if (this.table[currentIndex] === null) {
            emitLPSSnapshot(recorder, this.getSnapshotData(), {
              text: `elements[${currentIndex}] is null — skipping (index -> ${currentIndex + 1}).`,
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
          } else {
            const elem = this.table[currentIndex];
            visited.push(elem);
            emitLPSSnapshot(recorder, this.getSnapshotData(), {
              text: `next() yields '${elem}' from elements[${currentIndex}].`,
              highlightIdx: currentIndex,
              hit: false,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                yielded,
                visited: [...visited],
                activeKey: elem
              },
              pause: true
            });

            emitLPSSnapshot(recorder, this.getSnapshotData(), {
              text: `Advancing iterator: yielded -> ${yielded + 1}, index -> ${currentIndex + 1}.`,
              highlightIdx: currentIndex,
              hit: false,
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
            emitLPSSnapshot(recorder, this.getSnapshotData(), {
              text: hasMore
                ? `hasNext() -> true (yielded ${yielded} < size ${this.size}).`
                : `hasNext() -> false (yielded ${yielded} == size ${this.size}). Yielded: {${visited.join(', ')}}.`,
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

      emitLPSSnapshot(recorder, this.getSnapshotData(), {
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
          ? `Iterated ${visited.length} element(s): {${visited.join(', ')}}. Ready.`
          : 'Iterated 0 elements (empty set). Ready.'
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
      if (table[i] !== null && table[i] !== undefined) {
        const d = hashDetails(table[i], cap);
        const dist = probeDistance(d.idx, i, cap);
        totalDist += dist;
        entries.push(`[${i}]='${table[i]}'(h:${d.idx}, d:${dist})`);
      }
    }
    const avgDist = size > 0 ? (totalDist / size).toFixed(2) : '0.00';

    return {
      summary: `Size: ${size}/${cap} | Load Factor: ${lf} (max ${maxLF}) | Max Cluster: ${maxCluster}`,
      loadStats: `${size}/${cap} (α = ${lf}, max ${maxLF})`,
      probeStats: `Max Cluster: ${maxCluster} | Avg Probe Dist: ${avgDist}`,
      elements: entries.length ? entries.join(', ') : '∅'
    };
  }

  lps.isPrime = isPrime;
  lps.nextPrime = nextPrime;
  lps.hashDetails = hashDetails;
  lps.probeDistance = probeDistance;
  lps.getMaxCluster = getMaxCluster;
  lps.cloneTableState = cloneTableState;
  lps.emptyLPSMeta = emptyLPSMeta;
  lps.emitLPSSnapshot = emitLPSSnapshot;
  lps.LinearProbingHashSet = LinearProbingHashSet;
  lps.formatStats = formatStats;
})(globalThis);
