(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.isforest = domains.isforest || {});
  const gt = AlgoStruct.families.graphTraversal;
  const getFonts = () => core.VISUAL_STANDARD.fonts;

  function computeNodePositions(nodes, box, radius = 20) {
    const pos = Object.create(null);
    if (!nodes || nodes.length === 0) return pos;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }

    const padX = Math.max(36, radius + 18);
    const padY = Math.max(36, radius + 18);
    const availW = Math.max(20, box.w - padX * 2);
    const availH = Math.max(20, box.h - padY * 2);
    const spanX = maxX - minX;
    const spanY = maxY - minY;

    for (const n of nodes) {
      const nx = spanX > 1e-6 ? (n.x - minX) / spanX : 0.5;
      const ny = spanY > 1e-6 ? (n.y - minY) / spanY : 0.5;
      pos[n.id] = {
        x: box.x + padX + nx * availW,
        y: box.y + padY + ny * availH
      };
    }
    return pos;
  }

  function renderUnprocessedSetZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Unprocessed (Set)', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const items = scene.unprocessed || [];
    const prevItems = prev?.unprocessed || [];
    const removedSet = new Set(scene.removedFromUnprocessed || []);

    const setCountY = box.y + box.h - 14;
    const contentTop = box.y + 16;
    const contentBottom = setCountY - 14;
    const cx = box.x + box.w / 2;
    const cyMid = (contentTop + contentBottom) / 2;

    if (items.length === 0 && (!isMorph || prevItems.length === 0)) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: cyMid - 4,
        text: '∅',
        align: 'center',
        baseline: 'middle',
        font: `700 28px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.85
      });
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: setCountY,
        text: '|unprocessed| = 0',
        align: 'center',
        baseline: 'middle',
        font: `600 12px ${getFonts().codeFamily}`,
        color: theme.TEXT_MUTED
      });
      return;
    }

    const layoutSetChips = list => {
      const len = list.length;
      if (len === 0) return { coords: [], chipW: 32, chipH: 32, rows: 0 };
      const availW = box.w - 58;
      const maxPerRow = Math.max(1, Math.min(len, Math.floor((availW + 8) / 40)));
      const rows = Math.ceil(len / maxPerRow);
      const perRow = Math.ceil(len / rows);
      const gapX = perRow > 7 ? 6 : 8;
      const gapY = 8;
      const chipW = Math.max(26, Math.min(36, Math.floor((availW - gapX * Math.max(0, perRow - 1)) / Math.max(1, perRow))));
      const availH = Math.max(30, contentBottom - contentTop);
      const chipH = Math.max(24, Math.min(34, Math.floor((availH - gapY * Math.max(0, rows - 1)) / rows)));
      const totalH = rows * chipH + (rows - 1) * gapY;
      const startY = contentTop + (availH - totalH) / 2;
      const coords = Object.create(null);
      for (let i = 0; i < len; i++) {
        const r = Math.floor(i / perRow);
        const c = i % perRow;
        const rowLen = r === rows - 1 ? len - r * perRow : perRow;
        const rowW = rowLen * chipW + (rowLen - 1) * gapX;
        coords[list[i]] = {
          x: cx - rowW / 2 + c * (chipW + gapX),
          y: startY + r * (chipH + gapY)
        };
      }
      return { coords, chipW, chipH, rows };
    };

    const nextL = layoutSetChips(items);
    const prevL = layoutSetChips(prevItems);

    // Curly braces framing the Set { ... }
    /*
    const braceH = Math.max(36, (items.length > 0 ? nextL.rows : prevL.rows) * 38);
    const braceFontSize = Math.min(54, Math.max(34, braceH * 0.72));
    out.overlays.push({
      kind: 'textLabel',
      x: box.x + 14,
      y: cyMid,
      text: '{',
      align: 'center',
      baseline: 'middle',
      font: `500 ${braceFontSize}px ${getFonts().codeFamily}`,
      color: theme.PTR_BLUE,
      alpha: 0.85
    });
    out.overlays.push({
      kind: 'textLabel',
      x: box.x + box.w - 14,
      y: cyMid,
      text: '}',
      align: 'center',
      baseline: 'middle',
      font: `500 ${braceFontSize}px ${getFonts().codeFamily}`,
      color: theme.PTR_BLUE,
      alpha: 0.85
    });
    */

    // Fading out vertices just removed from the set (leaving green -> component)
    if (isMorph) {
      for (const v of prevItems) {
        if (items.includes(v)) continue;
        const p = prevL.coords[v];
        if (!p) continue;
        const exitAlpha = Math.max(0, 1 - t * 1.45);
        const exitY = p.y - gt.easeOutCubic(t) * 14;
        out.overlays.push({
          kind: 'fillRect',
          x: p.x,
          y: exitY,
          w: prevL.chipW,
          h: prevL.chipH,
          radius: 7,
          fill: removedSet.has(v) ? theme.GRAPH_VISITED_BG : theme.NODE_VAL_BG,
          stroke: null,
          lineWidth: 0,
          alpha: exitAlpha
        });
        out.overlays.push({
          kind: 'textLabel',
          x: p.x + prevL.chipW / 2,
          y: exitY + prevL.chipH / 2 + 0.5,
          text: v,
          align: 'center',
          baseline: 'middle',
          font: `700 ${Math.max(13, Math.round(prevL.chipH * 0.56))}px ${getFonts().valueFamily}`,
          color: theme.VAL_TEXT,
          alpha: exitAlpha
        });
      }
    }

    // Active unprocessed vertices in green
    const fontSize = Math.max(13, Math.min(18, Math.round(nextL.chipH * 0.56)));
    for (const v of items) {
      const target = nextL.coords[v];
      if (!target) continue;
      let rx = target.x;
      let ry = target.y;
      if (isMorph && prevL.coords[v]) {
        rx = gt.lerp(prevL.coords[v].x, target.x, ease);
        ry = gt.lerp(prevL.coords[v].y, target.y, ease);
      }
      const isSeed = scene.currentVertex === v;
      out.overlays.push({
        kind: 'fillRect',
        x: rx,
        y: ry,
        w: nextL.chipW,
        h: nextL.chipH,
        radius: 7,
        fill: theme.NODE_VAL_BG,
        stroke: null,
        lineWidth: 0,
        alpha: 1
      });
      if (isSeed) {
        out.overlays.push({
          kind: 'circleFlash',
          x: rx + nextL.chipW / 2,
          y: ry + nextL.chipH / 2,
          r: Math.min(nextL.chipW, nextL.chipH) * 0.55
        });
      }
      out.overlays.push({
        kind: 'textLabel',
        x: rx + nextL.chipW / 2,
        y: ry + nextL.chipH / 2 + 0.5,
        text: v,
        align: 'center',
        baseline: 'middle',
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        color: theme.VAL_TEXT
      });
    }

    out.overlays.push({
      kind: 'textLabel',
      x: cx,
      y: setCountY,
      text: `|unprocessed| = ${items.length}`,
      align: 'center',
      baseline: 'middle',
      font: `600 12px ${getFonts().codeFamily}`,
      color: theme.TEXT_MUTED
    });
  }

  function renderComponentsZone(out, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Components & Verdict', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    const comps = scene.components || [];
    const hasVerdict = scene.verdict === true || scene.verdict === false;
    const verdictH = hasVerdict ? 32 : 0;
    const listAvailH = Math.max(24, box.h - 14 - (hasVerdict ? verdictH + 8 : 0));

    if (comps.length === 0 && !hasVerdict) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: '(none checked yet)',
        align: 'center',
        baseline: 'middle',
        font: `italic 12.5px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.72
      });
      return;
    }

    const rowGap = 5;
    const count = comps.length;
    const rowH = count > 0
      ? Math.max(18, Math.min(26, Math.floor((listAvailH - rowGap * Math.max(0, count - 1)) / count)))
      : 24;
    const fontSize = Math.max(10.5, Math.min(12.5, Math.round(rowH * 0.52)));
    const prevCount = prev?.components?.length || 0;

    for (let i = 0; i < count; i++) {
      const c = comps[i];
      const ry = box.y + 8 + i * (rowH + rowGap);
      const isNew = isMorph && i >= prevCount;
      const alpha = isNew ? ease : 1;
      const rowFill = c.isTree ? theme.DIST_BADGE_BG : theme.EMPTY_FILL;
      const badgeColor = c.isTree ? theme.POSITIVE_LABEL : theme.DELETE;

      out.overlays.push({
        kind: 'fillRect',
        x: box.x + 8,
        y: ry,
        w: box.w - 16,
        h: rowH,
        radius: 6,
        fill: rowFill,
        stroke: null,
        lineWidth: 0,
        alpha
      });

      const vertsText = c.vertices.length <= 5
        ? `{${c.vertices.join(',')}}`
        : `{${c.vertices.slice(0, 4).join(',')},…}`;

      out.overlays.push({
        kind: 'textLabel',
        x: box.x + 16,
        y: ry + rowH / 2 + 0.5,
        text: `C${c.index}: ${vertsText}`,
        align: 'left',
        baseline: 'middle',
        maxWidth: box.w * 0.44,
        font: `700 ${fontSize}px ${getFonts().codeFamily}`,
        color: theme.TEXT_DARK,
        alpha
      });

      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w - 16,
        y: ry + rowH / 2 + 0.5,
        text: `|V|=${c.vertices.length}, |E|=${c.edgeCount} · ${c.isTree ? '✓ Tree' : '✗ Cycle'}`,
        align: 'right',
        baseline: 'middle',
        maxWidth: box.w * 0.5,
        font: `700 ${fontSize}px ${getFonts().codeFamily}`,
        color: badgeColor,
        alpha
      });
    }

    if (hasVerdict) {
      const vy = box.y + box.h - verdictH - 6;
      const isTrue = scene.verdict === true;
      const alpha = isMorph && prev?.verdict !== scene.verdict ? ease : 1;
      out.overlays.push({
        kind: 'fillRect',
        x: box.x + 8,
        y: vy,
        w: box.w - 16,
        h: verdictH,
        radius: 7,
        fill: isTrue ? theme.NODE_VAL_BG : theme.EMPTY_FILL,
        stroke: null,
        lineWidth: 0,
        alpha
      });
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: vy + verdictH / 2 + 0.5,
        text: isTrue
          ? `✓ Forest (true · ${comps.length} ${comps.length === 1 ? 'tree' : 'trees'})`
          : `✗ Not a Forest (false · cycle in C${comps.length})`,
        align: 'center',
        baseline: 'middle',
        maxWidth: box.w - 28,
        font: `700 13px ${getFonts().valueFamily}`,
        color: isTrue ? theme.POSITIVE_LABEL : theme.DELETE,
        alpha
      });
    }
  }

  function renderMainGraphZone(out, graph, box, scene, theme, anim) {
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
    const radius = n >= 14 ? 17 : n >= 9 ? 21 : 23;
    const pos = computeNodePositions(nodes, box, radius);

    const visitedSet = new Set(scene.visited || []);
    const prevVisitedSet = new Set(prev?.visited || []);
    const newlyVisitedOrder = scene.newlyVisited || [];
    const newlyVisitedIndex = Object.create(null);
    newlyVisitedOrder.forEach((v, idx) => {
      newlyVisitedIndex[v] = idx;
    });

    const activeCompVerts = new Set(scene.activeComponentVertices || []);
    const activeEdgeSet = new Set((scene.activeComponentEdges || []).map(([u, v]) => gt.edgeKey(u, v)));
    const prevActiveEdgeSet = new Set((prev?.activeComponentEdges || []).map(([u, v]) => gt.edgeKey(u, v)));
    const cycleEdgeSet = new Set((scene.cycleEdges || []).map(([u, v]) => gt.edgeKey(u, v)));

    // Precompute validated tree edges so completed tree components stay subtly marked
    const treeEdgeKeys = new Set();
    const cycleCompVerts = new Set();
    const treeCompVerts = new Set();
    for (const c of scene.components || []) {
      const targetSet = c.isTree ? treeCompVerts : cycleCompVerts;
      for (const v of c.vertices) targetSet.add(v);
    }
    for (const [u, v] of edges) {
      if (treeCompVerts.has(u) && treeCompVerts.has(v)) {
        treeEdgeKeys.add(gt.edgeKey(u, v));
      }
    }

    // Draw edges
    for (const [u, v] of edges) {
      const p1 = pos[u];
      const p2 = pos[v];
      if (!p1 || !p2) continue;
      const ek = gt.edgeKey(u, v);
      const isCycle = cycleEdgeSet.has(ek);
      const isActiveEdge = activeEdgeSet.has(ek);
      const wasActiveEdge = prevActiveEdgeSet.has(ek);
      const isValidatedTreeEdge = treeEdgeKeys.has(ek) && !isActiveEdge;

      let color = theme.PTR_BLUE;
      let lineWidth = 2.8;
      let alpha = 0.85;

      if (isCycle) {
        color = theme.DELETE;
        lineWidth = 4.6;
        alpha = 1;
      } else if (isActiveEdge) {
        color = theme.PATH_EDGE;
        lineWidth = 4.2;
        alpha = isMorph && !wasActiveEdge ? gt.clamp01(t * 1.6) : 1;
      } else if (isValidatedTreeEdge) {
        color = theme.POSITIVE_LABEL;
        lineWidth = 3.4;
        alpha = 0.9;
      }

      if (isActiveEdge && isMorph && !wasActiveEdge) {
        out.backConnectors.push({
          route: 'line',
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          color: theme.PTR_BLUE,
          lineWidth: 2.8,
          roundCap: true,
          alpha: 0.75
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

    // Draw vertices (unprocessed = green NODE_VAL_BG, component = yellow GRAPH_VISITED_BG)
    const fontSize = n >= 14 ? 16 : 20;
    for (const node of nodes) {
      const p = pos[node.id];
      const isVisited = visitedSet.has(node.id);
      const wasVisited = prevVisitedSet.has(node.id);
      const newlyVisited = isMorph && isVisited && !wasVisited;
      const isInActiveComp = activeCompVerts.has(node.id);
      const isInCycleComp = cycleCompVerts.has(node.id);
      const isCurrent = scene.currentVertex === node.id;

      // Gentle staggered wave progress inside single-step DFT/BFT extraction
      let localEase = ease;
      if (newlyVisited && newlyVisitedOrder.length > 1) {
        const idx = newlyVisitedIndex[node.id] ?? 0;
        const delay = (idx / Math.max(1, newlyVisitedOrder.length - 1)) * 0.42;
        const span = 1 - delay;
        localEase = gt.easeInOut(gt.clamp01((t - delay) / Math.max(0.2, span)));
      }

      const fill = isVisited ? theme.GRAPH_VISITED_BG : theme.NODE_VAL_BG;
      let ringColor = null;
      if (isInCycleComp && cycleEdgeSet.size > 0) ringColor = theme.DELETE;
      else if (isCurrent && scene.flashVertex !== node.id) ringColor = theme.RING_FOCUS;
      else if (isInActiveComp) ringColor = theme.PATH_EDGE;

      const popScale = newlyVisited ? 1 + 0.16 * Math.sin(localEase * Math.PI) : 1;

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
        alpha: newlyVisited ? localEase : 1,
        fill,
        stroke: theme.TRANSPARENT,
        ringColor,
        text: newlyVisited ? '' : node.id,
        textColor: theme.VAL_TEXT,
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        interactive: true,
        payload: { vertex: node.id, visited: isVisited }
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
    }
  }

  function renderSubgraphZone(out, graph, box, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, box, 'Component Subgraph', theme, { labelPos: 'top' });

    const sub = scene.subgraph || null;
    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);

    if (!sub) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2 - 20,
        text: '(no component subgraph yet)',
        align: 'center',
        baseline: 'middle',
        font: `italic 13px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.72
      });
      return;
    }

    const prevSub = prev?.subgraph || null;
    const sameSub = Boolean(prevSub && prevSub.compIndex === sub.compIndex);

    // Split vertical space: subgraph drawing on top, tree verification metrics below
    const checkBoxH = 166;
    const graphBox = {
      x: box.x + 10,
      y: box.y + 34,
      w: box.w - 20,
      h: Math.max(160, box.h - checkBoxH - 46)
    };
    const checkBox = {
      x: box.x + 12,
      y: box.y + box.h - checkBoxH - 8,
      w: box.w - 24,
      h: checkBoxH
    };

    // Subgraph title kicker
    out.overlays.push({
      kind: 'textLabel',
      x: box.x + box.w / 2,
      y: box.y + 20,
      text: `sub = subgraph(G, C${sub.compIndex})`,
      align: 'center',
      baseline: 'middle',
      font: `700 13.5px ${getFonts().codeFamily}`,
      color: theme.PTR_BLUE
    });

    const nodeLookup = Object.create(null);
    for (const n of graph?.nodes || []) nodeLookup[n.id] = n;
    const subNodes = (sub.vertices || []).map(id => nodeLookup[id]).filter(Boolean);
    const radius = subNodes.length >= 10 ? 19 : 22;
    const pos = computeNodePositions(subNodes, graphBox, radius);

    const prevEdgeSet = new Set(
      (sameSub ? prevSub.edges || [] : []).map(([u, v]) => gt.edgeKey(u, v))
    );
    const cycleSet = new Set((sub.cycleEdges || []).map(([u, v]) => gt.edgeKey(u, v)));

    // Draw subgraph edges
    for (const [u, v] of sub.edges || []) {
      const p1 = pos[u];
      const p2 = pos[v];
      if (!p1 || !p2) continue;
      const ek = gt.edgeKey(u, v);
      const isNewEdge = isMorph && (!sameSub || !prevEdgeSet.has(ek));
      const isCycle = cycleSet.has(ek);

      let color = theme.PTR_BLUE;
      let lineWidth = 3.2;
      if (sub.checked) {
        if (sub.isTree) {
          color = theme.POSITIVE_LABEL;
          lineWidth = 3.8;
        } else if (isCycle) {
          color = theme.DELETE;
          lineWidth = 4.6;
        } else {
          color = theme.PATH_EDGE;
          lineWidth = 3.4;
        }
      }

      const prog = isNewEdge ? gt.easeOutCubic(t) : 1;
      out.backConnectors.push({
        route: 'line',
        x1: p1.x,
        y1: p1.y,
        x2: gt.lerp(p1.x, p2.x, prog),
        y2: gt.lerp(p1.y, p2.y, prog),
        color,
        lineWidth,
        roundCap: true,
        alpha: isNewEdge ? gt.clamp01(t * 1.8) : 1
      });
    }

    // Draw subgraph vertices (all yellow GRAPH_VISITED_BG with red labels)
    const entryAlpha = isMorph && !sameSub ? ease : 1;
    const entryScale = isMorph && !sameSub ? 0.72 + 0.28 * gt.easeOutCubic(t) : 1;
    const fontSize = subNodes.length >= 10 ? 16 : 19;

    for (const node of subNodes) {
      const p = pos[node.id];
      if (!p) continue;
      let ringColor = null;
      if (sub.checked) {
        ringColor = sub.isTree ? theme.POSITIVE_LABEL : theme.DELETE;
      }
      out.records.push({
        id: `subgraph-node-${node.id}`,
        shape: 'circle',
        x: p.x,
        y: p.y,
        r: radius,
        scale: entryScale,
        alpha: entryAlpha,
        fill: theme.GRAPH_VISITED_BG,
        stroke: theme.TRANSPARENT,
        ringColor,
        text: node.id,
        textColor: theme.VAL_TEXT,
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        interactive: false
      });
    }

    // Tree verification readout panel (|V_c|, |E_c|, |V_c| - 1, and result)
    const vCount = (sub.vertices || []).length;
    const eCount = (sub.edges || []).length;
    const targetE = vCount - 1;

    const cardGap = 10;
    const cardW = Math.floor((checkBox.w - cardGap * 2) / 3);
    const cardH = 62;
    const cardY = checkBox.y;
    const metrics = [
      { label: '|sub.V|', value: String(vCount), fill: theme.GRAPH_VISITED_BG, textCol: theme.VAL_TEXT },
      { label: '|sub.E|', value: String(eCount), fill: theme.DIST_BADGE_BG, textCol: theme.PTR_BLUE },
      { label: '|sub.V| − 1', value: String(targetE), fill: theme.WARM_CELL_BG, textCol: theme.TEXT_DARK }
    ];

    for (let i = 0; i < metrics.length; i++) {
      const m = metrics[i];
      const mx = checkBox.x + i * (cardW + cardGap);
      out.overlays.push({
        kind: 'fillRect',
        x: mx,
        y: cardY,
        w: cardW,
        h: cardH,
        radius: 8,
        fill: m.fill,
        stroke: null,
        lineWidth: 0
      });
      out.overlays.push({
        kind: 'textLabel',
        x: mx + cardW / 2,
        y: cardY + 16,
        text: m.label,
        align: 'center',
        baseline: 'middle',
        font: `600 12px ${getFonts().codeFamily}`,
        color: theme.TEXT_MUTED
      });
      out.overlays.push({
        kind: 'textLabel',
        x: mx + cardW / 2,
        y: cardY + 42,
        text: m.value,
        align: 'center',
        baseline: 'middle',
        font: `700 22px ${getFonts().codeFamily}`,
        color: m.textCol
      });
    }

    // Equation check banner below metric tiles
    const bannerY = cardY + cardH + 14;
    const bannerH = 74;
    let bannerFill = theme.INACTIVE_FILL;
    let eqText = `|sub.E| = ${eCount},   |sub.V| − 1 = ${targetE}`;
    let statusText = sub.phase === 'vertices' ? 'Building vertices…' : 'Adding induced edges…';
    let statusColor = theme.TEXT_MUTED;

    if (sub.checked) {
      if (sub.isTree) {
        bannerFill = theme.NODE_VAL_BG;
        eqText = `${eCount} == ${targetE}`;
        statusText = `✓ Tree: |sub.E| == |sub.V| − 1`;
        statusColor = theme.POSITIVE_LABEL;
      } else {
        bannerFill = theme.EMPTY_FILL;
        eqText = `${eCount} ≠ ${targetE}`;
        statusText = `✗ Cycle detected: |sub.E| > |sub.V| − 1`;
        statusColor = theme.DELETE;
      }
    }

    const bannerAlpha = isMorph && sub.checked && !prevSub?.checked ? ease : 1;
    out.overlays.push({
      kind: 'fillRect',
      x: checkBox.x,
      y: bannerY,
      w: checkBox.w,
      h: bannerH,
      radius: 9,
      fill: bannerFill,
      stroke: null,
      lineWidth: 0,
      alpha: bannerAlpha
    });
    out.overlays.push({
      kind: 'textLabel',
      x: checkBox.x + checkBox.w / 2,
      y: bannerY + 25,
      text: eqText,
      align: 'center',
      baseline: 'middle',
      font: `700 17px ${getFonts().codeFamily}`,
      color: sub.checked ? statusColor : theme.TEXT_DARK,
      alpha: bannerAlpha
    });
    out.overlays.push({
      kind: 'textLabel',
      x: checkBox.x + checkBox.w / 2,
      y: bannerY + 53,
      text: statusText,
      align: 'center',
      baseline: 'middle',
      maxWidth: checkBox.w - 20,
      font: `700 13.5px ${getFonts().valueFamily}`,
      color: statusColor,
      alpha: bannerAlpha
    });
  }

  function buildFrame(prevScene, nextScene, t, viewOpts, theme) {
    const out = gt.createEmptyFrame(domain.ForestLayout.FIXED_BOUNDS);
    const scene = nextScene || prevScene;
    if (!scene) return out;

    const sameGraph = Boolean(prevScene && nextScene && prevScene.presetId === nextScene.presetId);
    const anim = sameGraph && t < 0.999
      ? { prevScene, t }
      : { prevScene: null, t: 1 };

    const zones = domain.ForestLayout.getZones(viewOpts);
    const graph = scene.customGraph || domain.getPreset(scene.presetId);

    if (zones.showPseudocode && zones.pseudocode) {
      gt.renderPseudocodePanel(
        out,
        zones.pseudocode,
        domain.getPseudocode(scene.method),
        scene,
        theme,
        'Forest Check Pseudocode',
        anim
      );
    }

    renderUnprocessedSetZone(out, zones.unprocessed, scene, theme, anim);
    renderComponentsZone(out, zones.components, scene, theme, anim);
    renderMainGraphZone(out, graph, zones.graph, scene, theme, anim);
    renderSubgraphZone(out, graph, zones.subgraph, scene, theme, anim);

    if (out.overlays.some(o => o.kind === 'circleFlash' || o.kind === 'boxFlash')) {
      out.animated = true;
    }

    return out;
  }

  domain.ForestSceneCompiler = gt.createGraphTraversalCompiler(domain.ForestLayout, buildFrame);
})(globalThis);
