import type { LayoutEngine } from '../../core/types';
import { getSinglySceneBounds, type SinglyViewOptions } from '../singly/layout';
import type { SinglyListState } from '../singly/model';
import type { LinkedTraceMeta } from './model';

export const LinkedLayout: LayoutEngine<SinglyListState, LinkedTraceMeta, SinglyViewOptions, LinkedTraceMeta> = {
  resolve(snapshot) {
    return snapshot.meta;
  },
  getBounds(resolved) {
    return getSinglySceneBounds(resolved);
  }
};
