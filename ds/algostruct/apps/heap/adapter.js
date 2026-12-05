(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const heap = (domains.heap = domains.heap || {});

  function getStyleForColorKey(theme, colorKey) {
    switch (colorKey) {
      case 'NEW':
        return { fill: theme.CHECK, stroke: theme.CHECK, text: theme.CHECK_TEXT };
      case 'SELECTED':
      case 'COMPARING':
        return { fill: theme.SECONDARY_FILL, stroke: theme.SECONDARY_FILL, text: theme.SECONDARY_TEXT };
      case 'SATISFIED':
        return { fill: theme.FOUND, stroke: theme.FOUND, text: theme.FOUND_TEXT };
      case 'HEAPIFIED':
        return { fill: theme.HEAP_HEAPIFIED, stroke: theme.HEAP_HEAPIFIED, text: theme.HEAP_HEAPIFIED_TEXT };
      case 'DELETE':
        return { fill: theme.DELETE, stroke: theme.DELETE, text: theme.TEXT_ON_SOLID };
      default:
        return { fill: theme.NODE_VAL_BG, stroke: theme.NODE_VAL_BG, text: theme.VAL_TEXT };
    }
  }

  function resolveCellVisual(theme, idx, snap) {
    const meta = snap.meta || {};
    if (meta.highlights && meta.highlights.has(idx)) {
      const key = meta.highlights.get(idx);
      return { colorKey: key, ...getStyleForColorKey(theme, key) };
    }
    if (meta.levelMap && meta.levelMap.has(idx)) {
      const lvl = meta.levelMap.get(idx);
      const col = theme.HEAP_LEVELS[lvl % theme.HEAP_LEVELS.length];
      return {
        colorKey: 'LEVEL',
        fill: col,
        stroke: col,
        text: theme.HEAP_LEVEL_CELL_TEXT
      };
    }
    if (meta.heapifiedSet && meta.heapifiedSet.has(idx)) {
      return { colorKey: 'HEAPIFIED', ...getStyleForColorKey(theme, 'HEAPIFIED') };
    }
    return { colorKey: 'DEFAULT', ...getStyleForColorKey(theme, 'DEFAULT') };
  }

  function interpolateHeapNodes(theme, snapA, snapB, t) {
    const { HeapUtils } = heap;
    const mapA = snapA.resolved.byId;
    const mapB = snapB.resolved.byId;
    const idxMapA = snapA.resolved.idxMap;
    const idxMapB = snapB.resolved.idxMap;
    const subA = snapA.meta?.activeSubtree;
    const subB = snapB.meta?.activeSubtree;
    const dimAlpha = 0.45;

    const ids = new Set([...mapA.keys(), ...mapB.keys()]);
    const result = [];

    ids.forEach(id => {
      const nA = mapA.get(id);
      const nB = mapB.get(id);

      if (nA && nB) {
        const useB = t > 0.5;
        const refSnap = useB ? snapB : snapA;
        const idxA = idxMapA.get(id);
        const idxB = idxMapB.get(id);
        const visualIdx = useB ? idxB : idxA;
        const vis = resolveCellVisual(theme, visualIdx, refSnap);

        const alphaA = subA && !subA.has(idxA) ? dimAlpha : 1;
        const alphaB = subB && !subB.has(idxB) ? dimAlpha : 1;
        const alpha = alphaA + (alphaB - alphaA) * t;

        result.push({
          id,
          x: nA.x + (nB.x - nA.x) * t,
          y: nA.y + (nB.y - nA.y) * t,
          value: nB.value,
          index: visualIdx,
          depth: useB ? nB.depth : nA.depth,
          scale: 1,
          alpha,
          ...vis
        });
      } else if (!nA && nB) {
        const pIdx = HeapUtils.parentIdx(nB.index);
        const parentItem = nB.index > 0 ? snapA.state[pIdx] : null;
        const parentInA = parentItem ? mapA.get(parentItem.id) : null;

        let startX = nB.x;
        let startY = nB.y;
        let startScale = 0.4;
        if (parentInA) {
          startX = parentInA.x;
          startY = parentInA.y;
          startScale = 0.25;
        }

        const targetAlpha = subB && !subB.has(nB.index) ? dimAlpha : 1;
        const vis = resolveCellVisual(theme, nB.index, snapB);

        result.push({
          id,
          x: startX + (nB.x - startX) * t,
          y: startY + (nB.y - startY) * t,
          value: nB.value,
          index: nB.index,
          depth: nB.depth,
          scale: startScale + (1 - startScale) * t,
          alpha: Math.min(1, t * 1.3) * targetAlpha,
          ...vis
        });
      } else if (nA && !nB) {
        result.push({
          id,
          x: nA.x,
          y: nA.y,
          value: nA.value,
          index: nA.index,
          depth: nA.depth,
          scale: Math.max(0, 1 - t * 0.85),
          alpha: Math.max(0, 1 - t),
          colorKey: 'DELETE',
          ...getStyleForColorKey(theme, 'DELETE')
        });
      }
    });

    return result;
  }

  function makeTooltip(idx, totalLen, anchorY, theme) {
    const { HeapUtils } = heap;
    const level = Math.floor(Math.log2(idx + 1));
    const parentTxt = idx === 0 ? '-' : HeapUtils.parentIdx(idx);
    const leftIdx = HeapUtils.leftIdx(idx) < totalLen ? HeapUtils.leftIdx(idx) : '∅';
    const rightIdx = HeapUtils.rightIdx(idx) < totalLen ? HeapUtils.rightIdx(idx) : '∅';
    return {
      text: `Index: ${idx} | Parent: ${parentTxt} | Children: (${leftIdx}, ${rightIdx}) | Lvl: ${level}`,
      color: theme.PTR_BLUE,
      anchorY
    };
  }

  const HeapSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const { HEAP_GEOM, HeapUtils } = heap;
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const std = core.VISUAL_STANDARD;
      const T = std.tree;

      const { snapA, snapB, t, rawMorphProgress, playbackState, theme, viewOpts, hoveredRecordId } = ctx;
      const scene = core.createSceneCanvas();

      if (!snapA) {
        return scene.build();
      }

      const isMorphing = Boolean(snapB);
      const refA = snapA;
      const refB = snapB || snapA;
      const effT = isMorphing ? t : 1;
      const refSnap = effT > 0.5 ? refB : refA;

      const renderNodes = interpolateHeapNodes(theme, refA, refB, effT);
      if (renderNodes.length === 0 && (refA.state?.length || 0) === 0 && (refB.state?.length || 0) === 0) {
        return scene.build();
      }

      const r = HEAP_GEOM.radius;
      let maxDepth = 0;
      for (const n of renderNodes) {
        if (n.depth > maxDepth) maxDepth = n.depth;
      }
      for (let d = 0; d <= maxDepth; d++) {
        scene.guides.push({ y: HEAP_GEOM.topY + d * HEAP_GEOM.levelH, label: `L${d}` });
      }

      const refHeap = refSnap.state || [];
      const nodeMap = new Map(renderNodes.map(n => [n.id, n]));
      const activeEdges = refSnap.meta?.activeEdges || [];
      const activeEdgeSet = new Set(activeEdges.map(([p, c]) => `${p}->${c}`));

      // Standard Tree Edges
      for (let index = 1; index < refHeap.length; index++) {
        const item = refHeap[index];
        const pIdx = HeapUtils.parentIdx(index);
        if (activeEdgeSet.has(`${pIdx}->${index}`)) continue;

        const parentItem = refHeap[pIdx];
        const childNode = nodeMap.get(item.id);
        const parentNode = parentItem ? nodeMap.get(parentItem.id) : null;
        if (!childNode || !parentNode) continue;

        vc.createTreeCircleEdge(theme, scene, {
          id: `hedge:${parentItem.id}->${item.id}`,
          from: { x: parentNode.x, y: parentNode.y, scale: parentNode.scale },
          to: childNode,
          r,
          variant: 'normal',
          alpha: Math.min(parentNode.alpha, childNode.alpha)
        });
      }

      // Active Comparison Edges
      for (const [pIdx, cIdx] of activeEdges) {
        const pItem = refHeap[pIdx];
        const cItem = refHeap[cIdx];
        if (!pItem || !cItem) continue;
        const parentNode = nodeMap.get(pItem.id);
        const childNode = nodeMap.get(cItem.id);
        if (!parentNode || !childNode) continue;

        vc.createTreeCircleEdge(theme, scene, {
          id: `hedge-act:${pItem.id}->${cItem.id}`,
          from: { x: parentNode.x, y: parentNode.y, scale: parentNode.scale },
          to: childNode,
          r,
          variant: 'path',
          alpha: Math.min(parentNode.alpha, childNode.alpha)
        });
      }

      // Null Links
      if (viewOpts?.showNulls) {
        for (let index = 0; index < refHeap.length; index++) {
          const item = refHeap[index];
          const n = nodeMap.get(item.id);
          if (!n) continue;

          if (HeapUtils.leftIdx(index) >= refHeap.length) {
            vc.createTreeNullIndicator(theme, scene, {
              id: `hnull-L:${item.id}`,
              x: n.x,
              y: n.y,
              r,
              side: 'L',
              isActive: false,
              color: theme.PTR_BLUE,
              alpha: n.alpha
            });
          }
          if (HeapUtils.rightIdx(index) >= refHeap.length) {
            vc.createTreeNullIndicator(theme, scene, {
              id: `hnull-R:${item.id}`,
              x: n.x,
              y: n.y,
              r,
              side: 'R',
              isActive: false,
              color: theme.PTR_BLUE,
              alpha: n.alpha
            });
          }
        }
      }

      // Tree Circle Nodes
      for (const n of renderNodes) {
        const treeRecId = `heap-tree:${n.id}`;
        const arrRecId = `heap-arr:${n.id}`;
        const isHovered = hoveredRecordId === treeRecId || hoveredRecordId === arrRecId;

        vc.createTreeCircleNode(theme, scene, {
          id: treeRecId,
          entityId: n.id,
          payload: { id: n.id, value: n.value, index: n.index },
          interactive: n.alpha > 0.05 && n.scale > 0.2,
          x: n.x,
          y: n.y,
          r,
          scale: n.scale,
          alpha: n.alpha,
          fill: n.fill,
          stroke: n.fill,
          lineWidth: isHovered ? 2.8 : T.circleBorderWidth,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          value: n.value,
          textColor: n.text,
          badges: viewOpts?.showIndices
            ? [
                {
                  x: r * T.badgeOffsetFactor,
                  y: -r * T.badgeOffsetFactor,
                  r: T.badgeRadius,
                  fill: theme.BADGE_BG,
                  stroke: isHovered ? theme.RING_FOCUS : theme.PTR_BLUE,
                  lineWidth: 1.2,
                  text: String(n.index),
                  textColor: theme.PTR_BLUE,
                  font: `700 10px ${vp.FONT_CODE}`
                }
              ]
            : [],
          tooltip: makeTooltip(n.index, refHeap.length, n.y - r, theme)
        });
      }

      // Replacement Arrow (Move Last -> Root)
      let arrowSpec = null;
      const arrowsA = refA.meta?.arrows || [];
      const arrowsB = refB.meta?.arrows || [];
      if (playbackState === 'MORPH') {
        if (arrowsA.length > 0) {
          const alpha = Math.max(0, 1 - (rawMorphProgress ?? 0) * 1.6);
          if (alpha > 0) arrowSpec = { arrows: arrowsA, snap: refA, alpha };
        } else if (arrowsB.length > 0) {
          arrowSpec = { arrows: arrowsB, snap: refB, alpha: Math.min(1, effT * 1.6) };
        }
      } else if (arrowsB.length > 0 && (playbackState === 'WAITING' || playbackState === 'STEP_WAIT' || !isMorphing)) {
        arrowSpec = { arrows: arrowsB, snap: refB, alpha: 1 };
      }

      if (arrowSpec) {
        const arrowHeap = arrowSpec.snap.state || [];
        const arrowLayout = arrowSpec.snap.resolved.byId;
        vc.createTreeTransfer(theme, scene, {
          nodeHalfH: r,
          arrowColor: theme.RED,
          arrowLineWidth: std.stroke.normalWidth,
          arrowHead: T.rootArrowHead,
          arrows: arrowSpec.arrows
            .map((arr, idx) => {
              const fromItem = arrowHeap[arr.from];
              const toItem = arrowHeap[arr.to];
              if (!fromItem || !toItem) return null;
              return {
                id: `harrow:${idx}:${arr.from}->${arr.to}`,
                from: arr.from,
                to: arr.to,
                fromNode: arrowLayout.get(fromItem.id),
                toNode: arrowLayout.get(toItem.id),
                alpha: arrowSpec.alpha
              };
            })
            .filter(Boolean)
        });
      }

      // Synchronized Contiguous Array View
      const heapA = refA.state || [];
      const heapB = refB.state || [];
      const lenA = heapA.length;
      const lenB = heapB.length;

      if (Math.max(lenA, lenB) > 0) {
        const yA = refA.resolved.arrayY;
        const yB = refB.resolved.arrayY;
        const treeBottom = (lenA ? yA : yB) + ((lenB ? yB : yA) - (lenA ? yA : yB)) * effT;
        const boxSize = HEAP_GEOM.arrayBoxSize;
        const gap = HEAP_GEOM.arrayGap;
        const pitch = HEAP_GEOM.arrayPitch;
        const curLen = lenA + (lenB - lenA) * effT;
        const totalArrW = curLen > 0 ? curLen * pitch - gap : 0;
        const startX = -totalArrW / 2;

        // Floating index labels anchored above array slots
        const maxLabelCount = Math.max(lenA, lenB);
        const labelCells = [];
        for (let i = 0; i < maxLabelCount; i++) {
          let labelAlpha = 1;
          if (i >= lenA) labelAlpha = effT;
          else if (i >= lenB) labelAlpha = 1 - effT;
          if (labelAlpha <= 0.02) continue;

          labelCells.push(
            vp.indexedCell(
              vp.rectCell({
                offsetX: i * pitch,
                w: boxSize,
                h: boxSize,
                fill: theme.TRANSPARENT
              }),
              i,
              {
                offsetY: 11,
                font: `700 12px ${vp.FONT_CODE}`,
                color: theme.TEXT_MUTED,
                alpha: labelAlpha
              },
              theme
            )
          );
        }
        if (labelCells.length > 0) {
          scene.addRecord(
            vp.recordBox({
              id: 'heap-arr-labels',
              interactive: false,
              x: startX,
              y: treeBottom,
              w: Math.max(0, maxLabelCount * pitch - gap),
              h: boxSize,
              alpha: 1,
              cells: labelCells
            })
          );
        }

        const idxMapA = refA.resolved.idxMap;
        const idxMapB = refB.resolved.idxMap;
        const arrIds = new Set([...idxMapA.keys(), ...idxMapB.keys()]);

        arrIds.forEach(id => {
          const idxA = idxMapA.has(id) ? idxMapA.get(id) : -1;
          const idxB = idxMapB.has(id) ? idxMapB.get(id) : -1;
          if (idxA === -1 && idxB === -1) return;

          let curIdx;
          let val;
          let opacity = 1;
          let scale = 1;
          let visualIdx;
          let visRefSnap;
          let forceDelete = false;

          if (idxA !== -1 && idxB !== -1) {
            curIdx = idxA + (idxB - idxA) * effT;
            val = heapB[idxB].value;
            const useB = effT > 0.5;
            visualIdx = useB ? idxB : idxA;
            visRefSnap = useB ? refB : refA;
          } else if (idxA === -1) {
            curIdx = idxB;
            val = heapB[idxB].value;
            opacity = Math.min(1, effT * 1.3);
            scale = 0.7 + 0.3 * effT;
            visualIdx = idxB;
            visRefSnap = refB;
          } else {
            curIdx = idxA;
            val = heapA[idxA].value;
            opacity = Math.max(0, 1 - effT);
            scale = Math.max(0.4, 1 - 0.3 * effT);
            visualIdx = idxA;
            visRefSnap = refA;
            forceDelete = true;
          }

          const bx = startX + curIdx * pitch;
          const by = treeBottom;
          const cx = bx + boxSize / 2;
          const cy = by + boxSize / 2;

          const vis = forceDelete
            ? { colorKey: 'DELETE', ...getStyleForColorKey(theme, 'DELETE') }
            : resolveCellVisual(theme, visualIdx, visRefSnap);

          const arrRecId = `heap-arr:${id}`;
          const treeRecId = `heap-tree:${id}`;
          const isHovered = hoveredRecordId === arrRecId || hoveredRecordId === treeRecId;
          const fontSize = vp.valueFontSize(String(val), 19, 'compact');

          scene.addRecord(
            vp.standaloneValueBox(theme, {
              id: arrRecId,
              entityId: id,
              payload: { id, value: val, index: visualIdx },
              interactive: !forceDelete || effT < 0.5,
              x: cx - (boxSize / 2) * scale,
              y: cy - (boxSize / 2) * scale,
              w: boxSize,
              h: boxSize,
              scale,
              alpha: opacity,
              radius: std.radius,
              value: val,
              valueType: 'int',
              fontSize,
              fontMode: 'compact',
              fill: vis.fill,
              stroke: vis.fill,
              textColor: vis.text,
              ringColor: isHovered ? theme.RING_FOCUS : null,
              hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: boxSize, h: boxSize }],
              tooltip: makeTooltip(visualIdx, refHeap.length, by - 16, theme)
            })
          );
        });
      }

      return scene.build({ bounds: refSnap.resolved.bounds });
    }
  });

  heap.HeapSceneCompiler = HeapSceneCompiler;
})(globalThis);
