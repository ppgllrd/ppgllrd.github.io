(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkedset = domains.sortedlinkedset || {});

const LIGHT_THEME = {
    b: '#1565c0',
    green: '#00b843',
    c: '#91f4f4',
    g: '#b6f8b6',
    r: '#e60000',
    valueText: '#E60000',
    p: '#c78cff',
    v: '#8d35c9',
    d: '#EF6C00',
    k: '#1F2328',
    muted: '#6b7280',
    boxBorder: '#b0bec5',
    hoverRing: '#FF6D00',
    tooltipBg: '#FFFFFF',
    tooltipBorder: '#D0D7DE'
};

const DARK_THEME = {
    b: '#58a6ff',
    green: '#4ade80',
    c: '#0d4f5c',
    g: '#245832',
    r: '#ff5252',
    valueText: '#FF8A80',
    p: '#6f42c1',
    v: '#c084fc',
    d: '#FFA726',
    k: '#e6edf3',
    muted: '#9da7b3',
    boxBorder: '#30363d',
    hoverRing: '#FFB300',
    tooltipBg: '#1F2630',
    tooltipBorder: '#444C56'
};

const UNINITIALIZED = '__UNINITIALIZED__';
let K = LIGHT_THEME;

const LAYER = Object.freeze({
    background: 0,
    box: 10,
    arrow: 20,
    dot: 30,
    text: 40,
    overlay: 100
});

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

