import type { TraceSnapshot } from '../../core/types';

export const ARRAYLIST_VISUAL = Object.freeze({
  cell: 58, arrayLeftX: 325, arrayTopY: 160, structLeftX: 210, structTopY: 160,
  transientValueY: 56, cellPitch: 62, reallocOldArrayY: 125, reallocNewArrayY: 335,
  listPointerBoxOffsetX: 125, listPointerBoxOffsetY: 108, listPointerLabelGap: 20,
  structLabelGap: 16, rowStrokeComp: 58 * 0.04, dotRadius: 8, structFlashRadius: 58 * 0.48,
  pointerLabelGap: 10, indexLabelGap: 8, arrowHeadLength: 16,
  flashMinAlpha: 0.3, flashMaxAlphaDelta: 0.7, flashPeriodMs: 110,
  bounds: Object.freeze({ defaultMinX: 20, defaultMinY: 35, defaultMaxX: 760, defaultMaxY: 470,
    leftExtra: 210, rightExtra: 110, topExtra: 125, bottomExtra: 175 }),
  random: Object.freeze({ minValue: 1, valueRange: 9, sortedProbability: 0.33 })
});

export type ArrayValue = number | '?';

export class ArrayListState {
  readonly values: readonly number[];
  readonly capacity: number;
  readonly storage: readonly ArrayValue[];

  constructor(values: readonly number[] = [], capacity = 6, storage: readonly ArrayValue[] = []) {
    if (!Number.isInteger(capacity) || capacity < 1 || values.length > capacity) {
      throw new RangeError('Capacity must be positive and at least the list size');
    }
    this.values = Object.freeze([...values]);
    this.capacity = capacity;
    this.storage = Object.freeze(Array.from({ length: capacity }, (_, i) =>
      i < values.length ? values[i] : storage[i] ?? '?'
    ));
    Object.freeze(this);
  }
}

export interface ArrayCell {
  id: string;
  i: number;
  v: ArrayValue;
  fromId?: string;
  x?: number;
  y?: number;
  active?: boolean;
  alpha?: number;
}

export interface ArrayGhost {
  id: string;
  i: number;
  v: number;
  x: number;
  y: number;
  border?: boolean;
  alpha?: number;
}

export interface ArrayTraceMeta {
  cells: ArrayCell[];
  size: number;
  capacity: number;
  arrayPointerId?: string;
  arrayPointer?: boolean;
  arrayPtrTipX?: number;
  arrayPtrTipY?: number;
  labels?: Array<{ text: string; x: number; y: number; colorKey: 'LABEL_OLD' | 'LABEL_NEW' }>;
  ghosts?: ArrayGhost[];
  ptrs?: Array<{ id: string; label: string; i: number; x?: number; y?: number; alpha?: number }>;
  moves?: Array<{ from: number; to: number }>;
  greenCells?: number[];
  staleCells?: number[];
  flashCells?: number[];
  flashCellIds?: string[];
  crossCells?: number[];
  greenList?: boolean;
  redElements?: boolean;
  redCapacity?: boolean;
  redSize?: boolean;
  flashElements?: boolean;
  flashCapacity?: boolean;
  flashSize?: boolean;
}

type ArrayExtra = Partial<ArrayTraceMeta> & {
  storage?: readonly ArrayValue[];
  statsState?: ArrayListState;
  pause?: boolean;
  visualOnly?: boolean;
  keepStatus?: boolean;
};

export class ArraySnapshotRecorder {
  readonly snapshots: TraceSnapshot<ArrayListState, ArrayTraceMeta>[] = [];
  private defaultState: ArrayListState;

  constructor(state: ArrayListState) {
    this.defaultState = state;
  }

  buildCells(values: readonly number[], capacity: number, storage: readonly ArrayValue[]): ArrayCell[] {
    return Array.from({ length: capacity }, (_, i) => ({
      id: `c${i}`, i, v: values[i] ?? storage[i] ?? '?'
    }));
  }

