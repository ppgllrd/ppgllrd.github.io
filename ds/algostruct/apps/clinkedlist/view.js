(function (root) {
  const domain = root.AlgoStruct.domains.clinkedlist;
  const { VISUAL, resolvePointerState } = domain;
  class Renderer {
    constructor(ctx, camera, theme) { this.ctx = ctx; this.camera = camera; this.theme = theme; this.cell = VISUAL.node.cell; this.nodeW = VISUAL.node.width; }
                getSceneBounds(s) {
                    const b = {
                        minX: VISUAL.bounds.defaultMinX,
                        minY: VISUAL.bounds.defaultMinY,
                        maxX: VISUAL.bounds.defaultMaxX,
                        maxY: VISUAL.bounds.defaultMaxY
                    };
                    if (!s) return b;

                    (s.nodes || []).forEach(n => {
                        b.minX = Math.min(b.minX, n.x - VISUAL.bounds.nodeLeftPadding);
                        b.maxX = Math.max(b.maxX, n.x + VISUAL.bounds.nodeRightPadding);
                        b.minY = Math.min(b.minY, n.y - VISUAL.bounds.nodeTopPadding);
                        b.maxY = Math.max(b.maxY, n.y + VISUAL.bounds.nodeBottomPadding);
                    });

                    if (s.pnode) {
                        b.minX = Math.min(b.minX, s.pnode.x - VISUAL.bounds.pnodeLeftPadding);
                        b.maxX = Math.max(b.maxX, s.pnode.x + VISUAL.bounds.pnodeRightPadding);
                        b.minY = Math.min(b.minY, s.pnode.y - VISUAL.bounds.pnodeTopPadding);
                        b.maxY = Math.max(b.maxY, s.pnode.y + VISUAL.bounds.pnodeBottomPadding);
                    }

                    (s.ptrs || []).forEach(p => {
                        b.minX = Math.min(b.minX, p.x - VISUAL.bounds.pointerLeftPadding);
                        b.maxX = Math.max(b.maxX, p.x + VISUAL.bounds.pointerRightPadding);
                        b.minY = Math.min(b.minY, p.y - VISUAL.bounds.pointerTopPadding);
                        b.maxY = Math.max(b.maxY, p.y + VISUAL.bounds.pointerBottomPadding);
                    });

                    return b;
                }

                hasActiveFlash(s) {
                    if (!s) return false;
                    if (s.flashPFirst || s.flashPLast || s.flashSize || s.flashPNext !== undefined ||
                        s.flashPNodeCross || s.flashAuxCross) return true;
                    if ((s.flashPtrs && s.flashPtrs.length > 0) || (s.flashPtrCross && s.flashPtrCross.length > 0)) return true;
                    return (s.nodes || []).some(n => n.flashNew || n.flashPNext || n.flashElement || n.flashNodeCross);
                }

                interp(A, B, t) {
                    const lerp = (x, y) => x + (y - x) * t;
                    const nodeMap = s => new Map((s.nodes || []).map(n => [n.id, n]));
                    const nodeTip = (s, id, mode = 'middle') => {
                        const n = nodeMap(s).get(id);
                        if (!n) return null;
                        return {
                            x: n.x,
                            y: mode === 'corner' ? n.y : (mode === 'last' ? n.y + this.cell * VISUAL.struct.lastArrowTargetYFactor : n.y + this.cell / 2)
                        };
                    };
                    const explicitTip = (o, kind) => {
                        if (!o) return null;
                        if (kind === 'first' && o.firstTargetX !== undefined && o.firstTargetY !== undefined) {
                            return { x: o.firstTargetX, y: o.firstTargetY };
                        }
                        if (kind === 'last' && o.lastTargetX !== undefined && o.lastTargetY !== undefined) {
                            return { x: o.lastTargetX, y: o.lastTargetY };
                        }
                        if (o.targetX !== undefined && o.targetY !== undefined) {
                            return { x: o.targetX, y: o.targetY };
                        }
                        return null;
                    };
                    const pointerTip = (s, p, mode = 'corner') => {
                        if (!p) return null;
                        return nodeTip(s, p.target, mode) || explicitTip(p);
                    };
                    const interpolateTip = (ta, tb, prefix = 'tip') => {
                        if (ta && tb) {
                            return {
                                [prefix + 'X']: lerp(ta.x, tb.x),
                                [prefix + 'Y']: lerp(ta.y, tb.y)
                            };
                        }
                        return {};
                    };

                    const ma = new Map((A.nodes || []).map(n => [n.id, n]));
                    const mb = new Map((B.nodes || []).map(n => [n.id, n]));
                    const ids = new Set([...ma.keys(), ...mb.keys()]);
                    const nodes = [];

                    ids.forEach(id => {
                        const a = ma.get(id);
                        const b = mb.get(id);
                        if (a && b) {
                            let tipA = nodeTip(A, a.next, 'middle');
                            let tipB = nodeTip(B, b.next, 'middle');
                            if (!tipA && tipB && (a.next === null || a.next === undefined)) {
                                tipA = { x: a.x + this.cell + this.cell / 2, y: a.y + this.cell / 2 };
                            } else if (tipA && !tipB && (b.next === null || b.next === undefined) && t < 0.96) {
                                tipB = { x: b.x + this.cell + this.cell / 2, y: b.y + this.cell / 2 };
                            }
                            const linkTip = interpolateTip(tipA, tipB);
                            const dA = a.detourAmount ?? (a.detourNext ? 1 : 0);
                            const dB = b.detourAmount ?? (b.detourNext ? 1 : 0);
                            nodes.push({
                                ...b,
                                x: lerp(a.x, b.x),
                                y: lerp(a.y, b.y),
                                ...linkTip,
                                alpha: 1,
                                detourAmount: (a.detourAmount !== undefined || b.detourAmount !== undefined) ? dA + (dB - dA) * t : b.detourAmount
                            });
                        } else if (b && !a) {
                            nodes.push({ ...b, alpha: Math.min(1, t * 1.6) });
                        } else if (a && !b && t < 0.85) {
                            nodes.push({ ...a, deleted: true, alpha: Math.max(0, 1 - t * 1.15) });
                        }
                    });

                    let pnode = null;
                    if (A.pnode && B.pnode) {
                        const pnodeTip = interpolateTip(pointerTip(A, A.pnode, 'middle'), pointerTip(B, B.pnode, 'middle'));
                        pnode = {
                            ...B.pnode,
                            x: lerp(A.pnode.x, B.pnode.x),
                            y: lerp(A.pnode.y, B.pnode.y),
                            alpha: 1,
                            ...pnodeTip
                        };
                    } else if (B.pnode) {
                        pnode = { ...B.pnode, alpha: Math.min(1, t * 1.6) };
                    } else if (A.pnode && t < 0.85) {
                        pnode = { ...A.pnode, alpha: Math.max(0, 1 - t * 1.4) };
                    }

                    let ptrs = null;
                    if (A.ptrs || B.ptrs) {
                        const pa = new Map((A.ptrs || []).map(p => [p.label, p]));
                        const pb = new Map((B.ptrs || []).map(p => [p.label, p]));
                        ptrs = [];
                        new Set([...pa.keys(), ...pb.keys()]).forEach(label => {
                            const a = pa.get(label);
                            const b = pb.get(label);
                            if (a && b) {
                                let tipA = pointerTip(A, a, 'corner');
                                let tipB = pointerTip(B, b, 'corner');
                                if (!tipA && tipB && (a.target === null || a.target === undefined)) {
                                    tipA = { x: a.x + VISUAL.pointerBox.centerX, y: a.y + VISUAL.pointerBox.centerY };
                                } else if (tipA && !tipB && (b.target === null || b.target === undefined) && t < 0.96) {
                                    tipB = { x: b.x + VISUAL.pointerBox.centerX, y: b.y + VISUAL.pointerBox.centerY };
                                }
                                const tip = interpolateTip(tipA, tipB);
                                ptrs.push({ ...b, x: lerp(a.x, b.x), y: lerp(a.y, b.y), alpha: 1, ...tip });
                            } else if (b) {
                                ptrs.push({ ...b, alpha: Math.min(1, t * 1.6) });
                            } else if (a && t < 0.85) {
                                ptrs.push({ ...a, alpha: Math.max(0, 1 - t * 1.4) });
                            }
                        });
                    }

                    const sx = VISUAL.struct.x + VISUAL.struct.fieldWidth / 2;
                    const syFirst = VISUAL.struct.y + this.cell / 2;
                    const syLast = VISUAL.struct.y + this.cell + this.cell / 2;

                    let fTipA = nodeTip(A, A.firstId, 'middle') || explicitTip(A, 'first');
                    let fTipB = nodeTip(B, B.firstId, 'middle') || explicitTip(B, 'first');
                    if (!fTipA && fTipB && (A.firstId === null || A.firstId === undefined)) fTipA = { x: sx, y: syFirst };
                    else if (fTipA && !fTipB && (B.firstId === null || B.firstId === undefined) && t < 0.96) fTipB = { x: sx, y: syFirst };
                    const pFirstTip = interpolateTip(fTipA, fTipB, 'firstTip');

                    let lTipA = nodeTip(A, A.lastId, 'last') || explicitTip(A, 'last');
                    let lTipB = nodeTip(B, B.lastId, 'last') || explicitTip(B, 'last');
                    if (!lTipA && lTipB && (A.lastId === null || A.lastId === undefined)) lTipA = { x: sx, y: syLast };
                    else if (lTipA && !lTipB && (B.lastId === null || B.lastId === undefined) && t < 0.96) lTipB = { x: sx, y: syLast };
                    const pLastTip = interpolateTip(lTipA, lTipB, 'lastTip');

                    const pfA = A.pFirstDetourAmount ?? (A.detourPFirst ? 1 : 0);
                    const pfB = B.pFirstDetourAmount ?? (B.detourPFirst ? 1 : 0);
                    const pFirstDetourAmount = (A.pFirstDetourAmount !== undefined || B.pFirstDetourAmount !== undefined)
                        ? pfA + (pfB - pfA) * t
                        : B.pFirstDetourAmount;

                    return {
                        ...B,
                        nodes,
                        pnode,
                        ptrs,
                        ...pFirstTip,
                        ...pLastTip,
                        pFirstDetourAmount
                    };
                }

                getRefColor(isRed, isGreen, isDangling = false, defaultColor = this.theme.PTR_BLUE) {
                    if (isRed) return this.theme.RED;
                    if (isGreen) return this.theme.GREEN;
                    if (isDangling) return this.theme.DANGLING;
                    return defaultColor;
                }

                renderScene(s) {
                    this.lastDrawnNodes = s.nodes || [];
                    this.drawStructBoxes(s);
                    (s.nodes || []).forEach(n => this.drawNode({
                        ...n,
                        redPNext: (s.redPNext || []).includes(n.id),
                        greenPNext: (s.greenPNext || []).includes(n.id)
                    }));
                    if (s.pnode) this.drawPNodeBox(s);
                    this.drawStructArrows(s);
                    this.drawLinks(s);
                    if (s.ptrs) this.drawAuxPointers(s);
                    if (s.pnode) this.drawPNodeArrow(s);
                    this.drawOverlays(s);

                    if (this.hoveredNode) {
                        const live = this.lastDrawnNodes.find(n => n.id === this.hoveredNode.id);
                        if (live) this.drawNodeTooltip(live, s);
                    }
                }

                nodeById(s, id) {
                    return (s.nodes || []).find(n => n.id === id);
                }

                drawNode(n) {
                    const w = this.cell;
                    const x = n.x;
                    const y = n.y;
                    const alpha = n.alpha !== undefined ? n.alpha : 1;
                    const isHovered = this.hoveredNode && this.hoveredNode.id === n.id;

                    if (isHovered) {
                        this.paintRect(x - 4, y - 4, this.nodeW + 8, w + 8, 'transparent', {
                            stroke: this.theme.RING_FOCUS,
                            lineWidth: 2.5,
                            radius: 10
                        });
                    }

                    this.paintRect(x, y, w - w * 0.02, w, this.theme.NODE_VAL_BG, { alpha, radius: 7 });
                    this.paintRect(x + w + w * 0.02, y, w, w, this.theme.NODE_PTR_BG, { alpha, radius: 7 });

                    const str = String(n.e);
                    const fontSize = str.length <= 2 ? 28 : str.length === 3 ? 21 : str.length === 4 ? 17 : 13;
                    this.paintText(str, x + w / 2, y + w / 2 + VISUAL.node.valueBaselineCorrection, {
                        font: `700 ${fontSize}px "Segoe UI", Arial, sans-serif`,
                        fill: this.theme.VAL_TEXT,
                        alpha
                    });

                    const nextState = resolvePointerState(n.nextState, n.next);
                    if (nextState !== 'uninitialized') {
                        const dotCol = this.getRefColor(n.redPNext, n.greenPNext, false);
                        this.paintDot(
                            x + w + w / 2,
                            y + w / 2,
                            VISUAL.node.pointerDotRadius,
                            dotCol,
                            alpha
                        );
                    }

                    if (n.index !== undefined) {
                        this.paintText(n.index, x + w - VISUAL.node.indexLabelOffsetX, y - VISUAL.node.indexLabelOffsetY, {
                            font: VISUAL.fonts.index,
                            fill: this.theme.TEXT_DARK,
                            baseline: 'alphabetic',
                            alpha
                        });
                    }
                }

                drawStructBoxes(s) {
                    const x = VISUAL.struct.x;
                    const y = VISUAL.struct.y;
                    const w = VISUAL.struct.fieldWidth;
                    const h = this.cell;
                    const pListCol = this.getRefColor(false, s.greenPList, false, this.theme.LIST_ARROW);

                    this.paintText('p_list', x - VISUAL.struct.listLabelOffsetX, y - VISUAL.struct.listLabelOffsetY, {
                        font: VISUAL.fonts.structLabel,
                        fill: this.theme.TEXT_DARK,
                        align: 'right',
                        baseline: 'alphabetic'
                    });
                    this.paintRect(
                        x - VISUAL.struct.listPointerBoxOffsetX,
                        y - VISUAL.struct.listPointerBoxOffsetY,
                        w,
                        h,
                        this.theme.LIST_BG,
                        { radius: 7 }
                    );
                    this.paintDot(
                        x - VISUAL.struct.listPointerDotOffsetX,
                        y - VISUAL.struct.listPointerDotOffsetY,
                        VISUAL.struct.pointerDotRadius,
                        pListCol
                    );

                    [
                        ['p_first', this.theme.NODE_PTR_BG, s.firstId],
                        ['p_last', this.theme.NODE_PTR_BG, s.lastId],
                        ['size', this.theme.NODE_VAL_BG, s.size]
                    ].forEach(([label, bg, val], i) => {
                        const yy = y + i * h;
                        this.paintText(label, x - VISUAL.struct.labelOffsetX, yy + h / 2, {
                            font: VISUAL.fonts.structLabel,
                            fill: this.theme.TEXT_DARK,
                            align: 'right',
                            baseline: 'middle'
                        });
                        this.paintRect(x, yy, w, h * VISUAL.struct.rowHeightFactor, bg, { radius: 7 });

                        if (label === 'size') {
                            this.paintText(String(val), x + w / 2, yy + h / 2 + VISUAL.node.valueBaselineCorrection, {
                                font: `700 30px "Segoe UI", Arial, sans-serif`,
                                fill: this.theme.VAL_TEXT
                            });
                        } else {
                            const hasExplicitCoords = label === 'p_first'
                                ? (s.firstTargetX !== undefined && s.firstTargetY !== undefined)
                                : (s.lastTargetX !== undefined && s.lastTargetY !== undefined);
                            const fieldState = resolvePointerState(
                                label === 'p_first' ? s.firstState : s.lastState,
                                val,
                                hasExplicitCoords
                            );
                            if (fieldState !== 'uninitialized') {
                                const isDangling = label === 'p_first'
                                    ? (Boolean(s.firstDangling) || (val !== null && val !== undefined && !this.nodeById(s, val) && hasExplicitCoords))
                                    : (Boolean(s.lastDangling) || (val !== null && val !== undefined && !this.nodeById(s, val) && hasExplicitCoords));
                                const isRed = label === 'p_first' ? s.redPFirst : (s.redPLast || s.markPLastArrow);
                                const isGreen = label === 'p_first' ? s.greenPFirst : s.greenPLast;
                                const col = this.getRefColor(isRed, isGreen, isDangling);
                                this.paintDot(x + w / 2, yy + h / 2, VISUAL.struct.pointerDotRadius, col);
                            }
                        }
                    });
                }

                drawStructArrows(s) {
                    const x = VISUAL.struct.x;
                    const y = VISUAL.struct.y;
                    const w = VISUAL.struct.fieldWidth;
                    const h = this.cell;
                    const pListCol = this.getRefColor(false, s.greenPList, false, this.theme.LIST_ARROW);

                    this.arrow(
                        x - VISUAL.struct.listPointerDotOffsetX,
                        y - VISUAL.struct.listPointerDotOffsetY,
                        x,
                        y + VISUAL.struct.listPointerArrowTargetYOffset,
                        pListCol,
                        VISUAL.stroke.normalWidth
                    );

                    const f = this.nodeById(s, s.firstId);
                    const l = this.nodeById(s, s.lastId);
                    const firstX = s.firstTipX ?? (f ? f.x : s.firstTargetX);
                    const firstY = s.firstTipY ?? (f ? f.y + h / 2 : s.firstTargetY);

                    if (firstX !== undefined && firstY !== undefined) {
                        const firstAmount = s.pFirstDetourAmount ?? (s.detourPFirst ? 1 : 0);
                        const isFirstDangling = Boolean(s.firstDangling) ||
                            (s.firstId !== null && s.firstId !== undefined && !f);
                        const firstColor = this.getRefColor(s.redPFirst, s.greenPFirst, isFirstDangling);
                        if (firstAmount > VISUAL.stroke.detourThreshold) {
                            this.detourArrow(x + w / 2, y + h / 2, firstX, firstY, firstColor, VISUAL.stroke.normalWidth, firstAmount);
                        } else {
                            this.arrow(x + w / 2, y + h / 2, firstX, firstY, firstColor, VISUAL.stroke.normalWidth, isFirstDangling);
                        }
                    }

                    const lastX = s.lastTipX ?? (l ? l.x : s.lastTargetX);
                    const lastY = s.lastTipY ?? (l ? l.y + this.cell * VISUAL.struct.lastArrowTargetYFactor : s.lastTargetY);
                    if (lastX !== undefined && lastY !== undefined) {
                        const isLastDangling = Boolean(s.lastDangling) ||
                            (s.lastId !== null && s.lastId !== undefined && !l);
                        const lastCol = this.getRefColor(s.redPLast || s.markPLastArrow, s.greenPLast, isLastDangling);
                        if (((s.nodes && s.nodes.length === 1) || s.straightPLastArrow || s.lastId === null || s.lastId === undefined) && !s.keepCurvedPLastArrow) {
                            this.arrow(x + w / 2, y + h + h / 2, lastX, lastY, lastCol, VISUAL.stroke.normalWidth, isLastDangling);
                        } else {
                            this.lastArrow(x + w / 2, y + h + h / 2, lastX, lastY, lastCol, VISUAL.stroke.normalWidth, 1, isLastDangling);
                        }
                    }
                }

                drawLinks(s) {
                    (s.nodes || []).forEach(n => {
                        if ((n.next === null || n.next === undefined) && n.tipX === undefined) return;
                        const to = this.nodeById(s, n.next);
                        const tx = n.tipX ?? (to ? to.x : undefined);
                        const ty = n.tipY ?? (to ? to.y + this.cell / 2 : undefined);
                        if (tx === undefined || ty === undefined) return;

                        const px = n.x + this.cell + this.cell / 2;
                        const py = n.y + this.cell / 2;
                        const amount = n.detourAmount ?? (n.detourNext ? 1 : 0);
                        const isRed = (s.redPNext || []).includes(n.id);
                        const isGreen = (s.greenPNext || []).includes(n.id);
                        const linkColor = this.getRefColor(isRed, isGreen, false);
                        const alpha = n.alpha !== undefined ? n.alpha : 1;

                        if (amount > VISUAL.stroke.detourThreshold) {
                            this.detourArrow(px, py, tx, ty, linkColor, VISUAL.stroke.normalWidth, amount, alpha);
                        } else {
                            this.arrow(px, py, tx, ty, linkColor, VISUAL.stroke.normalWidth, false, alpha);
                        }
                    });
                }

                drawPNodeBox(s) {
                    const p = s.pnode;
                    const alpha = p.alpha !== undefined ? p.alpha : 1;
                    const state = resolvePointerState(p.state, p.target);
                    this.paintText(p.label || 'p_node', p.x - VISUAL.pointerBox.labelOffsetX, p.y + VISUAL.pointerBox.labelBaselineOffsetY, {
                        font: VISUAL.fonts.pointerLabel,
                        fill: this.theme.TEXT_DARK,
                        align: 'right',
                        baseline: 'alphabetic',
                        alpha
                    });
                    this.paintRect(p.x, p.y, VISUAL.pointerBox.width, VISUAL.pointerBox.height, this.theme.NODE_PTR_BG, { alpha, radius: 7 });
                    if (state !== 'uninitialized') {
                        const col = this.getRefColor(s.redPNode, s.greenPNode, false);
                        this.paintDot(
                            p.x + VISUAL.pointerBox.centerX,
                            p.y + VISUAL.pointerBox.centerY,
                            VISUAL.pointerBox.dotRadius,
                            col,
                            alpha
                        );
                    }
                }

                drawPNodeArrow(s) {
                    const p = s.pnode;
                    const t = this.nodeById(s, p.target);
                    const tx = p.tipX ?? (t ? t.x : undefined);
                    const ty = p.tipY ?? (t ? t.y + this.cell / 2 : undefined);
                    if (tx !== undefined && ty !== undefined) {
                        const alpha = p.alpha !== undefined ? p.alpha : 1;
                        const col = this.getRefColor(s.redPNode, s.greenPNode, false);
                        this.arrow(
                            p.x + VISUAL.pointerBox.centerX,
                            p.y + VISUAL.pointerBox.centerY,
                            tx,
                            ty,
                            col,
                            VISUAL.stroke.normalWidth,
                            false,
                            alpha
                        );
                    }
                }

                drawAuxPointers(s) {
                    (s.ptrs || []).forEach(p => {
                        const alpha = p.alpha !== undefined ? p.alpha : 1;
                        const t = this.nodeById(s, p.target);
                        const hasExplicitCoords = p.targetX !== undefined && p.targetY !== undefined;
                        const isDangling = Boolean(p.dangling) ||
                            (p.target !== null && p.target !== undefined && !t && hasExplicitCoords);
                        const isRed = (s.redPtrs || []).includes(p.label);
                        const isGreen = (s.greenPtrs || []).includes(p.label);
                        const col = this.getRefColor(isRed, isGreen, isDangling);
                        const state = resolvePointerState(p.state, p.target, hasExplicitCoords);

                        this.paintText(p.label, p.x + VISUAL.pointerBox.centerX, p.y - VISUAL.pointerBox.auxLabelYOffset, {
                            font: VISUAL.fonts.auxPointerLabel,
                            fill: this.theme.TEXT_DARK,
                            align: 'center',
                            baseline: 'alphabetic',
                            alpha
                        });
                        this.paintRect(p.x, p.y, VISUAL.pointerBox.width, VISUAL.pointerBox.height, this.theme.NODE_PTR_BG, { alpha, radius: 7 });

                        if (state !== 'uninitialized') {
                            this.paintDot(
                                p.x + VISUAL.pointerBox.centerX,
                                p.y + VISUAL.pointerBox.centerY,
                                VISUAL.pointerBox.dotRadius,
                                col,
                                alpha
                            );
                        }

                        const tx = p.tipX ?? (t ? t.x : p.targetX);
                        const ty = p.tipY ?? (t ? t.y : p.targetY);
                        if (tx !== undefined && ty !== undefined) {
                            this.arrow(
                                p.x + VISUAL.pointerBox.centerX,
                                p.y + VISUAL.pointerBox.centerY,
                                tx,
                                ty,
                                col,
                                VISUAL.stroke.normalWidth,
                                isDangling,
                                alpha
                            );
                        }
                    });
                }

                drawOverlays(s) {
                    const sx = VISUAL.struct.x + VISUAL.struct.fieldWidth / 2;
                    const sy = VISUAL.struct.y;
                    const h = this.cell;

                    if (s.flashPFirst) this.flashCircle(sx, sy + h / 2, VISUAL.overlay.structFlashRadius);
                    if (s.flashPLast) this.flashCircle(sx, sy + h + h / 2, VISUAL.overlay.structFlashRadius);
                    if (s.flashSize) this.flashCircle(sx, sy + 2 * h + h / 2, VISUAL.overlay.structFlashRadius);

                    (s.nodes || []).forEach(n => {
                        if (n.flashNew) {
                            this.roundFlash(
                                n.x - VISUAL.node.flashPadding,
                                n.y - VISUAL.node.flashPadding,
                                this.nodeW + VISUAL.overlay.nodeFlashExpansion,
                                this.cell + VISUAL.overlay.nodeFlashExpansion
                            );
                        }
                        if (n.flashPNext || s.flashPNext === n.id) {
                            this.flashCircle(n.x + this.cell + this.cell / 2, n.y + this.cell / 2, VISUAL.overlay.pNextFlashRadius);
                        }
                        if (n.flashElement || s.flashElement === n.id) {
                            this.roundFlash(
                                n.x - VISUAL.node.elementFlashPadding,
                                n.y - VISUAL.node.elementFlashPadding,
                                this.cell + VISUAL.overlay.elementFlashExpansion,
                                this.cell + VISUAL.overlay.elementFlashExpansion
                            );
                        }
                        if (n.flashNodeCross) {
                            this.cross(n.x, n.y, this.nodeW, this.cell);
                        }
                    });

                    if (s.flashPNodeCross && s.pnode) {
                        this.cross(s.pnode.x, s.pnode.y, VISUAL.pointerBox.width, VISUAL.pointerBox.height);
                    }
                    if (s.flashAuxCross) {
                        (s.ptrs || []).forEach(p => this.cross(p.x, p.y, VISUAL.pointerBox.width, VISUAL.pointerBox.height));
                    }
                    if (s.flashPtrs) {
                        (s.ptrs || []).forEach(p => {
                            if (s.flashPtrs.includes(p.label)) {
                                this.flashCircle(p.x + VISUAL.pointerBox.centerX, p.y + VISUAL.pointerBox.centerY, 28);
                            }
                        });
                    }
                    if (s.flashPtrCross) {
                        (s.ptrs || []).forEach(p => {
                            if (s.flashPtrCross.includes(p.label)) {
                                this.cross(p.x, p.y, VISUAL.pointerBox.width, VISUAL.pointerBox.height);
                            }
                        });
                    }
                }

                drawNodeTooltip(node, scene) {
                    const ctx = this.ctx;
                    const nextNode = node.next !== null && node.next !== undefined ? this.nodeById(scene, node.next) : null;
                    const nextStr = node.nextState === 'uninitialized'
                        ? 'uninitialized'
                        : (nextNode ? nextNode.e : 'NULL');
                    const idxStr = node.index !== undefined ? node.index : '-';
                    const labelText = `Index: ${idxStr} | Value: ${node.e} | p_next -> ${nextStr}`;

                    const invScale = 1 / this.camera.scale;
                    const tx = node.x + this.nodeW / 2;
                    const ty = node.y - (28 * invScale);

                    ctx.save();
                    ctx.translate(tx, ty);
                    ctx.scale(invScale, invScale);

                    ctx.font = '600 12.5px "Segoe UI", Arial, sans-serif';
                    const metrics = ctx.measureText(labelText);
                    const w = metrics.width + 18;
                    const h = 26;

                    ctx.fillStyle = this.theme.PILL_BG;
                    ctx.strokeStyle = this.theme.PILL_BORDER;
                    ctx.lineWidth = 1.25;
                    ctx.beginPath();
                    ctx.roundRect(-w / 2, -h, w, h, 5);
                    ctx.fill();
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.moveTo(-5, -1);
                    ctx.lineTo(5, -1);
                    ctx.lineTo(0, 5);
                    ctx.closePath();
                    ctx.fillStyle = this.theme.PILL_BG;
                    ctx.fill();

                    ctx.fillStyle = this.theme.PTR_BLUE;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(labelText, 0, -h / 2);

                    ctx.restore();
                }

                paintRect(x, y, w, h, fill, { stroke = null, lineWidth = 0, alpha = 1, radius = 8 } = {}) {
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha *= alpha;
                    c.beginPath();
                    c.roundRect(x, y, w, h, radius);
                    if (fill && fill !== 'transparent') {
                        c.fillStyle = fill;
                        c.fill();
                    }
                    if (stroke && lineWidth > 0) {
                        c.strokeStyle = stroke;
                        c.lineWidth = lineWidth;
                        c.stroke();
                    }
                    c.restore();
                }

                paintText(text, x, y, { font = '24px Arial', fill = '#111', align = 'center', baseline = 'middle', alpha = 1 } = {}) {
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha *= alpha;
                    c.fillStyle = fill;
                    c.font = font;
                    c.textAlign = align;
                    c.textBaseline = baseline;
                    c.fillText(String(text), x, y);
                    c.restore();
                }

                paintDot(x, y, r, fill, alpha = 1) {
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha *= alpha;
                    c.fillStyle = fill;
                    c.beginPath();
                    c.arc(x, y, r, 0, Math.PI * 2);
                    c.fill();
                    c.restore();
                }

                flash() {
                    return VISUAL.animation.flashMinAlpha +
                        VISUAL.animation.flashMaxAlphaDelta * Math.abs(Math.sin(performance.now() / VISUAL.animation.flashPeriodMs));
                }

                flashCircle(x, y, r) {
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha = this.flash();
                    c.strokeStyle = this.theme.RED;
                    c.lineWidth = VISUAL.stroke.flashWidth;
                    c.beginPath();
                    c.arc(x, y, r, 0, Math.PI * 2);
                    c.stroke();
                    c.restore();
                }

                roundFlash(x, y, w, h) {
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha = this.flash();
                    c.strokeStyle = this.theme.RED;
                    c.lineWidth = VISUAL.stroke.flashWidth;
                    c.beginPath();
                    c.roundRect(x, y, w, h, VISUAL.overlay.nodeFlashCornerRadius);
                    c.stroke();
                    c.restore();
                }

                cross(x, y, w, h) {
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha = this.flash();
                    c.strokeStyle = this.theme.RED;
                    c.lineWidth = VISUAL.stroke.crossWidth;
                    c.beginPath();
                    c.moveTo(x - VISUAL.overlay.crossExpansion, y - VISUAL.overlay.crossExpansion);
                    c.lineTo(x + w + VISUAL.overlay.crossExpansion, y + h + VISUAL.overlay.crossExpansion);
                    c.moveTo(x + w + VISUAL.overlay.crossExpansion, y - VISUAL.overlay.crossExpansion);
                    c.lineTo(x - VISUAL.overlay.crossExpansion, y + h + VISUAL.overlay.crossExpansion);
                    c.stroke();
                    c.restore();
                }

                arrow(x1, y1, x2, y2, col = this.theme.PTR_BLUE, lw = VISUAL.stroke.normalWidth, dashed = false, alpha = 1) {
                    if (Math.hypot(x2 - x1, y2 - y1) < 2) return;
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha *= alpha;
                    c.strokeStyle = col;
                    c.lineWidth = lw;
                    if (dashed) c.setLineDash([8, 6]);
                    const a = Math.atan2(y2 - y1, x2 - x1);
                    const shorten = VISUAL.stroke.arrowHeadLength * 0.8;
                    const endX = x2 - shorten * Math.cos(a);
                    const endY = y2 - shorten * Math.sin(a);
                    c.beginPath();
                    c.moveTo(x1, y1);
                    c.lineTo(endX, endY);
                    c.stroke();
                    this.head(x1, y1, x2, y2, col);
                    c.restore();
                }

                lastArrow(x1, y1, x2, y2, col = this.theme.PTR_BLUE, lw = VISUAL.stroke.normalWidth, alpha = 1, dashed = false) {
                    const c = this.ctx;
                    const dx = VISUAL.stroke.lastArrowHorizontalOffset;
                    c.save();
                    c.globalAlpha *= alpha;
                    c.strokeStyle = col;
                    c.lineWidth = lw;
                    if (dashed) c.setLineDash([8, 6]);
                    const r = 16;
                    const cornerX = x2 - dx;
                    const a = Math.atan2(y2 - y1, x2 - cornerX);
                    const shorten = VISUAL.stroke.arrowHeadLength * 0.8;
                    const endX = x2 - shorten * Math.cos(a);
                    const endY = y2 - shorten * Math.sin(a);
                    c.beginPath();
                    c.moveTo(x1, y1);
                    if (cornerX > x1) {
                        c.arcTo(cornerX, y1, x2, y2, r);
                    }
                    c.lineTo(endX, endY);
                    c.stroke();
                    this.head(cornerX, y1, x2, y2, col);
                    c.restore();
                }

                detourArrow(x1, y1, x2, y2, col = this.theme.PTR_BLUE, lw = VISUAL.stroke.normalWidth, amount = 1, alpha = 1) {
                    const c = this.ctx;
                    const d = VISUAL.stroke.detourOffset * amount;
                    c.save();
                    c.globalAlpha *= alpha;
                    c.strokeStyle = col;
                    c.lineWidth = lw;
                    const midY = y1 + d;
                    const r = d / 3;
                    const a = Math.atan2(y2 - midY, x2 - (x2 - d));
                    const shorten = VISUAL.stroke.arrowHeadLength * 0.8;
                    const endX = x2 - shorten * Math.cos(a);
                    const endY = y2 - shorten * Math.sin(a);
                    c.beginPath();
                    c.moveTo(x1, y1);
                    c.arcTo(x1 + d, midY, x2 - d, midY, r);
                    c.arcTo(x2 - d, midY, x2, y2, r);
                    c.lineTo(endX, endY);
                    c.stroke();
                    this.head(x2 - d, midY, x2, y2, col);
                    c.restore();
                }

                head(x1, y1, x2, y2, col) {
                    const c = this.ctx;
                    const a = Math.atan2(y2 - y1, x2 - x1);
                    const size = VISUAL.stroke.arrowHeadLength;
                    c.save();
                    c.fillStyle = col;
                    c.translate(x2, y2);
                    c.rotate(a);
                    c.beginPath();
                    c.moveTo(0, 0);
                    c.lineTo(-size * 1.4, -size / 2);
                    c.quadraticCurveTo(-size * 0.9, 0, -size * 1.4, size / 2);
                    c.closePath();
                    c.fill();
                    c.restore();
                }

                easeInOut(t) {
                    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
                }
            }

  domain.Renderer = Renderer;
})(globalThis);
