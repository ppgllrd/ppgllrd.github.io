import { V, UNINITIALIZED } from "./source.js";
export class ListInterpolator {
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

              const detA = x.detourAmount ?? (x.detourNext ? 1 : 0);
              const detB = y.detourAmount ?? (y.detourNext ? 1 : 0);

              nodes.push({
                ...y, x: l(x.x, y.x), y: l(x.y, y.y), alpha: 1,
                detourAmount: l(detA, detB),
                ...((ntA && ntB) ? { nextTipX: l(ntA.x, ntB.x), nextTipY: l(ntA.y, ntB.y) } : {})
              });
            } else if (y) nodes.push({ ...y, alpha: Math.min(1, t * 1.6) });
            else if (x && t < 0.85) nodes.push({ ...x, alpha: Math.max(0, 1 - t * 1.18) });
          }

          const ma = new Map((a.ptrs || []).map(p => [p.label, p]));
          const mb = new Map((b.ptrs || []).map(p => [p.label, p]));
          const ptrs = [];
          for (const lbl of new Set([...ma.keys(), ...mb.keys()])) {
            const x = ma.get(lbl), y = mb.get(lbl);
            if (x && y) {
              let tipA = x.target != null && A.get(x.target) ? { x: A.get(x.target).x, y: A.get(x.target).y } : null;
              let tipB = y.target != null && B.get(y.target) ? { x: B.get(y.target).x, y: B.get(y.target).y } : null;
              const nullFade = (!tipA && tipB) ? Math.max(0, 1 - t * 2) : (tipA && !tipB ? Math.max(0, (t - 0.5) * 2) : (!tipA && !tipB ? 1 : 0));
              if (!tipA && tipB) tipA = { x: x.x + V.ptrW / 2, y: x.y + V.ptrH / 2 };
              else if (tipA && !tipB && t < 0.96) tipB = { x: y.x + V.ptrW / 2, y: y.y + V.ptrH / 2 };
              ptrs.push({
                ...y, x: l(x.x, y.x), y: l(x.y, y.y), alpha: 1, nullAlpha: nullFade,
                ...((tipA && tipB) ? { tipX: l(tipA.x, tipB.x), tipY: l(tipA.y, tipB.y) } : {})
              });
            } else if (y) ptrs.push({ ...y, alpha: Math.min(1, t * 1.6) });
            else if (x && t < 0.85) ptrs.push({ ...x, alpha: Math.max(0, 1 - t * 1.4) });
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

          let iterator = null;
          if (a.iterator && b.iterator) {
            let itTipA = a.iterator.target != null && A.get(a.iterator.target) ? { x: A.get(a.iterator.target).x, y: A.get(a.iterator.target).y } : null;
            let itTipB = b.iterator.target != null && B.get(b.iterator.target) ? { x: B.get(b.iterator.target).x, y: B.get(b.iterator.target).y } : null;
            const itNullFade = (!itTipA && itTipB) ? Math.max(0, 1 - t * 2) : (itTipA && !itTipB ? Math.max(0, (t - 0.5) * 2) : (!itTipA && !itTipB ? 1 : 0));
            if (!itTipA && itTipB) itTipA = { x: a.iterator.x + 30, y: a.iterator.y + 30 };
            else if (itTipA && !itTipB && t < 0.96) itTipB = { x: b.iterator.x + 30, y: b.iterator.y + 30 };
            iterator = {
              ...b.iterator, x: l(a.iterator.x, b.iterator.x), y: l(a.iterator.y, b.iterator.y), alpha: 1, nullAlpha: itNullFade,
              ...((itTipA && itTipB) ? { tipX: l(itTipA.x, itTipB.x), tipY: l(itTipA.y, itTipB.y) } : {})
            };
          } else if (b.iterator) iterator = { ...b.iterator, alpha: Math.min(1, t * 1.6) };
          else if (a.iterator && t < 0.85) iterator = { ...a.iterator, alpha: Math.max(0, 1 - t * 1.4) };

          const stFirstPos = (s, m) => s.firstId != null && m.get(s.firstId) ? { x: m.get(s.firstId).x, y: m.get(s.firstId).y + V.cell / 2 } : null;
          let fA = stFirstPos(a, A), fB = stFirstPos(b, B);
          if (!fA && fB) fA = { x: V.structX + 30, y: V.structY + 30 };
          else if (fA && !fB && t < 0.96) fB = { x: V.structX + 30, y: V.structY + 30 };

          const stLastPts = (s, m) => {
            if (s.lastId == null || !m.get(s.lastId)) return null;
            const nd = m.get(s.lastId);
            const sx = V.structX + 30, sy = V.structY + 90, ty = nd.y + V.cell * 0.75;
            const straight = (((s.nodes && s.nodes.length === 1) || s.straightLastArrow) && !s.keepCurvedLastArrow);
            return { mx: straight ? (sx + nd.x) / 2 : nd.x - 24, my: straight ? (sy + ty) / 2 : sy, tx: nd.x, ty };
          };
          let lA = stLastPts(a, A), lB = stLastPts(b, B);
          if (!lA && lB) lA = { mx: V.structX + 30, my: V.structY + 90, tx: V.structX + 30, ty: V.structY + 90 };
          else if (lA && !lB && t < 0.96) lB = { mx: V.structX + 30, my: V.structY + 90, tx: V.structX + 30, ty: V.structY + 90 };

          const fdA = a.firstDetourAmount ?? (a.detourFirst ? 1 : 0);
          const fdB = b.firstDetourAmount ?? (b.detourFirst ? 1 : 0);

          return {
            ...b, nodes, ptrs, pnode, iterator,
            firstDetourAmount: l(fdA, fdB),
            ...((fA && fB) ? { firstTipX: l(fA.x, fB.x), firstTipY: l(fA.y, fB.y) } : {}),
            ...((lA && lB) ? { lastMidX: l(lA.mx, lB.mx), lastMidY: l(lA.my, lB.my), lastTipX: l(lA.tx, lB.tx), lastTipY: l(lA.ty, lB.ty) } : {})
          };
        }
}
