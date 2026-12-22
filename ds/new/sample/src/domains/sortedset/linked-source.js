// Pure trace and scene generation extracted from SortedLinkedSet.html.
const UNINITIALIZED = '__UNINITIALIZED__';
const VISUAL = (() => {
                const CELL = 60, NW = CELL * 2, GAP = CELL;
                return Object.freeze({
                    node: {
                        cell: CELL,
                        width: NW,
                        step: NW + GAP,
                        elementYOffset: -90
                    },
                    list: {
                        originX: 380,
                        originY: 170,
                        tempNodeYOffset: 155,
                        nullPointerXOffset: 50
                    },
                    struct: {
                        x: 220,
                        y: 170
                    },
                    stroke: {
                        detourOffset: 46
                    },
                    fonts: {
                        value: '700 28px "Segoe UI", Arial, sans-serif',
                        structValue: '700 30px "Segoe UI", Arial, sans-serif',
                        structLabel: '25px monospace',
                        pointerLabel: '24px monospace',
                        auxPointerLabel: '22px monospace',
                        small: '22px monospace'
                    },
                    random: {
                        minSize: 3,
                        sizeRange: 4,
                        minValue: 1,
                        valueRange: 25
                    },
                    undo: {
                        maxHistoryEntries: 30
                    },
                    drawing: {
                        crossPadding: 7
                    }
                });
            })();
const LAYER = Object.freeze({
                background: 0,
                box: 10,
                arrow: 20,
                dot: 30,
                text: 40,
                overlay: 100
            });
let nextId = 0;
let K;
function valueFontSize(val, baseSize = 28) {
                const len = String(val).length;
                if (len <= 2) return baseSize;
                if (len === 3) return Math.round(baseSize * 0.8);
                if (len === 4) return Math.round(baseSize * 0.64);
                return Math.round(baseSize * 0.52);
            }
function relink(nodes) {
                nodes.forEach((n, i) => {
                    n.next = i < nodes.length - 1 ? nodes[i + 1].id : null;
                });
            }
class SortedLinkedSetView {
                constructor() {
                    this.c = VISUAL.node.cell;
                    this.nw = VISUAL.node.width;
                }

                refColor(s, ref, legacyGreen = false) {
                    if ((s.redRefs || []).includes(ref)) return K.r;
                    return legacyGreen || (s.greenRefs || []).includes(ref) ? K.green : K.b;
                }

                obj(o, x) { o.push(x); }

                txt(o, id, t, x, y, font = VISUAL.fonts.value, fill = null, align = 'center', base = 'middle', layer = LAYER.text) {
                    this.obj(o, { id, kind: 'text', text: t, x, y, style: { font, fill: fill || K.k, align, baseline: base }, layer });
                }

                rect(o, id, x, y, w, h, fill, hit = null, layer = LAYER.box, stroke = null) {
                    this.obj(o, { id, kind: 'rect', x, y, w, h, style: { fill, stroke }, hit, layer });
                }

                cir(o, id, x, y, r, fill, layer = LAYER.dot) {
                    this.obj(o, { id, kind: 'circle', x, y, r, style: { fill }, layer });
                }

                ar(o, id, x1, y1, x2, y2, col = null, layer = LAYER.arrow) {
                    const color = col || K.b;
                    this.obj(o, { id, kind: 'arrow', x1, y1, x2, y2, style: { stroke: color, fill: color }, lineWidth: 3, layer });
                }

                poly(o, id, points, col = null, layer = LAYER.arrow) {
                    this.obj(o, { id, kind: 'polylineArrow', points, style: { stroke: col || K.b }, lineWidth: 3, layer });
                }

                nodeById(s, id) { return (s.nodes || []).find(n => n.id === id); }

                ptr(n) { return { x: n.x + this.c + this.c / 2, y: n.y + this.c / 2 }; }

                det(o, id, x1, y1, x2, y2, col = null, a = 1) {
                    const d = VISUAL.stroke.detourOffset * a, my = y1 + d;
                    this.poly(o, id, [{ x: x1, y: y1 }, { x: x1 + d, y: my }, { x: x2 - d, y: my }, { x: x2, y: y2 }], col || K.b);
                }

                scene(s) {
                    const o = [];
                    if (!s.hideMainStruct) this.struct(o, s);
                    (s.nodes || []).forEach(n => this.node(o, s, n));
                    if (!s.hideMainStruct) this.structArrows(o, s);
                    this.links(o, s);
                    this.setOperationExtras(o, s);
                    if (s.finder) this.finder(o, s);
                    if (s.iterator) this.iterator(o, s);
                    this.over(o, s);
                    return {
                        text: s.text,
                        visualOnly: !!s.visualOnly,
                        pause: !!s.pause,
                        objects: o,
                        bounds: this.bounds(o)
                    };
                }

                node(o, s, n) {
                    const w = this.c, x = n.x, y = n.y, ey = y + VISUAL.node.elementYOffset, id = 'node:' + n.id;
                    const nextNode = n.next != null ? this.nodeById(s, n.next) : null;
                    const hit = {
                        nodeId: n.id,
                        value: n.e,
                        nextVal: nextNode ? nextNode.e : null,
                        cx: x + w / 2,
                        topY: ey
                    };
                    this.rect(o, id + ':e', x, ey, w, w, K.g, hit);
                    this.txt(o, id + ':v', n.e, x + w / 2, ey + w / 2 + 2, `700 ${valueFontSize(n.e, 28)}px "Segoe UI", Arial, sans-serif`, K.valueText);
                    this.rect(o, id + ':l', x, y, w, w, K.c, hit, LAYER.box);
                    this.rect(o, id + ':r', x + w, y, w, w, K.c, hit, LAYER.box);
                    const elementColor = this.refColor(s, 'element:' + n.id);
                    const nextColor = this.refColor(s, 'next:' + n.id);
                    const nextUninitialized = n.next === UNINITIALIZED;
                    this.ar(o, id + ':ea', x + w / 2, y + w / 2, x + w / 2, ey + w, elementColor);
                    this.cir(o, id + ':ed', x + w / 2, y + w / 2, 7.5, elementColor);
                    if (!nextUninitialized) {
                        this.cir(o, id + ':nd', x + w + w / 2, y + w / 2, 7.5, nextColor);
                    }
                }

                struct(o, s) {
                    const x = VISUAL.struct.x, y = VISUAL.struct.y, w = this.c, h = this.c;
                    this.txt(o, 'set:lab', 'set', x - 135, y - 70, VISUAL.fonts.structLabel, K.k, 'right');
                    this.rect(o, 'set:box', x - 125, y - 108, w, h, K.p);
                    this.cir(o, 'set:dot', x - 125 + w / 2, y - 108 + h / 2, 8, K.v);
                    [['first', K.c, s.firstId], ['size', K.g, s.size]].forEach((r, i) => {
                        const yy = y + i * h, id = 'st:' + r[0];
                        this.txt(o, id + ':lab', r[0], x - 16, yy + h / 2, VISUAL.fonts.structLabel, K.k, 'right');
                        this.rect(o, id + ':box', x, yy, w, h, r[1], null, LAYER.box);
                        if (r[0] === 'size') {
                            this.txt(o, id + ':val', String(r[2]), x + w / 2, yy + h / 2 + 2, `700 ${valueFontSize(r[2], 30)}px "Segoe UI", Arial, sans-serif`, K.valueText);
                        } else {
                            this.cir(o, id + ':dot', x + w / 2, yy + h / 2, 8, this.refColor(s, 'first'));
                        }
                    });
                }

