(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  const V = Object.freeze({
    cell: 60,
    nodeW: 120,
    gap: 60,
    step: 180,
    originX: 360,
    originY: 250,
    upY: 90,
    downY: 410,
    elemOffsetY: -90,
    structX: 205,
    structY: 250,
    ptrW: 60,
    ptrH: 60,
    detourOffset: 46,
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

  class LinkedJavaRecorder {
    constructor(mode = 'list') {
      this.mode = mode; // 'list' | 'queue' | 'stack'
      this.snapshots = [];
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
        visualOnly: extra.visualOnly !== undefined ? extra.visualOnly : String(text || '').startsWith('Visualization only:'),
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
    fitGlobalOnStart: true,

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

    defaultCamera(viewWidth, viewHeight) {
      const b = getSceneBounds(null);
      const w = b.maxX - b.minX + 80;
      const h = b.maxY - b.minY + 80;
      const scale = Math.min(1.12, Math.max(0.25, Math.min(viewWidth / w, viewHeight / h)));
      return {
        scale,
        x: viewWidth / 2 - ((b.minX + b.maxX) / 2) * scale,
        y: viewHeight / 2 - ((b.minY + b.maxY) / 2) * scale
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || getSceneBounds(null);
    },

    mergeBounds(b1, b2) {
      if (!b1 || !b1.hasNodes) return b2 || getSceneBounds(null);
      if (!b2 || !b2.hasNodes) return b1;
      return {
        minX: Math.min(b1.minX, b2.minX),
        maxX: Math.max(b1.maxX, b2.maxX),
        minY: Math.min(b1.minY, b2.minY),
        maxY: Math.max(b1.maxY, b2.maxY),
        hasNodes: true,
        centerVertically: false
      };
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
    const l = (x, y) => x + (y - x) * t;
    const map = x => new Map((x.nodes || []).map(n => [n.id, n]));
    const A = map(a);
    const B = map(b);

    const nextTip = (m, n) => {
      if (!n || n.next === UNINITIALIZED || n.next == null) return null;
      const to = m.get(n.next);
      return to ? { x: to.x, y: to.y + V.cell / 2 } : null;
    };

    const interpolateNull = core.shouldInterpolateNullPointerArrows();

    const nodes = [];
    for (const id of new Set([...A.keys(), ...B.keys()])) {
      const x = A.get(id);
      const y = B.get(id);
      if (x && y) {
        let ntA = nextTip(A, x);
        let ntB = nextTip(B, y);
        if (!ntA && ntB && (x.next == null || x.next === UNINITIALIZED)) {
          ntA = { x: x.x + V.cell + 30, y: x.y + V.cell / 2 };
        } else if (ntA && !ntB && y.next == null && interpolateNull && t < 0.96) {
          ntB = { x: y.x + V.cell + 30, y: y.y + V.cell / 2 };
        }
        const detA = x.detourAmount ?? (x.detourNext ? 1 : 0);
        const detB = y.detourAmount ?? (y.detourNext ? 1 : 0);
        nodes.push({
          ...y,
          x: l(x.x, y.x),
          y: l(x.y, y.y),
          alpha: 1,
          detourAmount: l(detA, detB),
          ...(ntA && ntB ? { nextTipX: l(ntA.x, ntB.x), nextTipY: l(ntA.y, ntB.y) } : {})
        });
      } else if (y) {
        nodes.push({ ...y, alpha: Math.min(1, t * 1.6) });
      } else if (x && t < 0.85) {
        nodes.push({ ...x, alpha: Math.max(0, 1 - t * 1.18) });
      }
    }

    const ma = new Map((a.ptrs || []).map(p => [p.label, p]));
    const mb = new Map((b.ptrs || []).map(p => [p.label, p]));
    const ptrs = [];
    for (const lbl of new Set([...ma.keys(), ...mb.keys()])) {
      const x = ma.get(lbl);
      const y = mb.get(lbl);
      if (x && y) {
        let tipA = x.target != null && A.get(x.target) ? { x: A.get(x.target).x, y: A.get(x.target).y } : null;
        let tipB = y.target != null && B.get(y.target) ? { x: B.get(y.target).x, y: B.get(y.target).y } : null;
        if (!tipA && tipB) tipA = { x: x.x + V.ptrW / 2, y: x.y + V.ptrH / 2 };
        else if (tipA && !tipB && y.target == null && interpolateNull && t < 0.96) tipB = { x: y.x + V.ptrW / 2, y: y.y + V.ptrH / 2 };
        ptrs.push({
          ...y,
          x: l(x.x, y.x),
          y: l(x.y, y.y),
          alpha: 1,
          ...(tipA && tipB ? { tipX: l(tipA.x, tipB.x), tipY: l(tipA.y, tipB.y) } : {})
        });
      } else if (y) {
        ptrs.push({ ...y, alpha: Math.min(1, t * 1.6) });
      } else if (x && t < 0.85) {
        ptrs.push({ ...x, alpha: Math.max(0, 1 - t * 1.4) });
      }
    }

    let pnode = null;
    if (a.pnode && b.pnode) {
      const nA = a.pnode.target != null && a.pnode.target !== UNINITIALIZED ? A.get(a.pnode.target) : null;
      const nB = b.pnode.target != null && b.pnode.target !== UNINITIALIZED ? B.get(b.pnode.target) : null;
      let tipA = nA ? { x: nA.x, y: nA.y + V.cell / 2 } : null;
      let tipB = nB ? { x: nB.x, y: nB.y + V.cell / 2 } : null;
      if (!tipA && tipB && a.pnode.target == null) {
        tipA = { x: a.pnode.x + V.ptrW / 2, y: a.pnode.y + V.ptrH / 2 };
      } else if (tipA && !tipB && b.pnode.target == null && interpolateNull && t < 0.96) {
        tipB = { x: b.pnode.x + V.ptrW / 2, y: b.pnode.y + V.ptrH / 2 };
      }
      pnode = {
        ...b.pnode,
        x: l(a.pnode.x, b.pnode.x),
        y: l(a.pnode.y, b.pnode.y),
        alpha: 1,
        ...(tipA && tipB ? { tipX: l(tipA.x, tipB.x), tipY: l(tipA.y, tipB.y) } : {})
      };
    } else if (b.pnode) {
      pnode = { ...b.pnode, alpha: Math.min(1, t * 1.6) };
    } else if (a.pnode && t < 0.85) {
      pnode = { ...a.pnode, alpha: Math.max(0, 1 - t * 1.4) };
    }

    let iterator = null;
    if (a.iterator && b.iterator) {
      let itTipA =
        a.iterator.target != null && A.get(a.iterator.target)
          ? { x: A.get(a.iterator.target).x, y: A.get(a.iterator.target).y }
          : null;
      let itTipB =
        b.iterator.target != null && B.get(b.iterator.target)
          ? { x: B.get(b.iterator.target).x, y: B.get(b.iterator.target).y }
          : null;
      if (!itTipA && itTipB) itTipA = { x: a.iterator.x + 30, y: a.iterator.y + 30 };
      else if (itTipA && !itTipB && b.iterator.target == null && interpolateNull && t < 0.96) itTipB = { x: b.iterator.x + 30, y: b.iterator.y + 30 };
      iterator = {
        ...b.iterator,
        x: l(a.iterator.x, b.iterator.x),
        y: l(a.iterator.y, b.iterator.y),
        alpha: 1,
        ...(itTipA && itTipB ? { tipX: l(itTipA.x, itTipB.x), tipY: l(itTipA.y, itTipB.y) } : {})
      };
    } else if (b.iterator) {
      iterator = { ...b.iterator, alpha: Math.min(1, t * 1.6) };
    } else if (a.iterator && t < 0.85) {
      iterator = { ...a.iterator, alpha: Math.max(0, 1 - t * 1.4) };
    }

    if (mode === 'stack') {
      const stTopPos = (s, m) =>
        s.topId != null && m.get(s.topId) ? { x: m.get(s.topId).x, y: m.get(s.topId).y + V.cell / 2 } : null;
      let tA = stTopPos(a, A);
      let tB = stTopPos(b, B);
      if (!tA && tB) tA = { x: V.structX + 30, y: V.structY + 30 };
      else if (tA && !tB && b.topId == null && interpolateNull && t < 0.96) tB = { x: V.structX + 30, y: V.structY + 30 };
      const tdA = a.topDetourAmount ?? (a.detourTop ? 1 : 0);
      const tdB = b.topDetourAmount ?? (b.detourTop ? 1 : 0);
      return {
        ...b,
        nodes,
        ptrs,
        pnode,
        iterator,
        topDetourAmount: l(tdA, tdB),
        ...(tA && tB ? { topTipX: l(tA.x, tB.x), topTipY: l(tA.y, tB.y) } : {})
      };
    }

    const stFirstPos = (s, m) =>
      s.firstId != null && m.get(s.firstId) ? { x: m.get(s.firstId).x, y: m.get(s.firstId).y + V.cell / 2 } : null;
    let fA = stFirstPos(a, A);
    let fB = stFirstPos(b, B);
    if (!fA && fB) fA = { x: V.structX + 30, y: V.structY + 30 };
    else if (fA && !fB && b.firstId == null && interpolateNull && t < 0.96) fB = { x: V.structX + 30, y: V.structY + 30 };

    const stLastPts = (s, m) => {
      if (s.lastId == null || !m.get(s.lastId)) return null;
      const nd = m.get(s.lastId);
      const sx = V.structX + 30;
      const sy = V.structY + 90;
      const ty = nd.y + V.cell * 0.75;
      const straight = ((s.nodes && s.nodes.length === 1) || s.straightLastArrow) && !s.keepCurvedLastArrow;
      return { mx: straight ? (sx + nd.x) / 2 : nd.x - 24, my: straight ? (sy + ty) / 2 : sy, tx: nd.x, ty };
    };
    let lA = stLastPts(a, A);
    let lB = stLastPts(b, B);
    if (!lA && lB) lA = { mx: V.structX + 30, my: V.structY + 90, tx: V.structX + 30, ty: V.structY + 90 };
    else if (lA && !lB && b.lastId == null && interpolateNull && t < 0.96) lB = { mx: V.structX + 30, my: V.structY + 90, tx: V.structX + 30, ty: V.structY + 90 };

    const fdA = a.firstDetourAmount ?? (a.detourFirst ? 1 : 0);
    const fdB = b.firstDetourAmount ?? (b.detourFirst ? 1 : 0);

    return {
      ...b,
      nodes,
      ptrs,
      pnode,
      iterator,
      firstDetourAmount: l(fdA, fdB),
      ...(fA && fB ? { firstTipX: l(fA.x, fB.x), firstTipY: l(fA.y, fB.y) } : {}),
      ...(lA && lB ? { lastMidX: l(lA.mx, lB.mx), lastMidY: l(lA.my, lB.my), lastTipX: l(lA.tx, lB.tx), lastTipY: l(lA.ty, lB.ty) } : {})
    };
  }

  function makeCellRect(offsetX, offsetY, w, h, fill, extra = {}) {
    return {
      offsetX: offsetX + 0.01455 * w,
      offsetY: offsetY - 0.01455 * h,
      w: 0.97 * w,
      h: 0.97 * h,
      radius: 7,
      fill,
      ...extra
    };
  }

  function createLinkedJavaCompiler({ mode, structHeaderLabel, nodeTooltipFn, nodeBottomLabelFn, bottomLabelOffsetY = 17, iteratorCrossCurrent = true, preserveDrawOrder = false }) {
    return {
      handlesInterpolation: true,

      compile(ctx) {
        const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
        const metaA = snapA?.resolved;
        const metaB = snapB?.resolved;
        const s = metaA && metaB ? interpolateScene(metaA, metaB, t, mode) : metaA ?? null;

        const records = [];
        const pointers = [];
        const connectors = [];
        const dots = [];
        const overlays = [];

        if (!s) {
          return { records, pointers, connectors, dots, overlays, bounds: getSceneBounds(null) };
        }

        const c = V.cell;
        const sx = V.structX;
        const sy = V.structY;
        const nodeMap = new Map((s.nodes || []).map(n => [n.id, n]));
        const headerBg = theme.HANDLE_BG;
        const headerArrow = theme.HANDLE_ARROW;
        const valBg = theme.NODE_VAL_BG;
        const valText = theme.VAL_TEXT;

        // 1. Header struct pointer box ('list' | 'queue' | 'stack')
        records.push({
          id: 'struct:header',
          x: sx - 125,
          y: sy - 108,
          w: c,
          h: c,
          shape: 'cells',
          alpha: 1,
          interactive: false,
          leftLabel: {
            text: structHeaderLabel,
            offsetX: -10,
            offsetY: 38,
            font: '26px "Consolas", monospace',
            color: theme.TEXT_DARK
          },
          cells: [makeCellRect(0, 0, c, c, headerBg)]
        });

        dots.push({
          id: 'dot:struct:header',
          x: sx - 125 + c / 2,
          y: sy - 108 + c / 2,
          r: 7.5,
          color: headerArrow,
          alpha: 1
        });
        connectors.push({
          id: 'struct:header:arrow',
          route: 'straight',
          x1: sx - 125 + c / 2,
          y1: sy - 108 + c / 2,
          x2: sx,
          y2: sy + 8,
          color: headerArrow,
          lineWidth: 3,
          head: 17,
          alpha: 1
        });

        // 2. Main struct body
        const fields =
          mode === 'stack'
            ? [
                ['top', theme.NODE_PTR_BG, 'top'],
                ['size', valBg, 'size']
              ]
            : [
                ['first', theme.NODE_PTR_BG, 'first'],
                ['last', theme.NODE_PTR_BG, 'last'],
                ['size', valBg, 'size']
              ];

        fields.forEach(([lbl, bg, key], idx) => {
          const yy = sy + idx * c;
          records.push({
            id: `struct:${key}`,
            x: sx,
            y: yy,
            w: c,
            h: c,
            shape: 'cells',
            alpha: 1,
            interactive: false,
            leftLabel: {
              text: lbl,
              offsetX: -16,
              offsetY: c / 2,
              font: '25px "Consolas", monospace',
              color: theme.TEXT_DARK
            },
            cells: [
              makeCellRect(0, 0, c, c, bg, key === 'size'
                ? {
                    text: String(s.size ?? 0),
                    textOffsetX: 0.027,
                    textOffsetY: 1.773,
                    textColor: valText,
                    font: '700 30px "Segoe UI", Arial, sans-serif'
                  }
                : {})
            ]
          });
          if (key !== 'size') {
            const col = refColor(theme, hasMark(s.redStruct, key), hasMark(s.greenStruct, key));
            dots.push({
              id: `dot:struct:${key}`,
              x: sx + c / 2,
              y: yy + c / 2,
              r: 7.5,
              color: col,
              alpha: 1
            });
          }
        });

        // 3. Nodes (separated into underNodes / overNodes for z-ordering)
        const overSet = new Set(s.overArrowNodeIds || []);
        const orderedNodes = [
          ...(s.nodes || []).filter(n => !overSet.has(n.id)),
          ...(s.nodes || []).filter(n => overSet.has(n.id))
        ];

        for (const n of orderedNodes) {
          const alpha = n.alpha ?? 1;
          const recId = `node:${n.id}`;
          const isHovered = hoveredRecordId === recId;
          const ey = V.elemOffsetY;
          const valStr = String(n.e);
          const fs = valStr.length > 4 ? 22 : 28;
          const isWriteElem = hasMark(s.writeElement, n.id);
          const elemColor = refColor(theme, hasMark(s.redElement, n.id), hasMark(s.greenElement, n.id));
          const bottomLabel = nodeBottomLabelFn ? nodeBottomLabelFn(s, n) : null;

          const cells = [
            // Element box above node
            makeCellRect(0, ey, c, c, valBg, {
              text: valStr,
              textOffsetX: 0.027,
              textOffsetY: 1.773,
              textColor: isWriteElem ? theme.RED : valText,
              font: `700 ${fs}px "Segoe UI", Arial, sans-serif`,
              topLabel:
                n.index !== undefined
                  ? {
                      text: String(n.index),
                      offsetX: 0.027,
                      offsetY: 11.127,
                      font: '23px "Consolas", monospace',
                      color: theme.TEXT_DARK,
                      baseline: 'alphabetic',
                      alpha
                    }
                  : undefined
            }),
            // Node element pointer cell
            makeCellRect(0, 0, c, c, theme.NODE_PTR_BG),
            // Node next pointer cell
            makeCellRect(c, 0, c, c, theme.NODE_PTR_BG)
          ];

          if (isHovered) {
            overlays.push({
              id: `hover:body:${n.id}`,
              kind: 'strokeRect',
              x: n.x - 2,
              y: n.y - 4,
              w: V.nodeW + 4,
              h: c + 4,
              stroke: theme.RING_FOCUS,
              lineWidth: 2.5,
              radius: 9,
              alpha
            });
            overlays.push({
              id: `hover:elem:${n.id}`,
              kind: 'strokeRect',
              x: n.x - 2,
              y: n.y + ey - 4,
              w: c + 4,
              h: c + 4,
              stroke: theme.RING_FOCUS,
              lineWidth: 2.5,
              radius: 9,
              alpha
            });
          }

          records.push({
            id: recId,
            entityId: n.id,
            payload: n,
            x: n.x,
            y: n.y,
            w: V.nodeW,
            h: c,
            shape: 'cells',
            alpha,
            interactive: true,
            cells,
            headerLabel: bottomLabel
              ? {
                  text: bottomLabel,
                  offsetX: c,
                  offsetY: c + bottomLabelOffsetY,
                  font: mode === 'stack' ? '20px "Consolas", monospace' : '22px "Consolas", monospace',
                  color: theme.TEXT_DARK,
                  align: 'center',
                  baseline: 'middle'
                }
              : undefined,
            hitBoxes: [
              { shape: 'rect', x: 0, y: 0, w: V.nodeW, h: c },
              { shape: 'rect', x: 0, y: ey, w: c, h: c }
            ],
            tooltip: {
              text: nodeTooltipFn(s, n, nodeMap),
              color: theme.PTR_BLUE,
              anchorY: n.y + ey - 14
            }
          });

          // Element arrow from node[0] up to element box
          connectors.push({
            id: `node:${n.id}:elemArrow`,
            route: 'straight',
            x1: n.x + c / 2,
            y1: n.y + c / 2,
            x2: n.x + c / 2,
            y2: n.y + ey + c,
            color: elemColor,
            lineWidth: 3,
            head: 17,
            alpha
          });
          dots.push({
            id: `dot:node:${n.id}:element`,
            x: n.x + c / 2,
            y: n.y + c / 2,
            r: 7.5,
            color: elemColor,
            alpha
          });

          if (n.next !== UNINITIALIZED) {
            const nextCol = refColor(theme, hasMark(s.redNext, n.id), hasMark(s.greenNext, n.id));
            dots.push({
              id: `dot:node:${n.id}:next`,
              x: n.x + c + c / 2,
              y: n.y + c / 2,
              r: 7.5,
              color: nextCol,
              alpha
            });

            const targetNode = n.next != null ? nodeMap.get(n.next) : null;
            if (targetNode || n.nextTipX != null) {
              const tx = n.nextTipX ?? targetNode.x;
              const ty = n.nextTipY ?? targetNode.y + c / 2;
              const amount = n.detourAmount ?? (n.detourNext ? 1 : 0);
              if (Math.abs(amount) >= 0.005) {
                const d = V.detourOffset * amount;
                const px = n.x + c + c / 2;
                const py = n.y + c / 2;
                const my = py + d;
                connectors.push({
                  id: `node:${n.id}:next`,
                  route: 'polyline',
                  points: [
                    { x: px, y: py },
                    { x: px + d, y: my },
                    { x: tx - d, y: my },
                    { x: tx, y: ty }
                  ],
                  color: nextCol,
                  lineWidth: 3,
                  head: 17,
                  showHead: true,
                  alpha
                });
              } else {
                connectors.push({
                  id: `node:${n.id}:next`,
                  route: 'straight',
                  x1: n.x + c + c / 2,
                  y1: n.y + c / 2,
                  x2: tx,
                  y2: ty,
                  color: nextCol,
                  lineWidth: 3,
                  head: 17,
                  alpha
                });
              }
            }
          }
        }

        // 4. Struct field arrows (first/last or top)
        if (mode === 'stack') {
          const topNode = s.topId != null ? nodeMap.get(s.topId) : null;
          if (topNode || s.topTipX != null) {
            const tx = s.topTipX ?? topNode.x;
            const ty = s.topTipY ?? topNode.y + c / 2;
            const col = refColor(theme, hasMark(s.redStruct, 'top'), hasMark(s.greenStruct, 'top'));
            const amount = s.topDetourAmount ?? (s.detourTop ? 1 : 0);
            if (Math.abs(amount) >= 0.005) {
              const d = V.detourOffset * amount;
              const px = sx + c / 2;
              const py = sy + c / 2;
              const my = py + d;
              connectors.push({
                id: 'struct:top:arrow',
                route: 'polyline',
                points: [
                  { x: px, y: py },
                  { x: px + d, y: my },
                  { x: tx - d, y: my },
                  { x: tx, y: ty }
                ],
                color: col,
                lineWidth: 3,
                head: 17,
                showHead: true,
                alpha: 1
              });
            } else {
              connectors.push({
                id: 'struct:top:arrow',
                route: 'straight',
                x1: sx + c / 2,
                y1: sy + c / 2,
                x2: tx,
                y2: ty,
                color: col,
                lineWidth: 3,
                head: 17,
                alpha: 1
              });
            }
          }
        } else {
          const fNode = s.firstId != null ? nodeMap.get(s.firstId) : null;
          if (fNode || s.firstTipX != null) {
            const tx = s.firstTipX ?? fNode.x;
            const ty = s.firstTipY ?? fNode.y + c / 2;
            const col = refColor(theme, hasMark(s.redStruct, 'first'), hasMark(s.greenStruct, 'first'));
            const amount = s.firstDetourAmount ?? (s.detourFirst ? 1 : 0);
            if (Math.abs(amount) >= 0.005) {
              const d = V.detourOffset * amount;
              const px = sx + c / 2;
              const py = sy + c / 2;
              const my = py + d;
              connectors.push({
                id: 'struct:first:arrow',
                route: 'polyline',
                points: [
                  { x: px, y: py },
                  { x: px + d, y: my },
                  { x: tx - d, y: my },
                  { x: tx, y: ty }
                ],
                color: col,
                lineWidth: 3,
                head: 17,
                showHead: true,
                alpha: 1
              });
            } else {
              connectors.push({
                id: 'struct:first:arrow',
                route: 'straight',
                x1: sx + c / 2,
                y1: sy + c / 2,
                x2: tx,
                y2: ty,
                color: col,
                lineWidth: 3,
                head: 17,
                alpha: 1
              });
            }
          }

          const lNode = s.lastId != null ? nodeMap.get(s.lastId) : null;
          if (lNode || s.lastTipX != null) {
            const lsx = sx + c / 2;
            const lsy = sy + c + c / 2;
            const tx = s.lastTipX ?? lNode.x;
            const ty = s.lastTipY ?? lNode.y + c * 0.75;
            const straight = ((s.nodes && s.nodes.length === 1) || s.straightLastArrow) && !s.keepCurvedLastArrow;
            const mx = s.lastMidX ?? (straight ? (lsx + tx) / 2 : tx - 24);
            const my = s.lastMidY ?? (straight ? (lsy + ty) / 2 : lsy);
            const col = refColor(theme, hasMark(s.redStruct, 'last'), hasMark(s.greenStruct, 'last'));
            connectors.push({
              id: 'struct:last:arrow',
              route: 'polyline',
              points: [
                { x: lsx, y: lsy },
                { x: mx, y: my },
                { x: tx, y: ty }
              ],
              color: col,
              lineWidth: 3,
              head: 17,
              showHead: true,
              alpha: 1
            });
          }
        }

        // 5. Aux traversal pointers (previous / current)
        for (const p of s.ptrs || []) {
          const alpha = p.alpha ?? 1;
          const col = refColor(theme, hasMark(s.redPtrs, p.label), hasMark(s.greenPtrs, p.label));
          const initialized = p.target !== UNINITIALIZED;
          pointers.push({
            id: `ptr:${p.label}`,
            label: p.label,
            labelPosition: 'top',
            labelOffsetX: V.ptrW / 2 - 0.873,
            labelOffsetY: -9.127,
            labelBaseline: 'alphabetic',
            labelFont: '21px "Consolas", monospace',
            labelColor: theme.TEXT_DARK,
            x: p.x + 0.01455 * V.ptrW,
            y: p.y - 0.01455 * V.ptrH,
            w: 0.97 * V.ptrW,
            h: 0.97 * V.ptrH,
            fill: theme.NODE_PTR_BG,
            radius: 7,
            alpha,
            showDot: initialized,
            dotColor: col,
            dotOffsetX: 0.027,
            dotOffsetY: 1.773,
            dotR: 7.5
          });

          const targetNode = p.target != null ? nodeMap.get(p.target) : null;
          const tx = p.tipX ?? targetNode?.x;
          const ty = p.tipY ?? targetNode?.y;
          if (initialized && tx != null && ty != null) {
            connectors.push({
              id: `ptr:${p.label}:arrow`,
              route: 'straight',
              x1: p.x + V.ptrW / 2,
              y1: p.y + V.ptrH / 2,
              x2: tx,
              y2: ty,
              color: col,
              lineWidth: 3,
              head: 17,
              alpha
            });
          }
        }

        // 6. newNode local variable
        if (s.pnode) {
          const p = s.pnode;
          const alpha = p.alpha ?? 1;
          const col = refColor(theme, s.redPNode, s.greenPNode);
          pointers.push({
            id: 'ptr:newNode',
            label: p.label || 'newNode',
            labelPosition: 'left',
            labelOffsetX: -12.873,
            labelOffsetY: 38.873,
            labelBaseline: 'alphabetic',
            labelFont: '22px "Consolas", monospace',
            labelColor: theme.TEXT_DARK,
            x: p.x + 0.01455 * V.ptrW,
            y: p.y - 0.01455 * V.ptrH,
            w: 0.97 * V.ptrW,
            h: 0.97 * V.ptrH,
            fill: theme.NODE_PTR_BG,
            radius: 7,
            alpha,
            showDot: true,
            dotColor: col,
            dotOffsetX: 0.027,
            dotOffsetY: 1.773,
            dotR: 7.5
          });
          const targetNode = p.target != null ? nodeMap.get(p.target) : null;
          const tx = p.tipX ?? targetNode?.x;
          const ty = p.tipY ?? (targetNode ? targetNode.y + c / 2 : null);
          if (tx != null && ty != null) {
            connectors.push({
              id: 'ptr:newNode:arrow',
              route: 'straight',
              x1: p.x + V.ptrW / 2,
              y1: p.y + V.ptrH / 2,
              x2: tx,
              y2: ty,
              color: col,
              lineWidth: 3,
              head: 17,
              alpha
            });
          }
        }

        // 7. LinkedListIterator
        if (s.iterator) {
          const it = s.iterator;
          const alpha = it.alpha ?? 1;
          const cx = it.x;
          const cy = it.y;
          const ix = cx - 85;
          const iy = cy - 60;
          const col = refColor(theme, s.redIterator, s.greenIterator);
          const initialized = it.target !== UNINITIALIZED;

          pointers.push({
            id: 'ptr:iterator:obj',
            label: 'iterator',
            labelPosition: 'left',
            labelOffsetX: -10.873,
            labelOffsetY: 38.873,
            labelBaseline: 'alphabetic',
            labelFont: '22px "Consolas", monospace',
            labelColor: theme.TEXT_DARK,
            x: ix + 0.01455 * V.ptrW,
            y: iy - 0.01455 * V.ptrH,
            w: 0.97 * V.ptrW,
            h: 0.97 * V.ptrH,
            fill: headerBg,
            radius: 7,
            alpha,
            showDot: true,
            dotColor: headerArrow,
            dotOffsetX: 0.027,
            dotOffsetY: 1.773,
            dotR: 7.5
          });
          connectors.push({
            id: 'ptr:iterator:boxarrow',
            route: 'straight',
            x1: ix + V.ptrW / 2,
            y1: iy + V.ptrH / 2,
            x2: cx,
            y2: cy + V.ptrH / 2,
            color: headerArrow,
            lineWidth: 3,
            head: 17,
            alpha
          });

          pointers.push({
            id: 'ptr:iterator:cur',
            label: 'current',
            labelPosition: 'top',
            labelOffsetX: V.ptrW / 2 - 0.873,
            labelOffsetY: -9.127,
            labelBaseline: 'alphabetic',
            labelFont: '22px "Consolas", monospace',
            labelColor: theme.TEXT_DARK,
            x: cx + 0.01455 * V.ptrW,
            y: cy - 0.01455 * V.ptrH,
            w: 0.97 * V.ptrW,
            h: 0.97 * V.ptrH,
            fill: theme.NODE_PTR_BG,
            radius: 7,
            alpha,
            showDot: initialized,
            dotColor: col,
            dotOffsetX: 0.027,
            dotOffsetY: 1.773,
            dotR: 7.5
          });

          const targetNode = it.target != null ? nodeMap.get(it.target) : null;
          const tx = it.tipX ?? targetNode?.x;
          const ty = it.tipY ?? targetNode?.y;
          if (initialized && tx != null && ty != null) {
            connectors.push({
              id: 'ptr:iterator:arrow',
              route: 'straight',
              x1: cx + V.ptrW / 2,
              y1: cy + V.ptrH / 2,
              x2: tx,
              y2: ty,
              color: col,
              lineWidth: 3,
              head: 17,
              alpha
            });
          }
        }

        // 8. Overlays
        if (hasMark(s.flashStruct, 'first')) {
          overlays.push({ id: 'flash:first', kind: 'circleFlash', x: sx + c / 2, y: sy + c / 2, r: 28 });
        }
        if (hasMark(s.flashStruct, 'top')) {
          overlays.push({ id: 'flash:top', kind: 'circleFlash', x: sx + c / 2, y: sy + c / 2, r: 28 });
        }
        if (hasMark(s.flashStruct, 'last')) {
          overlays.push({ id: 'flash:last', kind: 'circleFlash', x: sx + c / 2, y: sy + c + c / 2, r: 28 });
        }
        if (hasMark(s.flashStruct, 'size')) {
          const sizeRow = mode === 'stack' ? 1 : 2;
          overlays.push({ id: 'flash:size', kind: 'circleFlash', x: sx + c / 2, y: sy + sizeRow * c + c / 2, r: 28 });
        }

        for (const n of s.nodes || []) {
          if (hasMark(s.flashNew, n.id)) {
            overlays.push({
              id: `flash:new:${n.id}`,
              kind: 'lFlash',
              x: n.x,
              y: n.y,
              cellW: c,
              nodeW: V.nodeW,
              elemOffsetY: V.elemOffsetY
            });
          }
          if (hasMark(s.flashNext, n.id)) {
            overlays.push({ id: `flash:next:${n.id}`, kind: 'circleFlash', x: n.x + c + c / 2, y: n.y + c / 2, r: 29 });
          }
          if (hasMark(s.flashElement, n.id)) {
            overlays.push({
              id: `flash:elem:${n.id}`,
              kind: 'boxFlash',
              x: n.x - 2,
              y: n.y + V.elemOffsetY - 2,
              w: c + 4,
              h: c + 4
            });
          }
          if (hasMark(s.crossNodes, n.id)) {
            overlays.push({ id: `cross:node:${n.id}`, kind: 'cross', x: n.x, y: n.y, w: V.nodeW, h: c });
          }
        }

        if (s.pnode) {
          if (s.flashPNode) {
            overlays.push({
              id: 'flash:pnode',
              kind: 'circleFlash',
              x: s.pnode.x + V.ptrW / 2,
              y: s.pnode.y + V.ptrH / 2,
              r: 28
            });
          }
          if (s.flashPNodeCross) {
            overlays.push({ id: 'cross:pnode', kind: 'cross', x: s.pnode.x, y: s.pnode.y, w: V.ptrW, h: V.ptrH });
          }
        }

        for (const p of s.ptrs || []) {
          if (hasMark(s.flashPtrs, p.label)) {
            overlays.push({ id: `flash:ptr:${p.label}`, kind: 'circleFlash', x: p.x + V.ptrW / 2, y: p.y + V.ptrH / 2, r: 28 });
          }
          if (hasMark(s.crossPtrs, p.label)) {
            overlays.push({ id: `cross:ptr:${p.label}`, kind: 'cross', x: p.x, y: p.y, w: V.ptrW, h: V.ptrH });
          }
        }

        if (s.iterator) {
          if (s.flashIterator) {
            overlays.push({
              id: 'flash:iterator',
              kind: 'circleFlash',
              x: s.iterator.x + V.ptrW / 2,
              y: s.iterator.y + V.ptrH / 2,
              r: 28
            });
          }
          if (s.crossIterator) {
            const ix = s.iterator.x - 85;
            const iy = s.iterator.y - 60;
            overlays.push({ id: 'cross:it:obj', kind: 'cross', x: ix, y: iy, w: V.ptrW, h: V.ptrH });
            if (iteratorCrossCurrent) {
              overlays.push({ id: 'cross:it:cur', kind: 'cross', x: s.iterator.x, y: s.iterator.y, w: V.ptrW, h: V.ptrH });
            }
          }
        }

        const scene = { records, pointers, connectors, dots, overlays, bounds: getSceneBounds(s) };
        if (preserveDrawOrder) {
          const byId = list => new Map(list.map(item => [item.id, item]));
          const maps = {
            record: byId(records), pointer: byId(pointers),
            connector: byId(connectors), dot: byId(dots)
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
          for (const [, , key] of fields) {
            add('record', `struct:${key}`);
            add('dot', `dot:struct:${key}`);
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
          scene.drawOrder = drawOrder;
        }
        return scene;
      }
    };
  }

  core.linkedJava = {
    V,
    UNINITIALIZED,
    LinkedJavaRecorder,
    LinkedJavaLayout,
    createLinkedJavaCompiler,
    getSceneBounds
  };
})(globalThis);
