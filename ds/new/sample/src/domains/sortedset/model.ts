import type { TraceSnapshot } from '../../core/types';
import { SortedLinkedSetRecorder, type LinkedSnapshot } from './linked-source';
import { SortedArraySetRecorder, type ArraySnapshot } from './array-source';

export type SetKind = 'sortedarrayset' | 'sortedlinkedset';
export type SetOperation = 'union' | 'intersection' | 'difference';
export interface SetItem { readonly id: number; readonly value: number }
export interface SetState { readonly kind: SetKind; readonly items: readonly SetItem[]; readonly capacity: number; readonly displaySize?: number }
export interface SetMeta {
  focus?: number;
  left?: number;
  right?: number;
  found?: boolean;
  phase?: 'read' | 'flash' | 'write' | 'cleanup';
  assignment?: number;
  assignmentTarget?: 'link' | 'element';
  linked?: LinkedSnapshot;
  array?: ArraySnapshot;
  merge?: { other: readonly number[]; result: readonly number[]; i: number; j: number; operation: SetOperation };
}
export type SetSnapshot = TraceSnapshot<SetState, SetMeta>;
let nextId = 0;
const item = (value: number): SetItem => ({ id: nextId++, value });
export const initialSet = (kind: SetKind, values: readonly number[] = [], capacity = 8): SetState => ({
  kind, capacity, items: [...new Set(values)].sort((a, b) => a - b).map(item)
});
export const setSnapshot = (state: SetState, text = 'Ready.', meta: SetMeta = {}, visualOnly = false): SetSnapshot => {
  if (state.kind === 'sortedlinkedset' && !meta.linked && !meta.merge) {
    const recorder = new SortedLinkedSetRecorder(state.items);
    meta = { ...meta, linked: recorder.snapshot(text, recorder.baseNodes()) };
  }
  if (state.kind === 'sortedarrayset' && !meta.array && !meta.merge) {
    const recorder = new SortedArraySetRecorder(state.items.map(entry => entry.value), state.capacity);
    meta = { ...meta, array: recorder.snapshot(text) };
  }
  return { state, meta, text, pause: !visualOnly, visualOnly, keepStatus: visualOnly };
};

export function setModel(initial: SetState) {
  let state = initial;
  const snapshots = [setSnapshot(state, 'Starting operation.', {}, true)];
  const linkedOperation = (action: 'insert' | 'del' | 'contains' | 'iterate' | 'clear' | 'setOperation', input: number[] = [],
    operation?: SetOperation) => {
    const recorder = new SortedLinkedSetRecorder(state.items, input, input);
    if (action === 'setOperation') {
      if (!operation) throw new Error('Set operation is required.');
      recorder.setOperation(({ union: 'Union', intersection: 'Intersection', difference: 'Difference' } as const)[operation]);
    } else recorder[action]();
    for (const raw of recorder.snapshots) {
      let stepState = state;
      if (!raw.hideMainStruct) {
        const nodes = new Map(raw.nodes.map(node => [node.id, node]));
        const items: SetItem[] = [], seen = new Set<number | string>();
        let id = raw.firstId;
        while (id !== null && nodes.has(id) && !seen.has(id)) {
          seen.add(id);
          const node = nodes.get(id)!;
          if (typeof node.id !== 'number') break;
          items.push({ id: node.id, value: node.e });
          id = node.next;
        }
        stepState = { ...state, items, displaySize: raw.size };
      }
      snapshots.push({ state: stepState, meta: { linked: raw }, text: raw.text, pause: Boolean(raw.pause),
        visualOnly: raw.visualOnly, keepStatus: raw.visualOnly });
    }
    state = { ...state, items: recorder.values.map((value, i) => ({ id: recorder.ids[i], value })), displaySize: undefined };
    for (const entry of state.items) nextId = Math.max(nextId, entry.id + 1);
  };
  const arrayOperation = (action: 'insert' | 'del' | 'contains' | 'iterate' | 'clear' | 'setOp', input: number[] = [],
    operation?: SetOperation) => {
    const recorder = new SortedArraySetRecorder(state.items.map(entry => entry.value), state.capacity, input, input);
    if (action === 'setOp') {
      if (!operation) throw new Error('Set operation is required.');
      recorder.setOp(({ union: 'Union', intersection: 'Intersection', difference: 'Difference' } as const)[operation]);
    } else recorder[action]();
    const itemsByValue = new Map(state.items.map(entry => [entry.value, entry]));
    const itemsFor = (values: readonly number[]) => values.map(value => {
      let entry = itemsByValue.get(value);
      if (!entry) { entry = item(value); itemsByValue.set(value, entry); }
      return entry;
    });
    for (const raw of recorder.snapshots) {
      const stepState = raw.customObjects ? state : {
        ...state, items: itemsFor(raw.values ?? []), capacity: raw.capacity ?? state.capacity, displaySize: raw.size
      };
      snapshots.push({ state: stepState, meta: { array: raw }, text: raw.text, pause: Boolean(raw.pause),
        visualOnly: raw.visualOnly, keepStatus: raw.visualOnly });
    }
    state = { ...state, items: itemsFor(recorder.values), capacity: recorder.capacity, displaySize: undefined };
  };
  return {
    snapshots,
    result: () => state,
    insert(value: number) {
      if (state.kind === 'sortedlinkedset') { linkedOperation('insert', [value]); return; }
      arrayOperation('insert', [value]);
    },
    delete(value: number) {
      if (state.kind === 'sortedlinkedset') { linkedOperation('del', [value]); return; }
      arrayOperation('del', [value]);
    },
    contains(value: number) {
      if (state.kind === 'sortedlinkedset') {
        const found = state.items.some(entry => entry.value === value);
        linkedOperation('contains', [value]); return found;
      }
      const exists = state.items.some(entry => entry.value === value);
      arrayOperation('contains', [value]); return exists;
    },
    iterate() {
      if (state.kind === 'sortedlinkedset') { linkedOperation('iterate'); return; }
      arrayOperation('iterate');
    },
    merge(operation: SetOperation, values: readonly number[]) {
      if (state.kind === 'sortedlinkedset') {
        linkedOperation('setOperation', [...new Set(values)].sort((a, b) => a - b), operation); return;
      }
      arrayOperation('setOp', [...new Set(values)].sort((a, b) => a - b), operation);
    },
    clear() {
      if (state.kind === 'sortedlinkedset') { linkedOperation('clear'); return; }
      arrayOperation('clear');
    }
  };
}
