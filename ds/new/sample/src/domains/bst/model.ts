import type { TraceRecorder } from '../../core/trace';
import { AVLNode, AVLTree, emptyAVLMeta, type AVLTraceMeta } from '../avl/model';
import { BinarySearchTree, SnapshotRecorder, type BSTNode } from './source';

type Recorder = Pick<TraceRecorder<AVLNode | null, AVLTraceMeta>, 'emit'>;

export class BSTModel extends AVLTree {
  private run<T>(recorder: Recorder, action: (tree: BinarySearchTree, trace: SnapshotRecorder) => T): T {
    const tree = new BinarySearchTree();
    tree.root = this.root;
    const trace = new SnapshotRecorder(tree.root);
    const result = action(tree, trace);
    const converted = new WeakMap<BSTNode, AVLNode>();
    const convert = (node: BSTNode | null): AVLNode | null => {
      if (!node) return null;
      if (node instanceof AVLNode) return node;
      const cached = converted.get(node);
      if (cached) return cached;
      const next = new AVLNode(node.value, convert(node.left), convert(node.right), node.id);
      converted.set(node, next);
      return next;
    };
    for (const snapshot of trace.snapshots.slice(1)) {
      recorder.emit(convert(snapshot.root), {
        meta: { ...emptyAVLMeta(), ...snapshot },
        text: snapshot.text ?? '',
        pause: snapshot.pause
      });
    }
    this.root = convert(tree.root);
    return result;
  }

  override insert(value: number, recorder: Recorder): boolean {
    return this.run(recorder, (tree, trace) => tree.insert(value, trace));
  }
  override delete(value: number, recorder: Recorder): boolean {
    return this.run(recorder, (tree, trace) => tree.delete(value, trace));
  }
  override search(value: number, recorder: TraceRecorder<AVLNode | null, AVLTraceMeta>): boolean {
    return this.run(recorder, (tree, trace) => tree.search(value, trace));
  }
  findExtreme(side: 'L' | 'R', recorder: Recorder): number | null {
    return this.run(recorder, (tree, trace) => side === 'L' ? tree.findMin(trace) : tree.findMax(trace));
  }
  inOrder(recorder: Recorder): number[] {
    return this.run(recorder, (tree, trace) => tree.inOrder(trace));
  }
}
