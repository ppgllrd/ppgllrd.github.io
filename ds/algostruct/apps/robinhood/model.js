(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const robinhood = (domains.robinhood = domains.robinhood || {});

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
      maxLoadFactor: state?.maxLoadFactor ?? 0.75
    };
  }

  function emptyRHMeta(overrides = {}) {
    return {
      hashCalc: null,
      probeArrows: [],
      startProbeIdx: undefined,
      highlightIdx: undefined,
      holeIdx: undefined,
      hit: false,
      update: false,
      swapIn: false,
      miss: false,
      earlyStop: false,
      probeCheck: false,
      carrying: null,
      shiftArrow: null,
      swapMove: null,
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

  function emitRHSnapshot(recorder, tableData, options = {}) {
    const { text = '', pause = 0, speed, speedScale, ...metaOverrides } = options;
    const isSwap = Boolean(metaOverrides.swapMove);
    const isFlying = Boolean(
      (metaOverrides.rehashMode && metaOverrides.phase === 'FLYING') ||
        metaOverrides.flyingMove ||
        isSwap
    );
    const meta = emptyRHMeta({
      ...metaOverrides,
      probeArrows: metaOverrides.probeArrows ? metaOverrides.probeArrows.map(a => ({ ...a })) : [],
      processedIndices: metaOverrides.processedIndices ? [...metaOverrides.processedIndices] : [],
      oldTable: metaOverrides.oldTable ? [...metaOverrides.oldTable] : null,
      carrying: metaOverrides.carrying ? { ...metaOverrides.carrying } : null,
      swapMove: metaOverrides.swapMove ? { ...metaOverrides.swapMove } : null,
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
      speed: speed ?? speedScale ?? (isSwap ? 0.42 : isFlying ? 0.65 : 1)
    });
  }

  class RobinHoodHashTable {
    constructor(capacity = 11, maxLoadFactor = 0.75, initialData = null) {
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
      emitRHSnapshot(recorder, this.getSnapshotData(), {
        text,
        probeArrows: [],
        isCleanup: true
      });
    }

    _placeSilent(key) {
      let curKey = key;
      let curHash = this.hash(curKey);
      let idx = curHash;
      let curPsl = 0;
      let placedOrigIdx = -1;
      let steps = 0;

      while (this.table[idx] !== null) {
        const resKey = this.table[idx];
        if (placedOrigIdx === -1 && resKey === curKey) {
          this.table[idx] = curKey;
          return idx;
        }
        const resHash = this.hash(resKey);
        const resPsl = this.probeDistance(resHash, idx);
        if (curPsl > resPsl) {
          this.table[idx] = curKey;
          if (placedOrigIdx === -1) placedOrigIdx = idx;
          curKey = resKey;
          curHash = resHash;
          curPsl = resPsl + 1;
        } else {
          curPsl++;
        }
        idx = this.advance(idx);
        steps++;
        if (steps >= this.capacity) break;
      }

      this.table[idx] = curKey;
      if (placedOrigIdx === -1) placedOrigIdx = idx;
      return placedOrigIdx;
    }

    insert(key, recorder) {
      let mutated = false;
      if (this.loadFactor() > this.maxLoadFactor || this.size >= this.capacity) {
        this.rehash(recorder);
        mutated = true;
      }

      this.resetProbePath();
      const initialDetails = this.hashDetails(key);
      const initialStartIdx = initialDetails.idx;
      let curKey = key;
      let curHash = initialStartIdx;
      let idx = initialStartIdx;
      let curPsl = 0;
      let swappedYet = false;
      let swapCount = 0;
      let placedOrigIdx = -1;
      let steps = 0;

      emitRHSnapshot(recorder, this.getSnapshotData(), {
        text: `Hash: ${initialDetails.desc}`,
        hashCalc: { key: curKey, hash: curHash },
        probeArrows: [],
        startProbeIdx: initialStartIdx,
        carrying: { key: curKey, hash: curHash, psl: 0, idx }
      });

      while (this.table[idx] !== null) {
        const resKey = this.table[idx];
        if (!swappedYet && resKey === curKey) {
          this.table[idx] = curKey;
          emitRHSnapshot(recorder, this.getSnapshotData(), {
            text: `Key '${key}' found at [${idx}] (PSL=${curPsl}): updating in place (size stays ${this.size}).`,
            highlightIdx: idx,
            update: true,
            hashCalc: { key: curKey, hash: curHash },
            probeArrows: [...this.probePath],
            startProbeIdx: initialStartIdx,
            pause: true
          });
          this.cleanUp(recorder, `Updated '${key}'. Ready.`);
          return { changed: mutated, updated: true, index: idx, swaps: 0 };
        }

        const resHash = this.hash(resKey);
        const resPsl = this.probeDistance(resHash, idx);

        if (curPsl > resPsl) {
          emitRHSnapshot(recorder, this.getSnapshotData(), {
            text: `Slot [${idx}]: incoming '${curKey}' (PSL=${curPsl}) > resident '${resKey}' (PSL=${resPsl}) — Robin Hood swap!`,
            highlightIdx: idx,
            probeCheck: true,
            hashCalc: { key: curKey, hash: curHash },
            probeArrows: [...this.probePath],
            startProbeIdx: initialStartIdx,
            carrying: {
              key: curKey,
              hash: curHash,
              psl: curPsl,
              idx,
              resKey,
              resPsl,
              willSwap: true,
              displaced: swappedYet
            },
            pause: true
          });

          this.table[idx] = curKey;
          if (placedOrigIdx === -1) placedOrigIdx = idx;
          swapCount++;
          swappedYet = true;

          const nextIdx = this.advance(idx);
          this.probePath.push({ from: idx, to: nextIdx });

          emitRHSnapshot(recorder, this.getSnapshotData(), {
            text: `Placed '${curKey}' at [${idx}] (PSL=${curPsl}); displaced '${resKey}' advances with PSL -> ${resPsl + 1}.`,
            highlightIdx: idx,
            swapIn: true,
            hashCalc: { key: resKey, hash: resHash },
            probeArrows: [...this.probePath],
            startProbeIdx: initialStartIdx,
            swapMove: { key: resKey, incomingKey: curKey, fromIdx: idx, toIdx: nextIdx }
          });

          curKey = resKey;
          curHash = resHash;
          curPsl = resPsl + 1;
          idx = nextIdx;
        } else {
          emitRHSnapshot(recorder, this.getSnapshotData(), {
            text: `Slot [${idx}]: resident '${resKey}' (PSL=${resPsl}) >= '${curKey}' (PSL=${curPsl}) — probe next.`,
            highlightIdx: idx,
            probeCheck: true,
            hashCalc: { key: curKey, hash: curHash },
            probeArrows: [...this.probePath],
            startProbeIdx: initialStartIdx,
            carrying: {
              key: curKey,
              hash: curHash,
              psl: curPsl,
              idx,
              resKey,
              resPsl,
              willSwap: false,
              displaced: swappedYet
            }
          });

          const nextIdx = this.advance(idx);
          this.probePath.push({ from: idx, to: nextIdx });
          idx = nextIdx;
          curPsl++;
        }

        steps++;
        if (steps >= this.capacity) {
          this.rehash(recorder);
          const nested = this.insert(key, recorder);
          return {
            changed: true,
            updated: nested.updated,
            index: nested.index,
            swaps: swapCount + nested.swaps
          };
        }
      }

      this.table[idx] = curKey;
      this.size++;
      if (placedOrigIdx === -1) placedOrigIdx = idx;

      emitRHSnapshot(recorder, this.getSnapshotData(), {
        text: swappedYet
          ? `Placed displaced '${curKey}' in empty slot [${idx}] (PSL=${curPsl}).`
          : `Inserted '${key}' at [${idx}] (PSL=${curPsl}).`,
        highlightIdx: idx,
        hit: true,
        hashCalc: { key: curKey, hash: curHash },
        probeArrows: [...this.probePath],
        startProbeIdx: initialStartIdx,
        pause: true
      });

      this.cleanUp(
        recorder,
        swapCount > 0
          ? `Inserted '${key}' with ${swapCount} Robin Hood swap(s). Ready.`
          : `Inserted '${key}'. Ready.`
      );
      return { changed: true, updated: false, index: placedOrigIdx, swaps: swapCount };
    }

    rehash(recorder) {
      const oldTable = [...this.table];
      const oldCapacity = this.capacity;
      this.capacity = nextPrime(this.capacity * 2);
      this.table = new Array(this.capacity).fill(null);

      emitRHSnapshot(recorder, this.getSnapshotData(), {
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
          const newIdx = this._placeSilent(key);

          emitRHSnapshot(recorder, this.getSnapshotData(), {
            text: `Rehashing '${key}' via Robin Hood: ${i} -> ${newIdx}`,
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
      emitRHSnapshot(recorder, this.getSnapshotData(), {
        text: `Rehashing complete. New capacity: ${this.capacity}.`,
        isCleanup: true,
        pause: true
      });
    }

    search(key, recorder) {
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let curPsl = 0;
      let steps = 0;

      emitRHSnapshot(recorder, this.getSnapshotData(), {
        text: `Searching '${key}'. Hash: ${desc}`,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx,
        carrying: { key, hash: initialIdx, psl: 0, idx }
      });

      while (this.table[idx] !== null) {
        const resKey = this.table[idx];
        if (resKey === key) {
          emitRHSnapshot(recorder, this.getSnapshotData(), {
            text: `Found '${key}' at index ${idx} (PSL = ${curPsl}).`,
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

        const resHash = this.hash(resKey);
        const resPsl = this.probeDistance(resHash, idx);

        if (curPsl > resPsl) {
          emitRHSnapshot(recorder, this.getSnapshotData(), {
            text: `Early stop at [${idx}]: searched PSL=${curPsl} > resident '${resKey}' PSL=${resPsl} — '${key}' cannot exist further!`,
            highlightIdx: idx,
            miss: true,
            earlyStop: true,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            carrying: {
              key,
              hash: initialIdx,
              psl: curPsl,
              idx,
              resKey,
              resPsl,
              earlyStop: true
            },
            pause: true
          });
          this.cleanUp(recorder, `'${key}' not found (early stop at PSL=${curPsl} > ${resPsl}).`);
          return -1;
        }

        emitRHSnapshot(recorder, this.getSnapshotData(), {
          text: `Checking [${idx}] ('${resKey}', PSL=${resPsl} >= ${curPsl}) — probing next...`,
          highlightIdx: idx,
          probeCheck: true,
          hashCalc: { key, hash: initialIdx },
          probeArrows: [...this.probePath],
          startProbeIdx: initialIdx,
          carrying: {
            key,
            hash: initialIdx,
            psl: curPsl,
            idx,
            resKey,
            resPsl
          }
        });

        const nextIdx = this.advance(idx);
        this.probePath.push({ from: idx, to: nextIdx });
        idx = nextIdx;
        curPsl++;
        steps++;
        if (steps >= this.capacity) break;
      }

      emitRHSnapshot(recorder, this.getSnapshotData(), {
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

    delete(key, recorder) {
      this.resetProbePath();
      const { idx: initialIdx, desc } = this.hashDetails(key);
      let idx = initialIdx;
      let curPsl = 0;
      let steps = 0;
      let foundIndex = -1;

      emitRHSnapshot(recorder, this.getSnapshotData(), {
        text: `Searching '${key}' to delete. Hash: ${desc}`,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [],
        startProbeIdx: initialIdx,
        carrying: { key, hash: initialIdx, psl: 0, idx }
      });

      while (this.table[idx] !== null) {
        const resKey = this.table[idx];
        if (resKey === key) {
          foundIndex = idx;
          break;
        }

        const resHash = this.hash(resKey);
        const resPsl = this.probeDistance(resHash, idx);
        if (curPsl > resPsl) {
          emitRHSnapshot(recorder, this.getSnapshotData(), {
            text: `Early stop at [${idx}]: searched PSL=${curPsl} > '${resKey}' PSL=${resPsl} — '${key}' not found.`,
            highlightIdx: idx,
            miss: true,
            earlyStop: true,
            hashCalc: { key, hash: initialIdx },
            probeArrows: [...this.probePath],
            startProbeIdx: initialIdx,
            carrying: {
              key,
              hash: initialIdx,
              psl: curPsl,
              idx,
              resKey,
              resPsl,
              earlyStop: true
            },
            pause: true
          });
          this.cleanUp(recorder, `'${key}' not found (early stop).`);
          return false;
        }

        emitRHSnapshot(recorder, this.getSnapshotData(), {
          text: `Checking [${idx}] ('${resKey}', PSL=${resPsl} >= ${curPsl})...`,
          highlightIdx: idx,
          probeCheck: true,
          hashCalc: { key, hash: initialIdx },
          probeArrows: [...this.probePath],
          startProbeIdx: initialIdx,
          carrying: {
            key,
            hash: initialIdx,
            psl: curPsl,
            idx,
            resKey,
            resPsl
          }
        });

        const nextIdx = this.advance(idx);
        this.probePath.push({ from: idx, to: nextIdx });
        idx = nextIdx;
        curPsl++;
        steps++;
        if (steps >= this.capacity) break;
      }

      if (foundIndex === -1) {
        emitRHSnapshot(recorder, this.getSnapshotData(), {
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

      emitRHSnapshot(recorder, this.getSnapshotData(), {
        text: `Found '${key}' at index ${foundIndex}. Removing and repairing via backward shift...`,
        highlightIdx: foundIndex,
        hit: true,
        hashCalc: { key, hash: initialIdx },
        probeArrows: [...this.probePath],
        startProbeIdx: initialIdx,
        pause: true
      });

      this.resetProbePath();
      this.size--;
      let emptyIndex = foundIndex;

      while (true) {
        this.table[emptyIndex] = null;
        emitRHSnapshot(recorder, this.getSnapshotData(), {
          text: `Hole at [${emptyIndex}]. Inspecting next slot for backward shift (stops at null or PSL=0)...`,
          holeIdx: emptyIndex,
          pause: true
        });

        const nextIndex = this.advance(emptyIndex);
        const candidate = this.table[nextIndex];

        if (candidate === null) {
          emitRHSnapshot(recorder, this.getSnapshotData(), {
            text: `Reached empty cell at [${nextIndex}]. Backward-shift repair complete.`,
            holeIdx: emptyIndex,
            highlightIdx: nextIndex,
            miss: true,
            pause: true
          });
          break;
        }

        const candHash = this.hash(candidate);
        const candPsl = this.probeDistance(candHash, nextIndex);

        if (candPsl === 0) {
          emitRHSnapshot(recorder, this.getSnapshotData(), {
            text: `'${candidate}' at [${nextIndex}] is at its home bucket (PSL = 0) — stop backward shift!`,
            holeIdx: emptyIndex,
            highlightIdx: nextIndex,
            probeCheck: true,
            hashCalc: { key: candidate, hash: candHash },
            pause: true
          });
          break;
        }

        emitRHSnapshot(recorder, this.getSnapshotData(), {
          text: `'${candidate}' at [${nextIndex}] has PSL=${candPsl} > 0 — shifting back to [${emptyIndex}] (PSL -> ${candPsl - 1}).`,
          holeIdx: emptyIndex,
          highlightIdx: nextIndex,
          probeCheck: true,
          hashCalc: { key: candidate, hash: candHash },
          shiftArrow: { from: nextIndex, to: emptyIndex },
          pause: true
        });

        this.table[emptyIndex] = candidate;
        this.table[nextIndex] = null;

        emitRHSnapshot(recorder, this.getSnapshotData(), {
          text: `Shifting '${candidate}' from [${nextIndex}] back to [${emptyIndex}]...`,
          holeIdx: emptyIndex,
          hashCalc: { key: candidate, hash: candHash },
          shiftArrow: { from: nextIndex, to: emptyIndex },
          flyingMove: { key: candidate, fromIdx: nextIndex, toIdx: emptyIndex }
        });

        emitRHSnapshot(recorder, this.getSnapshotData(), {
          text: `Shifted '${candidate}' to [${emptyIndex}] (new PSL=${candPsl - 1}).`,
          highlightIdx: emptyIndex,
          hit: true,
          holeIdx: nextIndex,
          hashCalc: { key: candidate, hash: candHash },
          pause: true
        });

        emptyIndex = nextIndex;
      }

      this.cleanUp(recorder, `Deleted '${key}'. Ready.`);
      return true;
    }

    iterate(recorder) {
      this.resetProbePath();
      const visited = [];
      let currentIndex = 0;
      let yielded = 0;

      emitRHSnapshot(recorder, this.getSnapshotData(), {
        text: 'Iterator created: currentIndex = 0, yielded = 0.',
        iterator: { currentIndex, yielded, visited: [] },
        pause: true
      });

      if (this.size === 0) {
        emitRHSnapshot(recorder, this.getSnapshotData(), {
          text: 'hasNext() -> false (yielded = 0 == size = 0). Table is empty.',
          iterator: { currentIndex, yielded, visited: [] },
          pause: true
        });
      } else {
        while (yielded < this.size && currentIndex < this.capacity) {
          if (this.table[currentIndex] === null) {
            emitRHSnapshot(recorder, this.getSnapshotData(), {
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
            emitRHSnapshot(recorder, this.getSnapshotData(), {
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

            emitRHSnapshot(recorder, this.getSnapshotData(), {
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
            emitRHSnapshot(recorder, this.getSnapshotData(), {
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

      emitRHSnapshot(recorder, this.getSnapshotData(), {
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
    const maxLF = domainState?.maxLoadFactor ?? 0.75;
    const lf = (size / cap).toFixed(2);
    const maxCluster = getMaxCluster(table, size, cap);

    let totalPsl = 0;
    let maxPsl = 0;
    const entries = [];
    for (let i = 0; i < cap; i++) {
      if (table[i] !== null && table[i] !== undefined) {
        const d = hashDetails(table[i], cap);
        const psl = probeDistance(d.idx, i, cap);
        totalPsl += psl;
        if (psl > maxPsl) maxPsl = psl;
        entries.push(`[${i}]='${table[i]}'(h:${d.idx}, PSL:+${psl})`);
      }
    }
    const avgPsl = size > 0 ? (totalPsl / size).toFixed(2) : '0.00';

    return {
      summary: `Size: ${size}/${cap} | Load Factor: ${lf} (max ${maxLF}) | Max PSL: ${maxPsl} | Avg PSL: ${avgPsl}`,
      loadStats: `${size}/${cap} (α = ${lf}, max ${maxLF})`,
      probeStats: `Max PSL: ${maxPsl} | Avg PSL: ${avgPsl} | Max Cluster: ${maxCluster}`,
      entries: entries.length ? entries.join(', ') : '(empty)'
    };
  }

  robinhood.isPrime = isPrime;
  robinhood.nextPrime = nextPrime;
  robinhood.hashDetails = hashDetails;
  robinhood.probeDistance = probeDistance;
  robinhood.getMaxCluster = getMaxCluster;
  robinhood.cloneTableState = cloneTableState;
  robinhood.emptyRHMeta = emptyRHMeta;
  robinhood.emitRHSnapshot = emitRHSnapshot;
  robinhood.RobinHoodHashTable = RobinHoodHashTable;
  robinhood.formatStats = formatStats;
})(globalThis);
