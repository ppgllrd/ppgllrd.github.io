(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkedset = domains.sortedlinkedset || {});
  const { VISUAL, UNINITIALIZED } = domain;

  function valueFontSize(val, baseSize = 28) {
    const len = String(val).length;
    if (len <= 2) return baseSize;
    if (len === 3) return Math.round(baseSize * 0.8);
    if (len === 4) return Math.round(baseSize * 0.64);
    return Math.round(baseSize * 0.52);
  }

  function refColor(theme, s, ref) {
    if ((s.redRefs || []).includes(ref)) return theme.RED;
    if ((s.greenRefs || []).includes(ref)) return theme.GREEN;
    return theme.PTR_BLUE;
  }

  function makeCellRect(offsetX, offsetY, w, h, fill, extra = {}) {
    return {
      offsetX: offsetX + 1,
      offsetY: offsetY + 1,
      w: Math.max(0, w - 2),
      h: Math.max(0, h - 2),
      radius: 7,
      fill,
      ...extra
    };
  }

  function hasActiveFlash(s) {
    if (!s) return false;
    if (
      s.flashFirst ||
      s.flashSize ||
      s.flashNext !== undefined ||
      s.flashFinderPrev ||
      s.flashFinderCur ||
      s.flashFinderFound ||
      s.flashIteratorCurrent ||
      s.crossFinder ||
      s.crossBuilder
    ) {
      return true;
    }
    if ((s.opSetStructs || []).some(st => st.flashFirst || st.flashSize)) return true;
    if (s.builderStruct && (s.builderStruct.flashFirst || s.builderStruct.flashLast || s.builderStruct.flashSize)) {
      return true;
    }
    if ([...(s.nextVars || []), ...(s.localVars || [])].some(v => v.flash || v.flashCell || v.cross)) {
      return true;
    }
    return (s.nodes || []).some(n => n.flashNew || n.flashElementRef || n.flashNext || n.flashElement || n.flashNodeCross);
  }

  function interp(A, B, t) {
    const c = VISUAL.node.cell;
    const ey = VISUAL.node.elementYOffset;
    const lerp = (x, y) => x + (y - x) * t;
    const nodeMap = s => new Map((s.nodes || []).map(n => [n.id, n]));
    const fadeCutoff = 0.95;

    const ma = nodeMap(A);
    const mb = nodeMap(B);
    const ids = new Set([...ma.keys(), ...mb.keys()]);
    const nodes = [];
    const interpolateNull = core.shouldInterpolateNullPointerArrows();

    const nextTip = (m, n) => {
      if (!n || n.next == null || n.next === UNINITIALIZED) return null;
      const to = m.get(n.next);
      return to ? { x: to.x, y: to.y + c / 2 } : null;
    };

    for (const id of ids) {
      const a = ma.get(id);
      const b = mb.get(id);
      if (a && b) {
        let tipA = nextTip(ma, a);
        let tipB = nextTip(mb, b);
        if (!tipA && tipB && (a.next == null || a.next === UNINITIALIZED)) {
          tipA = { x: a.x + c + c / 2, y: a.y + c / 2 };
        } else if (tipA && !tipB && b.next == null && interpolateNull && t < 0.96) {
          tipB = { x: b.x + c + c / 2, y: b.y + c / 2 };
        }
        const dA = a.detourAmount ?? (a.detourNext ? 1 : 0);
        const dB = b.detourAmount ?? (b.detourNext ? 1 : 0);
        nodes.push({
          ...b,
          x: lerp(a.x, b.x),
          y: lerp(a.y, b.y),
          alpha: 1,
          detourAmount:
            a.detourAmount !== undefined || b.detourAmount !== undefined
              ? lerp(dA, dB)
              : b.detourAmount,
          ...(tipA && tipB ? { nextTipX: lerp(tipA.x, tipB.x), nextTipY: lerp(tipA.y, tipB.y) } : {})
        });
      } else if (b) {
        nodes.push({ ...b, alpha: Math.min(1, t / fadeCutoff) });
      } else if (a && t < fadeCutoff) {
        nodes.push({ ...a, alpha: Math.max(0, 1 - t / fadeCutoff) });
      }
    }

    const firstPos = (s, m) => {
      if (s.hideMainStruct || s.firstId == null || s.firstId === UNINITIALIZED) return null;
      const nd = m.get(s.firstId);
      return nd ? { x: nd.x, y: nd.y + c / 2 } : null;
    };
    let fA = firstPos(A, ma);
    let fB = firstPos(B, mb);
    const sx = VISUAL.struct.x + c / 2;
    const sy = VISUAL.struct.y + c / 2;
    if (!fA && fB && A.firstId == null && !A.hideMainStruct) fA = { x: sx, y: sy };
    else if (fA && !fB && B.firstId == null && !B.hideMainStruct && interpolateNull && t < 0.96) fB = { x: sx, y: sy };
    const fdA = A.firstDetourAmount ?? (A.detourFirst ? 1 : 0);
    const fdB = B.firstDetourAmount ?? (B.detourFirst ? 1 : 0);

    let finder = null;
    if (A.finder && B.finder) {
      const pA = A.finder.previous != null && A.finder.previous !== UNINITIALIZED ? ma.get(A.finder.previous) : null;
      const pB = B.finder.previous != null && B.finder.previous !== UNINITIALIZED ? mb.get(B.finder.previous) : null;
      let ptA = pA ? { x: pA.x, y: pA.y + c } : null;
      let ptB = pB ? { x: pB.x, y: pB.y + c } : null;
      if (!ptA && ptB) ptA = { x: A.finder.x + c / 2, y: A.finder.y + c / 2 };
      else if (ptA && !ptB && B.finder.previous == null && interpolateNull && t < 0.96) ptB = { x: B.finder.x + c / 2, y: B.finder.y + c / 2 };

      const cA = A.finder.current !== UNINITIALIZED && A.finder.current != null ? ma.get(A.finder.current) : null;
      const cB = B.finder.current !== UNINITIALIZED && B.finder.current != null ? mb.get(B.finder.current) : null;
      let ctA = cA ? { x: cA.x, y: cA.y + c } : null;
      let ctB = cB ? { x: cB.x, y: cB.y + c } : null;
      if (!ctA && ctB) ctA = { x: A.finder.x + c / 2, y: A.finder.y + c + c / 2 };
      else if (ctA && !ctB && B.finder.current == null && interpolateNull && t < 0.96) ctB = { x: B.finder.x + c / 2, y: B.finder.y + c + c / 2 };

      finder = {
        ...B.finder,
        x: lerp(A.finder.x, B.finder.x),
        y: lerp(A.finder.y, B.finder.y),
        alpha: 1,
        ...(ptA && ptB ? { prevTipX: lerp(ptA.x, ptB.x), prevTipY: lerp(ptA.y, ptB.y) } : {}),
        ...(ctA && ctB ? { curTipX: lerp(ctA.x, ctB.x), curTipY: lerp(ctA.y, ctB.y) } : {})
      };
    } else if (B.finder) {
      finder = { ...B.finder, alpha: Math.min(1, t / fadeCutoff) };
    } else if (A.finder && t < fadeCutoff) {
      finder = { ...A.finder, alpha: Math.max(0, 1 - t / fadeCutoff) };
    }

    let iterator = null;
    if (A.iterator && B.iterator) {
      const tA = A.iterator.target !== UNINITIALIZED && A.iterator.target != null ? ma.get(A.iterator.target) : null;
      const tB = B.iterator.target !== UNINITIALIZED && B.iterator.target != null ? mb.get(B.iterator.target) : null;
      let itA = tA ? { x: tA.x, y: tA.y } : null;
      let itB = tB ? { x: tB.x, y: tB.y } : null;
      if (!itA && itB) itA = { x: A.iterator.x + c / 2, y: A.iterator.y + c / 2 };
      else if (itA && !itB && B.iterator.target == null && interpolateNull && t < 0.96) itB = { x: B.iterator.x + c / 2, y: B.iterator.y + c / 2 };
      iterator = {
        ...B.iterator,
        x: lerp(A.iterator.x, B.iterator.x),
        y: lerp(A.iterator.y, B.iterator.y),
        alpha: 1,
        ...(itA && itB ? { tipX: lerp(itA.x, itB.x), tipY: lerp(itA.y, itB.y) } : {})
      };
    } else if (B.iterator) {
      iterator = { ...B.iterator, alpha: Math.min(1, t / fadeCutoff) };
    } else if (A.iterator && t < fadeCutoff) {
      iterator = { ...A.iterator, alpha: Math.max(0, 1 - t / fadeCutoff) };
    }

    const interpVarList = (listA = [], listB = []) => {
      const va = new Map(listA.map(v => [v.label, v]));
      const vb = new Map(listB.map(v => [v.label, v]));
      const out = [];
      for (const lbl of new Set([...va.keys(), ...vb.keys()])) {
        const a = va.get(lbl);
        const b = vb.get(lbl);
        if (a && b) {
          const tipFor = (v, m) => {
            const nd = v.target != null && v.target !== UNINITIALIZED ? m.get(v.target) : null;
            if (!nd) return null;
            return v.targetPart === 'element'
              ? { x: nd.x + c / 2, y: nd.y + ey }
              : { x: nd.x, y: nd.y + c / 2 };
          };
          let tA = tipFor(a, ma);
          let tB = tipFor(b, mb);
          if (!tA && tB) tA = { x: a.x + c / 2, y: a.y + c / 2 };
          else if (tA && !tB && b.target == null && interpolateNull && t < 0.96) tB = { x: b.x + c / 2, y: b.y + c / 2 };
          out.push({
            ...b,
            x: lerp(a.x, b.x),
            y: lerp(a.y, b.y),
            alpha: 1,
            ...(tA && tB ? { tipX: lerp(tA.x, tB.x), tipY: lerp(tA.y, tB.y) } : {})
          });
        } else if (b) {
          out.push({ ...b, alpha: Math.min(1, t / fadeCutoff) });
        } else if (a && t < fadeCutoff) {
          out.push({ ...a, alpha: Math.max(0, 1 - t / fadeCutoff) });
        }
      }
      return out;
    };

    const nextVars = A.nextVars || B.nextVars ? interpVarList(A.nextVars, B.nextVars) : undefined;
    const localVars = A.localVars || B.localVars ? interpVarList(A.localVars, B.localVars) : undefined;

    let opSetStructs;
    if (A.opSetStructs || B.opSetStructs) {
      const sa = A.opSetStructs || [];
      const sb = B.opSetStructs || [];
      const len = Math.max(sa.length, sb.length);
      opSetStructs = [];
      for (let i = 0; i < len; i++) {
        const a = sa[i];
        const b = sb[i];
        if (a && b && a.label === b.label) {
          const fa = a.firstId != null && a.firstId !== UNINITIALIZED ? ma.get(a.firstId) : null;
          const fb = b.firstId != null && b.firstId !== UNINITIALIZED ? mb.get(b.firstId) : null;
          let ftA = fa ? { x: fa.x, y: fa.y + c / 2 } : null;
          let ftB = fb ? { x: fb.x, y: fb.y + c / 2 } : null;
          if (!ftA && ftB) ftA = { x: a.x + c / 2, y: a.y + c / 2 };
          else if (ftA && !ftB && b.firstId == null && interpolateNull && t < 0.96) ftB = { x: b.x + c / 2, y: b.y + c / 2 };
          opSetStructs.push({
            ...b,
            x: lerp(a.x, b.x),
            y: lerp(a.y, b.y),
            alpha: 1,
            ...(ftA && ftB ? { firstTipX: lerp(ftA.x, ftB.x), firstTipY: lerp(ftA.y, ftB.y) } : {})
          });
        } else if (b) {
          opSetStructs.push({ ...b, alpha: Math.min(1, t / fadeCutoff) });
        } else if (a && t < fadeCutoff) {
          opSetStructs.push({ ...a, alpha: Math.max(0, 1 - t / fadeCutoff) });
        }
      }
    }

    let builderStruct;
    if (A.builderStruct && B.builderStruct) {
      const a = A.builderStruct;
      const b = B.builderStruct;
      const fa = a.firstId != null && a.firstId !== UNINITIALIZED ? ma.get(a.firstId) : null;
      const fb = b.firstId != null && b.firstId !== UNINITIALIZED ? mb.get(b.firstId) : null;
      let ftA = fa ? { x: fa.x, y: fa.y + c / 2 } : null;
      let ftB = fb ? { x: fb.x, y: fb.y + c / 2 } : null;
      if (!ftA && ftB) ftA = { x: a.x + c / 2, y: a.y + c / 2 };
      else if (ftA && !ftB && b.firstId == null && interpolateNull && t < 0.96) ftB = { x: b.x + c / 2, y: b.y + c / 2 };

      const lastPts = (bs, m) => {
        const ln = bs.lastId != null && bs.lastId !== UNINITIALIZED ? m.get(bs.lastId) : null;
        if (!ln) return null;
        return {
          mx: Math.max(bs.x + 90, ln.x - 70),
          my: bs.y + c + c / 2,
          tx: ln.x,
          ty: ln.y + (2 * c) / 3
        };
      };
      let ltA = lastPts(a, ma);
      let ltB = lastPts(b, mb);
      if (!ltA && ltB) ltA = { mx: a.x + c / 2, my: a.y + c + c / 2, tx: a.x + c / 2, ty: a.y + c + c / 2 };
      else if (ltA && !ltB && b.lastId == null && interpolateNull && t < 0.96) ltB = { mx: b.x + c / 2, my: b.y + c + c / 2, tx: b.x + c / 2, ty: b.y + c + c / 2 };

      builderStruct = {
        ...b,
        x: lerp(a.x, b.x),
        y: lerp(a.y, b.y),
        alpha: 1,
        ...(ftA && ftB ? { firstTipX: lerp(ftA.x, ftB.x), firstTipY: lerp(ftA.y, ftB.y) } : {}),
        ...(ltA && ltB ? {
          lastMidX: lerp(ltA.mx, ltB.mx),
          lastMidY: lerp(ltA.my, ltB.my),
          lastTipX: lerp(ltA.tx, ltB.tx),
          lastTipY: lerp(ltA.ty, ltB.ty)
        } : {})
      };
    } else if (B.builderStruct) {
      builderStruct = { ...B.builderStruct, alpha: Math.min(1, t / fadeCutoff) };
    } else if (A.builderStruct && t < fadeCutoff) {
      builderStruct = { ...A.builderStruct, alpha: Math.max(0, 1 - t / fadeCutoff) };
    }

    return {
      ...B,
      nodes,
      finder,
      iterator,
      nextVars,
      localVars,
      opSetStructs,
      builderStruct,
      firstDetourAmount:
        A.firstDetourAmount !== undefined || B.firstDetourAmount !== undefined
          ? lerp(fdA, fdB)
          : B.firstDetourAmount,
      ...(fA && fB ? { firstTipX: lerp(fA.x, fB.x), firstTipY: lerp(fA.y, fB.y) } : {})
    };
  }

  const SortedLinkedSetSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];
      const backDrawOrder = [];
      const frontDrawOrder = [];

      const pushRec = (rec, inBack = false) => {
        records.push(rec);
        (inBack ? backDrawOrder : frontDrawOrder).push({ kind: 'record', value: rec });
      };
      const pushPtr = (ptr, inBack = false) => {
        pointers.push(ptr);
        (inBack ? backDrawOrder : frontDrawOrder).push({ kind: 'pointer', value: ptr });
      };
      const pushCon = (con, inBack = false) => {
        connectors.push(con);
        (inBack ? backDrawOrder : frontDrawOrder).push({ kind: 'connector', value: con });
      };
      const pushDot = (dot, inBack = false) => {
        dots.push(dot);
        (inBack ? backDrawOrder : frontDrawOrder).push({ kind: 'dot', value: dot });
      };

      if (!snapA) {
        return {
          records,
          pointers,
          connectors,
          dots,
          overlays,
          animated: false,
          bounds: domain.SortedLinkedSetLayout.getBounds(null)
        };
      }

      const a = snapA.resolved.scene;
      const b = snapB?.resolved?.scene || null;
      const s = b ? interp(a, b, t) : a;

      const c = VISUAL.node.cell;
      const nw = VISUAL.node.width;
      const ey = VISUAL.node.elementYOffset;
      const nodeMap = new Map((s.nodes || []).map(n => [n.id, n]));

      const addDetourOrStraight = (id, x1, y1, x2, y2, color, amount, alpha = 1) => {
        if (Math.abs(amount) > 0.001) {
          pushCon({
            id,
            route: 'detour',
            x1,
            y1,
            x2,
            y2,
            amount,
            offset: VISUAL.stroke.detourOffset,
            color,
            lineWidth: 3,
            head: 17,
            alpha
          });
        } else {
          pushCon({
            id,
            route: 'straight',
            x1,
            y1,
            x2,
            y2,
            color,
            lineWidth: 3,
            head: 17,
            alpha
          });
        }
      };

      const addFieldObject = (prefix, label, x, y, rows, alpha = 1, ref = true) => {
        if (ref) {
          pushRec({
            id: `${prefix}:ref`,
            x: x - 125,
            y: y - 108,
            w: c,
            h: c,
            shape: 'cells',
            alpha,
            interactive: false,
            leftLabel: {
              text: label,
              offsetX: -10,
              offsetY: 38,
              font: VISUAL.fonts.structLabel,
              color: theme.TEXT_DARK
            },
            cells: [makeCellRect(0, 0, c, c, theme.HANDLE_BG)]
          });
          pushDot({
            id: `${prefix}:refdot`,
            x: x - 125 + c / 2,
            y: y - 108 + c / 2,
            r: 8,
            color: theme.HANDLE_ARROW,
            alpha
          });
          pushCon({
            id: `${prefix}:refar`,
            route: 'straight',
            x1: x - 125 + c / 2,
            y1: y - 108 + c / 2,
            x2: x,
            y2: y + 8,
            color: theme.HANDLE_ARROW,
            lineWidth: 3,
            head: 17,
            alpha
          });
        }

        rows.forEach((r, i) => {
          const yy = y + i * c;
          const cellSpec =
            r.type === 'value'
              ? {
                  text: String(r.value),
                  textColor: theme.VAL_TEXT,
                  font: r.valueFont || `700 ${valueFontSize(r.value, 30)}px "Segoe UI", Arial, sans-serif`,
                  textOffsetY: 1
                }
              : {};
          pushRec({
            id: `${prefix}:${r.label}`,
            x,
            y: yy,
            w: c,
            h: c,
            shape: 'cells',
            alpha,
            interactive: false,
            leftLabel: {
              text: r.label,
              offsetX: -16,
              offsetY: c / 2,
              font: r.font || VISUAL.fonts.structLabel,
              color: theme.TEXT_DARK
            },
            cells: [makeCellRect(0, 0, c, c, r.fill, cellSpec)]
          });
          if (r.type !== 'value' && !r.uninitialized) {
            pushDot({
              id: `${prefix}:${r.label}:dot`,
              x: x + c / 2,
              y: yy + c / 2,
              r: 8,
              color: r.dot || theme.PTR_BLUE,
              alpha
            });
          }
        });
      };

      // 0. Iterator (placed into backDrawOrder so it sits behind nodes & structs)
      if (s.iterator) {
        const it = s.iterator;
        const alpha = it.alpha ?? 1;
        const cx = it.x;
        const cy = it.y;
        const ix = cx - 85;
        const iy = cy - 60;
        const itCol = refColor(theme, s, 'iterator:current');
        const initialized = it.target !== UNINITIALIZED;

        pushPtr({
          id: 'ptr:iterator:ref',
          label: 'iterator',
          labelPosition: 'left',
          labelOffsetX: -10,
          labelOffsetY: 40,
          labelBaseline: 'alphabetic',
          labelFont: VISUAL.fonts.pointerLabel,
          labelColor: theme.TEXT_DARK,
          x: ix + 1,
          y: iy + 1,
          w: c - 2,
          h: c - 2,
          fill: theme.HANDLE_BG,
          radius: 7,
          alpha,
          showDot: true,
          dotColor: theme.HANDLE_ARROW,
          dotR: 8
        }, true);

        pushCon({
          id: 'ptr:iterator:a1',
          route: 'straight',
          x1: ix + c / 2,
          y1: iy + c / 2,
          x2: cx,
          y2: cy + c / 2,
          color: theme.HANDLE_ARROW,
          lineWidth: 3,
          head: 17,
          alpha
        }, true);

        pushPtr({
          id: 'ptr:iterator:current',
          label: 'current',
          labelPosition: 'top',
          labelOffsetX: 30,
          labelOffsetY: -10,
          labelBaseline: 'alphabetic',
          labelFont: VISUAL.fonts.pointerLabel,
          labelColor: theme.TEXT_DARK,
          x: cx + 1,
          y: cy + 1,
          w: c - 2,
          h: c - 2,
          fill: theme.NODE_PTR_BG,
          radius: 7,
          alpha,
          showDot: initialized,
          dotColor: itCol,
          dotR: 8
        }, true);

        const targetNode = initialized && it.target != null ? nodeMap.get(it.target) : null;
        const tx = it.tipX ?? targetNode?.x;
        const ty = it.tipY ?? targetNode?.y;
        if (initialized && tx != null && ty != null) {
          pushCon({
            id: 'ptr:iterator:a2',
            route: 'straight',
            x1: cx + c / 2,
            y1: cy + c / 2,
            x2: tx,
            y2: ty,
            color: itCol,
            lineWidth: 3,
            head: 17,
            alpha
          }, true);
        }
      }

      // 1. Main `set` struct (`first`, `size`)
      if (!s.hideMainStruct) {
        addFieldObject('set', 'set', VISUAL.struct.x, VISUAL.struct.y, [
          { label: 'first', fill: theme.NODE_PTR_BG, dot: refColor(theme, s, 'first') },
          { label: 'size', fill: theme.NODE_VAL_BG, type: 'value', value: s.size }
        ]);
      }

      // 2. Nodes `[element]` above `[elemPtr | nextPtr]`
      for (const n of s.nodes || []) {
        const alpha = n.alpha ?? 1;
        const recId = `node:${n.id}`;
        const isHovered = hoveredRecordId === recId;
        const nextNode = n.next != null && n.next !== UNINITIALIZED ? nodeMap.get(n.next) : null;
        const elemColor = refColor(theme, s, `element:${n.id}`);
        const nextColor = refColor(theme, s, `next:${n.id}`);
        const nextUninitialized = n.next === UNINITIALIZED;
        const valStr = String(n.e);

        if (isHovered) {
          overlays.push({
            id: `hover:body:${n.id}`,
            kind: 'strokeRect',
            x: n.x,
            y: n.y,
            w: nw,
            h: c,
            stroke: theme.RING_FOCUS,
            lineWidth: 3,
            radius: 8,
            alpha
          });
          overlays.push({
            id: `hover:elem:${n.id}`,
            kind: 'strokeRect',
            x: n.x,
            y: n.y + ey,
            w: c,
            h: c,
            stroke: theme.RING_FOCUS,
            lineWidth: 3,
            radius: 8,
            alpha
          });
        }

        pushRec({
          id: recId,
          entityId: n.id,
          payload: {
            nodeId: n.id,
            value: n.e,
            nextVal: nextNode ? nextNode.e : null
          },
          x: n.x,
          y: n.y,
          w: nw,
          h: c,
          shape: 'cells',
          alpha,
          interactive: true,
          hitBoxes: [
            { shape: 'rect', x: 0, y: 0, w: nw, h: c },
            { shape: 'rect', x: 0, y: ey, w: c, h: c }
          ],
          tooltip: {
            text: `Node(${n.e}) | next -> ${nextNode ? nextNode.e : 'null'} (click to copy)`,
            color: theme.PTR_BLUE,
            anchorY: n.y + ey + 2
          },
          cells: [
            makeCellRect(0, ey, c, c, theme.NODE_VAL_BG, {
              text: valStr,
              textColor: theme.VAL_TEXT,
              font: `700 ${valueFontSize(n.e, 28)}px "Segoe UI", Arial, sans-serif`,
              textOffsetY: 1
            }),
            makeCellRect(0, 0, c, c, theme.NODE_PTR_BG),
            makeCellRect(c, 0, c, c, theme.NODE_PTR_BG)
          ]
        });

        pushCon({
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
        pushDot({
          id: `node:${n.id}:elemDot`,
          x: n.x + c / 2,
          y: n.y + c / 2,
          r: 7.5,
          color: elemColor,
          alpha
        });
        if (!nextUninitialized) {
          pushDot({
            id: `node:${n.id}:nextDot`,
            x: n.x + c + c / 2,
            y: n.y + c / 2,
            r: 7.5,
            color: nextColor,
            alpha
          });
        }
      }

      // 3. `set.first` arrow & node `next` links
      if (!s.hideMainStruct) {
        const fNode = s.firstId != null ? nodeMap.get(s.firstId) : null;
        const fx = s.firstTipX ?? fNode?.x;
        const fy = s.firstTipY ?? (fNode ? fNode.y + c / 2 : undefined);
        if (fx != null && fy != null) {
          const amount = s.firstDetourAmount ?? (s.detourFirst ? 1 : 0);
          addDetourOrStraight(
            'struct:first:arrow',
            VISUAL.struct.x + c / 2,
            VISUAL.struct.y + c / 2,
            fx,
            fy,
            refColor(theme, s, 'first'),
            amount,
            1
          );
        }
      }

      for (const n of s.nodes || []) {
        if ((n.next != null && n.next !== UNINITIALIZED) || (n.nextTipX != null && n.nextTipY != null)) {
          const target = n.next != null ? nodeMap.get(n.next) : null;
          const tx = n.nextTipX ?? target?.x;
          const ty = n.nextTipY ?? (target ? target.y + c / 2 : undefined);
          if (tx != null && ty != null) {
            const amount = n.detourAmount ?? (n.detourNext ? 1 : 0);
            addDetourOrStraight(
              `node:${n.id}:next`,
              n.x + c + c / 2,
              n.y + c / 2,
              tx,
              ty,
              refColor(theme, s, `next:${n.id}`),
              amount,
              n.alpha ?? 1
            );
          }
        }
      }

      // 4. Set operation structs (`opLabels`, `opSetStructs`, `builderStruct`)
      (s.opLabels || []).forEach((l, i) => {
        overlays.push({
          id: `oplab:${i}`,
          kind: 'textLabel',
          text: l.text,
          x: l.x,
          y: l.y,
          font: 'bold 24px "Segoe UI", Arial, sans-serif',
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        });
      });

      (s.opSetStructs || []).forEach((st, i) => {
        const stAlpha = st.alpha ?? 1;
        const col = refColor(theme, s, 'result:first');
        addFieldObject(
          `opset:${i}`,
          st.label,
          st.x,
          st.y,
          [
            { label: 'first', fill: theme.NODE_PTR_BG, dot: col },
            { label: 'size', fill: theme.NODE_VAL_BG, type: 'value', value: st.size }
          ],
          stAlpha,
          true
        );
        const fn = st.firstId != null ? nodeMap.get(st.firstId) : null;
        const ftx = st.firstTipX ?? fn?.x;
        const fty = st.firstTipY ?? (fn ? fn.y + c / 2 : undefined);
        if (ftx != null && fty != null) {
          pushCon({
            id: `opset:${i}:first:arrow`,
            route: 'straight',
            x1: st.x + c / 2,
            y1: st.y + c / 2,
            x2: ftx,
            y2: fty,
            color: col,
            lineWidth: 3,
            head: 17,
            alpha: stAlpha
          });
        }
      });

      if (s.builderStruct) {
        const bs = s.builderStruct;
        const bAlpha = bs.alpha ?? 1;
        const fCol = refColor(theme, s, 'builder:first');
        addFieldObject(
          'builder',
          'builder',
          bs.x,
          bs.y,
          [
            { label: 'first', fill: theme.NODE_PTR_BG, dot: fCol },
            { label: 'last', fill: theme.NODE_PTR_BG, dot: theme.PTR_BLUE },
            { label: 'size', fill: theme.NODE_VAL_BG, type: 'value', value: bs.size }
          ],
          bAlpha,
          true
        );

        const fn = bs.firstId != null ? nodeMap.get(bs.firstId) : null;
        const ftx = bs.firstTipX ?? fn?.x;
        const fty = bs.firstTipY ?? (fn ? fn.y + c / 2 : undefined);
        if (ftx != null && fty != null) {
          pushCon({
            id: 'builder:first:arrow',
            route: 'straight',
            x1: bs.x + c / 2,
            y1: bs.y + c / 2,
            x2: ftx,
            y2: fty,
            color: fCol,
            lineWidth: 3,
            head: 17,
            alpha: bAlpha
          });
        }

        const ln = bs.lastId != null ? nodeMap.get(bs.lastId) : null;
        const ltx = bs.lastTipX ?? ln?.x;
        const lty = bs.lastTipY ?? (ln ? ln.y + (2 * c) / 3 : undefined);
        if (ltx != null && lty != null) {
          const mx = bs.lastMidX ?? Math.max(bs.x + 90, ltx - 70);
          const my = bs.lastMidY ?? bs.y + c + c / 2;
          pushCon({
            id: 'builder:last:arrow',
            route: 'polyline',
            points: [
              { x: bs.x + c / 2, y: bs.y + c + c / 2 },
              { x: mx, y: my },
              { x: ltx, y: lty }
            ],
            cornerRadius: 16,
            showHead: true,
            color: theme.PTR_BLUE,
            lineWidth: 3,
            head: 17,
            alpha: bAlpha
          });
        }
      }

      // 5. `finder` object
      if (s.finder) {
        const f = s.finder;
        const fAlpha = f.alpha ?? 1;
        const currentInit = f.current !== UNINITIALIZED;
        const prevCol = refColor(theme, s, 'finder:previous');
        const curCol = refColor(theme, s, 'finder:current');

        addFieldObject(
          'finder',
          'finder',
          f.x,
          f.y,
          [
            { label: 'previous', fill: theme.NODE_PTR_BG, dot: prevCol },
            { label: 'current', fill: theme.NODE_PTR_BG, dot: curCol, uninitialized: !currentInit },
            {
              label: 'found',
              fill: theme.NODE_VAL_BG,
              type: 'value',
              value: f.found === null ? '?' : String(f.found),
              valueFont: 'bold 18px monospace'
            }
          ],
          fAlpha,
          true
        );

        const pn = f.previous != null ? nodeMap.get(f.previous) : null;
        const ptx = f.prevTipX ?? pn?.x;
        const pty = f.prevTipY ?? (pn ? pn.y + c : undefined);
        if (ptx != null && pty != null) {
          pushCon({
            id: 'finder:previous:arrow',
            route: 'straight',
            x1: f.x + c / 2,
            y1: f.y + c / 2,
            x2: ptx,
            y2: pty,
            color: prevCol,
            lineWidth: 3,
            head: 17,
            alpha: fAlpha
          });
        }

        const cn = currentInit && f.current != null ? nodeMap.get(f.current) : null;
        const ctxTip = f.curTipX ?? cn?.x;
        const ctyTip = f.curTipY ?? (cn ? cn.y + c : undefined);
        if (currentInit && ctxTip != null && ctyTip != null) {
          pushCon({
            id: 'finder:current:arrow',
            route: 'straight',
            x1: f.x + c / 2,
            y1: f.y + c + c / 2,
            x2: ctxTip,
            y2: ctyTip,
            color: curCol,
            lineWidth: 3,
            head: 17,
            alpha: fAlpha
          });
        }

        if (s.crossFinder) {
          overlays.push({
            id: 'finder:cross',
            kind: 'cross',
            x: f.x - 125,
            y: f.y - 108,
            w: c,
            h: c
          });
        }
      }

      // 6. Auxiliary pointer boxes (`nextVars`: elem1/elem2, `localVars`: newNode)
      for (const v of [...(s.nextVars || []), ...(s.localVars || [])]) {
        const vAlpha = v.alpha ?? 1;
        const ptrCol = refColor(theme, s, `var:${v.label}`);
        pushPtr({
          id: `ptr:var:${v.label}`,
          label: v.label,
          labelPosition: 'left',
          labelOffsetX: -14,
          labelOffsetY: c / 2,
          labelBaseline: 'middle',
          labelFont: VISUAL.fonts.auxPointerLabel,
          labelColor: theme.TEXT_DARK,
          x: v.x + 1,
          y: v.y + 1,
          w: c - 2,
          h: c - 2,
          fill: theme.NODE_PTR_BG,
          radius: 7,
          alpha: vAlpha,
          showDot: true,
          dotColor: ptrCol,
          dotR: 8
        });

        const tNode = v.target != null ? nodeMap.get(v.target) : null;
        const isElem = v.targetPart === 'element';
        const tx = v.tipX ?? (tNode ? (isElem ? tNode.x + c / 2 : tNode.x) : undefined);
        const ty = v.tipY ?? (tNode ? (isElem ? tNode.y + ey : tNode.y + c / 2) : undefined);
        if (tx != null && ty != null) {
          pushCon({
            id: `ptr:var:${v.label}:arrow`,
            route: 'straight',
            x1: v.x + c / 2,
            y1: v.y + c / 2,
            x2: tx,
            y2: ty,
            color: ptrCol,
            lineWidth: 3,
            head: 17,
            alpha: vAlpha
          });
        }
        if (tNode && isElem && (v.label === 'elem1' || v.label === 'elem2')) {
          overlays.push({
            id: `var:${v.label}:targetElementBorder`,
            kind: 'strokeRect',
            x: tNode.x - 2,
            y: tNode.y + ey - 2,
            w: c + 4,
            h: c + 4,
            stroke: theme.RED,
            lineWidth: 5,
            radius: 10,
            alpha: vAlpha
          });
        }
        if (v.flash) {
          overlays.push({ id: `var:${v.label}:fl`, kind: 'circleFlash', x: v.x + c / 2, y: v.y + c / 2, r: 28 });
        }
        if (v.flashCell) {
          overlays.push({ id: `var:${v.label}:flcell`, kind: 'circleFlash', x: v.x + c / 2, y: v.y + c / 2, r: 28 });
        }
        if (v.cross) {
          overlays.push({ id: `var:${v.label}:cr`, kind: 'cross', x: v.x, y: v.y, w: c, h: c });
        }
      }

      // 7. Flashes & crosses
      (s.opSetStructs || []).forEach((st, i) => {
        if (st.flashFirst) {
          overlays.push({ id: `opset:${i}:fl:first`, kind: 'circleFlash', x: st.x + c / 2, y: st.y + c / 2, r: 28 });
        }
        if (st.flashSize) {
          overlays.push({ id: `opset:${i}:fl:size`, kind: 'circleFlash', x: st.x + c / 2, y: st.y + c + c / 2, r: 28 });
        }
      });

      if (s.builderStruct) {
        const bs = s.builderStruct;
        if (bs.flashFirst) {
          overlays.push({ id: 'builder:fl:first', kind: 'circleFlash', x: bs.x + c / 2, y: bs.y + c / 2, r: 28 });
        }
        if (bs.flashLast) {
          overlays.push({ id: 'builder:fl:last', kind: 'circleFlash', x: bs.x + c / 2, y: bs.y + c + c / 2, r: 28 });
        }
        if (bs.flashSize) {
          overlays.push({ id: 'builder:fl:size', kind: 'circleFlash', x: bs.x + c / 2, y: bs.y + 2 * c + c / 2, r: 28 });
        }
        if (s.crossBuilder) {
          overlays.push({ id: 'builder:cross', kind: 'cross', x: bs.x - 125, y: bs.y - 108, w: 205, h: 288 });
        }
      }

      if (s.flashIteratorCurrent && s.iterator) {
        overlays.push({
          id: 'it:cur:flcell',
          kind: 'circleFlash',
          x: s.iterator.x + c / 2,
          y: s.iterator.y + c / 2,
          r: 28
        });
      }

      if (s.flashFirst) {
        overlays.push({ id: 'fl:first', kind: 'circleFlash', x: VISUAL.struct.x + c / 2, y: VISUAL.struct.y + c / 2, r: 28 });
      }
      if (s.flashSize) {
        overlays.push({ id: 'fl:size', kind: 'circleFlash', x: VISUAL.struct.x + c / 2, y: VISUAL.struct.y + c + c / 2, r: 28 });
      }

      for (const n of s.nodes || []) {
        if (n.flashNew) {
          overlays.push({
            id: `fl:new:${n.id}`,
            kind: 'lFlash',
            x: n.x,
            y: n.y,
            cellW: c,
            nodeW: nw,
            elemOffsetY: ey
          });
        }
        if (n.flashElementRef) {
          overlays.push({ id: `fl:elemref:${n.id}`, kind: 'circleFlash', x: n.x + c / 2, y: n.y + c / 2, r: 29 });
        }
        if (n.flashNext || s.flashNext === n.id) {
          overlays.push({ id: `fl:next:${n.id}`, kind: 'circleFlash', x: n.x + c + c / 2, y: n.y + c / 2, r: 29 });
        }
        if (n.flashElement) {
          overlays.push({ id: `fl:elem:${n.id}`, kind: 'boxFlash', x: n.x - 1, y: n.y + ey - 1, w: c, h: c });
        }
        if (n.flashNodeCross) {
          overlays.push({ id: `cr:n:${n.id}`, kind: 'cross', x: n.x, y: n.y, w: nw, h: c });
        }
      }

      if (s.finder) {
        const f = s.finder;
        if (s.flashFinderPrev) overlays.push({ id: 'fl:fp', kind: 'circleFlash', x: f.x + c / 2, y: f.y + c / 2, r: 28 });
        if (s.flashFinderCur) overlays.push({ id: 'fl:fc', kind: 'circleFlash', x: f.x + c / 2, y: f.y + c + c / 2, r: 28 });
        if (s.flashFinderFound) overlays.push({ id: 'fl:ff', kind: 'circleFlash', x: f.x + c / 2, y: f.y + 2 * c + c / 2, r: 28 });
      }

      const kindOrder = { record: 0, pointer: 1, connector: 2, dot: 3 };
      const sortLayer = arr => [...arr].sort((p, q) => kindOrder[p.kind] - kindOrder[q.kind]);
      const drawOrder = [...sortLayer(backDrawOrder), ...sortLayer(frontDrawOrder)];

      return {
        records,
        pointers,
        connectors,
        dots,
        overlays,
        drawOrder,
        animated: hasActiveFlash(s),
        bounds: (b ? snapB.resolved.bounds : snapA.resolved.bounds) || domain.SortedLinkedSetLayout.getBounds(null)
      };
    }
  };

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = SortedLinkedSetSceneCompiler;
  domain.SortedLinkedSetSceneCompiler = SortedLinkedSetSceneCompiler;
})(globalThis);
