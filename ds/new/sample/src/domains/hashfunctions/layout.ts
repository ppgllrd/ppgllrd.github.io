import type { LayoutEngine } from '../../core/types';
import type { HashState } from './model';

export type HashViewOptions = Record<string, never>;
export interface HashLayoutData { state: HashState; }
export const HashLayout: LayoutEngine<HashState, Record<string, never>, HashViewOptions, HashLayoutData> = {
  resolve(snapshot) { return { state: snapshot.state }; },
  getBounds() { return { minX: -75, maxX: 1020, minY: -35, maxY: 455, hasNodes: true }; }
};
