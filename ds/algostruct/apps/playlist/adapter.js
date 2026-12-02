(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const playlist = (domains.playlist = domains.playlist || {});

  function refColor(theme, isRed, isGreen, isDangling = false) {
    if (isRed) return theme.RED;
    if (isGreen) return theme.GREEN;
    if (isDangling) return theme.DANGLING;
    return theme.PTR_BLUE;
  }

  function hasMark(arr, key) {
    return Boolean(arr && arr.includes(key));
  }

  const PlayListSceneCompiler = {
    handlesInterpolation: false,

    compile(ctx) {
      const UNINITIALIZED = core.UNINITIALIZED;
      const PLAYLIST_GEOM = playlist.PLAYLIST_GEOM;
      const { snapA, theme, hoveredRecordId } = ctx;
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];

      const x = PLAYLIST_GEOM.structX;
      const y = PLAYLIST_GEOM.structY;
      const h = PLAYLIST_GEOM.cell;
      const playingY = y + h + 10;

      const meta = snapA?.meta;
      const resolved = snapA?.resolved;

      // 1. PlayList header & struct fields
      records.push({
        id: 'struct:header',
        x: x - 125,
        y: y - 110,
        w: 58,
        h,
        shape: 'cells',
        alpha: 1,
        interactive: false,
        leftLabel: {
          text: 'p_playList',
          offsetX: -20,
          offsetY: 45,
          font: '26px "Consolas", monospace'
        },
        cells: [
          {
            offsetX: 0,
            w: 58,
            fill: theme.HANDLE_BG,
            dotColor: theme.HANDLE_ARROW,
            dotR: 7.5
          }
        ]
      });

      connectors.push({
        id: 'struct:header->box',
        route: 'straight',
        x1: x - 96,
        y1: y - 82,
        x2: x,
        y2: y + 8,
        color: theme.HANDLE_ARROW,
        dashed: false,
        alpha: 1
      });

      const firstCol = refColor(
        theme,
        hasMark(meta?.redStruct, 'first'),
        hasMark(meta?.greenStruct, 'first'),
        Boolean(meta?.firstDangling)
      );
      const playingCol = refColor(
        theme,
        hasMark(meta?.redStruct, 'playing'),
        hasMark(meta?.greenStruct, 'playing'),
        Boolean(meta?.playingDangling)
      );

      records.push({
        id: 'struct:first',
        x,
        y,
        w: 58,
        h,
        shape: 'cells',
        alpha: 1,
        interactive: false,
        leftLabel: {
          text: 'p_first',
          offsetX: -15,
          offsetY: h / 2,
          font: '25px "Consolas", monospace'
        },
        cells: [{ offsetX: 0, w: 58, fill: theme.NODE_PTR_BG }]
      });

      records.push({
        id: 'struct:playing',
        x,
        y: playingY,
        w: 58,
        h,
        shape: 'cells',
        alpha: 1,
        interactive: false,
        leftLabel: {
          text: 'p_playing',
          offsetX: -15,
          offsetY: h / 2,
          font: '25px "Consolas", monospace'
        },
        cells: [{ offsetX: 0, w: 58, fill: theme.NODE_PTR_BG }]
      });

      dots.push(
        {
          id: 'dot:struct:first',
          x: x + 29,
          y: y + h / 2,
          r: 7.5,
          color: firstCol,
          alpha: 1
        },
        {
          id: 'dot:struct:playing',
          x: x + 29,
          y: playingY + h / 2,
          r: 7.5,
          color: playingCol,
          alpha: 1
        }
      );

      if (!meta || !resolved) {
        return { records, pointers, connectors, dots, overlays };
      }

      const nodeMap = new Map(resolved.nodes.map(n => [n.id, n]));
      const findName = id => {
        if (id == null || id === UNINITIALIZED) return 'NULL';
        return typeof id === 'number' ? nodeMap.get(id)?.name ?? 'NULL' : 'NULL';
      };

      for (const n of resolved.nodes) {
        const prevCol = refColor(theme, hasMark(meta.redPrev, n.id), hasMark(meta.greenPrev, n.id));
        const nextCol = refColor(theme, hasMark(meta.redNext, n.id), hasMark(meta.greenNext, n.id));
        const recId = `node:${n.id}`;
        const hasName = n.name !== UNINITIALIZED;
        const nameStr = hasName ? String(n.name) : '';
        const fs = nameStr.length > 18 ? 13 : nameStr.length > 13 ? 16 : 20;
        const hideNameForSwap = resolved.swapMove && resolved.swapMove.ids.includes(n.id);

        records.push({
          id: recId,
          entityId: n.id,
          payload: n,
          x: n.x,
          y: n.y,
          w: PLAYLIST_GEOM.nodeW,
          h: PLAYLIST_GEOM.cell,
          shape: 'cells',
          alpha: 1,
          interactive: true,
          ringColor: hoveredRecordId === recId ? theme.RING_FOCUS : null,
          tooltip: hasName
            ? {
                text: `"${n.name}" | p_prev -> ${findName(n.prev)} | p_next -> ${findName(n.next)}`,
                color: theme.PTR_BLUE,
                anchorY: n.y - 16
              }
            : null,
          cells: [
            {
              offsetX: 0,
              w: PLAYLIST_GEOM.cell,
              fill: theme.NODE_PTR_BG,
              topLabel: 'p_prev'
            },
            {
              offsetX: PLAYLIST_GEOM.cell + 2,
              w: 2 * PLAYLIST_GEOM.cell - 4,
              fill: theme.WARM_CELL_BG,
              text: hasName && !hideNameForSwap ? nameStr : '',
              font: `700 ${fs}px "Segoe UI", Arial, sans-serif`,
              textColor: theme.WARM_CELL_TEXT
            },
            {
              offsetX: 3 * PLAYLIST_GEOM.cell,
              w: PLAYLIST_GEOM.cell,
              fill: theme.NODE_PTR_BG,
              topLabel: 'p_next'
            }
          ]
        });

        if (n.prev !== UNINITIALIZED) {
          dots.push({
            id: `dot:prev:${n.id}`,
            x: n.x + PLAYLIST_GEOM.cell / 2,
            y: n.y + PLAYLIST_GEOM.cell / 2,
            r: 7.5,
            color: prevCol,
            alpha: 1
          });
        }
        if (n.next !== UNINITIALIZED) {
          dots.push({
            id: `dot:next:${n.id}`,
            x: n.x + 3 * PLAYLIST_GEOM.cell + PLAYLIST_GEOM.cell / 2,
            y: n.y + PLAYLIST_GEOM.cell / 2,
            r: 7.5,
            color: nextCol,
            alpha: 1
          });
        }

        const prevNode = typeof n.prev === 'number' ? nodeMap.get(n.prev) : null;
        if (prevNode) {
          connectors.push({
            id: `node:${n.id}:prev`,
            route: n.bypassPrev ? 'routed' : 'straight',
            below: n.bypassPrevBelow !== false,
            x1: n.x + PLAYLIST_GEOM.cell / 2,
            y1: n.y + PLAYLIST_GEOM.cell / 2,
            x2: prevNode.x + PLAYLIST_GEOM.nodeW,
            y2: n.bypassPrev ? prevNode.y + PLAYLIST_GEOM.cell : prevNode.y + PLAYLIST_GEOM.cell * 0.78,
            color: prevCol,
            dashed: false,
            alpha: 1
          });
        }

        const nextNode = typeof n.next === 'number' ? nodeMap.get(n.next) : null;
        if (nextNode) {
          connectors.push({
            id: `node:${n.id}:next`,
            route: n.bypassNext ? 'routed' : 'straight',
            below: !n.bypassNextAbove,
            x1: n.x + 3 * PLAYLIST_GEOM.cell + PLAYLIST_GEOM.cell / 2,
            y1: n.y + PLAYLIST_GEOM.cell / 2,
            x2: nextNode.x,
            y2: n.bypassNext ? nextNode.y : nextNode.y + PLAYLIST_GEOM.cell * 0.25,
            color: nextCol,
            dashed: false,
            alpha: 1
          });
        }
      }

      const sx = PLAYLIST_GEOM.structX + 29;
      const firstY = PLAYLIST_GEOM.structY + 28;
      const playArrowY = PLAYLIST_GEOM.structY + PLAYLIST_GEOM.cell + 10 + 28;

      if (meta.first != null) {
        const fn = nodeMap.get(meta.first);
        const fa = resolved.firstAnchor || resolved.ghost[meta.first];
        const tgt = fn || fa;
        if (tgt) {
          connectors.push({
            id: 'struct:first',
            route: meta.firstBypass ? 'routed' : 'straight',
            below: false,
            x1: sx,
            y1: firstY,
            x2: tgt.x,
            y2: meta.firstBypass ? tgt.y : tgt.y + PLAYLIST_GEOM.cell / 2,
            color: firstCol,
            dashed: Boolean(meta.firstDangling),
            alpha: 1
          });
        }
      }

      if (meta.playing != null) {
        const pn = nodeMap.get(meta.playing);
        const pa = resolved.playingAnchor || resolved.ghost[meta.playing];
        const tgt = pn || pa;
        if (tgt) {
          connectors.push({
            id: 'struct:playing:arrow',
            route: 'polyline',
            points: [{
                  x: sx,
                  y: playArrowY
                }, {
                  x: tgt.x - 30,
                  y: playArrowY
                }, {
                  x: tgt.x,
                  y: tgt.y + PLAYLIST_GEOM.cell * 0.75
                }],
            color: playingCol,
            lineWidth: 3,
            head: 12,
            showHead: true,
            alpha: 1,
            dashed: Boolean(meta.playingDangling)
          });
        }
      }

      for (const p of resolved.ptrs) {
        const isUninit = p.target === UNINITIALIZED;
        const targetId = typeof p.target === 'number' ? p.target : null;
        const targetNode = !isUninit && targetId !== null ? nodeMap.get(targetId) : null;
        const ghostNode = !isUninit && targetId !== null ? resolved.ghost[targetId] : null;
        const isDangling = !isUninit && targetId !== null && !targetNode && Boolean(ghostNode);
        const col = refColor(theme, hasMark(meta.redPtrs, p.label), hasMark(meta.greenPtrs, p.label), isDangling);

        pointers.push({
          id: `ptr:${p.label}`,
          label: p.label,
          labelPosition: 'top',
          x: p.x,
          y: p.y,
          w: PLAYLIST_GEOM.ptrW,
          h: PLAYLIST_GEOM.cell,
          fill: theme.NODE_PTR_BG,
          showDot: false,
          alpha: 1
        });

        if (!isUninit) {
          dots.push({
            id: `dot:ptr:${p.label}`,
            x: p.x + PLAYLIST_GEOM.ptrW / 2,
            y: p.y + PLAYLIST_GEOM.cell / 2,
            r: 7.5,
            color: col,
            alpha: 1
          });
        }

        const tgt = targetNode || ghostNode;
        if (tgt) {
          connectors.push({
            id: `ptr:${p.label}`,
            route: 'straight',
            x1: p.x + 31,
            y1: p.y + 28,
            x2: tgt.x,
            y2: tgt.y,
            color: col,
            dashed: isDangling,
            alpha: 1
          });
        }
      }

      // Overlays
      if (meta.flashStruct === 'first') {
        overlays.push({
          id: 'flash:struct:first',
          kind: 'circleFlash',
          x: PLAYLIST_GEOM.structX + 29,
          y: PLAYLIST_GEOM.structY + 28,
          r: 29
        });
      }
      if (meta.flashStruct === 'playing') {
        overlays.push({
          id: 'flash:struct:playing',
          kind: 'circleFlash',
          x: PLAYLIST_GEOM.structX + 29,
          y: PLAYLIST_GEOM.structY + PLAYLIST_GEOM.cell + 10 + 28,
          r: 29
        });
      }

      for (const n of resolved.nodes) {
        if (meta.flashNode === n.id) {
          overlays.push({
            id: `flash:node:${n.id}`,
            kind: 'boxFlash',
            x: n.x - 8,
            y: n.y - 8,
            w: PLAYLIST_GEOM.nodeW + 16,
            h: PLAYLIST_GEOM.cell + 16
          });
        }
        if (meta.flashPrev === n.id) {
          overlays.push({
            id: `flash:prev:${n.id}`,
            kind: 'circleFlash',
            x: n.x + PLAYLIST_GEOM.cell / 2,
            y: n.y + 28,
            r: 29
          });
        }
        if (meta.flashNext === n.id) {
          overlays.push({
            id: `flash:next:${n.id}`,
            kind: 'circleFlash',
            x: n.x + 3 * PLAYLIST_GEOM.cell + 28,
            y: n.y + 28,
            r: 29
          });
        }
        if (meta.flashName === n.id) {
          overlays.push({
            id: `flash:name:${n.id}`,
            kind: 'circleFlash',
            x: n.x + 2 * PLAYLIST_GEOM.cell,
            y: n.y + 28,
            r: 29
          });
        }
        if (meta.flashNameBox === n.id || (meta.flashNameBoxes || []).includes(n.id)) {
          overlays.push({
            id: `flash:namebox:${n.id}`,
            kind: 'boxFlash',
            x: n.x + PLAYLIST_GEOM.cell + 2,
            y: n.y - 5,
            w: 2 * PLAYLIST_GEOM.cell - 4,
            h: PLAYLIST_GEOM.cell + 10
          });
        }
        if (meta.crossNode === n.id) {
          overlays.push({
            id: `cross:node:${n.id}`,
            kind: 'cross',
            x: n.x,
            y: n.y,
            w: PLAYLIST_GEOM.nodeW,
            h: PLAYLIST_GEOM.cell
          });
        }
      }

      for (const p of resolved.ptrs) {
        if ((meta.flashPtrs || []).includes(p.label)) {
          overlays.push({
            id: `flash:ptr:${p.label}`,
            kind: 'circleFlash',
            x: p.x + 31,
            y: p.y + 28,
            r: 29
          });
        }
        if ((meta.crossPtrs || []).includes(p.label)) {
          overlays.push({
            id: `cross:ptr:${p.label}`,
            kind: 'cross',
            x: p.x,
            y: p.y,
            w: PLAYLIST_GEOM.ptrW,
            h: PLAYLIST_GEOM.cell
          });
        }
      }

      if (resolved.swapMove) {
        const m = resolved.swapMove;
        const fs1 = m.a.length > 18 ? 14 : m.a.length > 13 ? 17 : 20;
        const fs2 = m.b.length > 18 ? 14 : m.b.length > 13 ? 17 : 20;
        overlays.push(
          {
            id: 'swap:a',
            kind: 'floatingText',
            x1: m.x1,
            y1: m.y,
            x2: m.x2,
            y2: m.y,
            text: m.a,
            font: `700 ${fs1} px "Segoe UI", Arial, sans-serif`,
            color: theme.WARM_CELL_TEXT
          },
          {
            id: 'swap:b',
            kind: 'floatingText',
            x1: m.x2,
            y1: m.y,
            x2: m.x1,
            y2: m.y,
            text: m.b,
            font: `700 ${fs2} px "Segoe UI", Arial, sans-serif`,
            color: theme.WARM_CELL_TEXT
          }
        );
      }

      return {
        records,
        pointers,
        connectors,
        dots,
        overlays,
        bounds: resolved.bounds
      };
    }
  };

  playlist.PlayListSceneCompiler = PlayListSceneCompiler;
})(globalThis);
