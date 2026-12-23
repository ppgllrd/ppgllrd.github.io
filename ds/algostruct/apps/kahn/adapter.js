(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.kahn = domains.kahn || {});
  const gt = AlgoStruct.families.graphTraversal;
  const getFonts = () => core.VISUAL_STANDARD.fonts;
  const quadPoint = gt.quadPoint;

  function computeContainerMetrics(box, count) {
    const topY = box.y + 30;
    const bottomY = box.y + box.h - 32;
    const availH = Math.max(40, bottomY - topY);
    const gap = count > 10 ? 3 : 5;
    const rowH = count > 0
      ? Math.max(16, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
      : 28;
    return { topY, bottomY, rowH, gap };
  }

  function renderContainerZone(out, box, slotBox, scene, theme, anim) {
    const isPq = scene.containerMode === 'pq';
    gt.renderZoneFrame(out.overlays, box, isPq ? 'Priority Queue' : 'Queue', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);
    const easeOut = gt.easeOutCubic(t);

    const items = scene.container || [];
    const prevItems = prev?.container || [];
    const prevIndexByVal = new Map();
    prevItems.forEach((v, idx) => prevIndexByVal.set(v, idx));

    const padX = 16;
    const cx = box.x + box.w / 2;
    const cellW = Math.min(130, box.w - padX * 2);
    const cellX = cx - cellW / 2;

    const nextM = computeContainerMetrics(box, items.length);
    const prevM = computeContainerMetrics(box, prevItems.length);
    const railLeft = cellX - 6;
    const railRight = cellX + cellW + 6;
    const railTop = nextM.topY - 4;
    const railBottom = nextM.bottomY + 4;

    out.connectors.push({
      route: 'line',
      x1: railLeft,
      y1: railTop,
      x2: railLeft,
      y2: railBottom,
      color: theme.PTR_BLUE,
      lineWidth: 3.2,
      roundCap: true
    });
    out.connectors.push({
      route: 'line',
      x1: railRight,
      y1: railTop,
      x2: railRight,
      y2: railBottom,
      color: theme.PTR_BLUE,
      lineWidth: 3.2,
      roundCap: true
    });

    out.overlays.push({
      kind: 'textLabel',
      x: cx,
      y: railTop - 10,
      text: isPq ? `min ↑ (${items.length})` : `front ↑ (${items.length})`,
      align: 'center',
      baseline: 'middle',
      font: `600 10.5px ${getFonts().valueFamily}`,
      color: theme.PTR_BLUE,
      alpha: 0.9
    });
    out.overlays.push({
      kind: 'textLabel',
      x: cx,
      y: railBottom + 11,
      text: isPq ? 'enqueue (A..Z) ↑' : 'rear ↑',
      align: 'center',
      baseline: 'middle',
      font: `600 10.5px ${getFonts().valueFamily}`,
      color: theme.PTR_BLUE,
      alpha: 0.9
    });

    const n = items.length;
    const fontSize = Math.max(12, Math.min(16.5, Math.round(nextM.rowH * 0.62)));
    const enqueuedSet = new Set(scene.enqueuedSet || (scene.enqueuedVertex ? [scene.enqueuedVertex] : []));

    if (n === 0 && !(isMorph && scene.containerAction === 'dequeue')) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: (railTop + railBottom) / 2,
        text: '(empty)',
        align: 'center',
        baseline: 'middle',
        font: `italic 12.5px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: isMorph && prevItems.length > 0 ? ease * 0.7 : 0.7
      });
    } else {
      for (let i = 0; i < n; i++) {
        const v = items[i];
        const targetCy = nextM.topY + (i + 0.5) * nextM.rowH + i * nextM.gap;
        const isFront = i === 0;
        const isNew = scene.containerAction === 'enqueue' && enqueuedSet.has(v);

        let cy = targetCy;
        let alpha = 1;

        if (isMorph && isNew) {
          const riseStartY = Math.max(box.y + box.h + 56, targetCy + 140);
          cy = gt.lerp(riseStartY, targetCy, easeOut);
          alpha = gt.clamp01(t * 2.5);
        } else if (isMorph && prevIndexByVal.has(v)) {
          const pIdx = prevIndexByVal.get(v);
          const startCy = prevM.topY + (pIdx + 0.5) * prevM.rowH + pIdx * prevM.gap;
          cy = gt.lerp(startCy, targetCy, ease);
        }

        const cellFill = isNew
          ? theme.EMPTY_FILL
          : isFront
            ? theme.DIST_BADGE_BG
            : theme.INACTIVE_FILL;

        out.overlays.push({
          kind: 'fillRect',
          x: cellX,
          y: cy - nextM.rowH / 2,
          w: cellW,
          h: nextM.rowH,
          radius: 6,
          fill: cellFill,
          stroke: null,
          lineWidth: 0,
          alpha
        });

        out.overlays.push({
          kind: 'textLabel',
          x: cx,
          y: cy + 0.5,
          text: v,
          align: 'center',
          baseline: 'middle',
          font: `700 ${fontSize}px ${getFonts().valueFamily}`,
          color: isNew ? theme.EMPTY_TEXT : (isFront ? theme.HANDLE_ARROW : theme.VAL_TEXT),
          alpha
        });
      }
    }

    const rearItemBottomY = n > 0
      ? nextM.topY + n * nextM.rowH + (n - 1) * nextM.gap
      : nextM.topY + 6;

    if (scene.containerAction === 'enqueue') {
      const targetTipY = Math.min(railBottom + 4, rearItemBottomY + 6);
      const riseStartTipY = Math.max(box.y + box.h + 40, targetTipY + 95);
      const tipY = isMorph ? gt.lerp(riseStartTipY, targetTipY, easeOut) : targetTipY;
      out.connectors.push({
        x1: cx,
        y1: tipY + 22,
        x2: cx,
        y2: tipY,
        color: theme.HANDLE_ARROW,
        lineWidth: 3.2,
        head: 10,
        showHead: true,
        alpha: isMorph ? gt.clamp01(t * 2.2) : 1
      });
    }

    if (scene.containerAction === 'dequeue' && scene.currentVertex && slotBox) {
      const startY = prevItems.length > 0 ? prevM.topY + 0.5 * prevM.rowH : nextM.topY + 10;
      const sx = cx;
      const sy = Math.max(box.y + 18, startY - 4);
      const ex = slotBox.x + 8;
      const ey = slotBox.y + slotBox.h / 2;
      const cpX = (sx + ex) / 2;
      const cpY = Math.min(sy, ey) - 34;

      out.topConnectors.push({
        route: 'quadArc',
        x1: sx,
        y1: sy,
        cpX,
        cpY,
        x2: ex,
        y2: ey,
        color: theme.HANDLE_ARROW,
        lineWidth: 3,
        head: 10,
        showHead: true,
        roundCap: true,
        alpha: isMorph ? ease : 1
      });

      if (isMorph) {
        const destX = slotBox.x + slotBox.w / 2;
        const destY = slotBox.y + slotBox.h / 2;
        const fx = quadPoint(cx, (cx + destX) / 2, destX, ease);
        const fy = quadPoint(startY, Math.min(startY, destY) - 42, destY, ease);
        const fw = gt.lerp(cellW, 68, ease);
        const fh = gt.lerp(prevM.rowH, 42, ease);

        out.overlays.push({
          kind: 'fillRect',
          x: fx - fw / 2,
          y: fy - fh / 2,
          w: fw,
          h: fh,
          radius: 8,
          fill: ease < 0.5 ? theme.DIST_BADGE_BG : theme.WARM_CELL_BG,
          stroke: null,
          lineWidth: 0,
          alpha: 0.96
        });
        out.overlays.push({
          kind: 'textLabel',
          x: fx,
          y: fy + 0.5,
          text: scene.currentVertex,
          align: 'center',
          baseline: 'middle',
          font: `700 ${Math.round(gt.lerp(fontSize, 20, ease))}px ${getFonts().valueFamily}`,
          color: theme.VAL_TEXT,
          alpha: 0.98
        });
      }
    }
  }

  function renderCurrentSlot(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Current (u)', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const cur = scene.currentVertex;
    const prevCur = prev?.currentVertex;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;

    if (!cur) {
      if (isMorph && prevCur) {
        out.overlays.push({
          kind: 'textLabel',
          x: cx,
          y: cy,
          text: prevCur,
          align: 'center',
          baseline: 'middle',
          font: `700 20px ${getFonts().valueFamily}`,
          color: theme.VAL_TEXT,
          alpha: 1 - ease
        });
      }
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cy,
        text: '—',
        align: 'center',
        baseline: 'middle',
        font: `600 18px ${getFonts().codeFamily}`,
        color: theme.TEXT_MUTED,
        alpha: isMorph && prevCur ? ease * 0.6 : 0.6
      });
      return;
    }

    const isPopFlight = isMorph && scene.containerAction === 'dequeue' && anim?.suppressDuringPop;
    if (isPopFlight) return;

    const r = 24;
    out.overlays.push({
      kind: 'fillRect',
      x: cx - 34,
      y: cy - 22,
      w: 68,
      h: 44,
      radius: 10,
      fill: theme.WARM_CELL_BG,
      stroke: null,
      lineWidth: 0,
      alpha: 0.96
    });
    out.overlays.push({
      kind: 'textLabel',
      x: cx,
      y: cy + 1,
      text: cur,
      align: 'center',
      baseline: 'middle',
      font: `700 ${Math.round(r * 0.9)}px ${getFonts().valueFamily}`,
      color: theme.VAL_TEXT
    });

    if (scene.activeEdge) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cy + 38,
        text: `${scene.activeEdge[0]} → ${scene.activeEdge[1]}`,
        align: 'center',
        baseline: 'middle',
        font: `700 13px ${getFonts().codeFamily}`,
        color: theme.PATH_EDGE
      });
    } else if (scene.justEmitted === cur) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cy + 38,
        text: 'emitted ✓',
        align: 'center',
        baseline: 'middle',
        font: `700 11.5px ${getFonts().valueFamily}`,
        color: theme.POSITIVE_LABEL
      });
    }
  }

  function edgeKey(u, v) {
    return `${u}->${v}`;
  }

  function renderDirectedGraphZone(out, box, scene, theme, anim) {
    const graph = scene.graph || { name: 'Graph', nodes: [], edges: [] };
    gt.renderZoneFrame(out.overlays, box, `Graph G · ${graph.name}`, theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const nodes = graph.nodes || [];
    const edges = graph.edges || [];
    if (nodes.length === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: '(empty directed graph)',
        align: 'center',
        baseline: 'middle',
        font: `italic 14px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.78
      });
      return;
    }

    const n = nodes.length;
    const radius = n >= 8 ? 21 : 23;
    const padX = radius + 34;
    const padTop = radius + 28;
    const padBottom = radius + 22;
    const innerW = Math.max(60, box.w - padX * 2);
    const innerH = Math.max(60, box.h - padTop - padBottom);

    const pos = Object.create(null);
    for (const node of nodes) {
      pos[node.id] = {
        x: box.x + padX + node.x * innerW,
        y: box.y + padTop + node.y * innerH
      };
    }

    const consumedSet = new Set((scene.consumedEdges || []).map(([u, v]) => edgeKey(u, v)));
    const prevConsumedSet = new Set((prev?.consumedEdges || []).map(([u, v]) => edgeKey(u, v)));
    const blockedEdgeSet = new Set((scene.blockedEdges || []).map(([u, v]) => edgeKey(u, v)));
    const blockedVertexSet = new Set(scene.blockedVertices || []);
    const emittedSet = new Set(scene.emittedSet || []);
    const containerSet = new Set(scene.container || []);
    const inDeg = scene.inDegree || {};
    const orderIdxMap = Object.create(null);
    (scene.order || []).forEach((v, idx) => { orderIdxMap[v] = idx + 1; });

    const activeEdgeKey = scene.activeEdge ? edgeKey(scene.activeEdge[0], scene.activeEdge[1]) : null;
    const hasOpposite = (u, v) => edges.some(([a, b]) => a === v && b === u);

    // 1. Directed edges with clean arrowheads
    for (const [u, v] of edges) {
      const pu = pos[u];
      const pv = pos[v];
      if (!pu || !pv) continue;

      const ek = edgeKey(u, v);
      const isCurved = hasOpposite(u, v);
      const dx = pv.x - pu.x;
      const dy = pv.y - pu.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const curveOff = isCurved ? 22 : 0;
      const cpx = (pu.x + pv.x) / 2 + nx * curveOff;
      const cpy = (pu.y + pv.y) / 2 + ny * curveOff;

      const endDx = pv.x - cpx;
      const endDy = pv.y - cpy;
      const endDist = Math.hypot(endDx, endDy) || 1;
      const stopMargin = radius + 2;
      const tx = pv.x - (endDx / endDist) * stopMargin;
      const ty = pv.y - (endDy / endDist) * stopMargin;

      const isActive = activeEdgeKey === ek;
      const isConsumed = consumedSet.has(ek);
      const wasConsumed = prevConsumedSet.has(ek);
      const isBlocked = scene.verdict === false && blockedEdgeSet.has(ek);

      let color = theme.PTR_BLUE;
      let lineWidth = 2.8;
      let dashed = false;
      let head = 11.5;
      let alpha = 0.92;

      if (isActive) {
        color = theme.PATH_EDGE;
        lineWidth = 4.8;
        head = 13.5;
        alpha = 1;
      } else if (isBlocked) {
        color = theme.DELETE;
        lineWidth = 4.0;
        head = 12.5;
        alpha = 1;
      } else if (isConsumed) {
        color = theme.INACTIVE_STROKE;
        lineWidth = 2.0;
        dashed = true;
        head = 9.5;
        alpha = isMorph && !wasConsumed ? gt.lerp(0.92, 0.42, ease) : 0.42;
      }

      const spec = isCurved
        ? {
            route: 'quadArc',
            x1: pu.x,
            y1: pu.y,
            cpX: cpx,
            cpY: cpy,
            x2: tx,
            y2: ty,
            color,
            lineWidth,
            head,
            showHead: true,
            roundCap: !dashed,
            dashed,
            alpha
          }
        : {
            route: 'line',
            x1: pu.x,
            y1: pu.y,
            x2: tx,
            y2: ty,
            color,
            lineWidth,
            head,
            showHead: true,
            roundCap: !dashed,
            dashed,
            alpha
          };

      out.backConnectors.push(spec);
    }

    // 2. Borderless vertex circles + borderless high-contrast badges
    const fontSize = radius <= 21 ? 18 : 20;
    const enqSet = new Set(scene.enqueuedSet || (scene.enqueuedVertex ? [scene.enqueuedVertex] : []));
    const decFlash = scene.decrementFlash || null;

    for (const node of nodes) {
      const id = node.id;
      const p = pos[id];
      const deg = inDeg[id] ?? 0;
      const isBlocked = scene.verdict === false && blockedVertexSet.has(id);
      const isEmitted = emittedSet.has(id);
      const isInQueue = containerSet.has(id);
      const isCurrent = scene.currentVertex === id;
      const isActiveTarget = scene.activeEdge && scene.activeEdge[1] === id;
      const isJustEnq = scene.containerAction === 'enqueue' && enqSet.has(id);

      let fill = theme.NODE_PTR_BG;
      let textColor = theme.VAL_TEXT;
      let ringColor = null;

      if (isBlocked) {
        fill = theme.MISS_CELL_BG;
        textColor = theme.TEXT_ON_SOLID;
      } else if (isEmitted) {
        fill = theme.GRAPH_VISITED_BG;
      } else if (isInQueue || (deg === 0 && scene.hasRun)) {
        fill = theme.NODE_VAL_BG;
      }

      if (!isBlocked) {
        if (isCurrent) ringColor = theme.RING_FOCUS;
        else if (isActiveTarget) ringColor = theme.PATH_EDGE;
        else if (isJustEnq) ringColor = theme.FOUND;
      }

      const popScale =
        isMorph && (isJustEnq || (decFlash && decFlash.vertex === id) || scene.justEmitted === id)
          ? 1 + 0.14 * Math.sin(t * Math.PI)
          : 1;

      out.records.push({
        id: `kahn-node-${id}`,
        shape: 'circle',
        x: p.x,
        y: p.y,
        r: radius,
        scale: popScale,
        fill,
        stroke: theme.TRANSPARENT,
        lineWidth: 0,
        ringColor,
        text: id,
        textColor,
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        interactive: false
      });

      // Borderless badge on upper-right of vertex: topological rank "#k" when emitted, else "in:k"
      const bx = p.x + radius * 0.88;
      const by = p.y - radius * 0.82;
      const rank = orderIdxMap[id];
      const badgeText = isEmitted && rank ? `#${rank}` : `in:${deg}`;
      const badgeW = Math.max(32, badgeText.length * 7.4 + 10);
      const badgeH = 19;

      let badgeFill = theme.DIST_BADGE_BG;
      let badgeTextColor = theme.DIST_BADGE_TEXT;

      if (isBlocked) {
        // High-contrast light/warm pill so badge stays crisp against red blocked nodes
        badgeFill = theme.EMPTY_FILL;
        badgeTextColor = theme.IS_DARK ? theme.EMPTY_TEXT : theme.DELETE;
      } else if (isEmitted && rank) {
        badgeFill = theme.SLOT_TAG_BG;
        badgeTextColor = theme.TEXT_ON_SOLID;
      } else if (decFlash && decFlash.vertex === id) {
        badgeFill = decFlash.zeroHit ? theme.FOUND : theme.WARM_CELL_BG;
        badgeTextColor = decFlash.zeroHit ? theme.FOUND_TEXT : theme.TEXT_DARK;
      } else if (deg === 0) {
        badgeFill = theme.FOUND;
        badgeTextColor = theme.FOUND_TEXT;
      }

      out.overlays.push({
        kind: 'fillRect',
        x: bx - badgeW / 2,
        y: by - badgeH / 2,
        w: badgeW,
        h: badgeH,
        radius: 6,
        fill: badgeFill,
        stroke: null,
        lineWidth: 0,
        alpha: 0.96
      });
      out.overlays.push({
        kind: 'textLabel',
        x: bx,
        y: by + 0.5,
        text: badgeText,
        align: 'center',
        baseline: 'middle',
        font: `700 10.5px ${getFonts().codeFamily}`,
        color: badgeTextColor
      });
    }
  }

  function renderInDegreeDictZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'inDegree (V → int)', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const keys = scene.dictOrder || [];
    if (keys.length === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: '(empty)',
        align: 'center',
        baseline: 'middle',
        font: `italic 13px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.7
      });
      return;
    }

    const topY = box.y + 22;
    const availH = Math.max(60, box.h - 34);
    const n = keys.length;
    const gap = n > 10 ? 4 : 7;
    const rowH = Math.max(22, Math.min(38, Math.floor((availH - gap * Math.max(0, n - 1)) / n)));
    const rowX = box.x + 12;
    const rowW = box.w - 24;
    const fontSize = Math.max(12, Math.min(16, Math.round(rowH * 0.48)));

    const inDeg = scene.inDegree || {};
    const emittedSet = new Set(scene.emittedSet || []);
    const blockedSet = new Set(scene.blockedVertices || []);
    const decFlash = scene.decrementFlash || null;
    const enqSet = new Set(scene.enqueuedSet || (scene.enqueuedVertex ? [scene.enqueuedVertex] : []));

    for (let i = 0; i < n; i++) {
      const k = keys[i];
      const deg = inDeg[k] ?? 0;
      const cy = topY + (i + 0.5) * rowH + i * gap;
      const isEmitted = emittedSet.has(k);
      const isBlocked = scene.verdict === false && blockedSet.has(k);
      const isDec = decFlash && decFlash.vertex === k;
      const isZeroReady = deg === 0 && !isEmitted && !isBlocked;

      let rowFill = theme.INACTIVE_FILL;
      let rowAlpha = 0.88;

      if (isBlocked) {
        rowFill = theme.EMPTY_FILL;
        rowAlpha = 1;
      } else if (isDec) {
        rowFill = decFlash.zeroHit ? theme.NODE_VAL_BG : theme.WARM_CELL_BG;
        rowAlpha = 1;
      } else if (isEmitted) {
        rowFill = theme.INACTIVE_FILL;
        rowAlpha = 0.48;
      } else if (isZeroReady && (enqSet.has(k) || scene.hasRun)) {
        rowFill = theme.NODE_VAL_BG;
        rowAlpha = 1;
      }

      out.overlays.push({
        kind: 'fillRect',
        x: rowX,
        y: cy - rowH / 2,
        w: rowW,
        h: rowH,
        radius: 6,
        fill: rowFill,
        stroke: null,
        lineWidth: 0,
        alpha: rowAlpha
      });

      const segs = [
        { text: k, color: isBlocked ? (theme.IS_DARK ? theme.EMPTY_TEXT : theme.DELETE) : theme.VAL_TEXT, weight: '700' },
        { kind: 'arrow', color: theme.PTR_BLUE },
        { text: String(deg), color: isBlocked ? (theme.IS_DARK ? theme.EMPTY_TEXT : theme.DELETE) : theme.TEXT_DARK, weight: '700' }
      ];
      gt.drawMonoSegments(out, rowX + 14, cy + 0.5, fontSize, segs, rowAlpha);

      let statusText = '';
      let statusColor = theme.TEXT_MUTED;
      if (isBlocked) {
        statusText = 'blocked';
        statusColor = theme.IS_DARK ? theme.EMPTY_TEXT : theme.DELETE;
      } else if (isDec) {
        statusText = decFlash.zeroHit
          ? `${decFlash.from}→0 ✓`
          : `${decFlash.from}→${decFlash.to}`;
        statusColor = decFlash.zeroHit ? theme.POSITIVE_LABEL : theme.EMPTY_TEXT;
      } else if (isEmitted) {
        statusText = 'placed';
        statusColor = theme.POSITIVE_LABEL;
      } else if (deg === 0) {
        statusText = 'ready';
        statusColor = theme.POSITIVE_LABEL;
      }

      if (statusText) {
        out.overlays.push({
          kind: 'textLabel',
          x: rowX + rowW - 12,
          y: cy + 0.5,
          text: statusText,
          align: 'right',
          baseline: 'middle',
          font: `700 ${Math.max(10.5, fontSize - 2)}px ${getFonts().codeFamily}`,
          color: statusColor,
          alpha: isDec && isMorph ? gt.clamp01(0.5 + ease * 0.5) : rowAlpha
        });
      }
    }
  }

  function renderLinearizedDagZone(out, box, scene, theme, anim) {
    const verts = scene.dictOrder || [];
    const total = verts.length;
    const order = scene.order || [];
    const placed = order.length;

    gt.renderZoneFrame(out.overlays, box, 'Linearized DAG (Left → Right)', theme, { labelPos: 'top' });

    let counterText = `${placed} / ${total} placed`;
    let counterColor = theme.TEXT_MUTED;
    if (scene.verdict === true && scene.hasRun) {
      counterText = `${placed} / ${total} · Valid DAG ✓`;
      counterColor = theme.POSITIVE_LABEL;
    } else if (scene.verdict === false && scene.hasRun) {
      counterText = `${placed} / ${total} · Cycle Detected!`;
      counterColor = theme.DELETE;
    }
    out.overlays.push({
      kind: 'textLabel',
      x: box.x + box.w - 8,
      y: box.y - 8,
      text: counterText,
      align: 'right',
      baseline: 'alphabetic',
      font: `700 12px ${getFonts().valueFamily}`,
      color: counterColor
    });

    if (total === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: scene.verdict === true ? '[] (empty DAG)' : '[]',
        align: 'center',
        baseline: 'middle',
        font: `italic 13px ${getFonts().codeFamily}`,
        color: theme.TEXT_MUTED
      });
      return;
    }

    if (placed === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: scene.verdict === false && scene.hasRun
          ? '0 vertices emitted (halted on initial cycle)'
          : 'Run Kahn to emit vertices left-to-right',
        align: 'center',
        baseline: 'middle',
        font: `italic 12.5px ${getFonts().valueFamily}`,
        color: scene.verdict === false && scene.hasRun ? theme.DELETE : theme.TEXT_MUTED,
        alpha: 0.8
      });
      return;
    }

    const slotCount = Math.max(placed, total);
    const padX = 40;
    const innerW = Math.max(60, box.w - padX * 2);
    const stepX = slotCount > 1 ? innerW / (slotCount - 1) : 0;
    const startX = slotCount > 1 ? box.x + padX : box.x + box.w / 2;
    const cy = box.y + box.h * 0.54;
    const nodeR = slotCount >= 8 ? 15 : 17;

    const linPos = Object.create(null);
    const indexOf = Object.create(null);
    order.forEach((v, idx) => {
      linPos[v] = { x: startX + idx * stepX, y: cy };
      indexOf[v] = idx;
    });

    const graph = scene.graph || { edges: [] };
    for (const [u, v] of graph.edges || []) {
      const pu = linPos[u];
      const pv = linPos[v];
      if (!pu || !pv) continue;
      const iu = indexOf[u];
      const iv = indexOf[v];
      const span = Math.abs(iv - iu);
      const isForward = iu < iv;
      const archDir = (iu + iv) % 2 === 0 ? -1 : 1;
      const archH = Math.min(48, 16 + span * 8);
      const cpx = (pu.x + pv.x) / 2;
      const cpy = cy + archDir * archH;

      const endDx = pv.x - cpx;
      const endDy = pv.y - cpy;
      const endDist = Math.hypot(endDx, endDy) || 1;
      const tx = pv.x - (endDx / endDist) * (nodeR + 2);
      const ty = pv.y - (endDy / endDist) * (nodeR + 2);

      out.backConnectors.push({
        route: 'quadArc',
        x1: pu.x,
        y1: pu.y,
        cpX: cpx,
        cpY: cpy,
        x2: tx,
        y2: ty,
        color: isForward ? theme.PTR_BLUE : theme.DELETE,
        lineWidth: 2.2,
        head: 8.5,
        showHead: true,
        roundCap: true,
        alpha: 0.85
      });
    }

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    for (let idx = 0; idx < order.length; idx++) {
      const v = order[idx];
      const p = linPos[v];
      const isNew = v === scene.justEmitted;
      out.records.push({
        id: `kahn-lin-${v}`,
        shape: 'circle',
        x: p.x,
        y: p.y,
        r: nodeR,
        scale: isNew && isMorph ? 0.7 + 0.3 * ease : 1,
        alpha: isNew && isMorph ? ease : 1,
        fill: theme.GRAPH_VISITED_BG,
        stroke: theme.TRANSPARENT,
        lineWidth: 0,
        ringColor: scene.currentVertex === v ? theme.RING_FOCUS : null,
        text: v,
        textColor: theme.VAL_TEXT,
        font: `700 ${Math.round(nodeR * 0.9)}px ${getFonts().valueFamily}`,
        interactive: false
      });

      out.overlays.push({
        kind: 'textLabel',
        x: p.x,
        y: cy + nodeR + 13,
        text: `#${idx + 1}`,
        align: 'center',
        baseline: 'middle',
        font: `600 10.5px ${getFonts().codeFamily}`,
        color: theme.TEXT_MUTED,
        alpha: isNew && isMorph ? ease : 0.9
      });
    }
  }

  domain.KahnSceneCompiler = gt.createGraphTraversalCompiler(
    domain.KahnLayout,
    (prevScene, scene, t, viewOpts, theme) => {
      const out = gt.createEmptyFrame(domain.KahnLayout.FIXED_BOUNDS);
      if (!scene) return out;
      const zones = domain.KahnLayout.getZones(viewOpts, scene);
      const anim = {
        prevScene,
        t,
        suppressDuringPop: Boolean(scene.containerAction === 'dequeue')
      };

      if (zones.pseudocode && domain.getKahnPseudocode) {
        const lines = domain.getKahnPseudocode(scene.containerMode);
        gt.renderPseudocodePanel(out, zones.pseudocode, lines, scene, theme, 'Pseudocode', anim);
      }

      renderContainerZone(out, zones.container, zones.current, scene, theme, anim);
      renderCurrentSlot(out, zones.current, scene, theme, anim);
      renderDirectedGraphZone(out, zones.graph, scene, theme, anim);
      renderLinearizedDagZone(out, zones.linearized, scene, theme, anim);
      renderInDegreeDictZone(out, zones.dict, scene, theme, anim);

      return out;
    }
  );
})(globalThis);
