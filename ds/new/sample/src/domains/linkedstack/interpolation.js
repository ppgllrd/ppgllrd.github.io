import { V, UNINITIALIZED } from "./source.js";
export class StackInterpolator {
        interpolate(a, b, t) {
          const l = (x, y) => x + (y - x) * t;
          const map = x => new Map((x.nodes || []).map(n => [n.id, n]));
          const A = map(a), B = map(b);

          const nextTip = (m, n) => {
            if (!n || n.next === UNINITIALIZED || n.next == null) return null;
            const to = m.get(n.next);
            return to ? { x: to.x, y: to.y + V.cell / 2 } : null;
          };

          const nodes = [];
          for (const id of new Set([...A.keys(), ...B.keys()])) {
            const x = A.get(id), y = B.get(id);
            if (x && y) {
              let ntA = nextTip(A, x), ntB = nextTip(B, y);
              if (!ntA && ntB && (x.next == null || x.next === UNINITIALIZED)) ntA = { x: x.x + V.cell + 30, y: x.y + V.cell / 2 };
              else if (ntA && !ntB && y.next == null && t < 0.96) ntB = { x: y.x + V.cell + 30, y: y.y + V.cell / 2 };
              nodes.push({
                ...y, x: l(x.x, y.x), y: l(x.y, y.y), alpha: 1,
                detourAmount: l(x.detourAmount ?? (x.detourNext ? 1 : 0), y.detourAmount ?? (y.detourNext ? 1 : 0)),
                ...((ntA && ntB) ? { nextTipX: l(ntA.x, ntB.x), nextTipY: l(ntA.y, ntB.y) } : {})
              });
            } else if (y) nodes.push({ ...y, alpha: Math.min(1, t * 1.6) });
            else if (x && t < 0.85) nodes.push({ ...x, alpha: Math.max(0, 1 - t * 1.18) });
          }

          let pnode = null;
          if (a.pnode && b.pnode) {
            const txA = A.get(a.pnode.target)?.x, tyA = A.get(a.pnode.target) ? A.get(a.pnode.target).y + V.cell / 2 : null;
            const txB = B.get(b.pnode.target)?.x, tyB = B.get(b.pnode.target) ? B.get(b.pnode.target).y + V.cell / 2 : null;
            pnode = {
              ...b.pnode, x: l(a.pnode.x, b.pnode.x), y: l(a.pnode.y, b.pnode.y), alpha: 1,
              ...((txA != null && txB != null) ? { tipX: l(txA, txB), tipY: l(tyA, tyB) } : {})
            };
          } else if (b.pnode) pnode = { ...b.pnode, alpha: Math.min(1, t * 1.6) };
          else if (a.pnode && t < 0.85) pnode = { ...a.pnode, alpha: Math.max(0, 1 - t * 1.4) };

          const topPos = (s, m) => s.topId != null && m.get(s.topId) ? { x: m.get(s.topId).x, y: m.get(s.topId).y + V.cell / 2 } : null;
          let tA = topPos(a, A), tB = topPos(b, B);
          if (!tA && tB) tA = { x: V.structX + 30, y: V.structY + 30 };
          else if (tA && !tB && t < 0.96) tB = { x: V.structX + 30, y: V.structY + 30 };

          const tdA = a.topDetourAmount ?? (a.detourTop ? 1 : 0);
          const tdB = b.topDetourAmount ?? (b.detourTop ? 1 : 0);

          return {
            ...b, nodes, pnode,
            topDetourAmount: l(tdA, tdB),
            ...((tA && tB) ? { topTipX: l(tA.x, tB.x), topTipY: l(tA.y, tB.y) } : {})
          };
        }

}