function valueFontSize(val, baseSize = 28) {
    const len = String(val).length;
    if (len <= 2) return baseSize;
    if (len === 3) return Math.round(baseSize * 0.8);
    if (len === 4) return Math.round(baseSize * 0.64);
    return Math.round(baseSize * 0.52);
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


class OriginalRenderer {
  constructor(ctx, camera, hoveredHit) { this.ctx = ctx; this.cam = camera; this.hoveredHit = hoveredHit; this.hitObjects = []; this.options = { fadeCutoff: 0.95 }; }
normalizeScene(s) {
    const scene = Object.assign({ objects: [], pause: false }, s);
    scene.objects = this.normalizeObjects(scene.objects);
    return scene;
}

normalizeObjects(objects = []) {
    return objects.map((o, order) => this.normalizeObject(o, order));
}

normalizeObject(o, order = 0) {
    const copy = Object.assign({}, o);
    copy.layer = this.resolveLayer(copy);
    copy.order = copy.order ?? order;
    return copy;
}

resolveLayer(o) {
    if (Number.isFinite(o.layer)) return o.layer;
    if (o.kind === 'flashRect' || o.kind === 'flashCircle' || o.kind === 'lFlash' || o.kind === 'cross') return LAYER.overlay;
    if (o.kind === 'text') return LAYER.text;
    if (o.kind === 'circle') return LAYER.dot;
    if (o.kind === 'arrow' || o.kind === 'polylineArrow' || o.kind === 'line') return LAYER.arrow;
    if (o.kind === 'rect') return LAYER.box;
    return Number.isFinite(o.z) ? o.z : LAYER.background;
}

sortObjects(objects = []) {
    return [...objects].sort((a, b) => ((a.layer ?? 0) - (b.layer ?? 0)) || ((a.order ?? 0) - (b.order ?? 0)));
}

interpolateScene(A, B, t) {
    return Object.assign({}, B, { objects: this.mixObjects(A.objects, B.objects, t) });
}

mixObjects(a = [], b = [], t) {
    const ma = new Map(a.map(o => [o.id, o]));
    const mb = new Map(b.map(o => [o.id, o]));
    const ids = new Set([...ma.keys(), ...mb.keys()]);
    const sourceIds = new Set(b.map(o => o.fromId).filter(x => x !== undefined));
    const out = [];

    ids.forEach(id => {
        const A = ma.get(id), B = mb.get(id);
        if (A && B) {
            out.push(this.mixObject(A, B, t));
        } else if (B) {
            const S = B.fromId !== undefined ? ma.get(B.fromId) : null;
            if (S) out.push(this.mixObject(S, B, t));
            else {
                const fadeT = Math.min(1, t / this.options.fadeCutoff);
                out.push(Object.assign({}, B, { alpha: (B.alpha ?? 1) * fadeT }));
            }
        } else if (A && !sourceIds.has(id) && t < this.options.fadeCutoff) {
            if (A.kind === 'flashRect' || A.kind === 'flashCircle' || A.kind === 'lFlash') return;
            out.push(Object.assign({}, A, { alpha: (A.alpha ?? 1) * (1 - t / this.options.fadeCutoff) }));
        }
    });
    return this.sortObjects(out);
}

mixObject(A, B, t) {
    const o = Object.assign({}, B);
    ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'w', 'h', 'r', 'alpha', 'lineWidth'].forEach(k => {
        if (A[k] !== undefined && B[k] !== undefined) o[k] = A[k] + (B[k] - A[k]) * t;
    });
    if (Array.isArray(A.points) && Array.isArray(B.points) && A.points.length === B.points.length) {
        o.points = B.points.map((p, i) => ({
            x: A.points[i].x + (p.x - A.points[i].x) * t,
            y: A.points[i].y + (p.y - A.points[i].y) * t
        }));
    }
    return o;
}

flashAlpha() { return 0.3 + 0.7 * Math.abs(Math.sin(performance.now() / 110)); }

drawHoverTooltip(hit) {
    const c = this.ctx;
    const labelText = `Node(${hit.value}) | next -> ${hit.nextVal !== null && hit.nextVal !== undefined ? hit.nextVal : 'null'} (click to copy)`;
    const invScale = 1 / this.cam.scale;
    const tx = hit.cx;
    const ty = hit.topY - (10 * invScale);

    c.save();
    c.translate(tx, ty);
    c.scale(invScale, invScale);

    c.font = '600 12.5px "Segoe UI", Arial, sans-serif';
    const w = c.measureText(labelText).width + 18;
    const h = 25;

    c.shadowColor = 'rgba(0,0,0,0.28)';
    c.shadowBlur = 6;
    c.shadowOffsetY = 2;

    c.fillStyle = K.tooltipBg;
    c.strokeStyle = K.tooltipBorder;
    c.lineWidth = 1;
    c.beginPath();
    c.roundRect(-w / 2, -h, w, h, 5);
    c.fill();
    c.stroke();

    c.shadowColor = 'rgba(0,0,0,0)';
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;

    c.fillStyle = K.b;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(labelText, 0, -h / 2);

    c.restore();
}

drawObject(o) {
    const c = this.ctx;
    c.save();
    if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
    const st = o.style || {};
    c.fillStyle = st.fill || '#fff';
    c.strokeStyle = st.stroke || K.boxBorder;
    c.lineWidth = o.lineWidth ?? st.lineWidth ?? 1;
    c.font = st.font || '24px Arial';
    c.textAlign = st.align || 'center';
    c.textBaseline = st.baseline || 'middle';

    if (o.kind === 'rect') {
        const isHovered = this.hoveredHit && o.hit && o.hit.nodeId === this.hoveredHit.nodeId;
        this.roundOrRect(o, st);
        if (isHovered) {
            c.strokeStyle = K.hoverRing;
            c.lineWidth = 3;
            c.stroke();
        } else if (st.stroke) {
            c.stroke();
        }
        if (o.hit) this.hitObjects.push({ x: o.x, y: o.y, w: o.w, h: o.h, hit: o.hit });
    } else if (o.kind === 'text') {
        c.fillStyle = st.fill || K.k;
        c.fillText(String(o.text), o.x, o.y);
    } else if (o.kind === 'circle') {
        c.beginPath();
        c.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        if (st.fill) c.fill();
        if (st.stroke) c.stroke();
    } else if (o.kind === 'line') {
        c.beginPath();
        c.moveTo(o.x1, o.y1);
        c.lineTo(o.x2, o.y2);
        c.stroke();
    } else if (o.kind === 'arrow') {
        this.arrow(o.x1, o.y1, o.x2, o.y2, st.stroke || st.fill || K.b, o.lineWidth ?? 3);
    } else if (o.kind === 'polylineArrow') {
        this.polylineArrow(o.points, st.stroke || K.b, o.lineWidth ?? 3);
    } else if (o.kind === 'cross') {
        this.cross(o.x, o.y, o.w, o.h);
    } else if (o.kind === 'flashRect') {
        this.flashRect(o.x, o.y, o.w, o.h, o.radius ?? 8);
    } else if (o.kind === 'flashCircle') {
        this.flashCircle(o.x, o.y, o.r);
    } else if (o.kind === 'lFlash') {
        this.lFlash(o);
    }
    c.restore();
}

roundOrRect(o, st) {
    const c = this.ctx;
    const b = o.transparentBorder ?? 1;
    const ix = o.x + b, iy = o.y + b;
    const iw = Math.max(0, o.w - 2 * b), ih = Math.max(0, o.h - 2 * b);
    const ir = Math.max(0, (o.radius ?? 8) - b);
    c.beginPath();
    c.roundRect(ix, iy, iw, ih, ir);
    if (st.fill !== false) c.fill();
    if (st.stroke) {
        c.beginPath();
        c.roundRect(o.x, o.y, o.w, o.h, o.radius ?? 8);
    }
}

arrow(x1, y1, x2, y2, col = null, lw = 3) {
    const color = col || K.b;
    const c = this.ctx;
    c.save();
    c.strokeStyle = color;
    c.lineWidth = lw;
    const a = Math.atan2(y2 - y1, x2 - x1);
    const shorten = 17 * 0.8;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2 - shorten * Math.cos(a), y2 - shorten * Math.sin(a));
    c.stroke();
    this.head(x1, y1, x2, y2, color);
    c.restore();
}

