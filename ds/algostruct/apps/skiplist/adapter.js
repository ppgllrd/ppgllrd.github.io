(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sl = (domains.skiplist = domains.skiplist || {});

  const lerp = core.lerp;

  function resolveFill(theme, colorKey, isHead) {
    if (!colorKey || colorKey === 'DEFAULT') {
      return isHead ? theme.SECONDARY_FILL : theme.NODE_VAL_BG;
    }
    return theme[colorKey] || (isHead ? theme.SECONDARY_FILL : theme.NODE_VAL_BG);
  }

  function resolveText(theme, colorKey, isHead) {
    if (!colorKey || colorKey === 'DEFAULT') {
      return isHead ? theme.SECONDARY_TEXT : theme.VAL_TEXT;
    }
    if (colorKey === 'CHECK') return theme.CHECK_TEXT;
    if (colorKey === 'CHILD') return theme.CHILD_TEXT;
    if (colorKey === 'FOUND') return theme.FOUND_TEXT;
    if (colorKey === 'EMPTY_FILL') return theme.EMPTY_TEXT;
    return theme.TEXT_ON_SOLID;
  }

  function levelY(pos, lv) {
    return pos.baseY - lv * pos.stepY;
  }

  function buildInterpolatedColumns(snapA, snapB, t) {
    const mapA = snapA.resolved.layout;
    const mapB = snapB ? snapB.resolved.layout : null;
    if (!mapB || snapA.state === snapB.state) {
      const activeMeta = (snapB && t >= 0.5 ? snapB.meta : snapA.meta) || sl.emptyMeta();
      return {
        columns: [...mapA.values()].map(p => ({ ...p, alpha: 1, scale: 1, departing: false })),
        activeMeta
      };
    }

    const activeMeta = (t >= 0.5 ? snapB.meta : snapA.meta) || sl.emptyMeta();
    const allIds = new Set([...mapA.keys(), ...mapB.keys()]);
    const columns = [];

    allIds.forEach(id => {
      const a = mapA.get(id);
      const b = mapB.get(id);
      if (a && b) {
        const ref = t >= 0.5 ? b : a;
        columns.push({
          ...ref,
          x: lerp(a.x, b.x, t),
          baseY: lerp(a.baseY, b.baseY, t),
          topY: lerp(a.topY, b.topY, t),
          botY: lerp(a.botY, b.botY, t),
          alpha: 1,
          scale: 1,
          departing: false
        });
      } else if (b && !a) {
        columns.push({
          ...b,
          baseY: lerp(b.baseY - 22, b.baseY, t),
          alpha: Math.min(1, t * 1.5),
          scale: lerp(0.85, 1, t),
          departing: false
        });
      } else if (a && !b) {
        const alpha = Math.max(0, 1 - t * 1.6);
        if (alpha > 0.02) {
          columns.push({
            ...a,
            alpha,
            scale: lerp(1, 0.8, t),
            departing: true
          });
        }
      }
    });

    return { columns, activeMeta };
  }

  const SkipListSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const { snapA, snapB, t, theme, viewOpts, hoveredRecordId } = ctx;
      const structView = Boolean(viewOpts?.structView);
      const showNulls = viewOpts?.showNulls !== false;
      const showUpdates = viewOpts?.showUpdates !== false;
      const vp = core.visualPrimitives;
      const std = core.VISUAL_STANDARD;
      const T = std.tree;
      const M = sl.METRICS;
      const scene = core.createSceneCanvas();

      const activeState = (snapB && t >= 0.5 ? snapB.state : snapA?.state) || null;
      if (!snapA || !activeState) return scene.build();

      const { columns, activeMeta } = buildInterpolatedColumns(snapA, snapB, t);
      const colMap = new Map(columns.map(c => [c.id, c]));
      const activeLevels = Math.max(1, (snapB && t >= 0.5 ? snapB.resolved.activeLevels : snapA.resolved.activeLevels) || 1);
      const refBaseY = snapB && t >= 0.5 ? snapB.resolved.baseY : snapA.resolved.baseY;
      const refStepY = snapB && t >= 0.5 ? snapB.resolved.stepY : snapA.resolved.stepY;

      // Bottom sequence ribbon (Iterator / Range)
      if (activeMeta.sequence && activeMeta.sequence.length > 0) {
        scene.screenOverlays.push({
          kind: 'sequenceRibbon',
          label: activeMeta.sequenceLabel || 'Iterator:',
          sequence: activeMeta.sequence,
          highlightLast: activeMeta.sequenceHighlightLast !== false
        });
      }

      // Level guide lines on right
      for (let lv = 0; lv < activeLevels; lv++) {
        scene.guides.push({ y: refBaseY - lv * refStepY, label: `L${lv}` });
      }

      const activeEdgeSet = new Set(
        (activeMeta.activeEdges || []).map(e => `${e.fromId}->${e.toId}@${e.level}`)
      );

      // 1. Header descriptor box in Implementation view: [head | level | size]
      if (structView) {
        const headCol = colMap.get('head');
        if (headCol) {
          const hx = headCol.x;
          const hy = headCol.topY - 50;
          const hw = 104;
          const hh = 26;
          scene.addRecord(
            vp.recordBox({
              id: 'meta:header',
              interactive: false,
              shape: 'cells',
              x: hx - 20,
              y: hy - hh / 2,
              w: hw,
              h: hh,
              alpha: 1,
              cells: [
                {
                  offsetX: 0,
                  offsetY: 0,
                  w: hw,
                  h: hh,
                  radius: 6,
                  fill: theme.STRUCT_META_BG,
                  stroke: null,
                  lineWidth: 0,
                  text: `lvl:${activeState.level} · sz:${activeState.size}`,
                  textColor: theme.STRUCT_META_TEXT,
                  font: `700 11px ${vp.FONT_CODE}`
                }
              ]
            })
          );
          scene.addConnector(
            vp.pointerArrow({
              id: 'meta:head:arrow',
              x1: hx,
              y1: hy + hh / 2,
              x2: hx,
              y2: headCol.topY - 2,
              color: theme.PTR_BLUE,
              lineWidth: 1.8,
              head: 7
            })
          );
        }
      }

      // 2. Vertical tower spine connectors (drawn behind nodes)
      columns.forEach(col => {
        if (col.height > 1) {
          const yTop = levelY(col, col.height - 1);
          const yBot = levelY(col, 0);
          scene.addBackConnector({
            id: `spine:${col.id}`,
            route: 'line',
            x1: col.x,
            y1: yTop,
            x2: col.x,
            y2: yBot,
            color: theme.INACTIVE_EDGE,
            lineWidth: structView ? 2.6 : 2,
            alpha: col.alpha
          });
        }
      });

      // 3. Horizontal next[lv] pointer arrows
      const drawArrows = isActive => {
        columns.forEach(col => {
          if (col.departing) return;
          const node = col.node;
          const maxLv = col.id === 'head' ? activeLevels : node.height;
          for (let lv = 0; lv < maxLv; lv++) {
            const targetId = node.next[lv];
            const y = levelY(col, lv);
            if (!targetId) {
              if (isActive || !showNulls) continue;
              if (structView) {
                scene.addDot(
                  vp.pointerDot({
                    x: col.x,
                    y,
                    r: T.structDotR,
                    color: theme.PTR_BLUE,
                    alpha: col.alpha
                  })
                );
              } else {
                // Only draw null tick on rightmost column or head when empty
                const sx = col.x + col.w / 2;
                scene.addBackConnector({
                  id: `null:${col.id}:${lv}`,
                  route: 'nullTick',
                  x1: sx,
                  y1: y,
                  x2: sx + M.nullStub * 0.72,
                  y2: y,
                  perpSize: T.nullPerpSize,
                  color: theme.PTR_BLUE,
                  lineWidth: 1.6,
                  alpha: col.alpha * 0.75
                });
              }
              continue;
            }
            const targetCol = colMap.get(targetId);
            if (!targetCol || targetCol.departing) continue;
            const key = `${col.id}->${targetId}@${lv}`;
            if (activeEdgeSet.has(key) !== isActive) continue;

            const startX = structView ? col.x : col.x + col.w / 2;
            const endX = targetCol.x - targetCol.w / 2 - 2;
            const endY = levelY(targetCol, lv);
            const arrowAlpha = Math.min(col.alpha, targetCol.alpha);

            scene.addConnector(
              vp.pointerArrow({
                id: `next:${key}`,
                x1: startX,
                y1: y,
                x2: endX,
                y2: endY,
                color: isActive ? theme.PATH_EDGE : theme.PTR_BLUE,
                lineWidth: isActive ? 3.1 : 1.9,
                head: isActive ? 8.5 : 7,
                alpha: arrowAlpha
              })
            );
            if (structView) {
              scene.addDot(
                vp.pointerDot({
                  x: startX,
                  y,
                  r: T.structDotR,
                  color: theme.PTR_BLUE,
                  alpha: arrowAlpha
                })
              );
            }
          }
        });
      };
      drawArrows(false);
      drawArrows(true);

      // 4. Vertical drop arrows along active stair-step descent
      (activeMeta.activeDrops || []).forEach((drop, idx) => {
        const col = colMap.get(drop.nodeId);
        if (!col) return;
        const y1 = levelY(col, drop.fromLevel) + col.cellH / 2;
        const y2 = levelY(col, drop.toLevel) - col.cellH / 2;
        if (y2 <= y1) return;
        scene.addConnector(
          vp.pointerArrow({
            id: `drop:${drop.nodeId}:${drop.fromLevel}:${idx}`,
            x1: col.x,
            y1: y1 + 1,
            x2: col.x,
            y2: y2 - 1,
            color: theme.PATH_EDGE,
            lineWidth: 2.8,
            head: 7,
            alpha: col.alpha
          })
        );
      });

      // 5. Tower nodes & cells
      columns.forEach(col => {
        const isHead = col.id === 'head';
        const towerHi = activeMeta.highlights?.get(col.id) || null;
        const isHovered = hoveredRecordId === `node:${col.id}`;
        const cH = col.cellH;
        const cW = col.w;
        const maxLv = isHead ? activeLevels : col.node.height;

        const tooltipText = isHead
          ? `Sentinel head | active level: L${activeState.level} | maxLevel: ${activeState.maxLevel} | size: ${activeState.size}`
          : `Click to copy ${col.node.value} · Node(${col.node.value}) | height: ${col.node.height} (next[${col.node.height}])`;

        if (structView) {
          // Draw next[] array cells (cyan borderless cells)
          for (let lv = 0; lv < maxLv; lv++) {
            const y = levelY(col, lv);
            const cellKey = `${col.id}:${lv}`;
            const cellHi = activeMeta.cellHighlights?.get(cellKey) || towerHi;
            const fill = cellHi ? resolveFill(theme, cellHi, true) : theme.NODE_PTR_BG;
            scene.addRecord(
              vp.recordBox({
                id: lv === 0 ? `node:${col.id}` : `cell:${col.id}:${lv}`,
                entityId: col.id,
                payload: isHead ? null : { value: col.node.value, height: col.node.height },
                interactive: !isHead && !col.departing,
                shape: 'cells',
                x: col.x - cW / 2,
                y: y - cH / 2,
                w: cW,
                h: cH,
                scale: col.scale,
                alpha: col.alpha,
                ringColor: isHovered && lv === 0 ? theme.RING_FOCUS : null,
                cells: [
                  {
                    offsetX: 0,
                    offsetY: 0,
                    w: cW,
                    h: cH,
                    radius: 6,
                    fill,
                    stroke: null,
                    lineWidth: 0
                  }
                ],
                tooltip: {
                  text: tooltipText,
                  color: theme.PTR_BLUE,
                  x: col.x,
                  y: col.topY - 12
                }
              })
            );
            // Tiny level index subscript inside left corner
            scene.addOverlay(
              vp.textLabel({
                id: `lvtag:${col.id}:${lv}`,
                text: String(lv),
                x: col.x - cW / 2 + 8,
                y: y - cH / 2 + 9,
                font: `700 9.5px ${vp.FONT_CODE}`,
                color: cellHi ? resolveText(theme, cellHi, true) : theme.PTR_BLUE,
                align: 'center',
                baseline: 'middle',
                alpha: col.alpha * 0.85
              })
            );
          }

          // External green value box below L0 (exact Java elem pointer!)
          if (!isHead) {
            const boxW = sl.getValueBoxWidth(col.node.value);
            const boxH = M.structValH;
            const elemY = col.baseY + cH / 2 + M.structValGap;
            const valHi = activeMeta.cellHighlights?.get(`${col.id}:0`) || towerHi;
            const valFill = resolveFill(theme, valHi, false);
            const valText = resolveText(theme, valHi, false);

            scene.addConnector(
              vp.pointerArrow({
                id: `elem:arrow:${col.id}`,
                x1: col.x,
                y1: col.baseY + cH / 2,
                x2: col.x,
                y2: elemY - 1,
                color: theme.PTR_BLUE,
                lineWidth: 1.9,
                head: 7,
                alpha: col.alpha
              })
            );
            scene.addRecord(
              vp.recordBox({
                id: `val:${col.id}`,
                entityId: col.id,
                payload: { value: col.node.value, height: col.node.height },
                interactive: !col.departing,
                shape: 'cells',
                x: col.x - boxW / 2,
                y: elemY,
                w: boxW,
                h: boxH,
                alpha: col.alpha,
                ringColor: isHovered ? theme.RING_FOCUS : null,
                cells: [
                  {
                    offsetX: 0,
                    offsetY: 0,
                    w: boxW,
                    h: boxH,
                    radius: 6,
                    fill: valFill,
                    stroke: null,
                    lineWidth: 0,
                    text: String(col.node.value),
                    textColor: valText,
                    font: `700 ${vp.valueFontSize(String(col.node.value), 16, 'tree')}px ${vp.FONT_VALUE}`
                  }
                ],
                tooltip: {
                  text: tooltipText,
                  color: theme.VAL_TEXT,
                  x: col.x,
                  y: elemY + boxH + 14
                }
              })
            );
          } else {
            scene.addOverlay(
              vp.textLabel({
                id: 'head:label',
                text: 'head',
                x: col.x,
                y: col.baseY + cH / 2 + 16,
                font: `700 11px ${vp.FONT_CODE}`,
                color: theme.TEXT_MUTED,
                align: 'center',
                baseline: 'middle',
                alpha: col.alpha
              })
            );
          }
        } else {
          // Logical View: borderless stacked pills (head in cyan/teal, nodes in green with red Integer text)
          for (let lv = 0; lv < maxLv; lv++) {
            const y = levelY(col, lv);
            const cellKey = `${col.id}:${lv}`;
            const cellHi = activeMeta.cellHighlights?.get(cellKey) || towerHi;
            const fill = resolveFill(theme, cellHi, isHead);
            const textColor = resolveText(theme, cellHi, isHead);
            const label = isHead ? (lv === 0 ? 'HEAD' : `L${lv}`) : String(col.node.value);

            scene.addRecord(
              vp.recordBox({
                id: lv === 0 ? `node:${col.id}` : `cell:${col.id}:${lv}`,
                entityId: col.id,
                payload: isHead ? null : { value: col.node.value, height: col.node.height },
                interactive: !isHead && !col.departing,
                shape: 'cells',
                x: col.x - cW / 2,
                y: y - cH / 2,
                w: cW,
                h: cH,
                scale: col.scale,
                alpha: col.alpha,
                ringColor: isHovered && lv === 0 ? theme.RING_FOCUS : null,
                ringRadius: cH / 2 + 2,
                cells: [
                  {
                    offsetX: 0,
                    offsetY: 0,
                    w: cW,
                    h: cH,
                    radius: isHead ? 9 : cH / 2,
                    fill,
                    stroke: null,
                    lineWidth: 0,
                    text: label,
                    textColor,
                    font: isHead
                      ? `700 ${lv === 0 ? 11.5 : 11}px ${vp.FONT_CODE}`
                      : `700 ${vp.valueFontSize(label, lv === 0 ? 17 : 14, 'tree')}px ${vp.FONT_VALUE}`
                  }
                ],
                tooltip: {
                  text: tooltipText,
                  color: isHead ? theme.PTR_BLUE : theme.VAL_TEXT,
                  x: col.x,
                  y: col.topY - 12
                }
              })
            );
          }
        }

        // update[lv] predecessor pills
        if (showUpdates && activeMeta.updateBadges) {
          for (let lv = 0; lv < maxLv; lv++) {
            const uLabel = activeMeta.updateBadges.get(`${col.id}:${lv}`);
            if (!uLabel) continue;
            scene.addOverlay({
              kind: 'pill',
              id: `upd:${col.id}:${lv}`,
              x: col.x - cW / 2 - 14,
              y: levelY(col, lv) - cH / 2 - 2,
              h: 16,
              padX: 7,
              radius: 8,
              fill: theme.CHECK,
              stroke: theme.CHECK,
              text: uLabel,
              textColor: theme.CHECK_TEXT,
              font: `700 10px ${std.fonts.codeFamily}`,
              alpha: col.alpha
            });
          }
        }
      });

      // 6. Floating comparison probe / coin-flip banner
      if (activeMeta.floating) {
        const f = activeMeta.floating;
        const col = colMap.get(f.nodeId);
        if (col) {
          const fy = levelY(col, f.level ?? 0) - col.cellH / 2 - 20;
          const fw = Math.max(46, f.label.length * 7.6 + 18);
          const stroke = f.isMissing ? theme.DELETE : f.isCreating ? theme.NEW : theme.VISIT;
          scene.addOverlay({
            id: 'sl:probe',
            kind: 'pill',
            x: col.x,
            y: fy,
            h: 22,
            padX: 12,
            radius: 11,
            w: fw,
            fill: theme.PILL_BG,
            stroke,
            lineWidth: 1.5,
            text: f.label,
            textColor: theme.PILL_TEXT,
            font: std.fonts.treeDecisionPill
          });
        }
      }

      if (activeMeta.coinInfo) {
        const cx = (snapA.resolved.bounds.minX + snapA.resolved.bounds.maxX) / 2;
        const cy = snapA.resolved.bounds.minY + 18;
        const cFill = resolveFill(theme, activeMeta.coinInfo.colorKey, false);
        const cText = resolveText(theme, activeMeta.coinInfo.colorKey, false);
        scene.addOverlay({
          id: 'sl:coin',
          kind: 'pill',
          x: cx,
          y: cy,
          h: 24,
          padX: 14,
          radius: 12,
          fill: cFill,
          stroke: cFill,
          text: activeMeta.coinInfo.text,
          textColor: cText,
          font: `700 11.5px ${std.fonts.codeFamily}`
        });
      }

      return scene.build();
    }
  });

  sl.SkipListSceneCompiler = SkipListSceneCompiler;
})(globalThis);
