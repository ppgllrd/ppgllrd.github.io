(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bft = domains.bft || {});
  const gt = AlgoStruct.families.graphTraversal;
  const getFonts = () => core.VISUAL_STANDARD.fonts;

  function computeQueueMetrics(queueBox, count) {
    const topY = queueBox.y + 28;
    const bottomReserve = 34;
    const bottomY = queueBox.y + queueBox.h - bottomReserve;
    const availH = Math.max(40, bottomY - topY);
    const gap = count > 16 ? 2 : count > 10 ? 3 : 5;
    const rowH = count > 0
      ? Math.max(12, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
      : 28;
    return { topY, bottomY, rowH, gap };
  }

  const quadPoint = gt.quadPoint;

  function renderQueueZone(out, queueBox, edgeBox, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, queueBox, 'Queue', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);
    const easeOut = gt.easeOutCubic(t);

    const items = scene.queue || [];
    const prevItems = prev?.queue || [];
    const padX = 18;
    const cx = queueBox.x + queueBox.w / 2;
    const cellW = Math.min(126, queueBox.w - padX * 2);
    const cellX = cx - cellW / 2;

    const nextM = computeQueueMetrics(queueBox, items.length);
    const prevM = computeQueueMetrics(queueBox, prevItems.length);
    const railLeft = cellX - 6;
    const railRight = cellX + cellW + 6;
    const railTop = nextM.topY - 4;
    const railBottom = nextM.bottomY + 4;

    // Two open vertical blue rails (open at top 'front' and bottom 'rear' to visually distinguish Queue from Stack)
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

    // Subtle front / rear indicators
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
    const fontSize = 1.2*Math.max(10, Math.min(15.5, Math.round(nextM.rowH * 0.58)));
    const enqueuedCount = scene.queueAction === 'enqueue' ? (scene.enqueuedCount || 0) : 0;

    if (n === 0 && !(isMorph && scene.queueAction === 'dequeue')) {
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
      // Borderless background cells for queued edges (front at index 0 / top, rear at index n-1 / bottom)
      for (let i = 0; i < n; i++) {
        const [from, to] = items[i];
        const targetCy = nextM.topY + (i + 0.5) * nextM.rowH + i * nextM.gap;
        const isFront = i === 0;
        const isJustEnqueued = enqueuedCount > 0 && i >= n - enqueuedCount;

        let cy = targetCy;
        let alpha = 1;

        if (isMorph && isJustEnqueued) {
          // Rise up smoothly from below the rear so each enqueue is unmistakable
          const riseStartY = Math.max(queueBox.y + queueBox.h + 70, targetCy + 170);
          cy = gt.lerp(riseStartY, targetCy, easeOut);
          alpha = gt.clamp01(t * 2.6);
        } else if (isMorph && scene.queueAction === 'dequeue') {
          // Remaining items slide smoothly upward toward front (prev index i + 1 -> index i)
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

        const textColor = isJustEnqueued
          ? (theme.IS_DARK ? theme.PATH_EDGE : theme.EMPTY_TEXT)
          : (isFront ? theme.HANDLE_ARROW : theme.VAL_TEXT);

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

        gt.drawEdgePair(out, cx, cy + 0.5, from, to, fontSize, theme, {
          vertexColor: textColor,
          weight: isFront || isJustEnqueued ? '700' : '600',
          alpha,
          maxWidth: Math.max(48, cellW - 10)
        });
      }
    }

    const rearItemBottomY = n > 0
      ? nextM.topY + n * nextM.rowH + (n - 1) * nextM.gap
      : nextM.topY + 6;

    // Vertical purple ENQUEUE arrow pointing UP at rear of queue
    if (scene.queueAction === 'enqueue') {
      const targetTipY = Math.min(railBottom + 4, rearItemBottomY + 6);
      const riseStartTipY = Math.max(queueBox.y + queueBox.h + 45, targetTipY + 110);
      const tipY = isMorph ? gt.lerp(riseStartTipY, targetTipY, easeOut) : targetTipY;
      const startY = tipY + 24;
      out.connectors.push({
        x1: cx,
        y1: startY,
        x2: cx,
        y2: tipY,
        color: theme.HANDLE_ARROW,
        lineWidth: 3.2,
        head: 10,
        showHead: true,
        alpha: isMorph ? gt.clamp01(t * 2.2) : 1
      });
    } else if (isMorph && prev?.queueAction === 'enqueue') {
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

    // Curved purple DEQUEUE arrow + flying borderless cell from front (top) to Edge slot
    if (scene.queueAction === 'dequeue' && scene.currentEdge && edgeBox) {
      const startY = prevItems.length > 0
        ? prevM.topY + 0.5 * prevM.rowH
        : nextM.topY + 10;
      const sx = cx;
      const sy = Math.max(queueBox.y + 18, startY - 4);
      const ex = edgeBox.x + 10;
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
        lineWidth: 3,
        head: 10,
        showHead: true,
        roundCap: true,
        alpha: isMorph ? ease : 1
      });

      // Flying dequeued cell along quadratic Bezier arc into Edge slot center
      if (isMorph) {
        const destX = edgeBox.x + edgeBox.w / 2;
        const destY = edgeBox.y + edgeBox.h / 2;
        const flyCpX = (cx + destX) / 2;
        const flyCpY = Math.min(startY, destY) - 46;
        const fx = quadPoint(cx, flyCpX, destX, ease);
        const fy = quadPoint(startY, flyCpY, destY, ease);
        const fw = gt.lerp(cellW, 108, ease);
        const fh = gt.lerp(prevM.rowH, 34, ease);
        const [from, to] = scene.currentEdge;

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
          alpha: 0.94
        });
        gt.drawEdgePair(out, fx, fy + 0.5, from, to, Math.round(gt.lerp(fontSize, 16, ease)), theme, {
          vertexColor: theme.VAL_TEXT,
          weight: '700',
          maxWidth: Math.max(48, fw - 10)
        });
      }
    } else if (isMorph && prev?.queueAction === 'dequeue' && edgeBox) {
      const sy = Math.max(queueBox.y + 18, nextM.topY + 6);
      const ex = edgeBox.x + 10;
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
        lineWidth: 3,
        head: 10,
        showHead: true,
        roundCap: true,
        alpha: 1 - ease
      });
    }
  }

  function buildFrame(prevScene, nextScene, t, viewOpts, theme) {
    const out = gt.createEmptyFrame(domain.BftLayout.FIXED_BOUNDS);
    const scene = nextScene || prevScene;
    if (!scene) return out;

    const samePreset = Boolean(
      prevScene &&
      nextScene &&
      prevScene.presetId === nextScene.presetId &&
      (prevScene.presetId !== 'random' || prevScene.customGraph === nextScene.customGraph || (
        prevScene.customGraph?.nodes?.length === nextScene.customGraph?.nodes?.length &&
        JSON.stringify(prevScene.customGraph?.edges) === JSON.stringify(nextScene.customGraph?.edges)
      ))
    );
    const anim = samePreset && t < 0.999
      ? { prevScene, t, suppressDuringPop: true }
      : { prevScene: null, t: 1, suppressDuringPop: false };

    const zones = domain.BftLayout.getZones(viewOpts);
    const preset = domain.getActiveGraph(scene);

    if (zones.showPseudocode && zones.pseudocode) {
      gt.renderPseudocodePanel(
        out,
        zones.pseudocode,
        domain.BFT_PSEUDOCODE,
        scene,
        theme,
        'BFT Pseudocode',
        anim
      );
    }

    renderQueueZone(out, zones.queue, zones.edge, scene, theme, anim);
    gt.renderEdgeSlot(out, zones.edge, scene, theme, anim);
    gt.renderGraphZone(out, preset, zones.graph, scene, theme, anim);
    gt.renderTraversalZone(out, zones.traversal, scene, theme, anim);
    gt.renderSpanningTreeZone(out, zones.tree, scene, theme, anim);
    gt.renderDictionaryZone(out, zones.dict, scene, theme, anim);

    if (out.overlays.some(o => o.kind === 'circleFlash' || o.kind === 'boxFlash')) {
      out.animated = true;
    }

    return out;
  }

  domain.BftSceneCompiler = gt.createGraphTraversalCompiler(domain.BftLayout, buildFrame);
})(window);
