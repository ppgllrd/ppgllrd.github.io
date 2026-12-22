(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const ul = (domains.unrolledlinkedlist = domains.unrolledlinkedlist || {});

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function roleToFlags(role) {
    return {
      isRed: role === 'DELETE' || role === 'red',
      isGreen: role === 'NEW' || role === 'FOUND' || role === 'green',
      isWarm: role === 'ACTIVE' || role === 'SPLIT' || role === 'SHIFT' || role === 'COPY' || role === 'warm',
      isMerge: role === 'MERGE',
      flash: false
    };
  }

  function isIteratorId(id) {
    return typeof id === 'string' && (id.includes('iterator') || id.startsWith('val:iter:'));
  }

  function buildDrawOrder(scene) {
    const records = scene.records || [];
    const pointers = scene.pointers || [];
    const connectors = scene.connectors || [];
    const dots = scene.dots || [];
    const order = [];
    const iterOrder = [];

    for (const r of records) (isIteratorId(r.id) ? iterOrder : order).push({ kind: 'record', value: r });
    for (const p of pointers) (isIteratorId(p.id) ? iterOrder : order).push({ kind: 'pointer', value: p });
    for (const c of connectors) (isIteratorId(c.id) ? iterOrder : order).push({ kind: 'connector', value: c });
    for (const d of dots) (isIteratorId(d.id) ? iterOrder : order).push({ kind: 'dot', value: d });

    return order.concat(iterOrder);
  }

  function pointerColorForRole(theme, role) {
    if (role === 'DELETE' || role === 'red') return theme.RED;
    if (role === 'NEW' || role === 'FOUND' || role === 'green') return theme.GREEN;
    if (role === 'ACTIVE' || role === 'SPLIT' || role === 'SHIFT' || role === 'COPY' || role === 'warm') return theme.DANGLING;
    return theme.PTR_BLUE;
  }

  function explicitArrowColor(theme, role) {
    if (role === 'green') return theme.GREEN;
    if (role === 'red') return theme.RED;
    return theme.PTR_BLUE;
  }

  function indexById(arr) {
    return new Map((arr || []).filter(item => item && item.id != null).map(item => [item.id, item]));
  }

  /**
   * Resample any polyline to `count` points so arrows with different vertex counts
   * (e.g. single-node 3-point 45° elbow <-> multi-node 5-point bus) morph smoothly!
   */
  function resamplePoints(pts, count) {
    if (!Array.isArray(pts) || pts.length === 0) return [];
    if (pts.length === count) return pts.map(p => ({ x: p.x, y: p.y }));
    const segLens = [0];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      segLens.push(total);
    }
    if (total < 0.001) return Array.from({ length: count }, () => ({ x: pts[0].x, y: pts[0].y }));
    const out = [];
    for (let k = 0; k < count; k++) {
      const targetDist = (k / (count - 1)) * total;
      let idx = 1;
      while (idx < segLens.length - 1 && segLens[idx] < targetDist) idx++;
      const d0 = segLens[idx - 1];
      const d1 = segLens[idx];
      const localT = d1 - d0 > 0.0001 ? (targetDist - d0) / (d1 - d0) : 0;
      out.push({
        x: lerp(pts[idx - 1].x, pts[idx].x, localT),
        y: lerp(pts[idx - 1].y, pts[idx].y, localT)
      });
    }
    return out;
  }

  function interpolateOverlayList(listA, listB, t) {
    const mapA = indexById(listA);
    const mapB = indexById(listB);
    const out = [];
    for (const id of new Set([...mapA.keys(), ...mapB.keys()])) {
      const a = mapA.get(id);
      const b = mapB.get(id);
      if (a && b) {
        const merged = { ...b };
        if (Number.isFinite(a.x) && Number.isFinite(b.x)) merged.x = lerp(a.x, b.x, t);
        if (Number.isFinite(a.y) && Number.isFinite(b.y)) merged.y = lerp(a.y, b.y, t);
        if (Number.isFinite(a.w) && Number.isFinite(b.w)) merged.w = lerp(a.w, b.w, t);
        if (Number.isFinite(a.h) && Number.isFinite(b.h)) merged.h = lerp(a.h, b.h, t);
        merged.alpha = lerp(a.alpha ?? 1, b.alpha ?? 1, t);
        out.push(merged);
      } else if (b) {
        out.push({ ...b, alpha: (b.alpha ?? 1) * Math.min(1, t * 1.6) });
      } else if (a && t < 0.88) {
        out.push({ ...a, alpha: (a.alpha ?? 1) * Math.max(0, 1 - t * 1.25) });
      }
    }
    return out;
  }

  function connectorEndpoints(conn) {
    if (!conn) return null;
    if (Array.isArray(conn.points) && conn.points.length >= 2) {
      const p0 = conn.points[0];
      const p1 = conn.points[conn.points.length - 1];
      return { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y };
    }
    if (Number.isFinite(conn.x1) && Number.isFinite(conn.y1) && Number.isFinite(conn.x2) && Number.isFinite(conn.y2)) {
      return { x1: conn.x1, y1: conn.y1, x2: conn.x2, y2: conn.y2 };
    }
    return null;
  }

  function sameEndpoints(cA, cB, tol = 3.0) {
    const eA = connectorEndpoints(cA);
    const eB = connectorEndpoints(cB);
    if (!eA || !eB) return false;
    return (
      Math.hypot(eA.x1 - eB.x1, eA.y1 - eB.y1) <= tol &&
      Math.hypot(eA.x2 - eB.x2, eA.y2 - eB.y2) <= tol
    );
  }

  function interpolatePair(a, b, t) {
    const item = { ...b, alpha: lerp(a.alpha ?? 1, b.alpha ?? 1, t) };
    if (Array.isArray(a.points) && Array.isArray(b.points)) {
      const n = Math.max(a.points.length, b.points.length);
      const pA = resamplePoints(a.points, n);
      const pB = resamplePoints(b.points, n);
      item.points = pB.map((ptB, i) => ({
        x: lerp(pA[i].x, ptB.x, t),
        y: lerp(pA[i].y, ptB.y, t)
      }));
      if (Number.isFinite(a.cornerRadius) && Number.isFinite(b.cornerRadius)) {
        item.cornerRadius = lerp(a.cornerRadius, b.cornerRadius, t);
      }
    } else {
      if (Number.isFinite(a.x1) && Number.isFinite(b.x1)) item.x1 = lerp(a.x1, b.x1, t);
      if (Number.isFinite(a.y1) && Number.isFinite(b.y1)) item.y1 = lerp(a.y1, b.y1, t);
      if (Number.isFinite(a.x2) && Number.isFinite(b.x2)) item.x2 = lerp(a.x2, b.x2, t);
      if (Number.isFinite(a.y2) && Number.isFinite(b.y2)) item.y2 = lerp(a.y2, b.y2, t);
    }
    return item;
  }

  function sameOrigin(cA, cB, tol = 3.0) {
    const eA = connectorEndpoints(cA);
    const eB = connectorEndpoints(cB);
    if (!eA || !eB) return false;
    return Math.hypot(eA.x1 - eB.x1, eA.y1 - eB.y1) <= tol;
  }

  function interpolateConnectorList(listA, listB, t, dotsA, dotsB) {
    const mapA = indexById(listA);
    const mapB = indexById(listB);
    const matchedA = new Set();
    const matchedB = new Set();
    const out = [];

    // Pass 1: exact ID matches
    for (const [id, b] of mapB.entries()) {
      if (mapA.has(id)) {
        matchedA.add(id);
        matchedB.add(id);
        out.push(interpolatePair(mapA.get(id), b, t));
      }
    }

    // Pass 2: match unchanged arrows whose ID swapped (e.g. ull-elemArrow <-> ull-refArrow)
    // so reading a reference turns it green in place instead of growing from null!
    for (const [idB, b] of mapB.entries()) {
      if (matchedB.has(idB)) continue;
      for (const [idA, a] of mapA.entries()) {
        if (matchedA.has(idA)) continue;
        if (sameEndpoints(a, b)) {
          matchedA.add(idA);
          matchedB.add(idB);
          out.push(interpolatePair(a, b, t));
          break;
        }
      }
    }

    // Pass 2b: match reassigned arrows originating from the SAME source dot (e.g. array shift
    // or setAt overwriting a slot reference) so the arrow sweeps directly from the old target
    // to the new target without shrinking to null first!
    for (const [idB, b] of mapB.entries()) {
      if (matchedB.has(idB)) continue;
      for (const [idA, a] of mapA.entries()) {
        if (matchedA.has(idA)) continue;
        if (sameOrigin(a, b)) {
          matchedA.add(idA);
          matchedB.add(idB);
          out.push(interpolatePair(a, b, t));
          break;
        }
      }
    }

    // Pass 3: genuinely new connectors grow from origin
    for (const [idB, b] of mapB.entries()) {
      if (matchedB.has(idB)) continue;
      const alphaIn = Math.min(1, t * 1.5);
      if (b.route === 'polyline' && Array.isArray(b.points) && b.points.length > 0) {
        const origin = b.points[0];
        out.push({
          ...b,
          points: b.points.map(pt => ({ x: lerp(origin.x, pt.x, t), y: lerp(origin.y, pt.y, t) })),
          alpha: (b.alpha ?? 1) * alphaIn
        });
      } else if (Number.isFinite(b.x1) && Number.isFinite(b.x2)) {
        out.push({
          ...b,
          x2: lerp(b.x1, b.x2, t),
          y2: lerp(b.y1, b.y2, t),
          alpha: (b.alpha ?? 1) * alphaIn
        });
      } else {
        out.push({ ...b, alpha: (b.alpha ?? 1) * alphaIn });
      }
    }

    // Pass 4: genuinely removed connectors retract/fade out
    if (t < 0.92) {
      for (const [idA, a] of mapA.entries()) {
        if (matchedA.has(idA)) continue;
        const alphaOut = Math.max(0, 1 - t * 1.25);
        const startPt =
          Array.isArray(a.points) && a.points.length > 0
            ? a.points[0]
            : { x: a.x1, y: a.y1 };
        const hasSourceDotInB = (() => {
          for (const dA of dotsA.values()) {
            if (Math.hypot(dA.x - startPt.x, dA.y - startPt.y) <= 2.5) {
              return dotsB.has(dA.id);
            }
          }
          return false;
        })();
        if (hasSourceDotInB && a.route === 'polyline' && Array.isArray(a.points) && a.points.length > 0) {
          const origin = a.points[0];
          out.push({
            ...a,
            points: a.points.map(pt => ({ x: lerp(pt.x, origin.x, t), y: lerp(pt.y, origin.y, t) })),
            alpha: (a.alpha ?? 1) * alphaOut
          });
        } else if (hasSourceDotInB && Number.isFinite(a.x1) && Number.isFinite(a.x2)) {
          out.push({
            ...a,
            x2: lerp(a.x2, a.x1, t),
            y2: lerp(a.y2, a.y1, t),
            alpha: (a.alpha ?? 1) * alphaOut
          });
        } else {
          out.push({ ...a, alpha: (a.alpha ?? 1) * alphaOut });
        }
      }
    }
    return out;
  }

  function inlineValPos(rec) {
    if (!rec || !Array.isArray(rec.cells) || rec.cells.length < 2) return null;
    if (typeof rec.id !== 'string' || !rec.id.startsWith('ull-cell:')) return null;
    const vc = rec.cells.find(cell => cell && (cell.offsetY ?? 0) > 10);
    if (!vc) return null;
    return { x: rec.x + (vc.offsetX ?? 0), y: rec.y + (vc.offsetY ?? 0) };
  }

  function matchesInlineVal(objRec, recMap, tol = 3.0) {
    if (!objRec || typeof objRec.id !== 'string' || !objRec.id.startsWith('ull-obj:')) return false;
    for (const rec of recMap.values()) {
      const pos = inlineValPos(rec);
      if (pos && Math.hypot(pos.x - objRec.x, pos.y - objRec.y) <= tol) {
        return true;
      }
    }
    return false;
  }

  function interpolateUnrolledScenes(a, b, t) {
    const recA = indexById(a.records);
    const recB = indexById(b.records);
    const records = [];
    for (const id of new Set([...recA.keys(), ...recB.keys()])) {
      const x = recA.get(id);
      const y = recB.get(id);
      if (x && y) {
        records.push({
          ...y,
          x: lerp(x.x, y.x, t),
          y: lerp(x.y, y.y, t),
          scale: lerp(x.scale ?? 1, y.scale ?? 1, t),
          alpha: lerp(x.alpha ?? 1, y.alpha ?? 1, t)
        });
      } else if (y) {
        // Keep floating value boxes solid when lifted directly from an inline slot at the same position
        const keepSolid = matchesInlineVal(y, recA);
        records.push({ ...y, alpha: keepSolid ? (y.alpha ?? 1) : (y.alpha ?? 1) * Math.min(1, t * 1.55) });
      } else if (x && t < 0.88) {
        // Avoid double-fading when settling back into an inline slot at the same position
        if (!matchesInlineVal(x, recB)) {
          records.push({ ...x, alpha: (x.alpha ?? 1) * Math.max(0, 1 - t * 1.2) });
        }
      }
    }

    const ptrA = indexById(a.pointers);
    const ptrB = indexById(b.pointers);
    const pointers = [];
    for (const id of new Set([...ptrA.keys(), ...ptrB.keys()])) {
      const x = ptrA.get(id);
      const y = ptrB.get(id);
      if (x && y) {
        pointers.push({
          ...y,
          x: lerp(x.x, y.x, t),
          y: lerp(x.y, y.y, t),
          alpha: lerp(x.alpha ?? 1, y.alpha ?? 1, t)
        });
      } else if (y) {
        pointers.push({ ...y, alpha: (y.alpha ?? 1) * Math.min(1, t * 1.55) });
      } else if (x && t < 0.88) {
        pointers.push({ ...x, alpha: (x.alpha ?? 1) * Math.max(0, 1 - t * 1.25) });
      }
    }

    const dotA = indexById(a.dots);
    const dotB = indexById(b.dots);
    const dots = [];
    for (const id of new Set([...dotA.keys(), ...dotB.keys()])) {
      const x = dotA.get(id);
      const y = dotB.get(id);
      if (x && y) {
        dots.push({
          ...y,
          x: lerp(x.x, y.x, t),
          y: lerp(x.y, y.y, t),
          r: lerp(x.r ?? y.r, y.r, t),
          alpha: lerp(x.alpha ?? 1, y.alpha ?? 1, t)
        });
      } else if (y) {
        dots.push({ ...y, alpha: (y.alpha ?? 1) * Math.min(1, t * 1.55) });
      } else if (x && t < 0.88) {
        dots.push({ ...x, alpha: (x.alpha ?? 1) * Math.max(0, 1 - t * 1.25) });
      }
    }

    const connectors = interpolateConnectorList(a.connectors, b.connectors, t, dotA, dotB);
    const backConnectors = interpolateConnectorList(a.backConnectors, b.backConnectors, t, dotA, dotB);
    const overlays = interpolateOverlayList(a.overlays, b.overlays, t);
    const screenOverlays = t > 0.35 ? b.screenOverlays || [] : a.screenOverlays || [];

    const out = {
      guides: b.guides || a.guides,
      backConnectors,
      records,
      pointers,
      connectors,
      dots,
      overlays,
      screenOverlays,
      animated: Boolean(
        a.animated ||
          b.animated ||
          overlays.some(o => o.kind === 'circleFlash' || o.kind === 'boxFlash' || o.kind === 'cross')
      ),
      bounds: b.bounds || a.bounds
    };
    out.drawOrder = buildDrawOrder(out);
    return out;
  }

  function compileSingleScene(snap, ctx, S) {
    const vp = core.visualPrimitives;
    const vc = core.visualComponents;
    const c = S.cell; // 58
    const r = S.radius; // 7
    const dotR = S.dotR; // 7.5
    const lw = S.stroke.normalWidth; // 3
    const head = S.stroke.arrowHeadLength; // 16

    const { theme, viewOpts, hoveredRecordId } = ctx;
    const scene = core.createSceneCanvas();
    if (!snap || !snap.state) return scene.build({ bounds: ul.UnrolledLinkedListLayout.getBounds(null) });

    const st = snap.state;
    const res = snap.resolved || ul.UnrolledLinkedListLayout.resolve(snap, viewOpts);
    const meta = snap.meta || {};
    const showGlobalIdx = viewOpts?.showGlobalIdx !== false;

    const nodeRoles = meta.nodeRoles || {};
    const cellRoles = meta.cellRoles || {};
    const ptrRoles = meta.ptrRoles || {};
    const structRoles = meta.structRoles || {};

    const hideSet = new Set(meta.hideSlots || []);
    const nullSet = new Set(meta.nullSlots || []);
    const crossObjSet = new Set(meta.crossObjIds || []);
    const crossNodeSet = new Set(meta.crossNodeIds || []);
    const flashDotSet = new Set(meta.flashRefDots || []);
    const flashCellSet = new Set(meta.flashCellKeys || []);
    const flashObjSet = new Set(meta.flashObjIds || []);
    const flashStructDotSet = new Set(meta.flashStructDots || []);
    const flashNodeNextDotSet = new Set(meta.flashNodeNextDots || []);
    const flashCountSet = new Set(meta.flashCountNodeIds || []);
    const flashPtrSet = new Set(meta.flashPtrIds || []);
    const crossPtrSet = new Set(meta.crossPtrIds || []);

    // 1. Canonical bottom sequence ribbon (Iterator, get, find, remove)
    if (Array.isArray(meta.sequence) && meta.sequence.length > 0) {
      scene.screenOverlays.push({
        kind: 'sequenceRibbon',
        label: meta.sequenceLabel || 'Iterator:',
        sequence: meta.sequence,
        highlightLast: meta.sequenceHighlightLast !== false
      });
    }

    // 2. Canonical Java header struct (`list` purple handle -> first, last, size, cap)
    const firstNl = meta.nullFirst
      ? null
      : (meta.firstNodeId != null ? res.nodeLayouts.find(nl => nl.id === meta.firstNodeId) : res.nodeLayouts[0]) || null;
    const lastNl = meta.nullLast
      ? null
      : (meta.lastNodeId != null ? res.nodeLayouts.find(nl => nl.id === meta.lastNodeId) : res.nodeLayouts[res.nodeLayouts.length - 1]) || null;
    const firstFlags = roleToFlags(structRoles.first);
    const lastFlags = roleToFlags(structRoles.last);
    const sizeFlags = roleToFlags(structRoles.size);
    const capFlags = roleToFlags(structRoles.cap);
    const displaySize = meta.displaySize !== undefined ? meta.displaySize : (st.size ?? 0);

    const structDotX = res.structX + S.cellCenter;
    const firstRowCy = res.structY + S.cellCenter;
    const lastRowCy = res.structY + S.struct.rowStep + S.cellCenter;
    let lastPoints = null;
    if (lastNl) {
      if (res.nodeLayouts.length === 1) {
        // Single node: horizontal out of `last`, circular elbow, exact 45° angle up to left edge of Node #1
        const tx = lastNl.x;
        const ty = lastNl.y + c * 0.75;
        const dy = lastRowCy - ty;
        const elbowX = tx - dy;
        lastPoints = [
          { x: structDotX, y: lastRowCy },
          { x: elbowX, y: lastRowCy },
          { x: tx, y: ty }
        ];
      } else {
        // Rise up beneath `count` cell (no value box underneath `count`/`next`) so `last` clears all elements!
        const tx = lastNl.countBox.cx;
        const ty = lastNl.y + lastNl.h;
        const dropX = (res.nodeLayouts[0] ? res.nodeLayouts[0].x : res.firstNodeX) - 97;
        lastPoints = [
          { x: structDotX, y: lastRowCy },
          { x: dropX, y: lastRowCy },
          { x: dropX, y: res.busY },
          { x: tx, y: res.busY },
          { x: tx, y: ty }
        ];
      }
    }

    vc.createStructPanel(theme, scene, {
      prefix: 'struct',
      x: res.structX,
      y: res.structY,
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
      fields: [
        {
          key: 'first',
          label: 'first',
          kind: 'ptr',
          externalDot: true,
          isRed: firstFlags.isRed,
          isGreen: firstFlags.isGreen,
          target: firstNl ? { x: firstNl.x, y: firstNl.cy } : null,
          flash: false,
          flashId: 'flash:first'
        },
        {
          key: 'last',
          label: 'last',
          kind: 'ptr',
          externalDot: true,
          isRed: lastFlags.isRed,
          isGreen: lastFlags.isGreen,
          points: lastPoints,
          cornerRadius: S.stroke.cornerRadius,
          flash: false,
          flashId: 'flash:last'
        },
        {
          key: 'size',
          label: 'size',
          kind: 'val',
          value: displaySize,
          valueType: 'int',
          baseFontSize: 30,
          fontMode: 'ratio',
          isRed: sizeFlags.isRed,
          flash: false,
          flashId: 'flash:size'
        },
        {
          key: 'cap',
          label: 'cap',
          kind: 'val',
          value: st.capacity ?? ul.DEFAULT_CAPACITY,
          valueType: 'int',
          baseFontSize: 30,
          fontMode: 'ratio',
          isRed: capFlags.isRed,
          flash: false,
          flashId: 'flash:cap'
        }
      ]
    });

    if (flashStructDotSet.has('first')) {
      scene.addOverlay(
        vp.flashOverlay('circleFlash', { id: 'flash:structDot:first', x: structDotX, y: firstRowCy, r: S.flashRadius })
      );
    }
    if (flashStructDotSet.has('last')) {
      scene.addOverlay(
        vp.flashOverlay('circleFlash', { id: 'flash:structDot:last', x: structDotX, y: lastRowCy, r: S.flashRadius })
      );
    }
    if (flashStructDotSet.has('size')) {
      const sizeRowCy = res.structY + 2 * S.struct.rowStep + S.cellCenter;
      scene.addOverlay(
        vp.flashOverlay('circleFlash', { id: 'flash:structDot:size', x: structDotX, y: sizeRowCy, r: S.flashRadius })
      );
    }

    const nodeLayoutMap = new Map();
    const slotCenterMap = new Map();
    const objPosMap = new Map();

    // 3. Chunk nodes
    for (let ni = 0; ni < res.nodeLayouts.length; ni++) {
      const nl = res.nodeLayouts[ni];
      const node = st.nodes[ni];
      if (!node) continue;
      nodeLayoutMap.set(node.id, nl);

      const nRole = nodeRoles[node.id];
      const nFlags = roleToFlags(nRole);

      const metaCenterX = (nl.countBox.x + nl.nextBox.x + nl.nextBox.w) / 2;
      scene.addOverlay(
        vp.textLabel({
          id: `ull-node-lbl:${node.id}`,
          text: `Node #${node.id}`,
          x: metaCenterX,
          y: nl.y - 33,
          font: `700 13px ${vp.FONT_CODE}`,
          color: nRole ? pointerColorForRole(theme, nRole) : theme.TEXT_MUTED,
          align: 'center',
          baseline: 'alphabetic'
        })
      );

      if (nRole) {
        scene.addOverlay(
          vp.flashOverlay('strokeRect', {
            id: `ull-node-hl:${node.id}`,
            x: nl.x - 4,
            y: nl.y - 4,
            w: nl.w + 8,
            h: c + 8,
            stroke: pointerColorForRole(theme, nRole),
            lineWidth: 2.8,
            radius: 10
          })
        );
      }

      for (const sl of nl.slots) {
        const sKey = ul.cellKey(node.id, sl.slot);
        slotCenterMap.set(sKey, { x: sl.x, y: sl.y, cx: sl.cx, cy: sl.cy, elemY: sl.elemY });

        const rawVal = sl.slot < node.count ? node.elements[sl.slot] : null;
        const isOccupied = rawVal !== null && rawVal !== undefined;
        const isHidden = hideSet.has(sKey);
        const isForcedNull = nullSet.has(sKey);
        const showDefaultInline = isOccupied && !isHidden && !isForcedNull;
        const hasExternalDot = showDefaultInline || (isHidden && !isForcedNull);

        const cRole = cellRoles[sKey];
        const cFlags = roleToFlags(cRole);
        const refColor = pointerColorForRole(theme, cRole);
        const recId = `ull-cell:${node.id}:${sl.slot}`;
        const isHovered = hoveredRecordId === recId;

        const ptrCell = vp.pointerCell(theme, {
          offsetX: 0,
          offsetY: 0,
          w: c,
          h: c,
          radius: r,
          fill: cFlags.isWarm ? theme.WARM_CELL_BG : theme.NODE_PTR_BG,
          showDot: true,
          dotColor: refColor,
          dotR,
          externalDot: hasExternalDot,
          topLabel: {
            text: String(sl.slot),
            offsetX: 0,
            offsetY: 10,
            font: S.fonts.indexLabel,
            color: theme.TEXT_DARK,
            baseline: 'alphabetic'
          }
        });

        const cells = [ptrCell];
        const hitBoxes = [{ shape: 'rect', x: 0, y: 0, w: c, h: c }];
        const elemOffsetY = res.elemOffsetY ?? Math.abs(S.elemOffsetY);

        if (showDefaultInline) {
          const valCell = vp.valueCell(theme, {
            offsetX: 0,
            offsetY: elemOffsetY,
            w: c,
            h: c,
            radius: r,
            value: rawVal,
            valueType: 'int',
            isWrite: cFlags.isRed,
            isWarm: cFlags.isWarm,
            baseFontSize: 28,
            fontMode: 'linked',
            textOffsetY: 1
          });
          cells.unshift(valCell);
          hitBoxes.push({ shape: 'rect', x: 0, y: elemOffsetY, w: c, h: c });
        }

        if (isHovered && showDefaultInline) {
          scene.addOverlay(
            vp.flashOverlay('strokeRect', {
              id: `hover:slot:${node.id}:${sl.slot}`,
              x: sl.x - 2,
              y: sl.y - 2,
              w: c + 4,
              h: c + 4,
              stroke: theme.RING_FOCUS,
              lineWidth: 2.5,
              radius: 9
            })
          );
          scene.addOverlay(
            vp.flashOverlay('strokeRect', {
              id: `hover:elem:${node.id}:${sl.slot}`,
              x: sl.x - 2,
              y: sl.elemY - 2,
              w: c + 4,
              h: c + 4,
              stroke: theme.RING_FOCUS,
              lineWidth: 2.5,
              radius: 9
            })
          );
        }

        scene.addRecord(
          vp.recordBox({
            id: recId,
            entityId: isOccupied ? `g:${sl.globalIdx}` : `empty:${node.id}:${sl.slot}`,
            payload: {
              nodeId: node.id,
              nodeIdx: ni,
              slot: sl.slot,
              globalIdx: sl.globalIdx,
              value: rawVal,
              isOccupied
            },
            interactive: isOccupied,
            x: sl.x,
            y: sl.y,
            w: c,
            h: c,
            hitBoxes,
            tooltip: showDefaultInline
              ? {
                  text: `index ${sl.globalIdx} | Node #${node.id}[${sl.slot}] -> ${rawVal} (click to load)`,
                  color: theme.PTR_BLUE,
                  anchorY: sl.elemY + c + 12
                }
              : null,
            cells
          })
        );

        if (showGlobalIdx && isOccupied) {
          scene.addOverlay(
            vp.textLabel({
              id: `ull-gidx:${node.id}:${sl.slot}`,
              text: `[${sl.globalIdx}]`,
              x: sl.cx,
              y: sl.y - 33,
              font: `700 13px ${vp.FONT_CODE}`,
              color: theme.PTR_BLUE,
              align: 'center',
              baseline: 'alphabetic'
            })
          );
        }

        if (showDefaultInline) {
          scene.addConnector(
            vp.pointerArrow({
              id: `ull-elemArrow:${node.id}:${sl.slot}`,
              x1: sl.cx,
              y1: sl.cy,
              x2: sl.cx,
              y2: sl.elemY,
              color: refColor,
              lineWidth: cFlags.isGreen || cFlags.isRed ? S.stroke.highlightWidth : lw,
              head
            })
          );
          scene.addDot(
            vp.pointerDot({
              id: `dot:ull-ref:${sKey}`,
              x: sl.cx,
              y: sl.cy,
              r: dotR,
              color: refColor
            })
          );
        }

        if (flashCellSet.has(sKey)) {
          scene.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `flash:cell:${node.id}:${sl.slot}`,
              x: sl.x,
              y: showDefaultInline ? sl.elemY : sl.y,
              w: c,
              h: c
            })
          );
        }
        if (cFlags.isRed && showDefaultInline) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `cross:cell:${node.id}:${sl.slot}`,
              x: sl.x,
              y: sl.elemY,
              w: c,
              h: c
            })
          );
        }
        if (flashDotSet.has(sKey)) {
          scene.addOverlay(
            vp.flashOverlay('circleFlash', { id: `flash:dot:${sKey}`, x: sl.cx, y: sl.cy, r: S.flashRadius })
          );
        }
      }

      // count field
      const countCell = vp.valueCell(theme, {
        offsetX: 0,
        offsetY: 0,
        w: c,
        h: c,
        radius: r,
        value: node.count,
        valueType: 'int',
        isWrite: nRole === 'DELETE',
        baseFontSize: 30,
        fontMode: 'ratio',
        textOffsetY: 1,
        topLabel: {
          text: 'count',
          offsetX: 0,
          offsetY: 10,
          font: `600 13px ${vp.FONT_CODE}`,
          color: theme.TEXT_MUTED,
          baseline: 'alphabetic'
        }
      });
      scene.addRecord(
        vp.recordBox({
          id: `ull-cnt:${node.id}`,
          x: nl.countBox.x,
          y: nl.countBox.y,
          w: c,
          h: c,
          interactive: false,
          cells: [countCell]
        })
      );
      if (flashCountSet.has(node.id)) {
        scene.addOverlay(
          vp.flashOverlay('circleFlash', {
            id: `flash:count:${node.id}`,
            x: nl.countBox.cx,
            y: nl.countBox.cy,
            r: S.flashRadius
          })
        );
      }

      // next field
      const uninitNextSet = new Set(meta.uninitNextNodeIds || []);
      const detourNextSet = new Set(meta.detourNextNodeIds || []);
      const nodeNextTargets = meta.nodeNextTargets || null;
      const isNextUninit = uninitNextSet.has(node.id);
      const pRole = ptrRoles[node.id];
      const pColor = pointerColorForRole(theme, pRole);
      const nextCell = vp.pointerCell(theme, {
        offsetX: 0,
        offsetY: 0,
        w: c,
        h: c,
        radius: r,
        fill: theme.NODE_PTR_BG,
        state: isNextUninit ? 'uninitialized' : 'active',
        showDot: !isNextUninit,
        dotColor: pColor,
        dotR,
        externalDot: !isNextUninit,
        topLabel: {
          text: 'next',
          offsetX: 0,
          offsetY: 10,
          font: `600 13px ${vp.FONT_CODE}`,
          color: theme.TEXT_MUTED,
          baseline: 'alphabetic'
        }
      });
      scene.addRecord(
        vp.recordBox({
          id: `ull-nxt:${node.id}`,
          x: nl.nextBox.x,
          y: nl.nextBox.y,
          w: c,
          h: c,
          interactive: false,
          cells: [nextCell]
        })
      );

      let nextTargetNl = null;
      if (!isNextUninit) {
        if (nodeNextTargets && Object.prototype.hasOwnProperty.call(nodeNextTargets, node.id)) {
          const explicitTargetId = nodeNextTargets[node.id];
          nextTargetNl = explicitTargetId != null ? res.nodeLayouts.find(cand => cand.id === explicitTargetId) || null : null;
        } else if (ni < res.nodeLayouts.length - 1) {
          nextTargetNl = res.nodeLayouts[ni + 1];
        }
      }

      if (nextTargetNl) {
        const useDetour = detourNextSet.has(node.id);
        scene.addConnector(
          vp.pointerArrow({
            id: `ull-link:${node.id}`,
            x1: nl.nextBox.dotX,
            y1: nl.nextBox.dotY,
            x2: nextTargetNl.x,
            y2: nextTargetNl.cy,
            detourAmount: useDetour ? 1 : 0,
            detourOffset: S.stroke.detourOffset,
            detourMode: 'polyline',
            cornerRadius: S.stroke.cornerRadius,
            color: pColor,
            lineWidth: pRole ? S.stroke.highlightWidth : lw,
            head
          })
        );
      }
      if (!isNextUninit) {
        scene.addDot(
          vp.pointerDot({
            id: `dot:ull-nxt:${node.id}`,
            x: nl.nextBox.dotX,
            y: nl.nextBox.dotY,
            r: dotR,
            color: pColor
          })
        );
      }
      if (flashNodeNextDotSet.has(node.id)) {
        scene.addOverlay(
          vp.flashOverlay('circleFlash', {
            id: `flash:nxtDot:${node.id}`,
            x: nl.nextBox.dotX,
            y: nl.nextBox.dotY,
            r: S.flashRadius
          })
        );
      }
      if (crossNodeSet.has(node.id)) {
        scene.addOverlay(
          vp.flashOverlay('cross', {
            id: `cross:node:${node.id}`,
            x: nl.x,
            y: nl.y,
            w: nl.w,
            h: c
          })
        );
      }
    }

    // 4. Explicit floating value objects
    for (const obj of meta.objBoxes || []) {
      const anchorKey = ul.cellKey(obj.anchorNodeId, obj.anchorSlot);
      const anchor = slotCenterMap.get(anchorKey);
      if (!anchor) continue;
      const ox = anchor.x + (obj.offsetX ?? 0);
      const oy = anchor.elemY + (obj.offsetY ?? 0);
      scene.addRecord(
        vp.standaloneValueBox(theme, {
          id: `ull-obj:${obj.id}`,
          x: ox,
          y: oy,
          w: c,
          h: c,
          radius: r,
          value: obj.value,
          valueType: 'int',
          baseFontSize: 28,
          fontMode: 'linked',
          textOffsetY: 1
        })
      );
      objPosMap.set(obj.id, { x: ox, y: oy, cx: ox + c / 2, topY: oy, bottomY: oy + c });
      if (flashObjSet.has(obj.id)) {
        scene.addOverlay(vp.flashOverlay('boxFlash', { id: `flash:obj:${obj.id}`, x: ox, y: oy, w: c, h: c }));
      }
      if (crossObjSet.has(obj.id)) {
        scene.addOverlay(vp.flashOverlay('cross', { id: `cross:obj:${obj.id}`, x: ox, y: oy, w: c, h: c }));
      }
    }

    // 5. Explicit reference arrows
    const drawnRefDots = new Set();
    for (let ai = 0; ai < (meta.refArrows || []).length; ai++) {
      const ref = meta.refArrows[ai];
      const srcKey = ul.cellKey(ref.fromNodeId, ref.fromSlot);
      const src = slotCenterMap.get(srcKey);
      const dst = objPosMap.get(ref.objId);
      if (!src || !dst) continue;
      const arrowCol = explicitArrowColor(theme, ref.role);
      scene.addConnector(
        vp.pointerArrow({
          id: `ull-refArrow:${srcKey}:${ref.objId}`,
          x1: src.cx,
          y1: src.cy,
          x2: dst.cx,
          y2: dst.topY,
          color: arrowCol,
          lineWidth: ref.role === 'green' || ref.role === 'red' ? S.stroke.highlightWidth : lw,
          head
        })
      );
      if (!drawnRefDots.has(srcKey)) {
        drawnRefDots.add(srcKey);
        scene.addDot(vp.pointerDot({ id: `dot:ull-ref:${srcKey}`, x: src.cx, y: src.cy, r: dotR, color: arrowCol }));
      }
    }

    for (const sKey of hideSet) {
      if (nullSet.has(sKey) || drawnRefDots.has(sKey)) continue;
      const src = slotCenterMap.get(sKey);
      if (!src) continue;
      scene.addDot(vp.pointerDot({ id: `dot:ull-ref:${sKey}`, x: src.cx, y: src.cy, r: dotR, color: theme.PTR_BLUE }));
    }

    // 6. Local pointer variables (`previous`, `current`, `next`, `newNode`) — lane ABOVE nodes, labels TOP, ZERO overlap!
    const auxPtrs = Array.isArray(meta.auxPtrs) ? meta.auxPtrs : [];
    const usedX = [];
    const sideOffset = c + 6; // Right edge sits 6px left of node start
    const pairSpacing = c + 54; // 112px center-to-center so `"previous"` and `"current"` labels never overlap
    for (const p of auxPtrs) {
      const targetNl = p.nodeId != null && !p.uninit ? nodeLayoutMap.get(p.nodeId) : null;
      const anchorNl = p.anchorNodeId != null ? nodeLayoutMap.get(p.anchorNodeId) : targetNl;
      let px;
      if (p.slotPos === 'initPrev') {
        px = res.firstNodeX - sideOffset - pairSpacing;
      } else if (p.slotPos === 'initCur') {
        px = res.firstNodeX - sideOffset; // Exact post-init X beside `previous` — ZERO shift when `current` is initialized!
      } else if (anchorNl) {
        px = anchorNl.x - sideOffset;
      } else {
        px = res.firstNodeX - sideOffset + (p.id === 'current' ? 0 : -pairSpacing);
      }
      // Guarantee horizontal separation so top labels (`previous`, `current`, `next`, `newNode`) never collide
      while (usedX.some(ux => Math.abs(ux - px) < c + 50)) {
        px += pairSpacing;
      }
      usedX.push(px);

      const py = res.ptrRowY;
      const col = pointerColorForRole(theme, p.role);
      const targetPt = targetNl ? { x: targetNl.x, y: targetNl.y } : null;

      scene.addBundle(
        vp.pointerVariable(theme, {
          id: `auxptr:${p.id}`,
          arrowId: `auxptr:${p.id}:arrow`,
          dotId: `dot:auxptr:${p.id}`,
          variant: 'var',
          label: p.label,
          labelPosition: 'top',
          labelOffsetX: c / 2,
          labelOffsetY: -14,
          labelBaseline: 'alphabetic',
          labelFont: S.fonts.pointerLabel,
          x: px,
          y: py,
          w: c,
          h: c,
          radius: r,
          dotR,
          color: col,
          state: p.uninit ? 'uninitialized' : 'active',
          target: targetPt,
          lineWidth: p.role === 'green' || p.role === 'red' ? S.stroke.highlightWidth : lw,
          head,
          flash: flashPtrSet.has(p.id),
          flashId: `flash:auxptr:${p.id}`,
          cross: crossPtrSet.has(p.id),
          crossId: `cross:auxptr:${p.id}`
        })
      );
    }

    // 7. Relevant scalar counters (`rem`) along auxBandY (no `j`, no `src`/`dst`!)
    const auxScalars = Array.isArray(meta.auxScalars) ? meta.auxScalars : [];
    let scalarCursorX = meta.finder ? res.firstNodeX + 628 : res.firstNodeX + 64;
    for (const sc of auxScalars) {
      const sFlags = roleToFlags(sc.role);
      scene.addRecord(
        vp.standaloneValueBox(theme, {
          id: `auxval:${sc.id}`,
          x: scalarCursorX,
          y: res.auxBandY,
          w: c,
          h: c,
          radius: r,
          value: sc.value,
          valueType: 'int',
          isWrite: sFlags.isRed,
          isWarm: sFlags.isWarm,
          baseFontSize: 28,
          fontMode: 'ratio',
          textOffsetY: 1,
          recordLeftLabel: {
            text: sc.label,
            offsetX: -12,
            offsetY: c / 2,
            font: S.fonts.structLabel,
            color: theme.TEXT_DARK
          }
        })
      );
      if (sc.flash) {
        scene.addOverlay(
          vp.flashOverlay('circleFlash', {
            id: `flash:auxval:${sc.id}`,
            x: scalarCursorX + c / 2,
            y: res.auxBandY + c / 2,
            r: S.flashRadius
          })
        );
      }
      if (sc.cross) {
        scene.addOverlay(
          vp.flashOverlay('cross', { id: `cross:auxval:${sc.id}`, x: scalarCursorX, y: res.auxBandY, w: c, h: c })
        );
      }
      scalarCursorX += 132;
    }

    // 8. Canonical `Finder` widget (`finder` purple handle -> `found`, `index`, `target`)
    if (meta.finder) {
      const f = meta.finder;
      const fx = res.firstNodeX + 64;
      const fy = res.auxBandY;
      const foundX = fx + 124;
      const indexX = foundX + 148;
      const targetX = indexX + 148;

      scene.addBundle(
        vp.pointerVariable(theme, {
          id: 'ptr:finder',
          arrowId: 'ptr:finder:arrow',
          dotId: 'dot:ptr:finder',
          variant: 'handle',
          label: 'finder',
          labelPosition: 'left',
          labelOffsetX: -12,
          labelOffsetY: c / 2,
          labelBaseline: 'middle',
          labelFont: S.fonts.pointerLabel,
          x: fx,
          y: fy,
          w: c,
          h: c,
          radius: r,
          dotR,
          target: { x: foundX, y: fy + c / 2 },
          lineWidth: lw,
          head
        })
      );

      scene.addRecord(
        vp.standaloneValueBox(theme, {
          id: 'val:finder:found',
          x: foundX,
          y: fy,
          w: c + 12,
          h: c,
          radius: r,
          value: f.found == null ? '?' : String(f.found),
          valueType: 'boolean',
          baseFontSize: 18,
          fontMode: 'ratio',
          textOffsetY: 1,
          bottomLabel: {
            text: 'found',
            offsetX: 0,
            offsetY: 18,
            font: S.fonts.structLabel,
            color: theme.TEXT_MUTED,
            baseline: 'alphabetic'
          }
        })
      );
      if (f.flashField === 'found') {
        scene.addOverlay(
          vp.flashOverlay('circleFlash', {
            id: 'flash:finder:found',
            x: foundX + (c + 12) / 2,
            y: fy + c / 2,
            r: S.flashRadius
          })
        );
      }

      scene.addRecord(
        vp.standaloneValueBox(theme, {
          id: 'val:finder:index',
          x: indexX,
          y: fy,
          w: c,
          h: c,
          radius: r,
          value: f.index == null ? '?' : String(f.index),
          valueType: 'int',
          baseFontSize: 26,
          fontMode: 'ratio',
          textOffsetY: 1,
          bottomLabel: {
            text: 'index',
            offsetX: 0,
            offsetY: 18,
            font: S.fonts.structLabel,
            color: theme.TEXT_MUTED,
            baseline: 'alphabetic'
          }
        })
      );
      if (f.flashField === 'index') {
        scene.addOverlay(
          vp.flashOverlay('circleFlash', {
            id: 'flash:finder:index',
            x: indexX + c / 2,
            y: fy + c / 2,
            r: S.flashRadius
          })
        );
      }

      scene.addRecord(
        vp.standaloneValueBox(theme, {
          id: 'val:finder:target',
          x: targetX,
          y: fy,
          w: c,
          h: c,
          radius: r,
          value: f.target,
          valueType: 'int',
          baseFontSize: 26,
          fontMode: 'ratio',
          textOffsetY: 1,
          bottomLabel: {
            text: 'target',
            offsetX: 0,
            offsetY: 18,
            font: S.fonts.structLabel,
            color: theme.TEXT_MUTED,
            baseline: 'alphabetic'
          }
        })
      );

      if (f.cross) {
        scene.addOverlay(vp.flashOverlay('cross', { id: 'cross:finder:obj', x: fx, y: fy, w: c, h: c }));
        scene.addOverlay(vp.flashOverlay('cross', { id: 'cross:finder:found', x: foundX, y: fy, w: c + 12, h: c }));
        scene.addOverlay(vp.flashOverlay('cross', { id: 'cross:finder:index', x: indexX, y: fy, w: c, h: c }));
        scene.addOverlay(vp.flashOverlay('cross', { id: 'cross:finder:target', x: targetX, y: fy, w: c, h: c }));
      }
    }

    // 9. Canonical 2-field Java `Iterator` object in the lane ABOVE the nodes:
    //    `iterator` handle (upper-left) -> vertical `index` (top) / `current` (bottom, closest to nodes) with LEFT labels!
    //    `current` sits slightly left of the target node and points straight down-right to its TOP-LEFT corner `(nl.x, nl.y)`.
    if (meta.iterator) {
      const it = meta.iterator;
      const targetNl = it.nodeId != null && !it.uninit ? nodeLayoutMap.get(it.nodeId) : null;
      const anchorNl = it.anchorNodeId != null ? nodeLayoutMap.get(it.anchorNodeId) : null;
      const lastLayout = res.nodeLayouts[res.nodeLayouts.length - 1] || null;

      const iterLeftOffset = c + 6; // Slightly left of node start (64px)
      let curX = res.firstNodeX - iterLeftOffset;
      if (it.afterEnd && lastLayout) {
        curX = lastLayout.x + lastLayout.w + 20;
      } else if (anchorNl) {
        curX = anchorNl.x - iterLeftOffset;
      } else if (targetNl) {
        curX = targetNl.x - iterLeftOffset;
      }

      const handleX = curX - 96;
      const handleY = res.iterHandleY;
      const idxY = res.iterIdxY;
      const curY = res.iterCurY;
      const itColor = pointerColorForRole(theme, it.role);

      // Purple `iterator` handle sits above-left and points diagonally down-right to the top-left of `index`
      scene.addBundle(
        vp.pointerVariable(theme, {
          id: 'ptr:iterator:obj',
          arrowId: 'ptr:iterator:boxarrow',
          dotId: 'dot:ptr:iterator:obj',
          variant: 'handle',
          label: 'iterator',
          labelPosition: 'left',
          labelOffsetX: -12,
          labelOffsetY: c / 2,
          labelBaseline: 'middle',
          labelFont: S.fonts.pointerLabel,
          x: handleX,
          y: handleY,
          w: c,
          h: c,
          radius: r,
          dotR,
          target: { x: curX, y: idxY },
          lineWidth: lw,
          head
        })
      );

      // `index` field (top row, vertical directly above `current`, gap = 4px) with LEFT label
      scene.addRecord(
        vp.standaloneValueBox(theme, {
          id: 'val:iter:index',
          x: curX,
          y: idxY,
          w: c,
          h: c,
          radius: r,
          value: it.index,
          valueType: typeof it.index === 'number' ? 'int' : 'string',
          baseFontSize: 26,
          fontMode: 'ratio',
          textOffsetY: 1,
          recordLeftLabel: {
            text: 'index',
            offsetX: -12,
            offsetY: c / 2,
            font: S.fonts.pointerLabel,
            color: theme.TEXT_DARK
          }
        })
      );

      // `current` field (bottom row closest to nodes) with LEFT label, pointing down-right to TOP-LEFT corner of target node
      scene.addBundle(
        vp.pointerVariable(theme, {
          id: 'ptr:iterator:cur',
          arrowId: 'ptr:iterator:arrow',
          dotId: 'dot:ptr:iterator:cur',
          variant: 'var',
          label: 'current',
          labelPosition: 'left',
          labelOffsetX: -12,
          labelOffsetY: c / 2,
          labelBaseline: 'middle',
          labelFont: S.fonts.pointerLabel,
          x: curX,
          y: curY,
          w: c,
          h: c,
          radius: r,
          dotR,
          color: itColor,
          state: it.uninit ? 'uninitialized' : 'active',
          target: targetNl ? { x: targetNl.x, y: targetNl.y } : null,
          lineWidth: it.role === 'green' || it.role === 'red' ? S.stroke.highlightWidth : lw,
          head,
          flash: Boolean(it.flashDot),
          flashId: 'flash:iterator:cur'
        })
      );

      if (it.flashIndex) {
        scene.addOverlay(
          vp.flashOverlay('circleFlash', {
            id: 'flash:iter:index',
            x: curX + c / 2,
            y: idxY + c / 2,
            r: S.flashRadius
          })
        );
      }
      if (it.cross) {
        scene.addOverlay(vp.flashOverlay('cross', { id: 'cross:it:obj', x: handleX, y: handleY, w: c, h: c }));
        scene.addOverlay(vp.flashOverlay('cross', { id: 'cross:it:cur', x: curX, y: curY, w: c, h: c }));
        scene.addOverlay(vp.flashOverlay('cross', { id: 'cross:it:idx', x: curX, y: idxY, w: c, h: c }));
      }
    }

    const built = scene.build({ bounds: res.bounds });
    built.drawOrder = buildDrawOrder(built);
    return built;
  }

  const UnrolledLinkedListSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return ul.UnrolledLinkedListLayout.getBounds(null);
    },

    buildScene(ctx, semantic) {
      const S = semantic?.STANDARD || core.VISUAL_STANDARD;
      const { snapA, snapB, t } = ctx;
      const sceneA = compileSingleScene(snapA, ctx, S);
      if (!snapB || !snapB.state) return sceneA;
      const sceneB = compileSingleScene(snapB, ctx, S);
      return interpolateUnrolledScenes(sceneA, sceneB, t);
    }
  });

  ul.UnrolledLinkedListSceneCompiler = UnrolledLinkedListSceneCompiler;
})(globalThis);
