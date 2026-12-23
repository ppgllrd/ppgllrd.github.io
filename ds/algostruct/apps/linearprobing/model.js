(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const linearprobing = (domains.linearprobing = domains.linearprobing || {});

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

  function cloneTableState(state) {
    return {
      table: [...(state?.table || [])],
      size: state?.size ?? 0,
      capacity: state?.capacity ?? 11,
      maxLoadFactor: state?.maxLoadFactor ?? 0.5
    };
  }

  function emptyLPMeta(overrides = {}) {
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

  function emitLPSnapshot(recorder, tableData, options = {}) {
    const { text = '', pause = 0, speed, speedScale, ...metaOverrides } = options;
    const isFlying = Boolean(
      (metaOverrides.rehashMode && metaOverrides.phase === 'FLYING') || metaOverrides.flyingMove
    );
    const meta = emptyLPMeta({
      ...metaOverrides,
      probeArrows: metaOverrides.probeArrows ? metaOverrides.probeArrows.map(a => ({ ...a })) : [],
      processedIndices: metaOverrides.processedIndices ? [...metaOverrides.processedIndices] : [],
      oldTable: metaOverrides.oldTable ? [...metaOverrides.oldTable] : null,
      flyingMove: metaOverrides.flyingMove ? { ...metaOverrides.flyingMove } : null,
      clusterAnim: metaOverrides.clusterAnim ? { ...metaOverrides.clusterAnim } : null,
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

  class LinearProbingHashTable {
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
      emitLPSnapshot(recorder, this.getSnapshotData(), {
        text,
        probeArrows: [],
        isCleanup: true
      });
    }

    insert(key, recorder) {
      let mutated = false;
      if (this.loadFactor() > this.maxLoadFactor) {
        this.rehash(recorder);
        mutated = true;
      }

      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let steps = 0;

      emitLPSnapshot(recorder, this.getSnapshotData(), {
        text: `Hash: ${desc}`,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        if (this.table[idx] === key) {
          this.table[idx] = key;
          emitLPSnapshot(recorder, this.getSnapshotData(), {
            text: `Key '${key}' found at ${idx}: updating keys[${idx}] = '${key}' (size stays ${this.size}).`,
            highlightIdx: idx,
            update: true,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            pause: true
          });
          this.cleanUp(recorder, `Updated '${key}'. Ready.`);
          return { changed: mutated, updated: true, index: idx };
        }

        emitLPSnapshot(recorder, this.getSnapshotData(), {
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
          this.rehash(recorder);
          const nested = this.insert(key, recorder);
          return { changed: true, updated: nested.updated, index: nested.index };
        }
      }

      this.table[idx] = key;
      this.size++;

      emitLPSnapshot(recorder, this.getSnapshotData(), {
        text: `Inserted '${key}' at index ${idx}.`,
        highlightIdx: idx,
        hit: true,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });

      this.cleanUp(recorder, `Inserted '${key}'. Ready.`);
      return { changed: true, updated: false, index: idx };
    }

    rehash(recorder) {
      const oldTable = [...this.table];
      const oldCapacity = this.capacity;
      this.capacity = nextPrime(this.capacity * 2);
      this.table = new Array(this.capacity).fill(null);

      emitLPSnapshot(recorder, this.getSnapshotData(), {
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

          emitLPSnapshot(recorder, this.getSnapshotData(), {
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
      emitLPSnapshot(recorder, this.getSnapshotData(), {
        text: `Rehashing complete. New capacity: ${this.capacity}.`,
        isCleanup: true,
        pause: true
      });
    }

    search(key, recorder) {
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let steps = 0;

      emitLPSnapshot(recorder, this.getSnapshotData(), {
        text: `Searching '${key}'. Hash: ${desc}`,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx
      });

      while (this.table[idx] !== null) {
        if (this.table[idx] === key) {
          emitLPSnapshot(recorder, this.getSnapshotData(), {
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
        }
        emitLPSnapshot(recorder, this.getSnapshotData(), {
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

      emitLPSnapshot(recorder, this.getSnapshotData(), {
        text: `Index ${idx} is null. Key '${key}' NOT found (Miss).`,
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

    delete(key, recorder, mode = 'rehashCluster') {
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let steps = 0;
      let foundIndex = -1;

      emitLPSnapshot(recorder, this.getSnapshotData(), {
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
        emitLPSnapshot(recorder, this.getSnapshotData(), {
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
        emitLPSnapshot(recorder, this.getSnapshotData(), {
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

      emitLPSnapshot(recorder, this.getSnapshotData(), {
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
        this.size--;
        let emptyIndex = foundIndex;

        while (true) {
          this.table[emptyIndex] = null;
          emitLPSnapshot(recorder, this.getSnapshotData(), {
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
              emitLPSnapshot(recorder, this.getSnapshotData(), {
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
              emitLPSnapshot(recorder, this.getSnapshotData(), {
                text: `'${keyToShift}' (hash=${keyToShiftHash}): dist(hole ${emptyIndex})=${dEmpty} >= dist(cur ${currentIndex})=${dCurr} -> safe, skip.`,
                holeIdx: emptyIndex,
                highlightIdx: currentIndex,
                probeCheck: true,
                hashCalc: { key: keyToShift, hash: keyToShiftHash }
              });
            } else {
              emitLPSnapshot(recorder, this.getSnapshotData(), {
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

          emitLPSnapshot(recorder, this.getSnapshotData(), {
            text: `Shifting '${keyToShift}' from ${currentIndex} back to ${emptyIndex}...`,
            holeIdx: emptyIndex,
            hashCalc: { key: keyToShift, hash: keyToShiftHash },
            shiftArrow: { from: currentIndex, to: emptyIndex },
            flyingMove: { key: keyToShift, fromIdx: currentIndex, toIdx: emptyIndex }
          });

          emitLPSnapshot(recorder, this.getSnapshotData(), {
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
        // 1. Disconnect target element and set cell to null (element stays briefly below)
        this.table[foundIndex] = null;
        this.size--;
        emitLPSnapshot(recorder, this.getSnapshotData(), {
          text: `Disconnected '${key}' and set keys[${foundIndex}] = null.`,
          holeIdx: foundIndex,
          clusterAnim: { key, idx: foundIndex, stage: 'deleteDisconnect' },
          pause: 0.25,
          speed: 0.7
        });

        // 2. Fade out and remove the deleted element box
        emitLPSnapshot(recorder, this.getSnapshotData(), {
          text: `Removed '${key}' from memory.`,
          holeIdx: foundIndex,
          clusterAnim: { key, idx: foundIndex, stage: 'deleteFade' },
          pause: 0.22,
          speed: 0.65
        });

        // 3. Re-insert every subsequent element in the same cluster one by one
        let cur = this.advance(foundIndex);
        let guard = 0;

        while (this.table[cur] !== null && guard < this.capacity) {
          guard++;
          const keyToRelocate = this.table[cur];
          const { idx: h, desc } = this.hashDetails(keyToRelocate);

          // 3a. Highlight the cluster element in yellow while still attached
          emitLPSnapshot(recorder, this.getSnapshotData(), {
            text: `Cluster element '${keyToRelocate}' at [${cur}] must be re-inserted.`,
            clusterAnim: { key: keyToRelocate, idx: cur, stage: 'markYellow' },
            pause: 0.35,
            speed: 0.85
          });

          // 3b. Disconnect from cell (cell temporarily set to null)
          this.table[cur] = null;
          emitLPSnapshot(recorder, this.getSnapshotData(), {
            text: `Disconnected '${keyToRelocate}': keys[${cur}] temporarily set to null.`,
            holeIdx: cur,
            clusterAnim: { key: keyToRelocate, idx: cur, stage: 'disconnect' },
            pause: 0.25,
            speed: 0.7
          });

          // 3c. Lower the yellow element vertically below the table
          emitLPSnapshot(recorder, this.getSnapshotData(), {
            text: `Lowering '${keyToRelocate}' to recalculate its slot...`,
            holeIdx: cur,
            clusterAnim: { key: keyToRelocate, idx: cur, stage: 'dropDown' },
            pause: 0.14,
            speed: 0.55
          });

          // 3d. Show hash box and probe arrows while the element waits underneath
          emitLPSnapshot(recorder, this.getSnapshotData(), {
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
            emitLPSnapshot(recorder, this.getSnapshotData(), {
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

          emitLPSnapshot(recorder, this.getSnapshotData(), {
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
            // 3e. Same cell: rise straight vertically back up to valY
            emitLPSnapshot(recorder, this.getSnapshotData(), {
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
            // 3f. Earlier cell: travel horizontally along a smooth curve to the new slot
            emitLPSnapshot(recorder, this.getSnapshotData(), {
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

          // Reconnect cell arrow to the relocated element
          emitLPSnapshot(recorder, this.getSnapshotData(), {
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

      emitLPSnapshot(recorder, this.getSnapshotData(), {
        text: 'Iterator created: currentIndex = 0, yielded = 0.',
        iterator: { currentIndex, yielded, visited: [] },
        pause: true
      });

      if (this.size === 0) {
        emitLPSnapshot(recorder, this.getSnapshotData(), {
          text: 'hasNext() -> false (yielded = 0 == size = 0). Table is empty.',
          iterator: { currentIndex, yielded, visited: [] },
          pause: true
        });
      } else {
        while (yielded < this.size && currentIndex < this.capacity) {
          if (this.table[currentIndex] === null) {
            emitLPSnapshot(recorder, this.getSnapshotData(), {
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
          } else {
            const key = this.table[currentIndex];
            visited.push(key);
            emitLPSnapshot(recorder, this.getSnapshotData(), {
              text: `next() yields '${key}' from keys[${currentIndex}].`,
              highlightIdx: currentIndex,
              hit: false,
              startProbeIdx: currentIndex,
              iterator: {
                currentIndex,
                yielded,
                visited: [...visited],
                activeKey: key
              },
              pause: true
            });

            emitLPSnapshot(recorder, this.getSnapshotData(), {
              text: `Advancing iterator: yielded -> ${yielded + 1}, currentIndex -> ${currentIndex + 1}.`,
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
            emitLPSnapshot(recorder, this.getSnapshotData(), {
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

      emitLPSnapshot(recorder, this.getSnapshotData(), {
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
          : 'Iterated 0 keys (empty table). Ready.'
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
      entries: entries.length ? entries.join(', ') : '(empty)'
    };
  }

  linearprobing.isPrime = isPrime;
  linearprobing.nextPrime = nextPrime;
  linearprobing.hashDetails = hashDetails;
  linearprobing.probeDistance = probeDistance;
  linearprobing.getMaxCluster = getMaxCluster;
  linearprobing.cloneTableState = cloneTableState;
  linearprobing.emptyLPMeta = emptyLPMeta;
  linearprobing.emitLPSnapshot = emitLPSnapshot;
  linearprobing.LinearProbingHashTable = LinearProbingHashTable;
  linearprobing.formatStats = formatStats;
})(globalThis);
