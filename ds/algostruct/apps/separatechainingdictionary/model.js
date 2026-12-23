(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechainingdictionary = domains.separatechainingdictionary || {});

  const hashCommon = AlgoStruct.families.hash;
  const { isPrime, nextPrime } = hashCommon;

  class DictionaryNode {
    static nextId = 0;
    constructor(key, value, next = null, ids = null) {
      this.key = String(key);
      this.value = String(value);
      this.next = next;
      this.id = ids?.id ?? DictionaryNode.nextId++;
      this.entryId = ids?.entryId ?? DictionaryNode.nextId++;
    }
  }

  class SeparateChainingHashDictionary {
    constructor(capacity = 5, maxLoadFactor = 1.5, initialData = null) {
      this.history = [];
      if (initialData) {
        this.capacity = initialData.capacity ?? capacity;
        this.maxLoadFactor = initialData.maxLoadFactor ?? maxLoadFactor;
        this.size = initialData.size ?? 0;
        this.table = (initialData.table || []).map(chain => {
          let next = null;
          for (let i = chain.length - 1; i >= 0; i--) {
            const item = chain[i];
            next = new DictionaryNode(item.key, item.value, next, {
              id: item.id,
              entryId: item.entryId
            });
            if (item.id >= DictionaryNode.nextId) DictionaryNode.nextId = item.id + 1;
            if (item.entryId >= DictionaryNode.nextId) DictionaryNode.nextId = item.entryId + 1;
          }
          return next;
        });
        if (this.table.length !== this.capacity) {
          this.table = new Array(this.capacity).fill(null);
        }
      } else {
        this.capacity = capacity;
        this.table = new Array(capacity).fill(null);
        this.size = 0;
        this.maxLoadFactor = maxLoadFactor;
      }
    }

    cloneTable(table) {
      const newTable = new Array(table.length).fill(null);
      for (let i = 0; i < table.length; i++) {
        if (table[i]) {
          let curr = table[i];
          const newHead = new DictionaryNode(curr.key, curr.value, null, {
            id: curr.id,
            entryId: curr.entryId
          });
          let newCurr = newHead;
          curr = curr.next;
          while (curr) {
            newCurr.next = new DictionaryNode(curr.key, curr.value, null, {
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
            key: curr.key,
            value: curr.value
          });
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
        size: this.size,
        capacity: this.capacity,
        maxLoadFactor: this.maxLoadFactor,
        maxDepth: this.getMaxDepth()
      };
    }

    performSearchLogic(rawKey, recordSnapshot, lookupKind = null) {
      const key = String(rawKey);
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
        text: `Finder: hash('${key}') -> ${hInfo.desc}`,
        hashCalc,
        targetIndex: idx,
        lookupKind
      });

      if (this.table[idx] === null) {
        const missText = lookupKind === 'valueOf'
          ? `Bucket ${idx} is empty. valueOf('${key}') -> null.`
          : lookupKind === 'isDefinedAt'
            ? `Bucket ${idx} is empty. isDefinedAt('${key}') -> false.`
            : `Bucket ${idx} is empty (Miss).`;
        recordSnapshot(this.getSnapshotData(), {
          text: missText,
          hashCalc,
          targetIndex: idx,
          missIndex: idx,
          lookupKind,
          pause: true
        });
        return { found: false, depth: 0, idx, hashCalc, value: null };
      }

      let curr = this.table[idx];
      let depth = 0;

      while (curr) {
        if (curr.key === key) {
          const hitText = lookupKind === 'valueOf'
            ? `valueOf('${key}') -> '${curr.value}' (bucket ${idx}, depth ${depth}).`
            : lookupKind === 'isDefinedAt'
              ? `isDefinedAt('${key}') -> true (bucket ${idx}, depth ${depth}).`
              : `Found (${curr.key}, ${curr.value}) at bucket ${idx}, depth ${depth} (Hit).`;
          recordSnapshot(this.getSnapshotData(), {
            text: hitText,
            hashCalc,
            targetIndex: idx,
            highlightNode: { col: idx, depth, type: 'HIT' },
            lookupKind,
            pause: true
          });
          return { found: true, depth, idx, hashCalc, value: curr.value };
        }

        recordSnapshot(this.getSnapshotData(), {
          text: `Comparing '${key}' with entry.key '${curr.key}'...`,
          hashCalc,
          targetIndex: idx,
          highlightNode: { col: idx, depth, type: 'EXAMINE' },
          lookupKind
        });

        if (!curr.next) {
          const missText = lookupKind === 'valueOf'
            ? `End of chain. valueOf('${key}') -> null.`
            : lookupKind === 'isDefinedAt'
              ? `End of chain. isDefinedAt('${key}') -> false.`
              : `End of chain. Key '${key}' not found (Miss).`;
          recordSnapshot(this.getSnapshotData(), {
            text: missText,
            hashCalc,
            targetIndex: idx,
            highlightNode: { col: idx, depth, type: 'MISS_PTR' },
            lookupKind,
            pause: true
          });
          return { found: false, depth, idx, hashCalc, value: null };
        }

        curr = curr.next;
        depth++;
      }
      return { found: false, depth, idx, hashCalc, value: null };
    }

    insert(rawKey, rawValue, recordSnapshot, recordHistory = true) {
      const key = String(rawKey);
      const value = String(rawValue);
      if (recordHistory) this.saveToHistory();

      let rehashed = false;
      if (this.loadFactor() > this.maxLoadFactor) {
        this.rehash(recordSnapshot);
        rehashed = true;
      }

      const result = this.performSearchLogic(key, recordSnapshot);

      if (result.found) {
        let curr = this.table[result.idx];
        let d = 0;
        while (curr && d < result.depth) {
          curr = curr.next;
          d++;
        }
        const oldValue = curr ? curr.value : value;
        if (curr) curr.value = value;

        recordSnapshot(this.getSnapshotData(), {
          text: `Key '${key}' found at bucket ${result.idx}: updating entry.value '${oldValue}' → '${value}' (size stays ${this.size}).`,
          hashCalc: result.hashCalc,
          targetIndex: result.idx,
          highlightNode: { col: result.idx, depth: result.depth, type: 'UPDATE' },
          pause: true
        });

        const changed = rehashed || oldValue !== value;
        if (recordHistory && !changed) this.discardLastHistory();
        this.cleanUp(recordSnapshot, `Updated (${key}, ${value}). Ready.`);
        return { changed, updated: true, idx: result.idx };
      }

      const idx = result.idx;
      const newNode = new DictionaryNode(key, value, this.table[idx]);
      this.table[idx] = newNode;
      this.size++;

      recordSnapshot(this.getSnapshotData(), {
        text: `Inserting (${key}, ${value}) at head of bucket ${idx}...`,
        hashCalc: result.hashCalc,
        targetIndex: idx,
        animation: 'slideDown',
        animationCol: idx,
        highlightNode: { col: idx, depth: 0, type: 'HIT' },
        pause: true
      });

      this.cleanUp(recordSnapshot, `Inserted (${key}, ${value}). Ready.`);
      return { changed: true, updated: false, idx };
    }

    valueOf(rawKey, recordSnapshot) {
      const key = String(rawKey);
      const res = this.performSearchLogic(key, recordSnapshot, 'valueOf');
      this.cleanUp(
        recordSnapshot,
        res.found ? `valueOf('${key}') = '${res.value}'. Ready.` : `valueOf('${key}') -> null. Ready.`
      );
      return res.found ? res.value : null;
    }

    isDefinedAt(rawKey, recordSnapshot) {
      const key = String(rawKey);
      const res = this.performSearchLogic(key, recordSnapshot, 'isDefinedAt');
      this.cleanUp(recordSnapshot, `isDefinedAt('${key}') = ${res.found}. Ready.`);
      return res.found;
    }

    delete(rawKey, recordSnapshot, recordHistory = true) {
      const key = String(rawKey);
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
        text: `Removing (${key}, ${result.value}) from bucket ${idx}. Sliding chain up...`,
        hashCalc: result.hashCalc,
        targetIndex: idx,
        animation: 'slideUp',
        animationCol: idx,
        animationDepth: result.depth
      });

      let curr = this.table[idx];
      let prev = null;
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
        targetIndex: idx,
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
        let curr = oldTableRef[i];
        let depth = 0;
        while (curr) {
          allNodes.push({
            id: curr.id,
            entryId: curr.entryId,
            key: curr.key,
            value: curr.value,
            oldIdx: i,
            oldDepth: depth
          });
          curr = curr.next;
          depth++;
        }
      }

      const processedIds = [];
      for (const nodeInfo of allNodes) {
        const hInfo = this.hashDetails(nodeInfo.key);
        const newIdx = hInfo.idx;
        const newNode = new DictionaryNode(nodeInfo.key, nodeInfo.value, this.table[newIdx], {
          id: nodeInfo.id,
          entryId: nodeInfo.entryId
        });
        this.table[newIdx] = newNode;

        recordSnapshot(this.getSnapshotData(), {
          text: `Rehashing (${nodeInfo.key}, ${nodeInfo.value}): bucket ${nodeInfo.oldIdx} -> ${newIdx} (${hInfo.desc})`,
          rehashMode: true,
          phase: 'FLYING',
          oldTable: oldSerialized,
          oldCapacity,
          processedIds: [...processedIds],
          flyingNode: {
            id: nodeInfo.id,
            entryId: nodeInfo.entryId,
            key: nodeInfo.key,
            value: nodeInfo.value,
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
          text: 'Entry iterator created: table is empty, current = null (hasNext() -> false).',
          iterator: { current: null, anchorCol: lastCol, visited: [] },
          pause: true
        });
      } else {
        const firstNode = this.table[firstCol];
        recordSnapshot(this.getSnapshotData(), {
          text: firstCol > 0
            ? `Entry iterator created: skipped empty bucket(s) 0..${firstCol - 1}, current -> (${firstNode.key}, ${firstNode.value}) (bucket ${firstCol}).`
            : `Entry iterator created: current -> (${firstNode.key}, ${firstNode.value}) (bucket 0).`,
          targetIndex: firstCol,
          highlightNode: { col: firstCol, depth: 0, type: 'EXAMINE' },
          iterator: {
            current: { col: firstCol, depth: 0, key: firstNode.key, value: firstNode.value, id: firstNode.id },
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
            const pair = { key: curr.key, value: curr.value };
            visited.push(pair);
            recordSnapshot(this.getSnapshotData(), {
              text: `next() yields (${curr.key}, ${curr.value}) (bucket ${col}, depth ${depth}).`,
              iterator: {
                current: { col, depth, key: curr.key, value: curr.value, id: curr.id },
                anchorCol: col,
                visited: visited.map(p => ({ ...p })),
                flashYieldNode: true
              },
              pause: true
            });

            if (curr.next) {
              recordSnapshot(this.getSnapshotData(), {
                text: `Advancing current to current.next (${curr.next.key}, ${curr.next.value}).`,
                iterator: {
                  current: { col, depth, key: curr.key, value: curr.value, id: curr.id },
                  anchorCol: col,
                  visited: visited.map(p => ({ ...p })),
                  flashCurrent: true
                }
              });

              const nxt = curr.next;
              depth++;
              curr = nxt;
              recordSnapshot(this.getSnapshotData(), {
                text: `current -> (${curr.key}, ${curr.value}) (bucket ${col}, depth ${depth}). hasNext() -> true.`,
                highlightNode: { col, depth, type: 'EXAMINE' },
                iterator: {
                  current: { col, depth, key: curr.key, value: curr.value, id: curr.id },
                  anchorCol: col,
                  visited: visited.map(p => ({ ...p }))
                }
              });
            } else {
              const nextCol = findNextBucket(col + 1);
              recordSnapshot(this.getSnapshotData(), {
                text: `End of chain in bucket ${col} (current.next is null). Scanning remaining buckets...`,
                highlightNode: { col, depth, type: 'MISS_PTR' },
                iterator: {
                  current: { col, depth, key: curr.key, value: curr.value, id: curr.id },
                  anchorCol: col,
                  visited: visited.map(p => ({ ...p })),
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
                    current: { col, depth, key: curr.key, value: curr.value, id: curr.id },
                    anchorCol: col,
                    visited: visited.map(p => ({ ...p }))
                  }
                });
              }

              if (nextCol !== -1) {
                const nextHead = this.table[nextCol];
                recordSnapshot(this.getSnapshotData(), {
                  text: `Found non-empty bucket ${nextCol}: current -> (${nextHead.key}, ${nextHead.value}) (hasNext() -> true).`,
                  targetIndex: nextCol,
                  highlightNode: { col: nextCol, depth: 0, type: 'EXAMINE' },
                  iterator: {
                    current: { col: nextCol, depth: 0, key: nextHead.key, value: nextHead.value, id: nextHead.id },
                    anchorCol: nextCol,
                    visited: visited.map(p => ({ ...p }))
                  }
                });
              } else {
                recordSnapshot(this.getSnapshotData(), {
                  text: `No more non-empty buckets: current = null (hasNext() -> false). Yielded: [${visited.map(p => `(${p.key}, ${p.value})`).join(', ')}].`,
                  iterator: {
                    current: null,
                    anchorCol: col,
                    visited: visited.map(p => ({ ...p }))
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
        text: 'Iteration complete. Garbage-collecting entry iterator.',
        iterator: {
          current: null,
          anchorCol: lastCol,
          visited: visited.map(p => ({ ...p })),
          cross: true
        },
        pause: true
      });

      this.cleanUp(
        recordSnapshot,
        visited.length
          ? `Iterated ${visited.length} entry/entries: [${visited.map(p => `(${p.key}, ${p.value})`).join(', ')}]. Ready.`
          : 'Iterated 0 entries (empty dictionary). Ready.'
      );
      return visited;
    }

    clear() {
      this.table = new Array(this.capacity).fill(null);
      this.size = 0;
    }
  }

  Object.assign(domain, { DictionaryNode, SeparateChainingHashDictionary, isPrime, nextPrime });
})(globalThis);
