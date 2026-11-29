import type { LayoutEngine } from '../../core/types';
import type { SetMeta, SetState } from './model';
import { CORE_THEMES } from '../../core/themes';
import { renderLinkedSnapshot } from './linked-source';

export type SetViewOptions = Record<string, never>;
export interface SetResolved { state: SetState; meta: SetMeta }
export const SetLayout: LayoutEngine<SetState, SetMeta, SetViewOptions, SetResolved> = {
  resolve: snap => ({ state: snap.state, meta: snap.meta }),
  getBounds({ state, meta }) {
    if (meta.linked) return { ...renderLinkedSnapshot(meta.linked, CORE_THEMES.light).bounds, hasNodes: true };
    if (meta.array?.customObjects) {
      let maxX = 760, maxY = 500;
      for (const object of meta.array.customObjects) {
        maxX = Math.max(maxX, (object.x ?? object.x2 ?? 0) + (object.w ?? object.r ?? 0) + 60);
        maxY = Math.max(maxY, (object.y ?? object.y2 ?? 0) + (object.h ?? object.r ?? 0) + 60);
      }
      return { minX: 0, minY: 0, maxX, maxY, hasNodes: true };
    }
    const count = Math.max(state.kind === 'sortedarrayset' ? state.capacity : state.items.length,
      meta.merge?.other.length ?? 0, meta.merge?.result.length ?? 0, 1);
    return { minX: 0, maxX: 450 + count * (state.kind === 'sortedarrayset' ? 62 : 180),
      minY: -110, maxY: meta.merge ? 1000 : meta.array?.finder ? 580 : 500, hasNodes: true };
  }
};
