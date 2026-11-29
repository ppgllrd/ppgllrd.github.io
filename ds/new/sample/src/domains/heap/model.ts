import { TraceRecorder } from '../../core/trace';

export interface HeapItem {
  readonly id: number;
  readonly value: number;
}

export type HeapHighlightRole = 'DEFAULT' | 'VISIT' | 'NEW' | 'PIVOT' | 'CHILD' | 'FOUND' | 'DELETE';

export interface HeapTraceMeta extends Record<string, unknown> {
  highlights: Map<number, HeapHighlightRole>;
  activeIndices: number[];
  swapPair?: [number, number];
}

export function emptyHeapMeta(): HeapTraceMeta {
  return {
    highlights: new Map(),
    activeIndices: []
  };
}

function makeMeta(
  highlights: Array<[number, HeapHighlightRole]> = [],
  activeIndices: number[] = [],
  swapPair?: [number, number]
): HeapTraceMeta {
  return {
    highlights: new Map(highlights),
    activeIndices,
    swapPair
  };
}

export const HeapUtils = {
  parentIdx(i: number): number {
    return Math.floor((i - 1) / 2);
  },
  leftIdx(i: number): number {
    return 2 * i + 1;
  },
  rightIdx(i: number): number {
    return 2 * i + 2;
  },
  isValidMinHeap(items: ReadonlyArray<HeapItem>): boolean {
    for (let i = 0; i < items.length; i++) {
      const l = 2 * i + 1;
      const r = 2 * i + 2;
      if (l < items.length && items[i].value > items[l].value) return false;
      if (r < items.length && items[i].value > items[r].value) return false;
    }
    return true;
  },
  formatSummary(items: ReadonlyArray<HeapItem>) {
    const height = items.length === 0 ? 0 : Math.floor(Math.log2(items.length)) + 1;
    return {
      summary: `Size: ${items.length} | Height: ${height} | Min: ${items.length ? items[0].value : '-'}`,
      array: items.length ? `[${items.map(x => x.value).join(', ')}]` : 'empty',
      minVal: items.length ? String(items[0].value) : 'NULL',
      valid: this.isValidMinHeap(items) ? 'Yes' : 'No'
    };
  }
};

export class MinHeapModel {
  static nextId = 1;
  public items: ReadonlyArray<HeapItem>;

  constructor(initial: ReadonlyArray<HeapItem> = []) {
    this.items = Object.freeze([...initial]);
  }

  private snap(arr: HeapItem[]): ReadonlyArray<HeapItem> {
    return Object.freeze([...arr]);
  }

  insert(value: number, recorder: TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>): void {
    const arr = [...this.items];
    const newItem: HeapItem = Object.freeze({ id: MinHeapModel.nextId++, value });
    arr.push(newItem);
    let idx = arr.length - 1;

    recorder.emit(this.snap(arr), {
      meta: makeMeta([[newItem.id, 'NEW']], [idx]),
      text: `Appended ${value} at array index ${idx}.`,
      pause: true
    });

    while (idx > 0) {
      const pIdx = HeapUtils.parentIdx(idx);
      const cur = arr[idx];
      const parent = arr[pIdx];

      recorder.emit(this.snap(arr), {
        meta: makeMeta(
          [
            [cur.id, 'NEW'],
            [parent.id, 'VISIT']
          ],
          [idx, pIdx]
        ),
        text: `Compare child ${cur.value} (idx ${idx}) with parent ${parent.value} (idx ${pIdx}).`,
        pause: true
      });

      if (cur.value < parent.value) {
        arr[idx] = parent;
        arr[pIdx] = cur;
        recorder.emit(this.snap(arr), {
          meta: makeMeta(
            [
              [cur.id, 'PIVOT'],
              [parent.id, 'CHILD']
            ],
            [pIdx, idx],
            [pIdx, idx]
          ),
          text: `${cur.value} < ${parent.value}: sift up (swap indices ${idx} and ${pIdx}).`,
          pause: true
        });
        idx = pIdx;
      } else {
        recorder.emit(this.snap(arr), {
          meta: makeMeta([[cur.id, 'FOUND']], [idx]),
          text: `${cur.value} >= ${parent.value}: min-heap property satisfied.`
        });
        break;
      }
    }

    this.items = this.snap(arr);
    recorder.emit(this.items, {
      meta: emptyHeapMeta(),
      text: `Inserted ${value}. Ready.`
    });
  }

