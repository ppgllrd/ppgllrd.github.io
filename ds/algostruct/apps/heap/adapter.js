(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const heap = (domains.heap = domains.heap || {});

  function getStyleForColorKey(theme, colorKey) {
    switch (colorKey) {
      case 'NEW':
        return { fill: theme.HEAP_NEW, stroke: theme.HEAP_NEW, text: theme.HEAP_NEW_TEXT };
      case 'SELECTED':
      case 'COMPARING':
        return { fill: theme.HEAP_COMPARING, stroke: theme.HEAP_COMPARING, text: theme.HEAP_COMPARING_TEXT };
      case 'SATISFIED':
        return { fill: theme.HEAP_SATISFIED, stroke: theme.HEAP_SATISFIED, text: theme.HEAP_SATISFIED_TEXT };
      case 'HEAPIFIED':
        return { fill: theme.HEAP_HEAPIFIED, stroke: theme.HEAP_HEAPIFIED, text: theme.HEAP_HEAPIFIED_TEXT };
      case 'DELETE':
        return { fill: theme.DELETE, stroke: theme.DELETE, text: '#FFFFFF' };
      default:
        return { fill: theme.DEFAULT, stroke: theme.DEFAULT, text: theme.TEXT };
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
      color: theme.EDGE,
      anchorY
    };
  }

  const HeapSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const { HEAP_GEOM, HeapUtils } = heap;
      const { snapA, snapB, t, rawMorphProgress, playbackState, theme, viewOpts, hoveredRecordId } = ctx;

      const guides = [];
      const backConnectors = [];
      const records = [];
      const connectors = [];
      const overlays = [];

      if (!snapA) {
        return { guides, backConnectors, records, pointers: [], connectors, overlays };
      }

      const isMorphing = Boolean(snapB);
      const refA = snapA;
      const refB = snapB || snapA;
      const effT = isMorphing ? t : 1;
      const refSnap = effT > 0.5 ? refB : refA;

      const renderNodes = interpolateHeapNodes(theme, refA, refB, effT);
      if (renderNodes.length === 0 && (refA.state?.length || 0) === 0 && (refB.state?.length || 0) === 0) {
        return { guides, backConnectors, records, pointers: [], connectors, overlays };
      }

      const r = HEAP_GEOM.radius;
      let maxDepth = 0;
      for (const n of renderNodes) {
        if (n.depth > maxDepth) maxDepth = n.depth;
      }
      for (let d = 0; d <= maxDepth; d++) {
        guides.push({ y: HEAP_GEOM.topY + d * HEAP_GEOM.levelH, label: `L${d}` });
      }

      const refHeap = refSnap.state || [];
      const nodeMap = new Map(renderNodes.map(n => [n.id, n]));
      const activeEdges = refSnap.meta?.activeEdges || [];
      const activeEdgeSet = new Set(activeEdges.map(([p, c]) => `${p}->${c}`));

      const edgeSegment = (parentNode, childNode) => {
        const dx = childNode.x - parentNode.x;
        const dy = childNode.y - parentNode.y;
        const len = Math.hypot(dx, dy);
        const rStart = r * parentNode.scale;
        const rEnd = r * childNode.scale;
        if (len <= rStart + rEnd) return null;
        const ux = dx / len;
        const uy = dy / len;
        return {
          x1: parentNode.x + ux * rStart,
          y1: parentNode.y + uy * rStart,
          x2: childNode.x - ux * rEnd,
          y2: childNode.y - uy * rEnd
        };
      };

      // Standard Tree Edges
      for (let index = 1; index < refHeap.length; index++) {
        const item = refHeap[index];
        const pIdx = HeapUtils.parentIdx(index);
        if (activeEdgeSet.has(`${pIdx}->${index}`)) continue;

        const parentItem = refHeap[pIdx];
        const childNode = nodeMap.get(item.id);
        const parentNode = parentItem ? nodeMap.get(parentItem.id) : null;
        if (!childNode || !parentNode) continue;

        const seg = edgeSegment(parentNode, childNode);
        if (!seg) continue;

        backConnectors.push({
          id: `hedge:${parentItem.id}->${item.id}`,
          route: 'line',
          x1: seg.x1,
          y1: seg.y1,
          x2: seg.x2,
          y2: seg.y2,
          color: theme.EDGE,
          lineWidth: 2.5,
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

        const seg = edgeSegment(parentNode, childNode);
        if (!seg) continue;

        backConnectors.push({
          id: `hedge-act:${pItem.id}->${cItem.id}`,
          route: 'line',
          x1: seg.x1,
          y1: seg.y1,
          x2: seg.x2,
          y2: seg.y2,
          color: theme.PATH_EDGE,
          lineWidth: 4.5,
          roundCap: true,
          alpha: Math.min(parentNode.alpha, childNode.alpha)
        });
      }

      // Null Links
      if (viewOpts.showNulls) {
        const spread = 8;
        const drop = 15;
        for (let index = 0; index < refHeap.length; index++) {
          const item = refHeap[index];
          const n = nodeMap.get(item.id);
          if (!n) continue;

          if (HeapUtils.leftIdx(index) >= refHeap.length) {
            backConnectors.push({
              id: `hnull-L:${item.id}`,
              route: 'nullTick',
              x1: n.x - r * 0.5,
              y1: n.y + r * 0.8,
              x2: n.x - (r + spread),
              y2: n.y + r + drop,
              color: theme.NULL_LINK,
              lineWidth: 2.5,
              perpSize: 6,
              alpha: n.alpha
            });
          }
          if (HeapUtils.rightIdx(index) >= refHeap.length) {
            backConnectors.push({
              id: `hnull-R:${item.id}`,
              route: 'nullTick',
              x1: n.x + r * 0.5,
              y1: n.y + r * 0.8,
              x2: n.x + (r + spread),
              y2: n.y + r + drop,
              color: theme.NULL_LINK,
              lineWidth: 2.5,
              perpSize: 6,
              alpha: n.alpha
            });
          }
        }
      }

      // Tree Circle Nodes
      for (const n of renderNodes) {
        const str = String(n.value);
        const fontSize = str.length <= 2 ? 21 : str.length === 3 ? 17 : str.length === 4 ? 14 : 11;
        const treeRecId = `heap-tree:${n.id}`;
        const arrRecId = `heap-arr:${n.id}`;
        const isHovered = hoveredRecordId === treeRecId || hoveredRecordId === arrRecId;

        records.push({
          id: treeRecId,
          entityId: n.id,
          payload: { id: n.id, value: n.value, index: n.index },
          interactive: n.alpha > 0.05 && n.scale > 0.2,
          shape: 'circle',
          x: n.x,
          y: n.y,
          r,
          scale: n.scale,
          alpha: n.alpha,
          fill: n.fill,
          stroke: n.stroke,
          lineWidth: isHovered ? 2.8 : 2.2,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          text: str,
          textColor: n.text,
          font: `700 ${fontSize}px "Plus Jakarta Sans", "Segoe UI", sans-serif`,
          badges: viewOpts.showIndices
            ? [
                {
                  x: r * 0.72,
                  y: -r * 0.72,
                  r: 10,
                  fill: theme.BADGE_BG,
                  stroke: isHovered ? theme.RING_FOCUS : theme.EDGE,
                  lineWidth: 1.2,
                  text: String(n.index),
                  textColor: theme.EDGE,
                  font: '700 10px "IBM Plex Mono", monospace'
                }
              ]
            : [],
          hitBoxes: [{ shape: 'circle', offsetX: 0, offsetY: 0, r }],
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
        const padR = r + 5;
        arrowSpec.arrows.forEach((arr, idx) => {
          const fromItem = arrowHeap[arr.from];
          const toItem = arrowHeap[arr.to];
          if (!fromItem || !toItem) return;
          const posA = arrowLayout.get(fromItem.id);
          const posB = arrowLayout.get(toItem.id);
          if (!posA || !posB) return;

          const angle = Math.atan2(posB.y - posA.y, posB.x - posA.x);
          connectors.push({
            id: `harrow:${idx}:${arr.from}->${arr.to}`,
            route: 'straight',
            x1: posA.x + padR * Math.cos(angle),
            y1: posA.y + padR * Math.sin(angle),
            x2: posB.x - (padR + 1) * Math.cos(angle),
            y2: posB.y - (padR + 1) * Math.sin(angle),
            color: theme.ARROW,
            lineWidth: 3,
            head: 13,
            alpha: arrowSpec.alpha
          });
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
        const curLen = lenA + (lenB - lenA) * effT;
        const startX = -(curLen * boxSize) / 2;

        // Floating index labels anchored above array slots
        const maxLabelCount = Math.max(lenA, lenB);
        const labelCells = [];
        for (let i = 0; i < maxLabelCount; i++) {
          let labelAlpha = 1;
          if (i >= lenA) labelAlpha = effT;
          else if (i >= lenB) labelAlpha = 1 - effT;
          if (labelAlpha <= 0.02) continue;

          labelCells.push({
            offsetX: i * boxSize,
            w: boxSize,
            h: boxSize,
            fill: 'transparent',
            topLabel: {
              text: String(i),
              color: theme.HEAP_INDEX_TEXT,
              font: '700 12px "IBM Plex Mono", monospace',
              offsetY: 11,
              alpha: labelAlpha
            }
          });
        }
        if (labelCells.length > 0) {
          records.push({
            id: 'heap-arr-labels',
            interactive: false,
            shape: 'cells',
            x: startX,
            y: treeBottom,
            w: maxLabelCount * boxSize,
            h: boxSize,
            alpha: 1,
            cells: labelCells
          });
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

          const bx = startX + curIdx * boxSize;
          const by = treeBottom;
          const cx = bx + boxSize / 2;
          const cy = by + boxSize / 2;

          const vis = forceDelete
            ? { colorKey: 'DELETE', ...getStyleForColorKey(theme, 'DELETE') }
            : resolveCellVisual(theme, visualIdx, visRefSnap);

          const arrRecId = `heap-arr:${id}`;
          const treeRecId = `heap-tree:${id}`;
          const isHovered = hoveredRecordId === arrRecId || hoveredRecordId === treeRecId;
          const str = String(val);
          const fontSize = str.length <= 2 ? 19 : str.length === 3 ? 16 : str.length === 4 ? 13 : 10;

          records.push({
            id: arrRecId,
            entityId: id,
            payload: { id, value: val, index: visualIdx },
            interactive: !forceDelete || effT < 0.5,
            shape: 'cells',
            x: cx - (boxSize / 2) * scale,
            y: cy - (boxSize / 2) * scale,
            w: boxSize,
            h: boxSize,
            scale,
            alpha: opacity,
            cells: [
              {
                offsetX: 1,
                w: boxSize - 2,
                h: boxSize,
                fill: vis.fill,
                stroke: isHovered ? theme.RING_FOCUS : vis.stroke,
                lineWidth: isHovered ? 3.2 : 0,
                radius: 6,
                text: str,
                textColor: vis.text,
                font: `700 ${fontSize}px "Plus Jakarta Sans", "Segoe UI", sans-serif`
              }
            ],
            hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: boxSize, h: boxSize }],
            tooltip: makeTooltip(visualIdx, refHeap.length, by - 16, theme)
          });
        });
      }

      return {
        guides,
        backConnectors,
        records,
        pointers: [],
        connectors,
        overlays,
        bounds: refSnap.resolved.bounds
      };
    }
  };

  heap.HeapSceneCompiler = HeapSceneCompiler;
})(globalThis);
