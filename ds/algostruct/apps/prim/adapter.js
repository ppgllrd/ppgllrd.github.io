(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.prim = domains.prim || {});
  const gt = AlgoStruct.families.graphTraversal;
  const getFonts = () => core.VISUAL_STANDARD.fonts;

  const quadPoint = gt.quadPoint;
  const measureMonoSegments = gt.measureMonoSegments;
  const drawMonoSegments = gt.drawMonoSegments;

  function computePqMetrics(box, count) {
    const topY = box.y + 30;
    const bottomY = box.y + box.h - 32;
    const availH = Math.max(40, bottomY - topY);
    const gap = count > 14 ? 2 : count > 9 ? 3 : 5;
    const rowH = count > 0
      ? Math.max(15, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
      : 28;
    return { topY, bottomY, rowH, gap };
  }

  function renderPriorityQueueZone(out, pqBox, edgeBox, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, pqBox, 'Priority Queue', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);
    const easeOut = gt.easeOutCubic(t);

    const items = scene.pq || [];
    const prevItems = prev?.pq || [];
    const prevIndexById = new Map();
    prevItems.forEach((it, idx) => prevIndexById.set(it.id, idx));

    const padX = 10;
    const cx = pqBox.x + pqBox.w / 2;
    const cellW = Math.min(168, pqBox.w - padX * 2);
    const cellX = cx - cellW / 2;

    const nextM = computePqMetrics(pqBox, items.length);
    const prevM = computePqMetrics(pqBox, prevItems.length);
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
      y: railTop - 10,
      text: `first ↑ (${items.length})`,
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
      text: 'enqueue ↑',
      align: 'center',
      baseline: 'middle',
      font: `600 10.5px ${getFonts().valueFamily}`,
      color: theme.PTR_BLUE,
      alpha: 0.9
    });

    const n = items.length;
    const fontSize = 1.2 * Math.max(10, Math.min(15.5, Math.round(nextM.rowH * 0.58)));

    if (n === 0 && !(isMorph && scene.pqAction === 'pop')) {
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
        const isMin = i === 0;
        const isNew = scene.pqAction === 'add' && item.id === scene.newItemId;
        const isSorting = scene.pqAction === 'sort' && item.id === scene.sortingItemId;

        let cy = targetCy;
        let alpha = 1;

        if (isMorph && isNew) {
          const riseStartY = Math.max(pqBox.y + pqBox.h + 68, targetCy + 160);
          cy = gt.lerp(riseStartY, targetCy, easeOut);
          alpha = gt.clamp01(t * 2.5);
        } else if (isMorph && prevIndexById.has(item.id)) {
          const prevIdx = prevIndexById.get(item.id);
          const startCy = prevM.topY + (prevIdx + 0.5) * prevM.rowH + prevIdx * prevM.gap;
          cy = gt.lerp(startCy, targetCy, ease);
        }

        const cellFill = isSorting
          ? theme.WARM_CELL_BG
          : isNew
            ? theme.EMPTY_FILL
            : isMin
              ? theme.DIST_BADGE_BG
              : theme.INACTIVE_FILL;

        out.overlays.push({
          kind: 'fillRect',
          x: cellX,
          y: cy - nextM.rowH / 2,
          w: cellW,
          h: nextM.rowH,
          radius: 5,
          fill: cellFill,
          stroke: null,
          lineWidth: 0,
          alpha
        });

        const badgeFontSize = Math.max(10, Math.min(15, Math.round(fontSize * 0.82)));
        const badgeW = Math.min(44, Math.max(28, String(item.weight).length * (badgeFontSize * 0.65) + 10));
        const badgeH = Math.max(14, nextM.rowH - 5);
        const badgeX = cellX + cellW - badgeW - 5;

        const fromStr = item.from === null ? 'null' : String(item.from);
        const toStr = String(item.to);
        const segs = [
          {
            text: fromStr,
            color: item.from === null ? theme.TEXT_MUTED : theme.VAL_TEXT,
            weight: item.from === null ? '600' : '700'
          },
          { kind: 'arrow', color: theme.PTR_BLUE },
          { text: toStr, color: theme.VAL_TEXT, weight: '700' }
        ];
        if (isSorting) {
          segs.push({ text: ' ↑', color: theme.PTR_BLUE, weight: '700' });
        }
        const availTextW = Math.max(36, badgeX - (cellX + 8) - 6);
        const unitW = measureMonoSegments(1, segs);
        const rowFontSize = Math.max(9.5, Math.min(fontSize, Math.floor((availTextW / unitW) * 10) / 10));
        drawMonoSegments(out, cellX + 8, cy + 0.5, rowFontSize, segs, alpha);

        out.overlays.push({
          kind: 'fillRect',
          x: badgeX,
          y: cy - badgeH / 2,
          w: badgeW,
          h: badgeH,
          radius: 4,
          fill: isMin ? theme.PTR_BLUE : theme.SLOT_TAG_BG,
          stroke: null,
          lineWidth: 0,
          alpha: alpha * 0.94
        });
        out.overlays.push({
          kind: 'textLabel',
          x: badgeX + badgeW / 2,
          y: cy + 0.5,
          text: String(item.weight),
          align: 'center',
          baseline: 'middle',
          font: `700 ${badgeFontSize}px ${getFonts().codeFamily}`,
          color: theme.TEXT_ON_SOLID,
          alpha
        });
      }
    }

    const rearItemBottomY = n > 0
      ? nextM.topY + n * nextM.rowH + (n - 1) * nextM.gap
      : nextM.topY + 6;

    if (scene.pqAction === 'add') {
      const targetTipY = Math.min(railBottom + 4, rearItemBottomY + 6);
      const riseStartTipY = Math.max(pqBox.y + pqBox.h + 45, targetTipY + 105);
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
    } else if (isMorph && prev?.pqAction === 'add') {
      const prevRearY = prevItems.length > 0
        ? prevM.topY + prevItems.length * prevM.rowH + (prevItems.length - 1) * prevM.gap
        : nextM.topY + 6;
      const tipY = Math.min(railBottom + 4, prevRearY + 6);
      out.connectors.push({
        x1: cx,
        y1: tipY + 24,
        x2: cx,
        y2: tipY,
        color: theme.HANDLE_ARROW,
        lineWidth: 3.2,
        head: 10,
        showHead: true,
        alpha: 1 - ease
      });
    }

    if (scene.pqAction === 'pop' && scene.currentExt && edgeBox) {
      const startY = prevItems.length > 0 ? prevM.topY + 0.5 * prevM.rowH : nextM.topY + 10;
      const sx = cx;
      const sy = Math.max(pqBox.y + 18, startY - 4);
      const ex = edgeBox.x + 8;
      const ey = edgeBox.y + edgeBox.h / 2;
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
        lineWidth: 3.2,
        head: 10,
        showHead: true,
        roundCap: true,
        alpha: isMorph ? ease : 1
      });

      if (isMorph) {
        const destX = edgeBox.x + edgeBox.w / 2;
        const destY = edgeBox.y + edgeBox.h / 2;
        const flyCpX = (cx + destX) / 2;
        const flyCpY = Math.min(startY, destY) - 46;
        const fx = quadPoint(cx, flyCpX, destX, ease);
        const fy = quadPoint(startY, flyCpY, destY, ease);
        const fw = gt.lerp(cellW, 118, ease);
        const fh = gt.lerp(prevM.rowH, 44, ease);
        const fStr = scene.currentExt.from === null ? 'null' : String(scene.currentExt.from);
        const tStr = String(scene.currentExt.to);
        const flySegs = [
          {
            text: fStr,
            color: scene.currentExt.from === null ? theme.TEXT_MUTED : theme.VAL_TEXT,
            weight: scene.currentExt.from === null ? '600' : '700'
          },
          { kind: 'arrow', color: theme.PTR_BLUE },
          { text: tStr, color: theme.VAL_TEXT, weight: '700' },
          { text: ', ', color: theme.TEXT_MUTED, weight: '600' },
          { text: String(scene.currentExt.weight), color: theme.TEXT_DARK, weight: '700' }
        ];
        const flyUnitW = measureMonoSegments(1, flySegs);
        const fs = Math.max(8.5, Math.min(Math.round(gt.lerp(fontSize, 12.5, ease)), Math.floor(((fw - 12) / flyUnitW) * 10) / 10));

        out.overlays.push({
          kind: 'fillRect',
          x: fx - fw / 2,
          y: fy - fh / 2,
          w: fw,
          h: fh,
          radius: 6,
          fill: ease < 0.5 ? theme.DIST_BADGE_BG : theme.WARM_CELL_BG,
          stroke: null,
          lineWidth: 0,
          alpha: 0.95
        });

        const startTextX = fx - measureMonoSegments(fs, flySegs) / 2;
        drawMonoSegments(out, startTextX, fy + 0.5, fs, flySegs);
      }
    } else if (isMorph && prev?.pqAction === 'pop' && edgeBox) {
      const sy = Math.max(pqBox.y + 18, nextM.topY + 6);
      const ex = edgeBox.x + 8;
      const ey = edgeBox.y + edgeBox.h / 2;
      out.topConnectors.push({
        route: 'quadArc',
        x1: cx,
        y1: sy,
        cpX: (cx + ex) / 2,
        cpY: Math.min(sy, ey) - 42,
        x2: ex,
        y2: ey,
        color: theme.HANDLE_ARROW,
        lineWidth: 3.2,
        head: 10,
        showHead: true,
        roundCap: true,
        alpha: 1 - ease
      });
    }
  }

  function renderCurrentEdgeSlot(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Candidate Edge', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const cur = scene.currentExt;
    const prevCur = prev?.currentExt;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const boxW = Math.min(126, box.w - 10);

    const drawExtLine = (ext, y, alpha) => {
      const fStr = ext.from === null ? 'null' : String(ext.from);
      const tStr = String(ext.to);
      const extSegs = [
        {
          text: fStr,
          color: ext.from === null ? theme.TEXT_MUTED : theme.VAL_TEXT,
          weight: ext.from === null ? '600' : '700'
        },
        { kind: 'arrow', color: theme.PTR_BLUE },
        { text: tStr, color: theme.VAL_TEXT, weight: '700' }
      ];
      const extUnitW = measureMonoSegments(1, extSegs);
      const fs = Math.max(10.5, Math.min(18, Math.floor(((boxW - 12) / extUnitW) * 10) / 10));
      const sx = cx - measureMonoSegments(fs, extSegs) / 2;
      drawMonoSegments(out, sx, y, fs, extSegs, alpha);
    };

    if (!cur) {
      if (isMorph && prevCur) {
        drawExtLine(prevCur, cy - 6, 1 - ease);
      }
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cy,
        text: '—',
        align: 'center',
        baseline: 'middle',
        font: `600 16px ${getFonts().codeFamily}`,
        color: theme.TEXT_MUTED,
        alpha: isMorph && prevCur ? ease * 0.55 : 0.55
      });
      return;
    }

    const isPopFlight = isMorph && scene.pqAction === 'pop' && anim?.suppressDuringPop;
    if (isPopFlight) {
      if (prevCur) {
        drawExtLine(prevCur, cy - 6, Math.max(0, 1 - t * 2.4));
      }
      return;
    }

    out.overlays.push({
      kind: 'fillRect',
      x: cx - boxW / 2,
      y: cy - 25,
      w: boxW,
      h: 50,
      radius: 7,
      fill: scene.alreadyVisited ? theme.INACTIVE_FILL : theme.WARM_CELL_BG,
      stroke: null,
      lineWidth: 0,
      alpha: 0.92
    });
    drawExtLine(cur, cy - 9, 1);
    out.overlays.push({
      kind: 'textLabel',
      x: cx,
      y: cy + 13,
      text: `weight = ${cur.weight}`,
      align: 'center',
      baseline: 'middle',
      font: `700 13.5px ${getFonts().codeFamily}`,
      color: scene.alreadyVisited ? theme.DELETE : theme.TEXT_DARK
    });

    if (scene.alreadyVisited) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cy + 39,
        text: 'already in tree',
        align: 'center',
        baseline: 'middle',
        font: `700 11.5px ${getFonts().valueFamily}`,
        color: theme.DELETE,
        alpha: isMorph && !prev?.alreadyVisited ? ease : 1
      });
    }
  }

  function sameEdge(a, b, u, v) {
    return (a === u && b === v) || (a === v && b === u);
  }

  function renderWeightedGraphZone(out, graph, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, `Graph · ${graph.name} (Undirected)`, theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const padX = 46;
    const padTop = 44;
    const padBottom = 34;
    const innerW = Math.max(80, box.w - padX * 2);
    const innerH = Math.max(80, box.h - padTop - padBottom);
    const nodeRadius = graph.nodes.length <= 5 ? 25 : graph.nodes.length <= 7 ? 23 : 21;

    const pos = Object.create(null);
    for (const n of graph.nodes) {
      pos[n.id] = {
        x: box.x + padX + n.fx * innerW,
        y: box.y + padTop + n.fy * innerH
      };
    }

    const inTreeSet = new Set(scene.inTree || []);
    const prevInTreeSet = new Set(prev?.inTree || []);
    const edgeWeights = scene.edgeWeights || {};
    const pathTrace = scene.pathTrace || null;
    const prevPathTrace = prev?.pathTrace || null;
    const pathNodeSet = new Set(pathTrace?.visitedNodes || []);
    const prevPathNodeSet = new Set(prevPathTrace?.visitedNodes || []);
    const pathEdges = pathTrace?.edges || [];
    const prevPathEdges = prevPathTrace?.edges || [];
    const candEdges = scene.candidateEdges || [];
    const treeEdges = scene.treeEdges || [];
    const prevTreeEdges = prev?.treeEdges || [];

    const baseDimNow = Boolean(pathTrace && pathTrace.visitedNodes?.length > 0);
    const baseDimPrev = Boolean(prevPathTrace && prevPathTrace.visitedNodes?.length > 0);
    const defaultEdgeAlpha = isMorph
      ? gt.lerp(baseDimPrev ? 0.30 : 1, baseDimNow ? 0.30 : 1, ease)
      : (baseDimNow ? 0.30 : 1);

    // 1. Undirected edges + borderless weight pills
    for (const e of graph.edges) {
      const pu = pos[e.u];
      const pv = pos[e.v];
      if (!pu || !pv) continue;

      const midX = (pu.x + pv.x) / 2;
      const midY = (pu.y + pv.y) / 2;

      const matchedPath = pathEdges.find(([a, b]) => sameEdge(a, b, e.u, e.v));
      const inPath = Boolean(matchedPath);
      const wasPath = prevPathEdges.some(([a, b]) => sameEdge(a, b, e.u, e.v));
      const inFinalTree = treeEdges.some(([p, c]) => sameEdge(p, c, e.u, e.v));
      const wasFinalTree = prevTreeEdges.some(([p, c]) => sameEdge(p, c, e.u, e.v));
      const inCand = candEdges.some(([a, b]) => sameEdge(a, b, e.u, e.v));
      const isActive = Boolean(scene.activeEdge && sameEdge(scene.activeEdge[0], scene.activeEdge[1], e.u, e.v));
      const isRejectedCycle = isActive && scene.alreadyVisited && !inFinalTree;

      let color = theme.PTR_BLUE;
      let lineWidth = 2.5;
      let edgeAlpha = defaultEdgeAlpha;
      let dashed = false;

      if (inPath) {
        color = theme.PTR_BLUE;
        lineWidth = 5.6;
        edgeAlpha = 1;
      } else if (isRejectedCycle) {
        color = theme.DELETE;
        lineWidth = 4.0;
        dashed = true;
        edgeAlpha = isMorph ? ease : 0.95;
      } else if (isActive || inCand) {
        color = theme.PATH_EDGE;
        lineWidth = isActive ? 5.0 : 4.0;
        edgeAlpha = 1;
      } else if (inFinalTree) {
        color = theme.RED;
        lineWidth = 4.2;
        edgeAlpha = baseDimNow ? (isMorph && !baseDimPrev ? gt.lerp(1, 0.38, ease) : 0.38) : 1;
      }

      if (inPath && isMorph && !wasPath) {
        out.backConnectors.push({
          route: 'line',
          x1: pu.x,
          y1: pu.y,
          x2: pv.x,
          y2: pv.y,
          color: inFinalTree ? theme.RED : theme.PTR_BLUE,
          lineWidth: inFinalTree ? 4.2 : 2.5,
          roundCap: true,
          alpha: 0.38
        });
        const prog = gt.easeOutCubic(t);
        const [childId, parentId] = matchedPath;
        const pc = pos[childId] || pu;
        const pp = pos[parentId] || pv;
        out.backConnectors.push({
          route: 'line',
          x1: pc.x,
          y1: pc.y,
          x2: gt.lerp(pc.x, pp.x, prog),
          y2: gt.lerp(pc.y, pp.y, prog),
          color: theme.PTR_BLUE,
          lineWidth: 5.6,
          showHead: false,
          roundCap: true,
          alpha: 1
        });
      } else {
        if (dashed) {
          out.backConnectors.push({
            route: 'line',
            x1: pu.x,
            y1: pu.y,
            x2: pv.x,
            y2: pv.y,
            color: theme.PTR_BLUE,
            lineWidth: 2.5,
            roundCap: true,
            alpha: defaultEdgeAlpha
          });
        }
        if (inFinalTree && !wasFinalTree && isMorph && !inPath) {
          const [pId, cId] = treeEdges.find(([p, c]) => sameEdge(p, c, e.u, e.v));
          const pf = pos[pId] || pu;
          const pt = pos[cId] || pv;
          const prog = gt.easeOutCubic(t);
          out.backConnectors.push({
            route: 'line',
            x1: pu.x,
            y1: pu.y,
            x2: pv.x,
            y2: pv.y,
            color: theme.PTR_BLUE,
            lineWidth: 2.5,
            roundCap: true,
            alpha: defaultEdgeAlpha
          });
          out.backConnectors.push({
            route: 'line',
            x1: pf.x,
            y1: pf.y,
            x2: gt.lerp(pf.x, pt.x, prog),
            y2: gt.lerp(pf.y, pt.y, prog),
            color: theme.RED,
            lineWidth: 4.2,
            roundCap: true,
            alpha: 1
          });
        } else {
          out.backConnectors.push({
            route: 'line',
            x1: pu.x,
            y1: pu.y,
            x2: pv.x,
            y2: pv.y,
            color,
            lineWidth,
            dashed,
            showHead: false,
            roundCap: !dashed,
            alpha: edgeAlpha
          });
        }
      }

      if (isMorph && wasPath && !inPath) {
        out.backConnectors.push({
          route: 'line',
          x1: pu.x,
          y1: pu.y,
          x2: pv.x,
          y2: pv.y,
          color: theme.PTR_BLUE,
          lineWidth: 5.6,
          roundCap: true,
          alpha: 1 - ease
        });
      }

      const wStr = String(e.w);
      const pillW = Math.max(22, wStr.length * 8 + 10);
      const pillH = 19;
      const pillAlpha = inPath || isActive || inCand || inFinalTree ? 0.96 : (baseDimNow ? 0.48 : 0.96);
      out.overlays.push({
        kind: 'fillRect',
        x: midX - pillW / 2,
        y: midY - pillH / 2,
        w: pillW,
        h: pillH,
        radius: 5,
        fill: inPath
          ? theme.DIST_BADGE_BG
          : isRejectedCycle
            ? theme.INACTIVE_FILL
            : (isActive || inCand ? theme.EMPTY_FILL : theme.PILL_BG),
        stroke: null,
        lineWidth: 0,
        alpha: pillAlpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: midX,
        y: midY + 0.5,
        text: wStr,
        align: 'center',
        baseline: 'middle',
        font: `700 14.5px ${getFonts().codeFamily}`,
        color: inPath
          ? theme.PTR_BLUE
          : isRejectedCycle
            ? theme.DELETE
            : (isActive || inCand ? theme.EMPTY_TEXT : theme.TEXT_DARK),
        alpha: pillAlpha
      });
    }

    // 2. Borderless Vertex Circles changing color smoothly: unseen (green) -> inTree (yellow), labels ALWAYS RED
    for (const n of graph.nodes) {
      const p = pos[n.id];
      const isInTree = inTreeSet.has(n.id);
      const wasInTree = prevInTreeSet.has(n.id);
      const newlyAddedToTree = isMorph && isInTree && !wasInTree;
      const hasEdgeWeight = edgeWeights[n.id] !== undefined;
      const isOnPath = pathNodeSet.has(n.id);
      const wasOnPath = prevPathNodeSet.has(n.id);
      const newlyOnPath = isMorph && isOnPath && !wasOnPath;
      const isPathCurrent = pathTrace?.currentKey === n.id;
      const isCurrent = scene.currentVertex === n.id;
      const isFlashing = scene.flashVertex === n.id;
      const isAlreadyInTreeTarget = Boolean(scene.alreadyVisited && scene.currentExt?.to === n.id);
      const isSource = scene.source === n.id;

      let fill = theme.NODE_VAL_BG;
      if (isOnPath) fill = theme.HANDLE_BG;
      else if (isInTree) fill = theme.GRAPH_VISITED_BG;

      let ringColor = null;
      if (isPathCurrent) ringColor = theme.PTR_BLUE;
      else if (isAlreadyInTreeTarget) ringColor = theme.DELETE;
      else if (isCurrent && !isFlashing) ringColor = theme.RING_FOCUS;

      const label = String(n.id);
      const fontSize = label.length >= 6 ? 12 : label.length >= 4 ? 14 : label.length >= 2 ? 17 : 21;
      const popScale = newlyAddedToTree || newlyOnPath ? 1 + 0.16 * Math.sin(t * Math.PI) : 1;

      if (newlyAddedToTree) {
        out.records.push({
          id: `graph-node-base-${n.id}`,
          shape: 'circle',
          x: p.x,
          y: p.y,
          r: nodeRadius,
          scale: popScale,
          fill: theme.NODE_VAL_BG,
          stroke: theme.TRANSPARENT,
          text: '',
          interactive: false
        });
      } else if (newlyOnPath) {
        out.records.push({
          id: `graph-node-base-${n.id}`,
          shape: 'circle',
          x: p.x,
          y: p.y,
          r: nodeRadius,
          scale: popScale,
          fill: isInTree ? theme.GRAPH_VISITED_BG : theme.NODE_VAL_BG,
          stroke: theme.TRANSPARENT,
          text: '',
          interactive: false
        });
      }

      out.records.push({
        id: `graph-node-${n.id}`,
        shape: 'circle',
        x: p.x,
        y: p.y,
        r: nodeRadius,
        scale: popScale,
        alpha: newlyAddedToTree || newlyOnPath ? ease : 1,
        fill,
        stroke: theme.TRANSPARENT,
        lineWidth: 0,
        ringColor,
        text: newlyAddedToTree || newlyOnPath ? '' : label,
        textColor: theme.VAL_TEXT,
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        interactive: true,
        payload: { vertex: n.id, visited: isInTree }
      });

      if (newlyAddedToTree || newlyOnPath) {
        out.overlays.push({
          kind: 'textLabel',
          x: p.x,
          y: p.y + 1,
          text: label,
          align: 'center',
          baseline: 'middle',
          font: `700 ${Math.round(fontSize * popScale)}px ${getFonts().valueFamily}`,
          color: theme.VAL_TEXT
        });
      }

      if (isFlashing) {
        out.overlays.push({
          kind: 'circleFlash',
          x: p.x,
          y: p.y,
          r: nodeRadius + 4,
          color: theme.PATH_EDGE
        });
      }

      if (hasEdgeWeight) {
        const isJustUpdated = isMorph && scene.updatedDictKey === n.id;
        const wText = String(edgeWeights[n.id]);
        const bw = Math.max(24, wText.length * 8.5 + 10);
        const bh = 18;
        const bx = p.x - bw / 2;
        const by = p.y - nodeRadius - bh - 4 - (isJustUpdated ? (1 - ease) * 8 : 0);

        out.overlays.push({
          kind: 'fillRect',
          x: bx,
          y: by,
          w: bw,
          h: bh,
          radius: 8,
          fill: isOnPath ? theme.PTR_BLUE : theme.SLOT_TAG_BG,
          stroke: null,
          lineWidth: 0,
          alpha: isJustUpdated ? gt.clamp01(0.4 + ease * 0.6) : 0.95
        });
        out.overlays.push({
          kind: 'textLabel',
          x: p.x,
          y: by + bh / 2 + 0.5,
          text: wText,
          align: 'center',
          baseline: 'middle',
          font: `700 12px ${getFonts().codeFamily}`,
          color: theme.TEXT_ON_SOLID
        });
      }

      if (isSource) {
        out.overlays.push({
          kind: 'textLabel',
          x: p.x,
          y: p.y + nodeRadius + 10,
          text: 'src',
          align: 'center',
          baseline: 'alphabetic',
          font: `700 10.5px ${getFonts().valueFamily}`,
          color: theme.RING_FOCUS
        });
      }
    }
  }

  function renderInTreeOrderZone(out, box, scene, theme, anim) {
    const list = scene.inTree || [];
    const totalWeight = Number(scene.totalWeight || 0);
    const caption = list.length > 0
      ? `In Tree (MST order · total = ${totalWeight})`
      : 'In Tree (MST order)';
    gt.renderZoneFrame(out.overlays, box, caption, theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const easeOut = gt.easeOutCubic(t);

    const edgeWeights = scene.edgeWeights || {};
    if (list.length === 0) {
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

    const gap = list.length > 7 ? 8 : 12;
    const chipW = Math.max(40, Math.min(54, Math.floor((box.w - 24 - gap * (list.length - 1)) / list.length)));
    const chipH = 42;
    const totalW = list.length * chipW + (list.length - 1) * gap;
    const startX = box.x + (box.w - totalW) / 2;
    const cy = box.y + box.h / 2 + 2;

    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      const w = edgeWeights[v];
      const isNew = isMorph && scene.newInTree === v;
      const x = startX + i * (chipW + gap);
      const yOff = isNew ? (1 - easeOut) * -14 : 0;
      const alpha = isNew ? gt.clamp01(t * 2.2) : 1;

      out.overlays.push({
        kind: 'fillRect',
        x,
        y: cy - chipH / 2 + yOff,
        w: chipW,
        h: chipH,
        radius: 6,
        fill: theme.GRAPH_VISITED_BG,
        stroke: null,
        lineWidth: 0,
        alpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: x + chipW / 2,
        y: cy - 7 + yOff,
        text: String(v),
        align: 'center',
        baseline: 'middle',
        font: `700 ${String(v).length > 3 ? 12 : 16.5}px ${getFonts().valueFamily}`,
        color: theme.VAL_TEXT,
        alpha
      });
      if (w !== undefined) {
        out.overlays.push({
          kind: 'textLabel',
          x: x + chipW / 2,
          y: cy + 11 + yOff,
          text: `w=${w}`,
          align: 'center',
          baseline: 'middle',
          font: `700 11px ${getFonts().codeFamily}`,
          color: theme.TEXT_MUTED,
          alpha
        });
      }
    }

    gt.renderForwardPathBanner(out, box, scene.pathTrace, prev?.pathTrace, theme, anim);
  }

  function renderSpanningTreeDictZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Dictionary (spanningTree)', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);
    const easeOut = gt.easeOutCubic(t);

    const entries = scene.dictOrder || [];
    const prevEntries = prev?.dictOrder || [];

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
        alpha: 0.7
      });
      return;
    }

    const computeMetrics = count => {
      const topY = box.y + 24;
      const availH = Math.max(40, box.h - 40);
      const gap = count > 12 ? 3 : 6;
      const rowH = count > 0
        ? Math.max(18, Math.min(30, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
        : 28;
      return { topY, rowH, gap };
    };

    const nextM = computeMetrics(entries.length);
    const prevM = computeMetrics(prevEntries.length);

    const rowW = Math.min(150, box.w - 42);
    const rowX = box.x + 8;
    const fontSize = 1.2 * Math.max(11, Math.min(16, Math.round(nextM.rowH * 0.62)));

    const pathKeys = new Set(scene.pathTrace?.dictKeys || []);
    const rowCenters = Object.create(null);

    for (let i = 0; i < entries.length; i++) {
      const { vertex, parent, weight } = entries[i];
      const targetCy = nextM.topY + (i + 0.5) * nextM.rowH + i * nextM.gap;
      const isUpdated = scene.updatedDictKey === vertex;
      const isBrandNew = isMorph && isUpdated && !prevEntries.some(e => e.vertex === vertex);

      let cy = targetCy;
      let alpha = 1;
      if (isBrandNew) {
        cy = gt.lerp(targetCy - 14, targetCy, easeOut);
        alpha = gt.clamp01(t * 2.2);
      } else if (isMorph && i < prevEntries.length) {
        const startCy = prevM.topY + (i + 0.5) * prevM.rowH + i * prevM.gap;
        cy = gt.lerp(startCy, targetCy, ease);
      }

      rowCenters[vertex] = { x: rowX, y: cy, rightX: rowX + rowW };

      const isPathRow = pathKeys.has(vertex);
      const isCurrentKey = scene.pathTrace?.currentKey === vertex;

      if (isPathRow || isCurrentKey || isUpdated) {
        out.overlays.push({
          kind: 'fillRect',
          x: rowX,
          y: cy - nextM.rowH / 2 + 1,
          w: rowW,
          h: nextM.rowH - 2,
          radius: 5,
          fill: isCurrentKey
            ? theme.HANDLE_BG
            : isPathRow
              ? theme.DIST_BADGE_BG
              : theme.EMPTY_FILL,
          stroke: null,
          lineWidth: 0,
          alpha: 0.95
        });
      }

      const segs = [
        { text: String(vertex), color: theme.VAL_TEXT, weight: '700' },
        { kind: 'arrow', color: theme.PTR_BLUE },
        { text: '(', color: theme.TEXT_MUTED, weight: '600' },
        parent === null
          ? { text: 'null', color: theme.TEXT_MUTED, weight: '600' }
          : { text: String(parent), color: theme.VAL_TEXT, weight: '700' },
        { text: ', ', color: theme.TEXT_MUTED, weight: '600' },
        { text: String(weight), color: isUpdated ? theme.POSITIVE_LABEL : theme.TEXT_DARK, weight: '700' },
        { text: ')', color: theme.TEXT_MUTED, weight: '600' }
      ];
      const dictUnitW = measureMonoSegments(1, segs);
      const rowFontSize = Math.max(10, Math.min(fontSize, Math.floor(((rowW - 10) / dictUnitW) * 10) / 10));
      drawMonoSegments(out, rowX + 6, cy + 0.5, rowFontSize, segs, alpha);
    }

    gt.renderDictJumpArrows(
      out,
      box,
      rowCenters,
      scene.pathTrace?.dictJumps || [],
      prev?.pathTrace?.dictJumps || [],
      {
        rowH: nextM.rowH,
        isMorph,
        ease,
        color: theme.PTR_BLUE,
        lineWidth: 2.6,
        head: 10,
        invertOffsets: true,
        fadeRemoved: true
      }
    );
  }

  function buildFrame(prevScene, nextScene, t, viewOpts, theme) {
    const out = gt.createEmptyFrame(domain.PrimLayout.FIXED_BOUNDS);
    const scene = nextScene || prevScene;
    if (!scene) return out;

    const sameGraph = Boolean(
      prevScene &&
        nextScene &&
        prevScene.presetId === nextScene.presetId &&
        prevScene.graph?.nodes?.length === nextScene.graph?.nodes?.length
    );
    const anim = sameGraph && t < 0.999
      ? { prevScene, t, suppressDuringPop: true }
      : { prevScene: null, t: 1, suppressDuringPop: false };

    const zones = domain.PrimLayout.getZones(viewOpts);
    const graph = scene.graph || domain.getPreset(scene.presetId);

    if (zones.showPseudocode && zones.pseudocode) {
      gt.renderPseudocodePanel(
        out,
        zones.pseudocode,
        domain.PRIM_PSEUDOCODE,
        scene,
        theme,
        'Prim Pseudocode',
        anim
      );
    }

    renderPriorityQueueZone(out, zones.pq, zones.edge, scene, theme, anim);
    renderCurrentEdgeSlot(out, zones.edge, scene, theme, anim);
    renderWeightedGraphZone(out, graph, zones.graph, scene, theme, anim);
    renderInTreeOrderZone(out, zones.order, scene, theme, anim);

    if (zones.tree) {
      const treeTheme = { ...theme, HANDLE_ARROW: theme.PTR_BLUE };
      const discoveredKeys = Object.keys(scene.parents || {});
      const treeScene = {
        source: scene.source,
        visited: discoveredKeys,
        treeEdges: scene.treeEdges,
        newVisited: scene.updatedDictKey,
        pathTrace: scene.pathTrace
      };
      const prevTreeScene = anim.prevScene
        ? {
            source: anim.prevScene.source,
            visited: Object.keys(anim.prevScene.parents || {}),
            treeEdges: anim.prevScene.treeEdges,
            newVisited: anim.prevScene.updatedDictKey,
            pathTrace: anim.prevScene.pathTrace
          }
        : null;
      gt.renderSpanningTreeZone(out, zones.tree, treeScene, treeTheme, {
        prevScene: prevTreeScene,
        t: anim.t
      });
    }

    renderSpanningTreeDictZone(out, zones.dict, scene, theme, anim);

    if (out.overlays.some(o => o.kind === 'circleFlash' || o.kind === 'boxFlash')) {
      out.animated = true;
    }

    return out;
  }

  domain.PrimSceneCompiler = gt.createGraphTraversalCompiler(domain.PrimLayout, buildFrame);
})(window);
