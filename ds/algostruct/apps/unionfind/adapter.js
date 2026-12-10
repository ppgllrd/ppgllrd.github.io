(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const uf = (domains.unionfind = domains.unionfind || {});

  function getRoleStyle(theme, role) {
    switch (role) {
      case 'ACTIVE':
        return {
          fill: theme.WARM_CELL_BG,
          stroke: theme.WARM_CELL_BG,
          text: theme.WARM_CELL_TEXT
        };
      case 'VISITED':
        return {
          fill: theme.GRAPH_VISITED_BG,
          stroke: theme.GRAPH_VISITED_BG,
          text: theme.TEXT_DARK
        };
      case 'FOUND':
        return {
          fill: theme.FOUND,
          stroke: theme.FOUND,
          text: theme.FOUND_TEXT
        };
      case 'WINNER':
        return {
          fill: theme.SECONDARY_FILL,
          stroke: theme.SECONDARY_FILL,
          text: theme.SECONDARY_TEXT
        };
      case 'LOSER':
        return {
          fill: theme.EMPTY_FILL,
          stroke: theme.EMPTY_FILL,
          text: theme.EMPTY_TEXT
        };
      case 'COMPRESS':
        return {
          fill: theme.CHECK,
          stroke: theme.CHECK,
          text: theme.CHECK_TEXT
        };
      default:
        return {
          fill: theme.NODE_VAL_BG,
          stroke: theme.NODE_VAL_BG,
          text: theme.VAL_TEXT
        };
    }
  }

  function getEdgeColor(theme, variant) {
    switch (variant) {
      case 'path':
        return theme.PATH_EDGE;
      case 'compress':
        return theme.HANDLE_ARROW;
      case 'new':
        return theme.GREEN;
      case 'winner':
        return theme.PTR_BLUE;
      case 'loser':
        return theme.DANGLING;
      case 'found':
        return theme.GREEN;
      default:
        return theme.PTR_BLUE;
    }
  }

  function makeTooltip(idx, state, theme) {
    const p = state.parent[idx];
    const isRoot = p === idx;
    const extra =
      state.strategy === 'size'
        ? ` | size=${state.size[idx]}`
        : state.strategy === 'rank'
          ? ` | rank=${state.rank[idx]}`
          : '';
    return {
      text: isRoot
        ? `Element ${idx} (Root) | parent[${idx}] = ${idx}${extra}`
        : `Element ${idx} | parent[${idx}] = ${p}${extra}`,
      color: theme.PTR_BLUE
    };
  }

  const UnionFindSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const { UF_GEOM } = uf;
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const std = core.VISUAL_STANDARD;
      const T = std.tree;

      const { snapA, snapB, t, theme, viewOpts, hoveredRecordId } = ctx;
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
      const n = stRef.n;
      const r = UF_GEOM.radius;
      const showMeta = viewOpts?.showMeta !== false && stRef.strategy !== 'naive';

      const activeEdgeMap = new Map();
      for (const ae of refSnap.meta?.activeEdges || []) {
        activeEdgeMap.set(ae.from, ae.variant || 'path');
      }
      const activeSelfLoops = refSnap.meta?.activeSelfLoops || {};
      const nodeRoles = refSnap.meta?.nodeRoles || {};
      const cellRoles = refSnap.meta?.cellRoles || {};
      const flashNodes = new Set(refSnap.meta?.flashNodes || []);
      const flashCells = new Set(refSnap.meta?.flashCells || []);

      // Interpolate graph node coordinates (preserve identity across forests)
      const interpNodes = new Array(n);
      for (let i = 0; i < n; i++) {
        const na = resA.nodes?.[i] || resB.nodes?.[i];
        const nb = resB.nodes?.[i] || resA.nodes?.[i];
        interpNodes[i] = {
          id: i,
          x: na && nb ? core.lerp(na.x, nb.x, effT) : (nb?.x ?? na?.x ?? 0),
          y: na && nb ? core.lerp(na.y, nb.y, effT) : (nb?.y ?? na?.y ?? UF_GEOM.topY)
        };
      }

      // Draw directed child->parent edges and root self-loops
      for (let i = 0; i < n; i++) {
        const node = interpNodes[i];
        const pA = i < stA.n ? stA.parent[i] : i;
        const pB = i < stB.n ? stB.parent[i] : i;
        const wasRoot = pA === i;
        const isRoot = pB === i;
        const activeEdgeVariant = activeEdgeMap.get(i);
        const activeLoopVariant = activeSelfLoops[i];

        if (wasRoot && isRoot) {
          const loopColor = activeLoopVariant
            ? getEdgeColor(theme, activeLoopVariant)
            : theme.PTR_BLUE;
          scene.addBackConnector(
            vp.connector({
              id: `uf-self:${i}`,
              route: 'selfLoop',
              x: node.x,
              y: node.y,
              r,
              loopR: UF_GEOM.loopR,
              loopOffset: UF_GEOM.loopOffset,
              color: loopColor,
              lineWidth: activeLoopVariant ? 3.8 : 2.5,
              head: 9.5,
              showHead: true,
              alpha: 1
            })
          );
        } else if (!wasRoot && !isRoot) {
          const targetNodeA = interpNodes[pA] || node;
          const targetNodeB = interpNodes[pB] || node;
          const targetX = pA === pB ? targetNodeB.x : core.lerp(targetNodeA.x, targetNodeB.x, effT);
          const targetY = pA === pB ? targetNodeB.y : core.lerp(targetNodeA.y, targetNodeB.y, effT);
          const dx = targetX - node.x;
          const dy = targetY - node.y;
          const len = Math.hypot(dx, dy);
          if (len > r * 2 + 2) {
            const ux = dx / len;
            const uy = dy / len;
            const edgeColor = activeEdgeVariant
              ? getEdgeColor(theme, activeEdgeVariant)
              : theme.PTR_BLUE;
            scene.addBackConnector(
              vp.connector({
                id: `uf-edge:${i}`,
                route: 'line',
                x1: node.x + ux * r,
                y1: node.y + uy * r,
                x2: targetX - ux * r,
                y2: targetY - uy * r,
                color: edgeColor,
                lineWidth: activeEdgeVariant ? 4.0 : 2.6,
                head: 12,
                showHead: true,
                roundCap: Boolean(activeEdgeVariant),
                alpha: 1
              })
            );
          }
        } else if (wasRoot && !isRoot) {
          // Root absorbed into another root: fade out self-loop, grow parent edge
          if (effT < 0.85) {
            scene.addBackConnector(
              vp.connector({
                id: `uf-self:${i}`,
                route: 'selfLoop',
                x: node.x,
                y: node.y,
                r,
                loopR: UF_GEOM.loopR,
                loopOffset: UF_GEOM.loopOffset,
                color: theme.DANGLING,
                lineWidth: 2.5,
                head: 9.5,
                showHead: true,
                alpha: Math.max(0, 1 - effT * 1.4)
              })
            );
          }
          const target = interpNodes[pB];
          if (target) {
            const dx = target.x - node.x;
            const dy = target.y - node.y;
            const len = Math.hypot(dx, dy);
            if (len > r * 2 + 2) {
              const ux = dx / len;
              const uy = dy / len;
              const sx = node.x + ux * r;
              const sy = node.y + uy * r;
              const ex = target.x - ux * r;
              const ey = target.y - uy * r;
              scene.addBackConnector(
                vp.connector({
                  id: `uf-edge:${i}`,
                  route: 'line',
                  x1: sx,
                  y1: sy,
                  x2: core.lerp(sx, ex, effT),
                  y2: core.lerp(sy, ey, effT),
                  color: getEdgeColor(theme, activeEdgeVariant || 'new'),
                  lineWidth: 4.0,
                  head: 12,
                  showHead: true,
                  alpha: Math.min(1, effT * 1.4)
                })
              );
            }
          }
        } else {
          // Reverse (e.g. undo/reset): fade edge and grow self-loop
          const prevTarget = interpNodes[pA];
          if (prevTarget && effT < 0.85) {
            const dx = prevTarget.x - node.x;
            const dy = prevTarget.y - node.y;
            const len = Math.hypot(dx, dy);
            if (len > r * 2 + 2) {
              const ux = dx / len;
              const uy = dy / len;
              scene.addBackConnector(
                vp.connector({
                  id: `uf-edge:${i}`,
                  route: 'line',
                  x1: node.x + ux * r,
                  y1: node.y + uy * r,
                  x2: prevTarget.x - ux * r,
                  y2: prevTarget.y - uy * r,
                  color: theme.PTR_BLUE,
                  lineWidth: 2.5,
                  head: 12,
                  showHead: true,
                  alpha: Math.max(0, 1 - effT * 1.4)
                })
              );
            }
          }
          scene.addBackConnector(
            vp.connector({
              id: `uf-self:${i}`,
              route: 'selfLoop',
              x: node.x,
              y: node.y,
              r,
              loopR: UF_GEOM.loopR,
              loopOffset: UF_GEOM.loopOffset,
              color: theme.PTR_BLUE,
              lineWidth: 2.5,
              head: 9.5,
              showHead: true,
              alpha: Math.min(1, effT * 1.4)
            })
          );
        }
      }

      // Draw graph circle nodes
      for (let i = 0; i < n; i++) {
        const node = interpNodes[i];
        const nodeRecId = `uf-node:${i}`;
        const arrRecId = `uf-arr:${i}`;
        const isHovered = hoveredRecordId === nodeRecId || hoveredRecordId === arrRecId;
        const role = nodeRoles[i];
        const vis = getRoleStyle(theme, role);
        const isRoot = stRef.parent[i] === i;
        const tip = makeTooltip(i, stRef, theme);
        tip.anchorY = node.y - r;

        const badges = [];
        if (showMeta && isRoot) {
          const metaText =
            stRef.strategy === 'size'
              ? `s:${stRef.size[i]}`
              : `r:${stRef.rank[i]}`;
          badges.push({
            x: r * 0.88,
            y: r * 0.25,
            r: T.badgeRadius + 1,
            fill: theme.BADGE_BG,
            stroke: isHovered ? theme.RING_FOCUS : theme.PTR_BLUE,
            lineWidth: 1.3,
            text: metaText,
            textColor: theme.PTR_BLUE,
            font: `700 9.5px ${vp.FONT_CODE}`
          });
        }

        vc.createTreeCircleNode(theme, scene, {
          id: nodeRecId,
          entityId: i,
          groupKey: `uf-elem-${i}`,
          payload: { element: i, isRoot, parent: stRef.parent[i] },
          interactive: true,
          x: node.x,
          y: node.y,
          r,
          scale: 1,
          alpha: 1,
          fill: vis.fill,
          stroke: vis.stroke,
          lineWidth: isHovered ? 3.0 : T.circleBorderWidth,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          value: i,
          textColor: vis.text,
          badges,
          tooltip: tip
        });

        if (flashNodes.has(i)) {
          scene.addOverlay(
            vp.flashOverlay('circleFlash', {
              id: `uf-flash-node:${i}`,
              x: node.x,
              y: node.y,
              r: r + 4
            })
          );
        }
      }

      // Draw synchronized parent[] array below the forest
      const arrY = core.lerp(resA.arrayY ?? 260, resB.arrayY ?? 260, effT);
      const boxSize = UF_GEOM.arrayBoxSize;
      const pitch = UF_GEOM.arrayPitch;
      const totalArrW = n * pitch - UF_GEOM.arrayGap;
      const startX = -totalArrW / 2;

      for (let i = 0; i < n; i++) {
        const bx = startX + i * pitch;
        const arrRecId = `uf-arr:${i}`;
        const nodeRecId = `uf-node:${i}`;
        const isHovered = hoveredRecordId === arrRecId || hoveredRecordId === nodeRecId;
        const parentVal = stRef.parent[i];
        const role = cellRoles[i];
        const vis = getRoleStyle(theme, role);
        const fontSize = vp.valueFontSize(String(parentVal), 26, 'ratio');
        const tip = makeTooltip(i, stRef, theme);
        tip.anchorY = arrY - 18;

        const isRoot = parentVal === i;
        const metaBottom =
          showMeta && isRoot
            ? {
                text:
                  stRef.strategy === 'size'
                    ? `s:${stRef.size[i]}`
                    : `r:${stRef.rank[i]}`,
                offsetY: 15,
                font: `700 12px ${vp.FONT_CODE}`,
                color: theme.POSITIVE_LABEL
              }
            : undefined;

        const cellSpec = vp.valueCell(theme, {
          offsetX: 0,
          offsetY: 0,
          w: boxSize,
          h: boxSize,
          radius: std.radius,
          fill: vis.fill,
          stroke: vis.stroke,
          lineWidth: std.stroke.cellBorderWidth,
          value: parentVal,
          valueType: 'int',
          textColor: vis.text,
          fontSize,
          index: i,
          indexLabelOpts: {
            offsetY: 13,
            color: theme.TEXT_DARK
          },
          bottomLabel: metaBottom
        });

        scene.addRecord(
          vp.recordBox({
            id: arrRecId,
            entityId: i,
            groupKey: `uf-elem-${i}`,
            payload: { element: i, isRoot, parent: parentVal },
            interactive: true,
            x: bx,
            y: arrY,
            w: boxSize,
            h: boxSize,
            alpha: 1,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            leftLabel:
              i === 0
                ? {
                    text: 'parent',
                    offsetX: -14,
                    offsetY: boxSize / 2,
                    font: std.fonts.roleLabel,
                    color: theme.TEXT_DARK
                  }
                : undefined,
            hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: boxSize, h: boxSize }],
            tooltip: tip,
            cells: [cellSpec]
          })
        );

        if (flashCells.has(i)) {
          scene.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `uf-flash-cell:${i}`,
              x: bx,
              y: arrY,
              w: boxSize,
              h: boxSize
            })
          );
        }
      }

      const bounds = effT > 0.5 ? resB.bounds : resA.bounds;
      return scene.build({ bounds });
    }
  });

  uf.UnionFindSceneCompiler = UnionFindSceneCompiler;
})(globalThis);
