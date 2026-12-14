(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.findcycle = domains.findcycle || {});
  const gt = AlgoStruct.families.graphTraversal;
  const getFonts = () => core.VISUAL_STANDARD.fonts;
  const quadPoint = gt.quadPoint;

  function drawEdgeCell(out, cx, cy, w, h, item, cellFill, theme, fontSize, alpha = 1, isClosing = false) {
    const x = cx - w / 2;
    const y = cy - h / 2;
    out.overlays.push({
      kind: 'fillRect',
      x,
      y,
      w,
      h,
      radius: 6,
      fill: cellFill,
      stroke: null,
      lineWidth: 0,
      alpha
    });
    gt.drawEdgePair(out, cx, cy + 0.5, item.from, item.to, fontSize, theme, {
      vertexColor: isClosing ? theme.DELETE : theme.VAL_TEXT,
      weight: '700',
      alpha,
      maxWidth: Math.max(44, w - 12)
    });
  }

  function computeStackMetrics(box, count) {
    const baseY = box.y + box.h - 14;
    const topReserve = 30;
    const availH = Math.max(40, baseY - (box.y + topReserve));
    const gap = count > 10 ? 3 : 5;
    const rowH = count > 0
      ? Math.max(18, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
      : 28;
    return { baseY, rowH, gap };
  }

  function computeQueueMetrics(box, count) {
    const topY = box.y + 26;
    const bottomY = box.y + box.h - 28;
    const availH = Math.max(40, bottomY - topY);
    const gap = count > 10 ? 2 : 4;
    const rowH = count > 0
      ? Math.max(16, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
      : 28;
    return { topY, bottomY, rowH, gap };
  }

  function renderStackContainer(out, box, slotBox, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Stack', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);
    const easeOut = gt.easeOutCubic(t);

    const items = scene.container || [];
    const prevItems = prev?.container || [];
    const padX = 16;
    const cx = box.x + box.w / 2;
    const cellW = Math.min(138, box.w - padX * 2);

    const nextM = computeStackMetrics(box, items.length);
    const prevM = computeStackMetrics(box, prevItems.length);
    const baseY = nextM.baseY;

    out.connectors.push({
      route: 'line',
      x1: box.x + padX - 4,
      y1: baseY + 3,
      x2: box.x + box.w - padX + 4,
      y2: baseY + 3,
      color: theme.PTR_BLUE,
      lineWidth: 3.5,
      roundCap: true
    });

    const n = items.length;
    const fontSize = Math.max(11.5, Math.min(16, Math.round(nextM.rowH * 0.58)));
    const pushedCount = scene.containerAction === 'push' ? (scene.pushedCount || 0) : 0;

    if (n === 0 && !(isMorph && scene.containerAction === 'pop')) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: baseY - 18,
        text: '(empty)',
        align: 'center',
        baseline: 'middle',
        font: `italic 12.5px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: isMorph && prevItems.length > 0 ? ease * 0.7 : 0.7
      });
    } else {
      for (let i = 0; i < n; i++) {
        const item = items[i];
        const targetCy = baseY - (i + 0.5) * nextM.rowH - i * nextM.gap;
        const isTop = i === n - 1;
        const isJustPushed = pushedCount > 0 && i >= n - pushedCount;

        let cy = targetCy;
        let alpha = 1;
        if (isMorph && isJustPushed) {
          const dropStartY = Math.min(box.y - 80, targetCy - 170);
          cy = gt.lerp(dropStartY, targetCy, easeOut);
          alpha = gt.clamp01(t * 2.4);
        } else if (isMorph && i < prevItems.length) {
          const startCy = prevM.baseY - (i + 0.5) * prevM.rowH - i * prevM.gap;
          cy = gt.lerp(startCy, targetCy, ease);
        }

        const cellFill = isJustPushed
          ? theme.EMPTY_FILL
          : (isTop ? theme.DIST_BADGE_BG : theme.INACTIVE_FILL);

        drawEdgeCell(out, cx, cy, cellW, nextM.rowH, item, cellFill, theme, fontSize, alpha);
      }
    }

    const topItemY = n > 0 ? baseY - n * nextM.rowH - (n - 1) * nextM.gap : baseY - 6;
    if (scene.containerAction === 'push') {
      const targetTipY = Math.max(box.y + 16, topItemY - 4);
      const dropStartTipY = Math.min(box.y - 40, targetTipY - 100);
      const tipY = isMorph ? gt.lerp(dropStartTipY, targetTipY, easeOut) : targetTipY;
      out.connectors.push({
        x1: cx,
        y1: tipY - 22,
        x2: cx,
        y2: tipY,
        color: theme.HANDLE_ARROW,
        lineWidth: 3.2,
        head: 10,
        showHead: true,
        alpha: isMorph ? gt.clamp01(t * 2.2) : 1
      });
    }

    if (scene.containerAction === 'pop' && scene.currentItem && slotBox) {
      const popIdx = Math.max(0, prevItems.length - 1);
      const startY = prevItems.length > 0
        ? prevM.baseY - (popIdx + 0.5) * prevM.rowH - popIdx * prevM.gap
        : Math.max(box.y + 22, topItemY - 4);
      const sx = cx;
      const sy = Math.max(box.y + 16, startY - 6);
      const ex = slotBox.x + 8;
      const ey = slotBox.y + slotBox.h / 2;
      const cpX = (sx + ex) / 2;
      const cpY = Math.min(sy, ey) - 36;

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
        const fw = gt.lerp(cellW, Math.min(120, slotBox.w - 14), ease);
        const fh = gt.lerp(prevM.rowH, 34, ease);
        drawEdgeCell(
          out,
          fx,
          fy,
          fw,
          fh,
          scene.currentItem,
          ease < 0.5 ? theme.DIST_BADGE_BG : theme.WARM_CELL_BG,
          theme,
          Math.round(gt.lerp(fontSize, 15, ease)),
          0.95
        );
      }
    }
  }

  function renderQueueContainer(out, box, slotBox, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Queue', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);
    const easeOut = gt.easeOutCubic(t);

    const items = scene.container || [];
    const prevItems = prev?.container || [];
    const padX = 18;
    const cx = box.x + box.w / 2;
    const cellW = Math.min(138, box.w - padX * 2);
    const cellX = cx - cellW / 2;

    const nextM = computeQueueMetrics(box, items.length);
    const prevM = computeQueueMetrics(box, prevItems.length);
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
      y: railTop - 9,
      text: 'front ↑',
      align: 'center',
      baseline: 'middle',
      font: `600 10.5px ${getFonts().valueFamily}`,
      color: theme.TEXT_MUTED,
      alpha: 0.85
    });
    out.overlays.push({
      kind: 'textLabel',
      x: cx,
      y: railBottom + 11,
      text: 'rear ↑',
      align: 'center',
      baseline: 'middle',
      font: `600 10.5px ${getFonts().valueFamily}`,
      color: theme.TEXT_MUTED,
      alpha: 0.85
    });

    const n = items.length;
    const fontSize = Math.max(11, Math.min(16, Math.round(nextM.rowH * 0.58)));
    const pushedCount = scene.containerAction === 'enqueue' ? (scene.pushedCount || 0) : 0;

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
        const item = items[i];
        const targetCy = nextM.topY + (i + 0.5) * nextM.rowH + i * nextM.gap;
        const isFront = i === 0;
        const isJustEnqueued = pushedCount > 0 && i >= n - pushedCount;

        let cy = targetCy;
        let alpha = 1;
        if (isMorph && isJustEnqueued) {
          const riseStartY = Math.max(box.y + box.h + 55, targetCy + 150);
          cy = gt.lerp(riseStartY, targetCy, easeOut);
          alpha = gt.clamp01(t * 2.4);
        } else if (isMorph && scene.containerAction === 'dequeue') {
          const prevIdx = i + 1;
          if (prevIdx < prevItems.length) {
            const startCy = prevM.topY + (prevIdx + 0.5) * prevM.rowH + prevIdx * prevM.gap;
            cy = gt.lerp(startCy, targetCy, ease);
          }
        } else if (isMorph && i < prevItems.length) {
          const startCy = prevM.topY + (i + 0.5) * prevM.rowH + i * prevM.gap;
          cy = gt.lerp(startCy, targetCy, ease);
        }

        const cellFill = isJustEnqueued
          ? theme.EMPTY_FILL
          : (isFront ? theme.DIST_BADGE_BG : theme.INACTIVE_FILL);

        drawEdgeCell(out, cx, cy, cellW, nextM.rowH, item, cellFill, theme, fontSize, alpha);
      }
    }

    const rearItemBottomY = n > 0
      ? nextM.topY + n * nextM.rowH + (n - 1) * nextM.gap
      : nextM.topY + 6;

    if (scene.containerAction === 'enqueue') {
      const targetTipY = Math.min(railBottom + 4, rearItemBottomY + 6);
      const riseStartTipY = Math.max(box.y + box.h + 45, targetTipY + 95);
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

    if (scene.containerAction === 'dequeue' && scene.currentItem && slotBox) {
      const startY = prevItems.length > 0 ? prevM.topY + 0.5 * prevM.rowH : nextM.topY + 10;
      const sx = cx;
      const sy = Math.max(box.y + 16, startY - 4);
      const ex = slotBox.x + 8;
      const ey = slotBox.y + slotBox.h / 2;
      const cpX = (sx + ex) / 2;
      const cpY = Math.min(sy, ey) - 40;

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
        const fy = quadPoint(startY, Math.min(startY, destY) - 44, destY, ease);
        const fw = gt.lerp(cellW, Math.min(120, slotBox.w - 14), ease);
        const fh = gt.lerp(prevM.rowH, 34, ease);
        drawEdgeCell(
          out,
          fx,
          fy,
          fw,
          fh,
          scene.currentItem,
          ease < 0.5 ? theme.DIST_BADGE_BG : theme.WARM_CELL_BG,
          theme,
          Math.round(gt.lerp(fontSize, 15, ease)),
          0.95
        );
      }
    }
  }

  function renderActiveSlotZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Checking', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2 - 4;
    const cur = scene.currentItem || null;
    const prevItem = prev?.currentItem || null;

    if (!cur) {
      if (isMorph && prevItem) {
        drawEdgeCell(out, cx, cy, box.w - 16, 36, prevItem, theme.INACTIVE_FILL, theme, 15, 1 - ease);
      } else {
        out.overlays.push({
          kind: 'textLabel',
          x: cx,
          y: cy,
          text: '—',
          align: 'center',
          baseline: 'middle',
          font: `600 16px ${getFonts().codeFamily}`,
          color: theme.TEXT_MUTED,
          alpha: 0.55
        });
      }
      return;
    }

    const isPopFlight =
      isMorph &&
      (scene.containerAction === 'pop' || scene.containerAction === 'dequeue') &&
      anim?.suppressDuringPop;
    if (isPopFlight) {
      if (prevItem) {
        drawEdgeCell(out, cx, cy, box.w - 16, 36, prevItem, theme.INACTIVE_FILL, theme, 15, Math.max(0, 1 - t * 2.4));
      }
      return;
    }

    const isClosing = Boolean(scene.alreadyVisited || scene.closingEdge);
    const fill = isClosing ? theme.EMPTY_FILL : theme.WARM_CELL_BG;
    const alpha = isMorph && !prevItem ? ease : 1;

    drawEdgeCell(out, cx, cy, box.w - 16, 38, cur, fill, theme, 15, alpha, isClosing);

    if (isClosing) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cy + 32,
        text: `${cur.to} ∈ parentOf (cycle!)`,
        align: 'center',
        baseline: 'middle',
        maxWidth: box.w - 8,
        font: `700 11.5px ${getFonts().valueFamily}`,
        color: theme.DELETE,
        alpha
      });
    } else {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cy + 32,
        text: `${cur.to} ∉ parentOf`,
        align: 'center',
        baseline: 'middle',
        maxWidth: box.w - 8,
        font: `600 11.5px ${getFonts().codeFamily}`,
        color: theme.TEXT_MUTED,
        alpha
      });
    }
  }

  function renderGraphZone(out, graph, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Graph G', theme, { labelPos: 'top' });

    const nodes = graph?.nodes || [];
    const edges = graph?.edges || [];
    if (nodes.length === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: 'Empty graph (∅): 0 vertices, 0 edges',
        align: 'center',
        baseline: 'middle',
        font: `italic 14px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.85
      });
      return;
    }

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const n = nodes.length;
    const radius = n >= 14 ? 18 : n >= 9 ? 21 : 24;
    const padX = radius + 24;
    const padY = radius + 22;
    const innerW = Math.max(40, box.w - padX * 2);
    const innerH = Math.max(40, box.h - padY * 2);

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const node of nodes) {
      if (node.x < minX) minX = node.x;
      if (node.x > maxX) maxX = node.x;
      if (node.y < minY) minY = node.y;
      if (node.y > maxY) maxY = node.y;
    }
    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const pos = Object.create(null);
    for (const node of nodes) {
      const nx = spanX > 1e-6 ? (node.x - minX) / spanX : 0.5;
      const ny = spanY > 1e-6 ? (node.y - minY) / spanY : 0.5;
      pos[node.id] = {
        x: box.x + padX + nx * innerW,
        y: box.y + padY + ny * innerH
      };
    }

    const unprocSet = new Set(scene.unprocessed || []);
    const prevUnprocSet = new Set(prev?.unprocessed || []);
    const treeSet = new Set((scene.treeEdges || []).map(([u, v]) => gt.edgeKey(u, v)));
    const prevTreeSet = new Set((prev?.treeEdges || []).map(([u, v]) => gt.edgeKey(u, v)));
    const candSet = new Set((scene.candidateEdges || []).map(([u, v]) => gt.edgeKey(u, v)));
    const activeEdgeKey =
      scene.currentItem && scene.currentItem.from !== null
        ? gt.edgeKey(scene.currentItem.from, scene.currentItem.to)
        : null;
    const closingKey = scene.closingEdge ? gt.edgeKey(scene.closingEdge[0], scene.closingEdge[1]) : null;

    const ext = scene.extractTrace || null;
    const prevExt = prev?.extractTrace || null;
    const extComplete = Boolean(ext?.complete);
    const cycleEdgeSet = new Set((scene.cycleEdges || []).map(([u, v]) => gt.edgeKey(u, v)));
    const prevCycleEdgeSet = new Set((prev?.cycleEdges || []).map(([u, v]) => gt.edgeKey(u, v)));
    const traceEdgeSet = new Set((ext?.traceEdges || []).map(([u, v]) => gt.edgeKey(u, v)));
    const prevTraceEdgeSet = new Set((prevExt?.traceEdges || []).map(([u, v]) => gt.edgeKey(u, v)));

    const cycleVertSet = new Set(scene.cycle || []);
    const traceVertSet = new Set(ext?.dictKeys || []);

    const dimOther = extComplete && cycleEdgeSet.size > 0;
    const prevDimOther = Boolean(prevExt?.complete && prevCycleEdgeSet.size > 0);
    const defaultEdgeAlpha = isMorph
      ? gt.lerp(prevDimOther ? 0.25 : 0.78, dimOther ? 0.25 : 0.78, ease)
      : (dimOther ? 0.25 : 0.78);

    // Draw edges
    for (const [u, v] of edges) {
      const p1 = pos[u];
      const p2 = pos[v];
      if (!p1 || !p2) continue;
      const ek = gt.edgeKey(u, v);

      const isCycle = cycleEdgeSet.has(ek);
      const wasCycle = prevCycleEdgeSet.has(ek);
      const isTrace = !extComplete && traceEdgeSet.has(ek);
      const wasTrace = !prevDimOther && prevTraceEdgeSet.has(ek);
      const isClosing = ek === closingKey;
      const isActive = ek === activeEdgeKey;
      const isCand = candSet.has(ek);
      const isTree = treeSet.has(ek);
      const wasTree = prevTreeSet.has(ek);

      let color = theme.PTR_BLUE;
      let lineWidth = n >= 14 ? 2.4 : 2.8;
      let alpha = defaultEdgeAlpha;

      if (isCycle) {
        color = theme.DELETE;
        lineWidth = 5.0;
        alpha = isMorph && !wasCycle ? gt.clamp01(t * 1.8) : 1;
      } else if (isClosing) {
        color = theme.DELETE;
        lineWidth = 4.6;
        alpha = 1;
      } else if (isTrace) {
        color = theme.PTR_BLUE;
        lineWidth = 4.6;
        alpha = isMorph && !wasTrace ? gt.clamp01(t * 1.8) : 1;
      } else if (isActive && !isTree) {
        color = theme.HANDLE_ARROW;
        lineWidth = 4.2;
        alpha = 1;
      } else if (isCand && !isTree) {
        color = theme.PATH_EDGE;
        lineWidth = 3.8;
        alpha = 0.95;
      } else if (isTree) {
        color = theme.POSITIVE_LABEL;
        lineWidth = 3.6;
        alpha = dimOther ? 0.28 : (isMorph && !wasTree ? gt.clamp01(t * 1.8) : 0.95);
      }

      if ((isCycle || isClosing) && !dimOther) {
        out.backConnectors.push({
          route: 'line',
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          color: theme.CHILD,
          lineWidth: 8.5,
          roundCap: true,
          alpha: 0.42
        });
      } else if (isCycle && dimOther) {
        out.backConnectors.push({
          route: 'line',
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          color: theme.CHILD,
          lineWidth: 9.0,
          roundCap: true,
          alpha: 0.45
        });
      }

      out.backConnectors.push({
        route: 'line',
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        color,
        lineWidth,
        roundCap: true,
        alpha
      });
    }

    // Draw vertices
    const fontSize = n >= 14 ? 16 : 20;
    for (const node of nodes) {
      const p = pos[node.id];
      const isUnproc = unprocSet.has(node.id);
      const wasUnproc = prevUnprocSet.has(node.id);
      const newlyVisited = isMorph && !isUnproc && wasUnproc;
      const inCurrentTree = Object.prototype.hasOwnProperty.call(scene.parentOf || {}, node.id);
      const onCycle = cycleVertSet.has(node.id);
      const onTrace = traceVertSet.has(node.id);
      const isLca = ext?.lca === node.id;
      const isCurrent = scene.currentVertex === node.id;
      const isSeed = scene.currentSeed === node.id;

      let fill = isUnproc ? theme.NODE_VAL_BG : theme.GRAPH_VISITED_BG;
      if (!isUnproc && !inCurrentTree && !onCycle) {
        fill = theme.INACTIVE_FILL;
      }
      if (extComplete && onCycle) {
        fill = theme.EMPTY_FILL;
      } else if (!extComplete && onTrace) {
        fill = theme.HANDLE_BG;
      }

      let ringColor = null;
      if (extComplete && onCycle) ringColor = theme.DELETE;
      else if (!extComplete && isLca) ringColor = theme.PTR_BLUE;
      else if (scene.closingEdge && (scene.closingEdge[0] === node.id || scene.closingEdge[1] === node.id)) {
        ringColor = theme.DELETE;
      } else if (isCurrent && scene.flashVertex !== node.id) {
        ringColor = theme.RING_FOCUS;
      } 

      const nodeAlpha = dimOther && !onCycle ? 0.45 : (newlyVisited ? ease : 1);
      const popScale = newlyVisited ? 1 + 0.16 * Math.sin(ease * Math.PI) : 1;

      if (newlyVisited) {
        out.records.push({
          id: `graph-node-base-${node.id}`,
          shape: 'circle',
          x: p.x,
          y: p.y,
          r: radius,
          scale: popScale,
          fill: theme.NODE_VAL_BG,
          stroke: theme.TRANSPARENT,
          text: '',
          interactive: false
        });
      }

      out.records.push({
        id: `graph-node-${node.id}`,
        shape: 'circle',
        x: p.x,
        y: p.y,
        r: radius,
        scale: popScale,
        alpha: nodeAlpha,
        fill,
        stroke: theme.TRANSPARENT,
        ringColor,
        text: newlyVisited ? '' : node.id,
        textColor: theme.VAL_TEXT,
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        interactive: true,
        payload: { vertex: node.id, visited: !isUnproc }
      });

      if (newlyVisited) {
        out.overlays.push({
          kind: 'textLabel',
          x: p.x,
          y: p.y + 1,
          text: node.id,
          align: 'center',
          baseline: 'middle',
          font: `700 ${Math.round(fontSize * popScale)}px ${getFonts().valueFamily}`,
          color: theme.VAL_TEXT
        });
      }

      if (scene.flashVertex === node.id) {
        out.overlays.push({
          kind: 'circleFlash',
          x: p.x,
          y: p.y,
          r: radius + 2
        });
      }

      if (isSeed && !extComplete) {
        out.overlays.push({
          kind: 'textLabel',
          x: p.x,
          y: p.y - radius - 6,
          text: 'src',
          align: 'center',
          baseline: 'alphabetic',
          font: `700 11px ${getFonts().codeFamily}`,
          color: theme.PTR_BLUE
        });
      } else if (isLca && !extComplete) {
        out.overlays.push({
          kind: 'textLabel',
          x: p.x,
          y: p.y - radius - 6,
          text: 'LCA',
          align: 'center',
          baseline: 'alphabetic',
          font: `700 10.5px ${getFonts().codeFamily}`,
          color: theme.PTR_BLUE
        });
      }
    }
  }

  function renderDictionaryZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Dictionary (parentOf)', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const entries = scene.dictOrder || [];
    if (entries.length === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: '(empty)',
        align: 'center',
        baseline: 'middle',
        font: `italic 13px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.72
      });
      return;
    }

    const computeRowMetrics = count => {
      const topY = box.y + 18;
      const availH = Math.max(40, box.h - 28);
      const gap = count > 10 ? 3 : 5;
      const rowH = count > 0
        ? Math.max(18, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
        : 28;
      return { topY, rowH, gap };
    };

    const nextM = computeRowMetrics(entries.length);
    const prevEntries = prev?.dictOrder || [];
    const prevM = prevEntries.length > 0 ? computeRowMetrics(prevEntries.length) : nextM;
    const prevIdxMap = Object.create(null);
    prevEntries.forEach(([k], idx) => {
      prevIdxMap[k] = idx;
    });

    const fontSize = Math.max(12, Math.min(16, Math.round(nextM.rowH * 0.60)));
    const rowX = box.x + 14;
    const rowW = Math.min(180, box.w - 64);

    const ext = scene.extractTrace || null;
    const prevExt = prev?.extractTrace || null;
    const traceKeys = new Set(ext?.dictKeys || []);
    const rowCenter = Object.create(null);

    for (let i = 0; i < entries.length; i++) {
      const [key, val] = entries[i];
      const targetCy = nextM.topY + (i + 0.5) * nextM.rowH + i * nextM.gap;
      const prevIdx = prevIdxMap[key];
      let cy = targetCy;
      let alpha = 1;

      if (isMorph && prevIdx !== undefined) {
        const startCy = prevM.topY + (prevIdx + 0.5) * prevM.rowH + prevIdx * prevM.gap;
        cy = gt.lerp(startCy, targetCy, ease);
      } else if (isMorph) {
        cy = targetCy - (1 - gt.easeOutCubic(t)) * 12;
        alpha = gt.clamp01(t * 2.2);
      }

      rowCenter[key] = { x: rowX, y: cy, w: rowW };

      const isNewest = scene.newDictKey === key;
      const isTraceKey = traceKeys.has(key);
      const isLca = ext?.lca === key;

      if (isLca || isTraceKey || isNewest) {
        out.overlays.push({
          kind: 'fillRect',
          x: rowX,
          y: cy - nextM.rowH / 2 + 1,
          w: rowW,
          h: nextM.rowH - 2,
          radius: 5,
          fill: isLca ? theme.EMPTY_FILL : (isTraceKey ? theme.HANDLE_BG : theme.WARM_CELL_BG),
          stroke: null,
          lineWidth: 0,
          alpha: alpha * 0.92
        });
      }

      out.overlays.push({
        kind: 'textLabel',
        x: rowX + rowW * 0.22,
        y: cy + 0.5,
        text: key,
        align: 'center',
        baseline: 'middle',
        font: `700 ${fontSize}px ${getFonts().codeFamily}`,
        color: theme.VAL_TEXT,
        alpha
      });

      const arrowCx = rowX + rowW * 0.48;
      const arrowW = Math.min(26, fontSize * 1.35);
      gt.drawInlineArrow(
        out.topConnectors,
        arrowCx - arrowW / 2,
        cy + 0.5,
        arrowCx + arrowW / 2,
        fontSize,
        theme.PTR_BLUE,
        alpha
      );

      out.overlays.push({
        kind: 'textLabel',
        x: rowX + rowW * 0.68,
        y: cy + 0.5,
        text: val === null ? 'null' : val,
        align: 'left',
        baseline: 'middle',
        font: `${val === null ? 'italic 600' : '700'} ${val === null ? Math.max(11, fontSize - 2) : fontSize}px ${getFonts().codeFamily}`,
        color: val === null ? theme.TEXT_MUTED : theme.VAL_TEXT,
        alpha
      });

      if (isLca) {
        out.overlays.push({
          kind: 'textLabel',
          x: rowX + rowW - 8,
          y: cy + 0.5,
          text: 'LCA',
          align: 'right',
          baseline: 'middle',
          font: `700 10.5px ${getFonts().codeFamily}`,
          color: theme.DELETE,
          alpha
        });
      }
    }

    gt.renderDictJumpArrows(out, box, rowCenter, ext?.dictJumps || [], prevExt?.dictJumps || [], {
      rowH: nextM.rowH,
      isMorph,
      ease,
      color: theme.PTR_BLUE,
      lineWidth: 2.6,
      head: 9,
      invertOffsets: true,
      fadeRemoved: true
    });
  }

  function renderUnprocessedZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Unprocessed (Set)', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const items = scene.unprocessed || [];
    const prevItems = prev?.unprocessed || [];
    const cx = box.x + box.w / 2;
    const cyMid = box.y + box.h / 2 - 8;

    if (items.length === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cyMid,
        text: '∅',
        align: 'center',
        baseline: 'middle',
        font: `700 22px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.8
      });
    } else {
      const availW = box.w - 28;
      const len = items.length;
      const gap = len > 8 ? 4 : 6;
      const chipW = Math.max(22, Math.min(32, Math.floor((availW - gap * (len - 1)) / len)));
      const chipH = 30;
      const totalW = len * chipW + (len - 1) * gap;
      const startX = cx - totalW / 2;
      const chipY = cyMid - chipH / 2;
      const fontSize = Math.max(11.5, Math.min(16, Math.round(chipH * 0.56)));

      const prevIdx = Object.create(null);
      prevItems.forEach((v, i) => {
        prevIdx[v] = i;
      });
      const prevGap = prevItems.length > 8 ? 4 : 6;
      const prevChipW = prevItems.length > 0
        ? Math.max(22, Math.min(32, Math.floor((availW - prevGap * (prevItems.length - 1)) / prevItems.length)))
        : chipW;
      const prevTotalW = prevItems.length * prevChipW + Math.max(0, prevItems.length - 1) * prevGap;
      const prevStartX = cx - prevTotalW / 2;

      for (let i = 0; i < len; i++) {
        const v = items[i];
        const targetX = startX + i * (chipW + gap);
        let x = targetX;
        if (isMorph && prevIdx[v] !== undefined) {
          x = gt.lerp(prevStartX + prevIdx[v] * (prevChipW + prevGap), targetX, ease);
        }
        out.overlays.push({
          kind: 'fillRect',
          x,
          y: chipY,
          w: chipW,
          h: chipH,
          radius: 6,
          fill: theme.NODE_VAL_BG,
          stroke: null,
          lineWidth: 0
        });
        out.overlays.push({
          kind: 'textLabel',
          x: x + chipW / 2,
          y: chipY + chipH / 2 + 0.5,
          text: v,
          align: 'center',
          baseline: 'middle',
          font: `700 ${fontSize}px ${getFonts().valueFamily}`,
          color: theme.VAL_TEXT
        });
      }
    }

    out.overlays.push({
      kind: 'textLabel',
      x: cx,
      y: box.y + box.h - 14,
      text: `|unprocessed| = ${items.length}`,
      align: 'center',
      baseline: 'middle',
      font: `600 11.5px ${getFonts().codeFamily}`,
      color: theme.TEXT_MUTED
    });
  }

  function renderCycleZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Extracted Cycle', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const cycle = scene.cycle || [];
    const hasVerdict = scene.verdict === true || scene.verdict === false;

    if (!hasVerdict) {
      const label = scene.closingEdge
        ? `Closing edge (${scene.closingEdge[0]} — ${scene.closingEdge[1]}) detected…`
        : (scene.currentSeed ? `Exploring from s = ${scene.currentSeed}…` : 'Click Find Cycle to extract a cycle');
      out.overlays.push({
        kind: 'fillRect',
        x: box.x + 8,
        y: box.y + 8,
        w: box.w - 16,
        h: box.h - 16,
        radius: 8,
        fill: scene.closingEdge ? theme.EMPTY_FILL : theme.INACTIVE_FILL,
        stroke: null,
        lineWidth: 0
      });
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cy,
        text: label,
        align: 'center',
        baseline: 'middle',
        maxWidth: box.w - 28,
        font: `${scene.closingEdge ? '700' : 'italic'} 13px ${getFonts().valueFamily}`,
        color: scene.closingEdge ? theme.DELETE : theme.TEXT_MUTED
      });
      return;
    }

    const alpha = isMorph && prev?.verdict !== scene.verdict ? ease : 1;
    if (scene.verdict === false) {
      out.overlays.push({
        kind: 'fillRect',
        x: box.x + 8,
        y: box.y + 8,
        w: box.w - 16,
        h: box.h - 16,
        radius: 8,
        fill: theme.NODE_VAL_BG,
        stroke: null,
        lineWidth: 0,
        alpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: box.y + 34,
        text: '✓ Acyclic (no cycle found)',
        align: 'center',
        baseline: 'middle',
        font: `700 14.5px ${getFonts().valueFamily}`,
        color: theme.POSITIVE_LABEL,
        alpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: box.y + 62,
        text: 'Result: []',
        align: 'center',
        baseline: 'middle',
        font: `600 12.5px ${getFonts().codeFamily}`,
        color: theme.TEXT_DARK,
        alpha
      });
      return;
    }

    out.overlays.push({
      kind: 'fillRect',
      x: box.x + 8,
      y: box.y + 8,
      w: box.w - 16,
      h: box.h - 16,
      radius: 8,
      fill: theme.EMPTY_FILL,
      stroke: null,
      lineWidth: 0,
      alpha
    });

    const len = cycle.length;
    const availW = box.w - 28;
    const arrowW = len >= 7 ? 12 : 16;
    const chipW = Math.max(20, Math.min(30, Math.floor((availW - Math.max(0, len - 1) * arrowW) / Math.max(1, len))));
    const chipH = 28;
    const totalW = len * chipW + Math.max(0, len - 1) * arrowW;
    const startX = cx - totalW / 2;
    const chipY = box.y + 22;
    const fontSize = Math.max(11, Math.min(15, Math.round(chipH * 0.56)));

    for (let i = 0; i < len; i++) {
      const rx = startX + i * (chipW + arrowW);
      out.overlays.push({
        kind: 'fillRect',
        x: rx,
        y: chipY,
        w: chipW,
        h: chipH,
        radius: 6,
        fill: theme.WARM_CELL_BG,
        stroke: null,
        lineWidth: 0,
        alpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: rx + chipW / 2,
        y: chipY + chipH / 2 + 0.5,
        text: cycle[i],
        align: 'center',
        baseline: 'middle',
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        color: theme.DELETE,
        alpha
      });
      if (i < len - 1) {
        gt.drawInlineArrow(
          out.topConnectors,
          rx + chipW + 2,
          chipY + chipH / 2,
          rx + chipW + arrowW - 2,
          fontSize,
          theme.DELETE,
          alpha
        );
      }
    }

    out.overlays.push({
      kind: 'textLabel',
      x: cx,
      y: box.y + 72,
      text: `Simple cycle of length ${Math.max(0, len - 1)} extracted`,
      align: 'center',
      baseline: 'middle',
      maxWidth: box.w - 24,
      font: `700 12px ${getFonts().valueFamily}`,
      color: theme.DELETE,
      alpha
    });
  }

  function buildFrame(prevScene, nextScene, t, viewOpts, theme) {
    const out = gt.createEmptyFrame(domain.FindCycleLayout.FIXED_BOUNDS);
    const scene = nextScene || prevScene;
    if (!scene) return out;

    const sameGraph = Boolean(prevScene && nextScene && prevScene.presetId === nextScene.presetId);
    const anim = sameGraph && t < 0.999
      ? { prevScene, t, suppressDuringPop: true }
      : { prevScene: null, t: 1, suppressDuringPop: false };

    const zones = domain.FindCycleLayout.getZones(viewOpts);
    const graph = scene.customGraph || domain.getPreset(scene.presetId);

    if (zones.showPseudocode && zones.pseudocode) {
      gt.renderPseudocodePanel(
        out,
        zones.pseudocode,
        domain.getPseudocode(scene.method),
        scene,
        theme,
        `Cycle Finder (${scene.method}) Pseudocode`,
        anim
      );
    }

    if (scene.method === 'BFT') {
      renderQueueContainer(out, zones.container, zones.activeSlot, scene, theme, anim);
    } else {
      renderStackContainer(out, zones.container, zones.activeSlot, scene, theme, anim);
    }

    renderActiveSlotZone(out, zones.activeSlot, scene, theme, anim);
    renderGraphZone(out, graph, zones.graph, scene, theme, anim);
    renderDictionaryZone(out, zones.dict, scene, theme, anim);
    renderUnprocessedZone(out, zones.unprocessed, scene, theme, anim);
    renderCycleZone(out, zones.cycle, scene, theme, anim);

    if (out.overlays.some(o => o.kind === 'circleFlash' || o.kind === 'boxFlash')) {
      out.animated = true;
    }

    return out;
  }

  domain.FindCycleSceneCompiler = gt.createGraphTraversalCompiler(domain.FindCycleLayout, buildFrame);
})(globalThis);
