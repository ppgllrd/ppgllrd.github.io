(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const playlist = (domains.playlist = domains.playlist || {});

  function hasMark(arr, key) {
    return Boolean(arr && arr.includes(key));
  }

  const PlayListSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: false,

    buildScene(ctx, semantic) {
      const S = semantic.STANDARD;
      const vp = core.visualPrimitives;
      const UNINITIALIZED = core.UNINITIALIZED;
      const PLAYLIST_GEOM = playlist.PLAYLIST_GEOM;
      const { snapA, theme, hoveredRecordId } = ctx;

      const x = PLAYLIST_GEOM.structX;
      const y = PLAYLIST_GEOM.structY;
      const h = S.struct.rowStep;
      const playingY = y + h;

      const meta = snapA?.meta;
      const resolved = snapA?.resolved;

      const firstCol = semantic.resolveRefColor(theme, {
        isRed: hasMark(meta?.redStruct, 'first'),
        isGreen: hasMark(meta?.greenStruct, 'first'),
        isDangling: Boolean(meta?.firstDangling)
      });
      const playingCol = semantic.resolveRefColor(theme, {
        isRed: hasMark(meta?.redStruct, 'playing'),
        isGreen: hasMark(meta?.greenStruct, 'playing'),
        isDangling: Boolean(meta?.playingDangling)
      });

      const nodeMap = resolved ? new Map(resolved.nodes.map(n => [n.id, n])) : new Map();

      let firstTarget = null;
      if (meta && resolved && meta.first != null) {
        const fn = nodeMap.get(meta.first);
        const fa = resolved.firstAnchor || resolved.ghost[meta.first];
        const tgt = fn || fa;
        if (tgt) {
          firstTarget = {
            x: tgt.x,
            y: meta.firstBypass ? tgt.y : tgt.y + S.cellCenter
          };
        }
      }

      let playingPoints = null;
      if (meta && resolved && meta.playing != null) {
        const pn = nodeMap.get(meta.playing);
        const pa = resolved.playingAnchor || resolved.ghost[meta.playing];
        const tgt = pn || pa;
        if (tgt) {
          const sx = x + S.cellCenter;
          const playArrowY = playingY + S.cellCenter;
          playingPoints = [
            { x: sx, y: playArrowY },
            { x: tgt.x - 30, y: playArrowY },
            { x: tgt.x, y: tgt.y + S.cell * 0.75 }
          ];
        }
      }

      const structs = [
        {
          prefix: 'struct',
          x,
          y,
          header: {
            id: 'struct:header',
            arrowId: 'struct:header->box',
            renderAs: 'record',
            externalDot: true,
            label: 'p_playList',
            offsetX: S.struct.headerOffsetX,
            offsetY: S.struct.headerOffsetY,
            targetOffsetX: 0,
            targetOffsetY: S.struct.headerTargetOffsetY
          },
          fields: [
            {
              key: 'first',
              label: 'p_first',
              kind: 'ptr',
              externalDot: true,
              dotColor: firstCol,
              arrowId: 'struct:first',
              route: meta?.firstBypass ? 'routed' : 'straight',
              below: false,
              target: firstTarget,
              dashed: Boolean(meta?.firstDangling),
              flash: meta?.flashStruct === 'first',
              flashId: 'flash:struct:first'
            },
            {
              key: 'playing',
              label: 'p_playing',
              kind: 'ptr',
              externalDot: true,
              dotColor: playingCol,
              arrowId: 'struct:playing:arrow',
              points: playingPoints,
              dashed: Boolean(meta?.playingDangling),
              flash: meta?.flashStruct === 'playing',
              flashId: 'flash:struct:playing'
            }
          ]
        }
      ];

      if (!meta || !resolved) {
        return { structs };
      }

      const findName = id => {
        if (id == null || id === UNINITIALIZED) return 'NULL';
        return typeof id === 'number' ? nodeMap.get(id)?.name ?? 'NULL' : 'NULL';
      };

      const linkedNodes = [];
      const customShapes = [];

      for (const n of resolved.nodes) {
        const prevCol = semantic.resolveRefColor(theme, {
          isRed: hasMark(meta.redPrev, n.id),
          isGreen: hasMark(meta.greenPrev, n.id)
        });
        const nextCol = semantic.resolveRefColor(theme, {
          isRed: hasMark(meta.redNext, n.id),
          isGreen: hasMark(meta.greenNext, n.id)
        });
        const hasName = n.name !== UNINITIALIZED;
        const nameStr = hasName ? String(n.name) : '';
        const hideNameForSwap = resolved.swapMove && resolved.swapMove.ids.includes(n.id);

        const prevNode = typeof n.prev === 'number' ? nodeMap.get(n.prev) : null;
        const nextNode = typeof n.next === 'number' ? nodeMap.get(n.next) : null;

        linkedNodes.push({
          variant: 'doubly',
          node: n,
          cell: S.cell,
          nodeW: S.doublyNodeW,
          hoveredRecordId,
          valueType: 'string',
          isWriteElem: hasMark(meta.redName, n.id) || hasMark(meta.writeName, n.id),
          displayText: hasName && !hideNameForSwap ? nameStr : '',
          prevUninitialized: n.prev === UNINITIALIZED,
          nextUninitialized: n.next === UNINITIALIZED,
          prevColor: prevCol,
          nextColor: nextCol,
          prevArrow: prevNode
            ? {
                routed: Boolean(n.bypassPrev),
                below: n.bypassPrevBelow !== false,
                x2: prevNode.x + S.doublyNodeW,
                y2: n.bypassPrev ? prevNode.y + S.cell : prevNode.y + S.cell * 0.78
              }
            : null,
          nextArrow: nextNode
            ? {
                routed: Boolean(n.bypassNext),
                below: !n.bypassNextAbove,
                x2: nextNode.x,
                y2: n.bypassNext ? nextNode.y : nextNode.y + S.cell * 0.25
              }
            : null,
          tooltip: hasName
            ? {
                text: `"${n.name}" | p_prev -> ${findName(n.prev)} | p_next -> ${findName(n.next)}`,
                color: theme.PTR_BLUE,
                anchorY: n.y - 16
              }
            : null
        });

        if (meta.flashNode === n.id) {
          customShapes.push({
            kind: 'boxFlash',
            id: `flash:node:${n.id}`,
            x: n.x - 6,
            y: n.y - 6,
            w: S.doublyNodeW + 12,
            h: S.cell + 12
          });
        }
        if (meta.flashPrev === n.id) {
          customShapes.push({
            kind: 'flashCircle',
            id: `flash:prev:${n.id}`,
            x: n.x + S.cellCenter,
            y: n.y + S.cellCenter,
            r: S.flashRadius
          });
        }
        if (meta.flashNext === n.id) {
          customShapes.push({
            kind: 'flashCircle',
            id: `flash:next:${n.id}`,
            x: n.x + S.doublyNodeW - S.cellCenter,
            y: n.y + S.cellCenter,
            r: S.flashRadius
          });
        }
        if (meta.flashName === n.id) {
          customShapes.push({
            kind: 'flashCircle',
            id: `flash:name:${n.id}`,
            x: n.x + S.doublyNodeW / 2,
            y: n.y + S.cellCenter,
            r: S.flashRadius
          });
        }
        if (meta.flashNameBox === n.id || (meta.flashNameBoxes || []).includes(n.id)) {
          customShapes.push({
            kind: 'boxFlash',
            id: `flash:namebox:${n.id}`,
            x: n.x + S.cell + S.nodeGap - 2,
            y: n.y - 4,
            w: S.doublyValueW + 4,
            h: S.cell + 8
          });
        }
        if (meta.crossNode === n.id) {
          customShapes.push({
            kind: 'cross',
            id: `cross:node:${n.id}`,
            x: n.x,
            y: n.y,
            w: S.doublyNodeW,
            h: S.cell
          });
        }
      }

      const variables = [];
      for (const p of resolved.ptrs) {
        const isUninit = p.target === UNINITIALIZED;
        const targetId = typeof p.target === 'number' ? p.target : null;
        const targetNode = !isUninit && targetId !== null ? nodeMap.get(targetId) : null;
        const ghostNode = !isUninit && targetId !== null ? resolved.ghost[targetId] : null;
        const isDangling = !isUninit && targetId !== null && !targetNode && Boolean(ghostNode);
        const col = semantic.resolveRefColor(theme, {
          isRed: hasMark(meta.redPtrs, p.label),
          isGreen: hasMark(meta.greenPtrs, p.label),
          isDangling
        });
        const tgt = targetNode || ghostNode;

        variables.push({
          id: `ptr:${p.label}`,
          arrowId: `ptr:${p.label}`,
          dotId: `dot:ptr:${p.label}`,
          externalDot: true,
          label: p.label,
          labelPosition: 'top',
          x: p.x,
          y: p.y,
          state: isUninit ? 'uninitialized' : 'active',
          color: col,
          isDangling,
          dashed: isDangling,
          target: tgt ? { x: tgt.x, y: tgt.y } : null,
          flash: Boolean((meta.flashPtrs || []).includes(p.label)),
          flashId: `flash:ptr:${p.label}`,
          cross: Boolean((meta.crossPtrs || []).includes(p.label)),
          crossId: `cross:ptr:${p.label}`
        });
      }

      const floatingTexts = [];
      if (resolved.swapMove) {
        const m = resolved.swapMove;
        floatingTexts.push(
          {
            id: 'swap:a',
            x1: m.x1,
            y1: m.y,
            x2: m.x2,
            y2: m.y,
            text: m.a,
            font: `700 ${vp.stringFontSize(m.a)}px ${S.fonts.valueFamily}`,
            color: theme.WARM_CELL_TEXT
          },
          {
            id: 'swap:b',
            x1: m.x2,
            y1: m.y,
            x2: m.x1,
            y2: m.y,
            text: m.b,
            font: `700 ${vp.stringFontSize(m.b)}px ${S.fonts.valueFamily}`,
            color: theme.WARM_CELL_TEXT
          }
        );
      }

      return {
        structs,
        linkedNodes,
        variables,
        customShapes,
        floatingTexts,
        bounds: resolved.bounds
      };
    }
  });

  playlist.PlayListSceneCompiler = PlayListSceneCompiler;
})(globalThis);
