(function (root) {
  const domain = root.AlgoStruct.domains.taskscheduler;
  const { V, UNINITIALIZED } = domain;
  class SchedulerRenderer {
    constructor(ctx, camera, theme) { this.ctx = ctx; this.camera = camera; this.theme = theme; }
        layoutScene(s) {
          (s.nodes || []).forEach((n, i) => {
            if (n.x == null) n.x = V.originX + i * V.step;
            if (n.y == null) n.y = V.originY;
          });
        }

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

        getSceneBounds(s) {
          let minX = 20;
          let maxX = 780;
          let minY = -70;
          let maxY = 500;
          if (s) {
            const nodeMap = new Map((s.nodes || []).map(n => [n.uid, n]));
            const lb = this.resolveLastBox(s, nodeMap);
            minX = Math.min(minX, lb.x - 140);
            maxX = Math.max(maxX, lb.x + V.lastBoxW + 80);
            minY = Math.min(minY, lb.y - 50);
            maxY = Math.max(maxY, lb.y + V.lastBoxH + 80);

            (s.nodes || []).forEach(n => {
              minX = Math.min(minX, n.x - 180);
              maxX = Math.max(maxX, n.x + V.nodeW + 170);
              minY = Math.min(minY, n.y - 150);
              maxY = Math.max(maxY, n.y + V.nodeH + 135);
            });
            (s.ptrs || []).forEach(p => {
              minX = Math.min(minX, p.x - 150);
              maxX = Math.max(maxX, p.x + V.ptrBoxW + 100);
              minY = Math.min(minY, p.y - 50);
              maxY = Math.max(maxY, p.y + V.ptrBoxH + 80);
            });
            (s.scalars || []).forEach(sc => {
              minX = Math.min(minX, sc.x - 70);
              maxX = Math.max(maxX, sc.x + 120);
              maxY = Math.max(maxY, sc.y + 110);
            });
            if (s.copy) {
              minY = Math.min(minY, (s.copy.taskY ?? s.copy.y) - 60);
              maxX = Math.max(maxX, (s.copy.taskX ?? s.copy.x) + V.taskW + 140);
              maxY = Math.max(maxY, (s.copy.taskY ?? s.copy.y) + V.nodeH + 80);
            }
            if (s.message) {
              maxY = Math.max(maxY, V.originY + V.nodeH + 150);
            }
          }
          return { minX, maxX, minY, maxY };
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

        refColor(isRed, isGreen, isDangling = false) {
          if (isRed) return this.theme.RED;
          if (isGreen) return this.theme.GREEN;
          if (isDangling) return this.theme.DANGLING;
          return this.theme.PTR_BLUE;
        }

        hasMark(val, key) {
          return Array.isArray(val) ? val.includes(key) : val === key;
        }

        rect(x, y, w, h, fill, alpha = 1, stroke = null, lineWidth = 0, r = 7) {
          const c = this.ctx;
          c.save();
          c.globalAlpha *= alpha;
          c.beginPath();
          c.roundRect(x, y, w, h, r);
          if (fill && fill !== 'transparent') {
            c.fillStyle = fill;
            c.fill();
          }
          if (stroke && lineWidth > 0) {
            c.strokeStyle = stroke;
            c.lineWidth = lineWidth;
            c.stroke();
          }
          c.restore();
        }

        text(t, x, y, font = '20px Arial', align = 'center', color = this.theme.TEXT_DARK, alpha = 1) {
          const c = this.ctx;
          c.save();
          c.globalAlpha *= alpha;
          c.font = font;
          c.textAlign = align;
          c.textBaseline = 'middle';
          c.fillStyle = color;
          c.fillText(String(t), x, y);
          c.restore();
        }

        dot(x, y, col = this.theme.PTR_BLUE, alpha = 1) {
          const c = this.ctx;
          c.save();
          c.globalAlpha *= alpha;
          c.fillStyle = col;
          c.beginPath();
          c.arc(x, y, 7.5, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }

        arrow(x1, y1, x2, y2, col = this.theme.PTR_BLUE, dash = false, alpha = 1) {
          if (Math.hypot(x2 - x1, y2 - y1) < 3) return;
          const c = this.ctx;
          c.save();
          c.globalAlpha *= alpha;
          c.strokeStyle = col;
          c.fillStyle = col;
          c.lineWidth = 3;
          if (dash) c.setLineDash([8, 6]);
          const a = Math.atan2(y2 - y1, x2 - x1);
          const endX = x2 - 14 * Math.cos(a);
          const endY = y2 - 14 * Math.sin(a);
          c.beginPath();
          c.moveTo(x1, y1);
          c.lineTo(endX, endY);
          c.stroke();
          c.setLineDash([]);
          c.translate(x2, y2);
          c.rotate(a);
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(-20, -7.5);
          c.quadraticCurveTo(-13, 0, -20, 7.5);
          c.closePath();
          c.fill();
          c.restore();
        }

        wrapAroundArrow(nx, ny, tx, ty, nY, targetNodeY, col, dash = false, alpha = 1) {
          const c = this.ctx;
          const radius = 12;
          const right = nx + 48;
          const left = tx - 48;
          const bottom = Math.max(nY + V.nodeH + 42, targetNodeY + V.nodeH + 42);

          c.save();
          c.globalAlpha *= alpha;
          c.strokeStyle = col;
          c.fillStyle = col;
          c.lineWidth = 3;
          c.lineJoin = 'round';
          c.lineCap = 'round';
          if (dash) c.setLineDash([8, 6]);

          c.beginPath();
          c.moveTo(nx, ny);
          c.lineTo(right - radius, ny);
          c.quadraticCurveTo(right, ny, right, ny + radius);
          c.lineTo(right, bottom - radius);
          c.quadraticCurveTo(right, bottom, right - radius, bottom);
          c.lineTo(left + radius, bottom);
          c.quadraticCurveTo(left, bottom, left, bottom - radius);
          c.lineTo(left, ty + radius);
          c.quadraticCurveTo(left, ty, left + radius, ty);
          c.lineTo(tx - 14, ty);
          c.stroke();

          c.setLineDash([]);
          c.translate(tx, ty);
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(-20, -7.5);
          c.quadraticCurveTo(-13, 0, -20, 7.5);
          c.closePath();
          c.fill();
          c.restore();
        }

        drawLastPointerBox(s, lastBox) {
          const x = lastBox.x;
          const y = lastBox.y;
          this.text('p_last', x - 14, y + V.lastBoxH / 2, '21px "Consolas", monospace', 'right', this.theme.TEXT_DARK);
          this.rect(x, y, V.lastBoxW, V.lastBoxH, this.theme.NODE_PTR_BG);
          const col = this.refColor(s.redLast, s.greenLast, s.lastDangling);
          this.dot(x + V.lastBoxW / 2, y + V.lastBoxH / 2, col);
        }

        drawLastPointerArrow(s, lastBox, nodeMap) {
          const sx = lastBox.x + V.lastBoxW / 2;
          const sy = lastBox.y + V.lastBoxH / 2;
          const col = this.refColor(s.redLast, s.greenLast, s.lastDangling);

          let tx = s.lastTipX;
          let ty = s.lastTipY;
          if (tx == null && s.lastUid != null) {
            const target = nodeMap.get(s.lastUid);
            if (target) {
              tx = target.x;
              ty = target.y;
            } else if (s.lastTarget) {
              tx = s.lastTarget.x;
              ty = s.lastTarget.y;
            } else {
              const g = s.pLastAnchor || (s.ghost && s.ghost[s.lastUid]);
              if (g) {
                tx = g.x;
                ty = g.y;
              }
            }
          }

          if (tx != null && ty != null) {
            this.arrow(sx, sy, tx, ty, col, Boolean(s.lastDangling));
          }
        }

        drawNode(s, n) {
          const a = n.alpha ?? 1;
          const x = n.x;
          const y = n.y;
          const row = V.nodeH / 3;
          const isHovered = this.hoveredNode && this.hoveredNode.uid === n.uid;

          if (isHovered) {
            this.rect(x - 4, y - 4, V.nodeW + 8, V.nodeH + 8, 'transparent', 1, this.theme.RING_FOCUS, 2.5, 9);
          }

          ['id', 'name', 'quantum'].forEach((k, i) => {
            const ry = y + i * row;
            this.rect(x, ry, V.taskW, row - 2, this.theme.WARM_CELL_BG, a);
            this.text(k, x + 9, ry + (row - 2) / 2, '15px "Consolas", monospace', 'left', this.theme.TEXT_DARK, a);
            const valStr = String(n[k]);
            const fs = k === 'name'
              ? (valStr.length > 14 ? 12 : valStr.length > 10 ? 14 : 17)
              : 17;
            this.text(valStr, x + V.taskW - 10, ry + (row - 2) / 2, `700 ${fs}px "Segoe UI", Arial, sans-serif`, 'right', this.theme.WARM_CELL_TEXT, a);
          });

          const ptrX = x + V.taskW + 3;
          this.rect(ptrX, y, V.ptrCellW, V.nodeH, this.theme.NODE_PTR_BG, a);
          this.text('p_next', ptrX + V.ptrCellW / 2, y - 14, '15px "Consolas", monospace', 'center', this.theme.TEXT_DARK, a);

          if (n.next !== UNINITIALIZED) {
            const col = this.refColor(this.hasMark(s.redNext, n.uid), this.hasMark(s.greenNext, n.uid), n.danglingNext);
            this.dot(ptrX + V.ptrCellW / 2, y + V.nodeH / 2, col, a);
          }
        }

        drawNodeLink(s, n, nodeMap) {
          if (n.next === UNINITIALIZED || n.next == null) return;

          const baseAlpha = n.alpha ?? 1;
          const nx = n.x + V.taskW + 3 + V.ptrCellW / 2;
          const ny = n.y + V.nodeH / 2;
          const col = this.refColor(this.hasMark(s.redNext, n.uid), this.hasMark(s.greenNext, n.uid), n.danglingNext);

          if (n.oldWrapTip && n.oldWrapAlpha > 0.02) {
            this.wrapAroundArrow(
              nx, ny, n.oldWrapTip.x, n.oldWrapTip.y,
              n.y, n.oldWrapTip.nodeY,
              col, n.oldWrapTip.dangling, baseAlpha * n.oldWrapAlpha
            );
          }

          let tx = n.nextTipX;
          let ty = n.nextTipY;
          let targetNodeY = n.nextTargetNodeY;
          let dangling = Boolean(n.danglingNext);

          if (tx == null || ty == null) {
            const to = nodeMap.get(n.next);
            if (to) {
              tx = to.x;
              targetNodeY = to.y;
              const wrap = tx <= n.x;
              ty = wrap ? to.y + V.nodeH / 2 : to.y;
              dangling = false;
            } else if (n.nextTargetX != null && n.nextTargetY != null) {
              tx = n.nextTargetX;
              targetNodeY = n.nextTargetY;
              const wrap = tx <= n.x;
              ty = wrap ? n.nextTargetY + V.nodeH / 2 : n.nextTargetY;
              dangling = true;
            } else {
              const g = s.ghost && s.ghost[n.next];
              if (g) {
                tx = g.x;
                targetNodeY = g.y;
                const wrap = tx <= n.x;
                ty = wrap ? g.y + V.nodeH / 2 : g.y;
                dangling = true;
              }
            }
          }

          if (tx == null || ty == null) return;

          const wrap = n.nextWrapOverride !== undefined ? n.nextWrapOverride : (tx <= n.x);
          const linkAlpha = baseAlpha * (n.nextGrowAlpha ?? n.nextFadeInAlpha ?? 1);

          if (wrap) {
            this.wrapAroundArrow(nx, ny, tx, ty, n.y, targetNodeY ?? ty - V.nodeH / 2, col, dangling, linkAlpha);
          } else {
            this.arrow(nx, ny, tx, ty, col, dangling, linkAlpha);
          }
        }

        drawLocalPointer(s, p, nodeMap) {
          const alpha = p.alpha ?? 1;
          const cx = p.x + V.ptrBoxW / 2;
          const cy = p.y + V.ptrBoxH / 2;

          this.text(p.label, p.x - 12, cy, '19px "Consolas", monospace', 'right', this.theme.TEXT_DARK, alpha);
          this.rect(p.x, p.y, V.ptrBoxW, V.ptrBoxH, this.theme.NODE_PTR_BG, alpha);

          const isUninit = p.target === UNINITIALIZED;
          const target = (!isUninit && p.target != null) ? nodeMap.get(p.target) : null;
          const dangling = Boolean(p.forceDangling) || (!isUninit && p.target != null && !target && p.targetX != null);
          const col = this.refColor(this.hasMark(s.redPtrs, p.label), this.hasMark(s.greenPtrs, p.label), dangling);

          const dotAlpha = p.dotAlpha ?? (isUninit ? 0 : 1);
          if (dotAlpha > 0.01) {
            this.dot(cx, cy, col, alpha * dotAlpha);
          }

          const tx = p.tipX ?? (target ? target.x : (dangling ? p.targetX : null));
          const ty = p.tipY ?? (target ? target.y : (dangling ? p.targetY : null));

          if (tx != null && ty != null) {
            this.arrow(cx, cy, tx, ty, col, dangling, alpha);
          }
        }

        drawScalar(sc) {
          const w = sc.width ?? 58;
          const h = sc.height ?? 58;
          const alpha = sc.alpha ?? 1;
          this.text(sc.label, sc.x + w / 2, sc.y - 16, '18px "Consolas", monospace', 'center', this.theme.TEXT_DARK, alpha);
          this.rect(sc.x, sc.y, w, h, this.theme.NODE_VAL_BG, alpha);
          this.text(sc.value, sc.x + w / 2, sc.y + h / 2, '700 24px "Segoe UI", Arial, sans-serif', 'center', this.theme.VAL_TEXT, alpha);
        }

        drawCopyTask(p) {
          const alpha = p.alpha ?? 1;
          const taskX = p.taskX ?? (p.x + 105);
          const taskY = p.taskY ?? (p.y - 45);
          const row = V.nodeH / 3;

          this.text(p.label || 'p_task', p.x - 14, p.y + V.ptrBoxH / 2, '20px "Consolas", monospace', 'right', this.theme.TEXT_DARK, alpha);
          this.rect(p.x, p.y, V.ptrBoxW, V.ptrBoxH, this.theme.NODE_PTR_BG, alpha);
          this.dot(p.x + V.ptrBoxW / 2, p.y + V.ptrBoxH / 2, this.theme.PTR_BLUE, alpha);
          this.arrow(p.x + V.ptrBoxW / 2, p.y + V.ptrBoxH / 2, taskX, taskY + V.nodeH / 2, this.theme.PTR_BLUE, false, alpha);

          ['id', 'name', 'quantum'].forEach((k, i) => {
            const ry = taskY + i * row;
            this.rect(taskX, ry, V.taskW, row - 2, this.theme.WARM_CELL_BG, alpha);
            this.text(k, taskX + 9, ry + (row - 2) / 2, '15px "Consolas", monospace', 'left', this.theme.TEXT_DARK, alpha);
            const valStr = String(p.task[k]);
            const fs = k === 'name'
              ? (valStr.length > 14 ? 12 : valStr.length > 10 ? 14 : 17)
              : 17;
            this.text(valStr, taskX + V.taskW - 10, ry + (row - 2) / 2, `700 ${fs}px "Segoe UI", Arial, sans-serif`, 'right', this.theme.WARM_CELL_TEXT, alpha);
          });
        }

        drawMessageBanner(s) {
          const ns = s.nodes || [];
          const cx = ns.length ? (ns[0].x + ns[ns.length - 1].x + V.nodeW) / 2 : V.pointerX + 220;
          const bottom = ns.length ? Math.max(...ns.map(n => n.y + V.nodeH)) : V.originY + V.nodeH;
          const y = bottom + 94;

          const c = this.ctx;
          c.save();
          c.font = '600 17px "Segoe UI", Arial, sans-serif';
          const pad = 28;
          const w = Math.max(180, c.measureText(s.message).width + pad);
          const h = 36;
          this.rect(cx - w / 2, y - h / 2, w, h, this.theme.PILL_BG, 1, this.theme.PILL_BORDER, 1.5, 8);
          this.text(s.message, cx, y, '600 17px "Segoe UI", Arial, sans-serif', 'center', this.theme.RED);
          c.restore();
        }

        flashCircle(x, y, r = 30) {
          const c = this.ctx;
          c.save();
          c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(performance.now() / 110));
          c.strokeStyle = this.theme.RED;
          c.lineWidth = 5;
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }

        roundFrame(x, y, w, h) {
          const c = this.ctx;
          c.save();
          c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(performance.now() / 110));
          c.strokeStyle = this.theme.RED;
          c.lineWidth = 5;
          c.beginPath();
          c.roundRect(x, y, w, h, 10);
          c.stroke();
          c.restore();
        }

        cross(x, y, w, h) {
          const c = this.ctx;
          c.save();
          c.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(performance.now() / 110));
          c.strokeStyle = this.theme.RED;
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(x - 6, y - 6);
          c.lineTo(x + w + 6, y + h + 6);
          c.moveTo(x + w + 6, y - 6);
          c.lineTo(x - 6, y + h + 6);
          c.stroke();
          c.restore();
        }

        drawOverlays(s, lastBox) {
          if (s.flashLast) {
            this.flashCircle(lastBox.x + V.lastBoxW / 2, lastBox.y + V.lastBoxH / 2);
          }

          for (const n of s.nodes || []) {
            if (this.hasMark(s.flashNodes, n.uid)) {
              this.roundFrame(n.x - 8, n.y - 8, V.nodeW + 16, V.nodeH + 16);
            }
            if (this.hasMark(s.flashTaskFields, n.uid)) {
              this.roundFrame(n.x - 5, n.y - 5, V.taskW + 10, V.nodeH + 8);
            }
            if (this.hasMark(s.flashNext, n.uid)) {
              this.flashCircle(n.x + V.taskW + 3 + V.ptrCellW / 2, n.y + V.nodeH / 2);
            }
            if (this.hasMark(s.crossNodes, n.uid)) {
              this.cross(n.x, n.y, V.nodeW, V.nodeH);
            }
          }

          for (const p of s.ptrs || []) {
            if (this.hasMark(s.flashPtrs, p.label)) {
              this.flashCircle(p.x + V.ptrBoxW / 2, p.y + V.ptrBoxH / 2);
            }
            if (this.hasMark(s.crossPtrs, p.label)) {
              this.cross(p.x, p.y, V.ptrBoxW, V.ptrBoxH);
            }
          }

          for (const sc of s.scalars || []) {
            const w = sc.width ?? 58;
            const h = sc.height ?? 58;
            if (this.hasMark(s.flashScalars, sc.label)) {
              this.roundFrame(sc.x - 5, sc.y - 5, w + 10, h + 10);
            }
            if (this.hasMark(s.crossScalars, sc.label)) {
              this.cross(sc.x, sc.y, w, h);
            }
          }

          if (s.copy && s.crossCopy) {
            this.cross(s.copy.x, s.copy.y, V.ptrBoxW, V.ptrBoxH);
          }
        }

        drawNodeTooltip(node, scene) {
          const ctx = this.ctx;
          const findTaskLabel = uid => {
            if (uid == null || uid === UNINITIALIZED) return 'NULL';
            const t = (scene.nodes || []).find(n => n.uid === uid);
            return t ? `#${t.id} ${t.name}` : 'dangling';
          };
          const labelText = `#${node.id} "${node.name}" (q=${node.quantum}) | p_next -> ${findTaskLabel(node.next)}`;

          const invScale = 1 / this.camera.scale;
          const tx = node.x + V.nodeW / 2;
          const ty = node.y - (32 * invScale);

          ctx.save();
          ctx.translate(tx, ty);
          ctx.scale(invScale, invScale);

          ctx.font = '600 12.5px "Segoe UI", Arial, sans-serif';
          const metrics = ctx.measureText(labelText);
          const w = metrics.width + 18;
          const h = 26;

          ctx.fillStyle = this.theme.PILL_BG;
          ctx.strokeStyle = this.theme.PILL_BORDER;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.roundRect(-w / 2, -h, w, h, 5);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-5, -1);
          ctx.lineTo(5, -1);
          ctx.lineTo(0, 5);
          ctx.closePath();
          ctx.fillStyle = this.theme.PILL_BG;
          ctx.fill();

          ctx.fillStyle = this.theme.PTR_BLUE;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(labelText, 0, -h / 2);

          ctx.restore();
        }

        easeInOut(t) {
          return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
        }
      }

  domain.SchedulerRenderer = SchedulerRenderer;
})(globalThis);
