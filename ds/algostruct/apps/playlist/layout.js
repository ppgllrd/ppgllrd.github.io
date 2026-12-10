(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const playlist = (domains.playlist = domains.playlist || {});

  const PLAYLIST_GEOM = (() => {
    const S = core.VISUAL_STANDARD;
    return Object.freeze({
      cell: S.cell,
      nodeW: S.doublyNodeW,
      gap: S.doublyStep - S.doublyNodeW,
      step: S.doublyStep,
      x: 390,
      y: 245,
      auxY: 135,
      tempY: 110,
      structX: 205,
      structY: 245,
      ptrW: S.cell
    });
  })();

  const DoublyLinkedListLayout = {
    cameraPolicy: {
      profile: 'horizontalFlow',
      fitGlobalOnStart: false,
      verticalAlign: 'auto',
      padX: null,
      padXRatio: 0.1,
      maxPadX: 96,
      padY: 84,
      safePadX: 0,
      minScale: 0.12,
      maxScale: 1.15
    },

    resolve(snapshot, _viewOpts, prevResolved = null) {
      const UNINITIALIZED = core.UNINITIALIZED;
      const meta = snapshot.meta;
      const prevNodeMap = new Map((prevResolved?.nodes || []).map(n => [n.id, n]));
      const prevPtrMap = new Map((prevResolved?.ptrs || []).map(p => [p.label, p]));

      const resolvedNodes = (meta.nodes || []).map((n, idx) => {
        const slot = n.slot !== undefined ? n.slot : idx;
        const x = n.x !== undefined ? n.x : PLAYLIST_GEOM.x + slot * PLAYLIST_GEOM.step;
        const y = n.y !== undefined ? n.y : n.floating ? PLAYLIST_GEOM.tempY : PLAYLIST_GEOM.y;
        return { ...n, slot, x, y };
      });

      const nodeMap = new Map(resolvedNodes.map(n => [n.id, n]));

      const delNode = meta.deletingNodeId != null ? nodeMap.get(meta.deletingNodeId) : null;
      for (const n of resolvedNodes) {
        const nextNode = delNode && typeof n.next === 'number' ? nodeMap.get(n.next) : null;
        const prevNode = delNode && typeof n.prev === 'number' ? nodeMap.get(n.prev) : null;
        n.bypassNext = Boolean(delNode && nextNode && n.x < delNode.x && delNode.x < nextNode.x);
        n.bypassNextAbove = n.bypassNext;
        n.bypassPrev = Boolean(delNode && prevNode && prevNode.x < delNode.x && delNode.x < n.x);
        n.bypassPrevBelow = n.bypassPrev;
      }

      const ghost = { ...(prevResolved?.ghost || {}) };
      for (const gid of meta.ghostIds || []) {
        if (!ghost[gid]) {
          const ref = nodeMap.get(gid) || prevNodeMap.get(gid);
          if (ref) ghost[gid] = { x: ref.x, y: ref.y };
        }
      }

      let firstAnchor;
      if (meta.firstAnchorId != null) {
        const ref =
          nodeMap.get(meta.firstAnchorId) ||
          prevNodeMap.get(meta.firstAnchorId) ||
          ghost[meta.firstAnchorId] ||
          prevResolved?.firstAnchor;
        if (ref) firstAnchor = { x: ref.x, y: ref.y };
      }

      let playingAnchor;
      if (meta.playingAnchorId != null) {
        const ref =
          nodeMap.get(meta.playingAnchorId) ||
          prevNodeMap.get(meta.playingAnchorId) ||
          ghost[meta.playingAnchorId] ||
          prevResolved?.playingAnchor;
        if (ref) playingAnchor = { x: ref.x, y: ref.y };
      }

      const resolvedPtrMap = new Map();
      const lastNode = resolvedNodes.filter(n => !n.floating).at(-1);
      const trailingLabels = new Set(['p_previous', 'p_toDelete', 'p_before']);
      const endNullLabels = new Set(['p_current', 'p_target', 'p_after']);

      const resolveOnePtr = p => {
        if (resolvedPtrMap.has(p.label)) return resolvedPtrMap.get(p.label);
        if (p.x !== undefined && p.y !== undefined) {
          const fixed = { ...p, x: p.x, y: p.y };
          resolvedPtrMap.set(p.label, fixed);
          return fixed;
        }

        const anchor = p.anchor || { kind: 'align' };
        const isUninit = p.target === UNINITIALIZED;
        const targetId = typeof p.target === 'number' ? p.target : null;
        const targetNode = !isUninit && targetId !== null ? nodeMap.get(targetId) : null;
        const ghostNode = !isUninit && targetId !== null ? ghost[targetId] : null;
        let x = PLAYLIST_GEOM.x - 48;
        let y = PLAYLIST_GEOM.auxY;

        if (anchor.kind === 'keep') {
          const prev = prevPtrMap.get(p.label);
          if (prev) {
            x = prev.x;
            y = prev.y;
          }
        } else if (anchor.kind === 'initialRight') {
          x = PLAYLIST_GEOM.x - 48;
          y = PLAYLIST_GEOM.auxY;
        } else if (anchor.kind === 'initialLeft') {
          x = PLAYLIST_GEOM.x - 185;
          y = PLAYLIST_GEOM.auxY;
        } else if (anchor.kind === 'initialOffset') {
          x = PLAYLIST_GEOM.x + (anchor.dx || 0);
          y = PLAYLIST_GEOM.auxY;
        } else if (anchor.kind === 'nodeTopLeft') {
          const owner = anchor.nodeId != null ? nodeMap.get(anchor.nodeId) : undefined;
          x = (owner ? owner.x : PLAYLIST_GEOM.x) - 82;
          y = PLAYLIST_GEOM.tempY - 72;
        } else if (anchor.kind === 'offsetFrom') {
          const refSpec = (meta.ptrs || []).find(q => q.label === anchor.ptr);
          const refPtr =
            (anchor.ptr ? resolvedPtrMap.get(anchor.ptr) : undefined) ||
            (refSpec ? resolveOnePtr(refSpec) : anchor.ptr ? prevPtrMap.get(anchor.ptr) : undefined);
          x = (refPtr ? refPtr.x : PLAYLIST_GEOM.x - 48) + (anchor.dx || 0);
          y = PLAYLIST_GEOM.auxY;
        } else if (anchor.kind === 'afterNode') {
          const owner =
            anchor.nodeId != null ? nodeMap.get(anchor.nodeId) || prevNodeMap.get(anchor.nodeId) : undefined;
          x = (owner ? owner.x + PLAYLIST_GEOM.nodeW : PLAYLIST_GEOM.x) + (anchor.dx || 0);
          y = PLAYLIST_GEOM.auxY;
        } else if (anchor.kind === 'afterLastOrGhost') {
          const fallback =
            anchor.fallbackNodeId != null
              ? prevNodeMap.get(anchor.fallbackNodeId) || ghost[anchor.fallbackNodeId]
              : undefined;
          const baseX = lastNode ? lastNode.x : fallback ? fallback.x : PLAYLIST_GEOM.x;
          x = baseX + (anchor.dx || 0);
          y = PLAYLIST_GEOM.auxY;
        } else {
          if (targetNode || ghostNode) {
            x = (targetNode || ghostNode).x - 48;
          } else if (!isUninit && endNullLabels.has(p.label) && lastNode) {
            x = lastNode.x + PLAYLIST_GEOM.nodeW - PLAYLIST_GEOM.cell / 2 - PLAYLIST_GEOM.ptrW / 2;
          } else {
            x = trailingLabels.has(p.label) ? PLAYLIST_GEOM.x - 155 : PLAYLIST_GEOM.x - 48;
          }
          y = PLAYLIST_GEOM.auxY;
        }

        const out = { ...p, x, y };
        resolvedPtrMap.set(p.label, out);
        return out;
      };

      const resolvedPtrs = (meta.ptrs || []).map(resolveOnePtr);

      let swapMove;
      if (meta.swapMove) {
        const leftNode = nodeMap.get(meta.swapMove.ids[0]);
        const rightNode = nodeMap.get(meta.swapMove.ids[1]);
        if (leftNode && rightNode) {
          swapMove = {
            ...meta.swapMove,
            x1: leftNode.x + PLAYLIST_GEOM.nodeW / 2,
            x2: rightNode.x + PLAYLIST_GEOM.nodeW / 2,
            y: leftNode.y + PLAYLIST_GEOM.cell / 2
          };
        }
      }

      let minX = -90;
      let maxX = 820;
      let minY = 35;
      let maxY = 470;
      for (const n of resolvedNodes) {
        minX = Math.min(minX, n.x - 140);
        maxX = Math.max(maxX, n.x + PLAYLIST_GEOM.nodeW + 140);
        minY = Math.min(minY, n.y - 100);
        maxY = Math.max(maxY, n.y + PLAYLIST_GEOM.cell + 140);
      }
      for (const p of resolvedPtrs) {
        minX = Math.min(minX, p.x - 80);
        maxX = Math.max(maxX, p.x + PLAYLIST_GEOM.ptrW + 100);
        minY = Math.min(minY, p.y - 50);
      }

      return {
        nodes: resolvedNodes,
        ptrs: resolvedPtrs,
        ghost,
        firstAnchor,
        playingAnchor,
        swapMove,
        bounds: { minX, maxX, minY, maxY, hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved.bounds;
    }
  };

  playlist.PLAYLIST_GEOM = PLAYLIST_GEOM;
  playlist.DoublyLinkedListLayout = DoublyLinkedListLayout;
})(globalThis);
