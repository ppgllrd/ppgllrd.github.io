(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const qt = (domains.quadtree = domains.quadtree || {});

  function resolveNodeColors(theme, role) {
    switch (role) {
      case 'found':
        return { fill: theme.FOUND, text: theme.FOUND_TEXT };
      case 'visiting':
        return { fill: theme.SECONDARY_FILL, text: theme.SECONDARY_TEXT };
      case 'updated':
        return { fill: theme.UPDATE_BG, text: theme.TEXT_ON_BRIGHT };
      case 'combining':
        return { fill: theme.CHECK, text: theme.CHECK_TEXT };
      case 'delete':
        return { fill: theme.DELETE, text: theme.TEXT_ON_SOLID };
      case 'disjoint':
        return { fill: theme.INACTIVE_FILL, text: theme.TEXT_MUTED };
      default:
        return { fill: theme.NODE_VAL_BG, text: theme.VAL_TEXT };
    }
  }

  function resolvePillColors(theme, tone) {
    switch (tone) {
      case 'found':
        return { fill: theme.FOUND, text: theme.FOUND_TEXT };
      case 'update':
        return { fill: theme.UPDATE_BG, text: theme.TEXT_ON_BRIGHT };
      case 'combine':
        return { fill: theme.CHECK, text: theme.CHECK_TEXT };
      case 'delete':
        return { fill: theme.DELETE, text: theme.TEXT_ON_SOLID };
      case 'muted':
        return { fill: theme.INACTIVE_FILL, text: theme.TEXT_MUTED };
      default:
        return { fill: theme.SECONDARY_FILL, text: theme.SECONDARY_TEXT };
    }
  }

  function drawStructView(vp, S, M, canvas, state, meta, resolved, theme, viewOpts, hoveredRecordId) {
    const { structPos } = resolved;
    const showNulls = viewOpts.showNulls !== false;
    const nodeStates = meta.nodeStates || {};
    const pointStates = meta.pointStates || {};
    const activeEdgeKeys = new Set((meta.activeEdges || []).map(e => `${e.from}:${e.to}`));

    const selectedNodeSet = new Set(meta.selectedNodeIds || []);
    const selectedPointSet = new Set(meta.selectedPointIds || []);
    const deferredConnectors = [];
    const deferredBundles = [];

    const rootEntry = structPos.get(state.root.id);
    if (rootEntry) {
      const rootLeftX = rootEntry.x - rootEntry.selfW / 2;
      const rootTopY = rootEntry.y;
      deferredBundles.push(
        vp.pointerVariable(theme, {
          id: 'qt:ptr:root',
          arrowId: 'qt:ptr:root:arrow',
          variant: 'handle',
          label: 'root',
          labelPosition: 'left',
          x: rootLeftX - 88,
          y: rootTopY - 46,
          w: M.structCellW,
          h: M.structCellH,
          target: { x: rootLeftX, y: rootTopY + M.structCellH / 2 },
          lineWidth: S.stroke.normalWidth,
          head: S.stroke.arrowHeadLength
        })
      );
    }

    // Queue child pointer connectors to be drawn AFTER all node boxes so arrows stay visible on top
    for (const entry of structPos.values()) {
      const nd = entry.node;
      if (!nd.divided || !nd.children) continue;
      const leftX = entry.x - entry.selfW / 2;
      const cellY = entry.y;
      qt.QUAD_KEYS.forEach((qk, qIdx) => {
        const ch = nd.children[qk];
        const chEntry = structPos.get(ch.id);
        if (!chEntry) return;
        const dotX = leftX + (qIdx + 1) * (M.structCellW + M.structGap) + M.structCellW / 2;
        const dotY = cellY + M.structCellH / 2;
        const targetX = chEntry.x;
        const targetY = chEntry.y;
        const isHot = activeEdgeKeys.has(`${nd.id}:${ch.id}`);
        deferredConnectors.push(
          vp.connector({
            id: `qt:struct:edge:${nd.id}:${ch.id}`,
            route: 'quadArc',
            x1: dotX,
            y1: dotY,
            cpX: (dotX + targetX) / 2,
            cpY: Math.min(dotY, targetY) + (targetY - dotY) * 0.65,
            x2: targetX,
            y2: targetY,
            color: isHot ? theme.PATH_EDGE : theme.PTR_BLUE,
            lineWidth: isHot ? S.stroke.highlightWidth : S.stroke.normalWidth,
            showHead: true,
            head: 11,
            alpha: nodeStates[ch.id] === 'disjoint' ? 0.48 : 1
          })
        );
      });
    }

    // Draw each QuadNode memory struct: bounds header badge + [pts* | nw | ne | sw | se] + linked point boxes
    const slotLabels = ['pts', 'NW', 'NE', 'SW', 'SE'];
    for (const entry of structPos.values()) {
      const nd = entry.node;
      const role = nodeStates[nd.id] || 'default';
      const colors = resolveNodeColors(theme, role);
      const leftX = entry.x - entry.selfW / 2;
      const topY = entry.y;
      const alpha = role === 'disjoint' ? 0.6 : 1;
      const recId = `qt:struct:${nd.id}`;
      const isHovered = hoveredRecordId === recId;
      const boundsStr = `#${nd.id} [${nd.x}..${nd.x + nd.w}, ${nd.y}..${nd.y + nd.h}]`;

      // Bounds metadata label right above the struct
      canvas.addOverlay({
        id: `qt:struct:bounds:${nd.id}`,
        kind: 'pill',
        x: entry.x,
        y: topY - 14,
        h: 18,
        padX: 10,
        radius: 5,
        fill: role === 'default' ? theme.WARM_CELL_BG : colors.fill,
        stroke: role === 'default' ? theme.WARM_CELL_BG : colors.fill,
        lineWidth: 1,
        text: boundsStr,
        textColor: role === 'default' ? theme.WARM_CELL_TEXT : colors.text,
        font: `700 9.5px ${S.fonts.codeFamily}`,
        alpha
      });

      const cells = [];
      for (let i = 0; i < 5; i++) {
        const isPts = i === 0;
        const qk = isPts ? null : qt.QUAD_KEYS[i - 1];
        const hasTarget = isPts ? nd.points.length > 0 : Boolean(nd.divided && nd.children && nd.children[qk]);
        // Purple fill for pts* pointer cell (matching studio dictionary/bag convention), cyan for NW/NE/SW/SE child pointers.
        const fill = isPts ? theme.STRUCT_ELEM_PTR_BG : theme.NODE_PTR_BG;
        cells.push(
          vp.rectCell({
            offsetX: i * (M.structCellW + M.structGap),
            offsetY: 0,
            w: M.structCellW,
            h: M.structCellH,
            radius: 6,
            fill,
            stroke: null,
            lineWidth: 0,
            dotColor: hasTarget ? theme.PTR_BLUE : undefined,
            dotR: hasTarget ? 5.5 : undefined,
            text: !hasTarget && showNulls ? '∅' : undefined,
            textColor: theme.TEXT_MUTED,
            font: `700 12px ${S.fonts.codeFamily}`
          })
        );
      }

      const isSelected = selectedNodeSet.has(nd.id);
      const leafPtIds = !nd.divided && nd.points ? nd.points.map(p => `qt:struct:pt:${p.id}`) : [];
      canvas.addRecord({
        id: recId,
        entityId: nd.id,
        x: leftX,
        y: topY,
        w: entry.selfW,
        h: M.structCellH,
        alpha,
        cells,
        interactive: true,
        relatedIds: new Set([recId, ...leafPtIds]),
        hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: entry.selfW, h: M.structCellH }],
        ringColor: isHovered || isSelected ? theme.RING_FOCUS : null,
        ringRadius: 8,
        payload: { kind: 'node', id: nd.id, x: nd.x, y: nd.y, w: nd.w, h: nd.h },
        tooltip: {
          text: `QuadNode ${boundsStr} · ${nd.divided ? 'internal (4 children)' : `${nd.points.length} point(s)`}`,
          color: theme.RING_FOCUS,
          anchorY: topY - 22
        }
      });

      // Tiny field labels directly underneath each pointer cell
      for (let i = 0; i < 5; i++) {
        canvas.addOverlay(
          vp.textLabel({
            id: `qt:struct:flbl:${nd.id}:${i}`,
            x: leftX + i * (M.structCellW + M.structGap) + M.structCellW / 2,
            y: topY + M.structCellH + 10,
            text: slotLabels[i],
            font: `600 9px ${S.fonts.codeFamily}`,
            align: 'center',
            baseline: 'middle',
            color: theme.TEXT_MUTED,
            alpha
          })
        );
      }

      // If leaf holds points, draw linked point structs pointed to by pts*
      if (nd.points && nd.points.length > 0) {
        const ptsCount = nd.points.length;
        const ptsRowW = ptsCount * M.ptBoxW + (ptsCount - 1) * M.ptBoxGap;
        const ptsStartX = entry.x - ptsRowW / 2;
        const ptsY = topY + M.structCellH + 34;
        const srcDotX = leftX + M.structCellW / 2;
        const srcDotY = topY + M.structCellH / 2;

        deferredConnectors.push(
          vp.connector({
            id: `qt:struct:pts-arrow:${nd.id}`,
            route: 'straight',
            x1: srcDotX,
            y1: srcDotY,
            x2: ptsStartX + M.ptBoxW / 2,
            y2: ptsY,
            color: theme.PTR_BLUE,
            lineWidth: 2,
            showHead: true,
            head: 9,
            alpha
          })
        );

        nd.points.forEach((pt, pIdx) => {
          const pRole = pointStates[pt.id] || 'default';
          const pColors = resolveNodeColors(theme, pRole);
          const bx = ptsStartX + pIdx * (M.ptBoxW + M.ptBoxGap);
          const ptRecId = `qt:struct:pt:${pt.id}`;
          const isPtSelected = selectedPointSet.has(pt.id);
          const isPtHovered = hoveredRecordId === ptRecId;
          canvas.addRecord({
            id: ptRecId,
            entityId: pt.id,
            x: bx,
            y: ptsY,
            w: M.ptBoxW,
            h: M.ptBoxH,
            alpha,
            cells: [
              vp.rectCell({
                offsetX: 0,
                offsetY: 0,
                w: M.ptBoxW,
                h: M.ptBoxH,
                radius: 6,
                fill: pColors.fill,
                stroke: null,
                lineWidth: 0,
                text: `(${pt.x}, ${pt.y})`,
                textColor: pColors.text,
                font: `700 10.5px ${S.fonts.codeFamily}`,
                maxWidth: M.ptBoxW - 6
              })
            ],
            interactive: true,
            relatedIds: new Set([ptRecId, recId]),
            ringColor: isPtHovered || isPtSelected ? theme.RING_FOCUS : null,
            ringRadius: 8,
            hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: M.ptBoxW, h: M.ptBoxH }],
            payload: { kind: 'point', id: pt.id, x: pt.x, y: pt.y, leafId: nd.id },
            tooltip: {
              text: `Point (${pt.x}, ${pt.y}) in leaf #${nd.id}`,
              color: theme.RING_FOCUS,
              anchorY: ptsY - 4
            }
          });
        });
      }
    }

    // Emit pointer handle bundles and blue arrow connectors LAST so arrows render cleanly on top of node boxes
    for (const bundle of deferredBundles) canvas.addBundle(bundle);
    for (const con of deferredConnectors) canvas.addConnector(con);

    if (meta.resultPill && meta.resultPill.text) {
      const pc = resolvePillColors(theme, meta.resultPill.tone);
      canvas.addOverlay({
        id: 'qt:result-pill',
        kind: 'pill',
        x: 0,
        y: resolved.bounds.maxY - 26,
        h: 24,
        padX: 16,
        radius: 7,
        fill: pc.fill,
        stroke: pc.fill,
        lineWidth: 1,
        text: meta.resultPill.text,
        textColor: pc.text,
        font: `700 12px ${S.fonts.codeFamily}`,
        alpha: 1
      });
    }
  }

  function drawDualView(vp, S, M, canvas, state, meta, resolved, theme, viewOpts, hoveredRecordId) {
    const { planeX, planeY, planeSize, treePos } = resolved;
    const showLabels = viewOpts.showLabels !== false;
    const scale = planeSize / qt.WORLD_SIZE;
    const nodeStates = meta.nodeStates || {};
    const pointStates = meta.pointStates || {};
    const activeEdgeKeys = new Set((meta.activeEdges || []).map(e => `${e.from}:${e.to}`));
    const selectedNodeSet = new Set(meta.selectedNodeIds || []);
    const selectedPointSet = new Set(meta.selectedPointIds || []);
    const pointToLeafId = new Map();
    const indexLeaves = nd => {
      if (!nd) return;
      if (!nd.divided && nd.points) {
        for (const p of nd.points) pointToLeafId.set(p.id, nd.id);
      }
      if (nd.divided && nd.children) {
        for (const qk of qt.QUAD_KEYS) indexLeaves(nd.children[qk]);
      }
    };
    indexLeaves(state.root);

    // 2D spatial plane background (borderless surface)
    canvas.addRecord({
      id: 'qt:plane:bg',
      entityId: 'plane',
      x: planeX,
      y: planeY,
      w: planeSize,
      h: planeSize,
      alpha: 1,
      cells: [
        vp.rectCell({
          offsetX: 0,
          offsetY: 0,
          w: planeSize,
          h: planeSize,
          radius: 10,
          fill: theme.NODE_PTR_BG,
          stroke: null,
          lineWidth: 0
        })
      ],
      interactive: false
    });

    // Plane title & axis ticks (0, 50, 100)
    canvas.addOverlay(
      vp.textLabel({
        id: 'qt:plane:title',
        x: planeX + planeSize / 2,
        y: planeY - 22,
        text: `2D Space [0..100]² · Cap = ${state.capacity}`,
        font: S.fonts.sceneLabel,
        align: 'center',
        baseline: 'middle',
        color: theme.TEXT_DARK,
        alpha: 1
      })
    );
    for (const tick of [0, 50, 100]) {
      canvas.addOverlay(
        vp.textLabel({
          id: `qt:axis:x:${tick}`,
          x: planeX + tick * scale,
          y: planeY - 8,
          text: String(tick),
          font: `600 9.5px ${S.fonts.codeFamily}`,
          align: 'center',
          baseline: 'middle',
          color: theme.TEXT_MUTED,
          alpha: 0.85
        })
      );
      canvas.addOverlay(
        vp.textLabel({
          id: `qt:axis:y:${tick}`,
          x: planeX - 10,
          y: planeY + tick * scale,
          text: String(tick),
          font: `600 9.5px ${S.fonts.codeFamily}`,
          align: 'right',
          baseline: 'middle',
          color: theme.TEXT_MUTED,
          alpha: 0.85
        })
      );
    }

    // Highlight leaf / active quadrant regions inside the 2D plane
    const drawRegions = nd => {
      const role = nodeStates[nd.id];
      const rx = planeX + nd.x * scale;
      const ry = planeY + nd.y * scale;
      const rw = nd.w * scale;
      const rh = nd.h * scale;

      if (role && (!nd.divided || role === 'found' || role === 'disjoint')) {
        const colors = resolveNodeColors(theme, role);
        canvas.addRecord({
          id: `qt:region:${nd.id}`,
          entityId: nd.id,
          x: rx,
          y: ry,
          w: rw,
          h: rh,
          alpha: role === 'disjoint' ? 0.55 : role === 'found' ? 0.34 : 0.42,
          cells: [
            vp.rectCell({
              offsetX: 0,
              offsetY: 0,
              w: rw,
              h: rh,
              radius: 2,
              fill: colors.fill,
              stroke: null,
              lineWidth: 0
            })
          ],
          interactive: false
        });
      }

      if (nd.divided && nd.children) {
        const mx = rx + rw / 2;
        const my = ry + rh / 2;
        // Crosshair split lines for NW / NE / SW / SE
        canvas.addConnector(
          vp.connector({
            id: `qt:split:v:${nd.id}`,
            route: 'straight',
            x1: mx,
            y1: ry,
            x2: mx,
            y2: ry + rh,
            color: theme.PTR_BLUE,
            lineWidth: 1.8,
            showHead: false,
            alpha: 0.72
          })
        );
        canvas.addConnector(
          vp.connector({
            id: `qt:split:h:${nd.id}`,
            route: 'straight',
            x1: rx,
            y1: my,
            x2: rx + rw,
            y2: my,
            color: theme.PTR_BLUE,
            lineWidth: 1.8,
            showHead: false,
            alpha: 0.72
          })
        );
        for (const qk of qt.QUAD_KEYS) drawRegions(nd.children[qk]);
      }
    };
    drawRegions(state.root);

    // Subtle NW / NE / SW / SE quadrant hints when root is divided
    if (state.root.divided) {
      const qHints = [
        ['NW', 10, 10],
        ['NE', 90, 10],
        ['SW', 10, 92],
        ['SE', 90, 92]
      ];
      qHints.forEach(([lbl, hx, hy]) => {
        canvas.addOverlay(
          vp.textLabel({
            id: `qt:plane:q:${lbl}`,
            x: planeX + hx * scale,
            y: planeY + hy * scale,
            text: lbl,
            font: `700 10px ${S.fonts.codeFamily}`,
            align: 'center',
            baseline: 'middle',
            color: theme.PTR_BLUE,
            alpha: 0.45
          })
        );
      });
    }

    // Active range query box on 2D plane
    if (meta.queryBox) {
      const qb = meta.queryBox;
      const qx = planeX + qb.x * scale;
      const qy = planeY + qb.y * scale;
      const qw = qb.w * scale;
      const qh = qb.h * scale;
      const corners = [
        [qx, qy, qx + qw, qy],
        [qx + qw, qy, qx + qw, qy + qh],
        [qx + qw, qy + qh, qx, qy + qh],
        [qx, qy + qh, qx, qy]
      ];
      corners.forEach(([x1, y1, x2, y2], idx) => {
        canvas.addConnector(
          vp.connector({
            id: `qt:qbox:${idx}`,
            route: 'straight',
            x1,
            y1,
            x2,
            y2,
            color: theme.FOUND,
            lineWidth: 3.5,
            showHead: false,
            alpha: 1
          })
        );
      });
    }

    // Points inside 2D plane
    const allPts = qt.collectPoints(state.root);
    for (const pt of allPts) {
      const pRole = pointStates[pt.id] || 'default';
      const fill =
        pRole === 'found'
          ? theme.FOUND
          : pRole === 'updated'
            ? theme.UPDATE_BG
            : pRole === 'delete'
              ? theme.DELETE
              : pRole === 'combining'
                ? theme.CHECK
                : pRole === 'disjoint'
                  ? theme.TEXT_MUTED
                  : theme.PTR_BLUE;
      const cx = planeX + pt.x * scale;
      const cy = planeY + pt.y * scale;
      const r = pRole === 'default' || pRole === 'disjoint' ? 6.5 : 8.5;
      const recId = `qt:pt:${pt.id}`;
      const ownerLeafId = pointToLeafId.get(pt.id);
      const isHovered = hoveredRecordId === recId;
      const isSelected = selectedPointSet.has(pt.id);

      canvas.addRecord({
        id: recId,
        entityId: pt.id,
        x: cx,
        y: cy,
        shape: 'circle',
        r,
        fill,
        stroke: fill,
        lineWidth: 1.5,
        alpha: pRole === 'disjoint' ? 0.55 : 1,
        interactive: true,
        relatedIds: ownerLeafId ? new Set([recId, `qt:node:${ownerLeafId}`]) : new Set([recId]),
        hitBoxes: [{ shape: 'circle', offsetX: 0, offsetY: 0, r: r + 4 }],
        ringColor: isHovered || isSelected ? theme.RING_FOCUS : null,
        payload: { kind: 'point', id: pt.id, x: pt.x, y: pt.y, leafId: ownerLeafId },
        tooltip: {
          text: `Point (${pt.x}, ${pt.y}) in leaf #${ownerLeafId ?? '?'} — click to highlight`,
          color: theme.RING_FOCUS,
          anchorY: cy - r - 4
        }
      });

      if (showLabels) {
        const align = pt.x > 80 ? 'right' : 'left';
        const lx = pt.x > 80 ? cx - 9 : cx + 9;
        const ly = pt.y > 90 ? cy - 8 : cy - 2;
        canvas.addOverlay(
          vp.textLabel({
            id: `qt:pt-lbl:${pt.id}`,
            x: lx,
            y: ly,
            text: `(${pt.x},${pt.y})`,
            font: `700 9.5px ${S.fonts.codeFamily}`,
            align,
            baseline: 'middle',
            color: pRole === 'found' ? theme.POSITIVE_LABEL : theme.TEXT_DARK,
            alpha: pRole === 'disjoint' ? 0.55 : 1
          })
        );
      }
    }

    // Active target marker (for Insert/Search/Delete before landing)
    if (meta.activePoint) {
      const ax = planeX + meta.activePoint.x * scale;
      const ay = planeY + meta.activePoint.y * scale;
      canvas.addOverlay(
        vp.flashOverlay('ring', {
          id: 'qt:active-pt-ring',
          x: ax,
          y: ay,
          r: 12,
          color: theme.PATH_EDGE,
          stroke: theme.PATH_EDGE,
          lineWidth: 3,
          alpha: 1
        })
      );
    }

    // Right side: hierarchical 4-way Quadtree diagram
    const rootTreeEntry = treePos.get(state.root.id);
    if (rootTreeEntry) {
      canvas.addOverlay(
        vp.textLabel({
          id: 'qt:tree:title',
          x: rootTreeEntry.x,
          y: planeY - 22,
          text: 'Quadtree Hierarchy (NW · NE · SW · SE)',
          font: S.fonts.sceneLabel,
          align: 'center',
          baseline: 'middle',
          color: theme.TEXT_DARK,
          alpha: 1
        })
      );
    }

    // Tree edges with opaque theme-matching badge pills behind NW/NE/SW/SE labels
    for (const entry of treePos.values()) {
      const nd = entry.node;
      if (!nd.divided || !nd.children) continue;
      const parentH = entry.h || M.nodeH;
      for (const qk of qt.QUAD_KEYS) {
        const ch = nd.children[qk];
        const chEntry = treePos.get(ch.id);
        if (!chEntry) continue;
        const childH = chEntry.h || M.nodeH;
        const isHot = activeEdgeKeys.has(`${nd.id}:${ch.id}`);
        const isDisjoint = nodeStates[ch.id] === 'disjoint';
        const x1 = entry.x;
        const y1 = entry.y + parentH / 2;
        const x2 = chEntry.x;
        const y2 = chEntry.y - childH / 2;
        canvas.addConnector(
          vp.connector({
            id: `qt:edge:${nd.id}:${ch.id}`,
            route: 'straight',
            x1,
            y1,
            x2,
            y2,
            color: isHot ? theme.PATH_EDGE : isDisjoint ? theme.INACTIVE_EDGE : theme.PTR_BLUE,
            lineWidth: isHot ? S.stroke.highlightWidth : S.stroke.normalWidth - 0.5,
            showHead: false,
            alpha: isDisjoint ? 0.5 : 1
          })
        );
        canvas.addOverlay({
          id: `qt:edge-lbl:${nd.id}:${ch.id}`,
          kind: 'pill',
          x: (x1 + x2) / 2,
          y: (y1 + y2) / 2,
          h: 14,
          padX: 4,
          radius: 4,
          fill: theme.BADGE_BG,
          stroke: theme.BADGE_BG,
          lineWidth: 1,
          text: qt.QUAD_LABELS[qk],
          textColor: isHot ? theme.PATH_EDGE : theme.TEXT_MUTED,
          font: `700 8.5px ${S.fonts.codeFamily}`,
          alpha: isDisjoint ? 0.65 : 1
        });
      }
    }

    // Tree nodes (borderless rounded rects; leaves show actual (x,y) point coordinates stacked vertically)
    for (const entry of treePos.values()) {
      const nd = entry.node;
      const role = nodeStates[nd.id] || 'default';
      const colors = resolveNodeColors(theme, role);
      const recId = `qt:node:${nd.id}`;
      const isHovered = hoveredRecordId === recId;
      const isSelected = selectedNodeSet.has(nd.id);
      const nodeH = entry.h || M.nodeH;
      const alpha = role === 'disjoint' ? 0.58 : 1;
      const pts = nd.points || [];
      const bgFill = nd.divided && role === 'default' ? theme.SECONDARY_FILL : colors.fill;
      const fgColor = nd.divided && role === 'default' ? theme.SECONDARY_TEXT : colors.text;

      const cells = [];
      if (nd.divided) {
        cells.push(
          vp.rectCell({
            offsetX: 0,
            offsetY: 0,
            w: M.nodeW,
            h: nodeH,
            radius: 8,
            fill: bgFill,
            stroke: null,
            lineWidth: 0,
            text: `#${nd.id}`,
            textColor: fgColor,
            font: `700 11px ${S.fonts.codeFamily}`,
            maxWidth: M.nodeW - 8
          })
        );
      } else if (pts.length === 0) {
        cells.push(
          vp.rectCell({
            offsetX: 0,
            offsetY: 0,
            w: M.nodeW,
            h: nodeH,
            radius: 8,
            fill: bgFill,
            stroke: null,
            lineWidth: 0,
            text: '∅',
            textColor: role === 'default' ? theme.TEXT_MUTED : fgColor,
            font: `700 12px ${S.fonts.codeFamily}`,
            maxWidth: M.nodeW - 8
          })
        );
      } else if (pts.length === 1) {
        const p = pts[0];
        cells.push(
          vp.rectCell({
            offsetX: 0,
            offsetY: 0,
            w: M.nodeW,
            h: nodeH,
            radius: 8,
            fill: bgFill,
            stroke: null,
            lineWidth: 0,
            text: `(${p.x},${p.y})`,
            textColor: fgColor,
            font: `700 9.5px ${S.fonts.codeFamily}`,
            maxWidth: M.nodeW - 6
          })
        );
      } else {
        // Multi-point leaf: rounded container + vertically stacked (x,y) coordinate rows
        cells.push(
          vp.rectCell({
            offsetX: 0,
            offsetY: 0,
            w: M.nodeW,
            h: nodeH,
            radius: 8,
            fill: bgFill,
            stroke: null,
            lineWidth: 0
          })
        );
        const startY = (nodeH - pts.length * M.ptRowH) / 2;
        pts.forEach((p, pIdx) => {
          const pActive = selectedPointSet.has(p.id) || pointStates[p.id] === 'found';
          const rowFill = pActive && role === 'default' ? theme.FOUND : theme.TRANSPARENT;
          const rowText = pActive && role === 'default' ? theme.FOUND_TEXT : fgColor;
          cells.push(
            vp.rectCell({
              offsetX: 4,
              offsetY: startY + pIdx * M.ptRowH,
              w: M.nodeW - 8,
              h: M.ptRowH,
              radius: 4,
              fill: rowFill,
              stroke: null,
              lineWidth: 0,
              text: `(${p.x},${p.y})`,
              textColor: rowText,
              font: `700 9px ${S.fonts.codeFamily}`,
              maxWidth: M.nodeW - 10
            })
          );
        });
      }

      const relatedIds = new Set([recId]);
      if (!nd.divided) {
        for (const p of pts) relatedIds.add(`qt:pt:${p.id}`);
      }

      canvas.addRecord({
        id: recId,
        entityId: nd.id,
        x: entry.x - M.nodeW / 2,
        y: entry.y - nodeH / 2,
        w: M.nodeW,
        h: nodeH,
        alpha,
        cells,
        interactive: true,
        relatedIds,
        hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: M.nodeW, h: nodeH }],
        ringColor: isHovered || isSelected ? theme.RING_FOCUS : null,
        ringRadius: 10,
        payload: {
          kind: 'node',
          id: nd.id,
          x: nd.x,
          y: nd.y,
          w: nd.w,
          h: nd.h,
          pointIds: nd.divided ? [] : pts.map(p => p.id)
        },
        tooltip: {
          text: nd.divided
            ? `Internal node #${nd.id}: [${nd.x}..${nd.x + nd.w}, ${nd.y}..${nd.y + nd.h}]`
            : `Leaf #${nd.id}: ${pts.length}/${state.capacity} pts ${pts.map(p => `(${p.x},${p.y})`).join(' ')} in [${nd.x}..${nd.x + nd.w}, ${nd.y}..${nd.y + nd.h}]`,
          color: theme.RING_FOCUS,
          anchorY: entry.y - nodeH / 2 - 4
        }
      });
    }

    // Live operation result pill beneath the 2D plane
    if (meta.resultPill && meta.resultPill.text) {
      const pc = resolvePillColors(theme, meta.resultPill.tone);
      canvas.addOverlay({
        id: 'qt:result-pill',
        kind: 'pill',
        x: planeX + planeSize / 2,
        y: planeY + planeSize + 32,
        h: 24,
        padX: 16,
        radius: 7,
        fill: pc.fill,
        stroke: pc.fill,
        lineWidth: 1,
        text: meta.resultPill.text,
        textColor: pc.text,
        font: `700 12px ${S.fonts.codeFamily}`,
        alpha: 1
      });
    }
  }

  const QuadtreeSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return qt.QuadtreeLayout.getBounds(null);
    },

    buildScene(ctx) {
      const S = core.VISUAL_STANDARD;
      const M = qt.QT_METRICS;
      const vp = core.visualPrimitives;
      const { snapA, snapB, theme, viewOpts = {}, hoveredRecordId } = ctx;
      const activeSnap = snapB || snapA;
      const canvas = vp.createSceneCanvas({ trackOrder: true });

      if (!activeSnap?.state?.root) {
        return canvas.build({
          guides: [],
          backConnectors: [],
          bounds: qt.QuadtreeLayout.getBounds(null)
        });
      }

      const resolved =
        activeSnap.resolved && activeSnap.resolved.structView === Boolean(viewOpts.structView)
          ? activeSnap.resolved
          : qt.QuadtreeLayout.resolve(activeSnap, viewOpts);

      if (resolved.structView) {
        drawStructView(vp, S, M, canvas, activeSnap.state, activeSnap.meta || {}, resolved, theme, viewOpts, hoveredRecordId);
      } else {
        drawDualView(vp, S, M, canvas, activeSnap.state, activeSnap.meta || {}, resolved, theme, viewOpts, hoveredRecordId);
      }

      return canvas.build({
        guides: [],
        backConnectors: [],
        useDrawOrder: true,
        bounds: resolved.bounds
      });
    }
  });

  qt.QuadtreeSceneCompiler = QuadtreeSceneCompiler;
})(globalThis);