  emit(text: string, values: readonly number[], capacity: number, extra: ArrayExtra = {}): void {
    const state = extra.statsState ?? this.defaultState;
    this.defaultState = state;
    const visualOnly = extra.visualOnly ?? /^\s*Visualization only:/i.test(text);
    const { storage, statsState: _statsState, pause, visualOnly: _visualOnly, keepStatus, ...visual } = extra;
    this.snapshots.push({
      state,
      meta: {
        ...visual,
        cells: extra.cells ? extra.cells.map(cell => ({ ...cell })) : this.buildCells(values, capacity, storage ?? state.storage),
        size: extra.size ?? values.length,
        capacity: extra.capacity ?? capacity
      },
      text: visualOnly && !keepStatus ? '' : text,
      pause: Boolean(pause), visualOnly, keepStatus: Boolean(keepStatus)
    });
  }
}

export class ArrayListModel {
  state: ArrayListState;

  constructor(state = new ArrayListState()) {
    this.state = state;
  }

  private validateIndex(index: number, allowEnd = false): void {
    const limit = this.state.values.length + (allowEnd ? 1 : 0);
    if (!Number.isInteger(index) || index < 0 || index >= limit) throw new RangeError(`Index ${index} is out of range`);
  }

  private begin(recorder: ArraySnapshotRecorder): void {
    const state = this.state;
    recorder.emit('Visualization only: the current ArrayList state is displayed before the algorithm begins.',
      state.values, state.capacity, { size: state.values.length, storage: state.storage, statsState: state });
  }

  private ensureCapacity(recorder: ArraySnapshotRecorder, lead: string): number {
    const { values, capacity, storage } = this.state;
    if (values.length < capacity) return capacity;
    const newCap = capacity * 2;
    recorder.emit(`${lead} the array is full, so capacity must be doubled`, values, capacity,
      { size: values.length, storage, pause: true });
    const cells = (copied: number): ArrayCell[] => [
      ...Array.from({ length: capacity }, (_, i) => ({
        id: `old${i}`, fromId: `c${i}`, i, v: values[i] ?? storage[i] ?? '?',
        x: ARRAYLIST_VISUAL.arrayLeftX + i * ARRAYLIST_VISUAL.cellPitch,
        y: ARRAYLIST_VISUAL.reallocOldArrayY, active: i < values.length
      })),
      ...Array.from({ length: newCap }, (_, i) => ({
        id: `new${i}`, i, v: i < copied ? values[i] : '?' as ArrayValue,
        x: ARRAYLIST_VISUAL.arrayLeftX + i * ARRAYLIST_VISUAL.cellPitch,
        y: ARRAYLIST_VISUAL.reallocNewArrayY, active: i < copied
      }))
    ];
    const center = (cap: number) => ARRAYLIST_VISUAL.arrayLeftX + (cap - 1) * ARRAYLIST_VISUAL.cellPitch / 2 + ARRAYLIST_VISUAL.cell / 2;
    const labels: NonNullable<ArrayTraceMeta['labels']> = [
      { text: 'old elements', x: center(capacity), y: ARRAYLIST_VISUAL.reallocOldArrayY - 38, colorKey: 'LABEL_OLD' },
      { text: 'new elements', x: center(newCap), y: ARRAYLIST_VISUAL.reallocNewArrayY - 38, colorKey: 'LABEL_NEW' }
    ];
    const realloc = (text: string, copied: number, extra: ArrayExtra = {}) =>
      recorder.emit(text, values, capacity, {
        size: values.length, capacity, cells: cells(copied), labels, arrayPointerId: 'old0', ...extra
      });
    realloc(`A new array with capacity ${newCap} is allocated`, 0, { pause: true });
    values.forEach((v, i) => {
      const x = ARRAYLIST_VISUAL.arrayLeftX + i * ARRAYLIST_VISUAL.cellPitch;
      realloc(`Copying element ${i} from the old array to the new array`, i,
        { ghosts: [{ id: `copy${i}`, i, v, x, y: ARRAYLIST_VISUAL.reallocOldArrayY, border: false }] });
      realloc(`Element ${i} has been copied into the new array`, i,
        { ghosts: [{ id: `copy${i}`, i, v, x, y: ARRAYLIST_VISUAL.reallocNewArrayY, border: false }], pause: true });
      realloc(`The new array now holds the first ${i + 1} copied element${i === 0 ? '' : 's'}`, i + 1,
        { flashCellIds: [`new${i}`], pause: true });
    });
    realloc('All existing elements have been copied; p_list is used to reach the elements field', values.length,
      { greenList: true, flashElements: true, pause: true });
    realloc('elements is selected to point to the new array', values.length, { flashElements: true, pause: true });
    realloc('The elements pointer now points to the new array; the old array will be freed', values.length,
      { arrayPointerId: 'new0', redElements: true, pause: true });
    const newStorage: ArrayValue[] = Array.from({ length: newCap }, (_, i) => values[i] ?? '?');
    const migrated = recorder.buildCells(values, newCap, newStorage).map(cell => ({ ...cell, fromId: `new${cell.i}` }));
    recorder.emit('Visualization only: the old array is freed and the new array takes its place.', values, newCap,
      { size: values.length, capacity, cells: migrated, storage: newStorage, keepStatus: true });
    recorder.emit(`capacity is about to be updated from ${capacity} to ${newCap}`, values, newCap,
      { size: values.length, capacity, storage: newStorage, flashCapacity: true, pause: true });
    const state = new ArrayListState(values, newCap, newStorage);
    recorder.emit(`capacity is updated to ${newCap}`, values, newCap,
      { size: values.length, capacity: newCap, storage: newStorage, statsState: state, redCapacity: true, pause: true });
    recorder.emit(`capacity is updated to ${newCap}`, values, newCap,
      { size: values.length, capacity: newCap, storage: newStorage, visualOnly: true, keepStatus: true });
    return newCap;
  }

