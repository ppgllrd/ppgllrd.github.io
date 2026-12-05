(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const heap = (domains.heap = domains.heap || {});

  function emptyHeapMeta() {
    return {
      highlights: new Map(),
      activeEdges: [],
      heapifiedSet: null,
      activeSubtree: null,
      levelMap: null,
      arrows: []
    };
  }

  function makeMeta({
    highlights = [],
    activeEdges = [],
    heapifiedSet = null,
    activeSubtree = null,
    levelMap = null,
    arrows = []
  } = {}) {
    return {
      highlights: highlights instanceof Map ? new Map(highlights) : new Map(highlights),
      activeEdges: activeEdges.map(e => [...e]),
      heapifiedSet: heapifiedSet ? new Set(heapifiedSet) : null,
      activeSubtree: activeSubtree ? new Set(activeSubtree) : null,
      levelMap: levelMap ? new Map(levelMap) : null,
      arrows: arrows.map(a => ({ ...a }))
    };
  }

  const HeapUtils = {
    parentIdx(i) {
      return Math.floor((i - 1) / 2);
    },
    leftIdx(i) {
      return 2 * i + 1;
    },
    rightIdx(i) {
      return 2 * i + 2;
    },
    getCount(items) {
      return items ? items.length : 0;
    },
    getHeight(items) {
      if (!items || items.length === 0) return 0;
      return Math.floor(Math.log2(items.length)) + 1;
    },
    getMin(items) {
      return items && items.length > 0 ? items[0].value : null;
    },
    isValidMinHeap(items) {
      for (let i = 0; i < items.length; i++) {
        const l = 2 * i + 1;
        const r = 2 * i + 2;
        if (l < items.length && items[i].value > items[l].value) return false;
        if (r < items.length && items[i].value > items[r].value) return false;
      }
      return true;
    },
    getTraversals(items) {
      const array = [];
      const inorder = [];
      const preorder = [];
      const postorder = [];
      if (!items || items.length === 0) {
        return { array, inorder, preorder, postorder };
      }

      for (let i = 0; i < items.length; i++) array.push(items[i].value);

      const inFn = i => {
        if (i >= items.length) return;
        inFn(2 * i + 1);
        inorder.push(items[i].value);
        inFn(2 * i + 2);
      };
      const preFn = i => {
        if (i >= items.length) return;
        preorder.push(items[i].value);
        preFn(2 * i + 1);
        preFn(2 * i + 2);
      };
      const postFn = i => {
        if (i >= items.length) return;
        postFn(2 * i + 1);
        postFn(2 * i + 2);
        postorder.push(items[i].value);
      };

      inFn(0);
      preFn(0);
      postFn(0);
      return { array, inorder, preorder, postorder };
    },
    formatSummary(items) {
      const count = this.getCount(items);
      const height = this.getHeight(items);
      const minVal = this.getMin(items);
      const { array, inorder, preorder, postorder } = this.getTraversals(items);
      return {
        summary: `Nodes: ${count} | Height: ${height} | Min: ${minVal !== null ? minVal : '-'}`,
        array: array.length ? `[${array.join(', ')}]` : '-',
        preorder: preorder.length ? preorder.join(', ') : '-',
        inorder: inorder.length ? inorder.join(', ') : '-',
        postorder: postorder.length ? postorder.join(', ') : '-',
        minVal: minVal !== null ? String(minVal) : '-',
        valid: this.isValidMinHeap(items) ? 'Yes' : 'No'
      };
    }
  };

  class MinHeapModel {
    static nextId = 1;

    constructor(initial = []) {
      this.items = Object.freeze([...initial]);
    }

    snap(arr) {
      return Object.freeze([...arr]);
    }

    minimum(recorder) {
      if (this.items.length === 0) {
        recorder.emit(this.items, {
          meta: emptyHeapMeta(),
          pause: true,
          text: 'Heap is empty.'
        });
        return null;
      }

      const minVal = this.items[0].value;
      recorder.emit(this.items, {
        meta: makeMeta({ highlights: [[0, 'NEW']] }),
        pause: true,
        text: `Minimum element is ${minVal} (at index 0, O(1))`
      });
      recorder.emit(this.items, {
        meta: emptyHeapMeta(),
        text: `Minimum: ${minVal}. Ready.`
      });
      return minVal;
    }

    insert(value, recorder) {
      const arr = [...this.items];
      const newItem = Object.freeze({ id: MinHeapModel.nextId++, value });
      arr.push(newItem);
      this.items = this.snap(arr);

      let curr = arr.length - 1;
      recorder.emit(this.items, {
        meta: makeMeta({ highlights: [[curr, 'NEW']] }),
        pause: true,
        text: `Inserted ${value} at index ${curr}`
      });

      while (curr > 0) {
        const p = HeapUtils.parentIdx(curr);

        recorder.emit(this.items, {
          meta: makeMeta({
            highlights: [
              [curr, 'NEW'],
              [p, 'COMPARING']
            ],
            activeEdges: [[p, curr]]
          }),
          pause: true,
          text: `Comparing ${arr[curr].value} (idx ${curr}) with parent ${arr[p].value} (idx ${p})`
        });

        if (arr[curr].value < arr[p].value) {
          [arr[curr], arr[p]] = [arr[p], arr[curr]];
          this.items = this.snap(arr);

          recorder.emit(this.items, {
            meta: makeMeta({
              highlights: [[p, 'NEW']],
              activeEdges: [[p, curr]]
            }),
            text: `Swapped: ${arr[p].value} < ${arr[curr].value}`
          });
          curr = p;
        } else {
          recorder.emit(this.items, {
            meta: makeMeta({
              highlights: [
                [curr, 'SATISFIED'],
                [p, 'SATISFIED']
              ],
              activeEdges: [[p, curr]]
            }),
            pause: true,
            text: `Order Satisfied (${arr[p].value} <= ${arr[curr].value})`
          });
          break;
        }
      }

      if (curr === 0) {
        recorder.emit(this.items, {
          meta: makeMeta({ highlights: [[0, 'SATISFIED']] }),
          pause: true,
          text: 'Reached root (index 0).'
        });
      }

      recorder.emit(this.items, {
        meta: emptyHeapMeta(),
        text: `Inserted ${value}. Ready.`
      });
      return true;
    }

    extractMin(recorder) {
      if (this.items.length === 0) {
        recorder.emit(this.items, {
          meta: emptyHeapMeta(),
          pause: true,
          text: 'Heap is empty.'
        });
        return null;
      }

      const minItem = this.items[0];
      const lastIdx = this.items.length - 1;
      const lastItem = this.items[lastIdx];

      recorder.emit(this.items, {
        meta: makeMeta({ highlights: [[0, 'DELETE']] }),
        pause: true,
        text: `Extracting Min: ${minItem.value} (at root index 0)`
      });

      if (this.items.length === 1) {
        this.items = this.snap([]);
        recorder.emit(this.items, {
          meta: emptyHeapMeta(),
          text: `Deleted ${minItem.value}. Heap is now empty.`
        });
        return minItem.value;
      }

      recorder.emit(this.items, {
        meta: makeMeta({
          highlights: [
            [0, 'DELETE'],
            [lastIdx, 'NEW']
          ],
          arrows: [{ from: lastIdx, to: 0 }]
        }),
        pause: true,
        text: `Moving last element ${lastItem.value} (idx ${lastIdx}) to root...`
      });

      const arr = this.items.slice(0, -1);
      arr[0] = lastItem;
      this.items = this.snap(arr);

      recorder.emit(this.items, {
        meta: makeMeta({ highlights: [[0, 'NEW']] }),
        text: `Replaced root with ${lastItem.value}`
      });

      this.heapifyDown(0, recorder);
      recorder.emit(this.items, {
        meta: emptyHeapMeta(),
        text: `Deleted Min (${minItem.value}). Ready.`
      });
      return minItem.value;
    }

    buildHeap(values, recorder) {
      const arr = values.map(v => Object.freeze({ id: MinHeapModel.nextId++, value: v }));
      this.items = this.snap(arr);
      const heapifiedSet = new Set();

      const getSubtreeSet = rootIdx => {
        const set = new Set();
        const collect = idx => {
          if (idx >= this.items.length) return;
          set.add(idx);
          collect(HeapUtils.leftIdx(idx));
          collect(HeapUtils.rightIdx(idx));
        };
        collect(rootIdx);
        return set;
      };

      recorder.emit(this.items, {
        meta: emptyHeapMeta(),
        pause: true,
        text: 'Initial Unsorted Array (Floyd O(n))'
      });

      const startIdx = Math.floor(this.items.length / 2) - 1;
      for (let i = startIdx + 1; i < this.items.length; i++) {
        heapifiedSet.add(i);
      }

      if (heapifiedSet.size > 0) {
        recorder.emit(this.items, {
          meta: makeMeta({ heapifiedSet }),
          pause: true,
          text: `Leaves (indices ${startIdx + 1}..${this.items.length - 1}) are trivial heaps`
        });
      }

      for (let i = startIdx; i >= 0; i--) {
        const activeSubtree = getSubtreeSet(i);

        recorder.emit(this.items, {
          meta: makeMeta({
            highlights: [[i, 'NEW']],
            heapifiedSet,
            activeSubtree
          }),
          pause: true,
          text: `Heapifying down from index ${i} (${this.items[i].value})`
        });

        this.heapifyDown(i, recorder, heapifiedSet, true, activeSubtree);
        activeSubtree.forEach(idx => heapifiedSet.add(idx));

        recorder.emit(this.items, {
          meta: makeMeta({
            heapifiedSet,
            activeSubtree
          }),
          pause: true,
          text: `Subtree at index ${i} heapified`
        });
      }

      recorder.emit(this.items, {
        meta: makeMeta({ heapifiedSet }),
        pause: true,
        text: 'Build Heap complete!'
      });
      recorder.emit(this.items, {
        meta: emptyHeapMeta(),
        text: 'Build Heap complete. Ready.'
      });
    }

    heapifyDown(startIndex, recorder, persistentSet = null, isBuildHeap = false, activeSubtree = null) {
      let index = startIndex;
      const arr = [...this.items];
      const size = arr.length;

      while (true) {
        const left = HeapUtils.leftIdx(index);
        const right = HeapUtils.rightIdx(index);
        let smallestChildIdx = -1;

        if (left < size && right < size) {
          recorder.emit(this.items, {
            meta: makeMeta({
              highlights: [
                [left, 'SELECTED'],
                [right, 'SELECTED']
              ],
              activeEdges: [
                [index, left],
                [index, right]
              ],
              heapifiedSet: persistentSet,
              activeSubtree
            }),
            pause: true,
            text: `Comparing children: ${arr[left].value} (idx ${left}) vs ${arr[right].value} (idx ${right})`
          });
          smallestChildIdx = arr[left].value <= arr[right].value ? left : right;
        } else if (left < size) {
          smallestChildIdx = left;
        } else {
          recorder.emit(this.items, {
            meta: makeMeta({
              highlights: [[index, 'SATISFIED']],
              heapifiedSet: persistentSet,
              activeSubtree
            }),
            pause: true,
            text: `Reached leaf at index ${index}`
          });
          break;
        }

        recorder.emit(this.items, {
          meta: makeMeta({
            highlights: [
              [index, 'NEW'],
              [smallestChildIdx, 'SELECTED']
            ],
            activeEdges: [[index, smallestChildIdx]],
            heapifiedSet: persistentSet,
            activeSubtree
          }),
          pause: true,
          text: `Comparing Parent ${arr[index].value} (idx ${index}) vs Smallest Child ${arr[smallestChildIdx].value} (idx ${smallestChildIdx})`
        });

        if (arr[smallestChildIdx].value < arr[index].value) {
          [arr[index], arr[smallestChildIdx]] = [arr[smallestChildIdx], arr[index]];
          this.items = this.snap(arr);

          let oldIdxColor = 'DEFAULT';
          if (isBuildHeap && persistentSet) {
            persistentSet.add(index);
            oldIdxColor = 'HEAPIFIED';
          }

          recorder.emit(this.items, {
            meta: makeMeta({
              highlights: [
                [smallestChildIdx, 'NEW'],
                [index, oldIdxColor]
              ],
              activeEdges: [[index, smallestChildIdx]],
              heapifiedSet: persistentSet,
              activeSubtree
            }),
            pause: false,
            text: `Swapped index ${index} and ${smallestChildIdx}`
          });
          index = smallestChildIdx;
        } else {
          recorder.emit(this.items, {
            meta: makeMeta({
              highlights: [
                [index, 'SATISFIED'],
                [smallestChildIdx, 'SATISFIED']
              ],
              activeEdges: [[index, smallestChildIdx]],
              heapifiedSet: persistentSet,
              activeSubtree
            }),
            pause: true,
            text: `Order Satisfied (${arr[index].value} <= ${arr[smallestChildIdx].value})`
          });
          break;
        }
      }
    }

    visualizeArrayMapping(recorder) {
      if (this.items.length === 0) {
        recorder.emit(this.items, {
          meta: emptyHeapMeta(),
          pause: true,
          text: 'Heap is empty.'
        });
        return;
      }

      const levelMap = new Map();
      const depth = Math.floor(Math.log2(this.items.length));

      recorder.emit(this.items, {
        meta: emptyHeapMeta(),
        text: 'Starting Array Mapping visualization...'
      });

      for (let level = 0; level <= depth; level++) {
        const startIdx = Math.pow(2, level) - 1;
        const endIdx = Math.min(Math.pow(2, level + 1) - 2, this.items.length - 1);

        for (let i = startIdx; i <= endIdx; i++) {
          levelMap.set(i, level);
        }

        recorder.emit(this.items, {
          meta: makeMeta({ levelMap }),
          pause: true,
          text: `Level ${level} -> Array indices [${startIdx} .. ${endIdx}]`
        });
      }

      recorder.emit(this.items, {
        meta: makeMeta({ levelMap }),
        text: 'Mapping complete: tree levels correspond to contiguous array slices.'
      });
    }
  }

  heap.emptyHeapMeta = emptyHeapMeta;
  heap.makeMeta = makeMeta;
  heap.HeapUtils = HeapUtils;
  heap.MinHeapModel = MinHeapModel;
})(globalThis);