  extractMin(recorder: TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>): number | null {
    if (this.items.length === 0) {
      recorder.emit(this.items, {
        meta: emptyHeapMeta(),
        text: 'Heap is empty.',
        pause: true
      });
      return null;
    }

    const arr = [...this.items];
    const minItem = arr[0];

    recorder.emit(this.snap(arr), {
      meta: makeMeta([[minItem.id, 'DELETE']], [0]),
      text: `Extracting minimum root ${minItem.value} (index 0).`,
      pause: true
    });

    if (arr.length === 1) {
      this.items = this.snap([]);
      recorder.emit(this.items, {
        meta: emptyHeapMeta(),
        text: `Extracted ${minItem.value}. Heap is now empty.`
      });
      return minItem.value;
    }

    const last = arr.pop()!;
    arr[0] = last;

    recorder.emit(this.snap(arr), {
      meta: makeMeta([[last.id, 'PIVOT']], [0]),
      text: `Moved last element ${last.value} to root (index 0).`,
      pause: true
    });

    this.siftDown(arr, 0, recorder);

    this.items = this.snap(arr);
    recorder.emit(this.items, {
      meta: emptyHeapMeta(),
      text: `Extracted minimum ${minItem.value}. Ready.`
    });
    return minItem.value;
  }

  buildHeap(values: number[], recorder: TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>): void {
    const arr: HeapItem[] = values.map(v => Object.freeze({ id: MinHeapModel.nextId++, value: v }));
    recorder.emit(this.snap(arr), {
      meta: emptyHeapMeta(),
      text: `Loaded ${arr.length} items into array; running bottom-up heapify.`,
      pause: true
    });

    for (let i = Math.floor(arr.length / 2) - 1; i >= 0; i--) {
      this.siftDown(arr, i, recorder);
    }

    this.items = this.snap(arr);
    recorder.emit(this.items, {
      meta: emptyHeapMeta(),
      text: `Build Heap complete (${arr.length} elements).`
    });
  }

  private siftDown(
    arr: HeapItem[],
    startIdx: number,
    recorder: TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>
  ): void {
    let idx = startIdx;
    const n = arr.length;

    while (true) {
      const l = HeapUtils.leftIdx(idx);
      const r = HeapUtils.rightIdx(idx);
      let smallest = idx;

      if (l < n) {
        const hl: Array<[number, HeapHighlightRole]> = [
          [arr[idx].id, 'PIVOT'],
          [arr[l].id, 'VISIT']
        ];
        if (r < n) hl.push([arr[r].id, 'VISIT']);
        recorder.emit(this.snap(arr), {
          meta: makeMeta(hl, r < n ? [idx, l, r] : [idx, l]),
          text: `Inspecting node ${arr[idx].value} (idx ${idx}) and its children.`,
          pause: true
        });
      }

      if (l < n && arr[l].value < arr[smallest].value) smallest = l;
      if (r < n && arr[r].value < arr[smallest].value) smallest = r;

      if (smallest === idx) {
        if (l < n) {
          recorder.emit(this.snap(arr), {
            meta: makeMeta([[arr[idx].id, 'FOUND']], [idx]),
            text: `Subtree at idx ${idx} (${arr[idx].value}) satisfies min-heap order.`
          });
        }
        break;
      }

      const cur = arr[idx];
      const child = arr[smallest];
      arr[idx] = child;
      arr[smallest] = cur;

      recorder.emit(this.snap(arr), {
        meta: makeMeta(
          [
            [cur.id, 'PIVOT'],
            [child.id, 'CHILD']
          ],
          [idx, smallest],
          [idx, smallest]
        ),
        text: `Sift down: swap ${cur.value} (idx ${idx}) with smaller child ${child.value} (idx ${smallest}).`,
        pause: true
      });

      idx = smallest;
    }
  }
}
