(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const S = core.VISUAL_STANDARD;

  /**
   * Linked-list layout and scene utilities shared by Java-style list visualizations.
   * Scene shapes include nodes, pointers, package-node indicators, iterators, and optional
   * first/last-pointer detour coordinates.
   */
  const V = Object.freeze({
    cell: S.cell,
    nodeW: S.nodeW,
    gap: S.linkedGap,
    step: S.singlyStep,
    originX: 360,
    originY: 250,
    upY: 90,
    downY: 410,
    elemOffsetY: S.elemOffsetY,
    structX: 205,
    structY: 250,
    ptrW: S.cell,
    ptrH: S.cell,
    detourOffset: S.stroke.detourOffset,
    auxYOffset: 190
  });

  const UNINITIALIZED = '__UNINITIALIZED__';

  function clonePtrs(ptrs) {
    return (ptrs || []).map(p => ({ ...p }));
  }

  function cloneNodes(nodes) {
    return (nodes || []).map(n => ({ ...n }));
  }

  function cloneIter(it) {
    return it ? { ...it } : null;
  }

  function clonePNode(pn) {
    return pn ? { ...pn } : null;
  }

  function cloneStructExtra(s) {
    return {
      nodes: cloneNodes(s.nodes),
      size: s.size ?? 0,
      firstId: s.firstId !== undefined ? s.firstId : null,
      lastId: s.lastId !== undefined ? s.lastId : null,
      topId: s.topId !== undefined ? s.topId : null,
      pnode: clonePNode(s.pnode),
      ptrs: clonePtrs(s.ptrs),
      iterator: cloneIter(s.iterator),
      overArrowNodeIds: [...(s.overArrowNodeIds || [])],
      pnodeOverArrow: Boolean(s.pnodeOverArrow),
      redStruct: [...(s.redStruct || [])],
      greenStruct: [...(s.greenStruct || [])],
      flashStruct: [...(s.flashStruct || [])],
      redPtrs: [...(s.redPtrs || [])],
      greenPtrs: [...(s.greenPtrs || [])],
      flashPtrs: [...(s.flashPtrs || [])],
      crossPtrs: [...(s.crossPtrs || [])],
      redPNode: Boolean(s.redPNode),
      greenPNode: Boolean(s.greenPNode),
      flashPNode: Boolean(s.flashPNode),
      flashPNodeCross: Boolean(s.flashPNodeCross),
      redIterator: Boolean(s.redIterator),
      greenIterator: Boolean(s.greenIterator),
      flashIterator: Boolean(s.flashIterator),
      crossIterator: Boolean(s.crossIterator),
      redNext: [...(s.redNext || [])],
      greenNext: [...(s.greenNext || [])],
      flashNext: s.flashNext ?? null,
      redElement: [...(s.redElement || [])],
      greenElement: [...(s.greenElement || [])],
      writeElement: [...(s.writeElement || [])],
      flashElement: [...(s.flashElement || [])],
      flashNew: [...(s.flashNew || [])],
      crossNodes: [...(s.crossNodes || [])],
      detourFirst: Boolean(s.detourFirst),
      firstDetourAmount: s.firstDetourAmount ?? (s.detourFirst ? 1 : 0),
      detourTop: Boolean(s.detourTop),
      topDetourAmount: s.topDetourAmount ?? (s.detourTop ? 1 : 0),
      straightLastArrow: Boolean(s.straightLastArrow),
      keepCurvedLastArrow: Boolean(s.keepCurvedLastArrow),
      statsState: s.statsState ?? null
    };
  }

  /**
   * Records Java-style linked-list snapshots and normalizes pointer/node metadata.
   * Supports list, queue, and stack recorder modes.
   * @extends core.TraceRecorder
   */
  class LinkedJavaRecorder extends core.TraceRecorder {
    constructor(mode = 'list') {
      super(null, {}, '', 0, { empty: true });
      this.mode = mode; // 'list' | 'queue' | 'stack'
    }

    buildSnap(text, nodes, extra = {}) {
      return {
        state: {
          nodes: cloneNodes(nodes),
          size: extra.size ?? 0,
          firstId: extra.firstId !== undefined ? extra.firstId : null,
          lastId: extra.lastId !== undefined ? extra.lastId : null,
          topId: extra.topId !== undefined ? extra.topId : null,
          pnode: clonePNode(extra.pnode),
          ptrs: clonePtrs(extra.ptrs),
          iterator: cloneIter(extra.iterator),
          overArrowNodeIds: [...(extra.overArrowNodeIds || [])],
          pnodeOverArrow: Boolean(extra.pnodeOverArrow),
          redStruct: [...(extra.redStruct || [])],
          greenStruct: [...(extra.greenStruct || [])],
          flashStruct: [...(extra.flashStruct || [])],
          redPtrs: [...(extra.redPtrs || [])],
          greenPtrs: [...(extra.greenPtrs || [])],
          flashPtrs: [...(extra.flashPtrs || [])],
          crossPtrs: [...(extra.crossPtrs || [])],
          redPNode: Boolean(extra.redPNode),
          greenPNode: Boolean(extra.greenPNode),
          flashPNode: Boolean(extra.flashPNode),
          flashPNodeCross: Boolean(extra.flashPNodeCross),
          redIterator: Boolean(extra.redIterator),
          greenIterator: Boolean(extra.greenIterator),
          flashIterator: Boolean(extra.flashIterator),
          crossIterator: Boolean(extra.crossIterator),
          redNext: [...(extra.redNext || [])],
          greenNext: [...(extra.greenNext || [])],
          flashNext: extra.flashNext ?? null,
          redElement: [...(extra.redElement || [])],
          greenElement: [...(extra.greenElement || [])],
          writeElement: [...(extra.writeElement || [])],
          flashElement: [...(extra.flashElement || [])],
          flashNew: [...(extra.flashNew || [])],
          crossNodes: [...(extra.crossNodes || [])],
          detourFirst: Boolean(extra.detourFirst),
          firstDetourAmount: extra.firstDetourAmount ?? (extra.detourFirst ? 1 : 0),
          detourTop: Boolean(extra.detourTop),
          topDetourAmount: extra.topDetourAmount ?? (extra.detourTop ? 1 : 0),
          straightLastArrow: Boolean(extra.straightLastArrow),
          keepCurvedLastArrow: Boolean(extra.keepCurvedLastArrow),
          statsState: extra.statsState ?? null
        },
        text,
        visualOnly:
          extra.visualOnly !== undefined
            ? extra.visualOnly
            : String(text || '').startsWith('Visualization only:'),
        keepStatus: Boolean(extra.keepStatus),
        pause: extra.pause !== undefined ? extra.pause : false,
        meta: {
          statsState: extra.statsState ?? null
        }
      };
    }

    emit(text, nodes, extra = {}) {
      this.snapshots.push(this.buildSnap(text, nodes, extra));
    }

    cloneSnap(snap) {
      return {
        state: cloneStructExtra(snap.state),
        text: snap.text,
        visualOnly: snap.visualOnly,
        keepStatus: snap.keepStatus,
        pause: snap.pause,
        meta: { statsState: snap.state.statsState }
      };
    }

    clearHighlights(snap) {
      const s = this.cloneSnap(snap);
      const st = s.state;
      st.redStruct = [];
      st.greenStruct = [];
      st.flashStruct = [];
      st.redPtrs = [];
      st.greenPtrs = [];
      st.flashPtrs = [];
      st.crossPtrs = [];
      st.redPNode = false;
      st.greenPNode = false;
      st.flashPNode = false;
      st.flashPNodeCross = false;
      st.redIterator = false;
      st.greenIterator = false;
      st.flashIterator = false;
      st.crossIterator = false;
      st.redNext = [];
      st.greenNext = [];
      st.flashNext = null;
      st.redElement = [];
      st.greenElement = [];
      st.writeElement = [];
      st.flashElement = [];
      st.flashNew = [];
      st.crossNodes = [];
      return s;
    }

    applyColor(snap, refOrRefs, color) {
      if (!refOrRefs) return snap;
      const st = snap.state;
      const refs = Array.isArray(refOrRefs) ? refOrRefs : [refOrRefs];
      const g = color === 'green';
      const list = name => st[(g ? 'green' : 'red') + name];
      const add = (arr, key) => {
        if (!arr.includes(key)) arr.push(key);
      };
      for (const ref of refs) {
        if (!ref) continue;
        if (ref.kind === 'ptr') add(list('Ptrs'), ref.key);
        else if (ref.kind === 'struct') add(list('Struct'), ref.key);
        else if (ref.kind === 'next' && ref.key != null) add(list('Next'), ref.key);
        else if (ref.kind === 'element' && ref.key != null) add(list('Element'), ref.key);
        else if (ref.kind === 'pnode') st[g ? 'greenPNode' : 'redPNode'] = true;
        else if (ref.kind === 'iterator') st[g ? 'greenIterator' : 'redIterator'] = true;
      }
      return snap;
    }

    findAccessRef(target, extra, _nodes, hint = '') {
      const id = target.key;
      const ptr = (extra.ptrs || []).find(p => p.target === id);
      if (ptr) return { kind: 'ptr', key: ptr.label };
      if (extra.iterator && extra.iterator.target === id) return { kind: 'iterator' };
      if (extra.pnode && extra.pnode.target === id) return { kind: 'pnode' };
      if (this.mode === 'stack') {
        if (extra.topId === id) return { kind: 'struct', key: 'top' };
        return null;
      }
      const isFirst = extra.firstId === id;
      const isLast = extra.lastId === id;
      if (isFirst && isLast) return { kind: 'struct', key: /\blast\b/.test(hint) ? 'last' : 'first' };
      if (isLast) return { kind: 'struct', key: 'last' };
      if (isFirst) return { kind: 'struct', key: 'first' };
      return null;
    }

    applyFlash(snap, ref) {
      if (!ref) return snap;
      const st = snap.state;
      if (ref.kind === 'ptr') {
        if (!st.flashPtrs.includes(ref.key)) st.flashPtrs.push(ref.key);
      } else if (ref.kind === 'struct') {
        if (!st.flashStruct.includes(ref.key)) st.flashStruct.push(ref.key);
      } else if (ref.kind === 'next' && ref.key != null) {
        st.flashNext = ref.key;
      } else if (ref.kind === 'pnode') {
        st.flashPNode = true;
      } else if (ref.kind === 'iterator') {
        st.flashIterator = true;
      }
      return snap;
    }

    emitAssignment({
      beforeNodes,
      beforeExtra = {},
      afterNodes,
      afterExtra = {},
      accessPtr,
      source,
      targets,
      phase1Text,
      phase2Text,
      phase3Text
    }) {
      const baseBefore = this.clearHighlights(
        this.buildSnap(phase1Text, beforeNodes, { ...beforeExtra, visualOnly: false, pause: true })
      );
      const baseAfter = this.clearHighlights(
        this.buildSnap(phase3Text, afterNodes, { ...afterExtra, visualOnly: false, pause: true })
      );
      const sources = source ? (Array.isArray(source) ? source : [source]) : [];
      const fieldTargets = targets.filter(t => t.kind === 'next');
      const isCaseB = fieldTargets.length > 0;
      const access =
        accessPtr !== undefined
          ? accessPtr
          : isCaseB
            ? this.findAccessRef(fieldTargets[0], beforeExtra, beforeNodes || [], phase1Text)
            : null;

      const p1 = this.cloneSnap(baseBefore);
      if (isCaseB) {
        this.applyColor(p1, access, 'green');
        targets.forEach(t => this.applyFlash(p1, t));
      } else {
        this.applyColor(p1, sources, 'green');
      }
      p1.text = phase1Text;
      p1.visualOnly = false;
      p1.pause = true;
      this.snapshots.push(p1);

      const p2 = this.cloneSnap(baseBefore);
      this.applyColor(p2, sources, 'green');
      targets.forEach(t => this.applyFlash(p2, t));
      p2.text = phase2Text;
      p2.visualOnly = false;
      p2.pause = true;
      this.snapshots.push(p2);

      const p3 = this.cloneSnap(baseAfter);
      this.applyColor(p3, sources, 'green');
      targets.forEach(t => this.applyColor(p3, t, 'red'));
      p3.text = phase3Text;
      p3.visualOnly = false;
      p3.pause = true;
      this.snapshots.push(p3);

      const p4 = this.cloneSnap(baseAfter);
      p4.text = phase3Text;
      p4.visualOnly = true;
      p4.keepStatus = true;
      p4.pause = false;
      this.snapshots.push(p4);
    }
  }

  /**
   * Calculates camera bounds for a resolved linked-list scene.
   * @param {Object|null} s - Resolved scene snapshot.
   * @returns {{minX:number,maxX:number,minY:number,maxY:number,hasNodes:boolean}}
   */
  function getSceneBounds(s) {
    let minX = 40;
    let maxX = 760;
    let minY = 50;
    let maxY = 510;
    if (s) {
      for (const n of s.nodes || []) {
        minX = Math.min(minX, n.x - 140);
        maxX = Math.max(maxX, n.x + V.nodeW + 140);
        minY = Math.min(minY, n.y + V.elemOffsetY - 60);
        maxY = Math.max(maxY, n.y + V.cell + 115);
      }
      for (const p of s.ptrs || []) {
        minX = Math.min(minX, p.x - 90);
        maxX = Math.max(maxX, p.x + V.ptrW + 90);
        minY = Math.min(minY, p.y - 50);
        maxY = Math.max(maxY, p.y + V.ptrH + 40);
      }
      if (s.pnode) {
        minX = Math.min(minX, s.pnode.x - 125);
        maxX = Math.max(maxX, s.pnode.x + V.ptrW + 90);
        minY = Math.min(minY, s.pnode.y - 55);
        maxY = Math.max(maxY, s.pnode.y + V.ptrH + 90);
      }
      if (s.iterator) {
        minX = Math.min(minX, s.iterator.x - 190);
        maxX = Math.max(maxX, s.iterator.x + V.ptrW + 90);
        minY = Math.min(minY, s.iterator.y - 90);
      }
    }
    return { minX, maxX, minY, maxY, hasNodes: true, centerVertically: false };
  }

  const LinkedJavaLayout = {
    cameraPolicy: {
      profile: 'horizontalFlow',
      padX: 80,
      padY: 80,
      minScale: 0.25,
      maxScale: 1.12,
      legendSafeLeft: 0,
      defaultBounds: () => getSceneBounds(null)
    },

    resolve(snapshot) {
      const st = snapshot?.state || {};
      const nodes = (st.nodes || []).map((n, i) => ({
        ...n,
        x: n.x ?? V.originX + i * V.step,
        y: n.y ?? V.originY
      }));
      return {
        ...st,
        nodes,
        bounds: getSceneBounds({ ...st, nodes })
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || getSceneBounds(null);
    }
  };

  function hasMark(val, key) {
    return Array.isArray(val) ? val.includes(key) : val === key;
  }

  function refColor(theme, red, green) {
    if (red) return theme.RED;
    if (green) return theme.GREEN;
    return theme.PTR_BLUE;
  }

  function interpolateScene(a, b, t, mode) {
    const semantic = core.semanticScene;
    const lerp = (x, y) => x + (y - x) * t;
    const map = x => new Map((x.nodes || []).map(n => [n.id, n]));
    const A = map(a);
    const B = map(b);

    const nodes = semantic.interpolateLinkedNodes(a.nodes || [], b.nodes || [], t, {
      cell: V.cell,
      nodeW: V.nodeW,
      uninitializedValue: UNINITIALIZED,
      enterFadeSpeed: 1.6,
      exitFadeSpeed: 1.18,
      exitCutoff: 0.85,
      getDot: n => ({ x: n.x + V.cell + S.nodeGap + S.cellCenter, y: n.y + S.cellCenter })
    });

    const ptrs = semantic.interpolatePointerVars(
      a.ptrs || [],
      b.ptrs || [],
      t,
      (p, which) => {
        const nodeMap = which === 'a' ? A : B;
        const n = p.target != null ? nodeMap.get(p.target) : null;
        return n ? { x: n.x, y: n.y } : null;
      },
      {
        keyField: 'label',
        ptrW: V.ptrW,
        ptrH: V.ptrH,
        isExplicitNull: p => p.target == null,
        enterFadeSpeed: 1.6,
        exitFadeSpeed: 1.4,
        exitCutoff: 0.85
      }
    );

    const pnode = semantic.interpolateSinglePointerVar(
      a.pnode,
      b.pnode,
      t,
      (p, which) => {
        const nodeMap = which === 'a' ? A : B;
        const n = p.target != null && p.target !== UNINITIALIZED ? nodeMap.get(p.target) : null;
        return n ? { x: n.x, y: n.y + S.cellCenter } : null;
      },
      {
        ptrW: V.ptrW,
        ptrH: V.ptrH,
        allowGrow: p => p.target == null,
        isExplicitNull: p => p.target == null,
        enterFadeSpeed: 1.6,
        exitFadeSpeed: 1.4,
        exitCutoff: 0.85
      }
    );

    const iterator = semantic.interpolateSinglePointerVar(
      a.iterator,
      b.iterator,
      t,
      (it, which) => {
        const nodeMap = which === 'a' ? A : B;
        const n = it.target != null ? nodeMap.get(it.target) : null;
        return n ? { x: n.x, y: n.y } : null;
      },
      {
        ptrW: V.ptrW,
        ptrH: V.ptrH,
        isExplicitNull: it => it.target == null,
        enterFadeSpeed: 1.6,
        exitFadeSpeed: 1.4,
        exitCutoff: 0.85
      }
    );

    if (mode === 'stack') {
      const topDot = { x: V.structX + S.cellCenter, y: V.structY + S.cellCenter };
      const topTip = semantic.interpolateStructFieldTarget(a.topId, b.topId, A, B, topDot, t, {
        cell: V.cell
      });
      const tdA = a.topDetourAmount ?? (a.detourTop ? 1 : 0);
      const tdB = b.topDetourAmount ?? (b.detourTop ? 1 : 0);
      return {
        ...b,
        nodes,
        ptrs,
        pnode,
        iterator,
        topDetourAmount: lerp(tdA, tdB),
        ...(topTip ? { topTipX: topTip.x, topTipY: topTip.y } : {})
      };
    }

    const firstDot = { x: V.structX + S.cellCenter, y: V.structY + S.cellCenter };
    const firstTip = semantic.interpolateStructFieldTarget(a.firstId, b.firstId, A, B, firstDot, t, {
      cell: V.cell
    });

    const sx = V.structX + S.cellCenter;
    const sy = V.structY + S.struct.rowStep + S.cellCenter;
    const stLastPts = (s, m) => {
      if (s.lastId == null || !m.get(s.lastId)) return null;
      const nd = m.get(s.lastId);
      const ty = nd.y + V.cell * 0.75;
      const straight = ((s.nodes && s.nodes.length === 1) || s.straightLastArrow) && !s.keepCurvedLastArrow;
      return { mx: straight ? (sx + nd.x) / 2 : nd.x - 24, my: straight ? (sy + ty) / 2 : sy, tx: nd.x, ty };
    };
    let lA = stLastPts(a, A);
    let lB = stLastPts(b, B);
    if (!lA && lB) lA = { mx: sx, my: sy, tx: sx, ty: sy };
    else if (lA && !lB && b.lastId == null && core.shouldInterpolateNullPointerArrows() && t < 0.96) {
      lB = { mx: sx, my: sy, tx: sx, ty: sy };
    }

    const fdA = a.firstDetourAmount ?? (a.detourFirst ? 1 : 0);
    const fdB = b.firstDetourAmount ?? (b.detourFirst ? 1 : 0);

    return {
      ...b,
      nodes,
      ptrs,
      pnode,
      iterator,
      firstDetourAmount: lerp(fdA, fdB),
      ...(firstTip ? { firstTipX: firstTip.x, firstTipY: firstTip.y } : {}),
      ...(lA && lB
        ? { lastMidX: lerp(lA.mx, lB.mx), lastMidY: lerp(lA.my, lB.my), lastTipX: lerp(lA.tx, lB.tx), lastTipY: lerp(lA.ty, lB.ty) }
        : {})
    };
  }

  core.linkedJava = {
    V,
    UNINITIALIZED,
    LinkedJavaRecorder,
    LinkedJavaLayout,
    getSceneBounds,
    hasMark,
    refColor,
    interpolateScene
  };
})(globalThis);