polylineArrow(points, col = null, lw = 3) {
    if (!points || points.length < 2) return;
    const color = col || K.b;
    const c = this.ctx;
    c.save();
    c.strokeStyle = color;
    c.lineWidth = lw;
    c.beginPath();
    c.moveTo(points[0].x, points[0].y);
    const r = 16;
    for (let i = 1; i < points.length - 1; i++) {
        c.arcTo(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, r);
    }
    const prev = points[points.length - 2], last = points[points.length - 1];
    const a = Math.atan2(last.y - prev.y, last.x - prev.x);
    const shorten = 17 * 0.8;
    c.lineTo(last.x - shorten * Math.cos(a), last.y - shorten * Math.sin(a));
    c.stroke();
    this.head(prev.x, prev.y, last.x, last.y, color);
    c.restore();
}

head(x1, y1, x2, y2, col = null) {
    const c = this.ctx;
    const a = Math.atan2(y2 - y1, x2 - x1);
    const size = 17;
    c.save();
    c.fillStyle = col || K.b;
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

flashRect(x, y, w, h, r = 8) {
    const c = this.ctx;
    c.save();
    c.globalAlpha = this.flashAlpha();
    c.strokeStyle = K.r;
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.stroke();
    c.restore();
}

flashCircle(x, y, r) {
    const c = this.ctx;
    c.save();
    c.globalAlpha = this.flashAlpha();
    c.strokeStyle = K.r;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
    c.restore();
}

cross(x, y, w, h) {
    const c = this.ctx;
    c.save();
    c.globalAlpha = this.flashAlpha();
    c.strokeStyle = K.r;
    c.lineWidth = 6;
    const p = VISUAL.drawing.crossPadding;
    c.beginPath();
    c.moveTo(x - p, y - p);
    c.lineTo(x + w + p, y + h + p);
    c.moveTo(x + w + p, y - p);
    c.lineTo(x - p, y + h + p);
    c.stroke();
    c.restore();
}

lFlash(o) {
    const c = this.ctx;
    const p = o.padding ?? 8, r = o.radius ?? 8;
    const w = o.cell ?? 60, nodeW = o.nodeW ?? 120;
    const x = o.x, y = o.y, elemY = o.elemY;
    c.save();
    c.globalAlpha = this.flashAlpha();
    c.strokeStyle = K.r;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(x - p + r, elemY - p);
    c.lineTo(x + w + p - r, elemY - p);
    c.arcTo(x + w + p, elemY - p, x + w + p, elemY - p + r, r);
    c.lineTo(x + w + p, y - p - r);
    c.arcTo(x + w + p, y - p, x + w + p + r, y - p, r);
    c.lineTo(x + nodeW + p - r, y - p);
    c.arcTo(x + nodeW + p, y - p, x + nodeW + p, y - p + r, r);
    c.lineTo(x + nodeW + p, y + w + p - r);
    c.arcTo(x + nodeW + p, y + w + p, x + nodeW + p - r, y + w + p, r);
    c.lineTo(x - p + r, y + w + p);
    c.arcTo(x - p, y + w + p, x - p, y + w + p - r, r);
    c.lineTo(x - p, elemY - p + r);
    c.arcTo(x - p, elemY - p, x - p + r, elemY - p, r);
    c.closePath();
    c.stroke();
    c.restore();
}

}

  domain.VISUAL = VISUAL;
  domain.UNINITIALIZED = UNINITIALIZED;
  domain.createRenderer = function (ctx, camera, hit, isDark) {
    K = isDark ? DARK_THEME : LIGHT_THEME;
    return new OriginalRenderer(ctx, camera, hit);
  };
  domain.createView = function (isDark = false) {
    const view = new SortedLinkedSetView();
    return {
      scene(snapshot) {
        K = isDark ? DARK_THEME : LIGHT_THEME;
        return view.scene(snapshot);
      }
    };
  };
})(globalThis);