                structArrows(o, s) {
                    const x = VISUAL.struct.x, y = VISUAL.struct.y, w = this.c, h = this.c;
                    this.ar(o, 'a:set', x - 125 + w / 2, y - 108 + h / 2, x, y + 8, K.v);
                    const f = this.nodeById(s, s.firstId);
                    if (f) {
                        const a = s.firstDetourAmount ?? (s.detourFirst ? 1 : 0);
                        a > 0.001
                            ? this.det(o, 'a:first', x + w / 2, y + h / 2, f.x, f.y + h / 2, this.refColor(s, 'first'), a)
                            : this.ar(o, 'a:first', x + w / 2, y + h / 2, f.x, f.y + h / 2, this.refColor(s, 'first'));
                    }
                }

                links(o, s) {
                    (s.nodes || []).forEach(n => {
                        if (n.next != null && n.next !== UNINITIALIZED) {
                            const t = this.nodeById(s, n.next), p = this.ptr(n);
                            if (t) {
                                const a = n.detourAmount ?? (n.detourNext ? 1 : 0);
                                a > 0.001
                                    ? this.det(o, 'link:' + n.id, p.x, p.y, t.x, t.y + this.c / 2, this.refColor(s, 'next:' + n.id), a)
                                    : this.ar(o, 'link:' + n.id, p.x, p.y, t.x, t.y + this.c / 2, this.refColor(s, 'next:' + n.id));
                            }
                        }
                    });
                }

                fieldObject(o, prefix, label, x, y, rows, ref = true) {
                    const w = this.c, h = this.c;
                    if (ref) {
                        this.txt(o, prefix + ':reflab', label, x - 135, y - 70, VISUAL.fonts.structLabel, K.k, 'right');
                        this.rect(o, prefix + ':ref', x - 125, y - 108, w, h, K.p);
                        this.cir(o, prefix + ':refdot', x - 125 + w / 2, y - 108 + h / 2, 8, K.v);
                        this.ar(o, prefix + ':refar', x - 125 + w / 2, y - 108 + h / 2, x, y + 8, K.v);
                    }
                    rows.forEach((r, i) => {
                        const yy = y + i * h, id = prefix + ':' + r.label;
                        this.txt(o, id + ':lab', r.label, x - 16, yy + h / 2, r.font || VISUAL.fonts.structLabel, K.k, 'right');
                        this.rect(o, id + ':box', x, yy, w, h, r.fill, null, LAYER.box);
                        if (r.type === 'value') {
                            this.txt(o, id + ':val', String(r.value), x + w / 2, yy + h / 2 + 2, r.valueFont || `700 ${valueFontSize(r.value, 30)}px "Segoe UI", Arial, sans-serif`, K.valueText);
                        } else if (!r.uninitialized) {
                            this.cir(o, id + ':dot', x + w / 2, yy + h / 2, 8, r.dot || K.b);
                        }
                    });
                }

                finder(o, s) {
                    const f = s.finder, x = f.x, y = f.y, w = this.c, h = this.c;
                    const currentInitialized = f.current !== UNINITIALIZED;
                    this.fieldObject(o, 'finder', 'finder', x, y, [
                        { label: 'previous', fill: K.c, dot: this.refColor(s, 'finder:previous') },
                        { label: 'current', fill: K.c, dot: this.refColor(s, 'finder:current'), uninitialized: !currentInitialized },
                        { label: 'found', fill: K.g, type: 'value', value: f.found === null ? '?' : f.found, valueFont: 'bold 18px monospace' }
                    ]);
                    const p = this.nodeById(s, f.previous);
                    const c = currentInitialized ? this.nodeById(s, f.current) : null;
                    if (p) this.ar(o, 'finder:par', x + w / 2, y + h / 2, p.x, p.y + h, this.refColor(s, 'finder:previous'));
                    if (c) this.ar(o, 'finder:car', x + w / 2, y + h + h / 2, c.x, c.y + h, this.refColor(s, 'finder:current'));
                    if (s.crossFinder) {
                        this.obj(o, { id: 'finder:cross', kind: 'cross', x: x - 125, y: y - 108, w, h, layer: LAYER.overlay });
                    }
                }

                auxBox(o, s, v) {
                    const w = this.c, h = this.c, id = 'var:' + v.label;
                    this.txt(o, id + ':lab', v.label, v.x - 14, v.y + h / 2, VISUAL.fonts.auxPointerLabel, K.k, 'right');
                    this.rect(o, id + ':box', v.x, v.y, w, h, K.c);
                    const ptrColor = this.refColor(s, 'var:' + v.label);
                    this.cir(o, id + ':dot', v.x + w / 2, v.y + h / 2, 8, ptrColor);
                    const t = this.nodeById(s, v.target);
                    if (t) {
                        const isElem = v.targetPart === 'element';
                        const tx = isElem ? t.x + w / 2 : t.x;
                        const ty = isElem ? t.y + VISUAL.node.elementYOffset : t.y + h / 2;
                        this.ar(o, id + ':ar', v.x + w / 2, v.y + h / 2, tx, ty, ptrColor);
                        if (isElem && (v.label === 'elem1' || v.label === 'elem2')) {
                            const ey = t.y + VISUAL.node.elementYOffset;
                            this.obj(o, {
                                id: id + ':targetElementBorder',
                                kind: 'rect',
                                x: t.x - 2,
                                y: ey - 2,
                                w: w + 4,
                                h: h + 4,
                                radius: 10,
                                transparentBorder: 0,
                                style: { fill: false, stroke: K.r },
                                lineWidth: 5,
                                layer: LAYER.overlay - 1
                            });
                        }
                    }
                    if (v.flash) this.obj(o, { id: id + ':fl', kind: 'flashCircle', x: v.x + w / 2, y: v.y + h / 2, r: 28, layer: LAYER.overlay });
                    if (v.flashCell) this.obj(o, { id: id + ':flcell', kind: 'flashCircle', x: v.x + w / 2, y: v.y + h / 2, r: 28, layer: LAYER.overlay });
                    if (v.cross) this.obj(o, { id: id + ':cr', kind: 'cross', x: v.x, y: v.y, w, h, layer: LAYER.overlay });
                }

                iterator(o, s) {
                    const it = s.iterator, cx = it.x, cy = it.y, ix = cx - 85, iy = cy - 60, w = this.c, h = this.c;
                    const itL = { box: LAYER.background + 1, arrow: LAYER.background + 2, dot: LAYER.background + 3, text: LAYER.background + 4 };
                    this.txt(o, 'it:lab', 'iterator', ix - 10, iy + 40, VISUAL.fonts.pointerLabel, K.k, 'right', 'alphabetic', itL.text);
                    this.rect(o, 'it:ref', ix, iy, w, h, K.p, null, itL.box);
                    this.cir(o, 'it:rd', ix + w / 2, iy + h / 2, 8, K.v, itL.dot);
                    this.txt(o, 'it:cl', 'current', cx + 30, cy - 10, VISUAL.fonts.pointerLabel, K.k, 'center', 'alphabetic', itL.text);
                    this.rect(o, 'it:cur', cx, cy, w, h, K.c, null, itL.box);
                    const iteratorColor = this.refColor(s, 'iterator:current');
                    const initialized = it.target !== UNINITIALIZED;
                    if (initialized) this.cir(o, 'it:cd', cx + w / 2, cy + h / 2, 8, iteratorColor, itL.dot);
                    this.ar(o, 'it:a1', ix + w / 2, iy + h / 2, cx, cy + h / 2, K.v, itL.arrow);
                    const t = this.nodeById(s, it.target);
                    if (initialized && t) this.ar(o, 'it:a2', cx + w / 2, cy + h / 2, t.x, t.y, iteratorColor, itL.arrow);
                }

