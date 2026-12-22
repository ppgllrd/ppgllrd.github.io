import type { TraceRecorder } from '../../core/trace';
import { AVLTree, type AVLNode, type AVLTraceMeta } from '../avl/model';
import { AVLSet as SourceSet, SnapshotRecorder } from './source';

type Recorder = Pick<TraceRecorder<AVLNode | null, AVLTraceMeta>, 'emit'>;

export class AVLSetModel extends AVLTree {
  private run<T>(recorder: Recorder, action: (set: SourceSet, rec: SnapshotRecorder) => T): T {
    const set = new SourceSet();
    set.root = this.root;
    const trace = new SnapshotRecorder(this.root);
    const result = action(set, trace);
    for (const snapshot of trace.snapshots.slice(1)) {
      recorder.emit(snapshot.root, { meta: snapshot, text: snapshot.text ?? '', pause: snapshot.pause });
    }
    this.root = set.root;
    return result;
  }
  override insert(value: number, recorder: Recorder): boolean {
    return this.run(recorder, (set, trace) => set.insert(value, trace));
  }
  override delete(value: number, recorder: Recorder): boolean {
    return this.run(recorder, (set, trace) => set.delete(value, trace));
  }
  override search(value: number, recorder: TraceRecorder<AVLNode | null, AVLTraceMeta>): boolean {
    return this.run(recorder, (set, trace) => set.contains(value, trace));
  }
  findExtreme(side: 'L' | 'R', recorder: Recorder): number | null {
    return this.run(recorder, (set, trace) => set.findExtreme(side, trace));
  }
}
