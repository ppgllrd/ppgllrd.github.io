(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.taskscheduler = domains.taskscheduler || {});
  const { V, UNINITIALIZED } = domain;

  function hasMark(val, key) {
    return Array.isArray(val) ? val.includes(key) : val === key;
  }

  function refColor(theme, isRed, isGreen, isDangling = false) {
    if (isRed) return theme.RED;
    if (isGreen) return theme.GREEN;
    if (isDangling) return theme.DANGLING;
    return theme.PTR_BLUE;
  }

  function nameFontSize(str) {
    if (str.length > 14) return 12;
    if (str.length > 10) return 14;
    return 17;
  }

  function buildWrapAroundPoints(nx, ny, tx, ty, nY, targetNodeY) {
    const right = nx + 48;
    const left = tx - 48;
    const bottom = Math.max(nY + V.nodeH + 42, (targetNodeY ?? ty - V.nodeH / 2) + V.nodeH + 42);
    return [
      { x: nx, y: ny },
      { x: right, y: ny },
      { x: right, y: bottom },
      { x: left, y: bottom },
      { x: left, y: ty },
      { x: tx, y: ty }
    ];
  }

  function interpolateScene(a, b, t) {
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

    const interpolateNull = core.shouldInterpolateNullPointerArrows();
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
        } else if (ea && !eb && y.next == null && interpolateNull && t < 0.96) {
          const fromOriginX = x.x + V.taskW + 3 + V.ptrCellW / 2;
          const fromOriginY = x.y + V.nodeH / 2;
          const outOriginBX = y.x + V.taskW + 3 + V.ptrCellW / 2;
          const outOriginBY = y.y + V.nodeH / 2;
          if (ea.wrap) {
            const wrapPtsA = buildWrapAroundPoints(fromOriginX, fromOriginY, ea.x, ea.y, x.y, ea.nodeY);
            tipProps = {
              retractWrapPoints: wrapPtsA.map(pt => ({ x: l(pt.x, outOriginBX), y: l(pt.y, outOriginBY) })),
              retractDangling: Boolean(ea.dangling)
            };
          } else {
            tipProps = {
              nextTipX: l(ea.x, outOriginBX),
              nextTipY: l(ea.y, outOriginBY),
              nextWrapOverride: false,
              retractDangling: Boolean(ea.dangling)
            };
          }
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
        } else if (tipA && !tipB && y.target == null && interpolateNull && t < 0.96) {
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

    const resolveLastBox = domain.TaskSchedulerLayout.resolveLastBox;
    const la = resolveLastBox(a, A);
    const lb = resolveLastBox(b, B);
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
    } else if (lTipA && !lTipB && b.lastUid == null && interpolateNull && t < 0.96) {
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

  function hasActiveFlash(s) {
    return Boolean(
      s.flashLast ||
      s.flashNext != null ||
      s.crossCopy ||
      ['flashPtrs', 'flashNodes', 'flashTaskFields', 'flashScalars', 'crossNodes', 'crossPtrs', 'crossScalars']
        .some(key => hasArrayEntries(s[key]))
    );
  }

  function hasArrayEntries(v) {
    return Array.isArray(v) ? v.length > 0 : v != null;
  }

  const TaskSchedulerSceneCompiler = {
    handlesInterpolation: true,
    interpolateScene,

    compile({ snapA, snapB, t, theme, hoveredRecordId }) {
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];
      const drawOrder = [];

      if (!snapA) {
        return {
          records,
          pointers,
          connectors,
          dots,
          overlays,
          drawOrder,
          animated: false,
          bounds: domain.TaskSchedulerLayout.getBounds(null)
        };
      }

      const a = snapA.resolved.scene;
      const b = snapB?.resolved?.scene || null;
      const s = b ? interpolateScene(a, b, t) : a;

      const nodeMap = new Map((s.nodes || []).map(n => [n.uid, n]));
      const lastBox = domain.TaskSchedulerLayout.resolveLastBox(s, nodeMap);
      const rowH = V.nodeH / 3;

      // 1. `p_last` pointer box
      const lastCol = refColor(theme, s.redLast, s.greenLast, s.lastDangling);
      const lastPtr = {
        id: 'ptr:p_last',
        label: 'p_last',
        labelPosition: 'left',
        labelOffsetX: -14,
        labelOffsetY: V.lastBoxH / 2,
        labelFont: '21px "Consolas", monospace',
        labelColor: theme.TEXT_DARK,
        x: lastBox.x,
        y: lastBox.y,
        w: V.lastBoxW,
        h: V.lastBoxH,
        fill: theme.NODE_PTR_BG,
        radius: 7,
        dotColor: lastCol,
        dotR: 7.5
      };
      pointers.push(lastPtr);
      drawOrder.push({ kind: 'pointer', value: lastPtr });

      // 2. Circular task nodes
      for (const n of s.nodes || []) {
        const recId = String(n.uid);
        const alpha = n.alpha ?? 1;
        const isHovered = hoveredRecordId === recId;
        const nextNode = n.next != null && n.next !== UNINITIALIZED ? nodeMap.get(n.next) : null;
        const nextLabel =
          n.next == null || n.next === UNINITIALIZED
            ? 'NULL'
            : nextNode
              ? `#${nextNode.id} ${nextNode.name}`
              : 'dangling';
        const nextCol = refColor(theme, hasMark(s.redNext, n.uid), hasMark(s.greenNext, n.uid), n.danglingNext);

        const cells = ['id', 'name', 'quantum'].map((k, i) => {
          const valStr = String(n[k]);
          const fs = k === 'name' ? nameFontSize(valStr) : 17;
          return {
            offsetX: 0,
            offsetY: i * rowH,
            w: V.taskW,
            h: rowH - 2,
            radius: 7,
            fill: theme.WARM_CELL_BG,
            text: valStr,
            textAlign: 'right',
            textOffsetX: -10,
            textOffsetY: -1,
            textColor: theme.WARM_CELL_TEXT,
            font: `700 ${fs}px "Segoe UI", Arial, sans-serif`,
            leftLabel: {
              text: k,
              offsetX: 9,
              offsetY: (rowH - 2) / 2,
              font: '15px "Consolas", monospace',
              align: 'left',
              color: theme.TEXT_DARK
            }
          };
        });

        cells.push({
          offsetX: V.taskW + 3,
          offsetY: 0,
          w: V.ptrCellW,
          h: V.nodeH,
          radius: 7,
          fill: theme.NODE_PTR_BG,
          topLabel: {
            text: 'p_next',
            offsetY: 14,
            font: '15px "Consolas", monospace',
            color: theme.TEXT_DARK
          },
          dotColor: n.next !== UNINITIALIZED ? nextCol : null,
          dotR: 7.5
        });

        const rec = {
          id: recId,
          entityId: n.uid,
          payload: n,
          interactive: true,
          x: n.x,
          y: n.y,
          w: V.nodeW,
          h: V.nodeH,
          shape: 'cells',
          alpha,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          ringPadding: 4,
          ringRadius: 9,
          tooltip: {
            text: `#${n.id} "${n.name}" (q=${n.quantum}) | p_next -> ${nextLabel}`,
            color: theme.PTR_BLUE,
            anchorY: n.y - 20
          },
          cells
        };
        records.push(rec);
        drawOrder.push({ kind: 'record', value: rec });
      }

      // 3. Node `p_next` connectors
      for (const n of s.nodes || []) {
        const hasRetract = Boolean(n.retractWrapPoints) || (n.nextTipX != null && n.nextTipY != null);
        if ((n.next === UNINITIALIZED || n.next == null) && !hasRetract) continue;
        const baseAlpha = n.alpha ?? 1;
        const nx = n.x + V.taskW + 3 + V.ptrCellW / 2;
        const ny = n.y + V.nodeH / 2;
        const col = refColor(theme, hasMark(s.redNext, n.uid), hasMark(s.greenNext, n.uid), n.danglingNext || n.retractDangling);

        if (n.retractWrapPoints) {
          const retractCon = {
            id: `node:${n.uid}:next`,
            route: 'polyline',
            points: n.retractWrapPoints,
            cornerRadius: 12,
            lineCap: 'round',
            lineJoin: 'round',
            lineWidth: 3,
            head: 14.5,
            showHead: true,
            dashed: Boolean(n.retractDangling),
            color: col,
            alpha: baseAlpha
          };
          connectors.push(retractCon);
          drawOrder.push({ kind: 'connector', value: retractCon });
          continue;
        }

        if (n.oldWrapTip && n.oldWrapAlpha > 0.02) {
          const oldCon = {
            id: `node:${n.uid}:next:oldWrap`,
            route: 'polyline',
            points: buildWrapAroundPoints(nx, ny, n.oldWrapTip.x, n.oldWrapTip.y, n.y, n.oldWrapTip.nodeY),
            cornerRadius: 12,
            lineCap: 'round',
            lineJoin: 'round',
            lineWidth: 3,
            head: 14.5,
            showHead: true,
            dashed: Boolean(n.oldWrapTip.dangling),
            color: col,
            alpha: baseAlpha * n.oldWrapAlpha
          };
          connectors.push(oldCon);
          drawOrder.push({ kind: 'connector', value: oldCon });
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

        if (tx == null || ty == null) continue;

        const wrap = n.nextWrapOverride !== undefined ? n.nextWrapOverride : (tx <= n.x);
        const linkAlpha = baseAlpha * (n.nextGrowAlpha ?? n.nextFadeInAlpha ?? 1);
        const nextCon = wrap
          ? {
              id: `node:${n.uid}:next`,
              route: 'polyline',
              points: buildWrapAroundPoints(nx, ny, tx, ty, n.y, targetNodeY),
              cornerRadius: 12,
              lineCap: 'round',
              lineJoin: 'round',
              lineWidth: 3,
              head: 14.5,
              showHead: true,
              dashed: dangling,
              color: col,
              alpha: linkAlpha
            }
          : {
              id: `node:${n.uid}:next`,
              route: 'straight',
              x1: nx,
              y1: ny,
              x2: tx,
              y2: ty,
              color: col,
              lineWidth: 3,
              head: 14.5,
              dashed: dangling,
              alpha: linkAlpha
            };
        connectors.push(nextCon);
        drawOrder.push({ kind: 'connector', value: nextCon });
      }

      // 4. `p_last` arrow
      let lastTx = s.lastTipX;
      let lastTy = s.lastTipY;
      if (lastTx == null && s.lastUid != null) {
        const target = nodeMap.get(s.lastUid);
        if (target) {
          lastTx = target.x;
          lastTy = target.y;
        } else if (s.lastTarget) {
          lastTx = s.lastTarget.x;
          lastTy = s.lastTarget.y;
        } else {
          const g = s.pLastAnchor || (s.ghost && s.ghost[s.lastUid]);
          if (g) {
            lastTx = g.x;
            lastTy = g.y;
          }
        }
      }
      if (lastTx != null && lastTy != null) {
        const lastCon = {
          id: 'ptr:p_last:arrow',
          route: 'straight',
          x1: lastBox.x + V.lastBoxW / 2,
          y1: lastBox.y + V.lastBoxH / 2,
          x2: lastTx,
          y2: lastTy,
          color: lastCol,
          lineWidth: 3,
          head: 14.5,
          dashed: Boolean(s.lastDangling)
        };
        connectors.push(lastCon);
        drawOrder.push({ kind: 'connector', value: lastCon });
      }

      function addLocalPointer(p) {
        const alpha = p.alpha ?? 1;
        const cx = p.x + V.ptrBoxW / 2;
        const cy = p.y + V.ptrBoxH / 2;
        const isUninit = p.target === UNINITIALIZED;
        const target = (!isUninit && p.target != null) ? nodeMap.get(p.target) : null;
        const dangling = Boolean(p.forceDangling) || (!isUninit && p.target != null && !target && p.targetX != null);
        const col = refColor(theme, hasMark(s.redPtrs, p.label), hasMark(s.greenPtrs, p.label), dangling);
        const dotAlpha = p.dotAlpha ?? (isUninit ? 0 : 1);

        const ptrBox = {
          id: `ptr:${p.label}`,
          label: p.label,
          labelPosition: 'left',
          labelOffsetX: -12,
          labelOffsetY: V.ptrBoxH / 2,
          labelFont: '19px "Consolas", monospace',
          labelColor: theme.TEXT_DARK,
          x: p.x,
          y: p.y,
          w: V.ptrBoxW,
          h: V.ptrBoxH,
          fill: theme.NODE_PTR_BG,
          radius: 7,
          alpha,
          showDot: false
        };
        pointers.push(ptrBox);
        drawOrder.push({ kind: 'pointer', value: ptrBox });

        if (dotAlpha > 0.01) {
          const ptrDot = {
            x: cx,
            y: cy,
            r: 7.5,
            color: col,
            alpha: alpha * dotAlpha
          };
          dots.push(ptrDot);
          drawOrder.push({ kind: 'dot', value: ptrDot });
        }

        const tx = p.tipX ?? (target ? target.x : (dangling ? p.targetX : null));
        const ty = p.tipY ?? (target ? target.y : (dangling ? p.targetY : null));
        if (tx != null && ty != null) {
          const ptrCon = {
            id: `ptr:${p.label}:arrow`,
            route: 'straight',
            x1: cx,
            y1: cy,
            x2: tx,
            y2: ty,
            color: col,
            lineWidth: 3,
            head: 14.5,
            dashed: dangling,
            alpha
          };
          connectors.push(ptrCon);
          drawOrder.push({ kind: 'connector', value: ptrCon });
        }
      }

      // 5. Local pointers except `p_current`
      for (const p of s.ptrs || []) {
        if (p.label !== 'p_current') addLocalPointer(p);
      }

      // 6. Scalars (`size`)
      for (const sc of s.scalars || []) {
        const w = sc.width ?? 58;
        const h = sc.height ?? 58;
        const alpha = sc.alpha ?? 1;
        const scRec = {
          id: `scalar:${sc.label}`,
          interactive: false,
          x: sc.x,
          y: sc.y,
          w,
          h,
          shape: 'cells',
          alpha,
          cells: [
            {
              offsetX: 0,
              w,
              h,
              radius: 7,
              fill: theme.NODE_VAL_BG,
              text: String(sc.value),
              textColor: theme.VAL_TEXT,
              textOffsetY: -1,
              font: '700 24px "Segoe UI", Arial, sans-serif',
              topLabel: {
                text: sc.label,
                offsetY: 16,
                font: '18px "Consolas", monospace',
                color: theme.TEXT_DARK
              }
            }
          ]
        };
        records.push(scRec);
        drawOrder.push({ kind: 'record', value: scRec });
      }

      // 7. `p_current` pointer rendered above scalars
      for (const p of s.ptrs || []) {
        if (p.label === 'p_current') addLocalPointer(p);
      }

      // 8. Copied task struct (`p_task` -> detached task struct)
      if (s.copy) {
        const p = s.copy;
        const alpha = p.alpha ?? 1;
        const taskX = p.taskX ?? (p.x + 105);
        const taskY = p.taskY ?? (p.y - 45);
        const copyPtr = {
          id: 'ptr:copy',
          label: p.label || 'p_task',
          labelPosition: 'left',
          labelOffsetX: -14,
          labelOffsetY: V.ptrBoxH / 2,
          labelFont: '20px "Consolas", monospace',
          labelColor: theme.TEXT_DARK,
          x: p.x,
          y: p.y,
          w: V.ptrBoxW,
          h: V.ptrBoxH,
          fill: theme.NODE_PTR_BG,
          radius: 7,
          alpha,
          dotColor: theme.PTR_BLUE,
          dotR: 7.5
        };
        pointers.push(copyPtr);
        drawOrder.push({ kind: 'pointer', value: copyPtr });

        const copyCon = {
          id: 'ptr:copy:arrow',
          route: 'straight',
          x1: p.x + V.ptrBoxW / 2,
          y1: p.y + V.ptrBoxH / 2,
          x2: taskX,
          y2: taskY + V.nodeH / 2,
          color: theme.PTR_BLUE,
          lineWidth: 3,
          head: 14.5,
          alpha
        };
        connectors.push(copyCon);
        drawOrder.push({ kind: 'connector', value: copyCon });

        const copyCells = ['id', 'name', 'quantum'].map((k, i) => {
          const valStr = String(p.task[k]);
          const fs = k === 'name' ? nameFontSize(valStr) : 17;
          return {
            offsetX: 0,
            offsetY: i * rowH,
            w: V.taskW,
            h: rowH - 2,
            radius: 7,
            fill: theme.WARM_CELL_BG,
            text: valStr,
            textAlign: 'right',
            textOffsetX: -10,
            textOffsetY: -1,
            textColor: theme.WARM_CELL_TEXT,
            font: `700 ${fs}px "Segoe UI", Arial, sans-serif`,
            leftLabel: {
              text: k,
              offsetX: 9,
              offsetY: (rowH - 2) / 2,
              font: '15px "Consolas", monospace',
              align: 'left',
              color: theme.TEXT_DARK
            }
          };
        });
        const copyRec = {
          id: 'copy:task',
          interactive: false,
          x: taskX,
          y: taskY,
          w: V.taskW,
          h: V.nodeH,
          shape: 'cells',
          alpha,
          cells: copyCells
        };
        records.push(copyRec);
        drawOrder.push({ kind: 'record', value: copyRec });
      }

      // 9. Message banner overlay
      if (s.message) {
        const ns = s.nodes || [];
        const cx = ns.length ? (ns[0].x + ns[ns.length - 1].x + V.nodeW) / 2 : V.pointerX + 220;
        const bottom = ns.length ? Math.max(...ns.map(n => n.y + V.nodeH)) : V.originY + V.nodeH;
        overlays.push({
          id: 'banner:message',
          kind: 'pill',
          x: cx,
          y: bottom + 94,
          h: 36,
          minW: 180,
          padX: 28,
          radius: 8,
          fill: theme.PILL_BG,
          stroke: theme.PILL_BORDER,
          lineWidth: 1.5,
          text: s.message,
          textColor: theme.RED,
          font: '600 17px "Segoe UI", Arial, sans-serif'
        });
      }

      // 10. Flashes & crosses
      if (s.flashLast) {
        overlays.push({
          id: 'flash:last',
          kind: 'circleFlash',
          x: lastBox.x + V.lastBoxW / 2,
          y: lastBox.y + V.lastBoxH / 2,
          r: 30
        });
      }

      for (const n of s.nodes || []) {
        if (hasMark(s.flashNodes, n.uid)) {
          overlays.push({
            id: `flash:node:${n.uid}`,
            kind: 'boxFlash',
            x: n.x - 8,
            y: n.y - 8,
            w: V.nodeW + 16,
            h: V.nodeH + 16
          });
        }
        if (hasMark(s.flashTaskFields, n.uid)) {
          overlays.push({
            id: `flash:fields:${n.uid}`,
            kind: 'boxFlash',
            x: n.x - 5,
            y: n.y - 5,
            w: V.taskW + 10,
            h: V.nodeH + 8
          });
        }
        if (hasMark(s.flashNext, n.uid)) {
          overlays.push({
            id: `flash:next:${n.uid}`,
            kind: 'circleFlash',
            x: n.x + V.taskW + 3 + V.ptrCellW / 2,
            y: n.y + V.nodeH / 2,
            r: 30
          });
        }
        if (hasMark(s.crossNodes, n.uid)) {
          overlays.push({
            id: `cross:node:${n.uid}`,
            kind: 'cross',
            x: n.x,
            y: n.y,
            w: V.nodeW,
            h: V.nodeH
          });
        }
      }

      for (const p of s.ptrs || []) {
        if (hasMark(s.flashPtrs, p.label)) {
          overlays.push({
            id: `flash:ptr:${p.label}`,
            kind: 'circleFlash',
            x: p.x + V.ptrBoxW / 2,
            y: p.y + V.ptrBoxH / 2,
            r: 30
          });
        }
        if (hasMark(s.crossPtrs, p.label)) {
          overlays.push({
            id: `cross:ptr:${p.label}`,
            kind: 'cross',
            x: p.x,
            y: p.y,
            w: V.ptrBoxW,
            h: V.ptrBoxH
          });
        }
      }

      for (const sc of s.scalars || []) {
        const w = sc.width ?? 58;
        const h = sc.height ?? 58;
        if (hasMark(s.flashScalars, sc.label)) {
          overlays.push({
            id: `flash:scalar:${sc.label}`,
            kind: 'boxFlash',
            x: sc.x - 5,
            y: sc.y - 5,
            w: w + 10,
            h: h + 10
          });
        }
        if (hasMark(s.crossScalars, sc.label)) {
          overlays.push({
            id: `cross:scalar:${sc.label}`,
            kind: 'cross',
            x: sc.x,
            y: sc.y,
            w,
            h
          });
        }
      }

      if (s.copy && s.crossCopy) {
        overlays.push({
          id: 'cross:copy',
          kind: 'cross',
          x: s.copy.x,
          y: s.copy.y,
          w: V.ptrBoxW,
          h: V.ptrBoxH
        });
      }

      return {
        records,
        pointers,
        connectors,
        dots,
        overlays,
        drawOrder,
        animated: hasActiveFlash(s),
        bounds: (b ? snapB.resolved.bounds : snapA.resolved.bounds) || domain.TaskSchedulerLayout.getBounds(null)
      };
    }
  };

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = TaskSchedulerSceneCompiler;
  domain.TaskSchedulerSceneCompiler = TaskSchedulerSceneCompiler;
})(globalThis);
