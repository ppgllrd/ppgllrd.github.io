import type { TraceSnapshot } from '../../core/types';
import * as leftist from './leftist';
import * as maxiphobic from './maxiphobic';
import type { HeapEngine, HeapNode, HeapRecorder, HeapSnapshot } from './types';
export type { HeapNode, HeapSnapshot, NodeId } from './types';
export type HeapKind = 'leftist' | 'maxiphobic';
export function heapFactory(kind: HeapKind, root: HeapNode | null = null): HeapEngine {
  const heap = kind === 'leftist' ? new leftist.WBLTHeap() : new maxiphobic.MaxiphobicHeap();
  heap.root = root;
  return heap;
}
export function heapRecorder(kind: HeapKind, roots: HeapNode[] = [], statsRoot: HeapNode | null = null, text = 'Ready.'): HeapRecorder {
  return kind === 'leftist' ? new leftist.SnapshotRecorder(roots, statsRoot, text) : new maxiphobic.SnapshotRecorder(roots, statsRoot, text);
}
export function singleton(kind: HeapKind, value: number): HeapNode {
  return kind === 'leftist' ? new leftist.Node(value) : new maxiphobic.Node(value);
}
export function heapIds(kind: HeapKind, root: HeapNode | null) {
  return kind === 'leftist' ? leftist.TreeUtils.collectIds(root) : maxiphobic.TreeUtils.collectIds(root);
}
export function mergeHeapSnapshots(rec: HeapRecorder): TraceSnapshot<HeapNode | null, HeapSnapshot>[] {
  return rec.snapshots.map(meta => ({
    state: meta.statsRoot, meta, text: meta.text ?? '', pause: Boolean(meta.pause), pauseSeconds: meta.pause,
    speedScale: meta.speedScale, visualOnly: false, keepStatus: false
  }));
}