  append(value: number, recorder: ArraySnapshotRecorder): void {
    const old = this.state;
    this.begin(recorder);
    const cap = this.ensureCapacity(recorder, 'Before appending,');
    const storage: ArrayValue[] = cap === old.capacity ? [...old.storage] :
      Array.from({ length: cap }, (_, i) => old.values[i] ?? '?');
    const index = old.values.length;
    recorder.emit(`Writing ${value} at elements[size] (index ${index})`, old.values, cap,
      { size: index, storage, flashCells: [index], pause: true });
    const values = [...old.values, value];
    storage[index] = value;
    recorder.emit(`The new element ${value} is stored at index ${index}`, values, cap,
      { size: index, storage, greenCells: [index], flashCells: [index], pause: true });
    this.finishInsert(values, cap, storage, recorder, [index]);
  }

  insert(index: number, value: number, recorder: ArraySnapshotRecorder): void {
    this.validateIndex(index, true);
    const old = this.state;
    this.begin(recorder);
    const cap = this.ensureCapacity(recorder, 'Before inserting,');
    const storage: ArrayValue[] = cap === old.capacity ? [...old.storage] :
      Array.from({ length: cap }, (_, i) => old.values[i] ?? '?');
    const work = [...old.values];
    const grown: number[] = [];
    let stale: number[] = [];
    for (let j = old.values.length - 1; j >= index; j--) {
      work[j + 1] = work[j];
      storage[j + 1] = work[j];
      stale = stale.filter(i => i !== j + 1);
      if (!stale.includes(j)) stale.push(j);
      if (j + 1 >= old.values.length && !grown.includes(j + 1)) grown.push(j + 1);
      recorder.emit(`Element at index ${j} is shifted one position right`, [...work], cap,
        { size: old.values.length, storage: [...storage], moves: [{ from: j, to: j + 1 }],
          flashCells: [j + 1], greenCells: [...grown], staleCells: [...stale], pause: true });
    }
    recorder.emit(index === 0 ? 'Visualization only: the gap at index 0 is highlighted before storing the new element.'
      : `Visualization only: the gap at index ${index} is ready for the new element.`, work, cap,
      { size: old.values.length, storage: [...storage], flashCells: [index], greenCells: [...grown], staleCells: [...stale], pause: true });
    work[index] = value;
    storage[index] = value;
    stale = stale.filter(i => i !== index);
    if (!grown.includes(index)) grown.push(index);
    recorder.emit(`The new element ${value} is stored at index ${index}`, work, cap,
      { size: old.values.length, storage: [...storage], flashCells: [index], greenCells: [...grown], staleCells: [...stale], pause: true });
    this.finishInsert(work, cap, storage, recorder, grown, stale);
  }

  private finishInsert(values: number[], capacity: number, storage: ArrayValue[], recorder: ArraySnapshotRecorder,
    greenCells: number[], staleCells: number[] = []): void {
    const oldSize = this.state.values.length;
    recorder.emit(`size is about to be incremented from ${oldSize} to ${values.length}`, values, capacity,
      { size: oldSize, storage: [...storage], greenCells, staleCells, flashSize: true, pause: true });
    const next = new ArrayListState(values, capacity, storage);
    recorder.emit(`size is incremented to ${values.length}`, values, capacity,
      { size: values.length, storage: next.storage, statsState: next, redSize: true, pause: true });
    recorder.emit('Visualization only: the completed ArrayList state is displayed.', values, capacity,
      { size: values.length, storage: next.storage });
    this.state = next;
  }

