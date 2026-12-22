export class JavaArrayListInterpolator {
  constructor() { this.cell = 58; }
  layoutMetrics() { return { cellCenter: 29 }; }
        findAnimSource(ctx, id) {
          if (!ctx || id === undefined) return null;
          for (const group of [ctx.cells, ctx.ghosts, ctx.ptrs, ctx.objBoxes]) {
            const found = (group || []).find(o => o.id === id);
            if (found) return found;
          }
          return null
        }
        mix(a, b, t, sourceCtx = null) {
          const ma = new Map((a || []).map(o => [o.id, o])),
            mb = new Map((b || []).map(o => [o.id, o])),
            ids = new Set([...ma.keys(), ...mb.keys()]),
            sourceIds = new Set((b || []).map(o => o.fromId).filter(id => id !== undefined));
          let out = [];
          ids.forEach(id => {
            const A = ma.get(id),
              B = mb.get(id);
            if (A && B) out.push({
              ...B,
              x: A.x + (B.x - A.x) * t,
              y: A.y + (B.y - A.y) * t
            });
            else if (B) {
              let S = B.fromId !== undefined ? ma.get(B.fromId) : null;
              if (!S && B.fromId !== undefined) S = this.findAnimSource(sourceCtx, B.fromId);
              if (S) out.push({
                ...B,
                x: S.x + (B.x - S.x) * t,
                y: S.y + (B.y - S.y) * t
              });
              else out.push({
                ...B
              })
            } else if (A && !sourceIds.has(id) && t < .85) out.push({
              ...A
            })
          });
          return out
        }
        resolveRefArrowTip(scene, arrow) {
          if (!scene || !arrow) return null;
          const obj = (scene.objBoxes || []).find(o => o.id === arrow.objId);
          if (!obj) return null;
          const m = this.layoutMetrics();
          return {
            x: obj.x + m.cellCenter,
            y: obj.y + this.cell + 30
          };
        }
        mixRefArrows(A, B, t) {
          const next = B.refArrows || [],
            prev = A.refArrows || [];
          return next.map(r => {
            const old = prev.find(q => (q.id !== undefined && q.id === r.id) || (q.id === undefined && r.id === undefined && q.from === r.from));
            const start = old ? this.resolveRefArrowTip(A, old) : null,
              end = this.resolveRefArrowTip(B, r);
            if (start && end && (old.objId !== r.objId || Math.abs(start.x - end.x) > .01 || Math.abs(start.y - end.y) > .01)) {
              return {
                ...r,
                tipX: start.x + (end.x - start.x) * t,
                tipY: start.y + (end.y - start.y) * t
              };
            }
            return {
              ...r
            };
          });
        }
        interp(A, B, t) {
          return {
            ...B,
            cells: this.mix(A.cells, B.cells, t, A),
            ghosts: this.mix(A.ghosts, B.ghosts, t, A),
            ptrs: this.mix(A.ptrs, B.ptrs, t, A),
            objBoxes: this.mix(A.objBoxes, B.objBoxes, t, A),
            iterators: this.mix(A.iterators, B.iterators, t, A),
            refArrows: this.mixRefArrows(A, B, t)
          }
        }
}
