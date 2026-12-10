(function (root) {
  const core = root.AlgoStruct.core;
  const domain = root.AlgoStruct.domains.linkedlist;
  const { V, UNINITIALIZED, getSceneBounds, hasMark, refColor, interpolateScene } = core.linkedJava;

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
      const s = metaA && metaB ? interpolateScene(metaA, metaB, t, 'list') : metaA ?? null;
      if (!s) return null;

      const nodeMap = new Map((s.nodes || []).map(n => [n.id, n]));
      const fNode = s.firstId != null ? nodeMap.get(s.firstId) : null;
      const lNode = s.lastId != null ? nodeMap.get(s.lastId) : null;

      let lastPoints = null;
      if (lNode || s.lastTipX != null) {
        const lsx = V.structX + S.cellCenter;
        const lsy = V.structY + S.struct.rowStep + S.cellCenter;
        const tx = s.lastTipX ?? lNode.x;
        const ty = s.lastTipY ?? lNode.y + S.cell * 0.75;
        const straight =
          ((s.nodes && s.nodes.length === 1) || s.straightLastArrow) && !s.keepCurvedLastArrow;
        const mx = s.lastMidX ?? (straight ? (lsx + tx) / 2 : tx - 24);
        const my = s.lastMidY ?? (straight ? (lsy + ty) / 2 : lsy);
        lastPoints = [
          { x: lsx, y: lsy },
          { x: mx, y: my },
          { x: tx, y: ty }
        ];
      }

      const structFields = [
        {
          key: 'first',
          label: 'first',
          kind: 'ptr',
          externalDot: true,
          isRed: hasMark(s.redStruct, 'first'),
          isGreen: hasMark(s.greenStruct, 'first'),
          target:
            fNode || s.firstTipX != null
              ? { x: s.firstTipX ?? fNode.x, y: s.firstTipY ?? fNode.y + S.cellCenter }
              : null,
          detourAmount: s.firstDetourAmount ?? (s.detourFirst ? 1 : 0),
          detourMode: 'polyline',
          flash: hasMark(s.flashStruct, 'first'),
          flashId: 'flash:first'
        },
        {
          key: 'last',
          label: 'last',
          kind: 'ptr',
          externalDot: true,
          isRed: hasMark(s.redStruct, 'last'),
          isGreen: hasMark(s.greenStruct, 'last'),
          points: lastPoints,
          flash: hasMark(s.flashStruct, 'last'),
          flashId: 'flash:last'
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
      ];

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
            label: 'list',
            offsetX: S.struct.headerOffsetX,
            offsetY: S.struct.headerOffsetY,
            targetOffsetX: 0,
            targetOffsetY: S.struct.headerTargetOffsetY
          },
          fields: structFields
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
          tooltip: {
            text: `index ${n.index} | element -> ${n.e} | next -> ${targetNode ? targetNode.e : 'null'}`,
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
          cross: Boolean(s.crossIterator),
          crossCurrent: false
        });
      }

      const resolveDrawOrder = canvas => {
        const maps = {
          record: canvas.getMap('record'),
          pointer: canvas.getMap('pointer'),
          connector: canvas.getMap('connector'),
          dot: canvas.getMap('dot')
        };
        const drawOrder = [];
        const add = (kind, id) => {
          const value = maps[kind].get(id);
          if (value) drawOrder.push({ kind, value });
        };
        const drawPointer = id => {
          add('pointer', id);
          add('connector', `${id}:arrow`);
        };
        const drawNode = n => {
          add('record', `node:${n.id}`);
          add('connector', `node:${n.id}:elemArrow`);
          add('dot', `dot:node:${n.id}:element`);
          add('dot', `dot:node:${n.id}:next`);
        };
        if (s.pnode && !s.pnodeOverArrow) drawPointer('ptr:newNode');
        for (const p of s.ptrs || []) drawPointer(`ptr:${p.label}`);
        if (s.iterator) {
          add('pointer', 'ptr:iterator:obj');
          add('connector', 'ptr:iterator:boxarrow');
          add('pointer', 'ptr:iterator:cur');
          add('connector', 'ptr:iterator:arrow');
        }
        add('record', 'struct:header');
        add('dot', 'dot:struct:header');
        add('connector', 'struct:header:arrow');
        for (const f of structFields) {
          add('record', `struct:${f.key}`);
          add('dot', `dot:struct:${f.key}`);
        }
        const under = orderedNodes.filter(n => !overSet.has(n.id));
        const over = orderedNodes.filter(n => overSet.has(n.id));
        for (const n of under) drawNode(n);
        add('connector', 'struct:first:arrow');
        add('connector', 'struct:last:arrow');
        for (const n of under) add('connector', `node:${n.id}:next`);
        if (s.pnode && s.pnodeOverArrow) drawPointer('ptr:newNode');
        for (const n of over) {
          drawNode(n);
          add('connector', `node:${n.id}:next`);
        }
        return drawOrder;
      };

      return {
        structs,
        linkedNodes,
        variables,
        iterators,
        resolveDrawOrder,
        bounds: getSceneBounds(s)
      };
    }
  });
})(globalThis);
