(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.twothreetree = domains.twothreetree || {});

  const lerp = core.lerp;
  const quadPoint = core.quadPoint;
  const getFonts = () => core.VISUAL_STANDARD.fonts;

  function resolveFill(theme, colorKey) {
    if (!colorKey || colorKey === 'DEFAULT') return theme.NODE_VAL_BG;
    return theme[colorKey] || theme.NODE_VAL_BG;
  }

  function resolveTextColor(theme, colorKey) {
    if (!colorKey || colorKey === 'DEFAULT') return theme.VAL_TEXT;
    if (colorKey === 'CHECK') return theme.CHECK_TEXT;
    if (colorKey === 'CHILD') return theme.CHILD_TEXT;
    if (colorKey === 'FOUND') return theme.FOUND_TEXT;
    if (colorKey === 'EMPTY_FILL') return theme.EMPTY_TEXT;
    if (colorKey === 'FLY_BG' || colorKey === 'UPDATE_BG') return theme.TEXT_ON_BRIGHT;
    return theme.TEXT_ON_SOLID;
  }

  function buildPathEdgeSet(pathIds) {
    const set = new Set();
    if (!pathIds || pathIds.length < 2) return set;
    for (let i = 0; i < pathIds.length - 1; i++) {
      set.add(`${pathIds[i]}->${pathIds[i + 1]}`);
    }
    return set;
  }

  function getFlyingKeySpecs(snapA, snapB, t, structView) {
    if (!snapA || !snapB || t <= 0 || t >= 1) {
      return { specs: [], hiddenTargets: new Set(), unlitTargets: new Set() };
    }
    const metaB = snapB.meta || domain.emptyMeta();
    const keysA = snapA.resolved.keyPositions;
    const keysB = snapB.resolved.keyPositions;
    const specs = [];
    const hiddenTargets = new Set();
    const unlitTargets = new Set();
    const r = domain.METRICS.nodeRadius;

    const pushArc = (val, colorKey, arcHeight, curveSide = 0) => {
      const pA = keysA.get(val);
      const pB = keysB.get(val);
      if (!pA || !pB) return;
      const midX = (pA.x + pB.x) / 2;
      const midY = (pA.y + pB.y) / 2;
      const dx = pB.x - pA.x;
      const dy = pB.y - pA.y;
      const dist = Math.hypot(dx, dy) || 1;
      const perpX = (-dy / dist) * curveSide;
      const perpY = (dx / dist) * curveSide;
      const ctrl = {
        x: midX + perpX,
        y: midY - arcHeight + perpY
      };
      const pos = quadPoint(pA, ctrl, pB, t);
      const pop = 1 + 0.14 * Math.sin(Math.PI * t);
      specs.push({
        val,
        x: pos.x,
        y: pos.y,
        scale: pop,
        colorKey,
        alpha: 1,
        r: structView ? domain.METRICS.structValH * 0.56 : r * 0.9
      });
      hiddenTargets.add(`${pB.nodeId}:${val}`);
      if (t < 0.85) unlitTargets.add(`${pB.nodeId}:${val}`);
    };

    if (metaB.splitInfo) {
      pushArc(metaB.splitInfo.promotedVal, 'CHECK', 32, 0);
    }

    if (metaB.mergeInfo) {
      pushArc(metaB.mergeInfo.droppedVal, 'CHECK', -10, 0);
    }

    if (metaB.borrowInfo) {
      const b = metaB.borrowInfo;
      const dirSign = b.direction === 'right' ? -1 : 1;
      pushArc(b.donorVal, 'CHECK', 34, dirSign * 14);
      pushArc(b.parentVal, 'NEW', -14, -dirSign * 14);
    }

    if (metaB.swapInfo) {
      const s = metaB.swapInfo;
      pushArc(s.fromVal, 'DELETE', 18, 42);
      pushArc(s.toVal, 'CHECK', 18, -42);
    }

    return { specs, hiddenTargets, unlitTargets };
  }

  function buildNodeList(snapA, snapB, t, structView) {
    const mapA = snapA.resolved.layout;
    const mapB = snapB ? snapB.resolved.layout : null;
    const result = [];
    const r = domain.METRICS.nodeRadius;

    // Static / read-only step (search, delete-search, min, max, inorder): ZERO morphing!
    if (!snapB || snapA.state === snapB.state) {
      const activeMeta = (snapB && t >= 0.5 ? snapB.meta : snapA.meta) || domain.emptyMeta();
      mapA.forEach((info, id) => {
        result.push({
          id,
          node: info.node,
          x: info.x,
          y: info.y,
          w: info.w,
          h: info.h,
          parentId: info.parentId,
          childIdx: info.childIdx,
          depth: info.depth,
          scale: 1,
          alpha: 1,
          colorKey: activeMeta.highlights.get(id) || 'DEFAULT',
          badge: activeMeta.badgeOverrides.get(id) || null
        });
      });
      return result;
    }

    const metaB = snapB.meta || domain.emptyMeta();
    const split = metaB.splitInfo;
    const merge = metaB.mergeInfo;
    const collapseRootId = metaB.collapseRootId;

    const allIds = new Set([...mapA.keys(), ...mapB.keys()]);

    allIds.forEach(id => {
      const a = mapA.get(id);
      const b = mapB.get(id);

      if (a && b) {
        const refSnap = t >= 0.5 ? snapB : snapA;
        const refNode = t >= 0.5 ? b.node : a.node;
        const refMeta = refSnap.meta || domain.emptyMeta();
        const isEmpty = refNode.keys.length === 0;
        const baseColor = refMeta.highlights.get(id) || 'DEFAULT';

        result.push({
          id,
          node: refNode,
          x: lerp(a.x, b.x, t),
          y: lerp(a.y, b.y, t),
          w: lerp(a.w, b.w, t),
          h: lerp(a.h, b.h, t),
          parentId: b.parentId,
          childIdx: b.childIdx,
          depth: t >= 0.5 ? b.depth : a.depth,
          scale: 1,
          alpha: 1,
          colorKey: isEmpty && baseColor === 'DEFAULT' ? 'EMPTY_FILL' : baseColor,
          badge: refMeta.badgeOverrides.get(id) || null
        });
      } else if (b && !a) {
        // On split creating a new root: hide destination node until flying median lands (zero duplicate!)
        if (split && split.isNewRoot && id === split.promotedToId) {
          if (t < 0.9) return;
          result.push({
            id,
            node: b.node,
            x: b.x,
            y: b.y,
            w: b.w,
            h: b.h,
            parentId: b.parentId,
            childIdx: b.childIdx,
            depth: b.depth,
            scale: 1,
            alpha: 1,
            edgeAlpha: 1,
            colorKey: metaB.highlights.get(id) || 'DEFAULT',
            badge: metaB.badgeOverrides.get(id) || null
          });
          return;
        }

        // On split: left & right children start cleanly separated side-by-side (NO overlap with origin!)
        let startX = b.x;
        let startY = b.y;
        let startW = b.w;
        let startScale = 0.55;
        let startAlpha = 0;

        if (split && (id === split.leftId || id === split.rightId)) {
          const origin = mapA.get(split.originId);
          if (origin) {
            const sideSign = id === split.leftId ? -1 : 1;
            const initialSpread = structView ? origin.w * 0.34 : r * 1.32;
            startX = origin.x + sideSign * initialSpread;
            startY = origin.y;
            startW = b.w;
            startScale = 1;
            startAlpha = 1;
          }
        } else if (merge && id === merge.mergedId) {
          // Wait until siblings finish sliding inward before showing merged node (zero overlap!)
          if (t < 0.55) return;
          const u = (t - 0.55) / 0.45;
          result.push({
            id,
            node: b.node,
            x: b.x,
            y: b.y,
            w: lerp(b.w * 0.92, b.w, u),
            h: b.h,
            parentId: b.parentId,
            childIdx: b.childIdx,
            depth: b.depth,
            scale: lerp(0.95, 1, u),
            alpha: 1,
            edgeAlpha: 1,
            colorKey: metaB.highlights.get(id) || 'DEFAULT',
            badge: metaB.badgeOverrides.get(id) || null
          });
          return;
        } else if (b.parentId !== null) {
          const parentInA = mapA.get(b.parentId);
          if (parentInA) {
            startX = parentInA.x;
            startY = parentInA.y;
            startScale = 0.45;
          }
        } else {
          // Brand new root from empty tree: single clean node descending into place
          startY = b.y - 44;
          startScale = 0.85;
          startAlpha = 0.35;
        }

        const alpha = lerp(startAlpha, 1, Math.min(1, t * 1.6));
        result.push({
          id,
          node: b.node,
          x: lerp(startX, b.x, t),
          y: lerp(startY, b.y, t),
          w: lerp(startW, b.w, t),
          h: b.h,
          parentId: b.parentId,
          childIdx: b.childIdx,
          depth: b.depth,
          scale: lerp(startScale, 1, t),
          alpha,
          edgeAlpha: Math.min(1, t * 1.4),
          colorKey: metaB.highlights.get(id) || 'DEFAULT',
          badge: metaB.badgeOverrides.get(id) || null
        });
      } else if (a && !b) {
        // On split: NEVER draw the old overflowing box on top of the new split children!
        if (split && id === split.originId) {
          return;
        }

        // On merge: slide both siblings cleanly inward until t = 0.55, then swap seamlessly to mergedNode!
        if (merge && merge.fromIds.includes(id)) {
          if (t >= 0.55) return;
          const u = t / 0.55;
          const target = mapB.get(merge.mergedId);
          let endX = a.x;
          let endY = a.y;
          if (target) {
            const sideSign = id === merge.fromIds[0] ? -1 : 1;
            const sep = structView ? target.w * 0.25 : r * 0.95;
            endX = target.x + sideSign * sep;
            endY = target.y;
          }
          result.push({
            id,
            node: a.node,
            x: lerp(a.x, endX, u),
            y: lerp(a.y, endY, u),
            w: a.w,
            h: a.h,
            parentId: a.parentId,
            childIdx: a.childIdx,
            depth: a.depth,
            scale: 1,
            alpha: 1,
            edgeAlpha: 1,
            colorKey: snapA.meta.highlights.get(id) || (a.node.keys.length === 0 ? 'EMPTY_FILL' : 'DEFAULT'),
            badge: null,
            departing: true
          });
          return;
        }

        const endY = collapseRootId !== null && id === collapseRootId ? a.y - 26 : a.y;
        const alpha = Math.max(0, 1 - t * 1.8);
        if (alpha > 0.02) {
          result.push({
            id,
            node: a.node,
            x: a.x,
            y: lerp(a.y, endY, t),
            w: a.w,
            h: a.h,
            parentId: a.parentId,
            childIdx: a.childIdx,
            depth: a.depth,
            scale: lerp(1, 0.72, t),
            alpha,
            edgeAlpha: alpha * 0.8,
            colorKey: snapA.meta.highlights.get(id) || (a.node.keys.length === 0 ? 'DELETE' : 'DEFAULT'),
            badge: null,
            departing: true
          });
        }
      }
    });

    return result;
  }

  function buildTooltip(entry) {
    const keys = entry.node.keys;
    const kind =
      keys.length === 0 ? 'Underflow (empty)'
      : keys.length === 1 ? '2-node'
      : keys.length === 2 ? '3-node'
      : '4-node (overflow)';
    return {
      text: `${kind} [${keys.join(' | ') || '∅'}] | Depth: ${entry.depth} | Children: ${entry.node.children.length}`,
      anchorY: entry.y - entry.h / 2
    };
  }

  function drawLogicalNullTick(theme, scene, id, pillId, x1, y1, dir, alpha, isActive, activeColor) {
    const std = core.VISUAL_STANDARD;
    const T = std.tree;
    const spread = dir === 0 ? 0 : T.nullSpread * 0.72;
    const drop = dir === 0 ? T.nullDrop + 10 : T.nullDrop + 4;
    const x2 = x1 + spread * dir;
    const y2 = y1 + drop;
    const col = isActive && activeColor ? activeColor : theme.PTR_BLUE;

    scene.addBackConnector({
      id,
      route: 'nullTick',
      x1,
      y1,
      x2,
      y2,
      perpSize: isActive ? T.activeNullPerpSize : T.nullPerpSize,
      color: col,
      lineWidth: isActive ? T.activeNullLineWidth : T.edgeWidth,
      alpha
    });

    if (isActive) {
      scene.addOverlay({
        id: pillId,
        kind: 'pill',
        x: x2,
        y: y2 + 3 + T.nullPillH / 2,
        h: T.nullPillH,
        padX: T.nullPillPadX,
        radius: T.nullPillRadius,
        fill: theme.PILL_BG,
        stroke: col,
        lineWidth: 1.4,
        text: 'null',
        textColor: col,
        font: std.fonts.treeNullPill,
        alpha
      });
    }
  }

  function compileLogicalNode(scene, theme, vc, vp, entry, keyHighlights, hiddenKeys, unlitKeys, hoveredRecordId, showNulls, activeNull) {
    const std = core.VISUAL_STANDARD;
    const r = domain.METRICS.nodeRadius;
    const { node, x, y, w, h, scale, alpha, colorKey } = entry;
    const keys = node.keys;
    const isHovered =
      hoveredRecordId === `node:${node.id}` ||
      (hoveredRecordId && hoveredRecordId.startsWith(`node:${node.id}:k:`));
    const tip = buildTooltip(entry);

    // 2-NODE or EMPTY HOLE -> exact BST/AVL borderless circle!
    if (keys.length <= 1) {
      const val = keys.length === 1 ? keys[0] : '∅';
      const keyId = keys.length === 1 ? `${node.id}:${val}` : '';
      const kColKey = keys.length === 1
        ? (unlitKeys.has(keyId) ? 'DEFAULT' : (keyHighlights.get(keyId) || colorKey))
        : 'EMPTY_FILL';
      const fill = keys.length === 0 ? theme.EMPTY_FILL : resolveFill(theme, kColKey);
      const textColor = keys.length === 0 ? theme.EMPTY_TEXT : resolveTextColor(theme, kColKey);
      const hideText = keys.length === 1 && hiddenKeys.has(keyId);

      if (node.children.length === 0 && !entry.departing) {
        const sides = [
          { slot: 0, side: 'L' },
          { slot: 1, side: 'R' }
        ];
        for (const s of sides) {
          const isActive = Boolean(activeNull && activeNull.nodeId === node.id && activeNull.slotIdx === s.slot);
          if (!showNulls && !isActive) continue;
          const col = isActive ? resolveFill(theme, activeNull.colorKey) : theme.PTR_BLUE;
          vc.createTreeNullIndicator(theme, scene, {
            id: `null:${node.id}:${s.slot}`,
            pillId: `nullpill:${node.id}:${s.slot}`,
            x,
            y,
            r,
            side: s.side,
            isActive,
            color: col,
            alpha
          });
        }
      }

      vc.createTreeCircleNode(theme, scene, {
        id: `node:${node.id}`,
        entityId: node.id,
        payload: keys.length === 1 ? { value: val, nodeId: node.id } : null,
        interactive: keys.length === 1 && !entry.departing,
        x,
        y,
        r,
        scale,
        alpha,
        fill,
        stroke: fill,
        lineWidth: 0,
        value: hideText ? '' : val,
        textColor,
        ringColor: isHovered ? theme.RING_FOCUS : null,
        tooltip: {
          text: keys.length === 1 ? `Click to copy ${val} · ${tip.text}` : tip.text,
          color: kColKey !== 'DEFAULT' ? fill : theme.TEXT_DARK,
          anchorY: tip.anchorY
        }
      });
    } else {
      // 3-NODE (or temporary 4-node overflow) -> borderless rounded stadium capsule!
      const slotW = w / keys.length;
      const nodeFill = resolveFill(theme, colorKey);
      const cells = [];

      for (let i = 0; i < keys.length; i++) {
        const val = keys[i];
        const keyId = `${node.id}:${val}`;
        const kColKey = unlitKeys.has(keyId) ? 'DEFAULT' : (keyHighlights.get(keyId) || colorKey);
        const kFill = resolveFill(theme, kColKey);
        const kTextColor = resolveTextColor(theme, kColKey);
        const hideText = hiddenKeys.has(keyId);
        const radius =
          i === 0
            ? [r, 0, 0, r]
            : i === keys.length - 1
              ? [0, r, r, 0]
              : 0;

        cells.push({
          offsetX: i * slotW,
          offsetY: 0,
          w: slotW,
          h,
          fill: kFill,
          stroke: null,
          lineWidth: 0,
          radius,
          text: hideText ? '' : String(val),
          textColor: kTextColor,
          font: `700 ${vp.valueFontSize(String(val), keys.length >= 3 ? 17 : 19, 'tree')}px ${vp.FONT_VALUE}`
        });
      }

      if (node.children.length === 0 && !entry.departing) {
        const count = keys.length + 1;
        for (let s = 0; s < count; s++) {
          const isActive = Boolean(activeNull && activeNull.nodeId === node.id && activeNull.slotIdx === s);
          if (!showNulls && !isActive) continue;
          const port = domain.getPortOffset(node, s, false);
          const dir = s === 0 ? -1 : s === count - 1 ? 1 : 0;
          const activeColor = isActive ? resolveFill(theme, activeNull.colorKey) : null;
          drawLogicalNullTick(
            theme,
            scene,
            `null:${node.id}:${s}`,
            `nullpill:${node.id}:${s}`,
            x + port.x,
            y + h / 2 - 2,
            dir,
            alpha,
            isActive,
            activeColor
          );
        }
      }

      // Main visual capsule is non-interactive; individual left/middle/right hit zones below handle exact key selection!
      scene.addRecord({
        id: `node:${node.id}`,
        entityId: node.id,
        interactive: false,
        x: x - w / 2,
        y: y - h / 2,
        w,
        h,
        scale,
        alpha,
        ringColor: isHovered ? theme.RING_FOCUS : null,
        ringRadius: r + 3,
        ringPadding: 3,
        cells,
        tooltip: {
          text: tip.text,
          color: colorKey !== 'DEFAULT' ? nodeFill : theme.TEXT_DARK,
          x,
          y: tip.anchorY - 10
        }
      });

      // Subtle internal divider hairlines between keys (no outer border!)
      for (let i = 1; i < keys.length; i++) {
        const dx = x - w / 2 + i * slotW;
        const divH = h * 0.56;
        scene.addOverlay({
          kind: 'fillRect',
          x: dx - 0.6,
          y: y - divH / 2,
          w: 1.2,
          h: divH,
          radius: 1,
          fill: theme.CIRCLE_DIVIDER,
          stroke: null,
          lineWidth: 0,
          alpha
        });
      }

      // Interactive per-key hit zones (MUST set interactive: true!)
      if (!entry.departing && alpha > 0.5) {
        for (let i = 0; i < keys.length; i++) {
          scene.addRecord({
            id: `node:${node.id}:k:${i}`,
            entityId: node.id,
            interactive: true,
            x: x - w / 2 + i * slotW,
            y: y - h / 2,
            w: slotW,
            h,
            scale: 1,
            alpha: 0.001,
            cells: [],
            payload: { value: keys[i], nodeId: node.id, keyIdx: i },
            tooltip: {
              text: `Click to copy ${keys[i]} · ${tip.text}`,
              color: colorKey !== 'DEFAULT' ? nodeFill : theme.TEXT_DARK,
              x: x - w / 2 + i * slotW + slotW / 2,
              y: tip.anchorY - 10
            }
          });
        }
      }
    }

    if (entry.badge && alpha > 0.25) {
      const bFill = resolveFill(theme, entry.badge.colorKey);
      const bText = resolveTextColor(theme, entry.badge.colorKey);
      scene.addOverlay({
        kind: 'pill',
        x,
        y: y + h / 2 + 16,
        text: entry.badge.text,
        fill: bFill,
        stroke: bFill,
        textColor: bText,
        font: `700 11px ${std.fonts.codeFamily}`,
        alpha
      });
    }
  }

  function compileStructNode(scene, theme, vp, entry, keyHighlights, hiddenKeys, unlitKeys, hoveredRecordId, showNulls, activeNull) {
    const std = core.VISUAL_STANDARD;
    const T = std.tree;
    const M = domain.METRICS;
    const { node, x, y, h, scale, alpha, colorKey } = entry;
    const keys = node.keys;
    const shownKeys = Math.max(2, keys.length);
    const shownPtrs = shownKeys + 1;
    const isHovered =
      hoveredRecordId === `node:${node.id}` ||
      (hoveredRecordId && hoveredRecordId.startsWith(`node:${node.id}:k:`));
    const isHighlighted = colorKey !== 'DEFAULT';
    const nodeHiFill = resolveFill(theme, colorKey);
    const radius = T.structCellRadius ?? 5;

    const cells = [];
    const childPtrCenters = [];
    const elemPtrCenters = [];
    let cursorX = 0;

    for (let s = 0; s < shownPtrs; s++) {
      // Child pointer cell c_s — borderless cyan cell, exact BST/AVL style
      cells.push(
        vp.pointerCell(theme, {
          offsetX: cursorX,
          offsetY: 0,
          w: M.structPtrW,
          h,
          radius,
          fill: theme.NODE_PTR_BG,
          externalDot: true
        })
      );
      childPtrCenters.push({ slot: s, offsetX: cursorX + M.structPtrW / 2, hasChild: s < node.children.length });
      cursorX += M.structPtrW + M.structGap;

      // Element reference cell e_s — borderless PURPLE cell pointing UP to external green value box (exact BST/AVL style!)
      if (s < shownKeys) {
        const hasKey = s < keys.length;
        cells.push(
          vp.pointerCell(theme, {
            offsetX: cursorX,
            offsetY: 0,
            w: M.structElemW,
            h,
            radius,
            fill: theme.STRUCT_ELEM_PTR_BG,
            externalDot: true
          })
        );
        elemPtrCenters.push({
          slot: s,
          offsetX: cursorX + M.structElemW / 2,
          hasKey,
          val: hasKey ? keys[s] : null
        });
        cursorX += M.structElemW + M.structGap;
      }
    }

    const totalStructW = cursorX - M.structGap;
    const drawX = x - totalStructW / 2;
    const tip = buildTooltip(entry);

    // Main Node23<T> pointer struct (non-interactive when multiple keys so each key/box gets exact click!)
    scene.addRecord(
      vp.recordBox({
        id: `node:${node.id}`,
        entityId: node.id,
        payload: keys.length > 0 ? { value: keys[0], nodeId: node.id } : null,
        interactive: keys.length === 1 && !entry.departing,
        shape: 'cells',
        x: drawX,
        y: y - h / 2,
        w: totalStructW,
        h,
        scale,
        alpha,
        ringColor: isHovered ? theme.RING_FOCUS : null,
        outlineColor: isHighlighted ? nodeHiFill : null,
        cells,
        tooltip: {
          text: tip.text,
          color: isHighlighted ? nodeHiFill : theme.TEXT_DARK,
          x,
          y: y - h / 2 - 12
        }
      })
    );

    if (scale > 0.02 && alpha > 0.02) {
      // Child null pointer dots (identical to BST/AVL structView)
      for (const pc of childPtrCenters) {
        if (pc.hasChild) continue;
        const isActive = Boolean(activeNull && activeNull.nodeId === node.id && activeNull.slotIdx === pc.slot);
        if (!showNulls && !isActive) continue;
        const nullCol = isActive ? resolveFill(theme, activeNull.colorKey) : theme.PTR_BLUE;
        const cx = drawX + pc.offsetX * scale;
        scene.addDot(
          vp.pointerDot({
            x: cx,
            y,
            r: (isActive ? T.structActiveDotR : T.structDotR) * scale,
            color: nullCol,
            alpha
          })
        );
        if (isActive) {
          const pillH = T.nullPillH;
          scene.addOverlay({
            id: `nullpill:${node.id}:${pc.slot}`,
            kind: 'pill',
            x: cx,
            y: y + (h / 2 + 5 + pillH / 2) * scale,
            h: pillH,
            padX: T.nullPillPadX,
            radius: T.nullPillRadius,
            fill: theme.PILL_BG,
            stroke: nullCol,
            lineWidth: 1.4,
            text: 'null',
            textColor: nullCol,
            font: std.fonts.treeNullPill,
            alpha
          });
        }
      }

      // Element reference cells: purple null dot when unused (2-node), or upward arrow to separate green value box!
      for (const ep of elemPtrCenters) {
        const dotX = drawX + ep.offsetX * scale;
        const dotY = y;

        if (!ep.hasKey) {
          // Unused 2nd value reference in a 2-node -> crisp purple null pointer circle!
          scene.addDot(
            vp.pointerDot({
              x: dotX,
              y: dotY,
              r: T.structDotR * scale,
              color: theme.HANDLE_ARROW,
              alpha
            })
          );
          continue;
        }

        const keyId = `${node.id}:${ep.val}`;
        const kColKey = unlitKeys.has(keyId) ? 'DEFAULT' : (keyHighlights.get(keyId) || colorKey);
        const valFill = resolveFill(theme, kColKey);
        const valTextColor = resolveTextColor(theme, kColKey);
        const hideText = hiddenKeys.has(keyId);
        const str = hideText ? '' : String(ep.val);
        const boxW = domain.getStructValueBoxWidth(ep.val) * scale;
        const boxH = M.structValH * scale;
        const boxY = y + (h / 2 + M.structValGap) * scale;
        const boxX = dotX - boxW / 2;

        // Vertical arrow from purple cell DOWN to the external green value box
        scene.addConnector(
          vp.pointerArrow({
            id: `struct:elem:${node.id}:${ep.slot}`,
            x1: dotX,
            y1: dotY,
            x2: dotX,
            y2: boxY - 1,
            color: theme.PTR_BLUE,
            lineWidth: (T.structElemLineWidth ?? 2) * scale,
            head: (T.structElemArrowHead ?? 8) * scale,
            alpha
          })
        );
        scene.addDot(
          vp.pointerDot({
            x: dotX,
            y: dotY,
            r: T.structDotR * scale,
            color: theme.PTR_BLUE,
            alpha
          })
        );

        // External borderless green value box with red text (clickable, below node!)
        const isBoxHovered = hoveredRecordId === `node:${node.id}:k:${ep.slot}`;
        scene.addRecord(
          vp.recordBox({
            id: `node:${node.id}:k:${ep.slot}`,
            entityId: node.id,
            payload: { value: ep.val, nodeId: node.id, keyIdx: ep.slot },
            interactive: !entry.departing,
            shape: 'cells',
            x: boxX,
            y: boxY,
            w: boxW,
            h: boxH,
            scale: 1,
            alpha,
            ringColor: isBoxHovered ? theme.RING_FOCUS : null,
            cells: [
              vp.valueCell(theme, {
                offsetX: 0,
                offsetY: 0,
                w: boxW,
                h: boxH,
                radius,
                fill: valFill,
                value: str,
                valueType: 'int',
                textColor: valTextColor,
                font: `600 ${Math.round(vp.valueFontSize(String(ep.val), 18, 'tree') * scale)}px ${vp.FONT_VALUE}`
              })
            ],
            hitBoxes: [
              { shape: 'rect', x: 0, y: 0, w: boxW, h: boxH },
              {
                shape: 'rect',
                x: (boxW - M.structElemW * scale) / 2,
                y: -(M.structValGap + h) * scale,
                w: M.structElemW * scale,
                h: h * scale
              }
            ],
            tooltip: {
              text: `Click to copy ${ep.val} · ${tip.text}`,
              color: kColKey !== 'DEFAULT' ? valFill : theme.TEXT_DARK,
              x: dotX,
              y: boxY + boxH + 14
            }
          })
        );
      }
    }

    if (entry.badge && alpha > 0.25) {
      const bFill = resolveFill(theme, entry.badge.colorKey);
      const bText = resolveTextColor(theme, entry.badge.colorKey);
      scene.addOverlay({
        kind: 'pill',
        x,
        y: y + h / 2 + M.structValGap + M.structValH + 18,
        text: entry.badge.text,
        fill: bFill,
        stroke: bFill,
        textColor: bText,
        font: `700 11px ${std.fonts.codeFamily}`,
        alpha
      });
    }
  }

  const TwoThreeSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const { snapA, snapB, t, theme, viewOpts, hoveredRecordId } = ctx;
      const structView = Boolean(viewOpts?.structView);
      const showNulls = viewOpts?.showNulls !== false;
      const vc = core.visualComponents;
      const vp = core.visualPrimitives;
      const std = core.VISUAL_STANDARD;
      const T = std.tree;
      const M = domain.METRICS;
      const scene = core.createSceneCanvas();

      const activeMeta = (snapB && t >= 0.5 ? snapB.meta : snapA?.meta) || domain.emptyMeta();
      if (activeMeta.sequence && activeMeta.sequence.length > 0) {
        scene.screenOverlays.push({
          kind: 'sequenceRibbon',
          label: 'In-Order:',
          sequence: activeMeta.sequence,
          highlightLast: activeMeta.sequenceHighlightLast !== false
        });
      }

      const hasTree = Boolean(snapA?.state || snapB?.state);
      if (!snapA || !hasTree) {
        if (structView) {
          vc.createTreeRootPointer(theme, scene, {
            id: 'ptr:root',
            cx: 0,
            cy: T.rootDefaultY,
            w: M.structPtrW,
            h: M.structH
          });
        }
        return scene.build();
      }

      const nodesToDraw = buildNodeList(snapA, snapB, t, structView);
      const nodeMap = new Map(nodesToDraw.map(n => [n.id, n]));
      const pathEdgeSet = buildPathEdgeSet(activeMeta.pathIds);
      const keyHighlights = activeMeta.keyHighlights || new Map();
      const activeNull = activeMeta.activeNull || null;

      // Horizontal dashed level guides with labels on the RIGHT (exact BST/AVL style!)
      let maxDepth = -1;
      nodesToDraw.forEach(e => {
        if (!e.departing) maxDepth = Math.max(maxDepth, e.depth);
      });
      if (maxDepth >= 0) {
        const lvlH = structView ? M.structLevelHeight : M.levelHeight;
        const topOff = structView ? M.structTopOffset : M.topOffset;
        for (let d = 0; d <= maxDepth; d++) {
          scene.guides.push({ y: d * lvlH + topOff, label: `L${d}` });
        }
      }

      // Compute flying keys during splits, merges, borrows & successor swaps
      const { specs: flyingKeys, hiddenTargets, unlitTargets } = snapB
        ? getFlyingKeySpecs(snapA, snapB, t, structView)
        : { specs: [], hiddenTargets: new Set(), unlitTargets: new Set() };

      // Hide target key inside leaf while Insert ghost dives into it (zero duplicate!)
      const isGhostDiving = Boolean(
        snapB &&
        snapA.meta?.floating &&
        !snapA.meta.floating.pillOnly &&
        snapA.state !== snapB.state &&
        t < 0.9
      );
      if (isGhostDiving) {
        const dest = snapB.resolved.keyPositions.get(snapA.meta.floating.val);
        if (dest) {
          hiddenTargets.add(`${dest.nodeId}:${snapA.meta.floating.val}`);
          unlitTargets.add(`${dest.nodeId}:${snapA.meta.floating.val}`);
        }
      }

      // 1. Edges (drawn behind nodes — exact BST/AVL styles!)
      if (structView) {
        const emitStructEdge = isPath => {
          nodesToDraw.forEach(entry => {
            if (entry.parentId === null || entry.parentId === undefined) return;
            const edgeKey = `${entry.parentId}->${entry.id}`;
            if (pathEdgeSet.has(edgeKey) !== isPath) return;
            const p = nodeMap.get(entry.parentId);
            if (!p) return;

            const port = domain.getPortOffset(p.node, entry.childIdx, true);
            const x1 = p.x + port.x * p.scale;
            const y1 = p.y;
            const x2 = entry.x;
            const y2 = entry.y - (entry.h / 2) * entry.scale;
            const edgeAlpha = entry.edgeAlpha !== undefined ? entry.edgeAlpha : Math.min(entry.alpha, p.alpha);
            const clearY = Math.min(
              y2 - 14,
              p.y + (M.structH / 2 + M.structValGap + M.structValH + 10) * p.scale
            );
            const useLane = clearY > y1 + 8 && Math.abs(x2 - x1) >= 2;

            scene.addConnector(
              vp.pointerArrow({
                id: `edge:${edgeKey}`,
                x1,
                y1,
                x2,
                y2,
                points: useLane
                  ? [
                      { x: x1, y: y1 },
                      { x: x1, y: clearY },
                      { x: x2, y: y2 }
                    ]
                  : undefined,
                cornerRadius: 14,
                color: isPath ? theme.PATH_EDGE : theme.PTR_BLUE,
                lineWidth: isPath ? T.structPathEdgeWidth : T.structEdgeWidth,
                alpha: edgeAlpha
              })
            );
            scene.addDot(
              vp.pointerDot({
                x: x1,
                y: y1,
                r: T.structDotR * p.scale,
                color: theme.PTR_BLUE,
                alpha: edgeAlpha
              })
            );
          });
        };
        emitStructEdge(false);
        emitStructEdge(true);
      } else {
        const r = M.nodeRadius;
        const emitLogicalEdge = isPath => {
          nodesToDraw.forEach(entry => {
            if (entry.parentId === null || entry.parentId === undefined) return;
            const edgeKey = `${entry.parentId}->${entry.id}`;
            if (pathEdgeSet.has(edgeKey) !== isPath) return;
            const p = nodeMap.get(entry.parentId);
            if (!p) return;
            const edgeAlpha = entry.edgeAlpha !== undefined ? entry.edgeAlpha : Math.min(entry.alpha, p.alpha);

            if (p.node.keys.length <= 1 && entry.node.keys.length <= 1) {
              vc.createTreeCircleEdge(theme, scene, {
                id: `edge:${edgeKey}`,
                from: { x: p.x, y: p.y, scale: p.scale },
                to: { x: entry.x, y: entry.y, scale: entry.scale },
                r,
                variant: isPath ? 'path' : 'normal',
                alpha: edgeAlpha
              });
            } else {
              const port = domain.getPortOffset(p.node, entry.childIdx, false);
              const x1 = p.node.keys.length <= 1 ? p.x : p.x + port.x * p.scale;
              const y1 = p.node.keys.length <= 1 ? p.y : p.y + (p.h / 2) * p.scale - 3;
              const x2 = entry.x;
              const y2 = entry.node.keys.length <= 1 ? entry.y - r * entry.scale : entry.y - (entry.h / 2) * entry.scale;

              let sx = x1;
              let sy = y1;
              if (p.node.keys.length <= 1) {
                const dx = x2 - p.x;
                const dy = y2 - p.y;
                const len = Math.hypot(dx, dy) || 1;
                sx = p.x + (dx / len) * r * p.scale;
                sy = p.y + (dy / len) * r * p.scale;
              }

              scene.addBackConnector(
                vp.connector({
                  id: `edge:${edgeKey}`,
                  route: 'line',
                  x1: sx,
                  y1: sy,
                  x2,
                  y2,
                  color: isPath ? theme.PATH_EDGE : theme.PTR_BLUE,
                  lineWidth: isPath ? T.pathEdgeWidth : T.edgeWidth,
                  roundCap: isPath,
                  alpha: edgeAlpha
                })
              );
            }
          });
        };
        emitLogicalEdge(false);
        emitLogicalEdge(true);
      }

      // 2. Root pointer box in Implementation view — drops vertically straight into center cell c1 (between e0 and e1!)
      if (structView) {
        const rootNode = nodesToDraw.find(n => (n.parentId === null || n.parentId === undefined) && !n.departing);
        if (rootNode) {
          const rx = rootNode.x;
          const ry = rootNode.y - (M.structH / 2 + 44) * rootNode.scale;
          vc.createTreeRootPointer(theme, scene, {
            id: 'ptr:root',
            arrowId: 'ptr:root:arrow',
            cx: rx,
            cy: ry,
            w: M.structPtrW,
            h: M.structH,
            externalDot: true,
            target: {
              x: rootNode.x,
              y: rootNode.y - (M.structH / 2) * rootNode.scale - 3
            },
            alpha: rootNode.alpha
          });
        }
      }

      // 3. Draw nodes
      const ordered = [...nodesToDraw].sort((a, b) => (b.departing ? 1 : 0) - (a.departing ? 1 : 0));
      ordered.forEach(entry => {
        if (structView) {
          compileStructNode(scene, theme, vp, entry, keyHighlights, hiddenTargets, unlitTargets, hoveredRecordId, showNulls, activeNull);
        } else {
          compileLogicalNode(scene, theme, vc, vp, entry, keyHighlights, hiddenTargets, unlitTargets, hoveredRecordId, showNulls, activeNull);
        }
      });

      // 4. Floating ghost probe node (EXACT BST/AVL vc.createTreeFloatingProbe!)
      let floatingInfo = null;
      const hh = domain.getNodeHeight(structView) / 2;
      if (snapB && snapB.meta?.floating) {
        const posB = domain.getFloatingPos(snapB.resolved, snapB.meta.floating, structView);
        if (posB) {
          const isPillOnly = Boolean(snapB.meta.floating.pillOnly);
          let startX = posB.x;
          let startY = isPillOnly ? posB.y - 14 : posB.targetY - hh * 3.5;
          let alpha = Math.min(1, t * 1.4);

          if (snapA.meta?.floating) {
            const posA = domain.getFloatingPos(snapA.resolved, snapA.meta.floating, structView);
            if (posA) {
              startX = posA.x;
              startY = posA.y;
              alpha = 1;
            }
          }

          const activeFloat = t > 0.95 ? snapB.meta.floating : (snapA.meta?.floating || snapB.meta.floating);
          floatingInfo = {
            x: lerp(startX, posB.x, t),
            y: lerp(startY, posB.y, t),
            scale: 0.86,
            alpha,
            value: activeFloat.val,
            targetX: posB.targetX,
            targetY: posB.targetY,
            targetVal: activeFloat.targetVal,
            isNullTarget: Boolean(snapB.meta.floating.isNullTarget),
            pillOnly: isPillOnly,
            decisionText: snapB.meta.floating.decision,
            showDecision: snapB.meta.floating.targetVal !== undefined
          };
        }
      } else if (isGhostDiving) {
        const posA = domain.getFloatingPos(snapA.resolved, snapA.meta.floating, structView);
        const dest = snapB.resolved.keyPositions.get(snapA.meta.floating.val);
        if (posA && dest) {
          floatingInfo = {
            x: lerp(posA.x, dest.x, t),
            y: lerp(posA.y, dest.y, t),
            scale: 0.96,
            alpha: 1,
            value: snapA.meta.floating.val,
            targetX: dest.x,
            targetY: dest.y,
            isNullTarget: true,
            pillOnly: false,
            showDecision: false
          };
        }
      } else if (!snapB && snapA.meta?.floating) {
        const posA = domain.getFloatingPos(snapA.resolved, snapA.meta.floating, structView);
        if (posA) {
          floatingInfo = {
            x: posA.x,
            y: posA.y,
            scale: 0.86,
            alpha: 1,
            value: snapA.meta.floating.val,
            targetX: posA.targetX,
            targetY: posA.targetY,
            targetVal: snapA.meta.floating.targetVal,
            isNullTarget: Boolean(snapA.meta.floating.isNullTarget),
            pillOnly: Boolean(snapA.meta.floating.pillOnly),
            decisionText: snapA.meta.floating.decision,
            showDecision: snapA.meta.floating.targetVal !== undefined
          };
        }
      }

      if (floatingInfo) {
        vc.createTreeFloatingProbe(theme, scene, {
          ...floatingInfo,
          r: M.nodeRadius,
          targetHalfH: hh,
          showDecision: false
        });
        if (floatingInfo.showDecision && floatingInfo.decisionText) {
          const isMatch = floatingInfo.decisionText.includes('=');
          const pillStroke = isMatch ? theme.FOUND : theme.VISIT;
          scene.addOverlay({
            id: 'floating:decision',
            kind: 'pill',
            x: floatingInfo.pillOnly
              ? floatingInfo.x
              : floatingInfo.x + M.nodeRadius + 10 + (floatingInfo.decisionText.length * 3.5 + 8),
            y: floatingInfo.y,
            h: 22,
            padX: 14,
            radius: 11,
            fill: theme.PILL_BG,
            stroke: pillStroke,
            lineWidth: 1.5,
            text: floatingInfo.decisionText,
            textColor: theme.PILL_TEXT,
            font: std.fonts.treeDecisionPill,
            alpha: floatingInfo.alpha
          });
        }
      }

      // 5. Flying key chips (borderless circles for split promotion, merge drop, borrow, swap!)
      flyingKeys.forEach(fk => {
        const fill = resolveFill(theme, fk.colorKey || 'FLY_BG');
        const textColor = resolveTextColor(theme, fk.colorKey || 'FLY_BG');
        const rad = fk.r * fk.scale;
        scene.addRecord({
          id: `fly:${fk.val}`,
          interactive: false,
          abovePointers: true,
          shape: 'circle',
          x: fk.x,
          y: fk.y,
          r: rad,
          scale: 1,
          alpha: fk.alpha,
          fill,
          stroke: fill,
          lineWidth: 0,
          text: String(fk.val),
          textColor,
          font: `700 ${Math.round(vp.valueFontSize(String(fk.val), 18, 'tree') * fk.scale)}px ${vp.FONT_VALUE}`
        });
      });

      return scene.build();
    }
  });

  domain.TwoThreeSceneCompiler = TwoThreeSceneCompiler;
})(globalThis);
