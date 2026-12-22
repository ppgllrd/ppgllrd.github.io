(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.dft = domains.dft || {});
  const gt = AlgoStruct.families.graphTraversal;
  const getFonts = () => core.VISUAL_STANDARD.fonts;

  function computeStackMetrics(stackBox, count) {
    const baseY = stackBox.y + stackBox.h - 16;
    const topReserve = 36;
    const availH = Math.max(40, baseY - (stackBox.y + topReserve));
    const gap = count > 12 ? 3 : count > 8 ? 4 : 5;
    const rowH = count > 0
      ? Math.max(16, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
      : 28;
    return { baseY, rowH, gap };
  }

  const quadPoint = gt.quadPoint;

  function renderStackZone(out, stackBox, edgeBox, scene, theme, anim) {
    gt.renderZoneFrame(out.overlays, stackBox, 'Stack', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? gt.clamp01(anim.t) : 1;
    const ease = gt.easeInOut(t);
    const easeOut = gt.easeOutCubic(t);

    const items = scene.stack || [];
    const prevItems = prev?.stack || [];
    const padX = 18;
    const cx = stackBox.x + stackBox.w / 2;
    const cellW = Math.min(126, stackBox.w - padX * 2);
    const cellX = cx - cellW / 2;

    const nextM = computeStackMetrics(stackBox, items.length);
    const prevM = computeStackMetrics(stackBox, prevItems.length);
    const baseY = nextM.baseY;

    // Blue stack base line (matching slides)
    out.connectors.push({
      route: 'line',
      x1: stackBox.x + padX - 4,
      y1: baseY + 3,
      x2: stackBox.x + stackBox.w - padX + 4,
      y2: baseY + 3,
      color: theme.PTR_BLUE,
      lineWidth: 3.5,
      roundCap: true
    });

    const n = items.length;
    const fontSize = 1.2*Math.max(11, Math.min(15.5, Math.round(nextM.rowH * 0.58)));
    const pushedCount = scene.stackAction === 'push' ? (scene.pushedCount || 0) : 0;

    if (n === 0 && !(isMorph && scene.stackAction === 'pop')) {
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
      // Borderless background cells for stack edges (per user request)
      for (let i = 0; i < n; i++) {
        const [from, to] = items[i];
        const targetCy = baseY - (i + 0.5) * nextM.rowH - i * nextM.gap;
        const isTop = i === n - 1;
        const isJustPushed = pushedCount > 0 && i >= n - pushedCount;

        let cy = targetCy;
        let alpha = 1;

        if (isMorph && isJustPushed) {
          // Drop from much higher on screen so each push into the stack is unmistakable
          const dropStartY = Math.min(stackBox.y - 95, targetCy - 210);
          cy = gt.lerp(dropStartY, targetCy, easeOut);
          alpha = gt.clamp01(t * 2.6);
        } else if (isMorph && i < prevItems.length) {
          const startCy = prevM.baseY - (i + 0.5) * prevM.rowH - i * prevM.gap;
          cy = gt.lerp(startCy, targetCy, ease);
        }

        const cellFill = isJustPushed
          ? theme.EMPTY_FILL
          : (isTop ? theme.DIST_BADGE_BG : theme.INACTIVE_FILL);

        const textColor = isJustPushed
          ? (theme.IS_DARK ? theme.PATH_EDGE : theme.EMPTY_TEXT)
          : (isTop ? theme.HANDLE_ARROW : theme.VAL_TEXT);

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
          weight: isTop || isJustPushed ? '700' : '600',
          alpha,
          maxWidth: Math.max(48, cellW - 10)
        });
      }
    }

    const topItemY = n > 0 ? baseY - n * nextM.rowH - (n - 1) * nextM.gap : baseY - 6;

    // Vertical purple PUSH arrow pointing down at top of stack (drops in from higher up)
    if (scene.stackAction === 'push') {
      const targetTipY = Math.max(stackBox.y + 18, topItemY - 4);
      const dropStartTipY = Math.min(stackBox.y - 45, targetTipY - 120);
      const tipY = isMorph ? gt.lerp(dropStartTipY, targetTipY, easeOut) : targetTipY;
      const startY = tipY - 26;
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
    } else if (isMorph && prev?.stackAction === 'push') {
      const prevTopY = prevItems.length > 0
        ? prevM.baseY - prevItems.length * prevM.rowH - (prevItems.length - 1) * prevM.gap
        : baseY - 6;
      const tipY = Math.max(stackBox.y + 18, prevTopY - 4);
      out.connectors.push({
        x1: cx,
        y1: tipY - 26,
        x2: cx,
        y2: tipY,
        color: theme.HANDLE_ARROW,
        lineWidth: 3.2,
        head: 10,
        showHead: true,
        alpha: 1 - ease
      });
    }

    // Curved purple POP arrow + flying borderless cell from stack top to Edge slot
    if (scene.stackAction === 'pop' && scene.currentEdge && edgeBox) {
      const popIdx = Math.max(0, prevItems.length - 1);
      const startY = prevItems.length > 0
        ? prevM.baseY - (popIdx + 0.5) * prevM.rowH - popIdx * prevM.gap
        : Math.max(stackBox.y + 22, topItemY - 4);
      const sx = cx;
      const sy = Math.max(stackBox.y + 18, startY - 6);
      const ex = edgeBox.x + 10;
      const ey = edgeBox.y + edgeBox.h / 2;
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

      // Flying popped cell along the quadratic arc right into Edge slot center
      if (isMorph) {
        const destX = edgeBox.x + edgeBox.w / 2;
        const destY = edgeBox.y + edgeBox.h / 2;
        const flyCpX = (cx + destX) / 2;
        const flyCpY = Math.min(startY, destY) - 44;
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
    } else if (isMorph && prev?.stackAction === 'pop' && edgeBox) {
      const sy = Math.max(stackBox.y + 18, topItemY - 6);
      const ex = edgeBox.x + 10;
      const ey = edgeBox.y + edgeBox.h / 2;
      out.topConnectors.push({
        route: 'quadArc',
        x1: cx,
        y1: sy,
        cpX: (cx + ex) / 2,
        cpY: Math.min(sy, ey) - 38,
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
    const out = gt.createEmptyFrame(domain.DftLayout.FIXED_BOUNDS);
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

    const zones = domain.DftLayout.getZones(viewOpts);
    const preset = domain.getActiveGraph(scene);

    if (zones.showPseudocode && zones.pseudocode) {
      gt.renderPseudocodePanel(
        out,
        zones.pseudocode,
        domain.DFT_PSEUDOCODE,
        scene,
        theme,
        'DFT Pseudocode',
        anim
      );
    }

    renderStackZone(out, zones.stack, zones.edge, scene, theme, anim);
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

  domain.DftSceneCompiler = gt.createGraphTraversalCompiler(domain.DftLayout, buildFrame);
})(window);
