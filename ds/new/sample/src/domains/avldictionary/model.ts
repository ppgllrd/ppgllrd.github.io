import type { TraceRecorder } from '../../core/trace';
import { emptyAVLMeta, type AVLNode, type AVLTraceMeta } from '../avl/model';
import { AVLDictionary, Node, SnapshotRecorder } from './source';

export class DictionaryNode implements AVLNode {
  readonly value: number;
  readonly entryValue: string;
  readonly left: DictionaryNode | null;
  readonly right: DictionaryNode | null;
  readonly height: number;
  readonly id: number;

  constructor(readonly source: Node) {
    this.value = source.key;
    this.entryValue = source.value;
    this.left = wrap(source.left);
    this.right = wrap(source.right);
    this.height = source.height;
    this.id = source.id;
  }
}

const nodes = new WeakMap<Node, DictionaryNode>();
function wrap(node: Node | null): DictionaryNode | null {
  if (!node) return null;
  const cached = nodes.get(node);
  if (cached) return cached;
  const wrapped = new DictionaryNode(node);
  nodes.set(node, wrapped);
  return wrapped;
}

type Recorder = Pick<TraceRecorder<AVLNode | null, AVLTraceMeta>, 'emit'>;

export class DictionaryModel {
  constructor(public root: DictionaryNode | null = null) {}

  private run<T>(recorder: Recorder, action: (dict: AVLDictionary, trace: SnapshotRecorder) => T): T {
    const dict = new AVLDictionary();
    dict.root = this.root?.source ?? null;
    const trace = new SnapshotRecorder(dict.root);
    const result = action(dict, trace);
    for (const snapshot of trace.snapshots.slice(1)) {
      const { floating, transfer } = snapshot;
      recorder.emit(wrap(snapshot.root), {
        meta: {
          ...emptyAVLMeta(), ...snapshot,
          floating: floating ? { val: floating.key, entryValue: floating.val, targetId: floating.targetId,
            targetVal: floating.targetKey, side: floating.side,
            isNullTarget: floating.isNullTarget, pillOnly: floating.pillOnly } : null,
          transfer: transfer ? { from: transfer.from, to: transfer.to, val: 0, label: transfer.label } : null
        },
        text: snapshot.text ?? '',
        pause: snapshot.pause
      });
    }
    this.root = wrap(dict.root);
    return result;
  }

  insert(key: number, value: string, recorder: Recorder) {
    return this.run(recorder, (dict, trace) => dict.insert(key, value, trace));
  }
  delete(key: number, recorder: Recorder) {
    return this.run(recorder, (dict, trace) => dict.delete(key, trace));
  }
  valueOf(key: number, recorder: Recorder) {
    return this.run(recorder, (dict, trace) => dict.valueOf(key, trace));
  }
  isDefinedAt(key: number, recorder: Recorder) {
    return this.run(recorder, (dict, trace) => dict.isDefinedAt(key, trace));
  }
  findExtreme(side: 'L' | 'R', recorder: Recorder) {
    return this.run(recorder, (dict, trace) => dict.findExtreme(side, trace));
  }
}
