(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const qt = (domains.quadtree = domains.quadtree || {});

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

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

  function indexTreeNodes(rootNode, posMap) {
    const map = new Map();
    if (!rootNode || !posMap) return map;
    const walk = (nd, parentId = null, quadKey = null) => {
      if (!nd) return;
      const entry = posMap.get(nd.id);
      if (entry) {
        map.set(nd.id, {
          node: nd,
          x: entry.x,
          y: entry.y,
          h: entry.h,
          selfW: entry.selfW,
          parentId,
          quadKey
        });
      }
      if (nd.divided && nd.children) {
        for (const qk of qt.QUAD_KEYS) {
          walk(nd.children[qk], nd.id, qk);
        }
      }
    };
    walk(rootNode);
    return map;
  }

  function indexPoints(rootNode) {
    const map = new Map();
    const walk = nd => {
      if (!nd) return;
      if (!nd.divided && nd.points) {
        for (const pt of nd.points) {
          map.set(pt.id, { pt, leafId: nd.id });
        }
      }
      if (nd.divided && nd.children) {
        for (const qk of qt.QUAD_KEYS) walk(nd.children[qk]);
      }
    };
    walk(rootNode);
    return map;
  }

  function collectStructPointBoxes(M, structPos) {
    const map = new Map();
    if (!structPos) return map;
    for (const entry of structPos.values()) {
      const nd = entry.node;
      if (!nd.points || nd.points.length === 0) continue;
      const count = nd.points.length;
      const ptsRowW = count * M.ptBoxW + (count - 1) * M.ptBoxGap;
      const ptsStartX = entry.x - ptsRowW / 2;
      const ptsY = entry.y + M.structCellH + 34;
      nd.points.forEach((pt, idx) => {
        map.set(pt.id, {
          pt,
          ownerId: nd.id,
          isFirst: idx === 0,
          x: ptsStartX + idx * (M.ptBoxW + M.ptBoxGap),
          y: ptsY
        });
      });
    }
    return map;
  }

  function emitResultPillOverlay(S, canvas, theme, metaA, metaB, hasB, t, x, y) {
    const pillA = metaA?.resultPill && metaA.resultPill.text ? metaA.resultPill : null;
    const pillB = metaB?.resultPill && metaB.resultPill.text ? metaB.resultPill : null;
    let activePill = hasB ? pillB : pillA;
    let pillAlpha = 1;
    if (hasB) {
      if (!pillA && pillB) {
        pillAlpha = clamp01(t * 1.5);
      } else if (pillA && !pillB) {
        activePill = pillA;
        pillAlpha = clamp01(1 - t * 1.5);
      }
    }
    if (!activePill || pillAlpha <= 0.02) return;
    const pc = resolvePillColors(theme, activePill.tone);
    canvas.addOverlay({
      id: 'qt:result-pill',
      kind: 'pill',
      x,
      y,
      h: 24,
      padX: 16,
      radius: 7,
      fill: pc.fill,
      stroke: pc.fill,
      lineWidth: 1,
      text: activePill.text,
      textColor: pc.text,
      font: `700 12px ${S.fonts.codeFamily}`,
      alpha: pillAlpha
    });
  }

  function drawStructView(vp, S, M, canvas, snapA, snapB, resolvedA, resolvedB, t, theme, viewOpts, hoveredRecordId) {
    const hasB = Boolean(snapB && snapB.state?.root && resolvedB?.structPos);
    const metaA = snapA?.meta || {};
    const metaB = hasB ? snapB.meta || {} : metaA;
    const activeMeta = hasB && t >= 0.5 ? metaB : metaA;
    const activeState = hasB && t >= 0.5 ? snapB.state : snapA.state;
    const showNulls = viewOpts.showNulls !== false;

    const nodeStatesA = metaA.nodeStates || {};
    const nodeStatesB = metaB.nodeStates || {};
    const pointStatesA = metaA.pointStates || {};
    const pointStatesB = metaB.pointStates || {};
    const activeEdgeKeys = new Set((activeMeta.activeEdges || []).map(e => `${e.from}:${e.to}`));
    const selectedNodeSet = new Set(activeMeta.selectedNodeIds || []);
    const selectedPointSet = new Set(activeMeta.selectedPointIds || []);

    const mapA = indexTreeNodes(snapA.state.root, resolvedA.structPos);
    const mapB = hasB ? indexTreeNodes(snapB.state.root, resolvedB.structPos) : mapA;

    const structRenderMap = new Map();
    const allNodeIds = new Set([...mapA.keys(), ...mapB.keys()]);
    for (const id of allNodeIds) {
      const a = mapA.get(id);
      const b = mapB.get(id);
      const roleA = nodeStatesA[id] || 'default';
      const roleB = nodeStatesB[id] || 'default';
      const baseAlphaA = roleA === 'disjoint' ? 0.6 : 1;
      const baseAlphaB = roleB === 'disjoint' ? 0.6 : 1;

      if (a && b) {
        structRenderMap.set(id, {
          node: hasB && t >= 0.5 ? b.node : a.node,
          x: hasB ? lerp(a.x, b.x, t) : a.x,
          y: hasB ? lerp(a.y, b.y, t) : a.y,
          selfW: b.selfW,
          scale: 1,
          alpha: hasB ? lerp(baseAlphaA, baseAlphaB, t) : baseAlphaA,
          edgeAlpha: hasB ? lerp(baseAlphaA, baseAlphaB, t) : baseAlphaA,
          role: hasB && t >= 0.5 ? roleB : roleA,
          parentId: b.parentId,
          quadKey: b.quadKey
        });
      } else if (!a && b) {
        const pA = b.parentId != null ? mapA.get(b.parentId) : null;
        const pB = b.parentId != null ? mapB.get(b.parentId) : null;
        const startX = pA ? pA.x : pB ? pB.x : b.x;
        const startY = pA ? pA.y + 18 : pB ? pB.y + 18 : b.y - 44;
        structRenderMap.set(id, {
          node: b.node,
          x: lerp(startX, b.x, t),
          y: lerp(startY, b.y, t),
          selfW: b.selfW,
          scale: 0.35 + 0.65 * t,
          alpha: clamp01(t * 1.35) * baseAlphaB,
          edgeAlpha: clamp01(t * 1.25) * baseAlphaB,
          role: roleB,
          parentId: b.parentId,
          quadKey: b.quadKey
        });
      } else if (a && !b && hasB && t < 0.88) {
        const pB = a.parentId != null ? mapB.get(a.parentId) : null;
        const pA = a.parentId != null ? mapA.get(a.parentId) : null;
        const endX = pB ? pB.x : pA ? pA.x : a.x;
        const endY = pB ? pB.y + 18 : pA ? pA.y + 18 : a.y - 44;
        const fade = clamp01(1 - t * 1.2);
        structRenderMap.set(id, {
          node: a.node,
          x: lerp(a.x, endX, t),
          y: lerp(a.y, endY, t),
          selfW: a.selfW,
          scale: Math.max(0.18, 1 - 0.78 * t),
          alpha: fade * baseAlphaA,
          edgeAlpha: clamp01(1 - t * 1.3) * baseAlphaA,
          role: roleA,
          parentId: a.parentId,
          quadKey: a.quadKey
        });
      }
    }

    const ptMapA = collectStructPointBoxes(M, resolvedA.structPos);
    const ptMapB = hasB ? collectStructPointBoxes(M, resolvedB.structPos) : ptMapA;
    const ptRenderList = [];
    const allPtIds = new Set([...ptMapA.keys(), ...ptMapB.keys()]);
    for (const ptId of allPtIds) {
      const a = ptMapA.get(ptId);
      const b = ptMapB.get(ptId);
      const pRoleA = pointStatesA[ptId] || 'default';
      const pRoleB = pointStatesB[ptId] || 'default';
      if (a && b) {
        const ownerEntry = structRenderMap.get(b.ownerId);
        const alpha = ownerEntry ? ownerEntry.alpha : 1;
        ptRenderList.push({
          pt: b.pt,
          ownerId: b.ownerId,
          isFirst: b.isFirst,
          x: hasB ? lerp(a.x, b.x, t) : a.x,
          y: hasB ? lerp(a.y, b.y, t) : a.y,
          scale: 1,
          alpha,
          role: hasB && t >= 0.5 ? pRoleB : pRoleA
        });
      } else if (!a && b) {
        const ownerEntry = structRenderMap.get(b.ownerId);
        const ownerLeft = ownerEntry ? ownerEntry.x - (ownerEntry.selfW * ownerEntry.scale) / 2 : b.x;
        const startX = ownerEntry ? ownerLeft + (M.structCellW / 2) * ownerEntry.scale - M.ptBoxW / 2 : b.x;
        const startY = ownerEntry ? ownerEntry.y + 8 : b.y - 36;
        const ownerAlpha = ownerEntry ? ownerEntry.alpha : 1;
        ptRenderList.push({
          pt: b.pt,
          ownerId: b.ownerId,
          isFirst: b.isFirst,
          x: lerp(startX, b.x, t),
          y: lerp(startY, b.y, t),
          scale: 0.4 + 0.6 * t,
          alpha: clamp01(t * 1.4) * ownerAlpha,
          role: pRoleB
        });
      } else if (a && !b && hasB && t < 0.85) {
        const ownerEntry = structRenderMap.get(a.ownerId);
        const ownerLeft = ownerEntry ? ownerEntry.x - (ownerEntry.selfW * ownerEntry.scale) / 2 : a.x;
        const endX = ownerEntry ? ownerLeft + (M.structCellW / 2) * ownerEntry.scale - M.ptBoxW / 2 : a.x;
        const endY = ownerEntry ? ownerEntry.y + 8 : a.y - 36;
        ptRenderList.push({
          pt: a.pt,
          ownerId: a.ownerId,
          isFirst: a.isFirst,
          x: lerp(a.x, endX, t),
          y: lerp(a.y, endY, t),
          scale: Math.max(0.2, 1 - 0.72 * t),
          alpha: clamp01(1 - t * 1.25) * (ownerEntry ? ownerEntry.alpha : 1),
          role: pRoleA
        });
      }
    }

    const deferredConnectors = [];
    const deferredBundles = [];

    const rootEntry = structRenderMap.get(activeState.root.id);
    if (rootEntry) {
      const sc = rootEntry.scale ?? 1;
      const rootLeftX = rootEntry.x - (rootEntry.selfW * sc) / 2;
      const rootTopY = rootEntry.y + (M.structCellH * (1 - sc)) / 2;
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
          target: { x: rootLeftX, y: rootTopY + (M.structCellH * sc) / 2 },
          lineWidth: S.stroke.normalWidth,
          head: S.stroke.arrowHeadLength,
          alpha: rootEntry.alpha
        })
      );
    }

    // Queue child pointer connectors AFTER all QuadNode boxes so arrows stay visible on top
    for (const entry of structRenderMap.values()) {
      if (entry.parentId == null) continue;
      const pEntry = structRenderMap.get(entry.parentId);
      if (!pEntry) continue;
      const qIdx = qt.QUAD_KEYS.indexOf(entry.quadKey);
      if (qIdx < 0) continue;

      const pSc = pEntry.scale ?? 1;
      const cSc = entry.scale ?? 1;
      const pLeftX = pEntry.x - (pEntry.selfW * pSc) / 2;
      const pTopY = pEntry.y + (M.structCellH * (1 - pSc)) / 2;
      const cTopY = entry.y + (M.structCellH * (1 - cSc)) / 2;

      const dotX = pLeftX + ((qIdx + 1) * (M.structCellW + M.structGap) + M.structCellW / 2) * pSc;
      const dotY = pTopY + (M.structCellH * pSc) / 2;
      const targetX = entry.x;
      const targetY = cTopY;
      const isHot = activeEdgeKeys.has(`${pEntry.node.id}:${entry.node.id}`);
      const edgeAlpha = Math.min(entry.edgeAlpha ?? entry.alpha, pEntry.alpha);
      if (edgeAlpha <= 0.02) continue;

      deferredConnectors.push(
        vp.connector({
          id: `qt:struct:edge:${pEntry.node.id}:${entry.node.id}`,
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
          alpha: entry.role === 'disjoint' ? edgeAlpha * 0.8 : edgeAlpha
        })
      );
    }

    // Draw each QuadNode memory struct: bounds header badge + [pts* | nw | ne | sw | se]
    const slotLabels = ['pts', 'NW', 'NE', 'SW', 'SE'];
    for (const entry of structRenderMap.values()) {
      const nd = entry.node;
      const role = entry.role;
      const colors = resolveNodeColors(theme, role);
      const sc = entry.scale ?? 1;
      const leftX = entry.x - (entry.selfW * sc) / 2;
      const topY = entry.y + (M.structCellH * (1 - sc)) / 2;
      const alpha = entry.alpha;
      if (alpha <= 0.02) continue;

      const recId = `qt:struct:${nd.id}`;
      const isHovered = hoveredRecordId === recId;
      const boundsStr = `#${nd.id} [${nd.x}..${nd.x + nd.w}, ${nd.y}..${nd.y + nd.h}]`;

      canvas.addOverlay({
        id: `qt:struct:bounds:${nd.id}`,
        kind: 'pill',
        x: entry.x,
        y: topY - 14 * sc,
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
        scale: sc,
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

      for (let i = 0; i < 5; i++) {
        canvas.addOverlay(
          vp.textLabel({
            id: `qt:struct:flbl:${nd.id}:${i}`,
            x: leftX + (i * (M.structCellW + M.structGap) + M.structCellW / 2) * sc,
            y: topY + (M.structCellH + 10) * sc,
            text: slotLabels[i],
            font: `600 9px ${S.fonts.codeFamily}`,
            align: 'center',
            baseline: 'middle',
            color: theme.TEXT_MUTED,
            alpha
          })
        );
      }
    }

    // Draw linked point structs & pts* arrows smoothly
    for (const pItem of ptRenderList) {
      const { pt, ownerId, isFirst, scale: pSc, alpha: pAlpha, role: pRole } = pItem;
      if (pAlpha <= 0.02) continue;
      const pColors = resolveNodeColors(theme, pRole);
      const bx = pItem.x + (M.ptBoxW * (1 - pSc)) / 2;
      const by = pItem.y + (M.ptBoxH * (1 - pSc)) / 2;
      const ptRecId = `qt:struct:pt:${pt.id}`;
      const isPtSelected = selectedPointSet.has(pt.id);
      const isPtHovered = hoveredRecordId === ptRecId;
      const ownerRecId = `qt:struct:${ownerId}`;
      const ownerEntry = structRenderMap.get(ownerId);

      if (isFirst && ownerEntry) {
        const oSc = ownerEntry.scale ?? 1;
        const ownerLeft = ownerEntry.x - (ownerEntry.selfW * oSc) / 2;
        const ownerTop = ownerEntry.y + (M.structCellH * (1 - oSc)) / 2;
        deferredConnectors.push(
          vp.connector({
            id: `qt:struct:pts-arrow:${ownerId}`,
            route: 'straight',
            x1: ownerLeft + (M.structCellW / 2) * oSc,
            y1: ownerTop + (M.structCellH / 2) * oSc,
            x2: bx + (M.ptBoxW * pSc) / 2,
            y2: by,
            color: theme.PTR_BLUE,
            lineWidth: 2,
            showHead: true,
            head: 9,
            alpha: Math.min(ownerEntry.alpha, pAlpha)
          })
        );
      }

      canvas.addRecord({
        id: ptRecId,
        entityId: pt.id,
        x: bx,
        y: by,
        w: M.ptBoxW,
        h: M.ptBoxH,
        scale: pSc,
        alpha: pAlpha,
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
        relatedIds: new Set([ptRecId, ownerRecId]),
        ringColor: isPtHovered || isPtSelected ? theme.RING_FOCUS : null,
        ringRadius: 8,
        hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: M.ptBoxW, h: M.ptBoxH }],
        payload: { kind: 'point', id: pt.id, x: pt.x, y: pt.y, leafId: ownerId },
        tooltip: {
          text: `Point (${pt.x}, ${pt.y}) in leaf #${ownerId}`,
          color: theme.RING_FOCUS,
          anchorY: by - 4
        }
      });
    }

    // Emit pointer handle bundles and blue arrow connectors LAST so arrows render cleanly on top of node boxes
    for (const bundle of deferredBundles) canvas.addBundle(bundle);
    for (const con of deferredConnectors) canvas.addConnector(con);

    const boundsB = resolvedB?.bounds || resolvedA.bounds;
    emitResultPillOverlay(S, canvas, theme, metaA, metaB, hasB, t, 0, boundsB.maxY - 26);
  }

  function drawDualView(vp, S, M, canvas, snapA, snapB, resolvedA, resolvedB, t, theme, viewOpts, hoveredRecordId) {
    const hasB = Boolean(snapB && snapB.state?.root && resolvedB?.treePos);
    const metaA = snapA?.meta || {};
    const metaB = hasB ? snapB.meta || {} : metaA;
    const activeMeta = hasB && t >= 0.5 ? metaB : metaA;
    const activeState = hasB && t >= 0.5 ? snapB.state : snapA.state;
    const showLabels = viewOpts.showLabels !== false;

    const planeX = hasB ? lerp(resolvedA.planeX, resolvedB.planeX, t) : resolvedA.planeX;
    const planeY = hasB ? lerp(resolvedA.planeY, resolvedB.planeY, t) : resolvedA.planeY;
    const planeSize = hasB ? lerp(resolvedA.planeSize, resolvedB.planeSize, t) : resolvedA.planeSize;
    const scale = planeSize / qt.WORLD_SIZE;

    const nodeStatesA = metaA.nodeStates || {};
    const nodeStatesB = metaB.nodeStates || {};
    const pointStatesA = metaA.pointStates || {};
    const pointStatesB = metaB.pointStates || {};
    const activeEdgeKeys = new Set((activeMeta.activeEdges || []).map(e => `${e.from}:${e.to}`));
    const selectedNodeSet = new Set(activeMeta.selectedNodeIds || []);
    const selectedPointSet = new Set(activeMeta.selectedPointIds || []);

    const ptsMapA = indexPoints(snapA.state.root);
    const ptsMapB = hasB ? indexPoints(snapB.state.root) : ptsMapA;
    const treeMapA = indexTreeNodes(snapA.state.root, resolvedA.treePos);
    const treeMapB = hasB ? indexTreeNodes(snapB.state.root, resolvedB.treePos) : treeMapA;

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
        text: `2D Space [0..100]² · Cap = ${activeState.capacity}`,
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

    // Highlight leaf / active quadrant regions & crosshair split lines smoothly
    const allRegionIds = new Set([...treeMapA.keys(), ...treeMapB.keys()]);
    const regionAlphaFor = (entry, role) => {
      if (!entry || !role) return 0;
      const nd = entry.node;
      if (nd.divided && role !== 'found' && role !== 'disjoint') return 0;
      return role === 'disjoint' ? 0.55 : role === 'found' ? 0.34 : 0.42;
    };

    for (const id of allRegionIds) {
      const a = treeMapA.get(id);
      const b = treeMapB.get(id);
      const roleA = nodeStatesA[id];
      const roleB = nodeStatesB[id];
      const aAlphaA = regionAlphaFor(a, roleA);
      const aAlphaB = regionAlphaFor(b, roleB);
      const rAlpha = hasB ? lerp(aAlphaA, aAlphaB, t) : aAlphaA;
      const refEntry = b || a;
      const nd = refEntry.node;

      if (rAlpha > 0.02) {
        const useRole = hasB ? (aAlphaB > 0 && t >= 0.5 ? roleB : roleA || roleB) : roleA;
        const colors = resolveNodeColors(theme, useRole);
        const rx = planeX + nd.x * scale;
        const ry = planeY + nd.y * scale;
        const rw = nd.w * scale;
        const rh = nd.h * scale;
        canvas.addRecord({
          id: `qt:region:${nd.id}`,
          entityId: nd.id,
          x: rx,
          y: ry,
          w: rw,
          h: rh,
          alpha: rAlpha,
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

      const divA = Boolean(a?.node?.divided);
      const divB = Boolean(b?.node?.divided);
      if (divA || divB) {
        const prog = !hasB ? 1 : divA && divB ? 1 : divB ? clamp01(t) : clamp01(1 - t);
        if (prog > 0.03) {
          const rx = planeX + nd.x * scale;
          const ry = planeY + nd.y * scale;
          const rw = nd.w * scale;
          const rh = nd.h * scale;
          const mx = rx + rw / 2;
          const my = ry + rh / 2;
          const lineAlpha = 0.72 * prog;
          canvas.addConnector(
            vp.connector({
              id: `qt:split:v:${nd.id}`,
              route: 'straight',
              x1: mx,
              y1: my - (rh / 2) * prog,
              x2: mx,
              y2: my + (rh / 2) * prog,
              color: theme.PTR_BLUE,
              lineWidth: 1.8,
              showHead: false,
              alpha: lineAlpha
            })
          );
          canvas.addConnector(
            vp.connector({
              id: `qt:split:h:${nd.id}`,
              route: 'straight',
              x1: mx - (rw / 2) * prog,
              y1: my,
              x2: mx + (rw / 2) * prog,
              y2: my,
              color: theme.PTR_BLUE,
              lineWidth: 1.8,
              showHead: false,
              alpha: lineAlpha
            })
          );
        }
      }
    }

    // Subtle NW / NE / SW / SE quadrant hints when root is divided
    if (activeState.root.divided) {
      const qHints = [
        ['NW', 10, 10],
        ['NE', 90, 10],
        ['SW', 10, 92],
        ['SE', 90, 92]
      ];
      const rootDivProg =
        !hasB || (snapA.state.root.divided && snapB.state.root.divided)
          ? 1
          : snapB.state.root.divided
            ? clamp01(t)
            : clamp01(1 - t);
      if (rootDivProg > 0.05) {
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
              alpha: 0.45 * rootDivProg
            })
          );
        });
      }
    }

    // Active range query box on 2D plane (with smooth fade-in / fade-out)
    const qbA = metaA.queryBox;
    const qbB = metaB.queryBox;
    const activeQB = hasB ? qbB || qbA : qbA;
    if (activeQB) {
      const qbAlpha = !hasB ? 1 : qbA && qbB ? 1 : qbB ? clamp01(t * 1.4) : clamp01(1 - t * 1.4);
      if (qbAlpha > 0.03) {
        const qx = planeX + activeQB.x * scale;
        const qy = planeY + activeQB.y * scale;
        const qw = activeQB.w * scale;
        const qh = activeQB.h * scale;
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
              alpha: qbAlpha
            })
          );
        });
      }
    }

    // Points inside 2D plane (smooth fade-in, scale-up, and fade-out)
    const pointFill = pRole =>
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

    const allPtIds = new Set([...ptsMapA.keys(), ...ptsMapB.keys()]);
    for (const ptId of allPtIds) {
      const pA = ptsMapA.get(ptId);
      const pB = ptsMapB.get(ptId);
      if (!pB && (!pA || !hasB || t >= 0.85)) continue;

      const pt = (pB || pA).pt;
      const ownerLeafId = (pB || pA).leafId;
      const pRoleA = pA ? pointStatesA[ptId] || 'default' : 'default';
      const pRoleB = pB ? pointStatesB[ptId] || 'default' : pRoleA;
      const pRole = hasB && pB && t >= 0.5 ? pRoleB : pRoleA;

      const alphaA = pRoleA === 'disjoint' ? 0.55 : 1;
      const alphaB = pRoleB === 'disjoint' ? 0.55 : 1;
      const rA = pRoleA === 'default' || pRoleA === 'disjoint' ? 6.5 : 8.5;
      const rB = pRoleB === 'default' || pRoleB === 'disjoint' ? 6.5 : 8.5;

      let ptScale = 1;
      let ptAlpha = alphaA;
      let r = rA;
      if (hasB) {
        if (pA && pB) {
          ptAlpha = lerp(alphaA, alphaB, t);
          r = lerp(rA, rB, t);
        } else if (!pA && pB) {
          ptScale = 0.35 + 0.65 * t;
          ptAlpha = clamp01(t * 1.4) * alphaB;
          r = rB;
        } else {
          ptScale = Math.max(0.15, 1 - 0.75 * t);
          ptAlpha = clamp01(1 - t * 1.25) * alphaA;
          r = rA;
        }
      }

      const cx = planeX + pt.x * scale;
      const cy = planeY + pt.y * scale;
      const recId = `qt:pt:${pt.id}`;
      const isHovered = hoveredRecordId === recId;
      const isSelected = selectedPointSet.has(pt.id);
      const fill = pointFill(pRole);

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
        scale: ptScale,
        alpha: ptAlpha,
        interactive: Boolean(pB || !hasB),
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

      if (showLabels && ptAlpha > 0.05) {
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
            alpha: ptAlpha
          })
        );
      }
    }

    // Active target marker (for Insert/Search/Delete traversal)
    const apA = metaA.activePoint;
    const apB = metaB.activePoint;
    if (apA || (hasB && apB)) {
      let ap = apA;
      let apAlpha = 1;
      if (hasB) {
        if (apA && apB) {
          ap = { x: lerp(apA.x, apB.x, t), y: lerp(apA.y, apB.y, t) };
        } else if (!apA && apB) {
          ap = apB;
          apAlpha = clamp01(t * 1.5);
        } else {
          ap = apA;
          apAlpha = clamp01(1 - t * 1.5);
        }
      }
      if (ap && apAlpha > 0.03) {
        canvas.addOverlay(
          vp.flashOverlay('ring', {
            id: 'qt:active-pt-ring',
            x: planeX + ap.x * scale,
            y: planeY + ap.y * scale,
            r: 12,
            color: theme.PATH_EDGE,
            stroke: theme.PATH_EDGE,
            lineWidth: 3,
            alpha: apAlpha
          })
        );
      }
    }

    // Right side: hierarchical 4-way Quadtree diagram (smooth glide + fade-in/out on node split & merge)
    const treeRenderMap = new Map();
    for (const id of allRegionIds) {
      const a = treeMapA.get(id);
      const b = treeMapB.get(id);
      const roleA = nodeStatesA[id] || 'default';
      const roleB = nodeStatesB[id] || 'default';
      const baseAlphaA = roleA === 'disjoint' ? 0.58 : 1;
      const baseAlphaB = roleB === 'disjoint' ? 0.58 : 1;

      if (a && b) {
        treeRenderMap.set(id, {
          node: hasB && t >= 0.5 ? b.node : a.node,
          x: hasB ? lerp(a.x, b.x, t) : a.x,
          y: hasB ? lerp(a.y, b.y, t) : a.y,
          h: hasB ? lerp(a.h || M.nodeH, b.h || M.nodeH, t) : a.h || M.nodeH,
          scale: 1,
          alpha: hasB ? lerp(baseAlphaA, baseAlphaB, t) : baseAlphaA,
          edgeAlpha: hasB ? lerp(baseAlphaA, baseAlphaB, t) : baseAlphaA,
          role: hasB && t >= 0.5 ? roleB : roleA,
          parentId: b.parentId,
          quadKey: b.quadKey
        });
      } else if (!a && b) {
        const pA = b.parentId != null ? treeMapA.get(b.parentId) : null;
        const pB = b.parentId != null ? treeMapB.get(b.parentId) : null;
        const startX = pA ? pA.x : pB ? pB.x : b.x;
        const startY = pA ? pA.y : pB ? pB.y : b.y - 40;
        treeRenderMap.set(id, {
          node: b.node,
          x: lerp(startX, b.x, t),
          y: lerp(startY, b.y, t),
          h: b.h || M.nodeH,
          scale: 0.32 + 0.68 * t,
          alpha: clamp01(t * 1.35) * baseAlphaB,
          edgeAlpha: clamp01(t * 1.25) * baseAlphaB,
          role: roleB,
          parentId: b.parentId,
          quadKey: b.quadKey
        });
      } else if (a && !b && hasB && t < 0.88) {
        const pB = a.parentId != null ? treeMapB.get(a.parentId) : null;
        const pA = a.parentId != null ? treeMapA.get(a.parentId) : null;
        const endX = pB ? pB.x : pA ? pA.x : a.x;
        const endY = pB ? pB.y : pA ? pA.y : a.y - 40;
        treeRenderMap.set(id, {
          node: a.node,
          x: lerp(a.x, endX, t),
          y: lerp(a.y, endY, t),
          h: a.h || M.nodeH,
          scale: Math.max(0.15, 1 - 0.8 * t),
          alpha: clamp01(1 - t * 1.2) * baseAlphaA,
          edgeAlpha: clamp01(1 - t * 1.3) * baseAlphaA,
          role: roleA,
          parentId: a.parentId,
          quadKey: a.quadKey
        });
      }
    }

    const rootTreeEntry = treeRenderMap.get(activeState.root.id);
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
    for (const entry of treeRenderMap.values()) {
      if (entry.parentId == null) continue;
      const pEntry = treeRenderMap.get(entry.parentId);
      if (!pEntry) continue;
      const qk = entry.quadKey;
      const isHot = activeEdgeKeys.has(`${pEntry.node.id}:${entry.node.id}`);
      const isDisjoint = entry.role === 'disjoint';
      const parentH = pEntry.h * (pEntry.scale ?? 1);
      const childH = entry.h * (entry.scale ?? 1);
      const x1 = pEntry.x;
      const y1 = pEntry.y + parentH / 2;
      const x2 = entry.x;
      const y2 = entry.y - childH / 2;
      const baseAlpha = Math.min(entry.edgeAlpha ?? entry.alpha, pEntry.alpha);
      if (baseAlpha <= 0.02) continue;

      canvas.addConnector(
        vp.connector({
          id: `qt:edge:${pEntry.node.id}:${entry.node.id}`,
          route: 'straight',
          x1,
          y1,
          x2,
          y2,
          color: isHot ? theme.PATH_EDGE : isDisjoint ? theme.INACTIVE_EDGE : theme.PTR_BLUE,
          lineWidth: isHot ? S.stroke.highlightWidth : S.stroke.normalWidth - 0.5,
          showHead: false,
          alpha: isDisjoint ? baseAlpha * 0.85 : baseAlpha
        })
      );
      if (qk) {
        canvas.addOverlay({
          id: `qt:edge-lbl:${pEntry.node.id}:${entry.node.id}`,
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
          alpha: isDisjoint ? baseAlpha * 0.9 : baseAlpha
        });
      }
    }

    // Tree nodes (borderless rounded rects; leaves show actual (x,y) point coordinates stacked vertically)
    for (const entry of treeRenderMap.values()) {
      const nd = entry.node;
      const role = entry.role;
      const colors = resolveNodeColors(theme, role);
      const recId = `qt:node:${nd.id}`;
      const isHovered = hoveredRecordId === recId;
      const isSelected = selectedNodeSet.has(nd.id);
      const nodeH = entry.h || M.nodeH;
      const sc = entry.scale ?? 1;
      const alpha = entry.alpha;
      if (alpha <= 0.02) continue;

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
        pts.forEach(p => {
          const pActive = selectedPointSet.has(p.id) || pointStatesB[p.id] === 'found' || pointStatesA[p.id] === 'found';
          const rowFill = pActive && role === 'default' ? theme.FOUND : theme.TRANSPARENT;
          const rowText = pActive && role === 'default' ? theme.FOUND_TEXT : fgColor;
          cells.push(
            vp.rectCell({
              offsetX: 4,
              offsetY: startY + pts.indexOf(p) * M.ptRowH,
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

      const drawX = entry.x - (M.nodeW * sc) / 2;
      const drawY = entry.y - (nodeH * sc) / 2;
      canvas.addRecord({
        id: recId,
        entityId: nd.id,
        x: drawX,
        y: drawY,
        w: M.nodeW,
        h: nodeH,
        scale: sc,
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
            : `Leaf #${nd.id}: ${pts.length}/${activeState.capacity} pts ${pts.map(p => `(${p.x},${p.y})`).join(' ')} in [${nd.x}..${nd.x + nd.w}, ${nd.y}..${nd.y + nd.h}]`,
          color: theme.RING_FOCUS,
          anchorY: drawY - 4
        }
      });
    }

    // Live operation result pill beneath the 2D plane
    emitResultPillOverlay(S, canvas, theme, metaA, metaB, hasB, t, planeX + planeSize / 2, planeY + planeSize + 32);
  }

  function resolveBounds(resolvedA, resolvedB, hasB, t) {
    if (!hasB || !resolvedB?.bounds) return resolvedA.bounds;
    const a = resolvedA.bounds;
    const b = resolvedB.bounds;
    return {
      minX: Math.min(a.minX, lerp(a.minX, b.minX, t)),
      maxX: Math.max(a.maxX, lerp(a.maxX, b.maxX, t)),
      minY: Math.min(a.minY, lerp(a.minY, b.minY, t)),
      maxY: Math.max(a.maxY, lerp(a.maxY, b.maxY, t)),
      hasNodes: Boolean(a.hasNodes || b.hasNodes)
    };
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
      const canvas = vp.createSceneCanvas({ trackOrder: true });

      const baseSnap = snapA || snapB;
      if (!baseSnap?.state?.root) {
        return canvas.build({
          guides: [],
          backConnectors: [],
          bounds: qt.QuadtreeLayout.getBounds(null)
        });
      }

      const structView = Boolean(viewOpts.structView);
      const getResolved = snap =>
        snap?.resolved && snap.resolved.structView === structView
          ? snap.resolved
          : qt.QuadtreeLayout.resolve(snap, viewOpts);

      const resolvedA = getResolved(baseSnap);
      const hasSecond = Boolean(snapA && snapB && snapB.state?.root);
      const resolvedB = hasSecond ? getResolved(snapB) : resolvedA;
      const t = hasSecond ? clamp01(ctx.t ?? ctx.rawMorphProgress ?? 1) : 1;

      if (resolvedA.structView) {
        drawStructView(vp, S, M, canvas, baseSnap, hasSecond ? snapB : null, resolvedA, resolvedB, t, theme, viewOpts, hoveredRecordId);
      } else {
        drawDualView(vp, S, M, canvas, baseSnap, hasSecond ? snapB : null, resolvedA, resolvedB, t, theme, viewOpts, hoveredRecordId);
      }

      return canvas.build({
        guides: [],
        backConnectors: [],
        useDrawOrder: true,
        bounds: resolveBounds(resolvedA, resolvedB, hasSecond, t)
      });
    }
  });

  qt.QuadtreeSceneCompiler = QuadtreeSceneCompiler;
})(globalThis);
