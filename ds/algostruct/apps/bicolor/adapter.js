(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bicolor = domains.bicolor || {});
  const gt = AlgoStruct.families.graphTraversal;
  const getFonts = () => core.VISUAL_STANDARD.fonts;
  const quadPoint = gt.quadPoint;

  function colorTokens(colorName, theme) {
    if (colorName === 'Red') {
      return { fill: theme.DELETE, text: theme.TEXT_ON_SOLID, short: 'Red' };
    }
    return {
      fill: theme.IS_DARK ? theme.VISIT : theme.PTR_BLUE,
      text: theme.TEXT_ON_SOLID,
      short: 'Blue'
    };
  }

  function drawTripleBadge(out, cx, cy, w, h, item, cellFill, theme, fontSize, alpha = 1, isConflict = false) {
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

    const badgeW = Math.max(40, Math.min(54, Math.round(w * 0.34)));
    const badgeH = Math.max(15, Math.min(22, Math.round(h - 6)));
    const badgeX = x + w - badgeW - 6;
    const badgeY = cy - badgeH / 2;
    const colTok = colorTokens(item.color, theme);

    // Left section: parent -> child
    const leftAreaCenterX = x + (badgeX - x) / 2;
    const pairFont = Math.max(10.5, Math.min(15.5, fontSize));
    gt.drawEdgePair(out, leftAreaCenterX, cy + 0.5, item.from, item.to, pairFont, theme, {
      vertexColor: isConflict ? theme.DELETE : theme.TEXT_DARK,
      weight: '700',
      alpha,
      maxWidth: Math.max(44, badgeX - x - 8)
    });

    // Right section: Red / Blue color pill (borderless fillRect)
    out.overlays.push({
      kind: 'fillRect',
      x: badgeX,
      y: badgeY,
      w: badgeW,
      h: badgeH,
      radius: 5,
      fill: colTok.fill,
      stroke: null,
      lineWidth: 0,
      alpha
    });
    out.overlays.push({
      kind: 'textLabel',
      x: badgeX + badgeW / 2,
      y: cy + 0.5,
      text: colTok.short,
      align: 'center',
      baseline: 'middle',
      font: `700 ${Math.max(10, Math.min(12, Math.round(badgeH * 0.62)))}px ${getFonts().valueFamily}`,
      color: colTok.text,
      alpha
    });
  }

  function computeStackMetrics(box, count) {
    const baseY = box.y + box.h - 16;
    const topReserve = 34;
    const availH = Math.max(40, baseY - (box.y + topReserve));
    const gap = count > 12 ? 3 : count > 8 ? 4 : 5;
    const rowH = count > 0
      ? Math.max(18, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
      : 28;
    return { baseY, rowH, gap };
  }

  function computeQueueMetrics(box, count) {
    const topY = box.y + 28;
    const bottomY = box.y + box.h - 32;
    const availH = Math.max(40, bottomY - topY);
    const gap = count > 14 ? 2 : count > 9 ? 3 : 5;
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
    const padX = 12;
    const cx = box.x + box.w / 2;
    const cellW = Math.min(176, box.w - padX * 2);

    const nextM = computeStackMetrics(box, items.length);
    const prevM = computeStackMetrics(box, prevItems.length);
    const baseY = nextM.baseY;

    // Blue stack base bar
    out.connectors.push({
      route: 'line',
      x1: box.x + padX - 2,
      y1: baseY + 3,
      x2: box.x + box.w - padX + 2,
      y2: baseY + 3,
      color: theme.PTR_BLUE,
      lineWidth: 3.5,
      roundCap: true
    });

    const n = items.length;
    const fontSize = Math.max(11, Math.min(15, Math.round(nextM.rowH * 0.56)));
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
          const dropStartY = Math.min(box.y - 90, targetCy - 190);
          cy = gt.lerp(dropStartY, targetCy, easeOut);
          alpha = gt.clamp01(t * 2.5);
        } else if (isMorph && i < prevItems.length) {
          const startCy = prevM.baseY - (i + 0.5) * prevM.rowH - i * prevM.gap;
          cy = gt.lerp(startCy, targetCy, ease);
        }

        const cellFill = isJustPushed
          ? theme.EMPTY_FILL
          : (isTop ? theme.DIST_BADGE_BG : theme.INACTIVE_FILL);

        drawTripleBadge(out, cx, cy, cellW, nextM.rowH, item, cellFill, theme, fontSize, alpha);
      }
    }

    const topItemY = n > 0 ? baseY - n * nextM.rowH - (n - 1) * nextM.gap : baseY - 6;

    // Push arrow
    if (scene.containerAction === 'push') {
      const targetTipY = Math.max(box.y + 18, topItemY - 4);
      const dropStartTipY = Math.min(box.y - 40, targetTipY - 110);
      const tipY = isMorph ? gt.lerp(dropStartTipY, targetTipY, easeOut) : targetTipY;
      out.connectors.push({
        x1: cx,
        y1: tipY - 24,
        x2: cx,
        y2: tipY,
        color: theme.HANDLE_ARROW,
        lineWidth: 3.2,
        head: 10,
        showHead: true,
        alpha: isMorph ? gt.clamp01(t * 2.2) : 1
      });
    }

    // Pop arc + flying triple cell to activeSlot
    if (scene.containerAction === 'pop' && scene.currentItem && slotBox) {
      const popIdx = Math.max(0, prevItems.length - 1);
      const startY = prevItems.length > 0
        ? prevM.baseY - (popIdx + 0.5) * prevM.rowH - popIdx * prevM.gap
        : Math.max(box.y + 22, topItemY - 4);
      const sx = cx;
      const sy = Math.max(box.y + 18, startY - 6);
      const ex = slotBox.x + 8;
      const ey = slotBox.y + slotBox.h / 2;
      const cpX = (sx + ex) / 2;
      const cpY = Math.min(sy, ey) - 38;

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
        const fw = gt.lerp(cellW, Math.min(128, slotBox.w - 12), ease);
        const fh = gt.lerp(prevM.rowH, 34, ease);
        drawTripleBadge(
          out,
          fx,
          fy,
          fw,
          fh,
          scene.currentItem,
          ease < 0.5 ? theme.DIST_BADGE_BG : theme.WARM_CELL_BG,
          theme,
          Math.round(gt.lerp(fontSize, 14, ease)),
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
    const padX = 12;
    const cx = box.x + box.w / 2;
    const cellW = Math.min(176, box.w - padX * 2);
    const cellX = cx - cellW / 2;

    const nextM = computeQueueMetrics(box, items.length);
    const prevM = computeQueueMetrics(box, prevItems.length);
    const railLeft = cellX - 5;
    const railRight = cellX + cellW + 5;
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
    const fontSize = Math.max(10.5, Math.min(15, Math.round(nextM.rowH * 0.56)));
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
          const riseStartY = Math.max(box.y + box.h + 65, targetCy + 165);
          cy = gt.lerp(riseStartY, targetCy, easeOut);
          alpha = gt.clamp01(t * 2.5);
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

        drawTripleBadge(out, cx, cy, cellW, nextM.rowH, item, cellFill, theme, fontSize, alpha);
      }
    }

    const rearItemBottomY = n > 0
      ? nextM.topY + n * nextM.rowH + (n - 1) * nextM.gap
      : nextM.topY + 6;

    if (scene.containerAction === 'enqueue') {
      const targetTipY = Math.min(railBottom + 4, rearItemBottomY + 6);
      const riseStartTipY = Math.max(box.y + box.h + 45, targetTipY + 105);
      const tipY = isMorph ? gt.lerp(riseStartTipY, targetTipY, easeOut) : targetTipY;
      out.connectors.push({
        x1: cx,
        y1: tipY + 24,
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
      const sy = Math.max(box.y + 18, startY - 4);
      const ex = slotBox.x + 8;
      const ey = slotBox.y + slotBox.h / 2;
      const cpX = (sx + ex) / 2;
      const cpY = Math.min(sy, ey) - 42;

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
        const fy = quadPoint(startY, Math.min(startY, destY) - 46, destY, ease);
        const fw = gt.lerp(cellW, Math.min(128, slotBox.w - 12), ease);
        const fh = gt.lerp(prevM.rowH, 34, ease);
        drawTripleBadge(
          out,
          fx,
          fy,
          fw,
          fh,
          scene.currentItem,
          ease < 0.5 ? theme.DIST_BADGE_BG : theme.WARM_CELL_BG,
          theme,
          Math.round(gt.lerp(fontSize, 14, ease)),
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
        drawTripleBadge(out, cx, cy, box.w - 10, 34, prevItem, theme.INACTIVE_FILL, theme, 13, 1 - ease);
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
        drawTripleBadge(out, cx, cy, box.w - 10, 34, prevItem, theme.INACTIVE_FILL, theme, 13, Math.max(0, 1 - t * 2.4));
      }
      return;
    }

    const isConflict = Boolean(scene.conflictNote);
    const isCompat = Boolean(scene.compatibleNote);
    const fill = isConflict
      ? theme.EMPTY_FILL
      : (isCompat ? theme.NODE_VAL_BG : theme.WARM_CELL_BG);
    const alpha = isMorph && !prevItem ? ease : 1;

    drawTripleBadge(out, cx, cy, box.w - 8, 36, cur, fill, theme, 13.5, alpha, isConflict);

    const note = scene.conflictNote || scene.compatibleNote || (scene.alreadyVisited ? `${cur.to} visited` : null);
    if (note) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cy + 32,
        text: isConflict ? `Conflict: ${note}` : note,
        align: 'center',
        baseline: 'middle',
        maxWidth: box.w - 6,
        font: `700 11.5px ${getFonts().valueFamily}`,
        color: isConflict ? theme.DELETE : (isCompat ? theme.POSITIVE_LABEL : theme.TEXT_MUTED),
        alpha
      });
    }
  }

  function renderGraphZone(out, graph, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Graph G', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const nodes = graph?.nodes || [];
    const edges = graph?.edges || [];
    if (nodes.length === 0) return;

    const n = nodes.length;
    const radius = n >= 14 ? 18 : n >= 9 ? 21 : 24;
    const padX = radius + 22;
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

    const colorOf = scene.colorOf || {};
    const prevColorOf = prev?.colorOf || {};
    const treeSet = new Set((scene.treeEdges || []).map(([u, v]) => gt.edgeKey(u, v)));
    const candSet = new Set((scene.candidateEdges || []).map(([u, v]) => gt.edgeKey(u, v)));
    const activeEdgeKey =
      scene.currentItem && scene.currentItem.from !== null
        ? gt.edgeKey(scene.currentItem.from, scene.currentItem.to)
        : null;
    const compatKey = scene.compatibleEdge ? gt.edgeKey(scene.compatibleEdge[0], scene.compatibleEdge[1]) : null;
    const conflictKey = scene.conflictEdge ? gt.edgeKey(scene.conflictEdge[0], scene.conflictEdge[1]) : null;

    for (const [u, v] of edges) {
      const p1 = pos[u];
      const p2 = pos[v];
      if (!p1 || !p2) continue;
      const ek = gt.edgeKey(u, v);

      const isConflict = ek === conflictKey;
      const isCompat = ek === compatKey;
      const isActive = ek === activeEdgeKey;
      const isCand = candSet.has(ek);
      const isTree = treeSet.has(ek);

      let color = theme.PTR_BLUE;
      let lineWidth = n >= 14 ? 2.4 : 2.8;
      let alpha = 0.72;
      let dashed = false;

      if (isConflict) {
        color = theme.DELETE;
        lineWidth = 5.2;
        alpha = 1;
      } else if (isCompat) {
        color = theme.POSITIVE_LABEL;
        lineWidth = 4.2;
        alpha = 1;
      } else if (isActive) {
        color = theme.HANDLE_ARROW;
        lineWidth = 4.4;
        alpha = 1;
      } else if (isCand) {
        color = theme.PATH_EDGE;
        lineWidth = 3.8;
        alpha = 0.95;
      } else if (isTree) {
        color = theme.POSITIVE_LABEL;
        lineWidth = 3.6;
        alpha = 0.95;
      }

      if (isConflict) {
        // Underlay warning halo so red conflict edge stands out clearly
        out.backConnectors.push({
          route: 'line',
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          color: theme.CHILD,
          lineWidth: 8.5,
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
        dashed,
        alpha
      });
    }

    // Draw vertices
    const fontSize = n >= 14 ? 16 : 20;
    for (const node of nodes) {
      const p = pos[node.id];
      const assigned = colorOf[node.id] || null;
      const prevAssigned = prevColorOf[node.id] || null;
      const justColored = isMorph && assigned && !prevAssigned;
      const isConflictNode = scene.conflictVertex === node.id;
      const isCurrent = scene.currentVertex === node.id;

      const tok = assigned ? colorTokens(assigned, theme) : null;
      const fill = tok ? tok.fill : theme.NODE_VAL_BG;
      const textColor = tok ? tok.text : theme.TEXT_RED;

      let ringColor = null;
      if (isConflictNode) ringColor = theme.CHILD;
      else if (isCurrent && scene.flashVertex !== node.id) ringColor = theme.RING_FOCUS;

      const popScale = justColored ? 1 + 0.16 * Math.sin(ease * Math.PI) : 1;

      if (justColored) {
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
        alpha: justColored ? ease : 1,
        fill,
        stroke: theme.TRANSPARENT,
        ringColor,
        text: justColored ? '' : node.id,
        textColor,
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        interactive: true,
        payload: { vertex: node.id, visited: Boolean(assigned) }
      });

      if (justColored) {
        out.overlays.push({
          kind: 'textLabel',
          x: p.x,
          y: p.y + 1,
          text: node.id,
          align: 'center',
          baseline: 'middle',
          font: `700 ${Math.round(fontSize * popScale)}px ${getFonts().valueFamily}`,
          color: textColor
        });
      }

      if (scene.flashVertex === node.id || isConflictNode) {
        out.overlays.push({
          kind: 'circleFlash',
          x: p.x,
          y: p.y,
          r: radius + 2
        });
      }
    }
  }

  function renderDictionaryZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Dictionary (colorOf)', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const entries = scene.dictOrder || [];
    const prevEntries = prev?.dictOrder || [];
    const hasVerdict = scene.verdict === true || scene.verdict === false;
    const verdictH = 68;
    const listBottom = box.y + box.h - verdictH - 14;
    const listTop = box.y + 16;

    if (entries.length === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: (listTop + listBottom) / 2,
        text: '(empty)',
        align: 'center',
        baseline: 'middle',
        font: `italic 13px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.72
      });
    } else {
      const availH = Math.max(40, listBottom - listTop);
      const count = entries.length;
      const gap = count > 12 ? 3 : 5;
      const rowH = Math.max(18, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)));
      const fontSize = Math.max(11.5, Math.min(15, Math.round(rowH * 0.56)));
      const prevIdxMap = Object.create(null);
      prevEntries.forEach(([k], idx) => {
        prevIdxMap[k] = idx;
      });

      const rowX = box.x + 12;
      const rowW = box.w - 24;
      const pillW = 68;
      const pillH = Math.max(16, Math.min(22, rowH - 4));

      for (let i = 0; i < count; i++) {
        const [v, col] = entries[i];
        const targetCy = listTop + (i + 0.5) * rowH + i * gap;
        let cy = targetCy;
        let alpha = 1;
        if (isMorph && prevIdxMap[v] === undefined) {
          cy = targetCy - (1 - gt.easeOutCubic(t)) * 12;
          alpha = gt.clamp01(t * 2.2);
        }

        const isNewest = scene.newDictKey === v;
        const isConflict = scene.conflictVertex === v;
        const tok = colorTokens(col, theme);

        if (isConflict || isNewest) {
          out.overlays.push({
            kind: 'fillRect',
            x: rowX,
            y: cy - rowH / 2,
            w: rowW,
            h: rowH,
            radius: 6,
            fill: isConflict ? theme.EMPTY_FILL : theme.WARM_CELL_BG,
            stroke: null,
            lineWidth: 0,
            alpha: alpha * 0.85
          });
        }

        // Vertex key
        out.overlays.push({
          kind: 'textLabel',
          x: rowX + 26,
          y: cy + 0.5,
          text: v,
          align: 'center',
          baseline: 'middle',
          font: `700 ${fontSize}px ${getFonts().codeFamily}`,
          color: isConflict ? theme.DELETE : theme.TEXT_DARK,
          alpha
        });

        // Arrow ->
        gt.drawInlineArrow(
          out.topConnectors,
          rowX + 58,
          cy + 0.5,
          rowX + 94,
          fontSize,
          theme.PTR_BLUE,
          alpha
        );

        // Color pill badge
        const px = rowX + 114;
        out.overlays.push({
          kind: 'fillRect',
          x: px,
          y: cy - pillH / 2,
          w: pillW,
          h: pillH,
          radius: 5,
          fill: tok.fill,
          stroke: null,
          lineWidth: 0,
          alpha
        });
        out.overlays.push({
          kind: 'textLabel',
          x: px + pillW / 2,
          y: cy + 0.5,
          text: tok.short,
          align: 'center',
          baseline: 'middle',
          font: `700 ${Math.max(10.5, Math.min(13, Math.round(pillH * 0.62)))}px ${getFonts().valueFamily}`,
          color: tok.text,
          alpha
        });

        if (isConflict && scene.conflictNote) {
          out.overlays.push({
            kind: 'textLabel',
            x: rowX + rowW - 8,
            y: cy + 0.5,
            text: `✗ ${scene.conflictNote}`,
            align: 'right',
            baseline: 'middle',
            maxWidth: Math.max(40, rowX + rowW - (px + pillW) - 14),
            font: `700 11.5px ${getFonts().codeFamily}`,
            color: theme.DELETE,
            alpha
          });
        }
      }
    }

    // Bottom status / verdict box
    const vx = box.x + 12;
    const vw = box.w - 24;
    const vy = box.y + box.h - verdictH - 6;
    let vFill = theme.INACTIVE_FILL;
    let mainText = scene.biColored === false ? 'biColored = false' : 'biColored = true';
    let subText = 'Checking vertices…';
    let vColor = theme.TEXT_MUTED;

    if (hasVerdict) {
      if (scene.verdict === true) {
        vFill = theme.NODE_VAL_BG;
        mainText = '✓ Bi-Colored (true)';
        subText = `Compatible Red/Blue coloring (${entries.length} vertices)`;
        vColor = theme.POSITIVE_LABEL;
      } else {
        vFill = theme.EMPTY_FILL;
        mainText = '✗ Not Bi-Colored (false)';
        subText = scene.conflictVertex
          ? `Contradiction at ${scene.conflictVertex}: ${scene.conflictNote || ''}`
          : 'Odd cycle contradiction detected';
        vColor = theme.DELETE;
      }
    } else if (scene.biColored === false) {
      vFill = theme.EMPTY_FILL;
      subText = `Conflict detected at ${scene.conflictVertex || ''}`;
      vColor = theme.DELETE;
    }

    const vAlpha = isMorph && prev?.verdict !== scene.verdict ? ease : 1;
    out.overlays.push({
      kind: 'fillRect',
      x: vx,
      y: vy,
      w: vw,
      h: verdictH,
      radius: 8,
      fill: vFill,
      stroke: null,
      lineWidth: 0,
      alpha: vAlpha
    });
    out.overlays.push({
      kind: 'textLabel',
      x: vx + vw / 2,
      y: vy + 24,
      text: mainText,
      align: 'center',
      baseline: 'middle',
      maxWidth: vw - 16,
      font: `700 15px ${getFonts().valueFamily}`,
      color: hasVerdict ? vColor : theme.TEXT_DARK,
      alpha: vAlpha
    });
    out.overlays.push({
      kind: 'textLabel',
      x: vx + vw / 2,
      y: vy + 48,
      text: subText,
      align: 'center',
      baseline: 'middle',
      maxWidth: vw - 16,
      font: `600 12px ${getFonts().valueFamily}`,
      color: vColor,
      alpha: vAlpha
    });
  }

  function buildFrame(prevScene, nextScene, t, viewOpts, theme) {
    const out = gt.createEmptyFrame(domain.BiColorLayout.FIXED_BOUNDS);
    const scene = nextScene || prevScene;
    if (!scene) return out;

    const sameGraph = Boolean(prevScene && nextScene && prevScene.presetId === nextScene.presetId);
    const anim = sameGraph && t < 0.999
      ? { prevScene, t, suppressDuringPop: true }
      : { prevScene: null, t: 1, suppressDuringPop: false };

    const zones = domain.BiColorLayout.getZones(viewOpts);
    const graph = scene.customGraph || domain.getPreset(scene.presetId);

    if (zones.showPseudocode && zones.pseudocode) {
      gt.renderPseudocodePanel(
        out,
        zones.pseudocode,
        domain.getPseudocode(scene.method),
        scene,
        theme,
        `2-Coloring (${scene.method}) Pseudocode`,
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

    if (out.overlays.some(o => o.kind === 'circleFlash' || o.kind === 'boxFlash')) {
      out.animated = true;
    }

    return out;
  }

  domain.BiColorSceneCompiler = gt.createGraphTraversalCompiler(domain.BiColorLayout, buildFrame);
})(globalThis);
