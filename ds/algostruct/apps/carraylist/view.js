(function (root) {
  const domain = root.AlgoStruct.domains.carraylist;
  const { VISUAL } = domain;
  class Renderer {
    constructor(ctx, camera, theme) { this.ctx = ctx; this.camera = camera; this.theme = theme; this.cell = VISUAL.cell; }
                layoutScene(s) {
                    (s.cells || []).forEach((c, i) => {
                        if (c.x === undefined) c.x = VISUAL.arrayLeftX + i * VISUAL.cellPitch;
                        if (c.y === undefined) c.y = VISUAL.arrayTopY;
                    });
                    (s.ghosts || []).forEach(g => {
                        if (g.x === undefined) g.x = VISUAL.arrayLeftX + (g.i ?? 0) * VISUAL.cellPitch;
                        if (g.y === undefined) g.y = VISUAL.transientValueY;
                    });
                    (s.ptrs || []).forEach((p, i) => {
                        if (p.x === undefined) p.x = VISUAL.arrayLeftX + (p.i ?? 0) * VISUAL.cellPitch;
                        if (p.y === undefined) p.y = VISUAL.arrayTopY - 95 - i * (this.cell + 6);
                    });
                }

                getSceneBounds(s) {
                    const b = {
                        minX: VISUAL.bounds.defaultMinX,
                        minY: VISUAL.bounds.defaultMinY,
                        maxX: VISUAL.bounds.defaultMaxX,
                        maxY: VISUAL.bounds.defaultMaxY
                    };
                    if (!s) return b;

                    [...(s.cells || []), ...(s.ghosts || [])].forEach(c => {
                        b.minX = Math.min(b.minX, c.x - VISUAL.bounds.leftExtra);
                        b.maxX = Math.max(b.maxX, c.x + VISUAL.bounds.rightExtra);
                        b.minY = Math.min(b.minY, c.y - VISUAL.bounds.topExtra);
                        b.maxY = Math.max(b.maxY, c.y + VISUAL.bounds.bottomExtra);
                    });
                    return b;
                }

                hasActiveFlash(s) {
                    if (!s) return false;
                    if (s.flashElements || s.flashCapacity || s.flashSize) return true;
                    if ((s.flashCells && s.flashCells.length > 0) ||
                        (s.flashCellIds && s.flashCellIds.length > 0) ||
                        (s.crossCells && s.crossCells.length > 0)) return true;
                    return false;
                }

                mix(a, b, t) {
                    const ma = new Map((a || []).map(o => [o.id, o]));
                    const mb = new Map((b || []).map(o => [o.id, o]));
                    const ids = new Set([...ma.keys(), ...mb.keys()]);
                    const sourceIds = new Set((b || []).map(o => o.fromId).filter(id => id !== undefined));
                    const out = [];

                    ids.forEach(id => {
                        const A = ma.get(id);
                        const B = mb.get(id);
                        if (A && B) {
                            out.push({
                                ...B,
                                x: A.x + (B.x - A.x) * t,
                                y: A.y + (B.y - A.y) * t,
                                alpha: 1
                            });
                        } else if (B) {
                            const S = B.fromId !== undefined ? ma.get(B.fromId) : null;
                            if (S) {
                                out.push({
                                    ...B,
                                    x: S.x + (B.x - S.x) * t,
                                    y: S.y + (B.y - S.y) * t,
                                    alpha: 1
                                });
                            } else {
                                out.push({ ...B, alpha: Math.min(1, t * 1.5) });
                            }
                        } else if (A && !sourceIds.has(id) && t < 0.85) {
                            out.push({ ...A, alpha: Math.max(0, 1 - t * 1.15) });
                        }
                    });
                    return out;
                }

                interp(A, B, t) {
                    const getArrayTarget = (s, cells) => {
                        if (s.arrayPointer === false) return null;
                        let c = s.arrayPointerId !== undefined
                            ? (cells || []).find(x => x.id === s.arrayPointerId)
                            : null;
                        if (!c) c = (cells || [])[0];
                        return c ? { x: c.x, y: c.y + this.cell / 2 } : null;
                    };
                    const tipA = getArrayTarget(A, A.cells);
                    const tipB = getArrayTarget(B, B.cells);
                    const arrayPtrTip = (tipA && tipB)
                        ? { arrayPtrTipX: tipA.x + (tipB.x - tipA.x) * t, arrayPtrTipY: tipA.y + (tipB.y - tipA.y) * t }
                        : {};

                    return {
                        ...B,
                        cells: this.mix(A.cells, B.cells, t),
                        ghosts: this.mix(A.ghosts, B.ghosts, t),
                        ptrs: this.mix(A.ptrs, B.ptrs, t),
                        ...arrayPtrTip
                    };
                }

                renderScene(s) {
                    this.lastDrawnCells = s.cells || [];
                    this.drawStruct(s);
                    this.drawArrayPointer(s);
                    this.drawLabels(s);
                    (s.cells || []).forEach(cell => this.drawCell(cell, s));
                    (s.ghosts || []).forEach(g => this.drawGhost(g));
                    this.drawMoves(s);
                    this.drawPtrs(s);
                    this.drawOverlays(s);

                    if (this.hoveredCell) {
                        const live = this.lastDrawnCells.find(c => c.id === this.hoveredCell.id);
                        if (live) this.drawCellTooltip(live, s);
                    }
                }

                drawStruct(s) {
                    const structLeft = VISUAL.structLeftX;
                    const structTop = VISUAL.structTopY;
                    const cell = VISUAL.cell;
                    const center = cell / 2;
                    const labelRightX = structLeft - VISUAL.structLabelGap;
                    const listBoxX = structLeft - VISUAL.listPointerBoxOffsetX;
                    const listBoxY = structTop - VISUAL.listPointerBoxOffsetY;
                    const listDotX = listBoxX + center;
                    const listDotY = listBoxY + center;

                    this.paintText('p_list', listBoxX - VISUAL.listPointerLabelGap, listBoxY + cell * 0.71, {
                        font: '26px monospace',
                        fill: this.theme.TEXT_DARK,
                        align: 'right',
                        baseline: 'alphabetic'
                    });
                    this.paintRect(listBoxX, listBoxY, cell, cell, this.theme.LIST_BG, { radius: 7 });
                    const listCol = s.greenList ? this.theme.GREEN : this.theme.LIST_ARROW;
                    this.paintDot(listDotX, listDotY, VISUAL.dotRadius, listCol);
                    this.arrow(listDotX, listDotY, structLeft, structTop + 8, listCol, 3);

                    [
                        ['elements', this.theme.NODE_PTR_BG, null, Boolean(s.redElements)],
                        ['capacity', this.theme.ACTIVE_BG, s.capacity, Boolean(s.redCapacity)],
                        ['size', this.theme.ACTIVE_BG, s.size, Boolean(s.redSize)]
                    ].forEach(([label, bg, val, isRed], i) => {
                        const rowTop = structTop + i * cell;
                        const rowCenterY = rowTop + center;
                        this.paintText(label, labelRightX, rowCenterY, {
                            font: '25px monospace',
                            fill: this.theme.TEXT_DARK,
                            align: 'right',
                            baseline: 'middle'
                        });
                        this.paintRect(structLeft, rowTop, cell, cell - VISUAL.rowStrokeComp, bg, {
                            stroke: isRed && label !== 'elements' ? this.theme.RED : null,
                            lineWidth: isRed && label !== 'elements' ? 3 : 0,
                            radius: 7
                        });

                        if (label === 'elements') {
                            this.paintDot(
                                structLeft + center,
                                rowCenterY,
                                VISUAL.dotRadius,
                                isRed ? this.theme.RED : this.theme.PTR_BLUE
                            );
                        } else {
                            this.paintText(String(val), structLeft + center, rowCenterY + 2, {
                                font: '700 30px "Segoe UI", Arial, sans-serif',
                                fill: isRed ? this.theme.RED : this.theme.ACTIVE_TEXT
                            });
                        }
                    });
                }

                drawArrayPointer(s) {
                    if (s.arrayPointer === false) return;
                    const center = VISUAL.cell / 2;
                    let firstCell = null;
                    if (s.arrayPointerId !== undefined) {
                        firstCell = (s.cells || []).find(c => c.id === s.arrayPointerId);
                    }
                    if (!firstCell) firstCell = (s.cells || [])[0];

                    const tx = s.arrayPtrTipX ?? firstCell?.x;
                    const ty = s.arrayPtrTipY ?? (firstCell ? firstCell.y + center : undefined);
                    if (tx !== undefined && ty !== undefined) {
                        this.arrow(
                            VISUAL.structLeftX + center,
                            VISUAL.structTopY + center,
                            tx,
                            ty,
                            s.redElements ? this.theme.RED : this.theme.PTR_BLUE,
                            3
                        );
                    }
                }

                drawLabels(s) {
                    (s.labels || []).forEach(l => {
                        const col = l.colorKey ? this.theme[l.colorKey] : (l.color || this.theme.TEXT_DARK);
                        this.paintText(l.text, l.x, l.y, {
                            font: l.font || 'bold 22px "Segoe UI", Arial, sans-serif',
                            fill: col,
                            align: l.align || 'center',
                            baseline: l.baseline || 'alphabetic'
                        });
                    });
                }

                isCellActive(cell, s) {
                    if ((s.staleCells || []).includes(cell.i)) return false;
                    if (cell.active !== undefined) return cell.active;
                    return cell.i < s.size || (s.greenCells || []).includes(cell.i);
                }

                drawCell(cell, s) {
                    const w = VISUAL.cell;
                    const center = w / 2;
                    const alpha = cell.alpha !== undefined ? cell.alpha : 1;
                    const active = this.isCellActive(cell, s);
                    const isHovered = this.hoveredCell && this.hoveredCell.id === cell.id;

                    if (isHovered) {
                        this.paintRect(cell.x - 2, cell.y - 2, w + 4, w + 4, 'transparent', {
                            stroke: this.theme.RING_FOCUS,
                            lineWidth: 2.5,
                            radius: 10
                        });
                    }

                    this.paintRect(cell.x, cell.y, w, w, active ? this.theme.ACTIVE_BG : this.theme.UNUSED_BG, {
                        alpha,
                        radius: 7
                    });

                    const str = String(cell.v);
                    const fontSize = str === '?' ? 25 : (str.length <= 2 ? 28 : str.length === 3 ? 21 : str.length === 4 ? 17 : 13);
                    this.paintText(str, cell.x + center, cell.y + center + 2, {
                        font: `${str === '?' ? 600 : 700} ${fontSize}px "Segoe UI", Arial, sans-serif`,
                        fill: active ? this.theme.ACTIVE_TEXT : this.theme.UNUSED_TEXT,
                        alpha
                    });

                    this.paintText(cell.i, cell.x + center, cell.y - VISUAL.indexLabelGap, {
                        font: '21px monospace',
                        fill: this.theme.TEXT_DARK,
                        baseline: 'alphabetic',
                        alpha
                    });
                }

                drawGhost(g) {
                    const w = VISUAL.cell;
                    const center = w / 2;
                    const alpha = (g.alpha !== undefined ? g.alpha : 1) * 0.85;
                    this.paintRect(g.x, g.y, w, w, this.theme.ACTIVE_BG, {
                        stroke: g.border !== false ? this.theme.RED : null,
                        lineWidth: g.border !== false ? 2.5 : 0,
                        alpha,
                        radius: 7
                    });
                    const str = String(g.v);
                    const fontSize = str.length <= 2 ? 28 : str.length === 3 ? 21 : str.length === 4 ? 17 : 13;
                    this.paintText(str, g.x + center, g.y + center + 2, {
                        font: `700 ${fontSize}px "Segoe UI", Arial, sans-serif`,
                        fill: this.theme.ACTIVE_TEXT,
                        alpha
                    });
                }

                drawMoves(s) {
                    (s.moves || []).forEach(m => {
                        const from = (s.cells || []).find(c => c.i === m.from);
                        const to = (s.cells || []).find(c => c.i === m.to);
                        if (from && to) {
                            this.arrow(
                                from.x + this.cell / 2,
                                from.y + this.cell + 20,
                                to.x + this.cell / 2,
                                to.y + this.cell + 20,
                                this.theme.RED,
                                3
                            );
                        }
                    });
                }

                drawPtrs(s) {
                    const center = VISUAL.cell / 2;
                    (s.ptrs || []).forEach(p => {
                        const alpha = p.alpha !== undefined ? p.alpha : 1;
                        const px = p.x + center;
                        const py = p.y + center;
                        this.paintText(p.label, px, p.y - VISUAL.pointerLabelGap, {
                            font: '20px monospace',
                            fill: this.theme.TEXT_DARK,
                            baseline: 'alphabetic',
                            alpha
                        });
                        this.paintRect(p.x, p.y, VISUAL.cell, VISUAL.cell, this.theme.NODE_PTR_BG, { alpha, radius: 7 });
                        this.paintDot(px, py, VISUAL.dotRadius, this.theme.PTR_BLUE, alpha);

                        const target = (s.cells || []).find(c => c.i === p.i);
                        if (target) {
                            this.arrow(px, py, target.x + center, target.y, this.theme.PTR_BLUE, 3, alpha);
                        }
                    });
                }

                drawOverlays(s) {
                    if (s.flashElements) this.flashStruct(0);
                    if (s.flashCapacity) this.flashStruct(1);
                    if (s.flashSize) this.flashStruct(2);

                    (s.flashCells || []).forEach(i => {
                        const cell = (s.cells || []).find(c => c.i === i);
                        if (cell) this.roundFlash(cell.x, cell.y, this.cell, this.cell);
                    });
                    (s.flashCellIds || []).forEach(id => {
                        const cell = (s.cells || []).find(c => c.id === id);
                        if (cell) this.roundFlash(cell.x, cell.y, this.cell, this.cell);
                    });
                    (s.crossCells || []).forEach(i => {
                        const cell = (s.cells || []).find(c => c.i === i);
                        if (cell) this.cross(cell.x, cell.y, this.cell, this.cell);
                    });
                }

                flashStruct(row) {
                    const center = VISUAL.cell / 2;
                    this.flashCircle(
                        VISUAL.structLeftX + center,
                        VISUAL.structTopY + row * VISUAL.cell + center,
                        VISUAL.structFlashRadius
                    );
                }

                drawCellTooltip(cell, s) {
                    const ctx = this.ctx;
                    const active = this.isCellActive(cell, s);
                    const statusTxt = active ? 'Active element' : 'Unused (outside size)';
                    const labelText = `Index: ${cell.i} | Value: ${cell.v} | ${statusTxt}`;

                    const invScale = 1 / this.camera.scale;
                    const tx = cell.x + VISUAL.cell / 2;
                    const ty = cell.y - (28 * invScale);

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

                    ctx.fillStyle = active ? this.theme.PTR_BLUE : this.theme.UNUSED_TEXT;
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
                    return VISUAL.flashMinAlpha +
                        VISUAL.flashMaxAlphaDelta * Math.abs(Math.sin(performance.now() / VISUAL.flashPeriodMs));
                }

                flashCircle(x, y, r) {
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha = this.flash();
                    c.strokeStyle = this.theme.RED;
                    c.lineWidth = 5;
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
                    c.lineWidth = 5;
                    c.beginPath();
                    c.roundRect(x, y, w, h, 8);
                    c.stroke();
                    c.restore();
                }

                cross(x, y, w, h) {
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha = this.flash();
                    c.strokeStyle = this.theme.RED;
                    c.lineWidth = 6;
                    const pad = 7;
                    c.beginPath();
                    c.moveTo(x - pad, y - pad);
                    c.lineTo(x + w + pad, y + h + pad);
                    c.moveTo(x + w + pad, y - pad);
                    c.lineTo(x - pad, y + h + pad);
                    c.stroke();
                    c.restore();
                }

                arrow(x1, y1, x2, y2, col = this.theme.PTR_BLUE, lw = 3, alpha = 1) {
                    if (Math.hypot(x2 - x1, y2 - y1) < 2) return;
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha *= alpha;
                    c.strokeStyle = col;
                    c.lineWidth = lw;
                    const a = Math.atan2(y2 - y1, x2 - x1);
                    const shorten = VISUAL.arrowHeadLength * 0.8;
                    const endX = x2 - shorten * Math.cos(a);
                    const endY = y2 - shorten * Math.sin(a);
                    c.beginPath();
                    c.moveTo(x1, y1);
                    c.lineTo(endX, endY);
                    c.stroke();
                    this.head(x1, y1, x2, y2, col);
                    c.restore();
                }

                head(x1, y1, x2, y2, col) {
                    const c = this.ctx;
                    const a = Math.atan2(y2 - y1, x2 - x1);
                    const size = VISUAL.arrowHeadLength;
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
