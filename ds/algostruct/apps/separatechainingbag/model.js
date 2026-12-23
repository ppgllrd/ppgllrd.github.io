(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechainingbag = domains.separatechainingbag || {});

  const hashCommon = AlgoStruct.families.hash;
  const { isPrime, nextPrime } = hashCommon;

  class BagNode {
    static nextId = 0;
    constructor(elem, count = 1, next = null, ids = null) {
      this.elem = String(elem);
      this.count = Math.max(1, parseInt(count, 10) || 1);
      this.next = next;
      this.id = ids?.id ?? BagNode.nextId++;
      this.entryId = ids?.entryId ?? BagNode.nextId++;
    }
  }

  class SeparateChainingHashBag {
    constructor(capacity = 5, maxLoadFactor = 1.5, initialData = null) {
      this.history = [];
      if (initialData) {
        this.capacity = initialData.capacity ?? capacity;
        this.maxLoadFactor = initialData.maxLoadFactor ?? maxLoadFactor;
        let computedDistinct = 0;
        let computedSize = 0;
        this.table = (initialData.table || []).map(chain => {
          let next = null;
          for (let i = chain.length - 1; i >= 0; i--) {
            const item = chain[i];
            const cnt = Math.max(1, parseInt(item.count, 10) || 1);
            computedDistinct++;
            computedSize += cnt;
            next = new BagNode(item.elem, cnt, next, {
              id: item.id,
              entryId: item.entryId
            });
            if (item.id >= BagNode.nextId) BagNode.nextId = item.id + 1;
            if (item.entryId >= BagNode.nextId) BagNode.nextId = item.entryId + 1;
          }
          return next;
        });
        if (this.table.length !== this.capacity) {
          this.table = new Array(this.capacity).fill(null);
          this.distinct = 0;
          this.size = 0;
        } else {
          this.distinct = initialData.distinct ?? computedDistinct;
          this.size = initialData.size ?? computedSize;
        }
      } else {
        this.capacity = capacity;
        this.table = new Array(capacity).fill(null);
        this.distinct = 0;
        this.size = 0;
        this.maxLoadFactor = maxLoadFactor;
      }
    }

    cloneTable(table) {
      const newTable = new Array(table.length).fill(null);
      for (let i = 0; i < table.length; i++) {
        if (table[i]) {
          let curr = table[i];
          const newHead = new BagNode(curr.elem, curr.count, null, {
            id: curr.id,
            entryId: curr.entryId
          });
          let newCurr = newHead;
          curr = curr.next;
          while (curr) {
            newCurr.next = new BagNode(curr.elem, curr.count, null, {
              id: curr.id,
              entryId: curr.entryId
            });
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
          list.push({
            id: curr.id,
            entryId: curr.entryId,
            elem: curr.elem,
            count: curr.count
          });
          curr = curr.next;
        }
        return list;
      });
    }

    saveToHistory() {
      this.history.push({
        table: this.cloneTable(this.table),
        distinct: this.distinct,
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
      this.distinct = state.distinct;
      this.size = state.size;
      this.capacity = state.capacity;
      this.maxLoadFactor = state.maxLoadFactor;
      return this;
    }

    loadFactor() {
      return this.distinct / this.capacity;
    }

    hashDetails(elem, cap = this.capacity) {
      return hashCommon.hashDetails(elem, cap, { verboseMask: true });
    }

    hash(elem) {
      return this.hashDetails(elem).idx;
    }

    findNodeSilent(elem) {
      const key = String(elem);
      const idx = this.hash(key);
      let curr = this.table[idx];
      let depth = 0;
      while (curr) {
        if (curr.elem === key) return { node: curr, idx, depth };
        curr = curr.next;
        depth++;
      }
      return null;
    }

    getMaxDepth() {
      let max = 0;
      for (const head of this.table) {
        let d = 0;
        let curr = head;
        while (curr) {
          d++;
          curr = curr.next;
        }
        if (d > max) max = d;
      }
      return max;
    }

    getSnapshotData() {
      return {
        table: this.serializeTable(this.table),
        distinct: this.distinct,
        size: this.size,
        capacity: this.capacity,
        maxLoadFactor: this.maxLoadFactor,
        maxDepth: this.getMaxDepth()
      };
    }

    performSearchLogic(rawElem, recordSnapshot, lookupKind = null) {
      const elem = String(rawElem);
      const hInfo = this.hashDetails(elem);
      const idx = hInfo.idx;
      const hashCalc = {
        key: elem,
        hash: idx,
        rawHash: hInfo.rawHash,
        masked: hInfo.masked,
        cap: hInfo.cap,
        kind: hInfo.kind
      };

      recordSnapshot(this.getSnapshotData(), {
        text: `Finder: hash('${elem}') -> ${hInfo.desc}`,
        hashCalc,
        targetIndex: idx,
        lookupKind
      });

      if (this.table[idx] === null) {
        const missText = lookupKind === 'occurrences'
          ? `Bucket ${idx} is empty. occurrences('${elem}') -> 0.`
          : `Bucket ${idx} is empty (Miss).`;
        recordSnapshot(this.getSnapshotData(), {
          text: missText,
          hashCalc,
          targetIndex: idx,
          missIndex: idx,
          lookupKind,
          pause: true
        });
        return { found: false, depth: 0, idx, hashCalc, count: 0, entryId: null };
      }

      let curr = this.table[idx];
      let depth = 0;

      while (curr) {
        if (curr.elem === elem) {
          const hitText = lookupKind === 'occurrences'
            ? `occurrences('${elem}') -> ${curr.count} (bucket ${idx}, depth ${depth}).`
            : `Found '${curr.elem}' (×${curr.count}) at bucket ${idx}, depth ${depth} (Hit).`;
          recordSnapshot(this.getSnapshotData(), {
            text: hitText,
            hashCalc,
            targetIndex: idx,
            highlightNode: { col: idx, depth, type: 'HIT' },
            flashCountId: lookupKind === 'occurrences' ? curr.entryId : null,
            lookupKind,
            pause: true
          });
          return { found: true, depth, idx, hashCalc, count: curr.count, entryId: curr.entryId };
        }

        recordSnapshot(this.getSnapshotData(), {
          text: `Comparing '${elem}' with entry.elem '${curr.elem}'...`,
          hashCalc,
          targetIndex: idx,
          highlightNode: { col: idx, depth, type: 'EXAMINE' },
          lookupKind
        });

        if (!curr.next) {
          const missText = lookupKind === 'occurrences'
            ? `End of chain. occurrences('${elem}') -> 0.`
            : `End of chain. Element '${elem}' not found (Miss).`;
          recordSnapshot(this.getSnapshotData(), {
            text: missText,
            hashCalc,
            targetIndex: idx,
            highlightNode: { col: idx, depth, type: 'MISS_PTR' },
            lookupKind,
            pause: true
          });
          return { found: false, depth, idx, hashCalc, count: 0, entryId: null };
        }

        curr = curr.next;
        depth++;
      }
      return { found: false, depth, idx, hashCalc, count: 0, entryId: null };
    }

    insert(rawElem, recordSnapshot, recordHistory = true) {
      const elem = String(rawElem);
      if (recordHistory) this.saveToHistory();

      const existing = this.findNodeSilent(elem);
      if (!existing && this.loadFactor() > this.maxLoadFactor) {
        this.rehash(recordSnapshot);
      }

      const result = this.performSearchLogic(elem, recordSnapshot);

      if (result.found) {
        let curr = this.table[result.idx];
        let d = 0;
        while (curr && d < result.depth) {
          curr = curr.next;
          d++;
        }
        const prevCount = curr ? curr.count : 1;
        const nextCount = prevCount + 1;
        if (curr) curr.count = nextCount;
        this.size++;

        recordSnapshot(this.getSnapshotData(), {
          text: `'${elem}' found at bucket ${result.idx}: incrementing count ${prevCount} → ${nextCount} (distinct stays ${this.distinct}, size = ${this.size}).`,
          hashCalc: result.hashCalc,
          targetIndex: result.idx,
          highlightNode: { col: result.idx, depth: result.depth, type: 'INCREMENT' },
          flashCountId: curr ? curr.entryId : null,
          pause: true
        });

        this.cleanUp(recordSnapshot, `Incremented '${elem}' (×${nextCount}). Ready.`);
        return { changed: true, incremented: true, idx: result.idx, count: nextCount };
      }

      const idx = result.idx;
      const newNode = new BagNode(elem, 1, this.table[idx]);
      this.table[idx] = newNode;
      this.distinct++;
      this.size++;

      recordSnapshot(this.getSnapshotData(), {
        text: `Inserting '${elem}' (×1) at head of bucket ${idx}...`,
        hashCalc: result.hashCalc,
        targetIndex: idx,
        animation: 'slideDown',
        animationCol: idx,
        highlightNode: { col: idx, depth: 0, type: 'HIT' },
        flashCountId: newNode.entryId,
        pause: true
      });

      this.cleanUp(recordSnapshot, `Inserted '${elem}' (×1). Ready.`);
      return { changed: true, incremented: false, idx, count: 1 };
    }

    occurrences(rawElem, recordSnapshot) {
      const elem = String(rawElem);
      const res = this.performSearchLogic(elem, recordSnapshot, 'occurrences');
      this.cleanUp(recordSnapshot, `occurrences('${elem}') = ${res.count}. Ready.`);
      return res.count;
    }

    delete(rawElem, recordSnapshot, recordHistory = true) {
      const elem = String(rawElem);
      if (recordHistory) this.saveToHistory();

      const result = this.performSearchLogic(elem, recordSnapshot);
      if (!result.found) {
        if (recordHistory) this.discardLastHistory();
        this.cleanUp(recordSnapshot, `'${elem}' not found.`);
        return false;
      }

      const idx = result.idx;
      let curr = this.table[idx];
      let prev = null;
      while (curr && curr.elem !== elem) {
        prev = curr;
        curr = curr.next;
      }
      if (!curr) {
        if (recordHistory) this.discardLastHistory();
        this.cleanUp(recordSnapshot, `'${elem}' not found.`);
        return false;
      }

      if (curr.count > 1) {
        const prevCount = curr.count;
        curr.count = prevCount - 1;
        this.size--;

        recordSnapshot(this.getSnapshotData(), {
          text: `Decrementing '${elem}' count at bucket ${idx}: ${prevCount} → ${curr.count} (node remains in chain, size = ${this.size}).`,
          hashCalc: result.hashCalc,
          targetIndex: idx,
          highlightNode: { col: idx, depth: result.depth, type: 'DECREMENT' },
          flashCountId: curr.entryId,
          pause: true
        });

        this.cleanUp(recordSnapshot, `Decremented '${elem}' (×${curr.count}). Ready.`);
        return 'decremented';
      }

      const oldData = this.getSnapshotData();
      recordSnapshot(oldData, {
        text: `Last copy of '${elem}' (count == 1): unlinking node from bucket ${idx} and sliding chain up...`,
        hashCalc: result.hashCalc,
        targetIndex: idx,
        animation: 'slideUp',
        animationCol: idx,
        animationDepth: result.depth
      });

      if (prev) prev.next = curr.next;
      else this.table[idx] = curr.next;
      this.distinct--;
      this.size--;

      recordSnapshot(this.getSnapshotData(), {
        text: `Removed '${elem}' from bucket ${idx}.`,
        hashCalc: result.hashCalc,
        targetIndex: idx,
        pause: true
      });

      this.cleanUp(recordSnapshot, `Deleted '${elem}'. Ready.`);
      return 'removed';
    }

    rehash(recordSnapshot) {
      const oldCapacity = this.capacity;
      const oldTableRef = this.cloneTable(this.table);
      const oldSerialized = this.serializeTable(oldTableRef);

      this.capacity = nextPrime(this.capacity * 2);
      this.table = new Array(this.capacity).fill(null);

      recordSnapshot(this.getSnapshotData(), {
        text: `loadFactor (${(this.distinct / oldCapacity).toFixed(2)}) > ${this.maxLoadFactor}. Rehashing ${oldCapacity} -> ${this.capacity}...`,
        rehashMode: true,
        phase: 'SETUP',
        oldTable: oldSerialized,
        oldCapacity,
        processedIds: [],
        pause: true
      });

      const allNodes = [];
      for (let i = 0; i < oldTableRef.length; i++) {
        let curr = oldTableRef[i];
        let depth = 0;
        while (curr) {
          allNodes.push({
            id: curr.id,
            entryId: curr.entryId,
            elem: curr.elem,
            count: curr.count,
            oldIdx: i,
            oldDepth: depth
          });
          curr = curr.next;
          depth++;
        }
      }

      const processedIds = [];
      for (const nodeInfo of allNodes) {
        const hInfo = this.hashDetails(nodeInfo.elem);
        const newIdx = hInfo.idx;
        const newNode = new BagNode(nodeInfo.elem, nodeInfo.count, this.table[newIdx], {
          id: nodeInfo.id,
          entryId: nodeInfo.entryId
        });
        this.table[newIdx] = newNode;

        recordSnapshot(this.getSnapshotData(), {
          text: `Rehashing '${nodeInfo.elem}' (×${nodeInfo.count}): bucket ${nodeInfo.oldIdx} -> ${newIdx} (${hInfo.desc})`,
          rehashMode: true,
          phase: 'FLYING',
          oldTable: oldSerialized,
          oldCapacity,
          processedIds: [...processedIds],
          flyingNode: {
            id: nodeInfo.id,
            entryId: nodeInfo.entryId,
            elem: nodeInfo.elem,
            count: nodeInfo.count,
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
          text: 'Bag iterator created: table is empty, current = null, copies = 0 (hasNext() -> false).',
          iterator: { current: null, copies: 0, anchorCol: lastCol, visited: [] },
          pause: true
        });
      } else {
        const firstNode = this.table[firstCol];
        recordSnapshot(this.getSnapshotData(), {
          text: firstCol > 0
            ? `Bag iterator created: skipped empty bucket(s) 0..${firstCol - 1}, current -> '${firstNode.elem}', copies = ${firstNode.count}.`
            : `Bag iterator created: current -> '${firstNode.elem}' (bucket 0), copies = ${firstNode.count}.`,
          targetIndex: firstCol,
          highlightNode: { col: firstCol, depth: 0, type: 'EXAMINE' },
          iterator: {
            current: { col: firstCol, depth: 0, elem: firstNode.elem, count: firstNode.count, id: firstNode.id },
            copies: firstNode.count,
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
            for (let rem = curr.count; rem >= 1; rem--) {
              const nextRem = rem - 1;
              visited.push(curr.elem);
              const copyNum = curr.count - rem + 1;
              recordSnapshot(this.getSnapshotData(), {
                text: `next() yields '${curr.elem}' (bucket ${col}, depth ${depth}, copy ${copyNum}/${curr.count}; copies -> ${nextRem}).`,
                iterator: {
                  current: { col, depth, elem: curr.elem, count: curr.count, id: curr.id },
                  copies: nextRem,
                  anchorCol: col,
                  visited: [...visited],
                  flashYieldNode: true,
                  flashCopies: true
                },
                pause: true
              });
            }

            if (curr.next) {
              recordSnapshot(this.getSnapshotData(), {
                text: `copies == 0: advancing current to current.next '${curr.next.elem}' (copies = ${curr.next.count}).`,
                iterator: {
                  current: { col, depth, elem: curr.elem, count: curr.count, id: curr.id },
                  copies: 0,
                  anchorCol: col,
                  visited: [...visited],
                  flashCurrent: true
                }
              });

              const nxt = curr.next;
              depth++;
              curr = nxt;
              recordSnapshot(this.getSnapshotData(), {
                text: `current -> '${curr.elem}' (bucket ${col}, depth ${depth}), copies = ${curr.count}. hasNext() -> true.`,
                highlightNode: { col, depth, type: 'EXAMINE' },
                iterator: {
                  current: { col, depth, elem: curr.elem, count: curr.count, id: curr.id },
                  copies: curr.count,
                  anchorCol: col,
                  visited: [...visited],
                  flashCopies: true
                }
              });
            } else {
              const nextCol = findNextBucket(col + 1);
              recordSnapshot(this.getSnapshotData(), {
                text: `End of chain in bucket ${col} (current.next is null). Scanning remaining buckets...`,
                highlightNode: { col, depth, type: 'MISS_PTR' },
                iterator: {
                  current: { col, depth, elem: curr.elem, count: curr.count, id: curr.id },
                  copies: 0,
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
                    current: { col, depth, elem: curr.elem, count: curr.count, id: curr.id },
                    copies: 0,
                    anchorCol: col,
                    visited: [...visited]
                  }
                });
              }

              if (nextCol !== -1) {
                const nextHead = this.table[nextCol];
                recordSnapshot(this.getSnapshotData(), {
                  text: `Found non-empty bucket ${nextCol}: current -> '${nextHead.elem}', copies = ${nextHead.count} (hasNext() -> true).`,
                  targetIndex: nextCol,
                  highlightNode: { col: nextCol, depth: 0, type: 'EXAMINE' },
                  iterator: {
                    current: { col: nextCol, depth: 0, elem: nextHead.elem, count: nextHead.count, id: nextHead.id },
                    copies: nextHead.count,
                    anchorCol: nextCol,
                    visited: [...visited],
                    flashCopies: true
                  }
                });
              } else {
                recordSnapshot(this.getSnapshotData(), {
                  text: `No more non-empty buckets: current = null, copies = 0 (hasNext() -> false). Yielded: [${visited.join(', ')}].`,
                  iterator: {
                    current: null,
                    copies: 0,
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
        text: 'Iteration complete. Garbage-collecting bag iterator.',
        iterator: {
          current: null,
          copies: 0,
          anchorCol: lastCol,
          visited: [...visited],
          cross: true
        },
        pause: true
      });

      this.cleanUp(
        recordSnapshot,
        visited.length
          ? `Iterated ${visited.length} item(s) across ${this.distinct} distinct: [${visited.join(', ')}]. Ready.`
          : 'Iterated 0 items (empty bag). Ready.'
      );
      return visited;
    }

    clear() {
      this.table = new Array(this.capacity).fill(null);
      this.distinct = 0;
      this.size = 0;
    }
  }

  Object.assign(domain, { BagNode, SeparateChainingHashBag, isPrime, nextPrime });
})(globalThis);