  get(index: number, recorder: ArraySnapshotRecorder): number {
    this.validateIndex(index);
    const state = this.state;
    this.begin(recorder);
    recorder.emit(`ArrayList_get accesses elements[${index}] directly (O(1))`, state.values, state.capacity,
      { storage: state.storage, ptrs: [{ id: 'pget', label: `elements[${index}]`, i: index }], flashCells: [index], pause: true });
    recorder.emit(`Lookup result: get(${index}) = ${state.values[index]}`, state.values, state.capacity,
      { storage: state.storage, flashCells: [index], pause: true });
    recorder.emit('Visualization only: the completed ArrayList state is displayed.', state.values, state.capacity, { storage: state.storage });
    return state.values[index];
  }

  set(index: number, value: number, recorder: ArraySnapshotRecorder): void {
    this.validateIndex(index);
    const old = this.state;
    this.begin(recorder);
    recorder.emit(`ArrayList_set locates elements[${index}] directly (O(1))`, old.values, old.capacity,
      { storage: old.storage, ptrs: [{ id: 'pset', label: `elements[${index}]`, i: index }], flashCells: [index], pause: true });
    const values = old.values.map((v, i) => i === index ? value : v);
    const next = new ArrayListState(values, old.capacity, old.storage);
    recorder.emit(`The value at index ${index} is replaced by ${value}`, values, old.capacity,
      { storage: next.storage, statsState: next, flashCells: [index], pause: true });
    recorder.emit('Visualization only: the completed ArrayList state is displayed.', values, old.capacity, { storage: next.storage });
    this.state = next;
  }

  deleteAt(index: number, recorder: ArraySnapshotRecorder): number {
    this.validateIndex(index);
    const old = this.state;
    const removed = old.values[index];
    const work = [...old.values];
    const storage = [...old.storage];
    let stale: number[] = [];
    this.begin(recorder);
    recorder.emit(`The element at index ${index} (${removed}) is selected for deletion`, work, old.capacity,
      { storage: [...storage], crossCells: [index], pause: true });
    for (let j = index + 1; j < old.values.length; j++) {
      work[j - 1] = work[j];
      storage[j - 1] = work[j];
      stale = stale.filter(i => i !== j - 1);
      if (!stale.includes(j)) stale.push(j);
      recorder.emit(`Element at index ${j} is shifted one position left`, [...work], old.capacity,
        { size: old.values.length, storage: [...storage], moves: [{ from: j, to: j - 1 }],
          flashCells: [j - 1], staleCells: [...stale], pause: true });
    }
    const values = old.values.filter((_, i) => i !== index);
    if (index < old.values.length - 1) recorder.emit('The trailing duplicate is ready to fall outside the logical list',
      work, old.capacity, { size: old.values.length, storage: [...storage], staleCells: [...stale], pause: true });
    recorder.emit(`size is about to be decremented from ${old.values.length} to ${values.length}`, work, old.capacity,
      { size: old.values.length, storage: [...storage], staleCells: [...stale], flashSize: true, pause: true });
    const next = new ArrayListState(values, old.capacity, storage);
    recorder.emit(`size is decremented to ${values.length}; the last physical cell remains allocated as unused`,
      values, old.capacity, { size: values.length, storage: next.storage, statsState: next, redSize: true, pause: true });
    recorder.emit('Visualization only: the completed ArrayList state is displayed.', values, old.capacity, { storage: next.storage });
    this.state = next;
    return removed;
  }

  clear(recorder: ArraySnapshotRecorder): void {
    const old = this.state;
    this.begin(recorder);
    recorder.emit('ArrayList_clear is about to set size to 0 (keeping capacity and array)', old.values, old.capacity,
      { storage: old.storage, flashSize: true, pause: true });
    const next = new ArrayListState([], old.capacity, old.storage);
    recorder.emit('size is set to 0; old cells remain allocated outside the logical list', [], old.capacity,
      { storage: next.storage, statsState: next, redSize: true, pause: true });
    recorder.emit('Visualization only: the completed ArrayList state is displayed.', [], old.capacity, { storage: next.storage });
    this.state = next;
  }
}