                setOperationExtras(o, s) {
                    if (s.opLabels) s.opLabels.forEach((l, i) => this.txt(o, 'oplab:' + i, l.text, l.x, l.y, 'bold 24px Arial', K.k, 'left'));
                    if (s.opSetStructs) {
                        s.opSetStructs.forEach((st, i) => {
                            this.fieldObject(o, 'opset:' + i, st.label, st.x, st.y, [
                                { label: 'first', fill: K.c, dot: this.refColor(s, 'result:first') },
                                { label: 'size', fill: K.g, type: 'value', value: st.size }
                            ], true);
                            const f = this.nodeById(s, st.firstId);
                            if (f) this.ar(o, 'opset:' + i + ':first', st.x + this.c / 2, st.y + this.c / 2, f.x, f.y + this.c / 2, this.refColor(s, 'result:first'));
                        });
                    }
                    if (s.builderStruct) {
                        const b = s.builderStruct;
                        this.fieldObject(o, 'builder', 'builder', b.x, b.y, [
                            { label: 'first', fill: K.c, dot: this.refColor(s, 'builder:first') },
                            { label: 'last', fill: K.c },
                            { label: 'size', fill: K.g, type: 'value', value: b.size }
                        ], true);
                        const f = this.nodeById(s, b.firstId), l = this.nodeById(s, b.lastId);
                        if (f) this.ar(o, 'builder:firstar', b.x + this.c / 2, b.y + this.c / 2, f.x, f.y + this.c / 2, this.refColor(s, 'builder:first'));
                        if (l) {
                            this.poly(o, 'builder:lastar', [
                                { x: b.x + this.c / 2, y: b.y + this.c + this.c / 2 },
                                { x: Math.max(b.x + 90, l.x - 70), y: b.y + this.c + this.c / 2 },
                                { x: l.x, y: l.y + this.c / 2 }
                            ], K.b);
                        }
                    }
                    if (s.nextVars) s.nextVars.forEach(v => this.auxBox(o, s, v));
                    if (s.localVars) s.localVars.forEach(v => this.auxBox(o, s, v));
                }

                over(o, s) {
                    const x = VISUAL.struct.x, y = VISUAL.struct.y, h = this.c;
                    (s.opSetStructs || []).forEach((st, i) => {
                        if (st.flashFirst) this.obj(o, { id: 'opset:' + i + ':fl:first', kind: 'flashCircle', x: st.x + h / 2, y: st.y + h / 2, r: 28, layer: LAYER.overlay });
                        if (st.flashSize) this.obj(o, { id: 'opset:' + i + ':fl:size', kind: 'flashCircle', x: st.x + h / 2, y: st.y + h + h / 2, r: 28, layer: LAYER.overlay });
                    });
                    if (s.builderStruct) {
                        const b = s.builderStruct;
                        if (b.flashFirst) this.obj(o, { id: 'builder:fl:first', kind: 'flashCircle', x: b.x + h / 2, y: b.y + h / 2, r: 28, layer: LAYER.overlay });
                        if (b.flashLast) this.obj(o, { id: 'builder:fl:last', kind: 'flashCircle', x: b.x + h / 2, y: b.y + h + h / 2, r: 28, layer: LAYER.overlay });
                        if (b.flashSize) this.obj(o, { id: 'builder:fl:size', kind: 'flashCircle', x: b.x + h / 2, y: b.y + 2 * h + h / 2, r: 28, layer: LAYER.overlay });
                        if (s.crossBuilder) this.obj(o, { id: 'builder:cross', kind: 'cross', x: b.x - 125, y: b.y - 108, w: 205, h: 288, layer: LAYER.overlay });
                    }
                    if (s.flashIteratorCurrent && s.iterator) {
                        this.obj(o, { id: 'it:cur:flcell', kind: 'flashCircle', x: s.iterator.x + h / 2, y: s.iterator.y + h / 2, r: 28, layer: LAYER.overlay });
                    }
                    if (s.flashFirst) this.obj(o, { id: 'fl:first', kind: 'flashCircle', x: x + h / 2, y: y + h / 2, r: 28, layer: LAYER.overlay });
                    if (s.flashSize) this.obj(o, { id: 'fl:size', kind: 'flashCircle', x: x + h / 2, y: y + h + h / 2, r: 28, layer: LAYER.overlay });

                    (s.nodes || []).forEach(n => {
                        const ey = n.y + VISUAL.node.elementYOffset;
                        if (n.flashNew) this.obj(o, { id: 'fl:new:' + n.id, kind: 'lFlash', x: n.x, y: n.y, elemY: ey, cell: this.c, nodeW: this.nw, layer: LAYER.overlay });
                        if (n.flashElementRef) this.obj(o, { id: 'fl:elemref:' + n.id, kind: 'flashCircle', x: n.x + this.c / 2, y: n.y + this.c / 2, r: 29, layer: LAYER.overlay });
                        if (n.flashNext || s.flashNext === n.id) this.obj(o, { id: 'fl:next:' + n.id, kind: 'flashCircle', x: n.x + this.c + this.c / 2, y: n.y + this.c / 2, r: 29, layer: LAYER.overlay });
                        if (n.flashElement) this.obj(o, { id: 'fl:elem:' + n.id, kind: 'flashRect', x: n.x - 1, y: ey - 1, w: 60, h: 60, radius: 8, layer: LAYER.overlay });
                        if (n.flashNodeCross) this.obj(o, { id: 'cr:n:' + n.id, kind: 'cross', x: n.x, y: n.y, w: this.nw, h: this.c, layer: LAYER.overlay });
                    });

                    if (s.flashFinderPrev && s.finder) this.obj(o, { id: 'fl:fp', kind: 'flashCircle', x: s.finder.x + this.c / 2, y: s.finder.y + this.c / 2, r: 28, layer: LAYER.overlay });
                    if (s.flashFinderCur && s.finder) this.obj(o, { id: 'fl:fc', kind: 'flashCircle', x: s.finder.x + this.c / 2, y: s.finder.y + this.c + this.c / 2, r: 28, layer: LAYER.overlay });
                    if (s.flashFinderFound && s.finder) this.obj(o, { id: 'fl:ff', kind: 'flashCircle', x: s.finder.x + this.c / 2, y: s.finder.y + 2 * this.c + this.c / 2, r: 28, layer: LAYER.overlay });
                }

