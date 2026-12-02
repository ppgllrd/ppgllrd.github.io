(function (root) {
  const domain = root.AlgoStruct.domains.separatechaining;
  const { LIGHT_THEME, DARK_THEME } = domain;
  let COLORS = LIGHT_THEME;
  class Renderer {
    constructor(ctx, dark, progress, animated, hovered) {
      this.ctx = ctx; COLORS = dark ? DARK_THEME : LIGHT_THEME; this.morphProgress = progress;
      this.state = animated ? "MORPH" : "IDLE"; this.hoveredItem = hovered;
      this.layout = { arrayCellSize: 44, nodeWidth: 38, nodeBoxH: 30, nodePtrH: 20, nodeVerticalStep: 66, leftPanelW: 100, rehashGap: 180, baseY: -90 };
    }
                getSnapshotBounds(snap) {
                    const meta = snap.meta || {};
                    const data = snap.tableData;
                    const L = this.layout;

                    if (meta.rehashMode) {
                        const oldW = meta.oldCapacity * L.arrayCellSize;
                        const newW = data.capacity * L.arrayCellSize;
                        const totalRehashW = oldW + L.rehashGap + newW;
                        const startX = -totalRehashW / 2;
                        const oldMaxDepth = meta.oldTable.reduce((m, l) => Math.max(m, l ? l.length : 0), 0);
                        const globalMaxDepth = Math.max(data.maxDepth, oldMaxDepth);

                        return {
                            minX: startX - 30,
                            maxX: startX + totalRehashW + 30,
                            minY: L.baseY - 60,
                            maxY: L.baseY + L.arrayCellSize + 150 + globalMaxDepth * L.nodeVerticalStep
                        };
                    }

                    const arrayW = data.capacity * L.arrayCellSize;
                    const totalW = L.leftPanelW + arrayW;
                    const startX = -totalW / 2 + L.leftPanelW;
                    const visibleDepth = Math.max(0, data.maxDepth);

                    return {
                        minX: startX - L.leftPanelW - 125,
                        maxX: startX + arrayW + 40,
                        minY: L.baseY - 150,
                        maxY: L.baseY + Math.max(135, L.arrayCellSize + 40 + visibleDepth * L.nodeVerticalStep)
                    };
                }

                drawScene(data, meta) {
                    const L = this.layout;
                    const totalW = L.leftPanelW + data.capacity * L.arrayCellSize;
                    const startX = -totalW / 2 + L.leftPanelW;

                    if (meta.rehashMode) {
                        const oldW = meta.oldCapacity * L.arrayCellSize;
                        const newW = data.capacity * L.arrayCellSize;
                        const rehashStartX = -(oldW + L.rehashGap + newW) / 2;
                        this.drawRehashScene(data, meta, rehashStartX, L.baseY + 100);
                        return;
                    }

                    this.drawStruct(startX - L.leftPanelW + 10, L.baseY, 44, data, startX);
                    this.drawArrayAndLists(startX, L.baseY, L.arrayCellSize, data, meta);

                    if (meta.hashCalc) {
                        const fade = meta.isCleanup ? (1 - this.morphProgress) : 1;
                        if (fade > 0.02) {
                            this.ctx.save();
                            this.ctx.globalAlpha = fade;
                            const arrayCenterX = startX + (data.capacity * L.arrayCellSize) / 2;
                            this.drawHashBox(arrayCenterX, L.baseY - 115, meta.hashCalc);
                            this.ctx.restore();
                        }
                    }
                }

                drawRehashScene(data, meta, startX, baseY) {
                    const ctx = this.ctx;
                    const L = this.layout;

                    const oldTableX = startX;
                    const newTableX = startX + meta.oldCapacity * L.arrayCellSize + L.rehashGap;

                    ctx.fillStyle = COLORS.TEXT_MUTED;
                    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('Old Table', oldTableX + (meta.oldCapacity * L.arrayCellSize) / 2, baseY - 32);

                    const filteredOldTable = meta.oldTable.map(list =>
                        list.filter(item => !meta.processedIds.includes(item.id) && (meta.flyingNode ? meta.flyingNode.id !== item.id : true))
                    );
                    const oldMeta = (meta.phase === 'FLYING' && meta.flyingNode)
                        ? { isCleanup: true, rehashOldSlideCol: meta.flyingNode.fromIdx }
                        : { isCleanup: true };
                    this.drawArrayAndLists(oldTableX, baseY, L.arrayCellSize, { capacity: meta.oldCapacity, table: filteredOldTable }, oldMeta);

                    const arrowX1 = oldTableX + meta.oldCapacity * L.arrayCellSize + 20;
                    const arrowX2 = newTableX - 20;
                    this.drawArrow(arrowX1, baseY + L.arrayCellSize / 2, arrowX2, baseY + L.arrayCellSize / 2, COLORS.TEXT_MUTED, 14);
                    ctx.fillStyle = COLORS.TEXT_MUTED;
                    ctx.font = '12px Arial';
                    ctx.textAlign = 'center';
                    ctx.fillText('Rehashing', (arrowX1 + arrowX2) / 2, baseY + L.arrayCellSize / 2 - 12);

                    ctx.fillStyle = COLORS.POSITIVE_LABEL;
                    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
                    ctx.fillText('New Table', newTableX + (data.capacity * L.arrayCellSize) / 2, baseY - 32);

                    let newDataForDraw = data;
                    let newMeta = { isCleanup: true };
                    if (meta.phase === 'FLYING' && meta.flyingNode) {
                        newDataForDraw = {
                            ...data,
                            table: data.table.map(list => list.filter(n => n.id !== meta.flyingNode.id))
                        };
                        newMeta = { isCleanup: true, rehashNewSlideCol: meta.flyingNode.toIdx };
                    }
                    this.drawArrayAndLists(newTableX, baseY, L.arrayCellSize, newDataForDraw, newMeta);

                    if (meta.phase === 'FLYING' && meta.flyingNode) {
                        const fNode = meta.flyingNode;
                        const listStartY = baseY + L.arrayCellSize + 20;
                        const srcX = oldTableX + fNode.fromIdx * L.arrayCellSize + L.arrayCellSize / 2;
                        const srcY = listStartY; // Always departs from head (depth 0) of remaining chain

                        const destList = data.table[fNode.toIdx];
                        const destX = newTableX + fNode.toIdx * L.arrayCellSize + L.arrayCellSize / 2;
                        const destY = listStartY; // Always lands at head (depth 0)

                        const t = this.morphProgress;
                        const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
                        const currX = srcX + (destX - srcX) * ease;
                        const currY = srcY + (destY - srcY) * ease;

                        // Connecting arrow from flying node to the existing head sliding down
                        if (destList.length > 1 && t > 0.65) {
                            const slideProg = Math.min(t / 0.72, 1);
                            const easeSlide = slideProg < 0.5 ? 2 * slideProg * slideProg : -1 + (4 - 2 * slideProg) * slideProg;
                            const headY = listStartY + easeSlide * L.nodeVerticalStep;
                            ctx.save();
                            ctx.globalAlpha = Math.min(1, (t - 0.65) / 0.35);
                            this.drawArrow(currX, currY + L.nodeBoxH + L.nodePtrH / 2, destX, headY, COLORS.PTR_BLUE, 11);
                            ctx.restore();
                        }

                        this.drawSingleNode(currX, currY, fNode.key, COLORS.FLY_BG, COLORS.FLY_BG, COLORS.TEXT_ON_BRIGHT, 2, COLORS.PTR_BLUE, COLORS.TEXT_ON_BRIGHT);

                        if (t > 0.1 && t < 0.98) {
                            ctx.save();
                            ctx.globalAlpha = 0.35 * (1 - t);
                            ctx.setLineDash([5, 5]);
                            ctx.beginPath();
                            ctx.moveTo(srcX, srcY + 15);
                            ctx.lineTo(currX, currY + 15);
                            ctx.strokeStyle = COLORS.FLY_BG;
                            ctx.lineWidth = 2;
                            ctx.stroke();
                            ctx.restore();
                        }
                    }
                }

                paintRect(x, y, w, h, fill, { stroke = null, lineWidth = 1, alpha = 1, radius = 7, inset = false } = {}) {
                    const c = this.ctx;
                    c.save();
                    c.globalAlpha *= alpha;
                    c.beginPath();
                    c.roundRect(x, y, w, h, radius);
                    c.fillStyle = fill;
                    c.fill();
                    if (stroke) {
                        if (inset) {
                            const half = lineWidth / 2;
                            c.beginPath();
                            c.roundRect(
                                x + half,
                                y + half,
                                Math.max(0, w - lineWidth),
                                Math.max(0, h - lineWidth),
                                Math.max(0, radius - half)
                            );
                        }
                        c.strokeStyle = stroke;
                        c.lineWidth = lineWidth;
                        c.stroke();
                    }
                    c.restore();
                }

                drawStruct(x, y, w, data, arrowDestX) {
                    const ctx = this.ctx;
                    const h = 40;

                    ctx.textAlign = 'right';
                    ctx.textBaseline = 'middle';
                    ctx.font = '16px "Consolas", monospace';
                    ctx.fillStyle = COLORS.TEXT_DARK;
                    ctx.fillText('table', x - 8, y + h / 2);
                    this.paintRect(x, y, w, h, COLORS.NODE_PTR_BG, { stroke: COLORS.CELL_STROKE, lineWidth: 2 });

                    const dotX = x + w / 2, dotY = y + h / 2;
                    ctx.beginPath();
                    ctx.arc(dotX, dotY, 5, 0, Math.PI * 2);
                    ctx.fillStyle = COLORS.PTR_BLUE;
                    ctx.fill();
                    this.drawArrow(dotX, dotY, arrowDestX, dotY, COLORS.PTR_BLUE, 11);

                    ctx.textAlign = 'right';
                    ctx.font = '16px "Consolas", monospace';
                    ctx.fillStyle = COLORS.TEXT_DARK;
                    ctx.fillText('size', x - 8, y + h + h / 2);
                    this.paintRect(x, y + h, w, h, COLORS.NODE_VAL_BG, { stroke: COLORS.CELL_STROKE, lineWidth: 2 });
                    ctx.textAlign = 'center';
                    ctx.fillStyle = COLORS.VAL_TEXT;
                    ctx.font = '700 20px "Segoe UI", Arial, sans-serif';
                    ctx.fillText(data.size, x + w / 2, y + h + h / 2 + 1);

                    ctx.textAlign = 'right';
                    ctx.font = '14px "Consolas", monospace';
                    ctx.fillStyle = COLORS.TEXT_DARK;
                    ctx.fillText('maxLoadFactor', x - 8, y + h * 2 + h / 2);
                    this.paintRect(x, y + h * 2, w, h, COLORS.NODE_VAL_BG, { stroke: COLORS.CELL_STROKE, lineWidth: 2 });
                    ctx.textAlign = 'center';
                    ctx.fillStyle = COLORS.VAL_TEXT;
                    const px = String(data.maxLoadFactor).length === 1 ? 20 : String(data.maxLoadFactor).length === 3 ? 20 : 18;
                    ctx.font = `700 ${px}px "Segoe UI", Arial, sans-serif`;
                    ctx.fillText(data.maxLoadFactor, x + w / 2, y + h * 2 + h / 2 + 1);
                }

                drawArrayAndLists(x, y, size, data, meta) {
                    const ctx = this.ctx;
                    const L = this.layout;
                    const table = data.table;
                    const listStartY = y + size + 20;
                    const isAnimating = this.state === 'MORPH' || this.state === 'WAITING';
                    const t = this.morphProgress;

                    for (let i = 0; i < data.capacity; i++) {
                        const cx = x + i * size;
                        const cy = y;

                        ctx.fillStyle = COLORS.TEXT_DARK;
                        ctx.font = '14px "Consolas", monospace';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'bottom';
                        ctx.fillText(i, cx + size / 2, cy - 6);

                        let cellBg = COLORS.NODE_PTR_BG;
                        if (meta.missIndex === i && !meta.isCleanup) cellBg = COLORS.MISS_CELL_BG;
                        this.paintRect(cx, cy, size, size, cellBg, { stroke: COLORS.CELL_STROKE, lineWidth: 1.5 });

                        const dotX = cx + size / 2;
                        const dotY = cy + size / 2;
                        ctx.beginPath();
                        ctx.arc(dotX, dotY, 5, 0, Math.PI * 2);
                        ctx.fillStyle = (meta.missIndex === i && !meta.isCleanup) ? COLORS.TEXT_ON_SOLID : COLORS.PTR_BLUE;
                        ctx.fill();

                        const list = table[i] || [];
                        if (list.length > 0) {
                            let arrowEndY = listStartY;
                            if (meta.rehashOldSlideCol === i) {
                                const p = Math.min(t / 0.45, 1);
                                const easeUp = p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p;
                                arrowEndY = listStartY + (1 - easeUp) * L.nodeVerticalStep;
                            } else if (meta.rehashNewSlideCol === i) {
                                const p = Math.min(t / 0.72, 1);
                                const easeDown = p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p;
                                const headY = listStartY + easeDown * L.nodeVerticalStep;
                                if (t < 0.72) {
                                    arrowEndY = headY;
                                } else {
                                    const blend = (t - 0.72) / 0.28;
                                    arrowEndY = headY * (1 - blend) + listStartY * blend;
                                }
                            }
                            this.drawArrow(dotX, dotY, dotX, arrowEndY, COLORS.PTR_BLUE, 11);
                            this.drawLinkedListNodes(dotX, listStartY, list, i, meta, isAnimating, t);
                        } else if (meta.rehashNewSlideCol === i && t > 0.72) {
                            ctx.save();
                            ctx.globalAlpha = Math.min(1, (t - 0.72) / 0.28);
                            this.drawArrow(dotX, dotY, dotX, listStartY, COLORS.PTR_BLUE, 11);
                            ctx.restore();
                        }

                        if (meta.targetIndex === i && !meta.isCleanup) {
                            this.drawArrow(dotX, dotY - 77, dotX, dotY - 45, COLORS.UNBALANCED_EDGE, 11);
                        }
                    }
                }

                drawLinkedListNodes(centerX, startY, list, colIndex, meta, isAnimating, progress) {
                    const ctx = this.ctx;
                    const L = this.layout;

                    const getVisualProps = k => {
                        let y = startY + k * L.nodeVerticalStep;
                        let alpha = 1;

                        if (meta.rehashOldSlideCol === colIndex) {
                            const p = Math.min(progress / 0.45, 1);
                            const ease = p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p;
                            y = startY + (k + 1 - ease) * L.nodeVerticalStep;
                        } else if (meta.rehashNewSlideCol === colIndex) {
                            const p = Math.min(progress / 0.72, 1);
                            const ease = p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p;
                            y = startY + (k + ease) * L.nodeVerticalStep;
                        } else if (isAnimating && meta.animationCol === colIndex) {
                            if (meta.animation === 'slideDown') {
                                const splitTime = 0.65;
                                if (k === 0) {
                                    y = startY;
                                    alpha = progress < splitTime ? 0 : (progress - splitTime) / (1 - splitTime);
                                } else {
                                    const slideProgress = Math.min(progress / splitTime, 1);
                                    y = startY + (k - 1 + slideProgress) * L.nodeVerticalStep;
                                }
                            } else if (meta.animation === 'slideUp') {
                                if (k === meta.animationDepth) {
                                    alpha = 1 - progress;
                                } else if (k > meta.animationDepth) {
                                    y = startY + (k - progress) * L.nodeVerticalStep;
                                }
                            }
                        }
                        return { y, alpha };
                    };

                    for (let k = 0; k < list.length; k++) {
                        const node = list[k];
                        const props = getVisualProps(k);
                        if (props.alpha <= 0.01) continue;

                        ctx.save();
                        ctx.globalAlpha = props.alpha;

                        let bg = COLORS.NODE_VAL_BG;
                        let ptrBg = COLORS.NODE_PTR_BG;
                        let fgPtr = COLORS.PTR_BLUE;
                        let dataBorder = COLORS.CELL_STROKE;
                        let dataBorderWidth = 1;
                        let ptrBorder = COLORS.CELL_STROKE;
                        let ptrWidth = 1;
                        let dataTextColor = COLORS.VAL_TEXT;

                        if (!meta.isCleanup && meta.highlightNode && meta.highlightNode.col === colIndex && meta.highlightNode.depth === k) {
                            const type = meta.highlightNode.type;
                            if (type === 'HIT') {
                                bg = COLORS.FOUND;
                                dataTextColor = COLORS.TEXT_ON_BRIGHT;
                            } else if (type === 'UPDATE') {
                                bg = COLORS.UPDATE_BG;
                                dataBorder = COLORS.DANGLING;
                                dataBorderWidth = 2.5;
                                dataTextColor = COLORS.TEXT_ON_BRIGHT;
                            } else if (type === 'EXAMINE') {
                                bg = COLORS.CHECK;
                                dataTextColor = COLORS.TEXT_CONTRAST;
                            } else if (type === 'MISS_PTR') {
                                ptrBg = COLORS.MISS_CELL_BG;
                                fgPtr = COLORS.TEXT_ON_SOLID;
                                ptrBorder = COLORS.TEXT_ON_SOLID;
                                ptrWidth = 2;
                            }
                        }

                        const isHovered = this.hoveredItem && this.hoveredItem.id === node.id;
                        if (isHovered) {
                            dataBorder = COLORS.RING_FOCUS;
                            dataBorderWidth = 1.5;
                            ptrBorder = COLORS.RING_FOCUS;
                            ptrWidth = 1.5;
                        }

                        this.drawSingleNode(centerX, props.y, node.key, bg, ptrBg, ptrBorder, ptrWidth, fgPtr, dataTextColor, dataBorder, dataBorderWidth);

                        if (k < list.length - 1) {
                            const nextProps = getVisualProps(k + 1);
                            const dotY = props.y + L.nodeBoxH + L.nodePtrH / 2;
                            ctx.globalAlpha = Math.min(props.alpha, nextProps.alpha);

                            let targetY = nextProps.y;
                            if (isAnimating && meta.animation === 'slideUp' && k === meta.animationDepth - 1 && k + 2 < list.length) {
                                targetY = getVisualProps(k + 2).y;
                                ctx.globalAlpha = 1;
                            }
                            if (ctx.globalAlpha > 0.05) {
                                this.drawArrow(centerX, dotY, centerX, targetY, COLORS.PTR_BLUE, 11);
                            }
                        }
                        ctx.restore();
                    }
                }

                drawSingleNode(centerX, y, val, bgData, bgPtr, ptrBorder = COLORS.TEXT_ON_SOLID, ptrWidth = 1, fgPtr = COLORS.PTR_BLUE, textCol = COLORS.VAL_TEXT, dataBorder = COLORS.CELL_STROKE, dataBorderWidth = 1) {
                    const ctx = this.ctx;
                    const L = this.layout;

                    this.paintRect(centerX - L.nodeWidth / 2, y, L.nodeWidth, L.nodeBoxH, bgData, {
                        stroke: dataBorder,
                        lineWidth: dataBorderWidth,
                        inset: true
                    });

                    const str = String(val);
                    const fontSize = str.length <= 2 ? 19 : str.length === 3 ? 15 : str.length === 4 ? 12 : 10;
                    ctx.fillStyle = textCol;
                    ctx.font = `700 ${fontSize}px "Segoe UI", Arial, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(str, centerX, y + L.nodeBoxH / 2 + 1, L.nodeWidth - 6);

                    const ptrY = y + L.nodeBoxH;
                    this.paintRect(centerX - L.nodeWidth / 2, ptrY, L.nodeWidth, L.nodePtrH, bgPtr, {
                        stroke: ptrBorder,
                        lineWidth: ptrWidth,
                        radius: 4
                    });

                    ctx.beginPath();
                    ctx.arc(centerX, ptrY + L.nodePtrH / 2, 4, 0, Math.PI * 2);
                    ctx.fillStyle = fgPtr;
                    ctx.fill();
                }

                drawArrow(x1, y1, x2, y2, color, headSize = 6) {
                    const ctx = this.ctx;
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 3;
                    const angle = Math.atan2(y2 - y1, x2 - x1);
                    const shorten = headSize * 0.85;
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2 - shorten * Math.cos(angle), y2 - shorten * Math.sin(angle));
                    ctx.stroke();
                    this.drawArrowHead(x2, y2, angle, color, headSize);
                }

                drawArrowHead(x, y, angle, color, size) {
                    const ctx = this.ctx;
                    ctx.fillStyle = color;
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.rotate(angle);
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(-size * 1.4, -size / 2);
                    ctx.quadraticCurveTo(-size * 0.9, 0, -size * 1.4, size / 2);
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                }

                drawHashBox(x, y, info) {
                    const ctx = this.ctx;
                    const w = 94, h = 38;
                    const boxX = x - w / 2, boxY = y;
                    const keyStr = String(info.key);
                    const keyFont = keyStr.length <= 2 ? 22 : keyStr.length <= 4 ? 17 : 13;
                    ctx.fillStyle = COLORS.VAL_TEXT;
                    ctx.font = `700 ${keyFont}px "Segoe UI", Arial, sans-serif`;
                    ctx.textAlign = 'right';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(keyStr, boxX - 42, boxY + h / 2);
                    this.drawArrow(boxX - 36, boxY + h / 2, boxX - 2, boxY + h / 2, COLORS.UNBALANCED_EDGE, 11);

                    this.paintRect(boxX, boxY, w, h, COLORS.CHECK, { radius: 5 });
                    ctx.fillStyle = COLORS.TEXT_CONTRAST;
                    ctx.font = 'bold 18px "Consolas", monospace';
                    ctx.textAlign = 'center';
                    ctx.fillText('hash', boxX + w / 2, boxY + h / 2);

                    this.drawArrow(boxX + w + 2, boxY + h / 2, boxX + w + 38, boxY + h / 2, COLORS.UNBALANCED_EDGE, 11);
                    ctx.fillStyle = COLORS.TEXT_DARK;
                    ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
                    ctx.textAlign = 'left';
                    ctx.fillText(info.hash, boxX + w + 44, boxY + h / 2);
                }
            }

  domain.Renderer = Renderer;
})(globalThis);
