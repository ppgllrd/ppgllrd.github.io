import { V, UNINITIALIZED } from "./source.js";
export class SchedulerInterpolator {
        resolveLastBox(s, map) {
          if (s.pLastBoxX != null && s.pLastBoxY != null) {
            return { x: s.pLastBoxX, y: s.pLastBoxY };
          }
          const lastNode = s.lastUid != null ? map.get(s.lastUid) : null;
          const anchor = lastNode || s.pLastAnchor || (s.nodes || []).at(-1) || null;
          return anchor
            ? { x: anchor.x - 100, y: anchor.y - 118 }
            : { x: V.pointerX, y: V.pointerY - 80 };
        }
        interpolate(a, b, t) {
          const l = (x, y) => x + (y - x) * t;
          const map = x => new Map((x.nodes || []).map(n => [n.uid, n]));
          const A = map(a);
          const B = map(b);

          const nextEndpoint = (s, m, n) => {
            if (!n || n.next === UNINITIALIZED || n.next == null) return null;
            const to = m.get(n.next);
            if (to) {
              const wrap = to.x <= n.x;
              return { x: to.x, y: wrap ? to.y + V.nodeH / 2 : to.y, nodeY: to.y, wrap, dangling: false };
            }
            if (n.nextTargetX != null && n.nextTargetY != null) {
              const wrap = n.nextTargetX <= n.x;
              return { x: n.nextTargetX, y: wrap ? n.nextTargetY + V.nodeH / 2 : n.nextTargetY, nodeY: n.nextTargetY, wrap, dangling: true };
            }
            const g = s.ghost && s.ghost[n.next];
            if (g) {
              const wrap = g.x <= n.x;
              return { x: g.x, y: wrap ? g.y + V.nodeH / 2 : g.y, nodeY: g.y, wrap, dangling: true };
            }
            return null;
          };

          const nodes = [];
          for (const uid of new Set([...A.keys(), ...B.keys()])) {
            const x = A.get(uid);
            const y = B.get(uid);
            if (x && y) {
              const nx = l(x.x, y.x);
              const ny = l(x.y, y.y);
              const ea = nextEndpoint(a, A, x);
              const eb = nextEndpoint(b, B, y);

              let tipProps = {};
              if (ea && eb && x.next !== y.next && ea.wrap !== eb.wrap) {
                const outOriginX = nx + V.taskW + 3 + V.ptrCellW / 2;
                const outOriginY = ny + V.nodeH / 2;
                tipProps = {
                  oldWrapTip: ea.wrap ? ea : null,
                  oldWrapAlpha: Math.max(0, 1 - t * 2.5),
                  nextTipX: l(outOriginX + 22, eb.x),
                  nextTipY: l(outOriginY, eb.y),
                  nextTargetNodeY: eb.nodeY,
                  nextWrapOverride: eb.wrap,
                  nextGrowAlpha: Math.min(1, t * 1.6)
                };
              } else if (ea && eb && ea.wrap === eb.wrap) {
                tipProps = {
                  nextTipX: l(ea.x, eb.x),
                  nextTipY: l(ea.y, eb.y),
                  nextTargetNodeY: l(ea.nodeY, eb.nodeY),
                  nextWrapOverride: eb.wrap
                };
              } else if (!ea && eb && (x.next === UNINITIALIZED || x.next == null)) {
                tipProps = { nextFadeInAlpha: Math.min(1, t * 1.4) };
              }

              nodes.push({ ...y, x: nx, y: ny, alpha: 1, ...tipProps });
            } else if (y) {
              nodes.push({ ...y, alpha: Math.min(1, t * 1.6) });
            } else if (x && t < 0.85) {
              nodes.push({ ...x, alpha: Math.max(0, 1 - t * 1.18) });
            }
          }

          const ma = new Map((a.ptrs || []).map(p => [p.label, p]));
          const mb = new Map((b.ptrs || []).map(p => [p.label, p]));
          const ptrTipPos = (s, m, p) => {
            if (!p || p.target == null || p.target === UNINITIALIZED) return null;
            const n = m.get(p.target);
            if (n) return { x: n.x, y: n.y };
            if (p.targetX != null && p.targetY != null) return { x: p.targetX, y: p.targetY };
            const g = s.ghost && s.ghost[p.target];
            return g ? { x: g.x, y: g.y } : null;
          };

          const ptrs = [];
          for (const label of new Set([...ma.keys(), ...mb.keys()])) {
            const x = ma.get(label);
            const y = mb.get(label);
            if (x && y) {
              let tipA = ptrTipPos(a, A, x);
              let tipB = ptrTipPos(b, B, y);
              const nullFadeOut = !tipA && tipB ? Math.max(0, 1 - t * 2) : 0;
              const nullFadeIn = tipA && !tipB ? Math.max(0, (t - 0.5) * 2) : (!tipA && !tipB ? 1 : 0);

              if (!tipA && tipB && (x.target == null || x.target === UNINITIALIZED)) {
                tipA = { x: x.x + V.ptrBoxW / 2, y: x.y + V.ptrBoxH / 2 };
              } else if (tipA && !tipB && (y.target == null || y.target === UNINITIALIZED) && t < 0.96) {
                tipB = { x: y.x + V.ptrBoxW / 2, y: y.y + V.ptrBoxH / 2 };
              }

              const dotAlpha = x.target === UNINITIALIZED && y.target !== UNINITIALIZED
                ? Math.min(1, t * 1.6)
                : (x.target !== UNINITIALIZED && y.target === UNINITIALIZED
                    ? Math.max(0, 1 - t * 1.6)
                    : (y.target === UNINITIALIZED ? 0 : 1));

              ptrs.push({
                ...y,
                x: l(x.x, y.x),
                y: l(x.y, y.y),
                alpha: 1,
                dotAlpha,
                nullAlpha: Math.max(nullFadeOut, nullFadeIn),
                ...((tipA && tipB) ? { tipX: l(tipA.x, tipB.x), tipY: l(tipA.y, tipB.y) } : {})
              });
            } else if (y) {
              ptrs.push({ ...y, alpha: Math.min(1, t * 1.6) });
            } else if (x && t < 0.85) {
              ptrs.push({ ...x, alpha: Math.max(0, 1 - t * 1.4) });
            }
          }

          const la = this.resolveLastBox(a, A);
          const lb = this.resolveLastBox(b, B);
          const pLastBoxX = l(la.x, lb.x);
          const pLastBoxY = l(la.y, lb.y);

          const lastTipPos = (s, m) => {
            if (s.lastUid == null) return null;
            const n = m.get(s.lastUid);
            if (n) return { x: n.x, y: n.y };
            if (s.lastTarget) return { x: s.lastTarget.x, y: s.lastTarget.y };
            const anc = s.pLastAnchor || (s.ghost && s.ghost[s.lastUid]);
            return anc ? { x: anc.x, y: anc.y } : null;
          };

          let lTipA = lastTipPos(a, A);
          let lTipB = lastTipPos(b, B);
          const lastNullFadeOut = !lTipA && lTipB ? Math.max(0, 1 - t * 2) : 0;
          const lastNullFadeIn = lTipA && !lTipB ? Math.max(0, (t - 0.5) * 2) : (!lTipA && !lTipB ? 1 : 0);

          if (!lTipA && lTipB && a.lastUid == null) {
            lTipA = { x: la.x + V.lastBoxW / 2, y: la.y + V.lastBoxH / 2 };
          } else if (lTipA && !lTipB && b.lastUid == null && t < 0.96) {
            lTipB = { x: lb.x + V.lastBoxW / 2, y: lb.y + V.lastBoxH / 2 };
          }

          let copy = b.copy;
          if (b.copy) {
            const src = a.copy;
            const fromX = src?.x ?? b.copy.fromX ?? b.copy.x;
            const fromY = src?.y ?? b.copy.fromY ?? b.copy.y;
            const finalTaskX = b.copy.taskX ?? (b.copy.x + 105);
            const finalTaskY = b.copy.taskY ?? (b.copy.y - 45);
            const fromTaskX = src ? (src.taskX ?? src.x + 105) : (b.copy.fromTaskX ?? finalTaskX);
            const fromTaskY = src ? (src.taskY ?? src.y - 45) : (b.copy.fromTaskY ?? finalTaskY);
            copy = {
              ...b.copy,
              x: l(fromX, b.copy.x),
              y: l(fromY, b.copy.y),
              taskX: l(fromTaskX, finalTaskX),
              taskY: l(fromTaskY, finalTaskY),
              alpha: src ? l(src.alpha ?? 1, b.copy.alpha ?? 1) : Math.min(1, t * 1.4)
            };
          } else if (a.copy && t < 0.85) {
            copy = { ...a.copy, alpha: Math.max(0, 1 - t * 1.4) };
          }

          const sa = new Map((a.scalars || []).map(sc => [sc.label, sc]));
          const sb = new Map((b.scalars || []).map(sc => [sc.label, sc]));
          const scalars = [];
          for (const lbl of new Set([...sa.keys(), ...sb.keys()])) {
            const x = sa.get(lbl);
            const y = sb.get(lbl);
            if (x && y) {
              scalars.push({ ...y, x: l(x.x, y.x), y: l(x.y, y.y), alpha: 1 });
            } else if (y) {
              scalars.push({ ...y, alpha: Math.min(1, t * 1.6) });
            } else if (x && t < 0.85) {
              scalars.push({ ...x, alpha: Math.max(0, 1 - t * 1.4) });
            }
          }

          return {
            ...b,
            nodes,
            ptrs,
            copy,
            scalars,
            pLastBoxX,
            pLastBoxY,
            lastNullAlpha: Math.max(lastNullFadeOut, lastNullFadeIn),
            ...((lTipA && lTipB) ? { lastTipX: l(lTipA.x, lTipB.x), lastTipY: l(lTipA.y, lTipB.y) } : {})
          };
        }
}
