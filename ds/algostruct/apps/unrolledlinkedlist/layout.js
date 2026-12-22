(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.unrolledlinkedlist = domains.unrolledlinkedlist || {});

  function getGeom() {
    const S = core.VISUAL_STANDARD;
    const cell = S.cell; // 58
    const gap = S.arrayGap; // 4
    const pitch = cell + gap; // 62
    return {
      cell,
      gap,
      pitch,
      structX: 165,
      structY: 164,
      structRowStep: S.struct.rowStep, // 62
      structToNodesGap: 174,
      chunkGap: 74,
      elemOffsetY: S.elemOffsetY, // -90 (value cell sits 32px above pointer cell)
      nodeGap: 68,
      rightPad: 80,
      topPad: 52,
      minCanvasW: 980
    };
  }

  function nodeWidthFor(capacity) {
    const G = getGeom();
    // K element pointer cells + count cell + next pointer cell (all gap = 4, borderless)
    return (capacity + 2) * G.cell + (capacity + 1) * G.gap;
  }

  const UnrolledLinkedListLayout = {
    cameraPolicy: {
      profile: 'centered',
      padX: 28,
      padY: 22
    },

    getCacheKey(snapshot, viewOpts = {}) {
      const st = snapshot?.state;
      const nodeIds = (st?.nodes || []).map(n => `${n.id}:${n.count}`).join(',');
      const showGlobal = viewOpts?.showGlobalIdx !== false ? 1 : 0;
      const hasIter = snapshot?.meta?.iterator ? 1 : 0;
      const hasAux =
        (snapshot?.meta?.auxPtrs?.length || 0) > 0 ||
        (snapshot?.meta?.auxScalars?.length || 0) > 0 ||
        snapshot?.meta?.finder ||
        hasIter
          ? 1
          : 0;
      const fixedSlots = snapshot?.meta?.fixedNodeSlots
        ? Object.entries(snapshot.meta.fixedNodeSlots)
            .map(([k, v]) => `${k}=${v}`)
            .join(',')
        : '';
      const nodeOffsets = snapshot?.meta?.nodeOffsets
        ? Object.entries(snapshot.meta.nodeOffsets)
            .map(([k, v]) => `${k}:${v?.dx || 0},${v?.dy || 0}`)
            .join(';')
        : '';
      return `${st?.capacity || 4}|${nodeIds}|${showGlobal}|${hasAux}|${hasIter}|${fixedSlots}|${nodeOffsets}`;
    },

    resolve(snapshot, viewOpts = {}) {
      const G = getGeom();
      const st = snapshot?.state || domain.createEmptyState('sample');
      const cap = st.capacity || domain.DEFAULT_CAPACITY;
      const nodes = st.nodes || [];
      const showGlobalIdx = viewOpts?.showGlobalIdx !== false;
      const fixedSlots = snapshot?.meta?.fixedNodeSlots || null;
      const nodeOffsets = snapshot?.meta?.nodeOffsets || null;
      const hasIterator = Boolean(snapshot?.meta?.iterator);

      const nodeW = nodeWidthFor(cap);
      const nodeH = G.cell;
      const nodesY = G.structY;
      const firstNodeX = G.structX + G.cell + G.structToNodesGap;

      const nodeLayouts = [];
      let globalOffset = 0;
      let maxSlotIdx = -1;

      for (let ni = 0; ni < nodes.length; ni++) {
        const n = nodes[ni];
        const slotIdx = fixedSlots && Number.isInteger(fixedSlots[n.id]) ? fixedSlots[n.id] : ni;
        if (slotIdx > maxSlotIdx) maxSlotIdx = slotIdx;
        const off = nodeOffsets && nodeOffsets[n.id] ? nodeOffsets[n.id] : null;
        const curX = firstNodeX + slotIdx * (nodeW + G.chunkGap) + (off?.dx || 0);
        const curY = nodesY + (off?.dy || 0);

        const slots = [];
        for (let s = 0; s < cap; s++) {
          const sx = curX + s * G.pitch;
          slots.push({
            slot: s,
            globalIdx: s < n.count ? globalOffset + s : null,
            x: sx,
            y: curY,
            elemY: curY + G.elemOffsetY,
            w: G.cell,
            h: G.cell,
            cx: sx + G.cell / 2,
            cy: curY + G.cell / 2
          });
        }

        const countX = curX + cap * G.pitch;
        const nextX = curX + (cap + 1) * G.pitch;

        nodeLayouts.push({
          id: n.id,
          index: ni,
          slotIdx,
          x: curX,
          y: curY,
          w: nodeW,
          h: nodeH,
          cy: curY + G.cell / 2,
          slots,
          countBox: {
            x: countX,
            y: curY,
            w: G.cell,
            h: G.cell,
            cx: countX + G.cell / 2,
            cy: curY + G.cell / 2
          },
          nextBox: {
            x: nextX,
            y: curY,
            w: G.cell,
            h: G.cell,
            dotX: nextX + G.cell / 2,
            dotY: curY + G.cell / 2
          },
          globalStart: globalOffset,
          count: n.count
        });

        globalOffset += n.count;
      }

      if (fixedSlots) {
        for (const k of Object.keys(fixedSlots)) {
          if (Number.isInteger(fixedSlots[k]) && fixedSlots[k] > maxSlotIdx) {
            maxSlotIdx = fixedSlots[k];
          }
        }
      }

      const nodesRightX =
        maxSlotIdx >= 0
          ? firstNodeX + maxSlotIdx * (nodeW + G.chunkGap) + nodeW + G.rightPad
          : firstNodeX + 260;

      const structH = 4 * G.cell + 3 * G.gap;
      // Extra right margin if vertical iterator shifts past last node
      const canvasW = Math.max(G.minCanvasW, nodesRightX + 210, firstNodeX + 800);

      // Vertical bands:
      // 1) elemY (above nodes): value object boxes & `list` purple handle
      // 2) nodesY: struct panel + Node #1..#N + index labels
      // 3) ptrRowY: local pointers (`previous`, `current`, `next`, `newNode`) with labels BELOW
      //    OR vertical `iterator` object (`iterator` handle -> `current` / `index` stacked with labels on LEFT)
      // 4) busY: multi-node `last` arrow horizontal bus (fixed position; Iterator draws on a higher Z-plane!)
      // 5) auxBandY: `Finder` widget & `rem` counter
      const labelOffset = showGlobalIdx ? 46 : 28;
      const ptrRowY = nodesY + nodeH + labelOffset + 28;
      const iterHandleY = ptrRowY + 120;
      const iterCurY = iterHandleY + 86;
      const iterIdxY = iterCurY + G.cell + G.gap;
      const structBottomY = G.structY + structH;
      const busY = Math.max(ptrRowY + G.cell + 38, structBottomY);
      const auxBandY = busY + 30;
      const canvasH = hasIterator
        ? Math.max(auxBandY + G.cell + 28, iterIdxY + G.cell + 28)
        : auxBandY + G.cell + 28;
      const minY = Math.min(G.structY + core.VISUAL_STANDARD.struct.headerOffsetY - 26, nodesY + G.elemOffsetY - 76);

      return {
        canvasW,
        canvasH,
        structX: G.structX,
        structY: G.structY,
        firstNodeX,
        nodesY,
        nodeW,
        nodeH,
        nodeLayouts,
        ptrRowY,
        iterHandleY,
        iterCurY,
        iterIdxY,
        busY,
        auxBandY,
        bounds: {
          minX: 0,
          minY,
          maxX: canvasW,
          maxY: canvasH,
          hasNodes: true
        }
      };
    },

    getBounds(resolved) {
      if (resolved?.bounds) return resolved.bounds;
      return { minX: 0, minY: 0, maxX: 980, maxY: 530, hasNodes: true };
    }
  };

  domain.getGeom = getGeom;
  domain.nodeWidthFor = nodeWidthFor;
  domain.UnrolledLinkedListLayout = UnrolledLinkedListLayout;
})(globalThis);
