(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const st = (domains.segmenttree = domains.segmenttree || {});

  function resolveNodeColors(theme, role) {
    switch (role) {
      case 'covered':
        return { fill: theme.FOUND, text: theme.FOUND_TEXT };
      case 'visiting':
        return { fill: theme.SECONDARY_FILL, text: theme.SECONDARY_TEXT };
      case 'combining':
        return { fill: theme.CHECK, text: theme.CHECK_TEXT };
      case 'updated':
        return { fill: theme.UPDATE_BG, text: theme.TEXT_ON_BRIGHT };
      case 'disjoint':
        return { fill: theme.INACTIVE_FILL, text: theme.TEXT_MUTED };
      case 'inRange':
        return { fill: theme.WARM_CELL_BG, text: theme.WARM_CELL_TEXT };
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
      case 'muted':
        return { fill: theme.INACTIVE_FILL, text: theme.TEXT_MUTED };
      default:
        return { fill: theme.SECONDARY_FILL, text: theme.SECONDARY_TEXT };
    }
  }

  const SegmentTreeSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return st.SegmentTreeLayout.getBounds(null);
    },

    buildScene(ctx) {
      const S = core.VISUAL_STANDARD;
      const M = st.ST_METRICS;
      const vp = core.visualPrimitives;
      const { snapA, snapB, theme, viewOpts = {}, hoveredRecordId } = ctx;
      const activeSnap = snapB || snapA;
      const canvas = vp.createSceneCanvas({ trackOrder: true });

      const state = activeSnap?.state;
      const meta = activeSnap?.meta || {};
      const showIndices = viewOpts.showIndices !== false;
      const showTreeArray = Boolean(viewOpts.showTreeArray);

      if (!state || !state.arr || state.arr.length === 0 || !state.nodes || state.nodes.length === 0) {
        canvas.addOverlay(
          vp.textLabel({
            id: 'st:empty-msg',
            x: 0,
            y: 120,
            text: 'Empty Segment Tree — pick a preset or click Random.',
            font: S.fonts.callout,
            align: 'center',
            baseline: 'middle',
            color: theme.TEXT_MUTED,
            alpha: 1
          })
        );
        return canvas.build({
          guides: [],
          backConnectors: [],
          bounds: st.SegmentTreeLayout.getBounds(null)
        });
      }

      const resolved =
        activeSnap.resolved && activeSnap.resolved.nodePos
          ? activeSnap.resolved
          : st.SegmentTreeLayout.resolve(activeSnap, viewOpts);
      const { nodePos, arrayY, treeArrayY } = resolved;
      const op = st.getOp(state.op);
      const nodeStates = meta.nodeStates || {};
      const arrayStates = meta.arrayStates || {};
      const activeEdgeKeys = new Set((meta.activeEdges || []).map(e => `${e.from}:${e.to}`));

      // Tree edges (drawn beneath nodes)
      for (const nd of nodePos.values()) {
        if (nd.isLeaf) continue;
        for (const childIdx of [nd.idx * 2, nd.idx * 2 + 1]) {
          const ch = nodePos.get(childIdx);
          if (!ch) continue;
          const isHot = activeEdgeKeys.has(`${nd.idx}:${childIdx}`);
          const isDisjoint = nodeStates[childIdx] === 'disjoint';
          canvas.addConnector(
            vp.connector({
              id: `st:edge:${nd.idx}:${childIdx}`,
              route: 'straight',
              x1: nd.x,
              y1: nd.y + M.nodeH / 2 + 19,
              x2: ch.x,
              y2: ch.y - M.nodeH / 2,
              color: isHot ? theme.PATH_EDGE : isDisjoint ? theme.INACTIVE_EDGE : theme.PTR_BLUE,
              lineWidth: isHot ? S.stroke.highlightWidth : S.stroke.normalWidth,
              showHead: false,
              alpha: isDisjoint ? 0.5 : 1
            })
          );
        }
      }

      // Operation tag above root node
      const rootPos = nodePos.get(1);
      if (rootPos) {
        canvas.addOverlay({
          id: 'st:op-pill',
          kind: 'pill',
          x: rootPos.x,
          y: rootPos.y - M.nodeH / 2 - 22,
          h: 22,
          padX: 14,
          radius: 6,
          fill: theme.HANDLE_BG,
          stroke: theme.HANDLE_BG,
          lineWidth: 1,
          text: `${op.label} · [0, ${state.arr.length - 1}]`,
          textColor: theme.TEXT_ON_SOLID,
          font: `700 11px ${S.fonts.codeFamily}`,
          alpha: 1
        });
      }

      // Segment tree nodes (borderless rounded rects + [l, r] range label underneath + optional 1-based index)
      for (const nd of nodePos.values()) {
        const recId = `st:node:${nd.idx}`;
        const role = nodeStates[nd.idx] || 'default';
        const colors = resolveNodeColors(theme, role);
        const valText = nd.value === null || nd.value === undefined ? '·' : st.formatValue(nd.value);
        const isHovered = hoveredRecordId === recId;
        const rangeText = `[${nd.l}, ${nd.r}]`;
        const fs = vp.valueFontSize(valText, 20, 'ratio');
        const cells = [
          vp.rectCell({
            offsetX: 0,
            offsetY: 0,
            w: M.nodeW,
            h: M.nodeH,
            radius: M.nodeRadius,
            fill: colors.fill,
            stroke: null,
            lineWidth: 0,
            text: valText,
            textColor: colors.text,
            font: `700 ${fs}px ${vp.FONT_VALUE}`,
            maxWidth: M.nodeW - 10
          })
        ];

        const alpha = role === 'disjoint' ? 0.62 : 1;
        canvas.addRecord({
          id: recId,
          entityId: nd.idx,
          x: nd.x - M.nodeW / 2,
          y: nd.y - M.nodeH / 2,
          w: M.nodeW,
          h: M.nodeH,
          alpha,
          cells,
          interactive: true,
          hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: M.nodeW, h: M.nodeH }],
          ringColor: isHovered ? theme.RING_FOCUS : null,
          ringRadius: M.nodeRadius + 2,
          payload: {
            kind: 'node',
            idx: nd.idx,
            l: nd.l,
            r: nd.r,
            value: nd.value,
            isLeaf: nd.isLeaf
          },
          tooltip: {
            text: `tree[${nd.idx}] covers [${nd.l}, ${nd.r}] → ${op.label} = ${valText}`,
            color: theme.RING_FOCUS,
            anchorY: nd.y - M.nodeH / 2 - 4
          }
        });

        // Range label [l, r] in an opaque badge directly below the node so child arcs never overlap it
        canvas.addOverlay({
          id: `st:range:${nd.idx}`,
          kind: 'pill',
          x: nd.x,
          y: nd.y + M.nodeH / 2 + 11,
          h: 16,
          padX: 6,
          radius: 4,
          fill: theme.BADGE_BG,
          stroke: theme.BADGE_BG,
          lineWidth: 1,
          text: rangeText,
          textColor: role === 'covered' ? theme.POSITIVE_LABEL : theme.TEXT_MUTED,
          font: `700 10px ${S.fonts.codeFamily}`,
          alpha
        });

        // Optional 1-based backing array index p badge
        if (showIndices) {
          canvas.addOverlay({
            id: `st:idx:${nd.idx}`,
            kind: 'pill',
            x: nd.x - M.nodeW / 2 + 2,
            y: nd.y - M.nodeH / 2,
            h: 16,
            padX: 8,
            radius: 5,
            fill: theme.SLOT_TAG_BG,
            stroke: theme.SLOT_TAG_BG,
            lineWidth: 1,
            text: String(nd.idx),
            textColor: theme.TEXT_ON_SOLID,
            font: `700 9.5px ${S.fonts.codeFamily}`,
            alpha
          });
        }
      }

      // Base array A[0..n-1]
      const n = state.arr.length;
      const arrW = n * M.cellPitch - M.cellGap;
      const arrStartX = -arrW / 2;

      // Subtle query range bracket pill above A[L..R]
      if (meta.queryRange) {
        const ql = Math.max(0, meta.queryRange.l);
        const qr = Math.min(n - 1, meta.queryRange.r);
        const rx1 = arrStartX + ql * M.cellPitch;
        const rx2 = arrStartX + qr * M.cellPitch + M.cellSize;
        canvas.addConnector(
          vp.connector({
            id: 'st:query-bar',
            route: 'straight',
            x1: rx1,
            y1: arrayY - 24,
            x2: rx2,
            y2: arrayY - 24,
            color: theme.FOUND,
            lineWidth: 4,
            showHead: false,
            alpha: 1
          })
        );
      }

      canvas.addOverlay(
        vp.textLabel({
          id: 'st:arr-label',
          x: arrStartX - 16,
          y: arrayY + M.cellSize / 2,
          text: 'A[]',
          font: S.fonts.handleLabel,
          align: 'right',
          baseline: 'middle',
          color: theme.TEXT_DARK,
          alpha: 1
        })
      );

      for (let i = 0; i < n; i++) {
        const recId = `st:arr:${i}`;
        const role = arrayStates[i] || 'default';
        const colors = resolveNodeColors(theme, role);
        const valText = String(state.arr[i]);
        const fs = vp.valueFontSize(valText, 22, 'ratio');
        const cx = arrStartX + i * M.cellPitch;
        const isHovered = hoveredRecordId === recId;

        canvas.addRecord({
          id: recId,
          entityId: i,
          x: cx,
          y: arrayY,
          w: M.cellSize,
          h: M.cellSize,
          alpha: 1,
          cells: [
            vp.rectCell({
              offsetX: 0,
              offsetY: 0,
              w: M.cellSize,
              h: M.cellSize,
              radius: S.radius,
              fill: colors.fill,
              stroke: null,
              lineWidth: 0,
              text: valText,
              textColor: colors.text,
              font: `700 ${fs}px ${vp.FONT_VALUE}`,
              maxWidth: M.cellSize - 8
            })
          ],
          interactive: true,
          hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: M.cellSize, h: M.cellSize }],
          ringColor: isHovered ? theme.RING_FOCUS : null,
          ringRadius: S.radius + 2,
          payload: {
            kind: 'array',
            index: i,
            value: state.arr[i]
          },
          tooltip: {
            text: `A[${i}] = ${valText} (click to edit index ${i})`,
            color: theme.RING_FOCUS,
            anchorY: arrayY - 4
          }
        });

        canvas.addOverlay(
          vp.textLabel({
            id: `st:arr-idx:${i}`,
            x: cx + M.cellSize / 2,
            y: arrayY - 11,
            text: String(i),
            font: S.fonts.indexLabel,
            align: 'center',
            baseline: 'middle',
            color: theme.TEXT_MUTED,
            alpha: 1
          })
        );
      }

      // Live query/update result pill below A[]
      if (meta.resultPill && meta.resultPill.text) {
        const pc = resolvePillColors(theme, meta.resultPill.tone);
        canvas.addOverlay({
          id: 'st:result-pill',
          kind: 'pill',
          x: 0,
          y: arrayY + M.cellSize + 28,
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

      // Optional 1-indexed backing heap array tree[1..]
      if (showTreeArray && state.tree && state.tree.length > 1) {
        const tLen = state.tree.length - 1;
        const tW = tLen * M.treeCellPitch - M.treeCellGap;
        const tStartX = -tW / 2;
        canvas.addOverlay(
          vp.textLabel({
            id: 'st:tree-arr-label',
            x: tStartX - 14,
            y: treeArrayY + M.treeCellSize / 2,
            text: 'tree[]',
            font: S.fonts.handleLabel,
            align: 'right',
            baseline: 'middle',
            color: theme.TEXT_DARK,
            alpha: 1
          })
        );

        for (let p = 1; p <= tLen; p++) {
          const val = state.tree[p];
          const used = val !== null && val !== undefined;
          const role = used ? nodeStates[p] || 'default' : 'disjoint';
          const colors = used
            ? resolveNodeColors(theme, role)
            : { fill: theme.INACTIVE_FILL, text: theme.TEXT_MUTED };
          const text = used ? st.formatValue(val) : '·';
          const fs = vp.valueFontSize(text, 16, 'ratio');
          const tx = tStartX + (p - 1) * M.treeCellPitch;

          canvas.addRecord({
            id: `st:tarr:${p}`,
            entityId: p,
            x: tx,
            y: treeArrayY,
            w: M.treeCellSize,
            h: M.treeCellSize,
            alpha: used ? 1 : 0.45,
            cells: [
              vp.rectCell({
                offsetX: 0,
                offsetY: 0,
                w: M.treeCellSize,
                h: M.treeCellSize,
                radius: 6,
                fill: colors.fill,
                stroke: null,
                lineWidth: 0,
                text,
                textColor: colors.text,
                font: `700 ${fs}px ${vp.FONT_VALUE}`,
                maxWidth: M.treeCellSize - 6
              })
            ],
            interactive: false
          });

          canvas.addOverlay(
            vp.textLabel({
              id: `st:tarr-idx:${p}`,
              x: tx + M.treeCellSize / 2,
              y: treeArrayY - 10,
              text: String(p),
              font: `600 10px ${S.fonts.codeFamily}`,
              align: 'center',
              baseline: 'middle',
              color: theme.TEXT_MUTED,
              alpha: used ? 1 : 0.55
            })
          );
        }
      }

      return canvas.build({
        guides: [],
        backConnectors: [],
        useDrawOrder: true,
        bounds: resolved.bounds
      });
    }
  });

  st.SegmentTreeSceneCompiler = SegmentTreeSceneCompiler;
})(globalThis);