                bounds(o) {
                    const b = { minX: 20, minY: 35, maxX: 760, maxY: 650 };
                    for (const q of o) {
                        const xs = [], ys = [];
                        if (q.x !== undefined) { xs.push(q.x, q.x + (q.w || 0)); ys.push(q.y, q.y + (q.h || 0)); }
                        if (q.x1 !== undefined) { xs.push(q.x1, q.x2); ys.push(q.y1, q.y2); }
                        if (q.points) q.points.forEach(p => { xs.push(p.x); ys.push(p.y); });
                        if (xs.length) {
                            b.minX = Math.min(b.minX, Math.min(...xs) - 180);
                            b.maxX = Math.max(b.maxX, Math.max(...xs) + 230);
                            b.minY = Math.min(b.minY, Math.min(...ys) - 200);
                            b.maxY = Math.max(b.maxY, Math.max(...ys) + 220);
                        }
                    }
                    return b;
                }
            }
class SortedLinkedSetRecorder {
  constructor(items, input = [], other = []) {
    this.values = items.map(i => i.value);
    this.ids = items.map(i => i.id);
    nextId = Math.max(nextId, ...this.ids.map(id => id + 1), 0);
    this.input = input;
    this.other = other;
    this.snapshots = [];
    this.viz = { base: () => ({ x: VISUAL.list.originX, y: VISUAL.list.originY,
      up: VISUAL.list.originY - VISUAL.list.tempNodeYOffset }),
      enqueue: snapshots => { this.snapshots = snapshots; } };
  }
  isBusy() { return false; }
  parseValList() { return this.input; }
  parseOtherSet() { return this.other; }
  save() {}
  discardLastSave() {}
  updateSetInfo() {}
  updateUI() {}
  addLog() {}
                  baseNodes(vals = this.values, ids = this.ids, shift = 0, y = null) {
                    const yy = y ?? this.viz.base().y;
                    return vals.map((e, i) => ({
                        id: ids[i],
                        e,
                        x: VISUAL.list.originX + shift + i * VISUAL.node.step,
                        y: yy,
                        next: i < ids.length - 1 ? ids[i + 1] : null
                    }));
                }
                snapshot(text, nodes, extra = {}) {
                    nodes = nodes.map(n => ({ ...n }));
                    if (!extra.preserveLinks) relink(nodes);
                    const originalText = String(text ?? '');
                    const visualOnly = extra.visualOnly !== undefined ? !!extra.visualOnly : /^\s*Visualization only:/i.test(originalText);
                    const cleanText = originalText.replace(/^\s*Visualization only:\s*/i, '');
                    return {
                        nodes,
                        firstId: extra.firstId !== undefined ? extra.firstId : (nodes[0]?.id ?? null),
                        size: extra.size ?? nodes.length,
                        ...extra,
                        visualOnly,
                        text: cleanText || 'Ready.'
                    };
                }
                emitAssignment(snaps, { beforeNodes, beforeExtra = {}, afterNodes, afterExtra = {}, access = [], source = [], targets, texts }) {
                    const flashTarget = {};
                    targets.forEach(target => {
                        if (target === 'first') flashTarget.flashFirst = true;
                        else if (target.startsWith('next:')) flashTarget.flashNext = Number(target.slice(5));
                        else if (target === 'finder:previous') flashTarget.flashFinderPrev = true;
                        else if (target === 'finder:current') flashTarget.flashFinderCur = true;
                        else if (target === 'iterator:current') flashTarget.flashIteratorCurrent = true;
                    });
                    const push = (nodes, extra, text, marks, flash = false, redRefs = []) => {
                        snaps.push(this.snapshot(text, nodes, {
                            ...extra,
                            greenRefs: marks,
                            redRefs,
                            ...(flash ? flashTarget : {}),
                            preserveLinks: true,
                            pause: true
                        }));
                    };

                    const selectMarks = [...new Set([...access, ...source])];
                    push(beforeNodes, beforeExtra, texts[0], source, false);
                    push(beforeNodes, beforeExtra, texts[1], selectMarks, true);
                    push(afterNodes, afterExtra, texts[2], source, false, targets);
                    snaps.push(this.snapshot(texts[2], afterNodes, {
                        ...afterExtra,
                        preserveLinks: true,
                        visualOnly: true
                    }));
                }
                finderX(prev, cur, nodes) {
                    const p = nodes.find(n => n.id === prev);
                    const c = cur === UNINITIALIZED ? null : nodes.find(n => n.id === cur);
                    return p ? p.x - 40 : (c ? c.x - 220 : VISUAL.list.originX - 100);
                }
                runFinder(val, nodes, size, firstId) {
                    const snaps = [];
                    let prev = null, cur = UNINITIALIZED;
                    let finder = {
                        x: this.finderX(prev, firstId, nodes),
                        y: VISUAL.struct.y + 240,
                        previous: prev,
                        current: cur,
                        found: null
                    };

                    snaps.push(this.snapshot(`Finder created for ${val}: previous = null, current uninitialized.`, nodes, {
                        firstId, size, finder, pause: true
                    }));

                    const initializedFinder = { ...finder, current: firstId };
                    this.emitAssignment(snaps, {
                        beforeNodes: nodes,
                        beforeExtra: { firstId, size, finder },
                        afterNodes: nodes,
                        afterExtra: { firstId, size, finder: initializedFinder },
                        source: ['first'],
                        targets: ['finder:current'],
                        texts: [
                            'set.first is going to initialize finder.current.',
                            'finder.current is selected to be updated.',
                            initializedFinder.current == null
                                ? 'finder.current now stores null.'
                                : 'finder.current now references first.'
                        ]
                    });
                    cur = firstId;
                    finder = initializedFinder;

                    while (true) {
                        const cn = nodes.find(n => n.id === cur);
                        if (!cn || cn.e >= val) break;

                        const nextPrevFinder = { ...finder, previous: cur };
                        this.emitAssignment(snaps, {
                            beforeNodes: nodes,
                            beforeExtra: { firstId, size, finder },
                            afterNodes: nodes,
                            afterExtra: { firstId, size, finder: nextPrevFinder },
                            source: ['finder:current'],
                            targets: ['finder:previous'],
                            texts: [
                                'finder.current is read to update finder.previous.',
                                'finder.previous is selected to be updated.',
                                `finder.previous now references node(${cn.e}).`
                            ]
                        });
                        prev = cur;
                        finder = nextPrevFinder;

                        const nextFinder = { ...finder, current: cn.next };
                        this.emitAssignment(snaps, {
                            beforeNodes: nodes,
                            beforeExtra: { firstId, size, finder },
                            afterNodes: nodes,
                            afterExtra: { firstId, size, finder: nextFinder },
                            source: ['finder:previous', 'next:' + cn.id],
                            targets: ['finder:current'],
                            texts: [
                                'finder.previous.next is read to advance finder.current.',
                                'finder.current is selected to be updated.',
                                'finder.current advances to next node.'
                            ]
                        });
                        cur = cn.next;
                        finder = nextFinder;

                        finder = { ...finder, x: this.finderX(prev, cur, nodes) };
                        snaps.push(this.snapshot('Visualization only: Finder repositioned.', nodes, {
                            firstId, size, finder
                        }));
                    }

                    const cn = nodes.find(n => n.id === cur);
                    const found = !!(cn && cn.e === val);
                    finder = { ...finder, found };
                    snaps.push(this.snapshot(
                        `Finder stops: ${found ? `current.element == ${val}` : (cn ? `current.element (${cn.e}) > ${val}` : 'current is null')}; found = ${found}.`,
                        nodes,
                        { firstId, size, finder, greenRefs: cn ? ['finder:current', 'element:' + cn.id] : ['finder:current'], flashFinderFound: true, pause: true }
                    ));
                    return { snaps, prev, cur, found, finder };
                }
                insert() {
                    if (this.isBusy()) return;
                    const inputList = this.parseValList(false);
                    if (!inputList) return;

                    const instant = false;

                    this.save();

                    const curVals = [...this.values], curIds = [...this.ids];
                    const snaps = [this.snapshot('Starting insertion...', this.baseNodes(curVals, curIds))];
                    let anyModified = false;

                    for (const e of inputList) {
                        const curSize = curVals.length;
                        const curFirst = curIds[0] ?? null;
                        const curNodes = this.baseNodes(curVals, curIds);

                        const res = this.runFinder(e, curNodes, curSize, curFirst);
                        snaps.push(...res.snaps);
                        const finder = res.finder;

                        if (res.found) {
                            anyModified = true;
                            const existingIdx = curVals.indexOf(e);
                            const updatedNodes = curNodes.map(n => n.id === res.cur ? { ...n, e } : n);
                            snaps.push(this.snapshot(
                                `Element ${e} already exists; finder.current.element is selected to be updated.`,
                                curNodes.map(n => n.id === res.cur ? { ...n, flashElementRef: true } : n),
                                { firstId: curFirst, size: curSize, finder, greenRefs: ['finder:current'], preserveLinks: true, pause: true }
                            ));
                            snaps.push(this.snapshot(
                                `finder.current.element now references ${e}.`,
                                updatedNodes.map(n => n.id === res.cur ? { ...n, flashElement: true } : n),
                                { firstId: curFirst, size: curSize, finder, greenRefs: ['finder:current'], redRefs: ['element:' + res.cur], preserveLinks: true, pause: true }
                            ));
                            snaps.push(this.snapshot(
                                'Method returns; Finder leaves call stack.',
                                updatedNodes,
                                { firstId: curFirst, size: curSize, finder, crossFinder: true, preserveLinks: true, pause: true }
                            ));
                            if (existingIdx >= 0) curVals[existingIdx] = e;
                            continue;
                        }

                        anyModified = true;
                        const newId = nextId++, gap = VISUAL.node.step;
                        let insertIdx = curVals.findIndex(v => v > e);
                        if (insertIdx < 0) insertIdx = curSize;

                        let shifted = curNodes.map((n, j) => j >= insertIdx ? { ...n, x: n.x + gap } : { ...n });
                        snaps.push(this.snapshot('Visualization only: making room at insertion point.', [...shifted], {
                            firstId: curFirst, size: curSize, finder, preserveLinks: true
                        }));

                        let newNode = {
                            id: newId, e,
                            x: VISUAL.list.originX + insertIdx * gap,
                            y: this.viz.base().up,
                            next: UNINITIALIZED,
                            flashNew: true
                        };
                        let newVar = {
                            label: 'newNode',
                            target: newId,
                            x: newNode.x - 110,
                            y: newNode.y,
                            targetPart: 'node'
                        };

                        snaps.push(this.snapshot(`Created newNode(${e}) with uninitialized next.`, [...shifted, newNode], {
                            firstId: curFirst, size: curSize, finder, localVars: [newVar], preserveLinks: true, pause: true
                        }));

                        newNode = { ...newNode, flashNew: false };
                        const linkedNewNode = { ...newNode, next: res.cur };
                        this.emitAssignment(snaps, {
                            beforeNodes: [...shifted, newNode],
                            beforeExtra: { firstId: curFirst, size: curSize, finder, localVars: [newVar] },
                            afterNodes: [...shifted, linkedNewNode],
                            afterExtra: { firstId: curFirst, size: curSize, finder, localVars: [newVar] },
                            access: ['var:newNode'],
                            source: ['finder:current'],
                            targets: ['next:' + newId],
                            texts: [
                                'finder.current is going to be stored in newNode.next.',
                                'newNode.next is selected to be updated.',
                                res.cur == null ? 'newNode.next now stores null.' : 'newNode.next now references finder.current.'
                            ]
                        });
                        newNode = linkedNewNode;
                        if (res.prev === null) {
                            this.emitAssignment(snaps, {
                                beforeNodes: [...shifted, newNode],
                                beforeExtra: { firstId: curFirst, size: curSize, finder, localVars: [newVar] },
                                afterNodes: [...shifted, newNode],
                                afterExtra: { firstId: newId, size: curSize, finder, localVars: [newVar] },
                                source: ['var:newNode'], targets: ['first'],
                                texts: ['newNode is going to be stored in set.first.', 'set.first is selected to be updated.', 'set.first now references newNode.']
                            });
                        } else {
                            shifted = shifted.map(n => n.id === res.prev ? { ...n, next: newId } : n);
                            this.emitAssignment(snaps, {
                                beforeNodes: [...shifted.map(n => n.id === res.prev ? { ...n, next: res.cur } : n), newNode],
                                beforeExtra: { firstId: curFirst, size: curSize, finder, localVars: [newVar] },
                                afterNodes: [...shifted, newNode],
                                afterExtra: { firstId: curFirst, size: curSize, finder, localVars: [newVar] },
                                access: ['finder:previous'], source: ['var:newNode'], targets: ['next:' + res.prev],
                                texts: ['newNode is going to be stored in previous.next.', 'previous.next is selected to be updated.', 'previous.next now references newNode.']
                            });
                        }

                        newNode = { ...newNode, y: this.viz.base().y };
                        newVar = { ...newVar, y: this.viz.base().up };
                        snaps.push(this.snapshot('Visualization only: node placed in sorted chain.', [...shifted, newNode], {
                            firstId: res.prev === null ? newId : curFirst,
                            size: curSize, finder, localVars: [newVar], preserveLinks: true
                        }));

                        snaps.push(this.snapshot(`Incremented size to ${curSize + 1}.`, [...shifted, newNode], {
                            firstId: res.prev === null ? newId : curFirst,
                            size: curSize + 1, finder, localVars: [newVar], flashSize: true, preserveLinks: true, pause: true
                        }));

                        snaps.push(this.snapshot('Method returns; local variables Finder and newNode leave stack.', [...shifted, newNode], {
                            firstId: res.prev === null ? newId : curFirst,
                            size: curSize + 1, finder, crossFinder: true,
                            localVars: [{ ...newVar, cross: true }], preserveLinks: true, pause: true
                        }));

                        curVals.splice(insertIdx, 0, e);
                        curIds.splice(insertIdx, 0, newId);
                    }

                    if (!anyModified) {
                        this.discardLastSave();
                    } else {
                        this.values = curVals;
                        this.ids = curIds;
                    }

                    snaps.push(this.snapshot(anyModified ? `Inserted ${inputList.join(', ')}. Ready.` : 'No elements inserted.', this.baseNodes(curVals, curIds), {
                        firstId: curIds[0] ?? null,
                        size: curVals.length,
                        visualOnly: true
                    }));

                    this.viz.enqueue(snaps, instant);
                    this.updateSetInfo();
                    this.updateUI();
                    this.addLog(`Insert (${inputList.join(', ')})`);
                }
                del() {
                    if (this.isBusy()) return;
                    const inputList = this.parseValList(false);
                    if (!inputList) return;

                    const instant = false;

                    this.save();

                    const curVals = [...this.values], curIds = [...this.ids];
                    const snaps = [this.snapshot('Starting deletion...', this.baseNodes(curVals, curIds))];
                    let anyDeleted = false;

                    for (const e of inputList) {
                        const curSize = curVals.length;
                        const curFirst = curIds[0] ?? null;
                        const curNodes = this.baseNodes(curVals, curIds);

                        const res = this.runFinder(e, curNodes, curSize, curFirst);
                        snaps.push(...res.snaps);
                        const finder = res.finder;

                        if (!res.found) {
                            snaps.push(this.snapshot(`Element ${e} not found; skipping deletion.`, curNodes, {
                                firstId: curFirst, size: curSize, finder, crossFinder: true, pause: true
                            }));
                            continue;
                        }

                        anyDeleted = true;
                        const cur = res.cur;
                        const nextOfCur = curNodes.find(n => n.id === cur).next;
                        let linked = curNodes.map(n => ({ ...n }));
                        let firstAfter = curFirst;
                        let firstNeedsDetour = false;

                        if (res.prev === null) {
                            firstAfter = nextOfCur;
                            firstNeedsDetour = nextOfCur !== null;
                            this.emitAssignment(snaps, {
                                beforeNodes: linked,
                                beforeExtra: { firstId: curFirst, size: curSize, finder },
                                afterNodes: linked,
                                afterExtra: {
                                    firstId: firstAfter, size: curSize, finder,
                                    detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0
                                },
                                source: ['finder:current', 'next:' + cur], targets: ['first'],
                                texts: ['finder.current.next is going to be read to update set.first.', 'set.first is selected to be updated.', 'set.first now references finder.current.next.']
                            });
                        } else {
                            const needsDetour = nextOfCur !== null;
                            const beforeLinked = linked.map(n => ({ ...n }));
                            linked = linked.map(n => n.id === res.prev ? {
                                ...n, next: nextOfCur, detourNext: needsDetour, detourAmount: needsDetour ? 1 : 0
                            } : n);
                            this.emitAssignment(snaps, {
                                beforeNodes: beforeLinked,
                                beforeExtra: { firstId: curFirst, size: curSize, finder },
                                afterNodes: linked,
                                afterExtra: { firstId: curFirst, size: curSize, finder },
                                access: ['finder:previous'], source: ['finder:current', 'next:' + cur], targets: ['next:' + res.prev],
                                texts: ['finder.current.next is going to be read to update previous.next.', 'previous.next is selected to be updated.', 'previous.next now references finder.current.next.']
                            });
                        }

                        snaps.push(this.snapshot(`Decremented size to ${curSize - 1}.`, linked, {
                            firstId: firstAfter, size: curSize - 1, finder, flashSize: true,
                            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : undefined,
                            preserveLinks: true, pause: true
                        }));

                        snaps.push(this.snapshot('Method returns; Finder leaves call stack.', linked, {
                            firstId: firstAfter, size: curSize - 1, finder, crossFinder: true,
                            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : undefined,
                            preserveLinks: true, pause: true
                        }));

                        snaps.push(this.snapshot(`Node(${e}) is now unreachable (eligible for GC).`, linked.map(n => n.id === cur ? { ...n, flashNodeCross: true } : n), {
                            firstId: firstAfter, size: curSize - 1,
                            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : undefined,
                            preserveLinks: true, pause: true
                        }));

                        let gone = linked.filter(n => n.id !== cur).map(n => ({ ...n }));
                        snaps.push(this.snapshot('Visualization only: unreachable node reclaimed.', gone, {
                            firstId: firstAfter, size: curSize - 1,
                            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : undefined,
                            preserveLinks: true
                        }));

                        gone = gone.map(n => n.id === res.prev ? { ...n, detourAmount: 0 } : n);
                        snaps.push(this.snapshot('Visualization only: straightening bypass link.', gone, {
                            firstId: firstAfter, size: curSize - 1,
                            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 0 : undefined,
                            preserveLinks: true
                        }));

                        const idx = curVals.indexOf(e);
                        curVals.splice(idx, 1);
                        curIds.splice(idx, 1);

                        snaps.push(this.snapshot('Visualization only: closing visual gap.', this.baseNodes(curVals, curIds), {
                            firstId: curIds[0] ?? null, size: curVals.length
                        }));
                    }

                    if (!anyDeleted) {
                        this.discardLastSave();
                    } else {
                        this.values = curVals;
                        this.ids = curIds;
                    }

                    snaps.push(this.snapshot(anyDeleted ? `Deleted ${inputList.join(', ')}. Ready.` : 'No elements deleted.', this.baseNodes(curVals, curIds), {
                        firstId: curIds[0] ?? null, size: curVals.length, visualOnly: true
                    }));

                    this.viz.enqueue(snaps, instant);
                    this.updateSetInfo();
                    this.updateUI();
                    this.addLog(`Delete (${inputList.join(', ')})`);
                }
                contains() {
                    if (this.isBusy()) return;
                    const list = this.parseValList(true);
                    if (!list) return;
                    const e = list[0];
                    const instant = false;

                    const vals = [...this.values], ids = [...this.ids], nodes = this.baseNodes(vals, ids);
                    const res = this.runFinder(e, nodes, vals.length, ids[0] ?? null);
                    const snaps = [
                        this.snapshot(`Checking contains(${e})...`, nodes, { firstId: ids[0] ?? null, size: vals.length }),
                        ...res.snaps,
                        this.snapshot('Method returns; Finder leaves call stack.', nodes, {
                            firstId: ids[0] ?? null, size: vals.length, finder: res.finder, crossFinder: true, pause: true
                        }),
                        this.snapshot(`contains(${e}) returns ${res.found}.`, nodes, {
                            firstId: ids[0] ?? null, size: vals.length, pause: true
                        }),
                        this.snapshot(`contains(${e}) = ${res.found}. Ready.`, nodes, {
                            firstId: ids[0] ?? null, size: vals.length, visualOnly: true
                        })
                    ];
                    this.viz.enqueue(snaps, instant);
                    this.updateUI();
                    this.addLog(`Contains(${e}) -> ${res.found}`);
                }
                iterate() {
                    if (this.isBusy()) return;
                    const instant = false;
                    const vals = [...this.values], ids = [...this.ids], size = vals.length;
                    const b = this.viz.base(), nodes = this.baseNodes(vals, ids);

                    const snaps = [this.snapshot('Starting SortedLinkedSetIterator...', nodes, { size })];
                    let iterator = {
                        target: UNINITIALIZED,
                        x: (nodes[0]?.x ?? b.x + VISUAL.node.step) - 100,
                        y: b.y - 150
                    };

                    snaps.push(this.snapshot('Iterator created with uninitialized current.', nodes, { size, iterator, pause: true }));
                    const initializedIterator = { ...iterator, target: ids[0] ?? null };
                    this.emitAssignment(snaps, {
                        beforeNodes: nodes,
                        beforeExtra: { size, iterator },
                        afterNodes: nodes,
                        afterExtra: { size, iterator: initializedIterator },
                        source: ['first'],
                        targets: ['iterator:current'],
                        texts: [
                            'set.first is going to initialize iterator.current.',
                            'iterator.current is selected to be updated.',
                            initializedIterator.target == null
                                ? 'iterator.current now stores null.'
                                : 'iterator.current now references the first node.'
                        ]
                    });
                    iterator = initializedIterator;

                    for (let k = 0; k < size; k++) {
                        const cur = ids[k], next = ids[k + 1] ?? null;
                        const highlight = nodes.map(n => n.id === cur ? { ...n, flashElement: true } : n);
                        snaps.push(this.snapshot(`next() returns element ${vals[k]}.`, highlight, { size, iterator, pause: true }));

                        const nextNode = nodes.find(n => n.id === next);
                        const nextIteratorX = (nextNode ? nextNode.x : b.x + size * VISUAL.node.step - VISUAL.list.nullPointerXOffset) - 100;
                        const nextIterator = { ...iterator, target: next };
                        this.emitAssignment(snaps, {
                            beforeNodes: nodes,
                            beforeExtra: { size, iterator },
                            afterNodes: nodes,
                            afterExtra: { size, iterator: nextIterator },
                            source: ['iterator:current', 'next:' + cur],
                            targets: ['iterator:current'],
                            texts: [
                                'current.next is going to be read to update iterator.current.',
                                'iterator.current is selected to be updated.',
                                'iterator.current now references current.next.'
                            ]
                        });
                        iterator = nextIterator;

                        iterator = { ...iterator, x: nextIteratorX, y: b.y - 150 };
                        snaps.push(this.snapshot('Visualization only: iterator repositioned.', nodes, { size, iterator }));
                    }

                    snaps.push(this.snapshot('Iteration complete (iterator.current == null).', nodes, { size, iterator, pause: true }));
                    snaps.push(this.snapshot('Iteration complete. Ready.', nodes, { size, visualOnly: true }));

                    this.viz.enqueue(snaps, instant);
                    this.updateUI();
                    this.addLog(`Iterate (${size} items)`);
                }
                opNodes(vals, ids, y) {
                    return vals.map((e, i) => ({
                        id: ids[i], e,
                        x: VISUAL.list.originX + i * VISUAL.node.step,
                        y,
                        next: i < ids.length - 1 ? ids[i + 1] : null
                    }));
                }
                setOperationSnapshot(kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j, text, extra = {}) {
                    const y1 = VISUAL.list.originY, y2 = VISUAL.list.originY + 300, yb = VISUAL.list.originY + 560;
                    const left = this.opNodes(leftVals, leftIds, y1);
                    const right = this.opNodes(rightVals, rightIds, y2);
                    const res = this.opNodes(resultVals, resultIds, yb);

                    const boxI = extra.boxI !== undefined ? extra.boxI : i;
                    const boxJ = extra.boxJ !== undefined ? extra.boxJ : j;
                    const targetI = extra.targetI !== undefined ? extra.targetI : i;
                    const targetJ = extra.targetJ !== undefined ? extra.targetJ : j;

                    const nextVars = [
                        {
                            label: 'elem1',
                            target: targetI < leftIds.length ? leftIds[targetI] : null,
                            x: VISUAL.list.originX - 70 + Math.max(boxI, 0) * VISUAL.node.step,
                            y: y1 + VISUAL.node.elementYOffset - 80,
                            flash: extra.flashNext1,
                            flashCell: extra.flashCell1,
                            targetPart: 'element'
                        },
                        {
                            label: 'elem2',
                            target: targetJ < rightIds.length ? rightIds[targetJ] : null,
                            x: VISUAL.list.originX - 70 + Math.max(boxJ, 0) * VISUAL.node.step,
                            y: y2 + VISUAL.node.elementYOffset - 80,
                            flash: extra.flashNext2,
                            flashCell: extra.flashCell2,
                            targetPart: 'element'
                        }
                    ];

                    const opSetStructs = [
                        { label: 'set1', x: VISUAL.struct.x, y: y1, firstId: leftIds[0] ?? null, size: leftVals.length },
                        { label: 'set2', x: VISUAL.struct.x, y: y2, firstId: rightIds[0] ?? null, size: rightVals.length }
                    ];

                    const builderStruct = {
                        x: VISUAL.struct.x,
                        y: yb,
                        firstId: resultIds[0] ?? null,
                        lastId: resultIds.at(-1) ?? null,
                        size: resultVals.length,
                        flashFirst: extra.flashBuilderFirst,
                        flashLast: extra.flashBuilderLast,
                        flashSize: extra.flashBuilderSize
                    };

                    let all = [...left, ...right, ...res];
                    if (extra.flashPrevNext) all = all.map(n => n.id === extra.flashPrevNext ? { ...n, flashNext: true } : n);
                    if (extra.flashNewId) all = all.map(n => n.id === extra.flashNewId ? { ...n, flashNew: true } : n);

                    const {
                        boxI: _bi, boxJ: _bj, targetI: _ti, targetJ: _tj,
                        flashNext1: _fn1, flashNext2: _fn2, flashPrevNext: _fpn, flashNewId: _fni,
                        flashBuilderFirst: _fbf, flashBuilderLast: _fbl, flashBuilderSize: _fbs,
                        flashCell1: _fc1, flashCell2: _fc2,
                        ...cleanExtra
                    } = extra;

                    return this.snapshot(text, all, {
                        hideMainStruct: true,
                        firstId: null,
                        size: 0,
                        opLabels: [{ text: kind, x: VISUAL.struct.x - 160, y: y1 - 150 }],
                        opSetStructs,
                        nextVars,
                        builderStruct,
                        preserveLinks: true,
                        ...cleanExtra
                    });
                }
                setOperation(kind) {
                    if (this.isBusy()) return;
                    const rightVals = this.parseOtherSet();
                    if (rightVals === undefined) return;

                    const instant = false;
                    const leftVals = [...this.values], leftIds = [...this.ids];
                    const rightIds = rightVals.map(() => 'r' + nextId++);
                    this.save();

                    const resultVals = [], resultIds = [], snaps = [];
                    let i = 0, j = 0;

                    snaps.push(this.setOperationSnapshot(
                        kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j,
                        `${kind}: elem1, elem2, and result builder initialized.`,
                        { pause: true }
                    ));

                    const appendResult = (value, reason) => {
                        const prev = resultIds.at(-1) ?? null, id = nextId++;
                        resultVals.push(value);
                        resultIds.push(id);
                        snaps.push(this.setOperationSnapshot(
                            kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j,
                            `${kind}: append ${value} to builder (${reason}).`,
                            { pause: true, flashPrevNext: prev, flashNewId: id, flashBuilderFirst: prev === null, flashBuilderLast: true, flashBuilderSize: true }
                        ));
                    };

                    const advance = (oldI, oldJ) => {
                        const move1 = oldI !== i, move2 = oldJ !== j;
                        if (!move1 && !move2) return;
                        snaps.push(this.setOperationSnapshot(
                            kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j,
                            `${kind}: advancing pointer${move1 && move2 ? 's' : ''}.`,
                            { pause: true, boxI: oldI, boxJ: oldJ, targetI: oldI, targetJ: oldJ, flashCell1: move1, flashCell2: move2 }
                        ));
                        snaps.push(this.setOperationSnapshot(
                            kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j,
                            'Visualization only: element pointer aligned.',
                            { boxI: i, boxJ: j, targetI: i, targetJ: j }
                        ));
                    };

                    while ((kind === 'Union' && (i < leftVals.length || j < rightVals.length)) ||
                        (kind === 'Intersection' && i < leftVals.length && j < rightVals.length) ||
                        (kind === 'Difference' && i < leftVals.length)) {
                        const oldI = i, oldJ = j;
                        const a = i < leftVals.length ? leftVals[i] : null;
                        const b = j < rightVals.length ? rightVals[j] : null;

                        if (kind === 'Union') {
                            if (a === null) { appendResult(b, 'elem1 is null'); j++; }
                            else if (b === null) { appendResult(a, 'elem2 is null'); i++; }
                            else if (a < b) { appendResult(a, `${a} < ${b}`); i++; }
                            else if (a > b) { appendResult(b, `${b} < ${a}`); j++; }
                            else { appendResult(a, `${a} == ${b}, copied once`); i++; j++; }
                        } else if (kind === 'Intersection') {
                            if (a < b) { i++; }
                            else if (a > b) { j++; }
                            else { appendResult(a, `both contain ${a}`); i++; j++; }
                        } else {
                            if (b === null) { appendResult(a, 'elem2 is null'); i++; }
                            else if (a < b) { appendResult(a, `${a} not in set2`); i++; }
                            else if (a > b) { j++; }
                            else { i++; j++; }
                        }
                        advance(oldI, oldJ);
                    }

                    snaps.push(this.setOperationSnapshot(
                        kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j,
                        `${kind}: merge loop complete.`,
                        { pause: true }
                    ));

                    const y1 = VISUAL.list.originY, yb = VISUAL.list.originY + 560;
                    const makeTransition = (text, nodeY, { newFirstId = null, newSize = 0, flashNewFirst = false, flashNewSize = false, crossBuilder = false, visualOnly = false, greenRefs = [], redRefs = [] } = {}) => {
                        const moved = this.opNodes(resultVals, resultIds, nodeY);
                        return this.snapshot(text, moved, {
                            hideMainStruct: true,
                            firstId: null,
                            size: 0,
                            opLabels: [{ text: kind, x: VISUAL.struct.x - 160, y: y1 - 150 }],
                            opSetStructs: [{ label: 'set', x: VISUAL.struct.x, y: y1, firstId: newFirstId, size: newSize, flashFirst: flashNewFirst, flashSize: flashNewSize }],
                            nextVars: [],
                            builderStruct: { x: VISUAL.struct.x, y: yb, firstId: resultIds[0] ?? null, lastId: resultIds.at(-1) ?? null, size: resultVals.length },
                            greenRefs,
                            redRefs,
                            crossBuilder,
                            preserveLinks: true,
                            visualOnly,
                            pause: true
                        });
                    };

                    snaps.push(makeTransition(`${kind}: new result set prepared (first = null, size = 0).`, yb));
                    snaps.push(makeTransition(`${kind}: builder.first is read as the source reference.`, yb, { greenRefs: ['builder:first'] }));
                    snaps.push(makeTransition(`${kind}: result.first is selected to be updated.`, yb, { greenRefs: ['builder:first'], flashNewFirst: true }));
                    snaps.push(makeTransition(`${kind}: result.first now references builder.first.`, yb, {
                        newFirstId: resultIds[0] ?? null,
                        greenRefs: ['builder:first'],
                        redRefs: ['result:first']
                    }));
                    snaps.push(makeTransition('Visualization only: result.first assignment highlights cleared.', yb, {
                        newFirstId: resultIds[0] ?? null,
                        visualOnly: true
                    }));
                    snaps.push(makeTransition(`${kind}: assigned result.size = builder.size (${resultVals.length}).`, yb, { newFirstId: resultIds[0] ?? null, newSize: resultVals.length, flashNewSize: true }));
                    snaps.push(makeTransition('Visualization only: result chain positioned.', y1, { newFirstId: resultIds[0] ?? null, newSize: resultVals.length, visualOnly: true }));
                    snaps.push(makeTransition(`${kind}: method returns; builder leaves call stack.`, y1, { newFirstId: resultIds[0] ?? null, newSize: resultVals.length, crossBuilder: true }));

                    this.values = [...resultVals];
                    this.ids = [...resultIds];
                    const final = this.baseNodes(this.values, this.ids);
                    snaps.push(this.snapshot(`${kind} complete. Ready.`, final, {
                        firstId: this.ids[0] ?? null,
                        size: this.values.length,
                        visualOnly: true
                    }));

                    this.viz.enqueue(snaps, instant);
                    this.updateSetInfo();
                    this.updateUI();
                    this.addLog(`${kind} with {${rightVals.join(', ')}} -> {${this.values.join(', ')}}`);
                }
                clear() {
                    if (this.isBusy()) return;
                    const instant = false;
                    const oldVals = [...this.values], oldIds = [...this.ids], oldSize = oldVals.length;

                    if (oldSize === 0) {
                        this.viz.enqueue([
                            this.snapshot('Set is already empty (first = null, size = 0).', [], { firstId: null, size: 0, pause: true }),
                            this.snapshot('Ready.', [], { firstId: null, size: 0, visualOnly: true })
                        ], instant);
                        return;
                    }

                    this.save();
                    const nodes = this.baseNodes(oldVals, oldIds);
                    const snaps = [this.snapshot('Starting SortedLinkedSet.clear()...', nodes, { firstId: oldIds[0], size: oldSize })];

                    this.emitAssignment(snaps, {
                        beforeNodes: nodes,
                        beforeExtra: { firstId: oldIds[0], size: oldSize },
                        afterNodes: nodes,
                        afterExtra: { firstId: null, size: oldSize },
                        source: [],
                        targets: ['first'],
                        texts: [
                            'null is going to be stored in set.first.',
                            'set.first is selected to be updated.',
                            'set.first now stores null.'
                        ]
                    });
                    snaps.push(this.snapshot('Set size = 0.', nodes, {
                        firstId: null, size: 0, flashSize: true, pause: true
                    }));

                    let cur = nodes.map(n => ({ ...n }));
                    for (const id of oldIds) {
                        snaps.push(this.snapshot('Node is unreachable; eligible for GC.', cur.map(n => n.id === id ? { ...n, flashNodeCross: true } : n), {
                            firstId: null, size: 0, preserveLinks: true, pause: true
                        }));
                        cur = cur.filter(n => n.id !== id);
                        snaps.push(this.snapshot('Visualization only: unreachable node reclaimed.', cur, {
                            firstId: null, size: 0, preserveLinks: true
                        }));
                    }

                    this.values = [];
                    this.ids = [];
                    snaps.push(this.snapshot('Cleared SortedLinkedSet. Ready.', [], { firstId: null, size: 0, visualOnly: true }));

                    this.viz.enqueue(snaps, instant);
                    this.updateSetInfo();
                    this.updateUI();
                    this.addLog('Clear set');
                }
}
function renderLinkedSnapshot(snapshot, palette) {
  K = { b: palette.PTR_BLUE, green: palette.GREEN, c: palette.NODE_PTR_BG, g: palette.NODE_VAL_BG,
    r: palette.RED, valueText: palette.VAL_TEXT, p: palette.LIST_BG, v: palette.LIST_ARROW,
    d: palette.DANGLING, k: palette.TEXT_DARK, muted: palette.ARRAY_UNUSED_TEXT };
  return new SortedLinkedSetView().scene(snapshot);
}
export { SortedLinkedSetRecorder, renderLinkedSnapshot, UNINITIALIZED };
