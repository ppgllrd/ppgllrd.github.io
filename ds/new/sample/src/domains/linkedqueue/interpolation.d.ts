import type { QueueMeta } from './source';
export class QueueInterpolator {
  interpolate(a: QueueMeta, b: QueueMeta, t: number): QueueMeta;
}
