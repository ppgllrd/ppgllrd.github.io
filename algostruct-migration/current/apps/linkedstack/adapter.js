(function (root) {
  const core = root.AlgoStruct.core;
  const domain = root.AlgoStruct.domains.linkedstack;
  const { V, UNINITIALIZED, getSceneBounds, hasMark, refColor, interpolateScene } = core.linkedJava;

  function roles(scene) {
    const nodes = new Map((scene.nodes || []).map(n => [n.id, n]));
    const seen = new Set();
    let id = scene.topId;
    let bottom = null;
    while (id != null && !seen.has(id)) {
      seen.add(id);
      const node = nodes.get(id);
      if (!node) break;
      bottom = id;
      id = node.next === UNINITIALIZED ? null : node.next;
    }
    return { top: scene.topId, bottom };
  }

  function role(scene, node) {
    const { top, bottom } = roles(scene);
    if (node.id === top && node.id === bottom) return 'top-bottom';
    if (node.id === top) return 'top';
    if (node.id === bottom) return 'bottom';
    return null;
  }

  domain.sceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return getSceneBounds(null);
    },

    buildScene(ctx, semantic) {
      const S = semantic.STANDARD;
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      const metaA = snapA?.resolved;
      const metaB = snapB?.resolved;
      const s = metaA && metaB ? interpolateScene(metaA, metaB, t, 'stack') : metaA ?? null;
      if (!s) return null;

      const nodeMap = new Map((s.nodes || []).map(n => [n.id, n]));
      const topNode = s.topId != null ? nodeMap.get(s.topId) : null;

      const structs = [
        {
          prefix: 'struct',
          x: V.structX,
          y: V.structY,
          header: {
            id: 'struct:header',
            arrowId: 'struct:header:arrow',
            dotId: 'dot:struct:header',
            renderAs: 'record',
            externalDot: true,
            label: 'stack',
            offsetX: S.struct.headerOffsetX,
            offsetY: S.struct.headerOffsetY,
            targetOffsetX: 0,
            targetOffsetY: S.struct.headerTargetOffsetY
          },
          fields: [
            {
              key: 'top',
              label: 'top',
              kind: 'ptr',
              externalDot: true,
              isRed: hasMark(s.redStruct, 'top'),
              isGreen: hasMark(s.greenStruct, 'top'),
              target:
                topNode || s.topTipX != null
                  ? { x: s.topTipX ?? topNode.x, y: s.topTipY ?? topNode.y + S.cellCenter }
                  : null,
              detourAmount: s.topDetourAmount ?? (s.detourTop ? 1 : 0),
              detourMode: 'polyline',
              flash: hasMark(s.flashStruct, 'top'),
              flashId: 'flash:top'
            },
            {
              key: 'size',
              label: 'size',
              kind: 'val',
              value: s.size ?? 0,
              valueType: 'int',
              baseFontSize: 30,
              fontMode: 'ratio',
              flash: hasMark(s.flashStruct, 'size'),
              flashId: 'flash:size'
            }
          ]
        }
      ];

      const overSet = new Set(s.overArrowNodeIds || []);
      const orderedNodes = [
        ...(s.nodes || []).filter(n => !overSet.has(n.id)),
        ...(s.nodes || []).filter(n => overSet.has(n.id))
      ];

      const linkedNodes = orderedNodes.map(n => {
        const targetNode = n.next != null && n.next !== UNINITIALIZED ? nodeMap.get(n.next) : null;
        const nextTipX = n.nextTipX ?? targetNode?.x;
        const nextTipY = n.nextTipY ?? (targetNode ? targetNode.y + S.cellCenter : undefined);
        const lbl = role(s, n);
        const next = nodeMap.get(n.next);
        return {
          variant: 'object',
          node: n,
          hoveredRecordId,
          isWriteElem: hasMark(s.writeElement, n.id),
          elemColor: refColor(theme, hasMark(s.redElement, n.id), hasMark(s.greenElement, n.id)),
          nextColor: refColor(theme, hasMark(s.redNext, n.id), hasMark(s.greenNext, n.id)),
          nextUninitialized: n.next === UNINITIALIZED,
          nextTipX: n.next !== UNINITIALIZED ? nextTipX : undefined,
          nextTipY: n.next !== UNINITIALIZED ? nextTipY : undefined,
          detourAmount: n.detourAmount ?? (n.detourNext ? 1 : 0),
          detourMode: 'polyline',
          bottomLabel: lbl,
          tooltip: {
            text: `${lbl === 'top-bottom' ? 'top & bottom' : lbl || 'stack node'} | element -> ${n.e} | next -> ${next ? next.e : 'null'}`,
            color: theme.PTR_BLUE,
            anchorY: n.y + S.elemOffsetY - 14
          },
          flashNew: hasMark(s.flashNew, n.id),
          flashNext: hasMark(s.flashNext, n.id),
          flashElement: hasMark(s.flashElement, n.id),
          cross: hasMark(s.crossNodes, n.id)
        };
      });

      const variables = [];
      for (const p of s.ptrs || []) {
        const initialized = p.target !== UNINITIALIZED;
        const targetNode = p.target != null && initialized ? nodeMap.get(p.target) : null;
        const tx = p.tipX ?? targetNode?.x;
        const ty = p.tipY ?? targetNode?.y;
        variables.push({
          id: `ptr:${p.label}`,
          arrowId: `ptr:${p.label}:arrow`,
          label: p.label,
          labelPosition: 'top',
          x: p.x,
          y: p.y,
          state: initialized ? 'active' : 'uninitialized',
          isRed: hasMark(s.redPtrs, p.label),
          isGreen: hasMark(s.greenPtrs, p.label),
          target: initialized && tx != null && ty != null ? { x: tx, y: ty } : null,
          alpha: p.alpha ?? 1,
          flash: hasMark(s.flashPtrs, p.label),
          flashId: `flash:ptr:${p.label}`,
          cross: hasMark(s.crossPtrs, p.label),
          crossId: `cross:ptr:${p.label}`
        });
      }

      if (s.pnode) {
        const p = s.pnode;
        const targetNode = p.target != null ? nodeMap.get(p.target) : null;
        const tx = p.tipX ?? targetNode?.x;
        const ty = p.tipY ?? (targetNode ? targetNode.y + S.cellCenter : null);
        variables.push({
          id: 'ptr:newNode',
          arrowId: 'ptr:newNode:arrow',
          label: p.label || 'newNode',
          labelPosition: 'left',
          x: p.x,
          y: p.y,
          isRed: s.redPNode,
          isGreen: s.greenPNode,
          target: tx != null && ty != null ? { x: tx, y: ty } : null,
          alpha: p.alpha ?? 1,
          flash: Boolean(s.flashPNode),
          flashId: 'flash:pnode',
          cross: Boolean(s.flashPNodeCross),
          crossId: 'cross:pnode'
        });
      }

      const iterators = [];
      if (s.iterator) {
        const it = s.iterator;
        const initialized = it.target !== UNINITIALIZED;
        const targetNode = it.target != null && initialized ? nodeMap.get(it.target) : null;
        const tx = it.tipX ?? targetNode?.x;
        const ty = it.tipY ?? targetNode?.y;
        iterators.push({
          mode: 'node',
          iterator: it,
          uninitialized: !initialized,
          isRed: s.redIterator,
          isGreen: s.greenIterator,
          target: initialized && tx != null && ty != null ? { x: tx, y: ty } : null,
          alpha: it.alpha ?? 1,
          flash: Boolean(s.flashIterator),
          cross: Boolean(s.crossIterator)
        });
      }

      return {
        structs,
        linkedNodes,
        variables,
        iterators,
        bounds: getSceneBounds(s)
      };
    }
  });
})(globalThis);
