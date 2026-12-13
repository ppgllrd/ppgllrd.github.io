(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const mg = (domains.matrixgraph = domains.matrixgraph || {});

  function getRoleStyle(theme, role, defaults) {
    switch (role) {
      case 'ACTIVE':
        return { fill: theme.WARM_CELL_BG, stroke: theme.PATH_EDGE, text: defaults.text };
      case 'NEW':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN, text: defaults.text };
      case 'MODIFIED':
        return { fill: theme.DICT_VAL_BG, stroke: theme.PATH_EDGE, text: defaults.text };
      case 'FOUND':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN, text: defaults.text };
      case 'DELETE':
        return { fill: theme.EMPTY_FILL, stroke: theme.RED, text: defaults.text };
      default:
        return defaults;
    }
  }

  function getConnectorStyle(theme, role, isHovered = false) {
    if (isHovered) {
      return { color: theme.RING_FOCUS, lineWidth: 4.4 };
    }
    switch (role) {
      case 'NEW':
        return { color: theme.GREEN, lineWidth: 3.8 };
      case 'DELETE':
        return { color: theme.RED, lineWidth: 3.8 };
      case 'FOUND':
        return { color: theme.GREEN, lineWidth: 3.8 };
      case 'ACTIVE':
      case 'MODIFIED':
        return { color: theme.PATH_EDGE, lineWidth: 3.6 };
      default:
        return { color: theme.PTR_BLUE, lineWidth: 2.5 };
    }
  }

  function buildVertexTooltip(v, idx, neighbors, theme) {
    return {
      text: `Vertex ${v}  |  index = ${idx}  |  neighbors = ${mg.formatSet(neighbors)}`,
      color: theme.PTR_BLUE
    };
  }

  function renderSegmentsLine(scene, vp, theme, idPrefix, startX, y, segments, fontSize, defaultColor, alpha = 1) {
    const charW = fontSize * 0.615;
    let curX = startX;
    segments.forEach((seg, idx) => {
      const txt = String(seg.text ?? '');
      if (!txt) return;
      const col =
        seg.role === 'vertex'
          ? theme.VAL_TEXT
          : seg.role === 'op'
            ? theme.PTR_BLUE
            : seg.role === 'muted'
              ? theme.EMPTY_TEXT
              : defaultColor;
      const weight = seg.role === 'vertex' || seg.role === 'op' ? '700' : '600';
      const segW = txt.length * charW;
      scene.addOverlay(
        vp.textLabel({
          id: `${idPrefix}:s${idx}`,
          text: txt,
          x: curX + segW / 2,
          y,
          font: `${weight} ${fontSize}px ${vp.FONT_CODE}`,
          color: col,
          align: 'center',
          baseline: 'middle',
          alpha
        })
      );
      curX += segW;
    });
    return curX - startX;
  }

  function renderColoredPairText(scene, vp, theme, idPrefix, cx, cy, pairStr, fontSize, alpha = 1) {
    const str = String(pairStr ?? '');
    const charW = fontSize * 0.62;
    const edgeMatch = /^([A-Z][A-Z0-9]{0,2})\s*-\s*([A-Z][A-Z0-9]{0,2})$/.exec(str);
    const innerMatch = /^\(([^,]+),\s*([^)]+)\)$/.exec(str);
    const termMatch = /^([A-Z][A-Z0-9]{0,2}):(\d+)$/.exec(str);
    const isVertexToken = /^[A-Z][A-Z0-9]{0,2}$/.test(str);

    let pieces = null;
    if (edgeMatch) {
      pieces = [
        { text: edgeMatch[1], color: theme.VAL_TEXT },
        { text: ' - ', color: theme.PTR_BLUE },
        { text: edgeMatch[2], color: theme.VAL_TEXT }
      ];
    } else if (innerMatch) {
      pieces = [
        { text: '(', color: theme.TEXT_DARK },
        { text: innerMatch[1], color: theme.VAL_TEXT },
        { text: ', ', color: theme.TEXT_DARK },
        { text: innerMatch[2], color: theme.VAL_TEXT },
        { text: ')', color: theme.TEXT_DARK }
      ];
    } else if (termMatch) {
      pieces = [
        { text: termMatch[1], color: theme.VAL_TEXT },
        { text: `:${termMatch[2]}`, color: theme.TEXT_DARK }
      ];
    } else {
      scene.addOverlay(
        vp.textLabel({
          id: `${idPrefix}:txt`,
          text: str,
          x: cx,
          y: cy,
          font: `700 ${fontSize}px ${vp.FONT_CODE}`,
          color: isVertexToken ? theme.VAL_TEXT : theme.TEXT_DARK,
          align: 'center',
          baseline: 'middle',
          alpha
        })
      );
      return;
    }

    const totalW = pieces.reduce((acc, p) => acc + p.text.length * charW, 0);
    let curX = cx - totalW / 2;
    pieces.forEach((p, idx) => {
      const pw = p.text.length * charW;
      scene.addOverlay(
        vp.textLabel({
          id: `${idPrefix}:p${idx}`,
          text: p.text,
          x: curX + pw / 2,
          y: cy,
          font: `700 ${fontSize}px ${vp.FONT_CODE}`,
          color: p.color,
          align: 'center',
          baseline: 'middle',
          alpha
        })
      );
      curX += pw;
    });
  }

  function renderQuerySetBar(scene, vp, theme, resultBox, querySet) {
    const baseY = resultBox.y + 38;
    const labelStr = querySet.label || 'Result =';
    const items = querySet.items || [];
    const startX = resultBox.x + 12;

    if (querySet.candidate || querySet.statusTag) {
      const topY = resultBox.y + 8;
      let cx = startX;
      if (querySet.candidate) {
        const prefixText = querySet.op === 'edges' ? 'Edge:' : 'Vertex:';
        scene.addOverlay(
          vp.textLabel({
            id: 'mg-qset:cand-prefix',
            text: prefixText,
            x: cx,
            y: topY,
            font: `600 13.5px ${vp.FONT_VALUE}`,
            color: theme.TEXT_MUTED,
            align: 'left',
            baseline: 'middle'
          })
        );
        cx += querySet.op === 'edges' ? 48 : 58;

        const candW = Math.max(34, querySet.candidate.length * 9.5 + 16);
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'mg-qset:cand-bg',
            x: cx,
            y: topY - 12,
            w: candW,
            h: 24,
            radius: 7,
            fill: theme.WARM_CELL_BG,
            stroke: null,
            lineWidth: 0
          })
        );
        renderColoredPairText(scene, vp, theme, 'mg-qset:cand', cx + candW / 2, topY, querySet.candidate, 13.5, 1);
        cx += candW + 12;
      }

      if (querySet.statusTag) {
        const isMatch = querySet.activeMode === 'MATCH';
        const isNew = querySet.activeMode === 'NEW';
        const chipFill = isNew ? theme.NODE_VAL_BG : isMatch ? theme.WARM_CELL_BG : theme.NODE_PTR_BG;
        const chipTextCol = isNew ? theme.POSITIVE_LABEL : isMatch ? theme.EMPTY_TEXT : theme.PTR_BLUE;
        const tagLen = querySet.statusSegments
          ? querySet.statusSegments.reduce((s, seg) => s + String(seg.text || '').length, 0)
          : querySet.statusTag.length;
        const chipW = Math.max(82, tagLen * 8.2 + 18);
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'mg-qset:tag-bg',
            x: cx,
            y: topY - 12,
            w: chipW,
            h: 24,
            radius: 7,
            fill: chipFill,
            stroke: null,
            lineWidth: 0
          })
        );
        if (querySet.statusSegments && querySet.statusSegments.length > 0) {
          const innerW = tagLen * (12.5 * 0.615);
          renderSegmentsLine(
            scene,
            vp,
            theme,
            'mg-qset:tag',
            cx + (chipW - innerW) / 2,
            topY,
            querySet.statusSegments,
            12.5,
            chipTextCol,
            1
          );
        } else {
          scene.addOverlay(
            vp.textLabel({
              id: 'mg-qset:tag-txt',
              text: querySet.statusTag,
              x: cx + chipW / 2,
              y: topY,
              font: `700 12.5px ${vp.FONT_CODE}`,
              color: chipTextCol,
              align: 'center',
              baseline: 'middle'
            })
          );
        }
      }
    }

    scene.addOverlay(
      vp.textLabel({
        id: 'mg-qset:label',
        text: labelStr,
        x: startX,
        y: baseY,
        font: `700 15.5px ${vp.FONT_CODE}`,
        color: theme.PTR_BLUE,
        align: 'left',
        baseline: 'middle'
      })
    );

    let curX = startX + labelStr.length * 9.5 + 10;
    if (items.length === 0) {
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-qset:empty',
          text: querySet.countValue !== undefined ? String(querySet.countValue) : '∅',
          x: curX + 8,
          y: baseY,
          font: `700 17px ${vp.FONT_CODE}`,
          color: querySet.countValue !== undefined ? theme.TEXT_DARK : theme.EMPTY_TEXT,
          align: 'center',
          baseline: 'middle'
        })
      );
      return;
    }

    const showBraces = querySet.op === 'vertices' || querySet.op === 'edges' || querySet.op === 'numVertices';
    const countSuffix =
      (querySet.op === 'numVertices' || querySet.op === 'numEdges') && querySet.countValue !== undefined
        ? `  →  ${querySet.countValue}`
        : '';
    const maxAvail = resultBox.x + resultBox.w - curX - 24 - countSuffix.length * 9;
    const rawEstW =
      (showBraces ? 26 : 6) +
      items.reduce((acc, it) => acc + it.length * 9 + 14, 0) +
      Math.max(0, items.length - 1) * 12;
    const fontSize = rawEstW > maxAvail ? Math.max(10.5, 14.5 * (maxAvail / rawEstW)) : 14.5;
    const charW = fontSize * 0.62;

    if (showBraces) {
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-qset:lbrace',
          text: '{',
          x: curX + 5,
          y: baseY,
          font: `700 ${fontSize + 1}px ${vp.FONT_CODE}`,
          color: theme.TEXT_DARK,
          align: 'center',
          baseline: 'middle'
        })
      );
      curX += 14;
    }

    items.forEach((itemStr, idx) => {
      const itemW = Math.max(24, itemStr.length * charW + 10);
      const isHighlighted = idx === querySet.activeIndex;
      if (isHighlighted) {
        const isMatch = querySet.activeMode === 'MATCH';
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: `mg-qset:hl:${idx}`,
            x: curX,
            y: baseY - 13,
            w: itemW,
            h: 26,
            radius: 7,
            fill: isMatch ? theme.WARM_CELL_BG : theme.NODE_VAL_BG,
            stroke: isMatch ? theme.PATH_EDGE : theme.GREEN,
            lineWidth: 1.8
          })
        );
      }

      renderColoredPairText(scene, vp, theme, `mg-qset:item:${idx}`, curX + itemW / 2, baseY, itemStr, fontSize, 1);
      curX += itemW;
      if (idx < items.length - 1) {
        scene.addOverlay(
          vp.textLabel({
            id: `mg-qset:comma:${idx}`,
            text: querySet.op === 'numEdges' ? '+' : ',',
            x: curX + 5,
            y: baseY + (querySet.op === 'numEdges' ? 0 : 1),
            font: `700 ${fontSize}px ${vp.FONT_CODE}`,
            color: theme.TEXT_DARK,
            align: 'center',
            baseline: 'middle'
          })
        );
        curX += querySet.op === 'numEdges' ? 12 : 10;
      }
    });

    if (showBraces) {
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-qset:rbrace',
          text: '}',
          x: curX + 7,
          y: baseY,
          font: `700 ${fontSize + 1}px ${vp.FONT_CODE}`,
          color: theme.TEXT_DARK,
          align: 'center',
          baseline: 'middle'
        })
      );
      curX += 16;
    }

    if (countSuffix) {
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-qset:count-suffix',
          text: countSuffix,
          x: curX + 4,
          y: baseY,
          font: `700 15.5px ${vp.FONT_CODE}`,
          color: theme.POSITIVE_LABEL,
          align: 'left',
          baseline: 'middle'
        })
      );
    }
  }

  function renderZoneBackdrop(scene, vp, theme, id, box) {
    scene.addRecord(
      vp.recordBox({
        id,
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        interactive: false,
        alpha: 0.72,
        cells: [
          vp.rectCell({
            offsetX: 0,
            offsetY: 0,
            w: box.w,
            h: box.h,
            radius: 16,
            fill: theme.INACTIVE_FILL,
            stroke: theme.TRANSPARENT,
            lineWidth: 0
          })
        ]
      })
    );
  }

  const MatrixGraphSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const { GEOM } = mg;

      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      const scene = core.createSceneCanvas();
      if (!snapA || !snapA.state) {
        return scene.build();
      }

      const isMorphing = Boolean(snapB && snapB.state);
      const refA = snapA;
      const refB = isMorphing ? snapB : snapA;
      const effT = isMorphing ? t : 1;
      const refSnap = effT > 0.5 ? refB : refA;

      const stA = refA.state;
      const stB = refB.state;
      const stRef = refSnap.state;
      const resA = refA.resolved;
      const resB = refB.resolved;
      const resRef = refSnap.resolved;
      const meta = refSnap.meta || {};

      const hiddenEdgesA = new Set((refA.meta || {}).hiddenEdges || []);
      const hiddenEdgesB = new Set((refB.meta || {}).hiddenEdges || []);

      const nodeRoles = meta.nodeRoles || {};
      const mapRoles = meta.mapRoles || {};
      const slotRoles = meta.slotRoles || {};
      const freeRoles = meta.freeRoles || {};
      const edgeRoles = meta.edgeRoles || {};
      const cellRoles = meta.cellRoles || {};
      const rowRoles = meta.rowRoles || {};
      const colRoles = meta.colRoles || {};

      const flashNodes = new Set(meta.flashNodes || []);
      const flashKeys = new Set(meta.flashKeys || []);
      const crossNodes = new Set(meta.crossNodes || []);
      const crossKeys = new Set(meta.crossKeys || []);
      const crossSlots = new Set(meta.crossSlots || []);
      const crossCells = new Set(meta.crossCells || []);
      const crossEdges = new Set(meta.crossEdges || []);

      const graphBox = resRef.graphBox;
      const arrBox = resRef.arrBox;
      const mapBox = resRef.mapBox;
      const pqBox = resRef.pqBox;
      const matrixBox = resRef.matrixBox;
      const resultBox = resRef.resultBox;

      // 1. Soft borderless backdrop zones for the 4 internal data structure panels
      renderZoneBackdrop(scene, vp, theme, 'mg-zone:arr', arrBox);
      renderZoneBackdrop(scene, vp, theme, 'mg-zone:map', mapBox);
      renderZoneBackdrop(scene, vp, theme, 'mg-zone:pq', pqBox);
      renderZoneBackdrop(scene, vp, theme, 'mg-zone:mat', matrixBox);

      // 2. Interpolate Graph Vertices
      const vertsA = mg.getActiveVertices(stA);
      const vertsB = mg.getActiveVertices(stB);
      const allVerts = Array.from(new Set([...vertsA, ...vertsB])).sort((a, b) => a.localeCompare(b));
      const interpById = Object.create(null);

      for (const v of allVerts) {
        const na = resA.graphNodes?.[v];
        const nb = resB.graphNodes?.[v];
        if (na && nb) {
          interpById[v] = { id: v, alpha: 1, gx: core.lerp(na.x, nb.x, effT), gy: core.lerp(na.y, nb.y, effT) };
        } else if (nb) {
          interpById[v] = { id: v, alpha: Math.min(1, effT * 1.55), gx: nb.x, gy: nb.y };
        } else if (na && effT < 0.88) {
          interpById[v] = { id: v, alpha: Math.max(0, 1 - effT * 1.35), gx: na.x, gy: na.y };
        }
      }

      // 3. Undirected Edges (added before circles so node click priority wins)
      const edgesA = new Map(mg.listEdges(stA).map(([u, v]) => [mg.makeEdgeKey(u, v), [u, v]]));
      const edgesB = new Map(mg.listEdges(stB).map(([u, v]) => [mg.makeEdgeKey(u, v), [u, v]]));
      const allEdgeKeys = Array.from(new Set([...edgesA.keys(), ...edgesB.keys()])).sort();
      const r = GEOM.nodeRadius;

      for (const eKey of allEdgeKeys) {
        const pair = edgesB.get(eKey) || edgesA.get(eKey);
        if (!pair) continue;
        const [u, v] = pair;
        const nodeU = interpById[u];
        const nodeV = interpById[v];
        if (!nodeU || !nodeV) continue;

        const visEA = edgesA.has(eKey) && !hiddenEdgesA.has(eKey) ? 1 : 0;
        const visEB = edgesB.has(eKey) && !hiddenEdgesB.has(eKey) ? 1 : 0;
        const edgeAlpha = Math.min(
          isMorphing ? core.lerp(visEA, visEB, effT) : visEB,
          nodeU.alpha,
          nodeV.alpha
        );
        if (edgeAlpha <= 0.02) continue;

        const dx = nodeV.gx - nodeU.gx;
        const dy = nodeV.gy - nodeU.gy;
        const dist = Math.hypot(dx, dy);
        if (dist <= r * 2 + 2) continue;

        const ux = dx / dist;
        const uy = dy / dist;
        const sx = nodeU.gx + ux * r;
        const sy = nodeU.gy + uy * r;
        const ex = nodeV.gx - ux * r;
        const ey = nodeV.gy - uy * r;
        const edgeHitId = `mg-edge-hit:${eKey}`;
        const isEdgeHovered = hoveredRecordId === edgeHitId;
        const style = getConnectorStyle(theme, edgeRoles[eKey], isEdgeHovered);

        scene.addConnector(
          vp.connector({
            id: `mg-edge:${eKey}`,
            route: 'line',
            x1: sx,
            y1: sy,
            x2: ex,
            y2: ey,
            color: style.color,
            lineWidth: style.lineWidth,
            showHead: false,
            roundCap: true,
            alpha: edgeAlpha
          })
        );

        if (crossEdges.has(eKey)) {
          const midX = (sx + ex) / 2;
          const midY = (sy + ey) / 2;
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `mg-cross-edge:${eKey}`,
              x: midX - 9,
              y: midY - 9,
              w: 18,
              h: 18
            })
          );
        }

        if (edgeAlpha > 0.35 && visEB > 0) {
          const midX = (sx + ex) / 2;
          const midY = (sy + ey) / 2;
          const steps = Math.max(4, Math.min(14, Math.ceil((dist - r * 2) / 14)));
          const hitBoxes = [];
          for (let s = 1; s < steps; s++) {
            const frac = s / steps;
            hitBoxes.push({
              shape: 'circle',
              offsetX: sx + (ex - sx) * frac - midX,
              offsetY: sy + (ey - sy) * frac - midY,
              r: 12
            });
          }
          scene.addRecord(
            vp.recordBox({
              id: edgeHitId,
              entityId: eKey,
              payload: { edge: [u, v] },
              interactive: true,
              x: midX,
              y: midY,
              w: 0,
              h: 0,
              hitBoxes,
              tooltip: {
                text: `Edge ${u} - ${v} — click to load u = ${u}, v = ${v}`,
                color: theme.PTR_BLUE,
                anchorY: midY
              },
              cells: []
            })
          );
        }
      }

      // 4. Graph Vertex Circles (always red VAL_TEXT label)
      for (const v of allVerts) {
        const item = interpById[v];
        if (!item || item.alpha <= 0.02) continue;
        const nodeRecId = `mg-node:${v}`;
        const mapRecId = `mg-map:${v}`;
        const idx = stRef.vertexToIndex?.[v] ?? stB.vertexToIndex?.[v] ?? stA.vertexToIndex?.[v];
        const slotRecId = idx !== undefined ? `mg-slot:${idx}` : null;
        const isHovered =
          hoveredRecordId === nodeRecId ||
          hoveredRecordId === mapRecId ||
          (slotRecId && hoveredRecordId === slotRecId);

        const neighbors = mg.getNeighborsFromMatrix(stRef, v);
        const tooltip = buildVertexTooltip(v, idx ?? '—', neighbors, theme);
        const hasNodeRole = Boolean(nodeRoles[v]);
        const nStyle = getRoleStyle(theme, nodeRoles[v], {
          fill: theme.NODE_VAL_BG,
          stroke: theme.NODE_VAL_STROKE,
          text: theme.VAL_TEXT
        });

        vc.createTreeCircleNode(theme, scene, {
          id: nodeRecId,
          entityId: v,
          groupKey: `mg-v-${v}`,
          payload: { vertex: v },
          interactive: true,
          x: item.gx,
          y: item.gy,
          r,
          scale: 1,
          alpha: item.alpha,
          fill: nStyle.fill,
          stroke: hasNodeRole ? nStyle.stroke : theme.TRANSPARENT,
          lineWidth: hasNodeRole ? 3.0 : 0,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          value: v,
          textColor: nStyle.text,
          font: `700 ${1.2 * (v.length >= 3 ? 13 : 17)}px ${vp.FONT_CODE}`,
          tooltip: { ...tooltip, anchorY: item.gy - r }
        });

        if (flashNodes.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('circleFlash', {
              id: `mg-flash-node:${v}`,
              x: item.gx,
              y: item.gy,
              r: r + 4
            })
          );
        }
        if (crossNodes.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `mg-cross-node:${v}`,
              x: item.gx - r + 5,
              y: item.gy - r + 5,
              w: (r - 5) * 2,
              h: (r - 5) * 2
            })
          );
        }
      }

      // 5. Graph Zone Title (strictly NO stored vertex/edge count header; shows matrix capacity)
      const cap = stRef.capacity || mg.INITIAL_CAPACITY;
      const activeVertCount = mg.getActiveVertices(stRef).length;
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-label:graph-title',
          text: 'Undirected Graph  G = (V, E)',
          x: graphBox.x + 10,
          y: graphBox.y + 14,
          font: `700 17px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-label:graph-cap',
          text: `capacity = ${cap}`,
          x: graphBox.x + graphBox.w - 10,
          y: graphBox.y + 14,
          font: `600 13.5px ${vp.FONT_CODE}`,
          color: theme.TEXT_MUTED,
          align: 'right',
          baseline: 'middle'
        })
      );
      if (activeVertCount === 0 && !isMorphing) {
        scene.addOverlay(
          vp.textLabel({
            id: 'mg-label:graph-empty',
            text: 'Empty Graph  (V = ∅, E = ∅)',
            x: graphBox.x + graphBox.w / 2,
            y: graphBox.y + graphBox.h / 2,
            font: `600 16px ${vp.FONT_CODE}`,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );
      }

      // 6. indexToVertex[] Horizontal Array Zone
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-label:arr-title',
          text: `indexToVertex[ ]  (V[ ], length = ${cap})`,
          x: arrBox.x + 16,
          y: arrBox.y + 16,
          font: `700 14.5px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-label:arr-sub',
          text: 'null = free slot (GC)',
          x: arrBox.x + arrBox.w - 16,
          y: arrBox.y + 16,
          font: `600 12px ${vp.FONT_VALUE}`,
          color: theme.TEXT_MUTED,
          align: 'right',
          baseline: 'middle'
        })
      );

      for (const slot of resRef.arraySlots) {
        const val = stRef.indexToVertex?.[slot.index] ?? null;
        const role = slotRoles[slot.index];
        const isEmpty = val === null;
        const hasRole = Boolean(role);
        const sStyle = getRoleStyle(theme, role, {
          fill: isEmpty ? theme.EMPTY_FILL : theme.NODE_VAL_BG,
          stroke: isEmpty ? theme.EMPTY_STROKE : theme.NODE_VAL_STROKE,
          text: isEmpty ? theme.EMPTY_TEXT : theme.VAL_TEXT
        });
        const slotRecId = `mg-slot:${slot.index}`;
        const vRecId = val ? `mg-node:${val}` : null;
        const mapRecId = val ? `mg-map:${val}` : null;
        const isHovered =
          hoveredRecordId === slotRecId ||
          (vRecId && hoveredRecordId === vRecId) ||
          (mapRecId && hoveredRecordId === mapRecId);

        scene.addOverlay(
          vp.textLabel({
            id: `mg-slot-idx:${slot.index}`,
            text: String(slot.index),
            x: slot.x + slot.w / 2,
            y: slot.y - 10,
            font: `700 ${cap > 10 ? 10.5 : 12}px ${vp.FONT_CODE}`,
            color: hasRole ? theme.PTR_BLUE : theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );

        scene.addRecord(
          vp.recordBox({
            id: slotRecId,
            entityId: val || `slot-${slot.index}`,
            groupKey: val ? `mg-v-${val}` : undefined,
            payload: val ? { vertex: val } : null,
            interactive: Boolean(val),
            x: slot.x,
            y: slot.y,
            w: slot.w,
            h: slot.h,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            ringRadius: 8,
            tooltip: val
              ? { text: `indexToVertex[${slot.index}] = ${val}`, color: theme.PTR_BLUE, anchorY: slot.y - 6 }
              : { text: `indexToVertex[${slot.index}] = null (free index)`, color: theme.TEXT_MUTED, anchorY: slot.y - 6 },
            cells: [
              vp.rectCell({
                offsetX: 0,
                offsetY: 0,
                w: slot.w,
                h: slot.h,
                radius: 7,
                fill: sStyle.fill,
                stroke: hasRole ? sStyle.stroke : theme.TRANSPARENT,
                lineWidth: hasRole ? 2.4 : 0,
                text: isEmpty ? 'null' : val,
                textColor: sStyle.text,
                font: `${isEmpty ? '600' : '700'} ${isEmpty ? (cap > 10 ? 9.5 : 11.5) : (cap > 10 ? 13 : 16)}px ${vp.FONT_CODE}`
              })
            ]
          })
        );

        if (crossSlots.has(slot.index)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `mg-cross-slot:${slot.index}`,
              x: slot.x + 4,
              y: slot.y + 4,
              w: slot.w - 8,
              h: slot.h - 8
            })
          );
        }
      }

      // 7. vertexToIndex Map Zone
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-label:map-title',
          text: 'vertexToIndex  (Map<V, Integer>)',
          x: mapBox.x + 14,
          y: mapBox.y + 18,
          font: `700 14.5px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );

      if (resRef.mapRows.length === 0) {
        scene.addOverlay(
          vp.textLabel({
            id: 'mg-label:map-empty',
            text: '(empty map)',
            x: mapBox.x + mapBox.w / 2,
            y: mapBox.y + mapBox.h / 2 + 10,
            font: `italic 14px ${vp.FONT_VALUE}`,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );
      } else {
        for (const row of resRef.mapRows) {
          const v = row.vertex;
          const role = mapRoles[v];
          const hasRole = Boolean(role);
          const mStyle = getRoleStyle(theme, role, {
            fill: theme.NODE_VAL_BG,
            stroke: theme.NODE_VAL_STROKE,
            text: theme.VAL_TEXT
          });
          const idxStyle = getRoleStyle(theme, role, {
            fill: theme.DIST_BADGE_BG,
            stroke: theme.PTR_BLUE,
            text: theme.DIST_BADGE_TEXT
          });
          const mapRecId = `mg-map:${v}`;
          const isHovered =
            hoveredRecordId === mapRecId ||
            hoveredRecordId === `mg-node:${v}` ||
            hoveredRecordId === `mg-slot:${row.index}`;

          scene.addRecord(
            vp.recordBox({
              id: mapRecId,
              entityId: v,
              groupKey: `mg-v-${v}`,
              payload: { vertex: v },
              interactive: true,
              x: row.keyX,
              y: row.keyY,
              w: row.keyW,
              h: row.keyH,
              ringColor: isHovered ? theme.RING_FOCUS : null,
              ringRadius: 8,
              tooltip: { text: `vertexToIndex.get(${v}) = ${row.index}`, color: theme.PTR_BLUE, anchorY: row.keyY - 4 },
              cells: [
                vp.rectCell({
                  offsetX: 0,
                  offsetY: 0,
                  w: row.keyW,
                  h: row.keyH,
                  radius: 8,
                  fill: mStyle.fill,
                  stroke: hasRole ? mStyle.stroke : theme.TRANSPARENT,
                  lineWidth: hasRole ? 2.2 : 0,
                  text: v,
                  textColor: theme.VAL_TEXT,
                  font: `700 ${resRef.mapRows.length > 9 ? 13.5 : 15}px ${vp.FONT_CODE}`
                })
              ]
            })
          );

          const arrowStyle = getConnectorStyle(theme, role, isHovered);
          scene.addConnector(
            vp.connector({
              id: `mg-map-arr:${v}`,
              route: 'line',
              x1: row.arrowX1,
              y1: row.cy,
              x2: row.arrowX2,
              y2: row.cy,
              color: arrowStyle.color,
              lineWidth: arrowStyle.lineWidth,
              head: 10,
              showHead: true,
              roundCap: true
            })
          );

          scene.addOverlay(
            vp.flashOverlay('fillRect', {
              id: `mg-map-idx:${v}`,
              x: row.idxX,
              y: row.idxY,
              w: row.idxW,
              h: row.idxH,
              radius: 8,
              fill: idxStyle.fill,
              stroke: hasRole ? idxStyle.stroke : theme.TRANSPARENT,
              lineWidth: hasRole ? 2.0 : 0
            })
          );
          scene.addOverlay(
            vp.textLabel({
              id: `mg-map-idx-txt:${v}`,
              text: String(row.index),
              x: row.idxX + row.idxW / 2,
              y: row.cy + 0.5,
              font: `700 ${resRef.mapRows.length > 9 ? 13 : 14.5}px ${vp.FONT_CODE}`,
              color: idxStyle.text,
              align: 'center',
              baseline: 'middle'
            })
          );

          if (flashKeys.has(v)) {
            scene.addOverlay(
              vp.flashOverlay('boxFlash', {
                id: `mg-flash-key:${v}`,
                x: row.keyX - 2,
                y: row.keyY - 2,
                w: row.keyW + 4,
                h: row.keyH + 4
              })
            );
          }
          if (crossKeys.has(v)) {
            scene.addOverlay(
              vp.flashOverlay('cross', {
                id: `mg-cross-key:${v}`,
                x: row.keyX + 6,
                y: row.keyY + 3,
                w: row.keyW - 12,
                h: row.keyH - 6
              })
            );
          }
        }
      }

      // 8. freeIndices Min-PriorityQueue Zone
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-label:pq-title',
          text: 'freeIndices  (Min-PQ)',
          x: pqBox.x + 14,
          y: pqBox.y + 18,
          font: `700 14px ${vp.FONT_VALUE}`,
          color: meta.pqHeaderRole === 'ACTIVE' ? theme.PATH_EDGE : theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-label:pq-sub',
          text: 'poll() ↑ min',
          x: pqBox.x + pqBox.w - 14,
          y: pqBox.y + 18,
          font: `600 11.5px ${vp.FONT_CODE}`,
          color: theme.PTR_BLUE,
          align: 'right',
          baseline: 'middle'
        })
      );

      const freeList = stRef.freeIndices || [];
      if (freeList.length === 0) {
        scene.addOverlay(
          vp.textLabel({
            id: 'mg-label:pq-empty',
            text: '(empty — next add expands capacity)',
            x: pqBox.x + pqBox.w / 2,
            y: pqBox.y + 58,
            font: `italic 12px ${vp.FONT_VALUE}`,
            color: meta.pqHeaderRole === 'ACTIVE' ? theme.PATH_EDGE : theme.EMPTY_TEXT,
            align: 'center',
            baseline: 'middle'
          })
        );
      } else {
        const maxChips = freeList.length;
        const gap = maxChips > 8 ? 3 : 5;
        const padX = 14;
        const availW = pqBox.w - padX * 2;
        const chipW = Math.max(18, Math.min(30, Math.floor((availW - gap * (maxChips - 1)) / maxChips)));
        const chipH = 28;
        const totalW = maxChips * chipW + (maxChips - 1) * gap;
        const startX = pqBox.x + (pqBox.w - totalW) / 2;
        const chipY = pqBox.y + 44;

        freeList.forEach((fIdx, pos) => {
          const isHead = pos === 0;
          const fRole = freeRoles[fIdx];
          const hasFRole = Boolean(fRole);
          const fStyle = getRoleStyle(theme, fRole, {
            fill: isHead ? theme.DIST_BADGE_BG : theme.PILL_BG,
            stroke: isHead ? theme.PTR_BLUE : theme.TRANSPARENT,
            text: isHead ? theme.PTR_BLUE : theme.TEXT_DARK
          });
          const cx = startX + pos * (chipW + gap);
          scene.addOverlay(
            vp.flashOverlay('fillRect', {
              id: `mg-pq-chip:${fIdx}`,
              x: cx,
              y: chipY,
              w: chipW,
              h: chipH,
              radius: 6,
              fill: fStyle.fill,
              stroke: hasFRole || isHead ? fStyle.stroke : theme.TRANSPARENT,
              lineWidth: hasFRole || isHead ? 2.0 : 0
            })
          );
          scene.addOverlay(
            vp.textLabel({
              id: `mg-pq-txt:${fIdx}`,
              text: String(fIdx),
              x: cx + chipW / 2,
              y: chipY + chipH / 2 + 0.5,
              font: `700 ${chipW < 22 ? 11 : 13}px ${vp.FONT_CODE}`,
              color: fStyle.text,
              align: 'center',
              baseline: 'middle'
            })
          );
        });
      }

      // 9. boolean[][] matrix Zone
      const grid = resRef.matrixGrid;
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-label:mat-title',
          text: `matrix[ ][ ]  (boolean[${cap}][${cap}])`,
          x: matrixBox.x + 16,
          y: matrixBox.y + 18,
          font: `700 14.5px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );
      scene.addOverlay(
        vp.textLabel({
          id: 'mg-label:mat-sub',
          text: 'symmetric · T = edge, F = no edge',
          x: matrixBox.x + matrixBox.w - 16,
          y: matrixBox.y + 18,
          font: `600 12px ${vp.FONT_VALUE}`,
          color: theme.TEXT_MUTED,
          align: 'right',
          baseline: 'middle'
        })
      );

      const step = grid.cellSize + grid.cellGap;
      const hdrFont = cap > 10 ? 10 : 11.5;
      const cellFont = cap > 10 ? 10.5 : 13;

      for (let i = 0; i < cap; i++) {
        const vLabel = stRef.indexToVertex?.[i] ?? null;
        const cx = grid.x + i * step + grid.cellSize / 2;
        const cy = grid.y + i * step + grid.cellSize / 2;
        const cRole = colRoles[i];
        const rRole = rowRoles[i];

        // Column header: vertex letter above index
        if (vLabel) {
          scene.addOverlay(
            vp.textLabel({
              id: `mg-mat-col-v:${i}`,
              text: vLabel,
              x: cx,
              y: grid.y - (cap > 10 ? 22 : 25),
              font: `700 ${hdrFont}px ${vp.FONT_CODE}`,
              color: theme.VAL_TEXT,
              align: 'center',
              baseline: 'middle'
            })
          );
        }
        scene.addOverlay(
          vp.textLabel({
            id: `mg-mat-col-i:${i}`,
            text: String(i),
            x: cx,
            y: grid.y - (cap > 10 ? 10 : 11),
            font: `700 ${hdrFont}px ${vp.FONT_CODE}`,
            color: cRole ? theme.PTR_BLUE : vLabel ? theme.TEXT_DARK : theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );

        // Row header: vertex letter + index
        if (vLabel) {
          scene.addOverlay(
            vp.textLabel({
              id: `mg-mat-row-v:${i}`,
              text: vLabel,
              x: grid.x - (cap > 10 ? 24 : 28),
              y: cy,
              font: `700 ${hdrFont}px ${vp.FONT_CODE}`,
              color: theme.VAL_TEXT,
              align: 'right',
              baseline: 'middle'
            })
          );
        }
        scene.addOverlay(
          vp.textLabel({
            id: `mg-mat-row-i:${i}`,
            text: String(i),
            x: grid.x - 8,
            y: cy,
            font: `700 ${hdrFont}px ${vp.FONT_CODE}`,
            color: rRole ? theme.PTR_BLUE : vLabel ? theme.TEXT_DARK : theme.TEXT_MUTED,
            align: 'right',
            baseline: 'middle'
          })
        );
      }

      for (let i = 0; i < cap; i++) {
        const u = stRef.indexToVertex?.[i] ?? null;
        for (let j = 0; j < cap; j++) {
          const v = stRef.indexToVertex?.[j] ?? null;
          const isTrue = Boolean(stRef.matrix?.[i]?.[j]);
          const cKey = mg.makeCellKey(i, j);
          const cellRecId = `mg-cell:${cKey}`;
          const isHovered = hoveredRecordId === cellRecId;
          const cRole = cellRoles[cKey] || rowRoles[i] || colRoles[j];
          const isFreeSlotCell = u === null || v === null;

          const defaultFill = isTrue
            ? theme.NODE_PTR_BG
            : isFreeSlotCell
              ? theme.PILL_BG
              : theme.INACTIVE_FILL;
          const defaultStroke = isTrue ? theme.NODE_PTR_BORDER : theme.TRANSPARENT;
          const defaultText = isTrue ? theme.PTR_BLUE : theme.TEXT_MUTED;
          const style = getRoleStyle(theme, cRole, {
            fill: defaultFill,
            stroke: defaultStroke,
            text: defaultText
          });

          const cellX = grid.x + j * step;
          const cellY = grid.y + i * step;
          const hasExplicitRole = Boolean(cellRoles[cKey]);
          const eKey = u && v && u !== v ? mg.makeEdgeKey(u, v) : null;
          const tooltipText = u && v
            ? `matrix[${i}][${j}] = ${isTrue}  (${u} - ${v})${isTrue ? ' — click to load u, v' : ''}`
            : `matrix[${i}][${j}] = ${isTrue}  (unused slot)`;

          scene.addRecord(
            vp.recordBox({
              id: cellRecId,
              entityId: eKey || cKey,
              payload: isTrue && u && v && u !== v ? { edge: [u, v] } : null,
              interactive: Boolean(isTrue && u && v && u !== v),
              x: cellX,
              y: cellY,
              w: grid.cellSize,
              h: grid.cellSize,
              ringColor: isHovered ? theme.RING_FOCUS : null,
              ringRadius: 5,
              tooltip: { text: tooltipText, color: isTrue ? theme.PTR_BLUE : theme.TEXT_MUTED, anchorY: cellY - 4 },
              cells: [
                vp.rectCell({
                  offsetX: 0,
                  offsetY: 0,
                  w: grid.cellSize,
                  h: grid.cellSize,
                  radius: cap > 10 ? 4 : 5,
                  fill: style.fill,
                  stroke: hasExplicitRole || cRole ? style.stroke : isTrue ? theme.NODE_PTR_BORDER : theme.PILL_BORDER,
                  lineWidth: hasExplicitRole ? 2.2 : isTrue ? 1.5 : 0.8,
                  text: isTrue ? 'T' : 'F',
                  textColor: style.text,
                  font: `${isTrue ? '700' : '500'} ${cellFont}px ${vp.FONT_CODE}`,
                  alpha: isFreeSlotCell && !cRole && !isTrue ? 0.55 : 1
                })
              ]
            })
          );

          if (crossCells.has(cKey)) {
            scene.addOverlay(
              vp.flashOverlay('cross', {
                id: `mg-cross-cell:${cKey}`,
                x: cellX + 3,
                y: cellY + 3,
                w: grid.cellSize - 6,
                h: grid.cellSize - 6
              })
            );
          }
        }
      }

      // 10. Frameless bottom Result / Query Set Bar
      if (meta.querySet) {
        renderQuerySetBar(scene, vp, theme, resultBox, meta.querySet);
      } else {
        const lastRes = stRef.lastResult;
        scene.addOverlay(
          vp.textLabel({
            id: 'mg-label:result-title',
            text: 'Result:',
            x: resultBox.x + 12,
            y: resultBox.y + resultBox.h / 2,
            font: `700 15px ${vp.FONT_VALUE}`,
            color: theme.PTR_BLUE,
            align: 'left',
            baseline: 'middle'
          })
        );

        const textStartX = resultBox.x + 82;
        const maxAvailW = resultBox.w - 94;
        if (lastRes?.segments && lastRes.segments.length > 0) {
          const totalChars = lastRes.segments.reduce((acc, s) => acc + String(s.text || '').length, 0);
          const rawW = totalChars * 15 * 0.615;
          const fs = rawW > maxAvailW ? Math.max(10.5, 15 * (maxAvailW / rawW)) : 15;
          renderSegmentsLine(
            scene,
            vp,
            theme,
            'mg-label:result-seg',
            textStartX,
            resultBox.y + resultBox.h / 2,
            lastRes.segments,
            fs,
            theme.TEXT_DARK,
            1
          );
        } else {
          const resText =
            lastRes?.text ||
            'Matrix graph ready. Select a vertex or edge, or choose an operation.';
          scene.addOverlay(
            vp.textLabel({
              id: 'mg-label:result-text',
              text: resText,
              x: textStartX,
              y: resultBox.y + resultBox.h / 2,
              font: `600 15px ${vp.FONT_CODE}`,
              color: theme.TEXT_DARK,
              align: 'left',
              baseline: 'middle',
              maxWidth: maxAvailW
            })
          );
        }
      }

      const bounds = effT > 0.5 ? resB.bounds : resA.bounds;
      return scene.build({ bounds });
    }
  });

  mg.MatrixGraphSceneCompiler = MatrixGraphSceneCompiler;
})(globalThis);
