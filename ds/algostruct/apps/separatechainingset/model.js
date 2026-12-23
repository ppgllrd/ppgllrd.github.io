(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechainingset = domains.separatechainingset || {});

  const hashCommon = AlgoStruct.families.hash;
  const { isPrime, nextPrime } = hashCommon;

  class SetNode {
    static nextId = 0;
    constructor(elem, next = null, id = null) {
      this.elem = String(elem);
      this.next = next;
      this.id = id ?? SetNode.nextId++;
    }
  }

  class SeparateChainingHashSet {
    constructor(capacity = 5, maxLoadFactor = 2, initialData = null) {
      this.history = [];
      if (initialData) {
        this.capacity = initialData.capacity ?? capacity;
        this.maxLoadFactor = initialData.maxLoadFactor ?? maxLoadFactor;
        let computedSize = 0;
        this.table = (initialData.table || []).map(chain => {
          let next = null;
          for (let i = chain.length - 1; i >= 0; i--) {
            const item = chain[i];
            computedSize++;
            const val = item.elem !== undefined ? item.elem : item.key;
            next = new SetNode(val, next, item.id);
            if (item.id >= SetNode.nextId) SetNode.nextId = item.id + 1;
          }
          return next;
        });
        if (this.table.length !== this.capacity) {
          this.table = new Array(this.capacity).fill(null);
          this.size = 0;
        } else {
          this.size = initialData.size ?? computedSize;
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
          const newHead = new SetNode(curr.elem, null, curr.id);
          let newCurr = newHead;
          curr = curr.next;
          while (curr) {
            newCurr.next = new SetNode(curr.elem, null, curr.id);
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
          list.push({ id: curr.id, elem: curr.elem });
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

    hashDetails(elem, cap = this.capacity) {
      return hashCommon.hashDetails(elem, cap, { verboseMask: true });
    }

    hash(elem) {
      return this.hashDetails(elem).idx;
    }

    findNodeSilent(elem) {
      const target = String(elem);
      const idx = this.hash(target);
      let curr = this.table[idx];
      let depth = 0;
      while (curr) {
        if (curr.elem === target) return { node: curr, idx, depth };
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
        const missText = lookupKind === 'contains'
          ? `Bucket ${idx} is empty. contains('${elem}') -> false.`
          : `Bucket ${idx} is empty (Miss).`;
        recordSnapshot(this.getSnapshotData(), {
          text: missText,
          hashCalc,
          targetIndex: idx,
          missIndex: idx,
          lookupKind,
          pause: true
        });
        return { found: false, depth: 0, idx, hashCalc };
      }

      let curr = this.table[idx];
      let depth = 0;

      while (curr) {
        if (curr.elem === elem) {
          const hitText = lookupKind === 'contains'
            ? `contains('${elem}') -> true (bucket ${idx}, depth ${depth}).`
            : `Found '${curr.elem}' at bucket ${idx}, depth ${depth} (Hit).`;
          recordSnapshot(this.getSnapshotData(), {
            text: hitText,
            hashCalc,
            targetIndex: idx,
            highlightNode: { col: idx, depth, type: 'HIT' },
            lookupKind,
            pause: true
          });
          return { found: true, depth, idx, hashCalc };
        }

        recordSnapshot(this.getSnapshotData(), {
          text: `Comparing '${elem}' with '${curr.elem}'...`,
          hashCalc,
          targetIndex: idx,
          highlightNode: { col: idx, depth, type: 'EXAMINE' },
          lookupKind
        });

        if (!curr.next) {
          const missText = lookupKind === 'contains'
            ? `End of chain. contains('${elem}') -> false.`
            : `End of chain. Element '${elem}' not found (Miss).`;
          recordSnapshot(this.getSnapshotData(), {
            text: missText,
            hashCalc,
            targetIndex: idx,
            highlightNode: { col: idx, depth, type: 'MISS_PTR' },
            lookupKind,
            pause: true
          });
          return { found: false, depth, idx, hashCalc };
        }

        curr = curr.next;
        depth++;
      }
      return { found: false, depth, idx, hashCalc };
    }

    insert(rawElem, recordSnapshot, recordHistory = true) {
      const elem = String(rawElem);
      if (recordHistory) this.saveToHistory();

      let rehashed = false;
      const existing = this.findNodeSilent(elem);
      if (!existing && this.loadFactor() > this.maxLoadFactor) {
        this.rehash(recordSnapshot);
        rehashed = true;
      }

      const result = this.performSearchLogic(elem, recordSnapshot);

      if (result.found) {
        let curr = this.table[result.idx];
        let d = 0;
        while (curr && d < result.depth) {
          curr = curr.next;
          d++;
        }
        if (curr) curr.elem = elem;

        recordSnapshot(this.getSnapshotData(), {
          text: `Element '${elem}' already in set at bucket ${result.idx}: updating in place (size stays ${this.size}).`,
          hashCalc: result.hashCalc,
          targetIndex: result.idx,
          highlightNode: { col: result.idx, depth: result.depth, type: 'UPDATE' },
          pause: true
        });

        if (recordHistory && !rehashed) this.discardLastHistory();
        this.cleanUp(recordSnapshot, `Updated '${elem}'. Ready.`);
        return { changed: rehashed, updated: true, idx: result.idx };
      }

      const idx = result.idx;
      const newNode = new SetNode(elem, this.table[idx]);
      this.table[idx] = newNode;
      this.size++;

      recordSnapshot(this.getSnapshotData(), {
        text: `Inserting '${elem}' at head of bucket ${idx}...`,
        hashCalc: result.hashCalc,
        targetIndex: idx,
        animation: 'slideDown',
        animationCol: idx,
        highlightNode: { col: idx, depth: 0, type: 'HIT' },
        pause: true
      });

      this.cleanUp(recordSnapshot, `Inserted '${elem}'. Ready.`);
      return { changed: true, updated: false, idx };
    }

    contains(rawElem, recordSnapshot) {
      const elem = String(rawElem);
      const res = this.performSearchLogic(elem, recordSnapshot, 'contains');
      this.cleanUp(recordSnapshot, `contains('${elem}') = ${res.found}. Ready.`);
      return res.found;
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
      const oldData = this.getSnapshotData();

      recordSnapshot(oldData, {
        text: `Removing '${elem}' from bucket ${idx}. Sliding chain up...`,
        hashCalc: result.hashCalc,
        targetIndex: idx,
        animation: 'slideUp',
        animationCol: idx,
        animationDepth: result.depth
      });

      let curr = this.table[idx];
      let prev = null;
      while (curr && curr.elem !== elem) {
        prev = curr;
        curr = curr.next;
      }
      if (prev) prev.next = curr.next;
      else this.table[idx] = curr.next;
      this.size--;

      recordSnapshot(this.getSnapshotData(), {
        text: `Deleted '${elem}'.`,
        hashCalc: result.hashCalc,
        targetIndex: idx,
        pause: true
      });

      this.cleanUp(recordSnapshot, `Deleted '${elem}'. Ready.`);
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
          allNodes.push({ elem: curr.elem, id: curr.id, oldIdx: i, oldDepth: depth });
          curr = curr.next;
          depth++;
        }
      }

      const processedIds = [];
      for (const nodeInfo of allNodes) {
        const hInfo = this.hashDetails(nodeInfo.elem);
        const newIdx = hInfo.idx;
        const newNode = new SetNode(nodeInfo.elem, this.table[newIdx], nodeInfo.id);
        this.table[newIdx] = newNode;

        recordSnapshot(this.getSnapshotData(), {
          text: `Rehashing '${nodeInfo.elem}': bucket ${nodeInfo.oldIdx} -> ${newIdx} (${hInfo.desc})`,
          rehashMode: true,
          phase: 'FLYING',
          oldTable: oldSerialized,
          oldCapacity,
          processedIds: [...processedIds],
          flyingNode: {
            elem: nodeInfo.elem,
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
          text: 'Set iterator created: table is empty, current = null (hasNext() -> false).',
          iterator: { current: null, anchorCol: lastCol, visited: [] },
          pause: true
        });
      } else {
        const firstNode = this.table[firstCol];
        recordSnapshot(this.getSnapshotData(), {
          text: firstCol > 0
            ? `Set iterator created: skipped empty bucket(s) 0..${firstCol - 1}, current -> '${firstNode.elem}' (bucket ${firstCol}).`
            : `Set iterator created: current -> '${firstNode.elem}' (bucket 0).`,
          targetIndex: firstCol,
          highlightNode: { col: firstCol, depth: 0, type: 'EXAMINE' },
          iterator: {
            current: { col: firstCol, depth: 0, elem: firstNode.elem, id: firstNode.id },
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
            visited.push(curr.elem);
            recordSnapshot(this.getSnapshotData(), {
              text: `next() yields '${curr.elem}' (bucket ${col}, depth ${depth}).`,
              iterator: {
                current: { col, depth, elem: curr.elem, id: curr.id },
                anchorCol: col,
                visited: [...visited],
                flashYieldNode: true
              },
              pause: true
            });

            if (curr.next) {
              recordSnapshot(this.getSnapshotData(), {
                text: `Advancing current to current.next ('${curr.next.elem}').`,
                iterator: {
                  current: { col, depth, elem: curr.elem, id: curr.id },
                  anchorCol: col,
                  visited: [...visited],
                  flashCurrent: true
                }
              });

              const nxt = curr.next;
              depth++;
              curr = nxt;
              recordSnapshot(this.getSnapshotData(), {
                text: `current -> '${curr.elem}' (bucket ${col}, depth ${depth}). hasNext() -> true.`,
                highlightNode: { col, depth, type: 'EXAMINE' },
                iterator: {
                  current: { col, depth, elem: curr.elem, id: curr.id },
                  anchorCol: col,
                  visited: [...visited]
                }
              });
            } else {
              const nextCol = findNextBucket(col + 1);
              recordSnapshot(this.getSnapshotData(), {
                text: `End of chain in bucket ${col} (current.next is null). Scanning remaining buckets...`,
                highlightNode: { col, depth, type: 'MISS_PTR' },
                iterator: {
                  current: { col, depth, elem: curr.elem, id: curr.id },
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
                    current: { col, depth, elem: curr.elem, id: curr.id },
                    anchorCol: col,
                    visited: [...visited]
                  }
                });
              }

              if (nextCol !== -1) {
                const nextHead = this.table[nextCol];
                recordSnapshot(this.getSnapshotData(), {
                  text: `Found non-empty bucket ${nextCol}: current -> '${nextHead.elem}' (hasNext() -> true).`,
                  targetIndex: nextCol,
                  highlightNode: { col: nextCol, depth: 0, type: 'EXAMINE' },
                  iterator: {
                    current: { col: nextCol, depth: 0, elem: nextHead.elem, id: nextHead.id },
                    anchorCol: nextCol,
                    visited: [...visited]
                  }
                });
              } else {
                recordSnapshot(this.getSnapshotData(), {
                  text: `No more non-empty buckets: current = null (hasNext() -> false). Yielded: {${visited.join(', ')}}.`,
                  iterator: {
                    current: null,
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
        text: 'Iteration complete. Garbage-collecting set iterator.',
        iterator: {
          current: null,
          anchorCol: lastCol,
          visited: [...visited],
          cross: true
        },
        pause: true
      });

      this.cleanUp(
        recordSnapshot,
        visited.length
          ? `Iterated ${visited.length} element(s): {${visited.join(', ')}}. Ready.`
          : 'Iterated 0 elements (empty set). Ready.'
      );
      return visited;
    }

    clear() {
      this.table = new Array(this.capacity).fill(null);
      this.size = 0;
    }
  }

  Object.assign(domain, { SetNode, SeparateChainingHashSet, isPrime, nextPrime });
})(globalThis);
