(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.kruskal = domains.kruskal || {});
  const gt = AlgoStruct.families.graphTraversal;
  const getFonts = () => core.VISUAL_STANDARD.fonts;
  const quadPoint = gt.quadPoint;

  function sameEdge(a, b, u, v) {
    return (a === u && b === v) || (a === v && b === u);
  }

  function computePqMetrics(box, count) {
    const topY = box.y + 30;
    const bottomY = box.y + box.h - 30;
    const availH = Math.max(40, bottomY - topY);
    const gap = count > 14 ? 2 : count > 9 ? 3 : 5;
    const rowH = count > 0
      ? Math.max(16, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
      : 28;
    return { topY, bottomY, rowH, gap };
  }

  function drawEdgeRow(out, cx, cy, w, h, item, cellFill, theme, fontSize, alpha = 1, isRejected = false) {
    const x = cx - w / 2;
    const y = cy - h / 2;
    out.overlays.push({
      kind: 'fillRect',
      x,
      y,
      w,
      h,
      radius: 5,
      fill: cellFill,
      stroke: null,
      lineWidth: 0,
      alpha
    });

    const badgeFontSize = Math.max(10, Math.min(13.5, Math.round(h * 0.54)));
    const badgeW = Math.min(40, Math.max(24, String(item.weight).length * (badgeFontSize * 0.65) + 10));
    const badgeH = Math.max(14, h - 6);
    const badgeX = x + w - badgeW - 5;

    const leftCenterX = x + (badgeX - x) / 2;
    const vColor = isRejected ? theme.DELETE : theme.VAL_TEXT;
    const segs = [
      { text: String(item.u), color: vColor, weight: '700' },
      { text: '—', color: isRejected ? theme.DELETE : theme.PTR_BLUE, weight: '700' },
      { text: String(item.v), color: vColor, weight: '700' }
    ];
    let fs = fontSize;
    const maxW = Math.max(36, badgeX - x - 10);
    const unitW = gt.measureMonoSegments(1, segs);
    if (unitW > 0) fs = Math.max(9.5, Math.min(fontSize, maxW / unitW));
    const totalW = gt.measureMonoSegments(fs, segs);
    gt.drawMonoSegments(out, leftCenterX - totalW / 2, cy + 0.5, fs, segs, alpha);

    // Weight pill
    out.overlays.push({
      kind: 'fillRect',
      x: badgeX,
      y: cy - badgeH / 2,
      w: badgeW,
      h: badgeH,
      radius: 4,
      fill: isRejected ? theme.DELETE : theme.PILL_BG,
      stroke: null,
      lineWidth: 0,
      alpha
    });
    out.overlays.push({
      kind: 'textLabel',
      x: badgeX + badgeW / 2,
      y: cy + 0.5,
      text: String(item.weight),
      align: 'center',
      baseline: 'middle',
      font: `700 ${badgeFontSize}px ${getFonts().codeFamily}`,
      color: isRejected ? theme.TEXT_ON_SOLID : theme.TEXT_DARK,
      alpha
    });
  }

  function renderPriorityQueueZone(out, pqBox, edgeBox, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, pqBox, 'Priority Queue', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const items = scene.pq || [];
    const prevItems = prev?.pq || [];
    const prevIndexById = new Map();
    prevItems.forEach((it, idx) => prevIndexById.set(it.id, idx));

    const padX = 10;
    const cx = pqBox.x + pqBox.w / 2;
    const cellW = Math.min(170, pqBox.w - padX * 2);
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
      text: 'sorted by weight',
      align: 'center',
      baseline: 'middle',
      font: `600 10px ${getFonts().valueFamily}`,
      color: theme.TEXT_MUTED,
      alpha: 0.85
    });

    const n = items.length;
    const fontSize = Math.max(10.5, Math.min(15, Math.round(nextM.rowH * 0.56)));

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
        alpha: 0.72
      });
    } else {
      for (let i = 0; i < n; i++) {
        const item = items[i];
        const targetCy = nextM.topY + (i + 0.5) * nextM.rowH + i * nextM.gap;
        const isMin = i === 0;
        const isInit = scene.pqAction === 'init';

        let cy = targetCy;
        let alpha = 1;
        if (isMorph && isInit) {
          cy = targetCy + (1 - gt.easeOutCubic(t)) * 22;
          alpha = gt.clamp01(t * 2.2);
        } else if (isMorph && prevIndexById.has(item.id)) {
          const prevIdx = prevIndexById.get(item.id);
          const startCy = prevM.topY + (prevIdx + 0.5) * prevM.rowH + prevIdx * prevM.gap;
          cy = gt.lerp(startCy, targetCy, ease);
        }

        const cellFill = isMin ? theme.DIST_BADGE_BG : theme.INACTIVE_FILL;
        drawEdgeRow(out, cx, cy, cellW, nextM.rowH, item, cellFill, theme, fontSize, alpha);
      }
    }

    // Pop flying arc to Checking box
    if (scene.pqAction === 'pop' && scene.currentEdge && edgeBox) {
      const startY = prevItems.length > 0 ? prevM.topY + 0.5 * prevM.rowH : nextM.topY + 12;
      const sx = cx;
      const sy = Math.max(pqBox.y + 18, startY - 4);
      const ex = edgeBox.x + 8;
      const ey = edgeBox.y + edgeBox.h / 2 - 12;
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
        const destX = edgeBox.x + edgeBox.w / 2;
        const destY = edgeBox.y + edgeBox.h / 2 - 14;
        const fx = quadPoint(cx, (cx + destX) / 2, destX, ease);
        const fy = quadPoint(startY, Math.min(startY, destY) - 42, destY, ease);
        const fw = gt.lerp(cellW, Math.min(124, edgeBox.w - 12), ease);
        const fh = gt.lerp(prevM.rowH, 34, ease);
        drawEdgeRow(
          out,
          fx,
          fy,
          fw,
          fh,
          scene.currentEdge,
          ease < 0.5 ? theme.DIST_BADGE_BG : theme.WARM_CELL_BG,
          theme,
          Math.round(gt.lerp(fontSize, 14.5, ease)),
          0.95
        );
      }
    }
  }

  function renderCheckingZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Checking', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const cx = box.x + box.w / 2;
    const edgeCy = box.y + 42;
    const cur = scene.currentEdge || null;
    const prevEdge = prev?.currentEdge || null;

    if (!cur) {
      if (isMorph && prevEdge) {
        drawEdgeRow(out, cx, edgeCy, box.w - 12, 34, prevEdge, theme.INACTIVE_FILL, theme, 13.5, 1 - ease);
      } else {
        out.overlays.push({
          kind: 'textLabel',
          x: cx,
          y: box.y + box.h / 2,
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

    const isPopFlight = isMorph && scene.pqAction === 'pop' && anim?.suppressDuringPop;
    if (isPopFlight) {
      if (prevEdge) {
        drawEdgeRow(out, cx, edgeCy, box.w - 12, 34, prevEdge, theme.INACTIVE_FILL, theme, 13.5, Math.max(0, 1 - t * 2.4));
      }
      return;
    }

    const isRejected = scene.alreadyConnected === true || scene.accepted === false;
    const isAccepted = scene.accepted === true;
    const fill = isRejected
      ? theme.EMPTY_FILL
      : (isAccepted ? theme.NODE_VAL_BG : theme.WARM_CELL_BG);
    const alpha = isMorph && !prevEdge ? ease : 1;

    drawEdgeRow(out, cx, edgeCy, box.w - 10, 34, cur, fill, theme, 13.5, alpha, isRejected);

    if (scene.findU && scene.findV) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: edgeCy + 34,
        text: `find(${scene.findU.vertex}) = ${scene.findU.root}`,
        align: 'center',
        baseline: 'middle',
        maxWidth: box.w - 8,
        font: `600 11.5px ${getFonts().codeFamily}`,
        color: theme.TEXT_DARK,
        alpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: edgeCy + 52,
        text: `find(${scene.findV.vertex}) = ${scene.findV.root}`,
        align: 'center',
        baseline: 'middle',
        maxWidth: box.w - 8,
        font: `600 11.5px ${getFonts().codeFamily}`,
        color: theme.TEXT_DARK,
        alpha
      });
    }

    if (isRejected) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: edgeCy + 78,
        text: '✗ Cycle (skip)',
        align: 'center',
        baseline: 'middle',
        maxWidth: box.w - 8,
        font: `700 12px ${getFonts().valueFamily}`,
        color: theme.DELETE,
        alpha
      });
    } else if (isAccepted) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: edgeCy + 78,
        text: scene.unionInfo ? `✓ Merged (${scene.unionInfo.loser}→${scene.unionInfo.winner})` : '✓ Accept edge',
        align: 'center',
        baseline: 'middle',
        maxWidth: box.w - 8,
        font: `700 11.5px ${getFonts().valueFamily}`,
        color: theme.POSITIVE_LABEL,
        alpha
      });
    }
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

    const mstSet = new Set((scene.mstEdges || []).map(e => domain.canonicalEdgeKey(e.u, e.v)));
    const prevMstSet = new Set((prev?.mstEdges || []).map(e => domain.canonicalEdgeKey(e.u, e.v)));
    const rejSet = new Set((scene.rejectedEdges || []).map(e => domain.canonicalEdgeKey(e.u, e.v)));
    const activeKey = scene.activeEdge ? domain.canonicalEdgeKey(scene.activeEdge[0], scene.activeEdge[1]) : null;

    const connectedVerts = new Set();
    for (const e of scene.mstEdges || []) {
      connectedVerts.add(e.u);
      connectedVerts.add(e.v);
    }
    const prevConnectedVerts = new Set();
    for (const e of prev?.mstEdges || []) {
      prevConnectedVerts.add(e.u);
      prevConnectedVerts.add(e.v);
    }

    // 1. Undirected edges + borderless weight pills (matching Prim MST)
    for (const e of graph.edges) {
      const pu = pos[e.u];
      const pv = pos[e.v];
      if (!pu || !pv) continue;

      const ek = domain.canonicalEdgeKey(e.u, e.v);
      const inMst = mstSet.has(ek);
      const wasMst = prevMstSet.has(ek);
      const isActive = ek === activeKey;
      const isRejectedNow = isActive && (scene.alreadyConnected || scene.accepted === false) && !inMst;
      const wasRejected = rejSet.has(ek) && !isActive && !inMst;

      let color = theme.PTR_BLUE;
      let lineWidth = 2.5;
      let alpha = 0.86;
      let dashed = false;

      if (isRejectedNow) {
        color = theme.DELETE;
        lineWidth = 4.2;
        dashed = true;
        alpha = isMorph ? ease : 0.98;
      } else if (isActive && !inMst) {
        color = theme.PATH_EDGE;
        lineWidth = 4.8;
        alpha = 1;
      } else if (inMst) {
        color = theme.RED;
        lineWidth = 4.4;
        alpha = 1;
      } else if (wasRejected) {
        color = theme.DELETE;
        lineWidth = 2.2;
        dashed = true;
        alpha = 0.42;
      }

      if (inMst && !wasMst && isMorph) {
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
          alpha: 0.72
        });
        out.backConnectors.push({
          route: 'line',
          x1: pu.x,
          y1: pu.y,
          x2: gt.lerp(pu.x, pv.x, prog),
          y2: gt.lerp(pu.y, pv.y, prog),
          color: theme.RED,
          lineWidth: 4.4,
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
          alpha
        });
      }

      const midX = (pu.x + pv.x) / 2;
      const midY = (pu.y + pv.y) / 2;
      const wStr = String(e.w);
      const pillW = Math.max(22, wStr.length * 8 + 10);
      const pillH = 19;
      out.overlays.push({
        kind: 'fillRect',
        x: midX - pillW / 2,
        y: midY - pillH / 2,
        w: pillW,
        h: pillH,
        radius: 5,
        fill: isRejectedNow
          ? theme.INACTIVE_FILL
          : (isActive && !inMst ? theme.EMPTY_FILL : theme.PILL_BG),
        stroke: null,
        lineWidth: 0,
        alpha: wasRejected ? 0.65 : 0.96
      });
      out.overlays.push({
        kind: 'textLabel',
        x: midX,
        y: midY + 0.5,
        text: wStr,
        align: 'center',
        baseline: 'middle',
        font: `700 14.5px ${getFonts().codeFamily}`,
        color: isRejectedNow
          ? theme.DELETE
          : (isActive && !inMst ? theme.EMPTY_TEXT : (wasRejected ? theme.TEXT_MUTED : theme.TEXT_DARK)),
        alpha: wasRejected ? 0.72 : 0.98
      });
    }

    // 2. Borderless Vertex Circles: singleton (green) -> joined in MST (yellow), labels RED (matching Prim MST)
    const hlSet = new Set(scene.highlightVerts || []);
    const flashSet = new Set(scene.flashVerts || []);
    for (const n of graph.nodes) {
      const p = pos[n.id];
      const inTree = connectedVerts.has(n.id);
      const wasInTree = prevConnectedVerts.has(n.id);
      const newlyJoined = isMorph && inTree && !wasInTree;
      const isHighlighted = hlSet.has(n.id);
      const isFlashing = flashSet.has(n.id);

      const fill = inTree ? theme.GRAPH_VISITED_BG : theme.NODE_VAL_BG;
      let ringColor = null;
      if (scene.alreadyConnected && isHighlighted) ringColor = theme.DELETE;
      else if (isHighlighted && !isFlashing) ringColor = theme.RING_FOCUS;

      const label = String(n.id);
      const fontSize = label.length >= 6 ? 12 : label.length >= 4 ? 14 : label.length >= 2 ? 17 : 21;
      const popScale = newlyJoined ? 1 + 0.16 * Math.sin(t * Math.PI) : 1;

      if (newlyJoined) {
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
      }

      out.records.push({
        id: `graph-node-${n.id}`,
        shape: 'circle',
        x: p.x,
        y: p.y,
        r: nodeRadius,
        scale: popScale,
        alpha: newlyJoined ? ease : 1,
        fill,
        stroke: theme.TRANSPARENT,
        ringColor,
        text: newlyJoined ? '' : label,
        textColor: theme.VAL_TEXT,
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        interactive: false
      });

      if (newlyJoined) {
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
          r: nodeRadius + 2
        });
      }
    }
  }

  function renderMstOrderZone(out, box, scene, theme, anim) {
    const title = scene.isForestResult
      ? `MSF Edges (Total weight: ${scene.totalWeight})`
      : `MST Edges (Total weight: ${scene.totalWeight})`;
    gt.renderZoneFrame(out.overlays, box, title, theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const edges = scene.mstEdges || [];
    if (edges.length === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: '(no MST edges accepted yet)',
        align: 'center',
        baseline: 'middle',
        font: `italic 13px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.72
      });
      return;
    }

    const len = edges.length;
    const padX = 14;
    const availW = box.w - padX * 2;
    const gap = 8;
    const chipW = Math.max(54, Math.min(78, Math.floor((availW - gap * Math.max(0, len - 1)) / Math.max(1, len))));
    const chipH = 44;
    const totalW = len * chipW + Math.max(0, len - 1) * gap;
    const startX = box.x + (box.w - totalW) / 2;
    const chipY = box.y + (box.h - chipH) / 2;
    const prevLen = prev?.mstEdges?.length || 0;

    for (let i = 0; i < len; i++) {
      const e = edges[i];
      const rx = startX + i * (chipW + gap);
      const isNew = isMorph && i >= prevLen;
      const alpha = isNew ? ease : 1;
      const ry = isNew ? chipY + (1 - gt.easeOutCubic(t)) * 12 : chipY;

      out.overlays.push({
        kind: 'fillRect',
        x: rx,
        y: ry,
        w: chipW,
        h: chipH,
        radius: 7,
        fill: theme.GRAPH_VISITED_BG,
        stroke: null,
        lineWidth: 0,
        alpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: rx + chipW / 2,
        y: ry + 16,
        text: `${e.u}—${e.v}`,
        align: 'center',
        baseline: 'middle',
        font: `700 13.5px ${getFonts().codeFamily}`,
        color: theme.VAL_TEXT,
        alpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: rx + chipW / 2,
        y: ry + 33,
        text: `w=${e.weight}`,
        align: 'center',
        baseline: 'middle',
        font: `600 11px ${getFonts().codeFamily}`,
        color: theme.TEXT_MUTED,
        alpha
      });
    }
  }

  function renderComponentsZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Disjoint Sets', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const comps = scene.components || [];
    const headerH = 26;
    out.overlays.push({
      kind: 'textLabel',
      x: box.x + box.w / 2,
      y: box.y + 14,
      text: `${comps.length} ${comps.length === 1 ? 'component' : 'components'}`,
      align: 'center',
      baseline: 'middle',
      font: `600 11.5px ${getFonts().codeFamily}`,
      color: theme.PTR_BLUE
    });

    if (comps.length === 0) return;

    const topY = box.y + headerH + 6;
    const bottomY = box.y + box.h - 12;
    const availH = Math.max(60, bottomY - topY);
    const gap = 8;
    const cardH = Math.max(36, Math.min(62, Math.floor((availH - gap * (comps.length - 1)) / comps.length)));

    const unionWinner = scene.unionInfo?.winner || null;
    const findRootSet = new Set();
    if (scene.findU?.root) findRootSet.add(scene.findU.root);
    if (scene.findV?.root) findRootSet.add(scene.findV.root);

    for (let i = 0; i < comps.length; i++) {
      const c = comps[i];
      const ry = topY + i * (cardH + gap);
      const isWinner = c.root === unionWinner;
      const isCycleHit = Boolean(scene.alreadyConnected && findRootSet.has(c.root));
      const isQueryRoot = !isCycleHit && findRootSet.has(c.root);

      const fill = isCycleHit
        ? theme.EMPTY_FILL
        : (isWinner ? theme.NODE_VAL_BG : (isQueryRoot ? theme.WARM_CELL_BG : theme.INACTIVE_FILL));

      out.overlays.push({
        kind: 'fillRect',
        x: box.x + 8,
        y: ry,
        w: box.w - 16,
        h: cardH,
        radius: 8,
        fill,
        stroke: null,
        lineWidth: 0,
        alpha: isMorph && isWinner ? Math.max(0.75, ease) : 1
      });

      out.overlays.push({
        kind: 'textLabel',
        x: box.x + 16,
        y: ry + Math.round(cardH * 0.34),
        text: `root: ${c.root}`,
        align: 'left',
        baseline: 'middle',
        font: `700 11.5px ${getFonts().codeFamily}`,
        color: isCycleHit ? theme.DELETE : theme.PTR_BLUE
      });

      const membersStr = `{ ${c.members.join(', ')} }`;
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + 16,
        y: ry + Math.round(cardH * 0.70),
        text: membersStr,
        align: 'left',
        baseline: 'middle',
        maxWidth: box.w - 32,
        font: `700 12.5px ${getFonts().codeFamily}`,
        color: theme.VAL_TEXT
      });
    }
  }

  function renderParentDictZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Dictionary (parent)', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const verts = scene.vertices || [];
    const parent = scene.parent || {};
    const prevParent = prev?.parent || {};
    const hasVerdict = Boolean(scene.completed);
    const verdictH = hasVerdict ? 74 : 0;
    const topY = box.y + 18;
    const listBottom = box.y + box.h - (hasVerdict ? verdictH + 14 : 12);

    if (verts.length === 0) return;

    const availH = Math.max(40, listBottom - topY);
    const count = verts.length;
    const gap = count > 10 ? 3 : 6;
    const rowH = Math.max(18, Math.min(30, Math.floor((availH - gap * Math.max(0, count - 1)) / count)));
    const fontSize = Math.max(12, Math.min(16, Math.round(rowH * 0.56)));

    const rowX = box.x + 10;
    const rowW = box.w - 20;
    const findSet = new Set([
      ...(scene.findU?.path || []),
      ...(scene.findV?.path || [])
    ]);

    for (let i = 0; i < count; i++) {
      const v = verts[i];
      const p = parent[v] ?? v;
      const isRoot = p === v;
      const isChanged = scene.changedParentKey === v || (isMorph && prevParent[v] !== p);
      const onFind = findSet.has(v);
      const cy = topY + (i + 0.5) * rowH + i * gap;

      if (isChanged || onFind) {
        out.overlays.push({
          kind: 'fillRect',
          x: rowX,
          y: cy - rowH / 2 + 1,
          w: rowW,
          h: rowH - 2,
          radius: 5,
          fill: isChanged ? theme.NODE_VAL_BG : (scene.alreadyConnected ? theme.EMPTY_FILL : theme.WARM_CELL_BG),
          stroke: null,
          lineWidth: 0,
          alpha: isChanged && isMorph ? ease : 0.92
        });
      }

      out.overlays.push({
        kind: 'textLabel',
        x: rowX + 26,
        y: cy + 0.5,
        text: v,
        align: 'center',
        baseline: 'middle',
        font: `700 ${fontSize}px ${getFonts().codeFamily}`,
        color: theme.VAL_TEXT
      });

      gt.drawInlineArrow(
        out.topConnectors,
        rowX + 54,
        cy + 0.5,
        rowX + 86,
        fontSize,
        theme.PTR_BLUE,
        1
      );

      out.overlays.push({
        kind: 'textLabel',
        x: rowX + 100,
        y: cy + 0.5,
        text: p,
        align: 'left',
        baseline: 'middle',
        font: `700 ${fontSize}px ${getFonts().codeFamily}`,
        color: isRoot ? theme.POSITIVE_LABEL : theme.VAL_TEXT
      });

      if (isRoot) {
        out.overlays.push({
          kind: 'textLabel',
          x: rowX + rowW - 8,
          y: cy + 0.5,
          text: 'root',
          align: 'right',
          baseline: 'middle',
          font: `600 10.5px ${getFonts().codeFamily}`,
          color: theme.TEXT_MUTED
        });
      }
    }

    if (hasVerdict) {
      const vy = box.y + box.h - verdictH - 6;
      const isMsf = Boolean(scene.isForestResult);
      const alpha = isMorph && !prev?.completed ? ease : 1;
      out.overlays.push({
        kind: 'fillRect',
        x: rowX,
        y: vy,
        w: rowW,
        h: verdictH,
        radius: 8,
        fill: isMsf ? theme.WARM_CELL_BG : theme.NODE_VAL_BG,
        stroke: null,
        lineWidth: 0,
        alpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: vy + 24,
        text: isMsf ? 'MSF Complete' : 'MST Complete',
        align: 'center',
        baseline: 'middle',
        font: `700 14.5px ${getFonts().valueFamily}`,
        color: isMsf ? theme.TEXT_DARK : theme.POSITIVE_LABEL,
        alpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: vy + 49,
        text: `Weight = ${scene.totalWeight} (${(scene.mstEdges || []).length}E)`,
        align: 'center',
        baseline: 'middle',
        maxWidth: rowW - 14,
        font: `700 12.5px ${getFonts().codeFamily}`,
        color: theme.TEXT_DARK,
        alpha
      });
    }
  }

  function buildFrame(prevScene, nextScene, t, viewOpts, theme) {
    const out = gt.createEmptyFrame(domain.KruskalLayout.FIXED_BOUNDS);
    const scene = nextScene || prevScene;
    if (!scene) return out;

    const sameGraph = Boolean(prevScene && nextScene && prevScene.presetId === nextScene.presetId);
    const anim = sameGraph && t < 0.999
      ? { prevScene, t, suppressDuringPop: true }
      : { prevScene: null, t: 1, suppressDuringPop: false };

    const zones = domain.KruskalLayout.getZones(viewOpts);
    const graph = scene.customGraph || domain.getPreset(scene.presetId);

    if (zones.showPseudocode && zones.pseudocode) {
      gt.renderPseudocodePanel(
        out,
        zones.pseudocode,
        domain.KRUSKAL_PSEUDOCODE,
        scene,
        theme,
        'Kruskal MST Pseudocode',
        anim
      );
    }

    renderPriorityQueueZone(out, zones.pq, zones.edge, scene, theme, anim);
    renderCheckingZone(out, zones.edge, scene, theme, anim);
    renderWeightedGraphZone(out, graph, zones.graph, scene, theme, anim);
    renderMstOrderZone(out, zones.order, scene, theme, anim);
    renderComponentsZone(out, zones.components, scene, theme, anim);
    renderParentDictZone(out, zones.dict, scene, theme, anim);

    if (out.overlays.some(o => o.kind === 'circleFlash' || o.kind === 'boxFlash')) {
      out.animated = true;
    }

    return out;
  }

  domain.KruskalSceneCompiler = gt.createGraphTraversalCompiler(domain.KruskalLayout, buildFrame);
})(globalThis);
